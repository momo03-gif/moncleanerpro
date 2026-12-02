'use client';

import { useState, useEffect, useCallback } from 'react';
import { getCleaners, getMissionsDB, getPaymentsDB, createCleaner, setCleanerActive, updateCleanerHourlyRateDB, updateCleanerPasswordDB, updateCleanerInfoDB, updateCleanerCapabilitiesDB, updateCleanerDeliveryRateDB, updateCleanerServiceRateDB, updateCleanerEmploymentTypeDB, deleteCleanerDB, createPaymentDB, reassignCleanerMissionsDB } from '@/lib/db';
import { addDaysStr } from '@/lib/dateRange';

import type { Mission, Payment, CleanerRow } from '@/lib/types';
import { capabilitiesLabel, estAuTemps } from '@/lib/service';
import { apercuTransfert, refusTransfert } from '@/lib/reassign';
import { getIncidentsForCleanerDB, createIncidentDB, deleteIncidentDB, INCIDENT_LABEL, type RhIncident, type RhIncidentType } from '@/lib/rhApi';
import { inputStyle } from '@/lib/ui';
import { moisParis } from '@/lib/dateParis';
import { formatDuration, money } from '@/lib/format';
import Icon from '@/components/Icon';
import Loading from "@/components/Loading";
import { useFeedback } from '@/contexts/FeedbackContext';

// Fenêtre de missions chargée (jours en arrière ; le futur est toujours inclus).
const JOURS_CLEANERS = 90;

const emptyForm = { name: '', email: '', phone: '', password: '', hourlyRate: '', canClean: true, canDeliver: false, deliveryRate: '' };

/** Aujourd'hui à Paris, au format des dates de mission. */
const todayStr = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

const fmtJour = (d: string) =>
  new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

const TABS_MAIN = ['Profils', 'Paie'] as const;

export default function CleanersPage() {
  const { confirm, toast } = useFeedback();
  const [tab, setTab] = useState<typeof TABS_MAIN[number]>('Profils');
  const [cleaners, setCleaners] = useState<CleanerRow[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [managing, setManaging] = useState<string | null>(null);
  const [manageForm, setManageForm] = useState({ name: '', email: '', phone: '', hourlyRate: '', serviceRate: '', password: '', canClean: true, canDeliver: false, deliveryRate: '', employmentType: 'auto' as 'auto' | 'cdi' });
  const [saving, setSaving] = useState(false);
  // Transfert en bloc : l'intervenant qui reprend, et le travail en cours.
  const [transfertVers, setTransfertVers] = useState('');
  const [transfertEnCours, setTransfertEnCours] = useState(false);

  const month = moisParis();

  const load = useCallback(async () => {
    // 90 jours + le futur : le mois en cours (heures, paie), les missions à venir
    // (transfert) et un récent « Terminées » — pas tout l'historique.
    const [c, m, p] = await Promise.all([getCleaners(), getMissionsDB(addDaysStr(-JOURS_CLEANERS)), getPaymentsDB()]);
    setCleaners(c as CleanerRow[]);
    setMissions(m);
    setPayments(p);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleToggleActive(id: string, currentStatus: string) {
    await setCleanerActive(id, currentStatus !== 'active');
    await load();
  }

  function openManage(c: CleanerRow) {
    setManaging(c.id);
    setManageForm({
      name: c.name ?? '', email: c.email ?? '', phone: c.phone ?? '',
      hourlyRate: String(c.hourly_rate ?? ''),
      serviceRate: c.service_rate != null ? String(c.service_rate) : '',
      password: '',
      canClean: c.can_clean ?? true, canDeliver: c.can_deliver ?? false,
      deliveryRate: c.delivery_rate != null ? String(c.delivery_rate) : '',
      employmentType: (c.employment_type ?? 'auto') as 'auto' | 'cdi',
    });
  }

  // Enregistre en une fois : infos + tarifs + mot de passe (si renseigné)
  async function handleSaveManage(id: string) {
    if (!manageForm.name.trim() || !manageForm.email.trim()) return;
    setSaving(true);
    await updateCleanerInfoDB(id, { name: manageForm.name.trim(), email: manageForm.email.trim(), phone: manageForm.phone.trim() || undefined });
    await updateCleanerHourlyRateDB(id, Number(manageForm.hourlyRate) || 0);
    await updateCleanerServiceRateDB(id, Number(manageForm.serviceRate) > 0 ? Number(manageForm.serviceRate) : null);
    await updateCleanerCapabilitiesDB(id, { canClean: manageForm.canClean, canDeliver: manageForm.canDeliver });
    await updateCleanerDeliveryRateDB(id, manageForm.canDeliver ? (Number(manageForm.deliveryRate) || 0) : 0);
    await updateCleanerEmploymentTypeDB(id, manageForm.employmentType);
    if (manageForm.password.trim()) await updateCleanerPasswordDB(id, manageForm.password.trim());
    setManaging(null);
    await load();
    setSaving(false);
  }

  async function handleDeleteCleaner(id: string, name: string) {
    const ok = await confirm({
      title: `Supprimer « ${name} » ?`,
      message: 'Ses missions passées sont conservées (sans cleaner assigné). Cette action est définitive.',
      confirmLabel: 'Supprimer', danger: true,
    });
    if (!ok) return;
    await deleteCleanerDB(id);
    await load();
    toast('Cleaner supprimé.', 'success');
  }

  // ── Transférer toutes les missions à venir d'un intervenant ────────────────
  // Arrêt maladie, congés, départ : on reprend sa semaine d'un geste plutôt que
  // mission par mission à 6h du matin. Le périmètre exact et le recalcul de la
  // paie sont décidés par le serveur (cf. lib/reassign.ts).
  async function handleTransfert(source: CleanerRow, nombre: number) {
    const cible = cleaners.find(c => c.id === transfertVers);
    const motif = refusTransfert(source.id, transfertVers, nombre);
    if (motif) { toast(motif, 'error'); return; }

    const ok = await confirm({
      title: `Transférer ${nombre} mission${nombre > 1 ? 's' : ''} ?`,
      message: `${source.name} n'aura plus ces interventions, ${cible?.name ?? 'l’intervenant choisi'} les reprend. `
        + `Les missions déjà terminées ou en cours ne bougent pas, et la paie est recalculée au taux de ${cible?.name ?? 'l’intervenant'}.`,
      confirmLabel: 'Transférer',
    });
    if (!ok) return;

    setTransfertEnCours(true);
    const res = await reassignCleanerMissionsDB(source.id, transfertVers);
    setTransfertEnCours(false);
    if (res.error) { toast(res.error, 'error'); return; }
    setTransfertVers('');
    await load();
    toast(`${res.count} mission${res.count > 1 ? 's' : ''} transférée${res.count > 1 ? 's' : ''}.`, 'success');
  }

  async function handleAddCleaner(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await createCleaner({
      name: form.name, email: form.email,
      phone: form.phone || undefined,
      password: form.password || 'cleaner123',
      hourlyRate: form.hourlyRate ? Number(form.hourlyRate) : undefined,
      canClean: form.canClean, canDeliver: form.canDeliver,
      deliveryRate: form.canDeliver ? (Number(form.deliveryRate) || 0) : 0,
    });
    await load();
    setForm(emptyForm);
    setShowForm(false);
    setSaving(false);
  }

  async function handlePay(cleanerId: string, cleanerName: string, missionIds: string[], amount: number) {
    await createPaymentDB({ cleanerId, cleanerName, amount, missionIds, month });
    await load();
  }

  function getPayData(cleanerId: string) {
    const paidIds = payments.filter(p => p.cleanerId === cleanerId && p.month === month).flatMap(p => p.missionIds);
    const completedThisMonth = missions.filter(m => m.cleanerId === cleanerId && m.status === 'completed' && m.date.startsWith(month));
    const unpaid = completedThisMonth.filter(m => !paidIds.includes(m.id));
    const unpaidTotal = unpaid.reduce((s, m) => s + (m.cleanerGain ?? 0), 0);
    const paidTotal = payments.filter(p => p.cleanerId === cleanerId && p.month === month).reduce((s, p) => s + p.amount, 0);
    const historyPayments = payments.filter(p => p.cleanerId === cleanerId).sort((a, b) => b.date.localeCompare(a.date));
    return { completedThisMonth, unpaid, unpaidTotal, paidTotal, historyPayments };
  }

  if (loading) return <Loading className="p-4 md:p-6 text-sm" />;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#1A1A1A' }}>Cleaners</h1>
          <p className="text-sm mt-1" style={{ color: '#A8A09A' }}>{cleaners.filter(c => c.status === 'active').length} actif{cleaners.filter(c => c.status === 'active').length > 1 ? 's' : ''} · {cleaners.length} total</p>
        </div>
        {tab === 'Profils' && (
          <button onClick={() => setShowForm(s => !s)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all"
            style={{ backgroundColor: showForm ? '#F5F3EF' : '#C9A84C', color: showForm ? '#7A7068' : '#1A1A1A' }}>
            <span>{showForm ? '✕' : '+'}</span>
            {showForm ? 'Annuler' : 'Ajouter un cleaner'}
          </button>
        )}
      </div>

      <div className="flex gap-1 mb-6 p-1 rounded-2xl w-fit" style={{ backgroundColor: '#F5F3EF' }}>
        {TABS_MAIN.map(t => (
          <button key={t} onClick={() => setTab(t)} className="px-5 py-2 rounded-xl text-sm font-medium transition-all"
            style={{ backgroundColor: tab === t ? '#FFFFFF' : 'transparent', color: tab === t ? '#1A1A1A' : '#A8A09A', boxShadow: tab === t ? '0 1px 3px rgba(0,0,0,0.08)' : 'none' }}>
            {t}
          </button>
        ))}
      </div>

      {/* ══ TAB : PROFILS ══ */}
      {tab === 'Profils' && (
        <>
          {showForm && (
            <form onSubmit={handleAddCleaner} className="rounded-2xl border p-6 mb-6" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
              <h2 className="font-semibold mb-5" style={{ color: '#1A1A1A' }}>Nouveau cleaner</h2>
              <div className="grid md:grid-cols-2 gap-4 mb-5">
                {[
                  { label: 'Nom complet', key: 'name', placeholder: 'Sophie Martin', required: true, type: 'text' },
                  { label: 'Email', key: 'email', placeholder: 'sophie@email.com', required: true, type: 'email' },
                  { label: 'Téléphone', key: 'phone', placeholder: '06 12 34 56 78', required: false, type: 'text' },
                  { label: 'Mot de passe', key: 'password', placeholder: 'Par défaut : cleaner123', required: false, type: 'password' },
                ].map(f => (
                  <div key={f.key}>
                    <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#7A7068' }}>{f.label}</label>
                    <input required={f.required} type={f.type} value={(form as any)[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                      placeholder={f.placeholder} className="w-full px-4 py-3 rounded-xl text-sm border" style={inputStyle}
                      onFocus={e => (e.currentTarget.style.borderColor = '#C9A84C')} onBlur={e => (e.currentTarget.style.borderColor = '#E8E4DC')} />
                  </div>
                ))}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#7A7068' }}>Taux horaire cleaner (€ / heure)</label>
                  <input type="number" min="0" step="0.5" value={form.hourlyRate} onChange={e => setForm(p => ({ ...p, hourlyRate: e.target.value }))}
                    placeholder="12" className="w-full px-4 py-3 rounded-xl text-sm border" style={inputStyle}
                    onFocus={e => (e.currentTarget.style.borderColor = '#C9A84C')} onBlur={e => (e.currentTarget.style.borderColor = '#E8E4DC')} />
                  <p className="text-xs mt-1.5" style={{ color: '#A8A09A' }}>Gain par mission = taux horaire × durée du ménage ÷ 60</p>
                </div>
                <CapabilityToggles canClean={form.canClean} canDeliver={form.canDeliver}
                  onChange={caps => setForm(p => ({ ...p, ...caps }))}
                  deliveryRate={form.deliveryRate} onRateChange={v => setForm(p => ({ ...p, deliveryRate: v }))} />
              </div>
              <button type="submit" disabled={saving} className="px-6 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
                {saving ? 'Création...' : 'Ajouter le cleaner'}
              </button>
            </form>
          )}

          <div className="space-y-4">
            {cleaners.map(cleaner => {
              const isActive = cleaner.status === 'active';
              const cm = missions.filter(m => m.cleanerId === cleaner.id);
              const completed = cm.filter(m => m.status === 'completed').length;
              const upcoming = cm.filter(m => ['accepted', 'in_progress'].includes(m.status)).length;
              // Heures du mois = le travail au temps (ménage, intervention). Les livraisons
              // sont payées au forfait et ne comptent pas dans les heures travaillées.
              const hoursMonth = cm.filter(m => m.status === 'completed' && m.date.startsWith(month) && estAuTemps(m.service)).reduce((s, m) => s + m.duration, 0);

              return (
                <div key={cleaner.id} className="rounded-2xl border overflow-hidden" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC', opacity: isActive ? 1 : 0.65 }}>
                  <div className="px-4 md:px-6 py-5 flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold shrink-0" style={{ backgroundColor: isActive ? '#C9A84C18' : '#F5F3EF', color: isActive ? '#C9A84C' : '#A8A09A' }}>
                      {cleaner.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold" style={{ color: '#1A1A1A' }}>{cleaner.name}</h3>
                        {cleaner.can_deliver && (
                          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: '#C48A2A15', color: '#C48A2A' }}>
                            <Icon name="delivery" size={12} /> {capabilitiesLabel(cleaner)}
                          </span>
                        )}
                        {!isActive && <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: '#F5F3EF', color: '#B85A50' }}>Désactivé</span>}
                      </div>
                      {cleaner.email && (
                        <a href={`mailto:${cleaner.email}`} className="text-xs mt-0.5 block hover:underline" style={{ color: '#A8A09A' }}>{cleaner.email}</a>
                      )}
                      {cleaner.phone && (
                        <a href={`tel:${cleaner.phone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1.5 text-xs mt-0.5 font-medium hover:underline" style={{ color: '#3E63DD' }}>
                          <Icon name="phone" size={11} />{cleaner.phone}
                        </a>
                      )}
                    </div>
                    <button onClick={() => (managing === cleaner.id ? setManaging(null) : openManage(cleaner))}
                      className="shrink-0 px-4 py-2 rounded-xl text-xs font-semibold border transition-all"
                      style={{ borderColor: managing === cleaner.id ? '#C9A84C' : '#E8E4DC', backgroundColor: managing === cleaner.id ? '#C9A84C12' : '#FAFAF8', color: managing === cleaner.id ? '#C9A84C' : '#7A7068' }}>
                      {managing === cleaner.id ? 'Fermer' : 'Gérer'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 px-4 md:px-6 pb-5">
                    {[{ v: completed, l: `Terminées · ${JOURS_CLEANERS} j`, c: '#1A1A1A' }, { v: upcoming, l: 'À venir', c: '#1A1A1A' }, { v: `${hoursMonth}h`, l: 'Ce mois', c: '#C9A84C' }].map(s => (
                      <div key={s.l} className="rounded-xl p-3 text-center" style={{ backgroundColor: '#F8F6F2' }}>
                        <p className="text-xl font-bold" style={{ color: s.c }}>{s.v}</p>
                        <p className="text-xs mt-0.5" style={{ color: '#A8A09A' }}>{s.l}</p>
                      </div>
                    ))}
                  </div>

                  {managing !== cleaner.id ? (
                    <div className="px-4 md:px-6 pb-5 border-t pt-4" style={{ borderColor: '#F2EFE9' }}>
                      <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#7A7068' }}>Tarifs</p>
                      <div className="flex items-center gap-4 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-bold" style={{ color: cleaner.hourly_rate ? '#1A1A1A' : '#A8A09A' }}>{cleaner.hourly_rate ? money(cleaner.hourly_rate) : '—'}</span>
                          {cleaner.hourly_rate ? <span className="text-xs" style={{ color: '#A8A09A' }}>/ heure</span> : null}
                        </div>
                        {(cleaner.service_rate ?? 0) > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-bold" style={{ color: '#3F5A78' }}>{money(cleaner.service_rate ?? 0)}</span>
                            <span className="text-xs" style={{ color: '#A8A09A' }}>/ heure (services)</span>
                          </div>
                        )}
                        {cleaner.can_deliver && (
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-bold" style={{ color: cleaner.delivery_rate ? '#C48A2A' : '#A8A09A' }}>{cleaner.delivery_rate ? money(cleaner.delivery_rate) : '—'}</span>
                            <span className="text-xs" style={{ color: '#A8A09A' }}>/ livraison</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="px-4 md:px-6 pb-5 border-t pt-4 space-y-4" style={{ borderColor: '#F2EFE9' }}>
                      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#7A7068' }}>Modifier le cleaner</p>
                      <div className="grid md:grid-cols-2 gap-3">
                        {[
                          { key: 'name', label: 'Nom complet', type: 'text' },
                          { key: 'email', label: 'Email', type: 'email' },
                          { key: 'phone', label: 'Téléphone', type: 'text' },
                          { key: 'password', label: 'Nouveau mot de passe', type: 'password' },
                        ].map(f => (
                          <div key={f.key}>
                            <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: '#7A7068' }}>{f.label}</label>
                            <input type={f.type} value={(manageForm as any)[f.key]} onChange={e => setManageForm(p => ({ ...p, [f.key]: e.target.value }))}
                              placeholder={f.key === 'password' ? 'Laisser vide pour ne pas changer' : ''}
                              className="w-full px-4 py-2.5 rounded-xl text-sm border" style={inputStyle}
                              onFocus={e => (e.currentTarget.style.borderColor = '#C9A84C')} onBlur={e => (e.currentTarget.style.borderColor = '#E8E4DC')} />
                          </div>
                        ))}
                        <div>
                          <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: '#7A7068' }}>Taux horaire cleaner (€ / heure)</label>
                          <input type="number" min="0" step="0.5" value={manageForm.hourlyRate} onChange={e => setManageForm(p => ({ ...p, hourlyRate: e.target.value }))}
                            className="w-full px-4 py-2.5 rounded-xl text-sm border" style={inputStyle}
                            onFocus={e => (e.currentTarget.style.borderColor = '#C9A84C')} onBlur={e => (e.currentTarget.style.borderColor = '#E8E4DC')} />
                        </div>
                        {/* Autre travail que le ménage (intervention, course) : un autre taux. */}
                        <div>
                          <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: '#7A7068' }}>Taux services — intervention, course (€ / heure)</label>
                          <input type="number" min="0" step="0.5" value={manageForm.serviceRate} onChange={e => setManageForm(p => ({ ...p, serviceRate: e.target.value }))}
                            placeholder="Vide = même taux que le ménage"
                            className="w-full px-4 py-2.5 rounded-xl text-sm border" style={inputStyle}
                            onFocus={e => (e.currentTarget.style.borderColor = '#C9A84C')} onBlur={e => (e.currentTarget.style.borderColor = '#E8E4DC')} />
                        </div>
                        <CapabilityToggles canClean={manageForm.canClean} canDeliver={manageForm.canDeliver}
                          onChange={caps => setManageForm(p => ({ ...p, ...caps }))}
                          deliveryRate={manageForm.deliveryRate} onRateChange={v => setManageForm(p => ({ ...p, deliveryRate: v }))} />
                        {/* Type de contrat — impacte le coût réel (charges patronales sur un CDI). */}
                        <div>
                          <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: '#7A7068' }}>Type de contrat</label>
                          <div className="flex gap-2">
                            {(['auto', 'cdi'] as const).map(t => (
                              <button key={t} type="button" onClick={() => setManageForm(p => ({ ...p, employmentType: t }))}
                                className="flex-1 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all"
                                style={{ borderColor: manageForm.employmentType === t ? '#C9A84C' : '#E8E4DC', backgroundColor: manageForm.employmentType === t ? '#C9A84C12' : '#FFFFFF', color: manageForm.employmentType === t ? '#C9A84C' : '#7A7068' }}>
                                {t === 'auto' ? 'Auto-entrepreneur' : 'CDI (charges)'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleSaveManage(cleaner.id)} disabled={saving || !manageForm.name.trim() || !manageForm.email.trim()} className="px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
                          {saving ? 'Enregistrement...' : 'Enregistrer'}
                        </button>
                        <button onClick={() => setManaging(null)} className="px-5 py-2.5 rounded-xl text-sm font-medium border" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>Annuler</button>
                      </div>
                      {/* Reprendre la tournée de quelqu'un en un geste. On annonce
                          le nombre et la période AVANT : un bouton qui déplace vingt
                          missions sans le dire est un bouton qu'on n'ose pas cliquer. */}
                      {(() => {
                        const ap = apercuTransfert(
                          missions.map(mi => ({ id: mi.id, status: mi.status, date: mi.date, cleanerId: mi.cleanerId })),
                          cleaner.id, todayStr());
                        const autres = cleaners.filter(c => c.id !== cleaner.id && c.status === 'active');
                        return (
                          <div className="pt-3 border-t" style={{ borderColor: '#F2EFE9' }}>
                            <p className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: '#7A7068' }}>Transférer ses missions</p>
                            {ap.nombre === 0 ? (
                              <p className="text-xs" style={{ color: '#A8A09A' }}>Aucune mission à venir à transférer.</p>
                            ) : (
                              <>
                                <p className="text-xs mb-2" style={{ color: '#7A7068' }}>
                                  <strong style={{ color: '#1A1A1A' }}>{ap.nombre} mission{ap.nombre > 1 ? 's' : ''}</strong>
                                  {ap.premiere && (
                                    ap.derniere && ap.derniere !== ap.premiere
                                      ? <> du {fmtJour(ap.premiere)} au {fmtJour(ap.derniere)}</>
                                      : <> le {fmtJour(ap.premiere)}</>
                                  )}. Les missions terminées ou en cours ne bougent pas.
                                </p>
                                <div className="flex flex-wrap gap-2 items-center">
                                  <select value={transfertVers} onChange={e => setTransfertVers(e.target.value)}
                                    className="flex-1 min-w-[180px] px-4 py-2.5 rounded-xl text-sm border appearance-none"
                                    style={{ ...inputStyle, color: transfertVers ? '#1A1A1A' : '#A8A09A' }}>
                                    <option value="">Qui reprend ces missions ?</option>
                                    {autres.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                  </select>
                                  <button onClick={() => handleTransfert(cleaner, ap.nombre)}
                                    disabled={!transfertVers || transfertEnCours}
                                    className="px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
                                    style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
                                    {transfertEnCours ? 'Transfert…' : 'Transférer'}
                                  </button>
                                </div>
                                {autres.length === 0 && (
                                  <p className="text-xs mt-2" style={{ color: '#A8A09A' }}>Aucun autre intervenant actif pour reprendre.</p>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })()}

                      <div className="flex flex-wrap gap-2 pt-3 border-t" style={{ borderColor: '#F2EFE9' }}>
                        <button onClick={() => handleToggleActive(cleaner.id, cleaner.status)} className="px-4 py-2 rounded-xl text-xs font-semibold border"
                          style={{ borderColor: isActive ? '#E8E4DC' : '#C9A84C', backgroundColor: isActive ? '#FAFAF8' : '#C9A84C12', color: isActive ? '#B85A50' : '#C9A84C' }}>
                          {isActive ? 'Désactiver le compte' : 'Activer le compte'}
                        </button>
                        <button onClick={() => handleDeleteCleaner(cleaner.id, cleaner.name)} className="px-4 py-2 rounded-xl text-xs font-semibold border"
                          style={{ borderColor: '#B85A5040', backgroundColor: '#B85A5010', color: '#B85A50' }}>
                          Supprimer définitivement
                        </button>
                      </div>

                      <IncidentPanel cleanerId={cleaner.id} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ══ TAB : PAIE ══ */}
      {tab === 'Paie' && (
        <div className="space-y-6">
          {cleaners.filter(c => c.status === 'active').map(cleaner => {
            const { completedThisMonth, unpaid, unpaidTotal, paidTotal, historyPayments } = getPayData(cleaner.id);
            return (
              <div key={cleaner.id} className="rounded-2xl border overflow-hidden" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
                <div className="px-4 md:px-6 py-4 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: '#F2EFE9' }}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold" style={{ backgroundColor: '#C9A84C18', color: '#C9A84C' }}>{cleaner.name.charAt(0)}</div>
                    <div>
                      <p className="font-semibold" style={{ color: '#1A1A1A' }}>{cleaner.name}</p>
                      <p className="text-xs" style={{ color: '#A8A09A' }}>{completedThisMonth.length} mission{completedThisMonth.length > 1 ? 's' : ''} ce mois</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs mb-1" style={{ color: '#A8A09A' }}>Déjà payé ce mois</p>
                    <p className="text-lg font-bold" style={{ color: '#5A8A6A' }}>{money(paidTotal)}</p>
                  </div>
                </div>

                <div className="px-4 md:px-6 py-4">
                  <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#7A7068' }}>
                    À payer ce mois — <span style={{ color: unpaidTotal > 0 ? '#C48A2A' : '#5A8A6A' }}>{money(unpaidTotal)}</span>
                  </p>
                  {unpaid.length === 0 ? (
                    <p className="text-sm py-2" style={{ color: '#5A8A6A' }}>✓ Tout est payé ce mois</p>
                  ) : (
                    <>
                      <div className="space-y-2 mb-4">
                        {unpaid.map(m => (
                          <div key={m.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl" style={{ backgroundColor: '#F8F6F2' }}>
                            <div>
                              <p className="text-sm font-medium" style={{ color: '#1A1A1A' }}>{m.property}</p>
                              <p className="text-xs" style={{ color: '#A8A09A' }}>{m.date} · {formatDuration(m.missionDurationMinutes)} · {m.type}</p>
                            </div>
                            <span className="text-sm font-semibold" style={{ color: '#C9A84C' }}>{money(m.cleanerGain ?? 0)}</span>
                          </div>
                        ))}
                      </div>
                      <button onClick={() => handlePay(cleaner.id, cleaner.name, unpaid.map(m => m.id), unpaidTotal)}
                        className="w-full py-3 rounded-xl text-sm font-semibold" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
                        Marquer comme payé — {money(unpaidTotal)}
                      </button>
                    </>
                  )}
                </div>

                {historyPayments.length > 0 && (
                  <div className="px-4 md:px-6 pb-5 border-t pt-4" style={{ borderColor: '#F2EFE9' }}>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#7A7068' }}>Historique paiements</p>
                    <div className="space-y-2">
                      {historyPayments.map(p => (
                        <div key={p.id} className="flex items-center justify-between">
                          <div>
                            <p className="text-sm" style={{ color: '#1A1A1A' }}>{p.month}</p>
                            <p className="text-xs" style={{ color: '#A8A09A' }}>Payé le {p.date} · {p.missionIds.length} mission{p.missionIds.length > 1 ? 's' : ''}</p>
                          </div>
                          <span className="text-sm font-semibold" style={{ color: '#5A8A6A' }}>{money(p.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Capacités d'un cleaner : nettoyage / livraison ──────────────────────────────
// Détermine les missions qu'on peut lui attribuer. Défaut : nettoyage seul.
function CapabilityToggles({ canClean, canDeliver, onChange, deliveryRate, onRateChange }: {
  canClean: boolean; canDeliver: boolean;
  onChange: (caps: { canClean: boolean; canDeliver: boolean }) => void;
  deliveryRate: string;
  onRateChange: (v: string) => void;
}) {
  return (
    <div className="md:col-span-2">
      <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#7A7068' }}>Prestations</label>
      <div className="flex gap-2 flex-wrap">
        <button type="button" onClick={() => onChange({ canClean: !canClean, canDeliver })}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all"
          style={{ borderColor: canClean ? '#C9A84C' : '#E8E4DC', backgroundColor: canClean ? '#C9A84C12' : '#FFFFFF', color: canClean ? '#C9A84C' : '#7A7068' }}>
          <span className="w-4 h-4 rounded flex items-center justify-center" style={{ color: '#1A1A1A', backgroundColor: canClean ? '#C9A84C' : '#E8E4DC' }}>
            {canClean && <Icon name="check" size={11} />}
          </span>
          Nettoyage
        </button>
        <button type="button" onClick={() => onChange({ canClean, canDeliver: !canDeliver })}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all"
          style={{ borderColor: canDeliver ? '#C9A84C' : '#E8E4DC', backgroundColor: canDeliver ? '#C9A84C12' : '#FFFFFF', color: canDeliver ? '#C9A84C' : '#7A7068' }}>
          <span className="w-4 h-4 rounded flex items-center justify-center" style={{ color: '#1A1A1A', backgroundColor: canDeliver ? '#C9A84C' : '#E8E4DC' }}>
            {canDeliver && <Icon name="check" size={11} />}
          </span>
          Livraison
        </button>
      </div>
      <p className="text-xs mt-1.5" style={{ color: '#A8A09A' }}>Ce que ce cleaner peut réaliser. Détermine les missions qu&apos;on peut lui attribuer.</p>

      {/* Montant par livraison — visible et modifiable par l'admin uniquement. */}
      {canDeliver && (
        <div className="mt-3">
          <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#7A7068' }}>Montant par livraison (€)</label>
          <input type="number" min="0" step="0.5" value={deliveryRate} onChange={e => onRateChange(e.target.value)}
            placeholder="Ex : 4" className="w-full md:w-48 px-4 py-2.5 rounded-xl text-sm border" style={inputStyle}
            onFocus={e => (e.currentTarget.style.borderColor = '#C9A84C')} onBlur={e => (e.currentTarget.style.borderColor = '#E8E4DC')} />
          <p className="text-xs mt-1.5" style={{ color: '#A8A09A' }}>Gain fixe par mission de livraison, indépendant de la durée.</p>
        </div>
      )}
    </div>
  );
}

// ── Incidents RH (admin) : signaler + historique. Réservé à l'admin. ────────────
// Incidents directement imputés au cleaner (les incidents externes se signalent
// depuis une mission). « oubli_majeur » reste accepté pour l'historique.
const INCIDENT_TYPES: RhIncidentType[] = ['retour_negatif', 'oubli', 'qualite_insuffisante', 'degradation_non_signalee', 'autre'];

function IncidentPanel({ cleanerId }: { cleanerId: string }) {
  const [incidents, setIncidents] = useState<RhIncident[]>([]);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<RhIncidentType>('retour_negatif');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setIncidents(await getIncidentsForCleanerDB(cleanerId));
  }, [cleanerId]);
  useEffect(() => { load(); }, [load]);

  async function submit() {
    setBusy(true);
    await createIncidentDB({ cleanerId, type, note: note.trim() || undefined });
    setNote(''); setOpen(false); setBusy(false);
    await load();
  }
  async function remove(inc: RhIncident) {
    await deleteIncidentDB(inc.id, cleanerId);
    await load();
  }

  return (
    <div className="pt-3 border-t" style={{ borderColor: '#F2EFE9' }}>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#7A7068' }}>
          Incidents {incidents.length > 0 && <span style={{ color: '#B85A50' }}>· {incidents.length}</span>}
        </p>
        {!open && (
          <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border"
            style={{ borderColor: '#B85A5040', backgroundColor: '#B85A5010', color: '#B85A50' }}>
            <Icon name="plus" size={14} /> Signaler un incident
          </button>
        )}
      </div>

      {open && (
        <div className="rounded-xl p-3 mb-3 space-y-3" style={{ backgroundColor: '#F8F6F2' }}>
          <div className="flex flex-wrap gap-1.5">
            {INCIDENT_TYPES.map(t => (
              <button key={t} onClick={() => setType(t)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                style={{ backgroundColor: type === t ? '#B85A50' : '#FFFFFF', color: type === t ? '#FFFFFF' : '#7A7068', border: '1px solid #E8E4DC' }}>
                {INCIDENT_LABEL[t]}
              </button>
            ))}
          </div>
          <input value={note} onChange={e => setNote(e.target.value)}
            placeholder="Note (facultatif)"
            className="w-full px-3 py-2 rounded-lg text-sm border" style={inputStyle} />
          <div className="flex gap-2">
            <button onClick={submit} disabled={busy}
              className="px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
              style={{ backgroundColor: '#B85A50', color: '#FFFFFF' }}>
              {busy ? '...' : 'Enregistrer l’incident'}
            </button>
            <button onClick={() => { setOpen(false); setNote(''); }}
              className="px-4 py-2 rounded-lg text-xs border" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>
              Annuler
            </button>
          </div>
        </div>
      )}

      {incidents.length > 0 && (
        <div className="space-y-1.5">
          {incidents.map(inc => (
            <div key={inc.id} className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ backgroundColor: '#FAFAF8' }}>
              <div className="min-w-0">
                <p className="text-xs font-medium" style={{ color: '#1A1A1A' }}>{INCIDENT_LABEL[inc.type]}</p>
                <p className="text-xs truncate" style={{ color: '#A8A09A' }}>{inc.date}{inc.note ? ` · ${inc.note}` : ''}</p>
              </div>
              <button onClick={() => remove(inc)} style={{ color: '#A8A09A' }} aria-label="Supprimer l’incident">
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
