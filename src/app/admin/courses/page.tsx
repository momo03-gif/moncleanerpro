'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { Mission } from '@/lib/types';
import { money } from '@/lib/format';
import { libelleMois } from '@/lib/prestataireApi';
import { avancesParCleaner, depensesSocieteParMois, depasseBudget, moisCourant, montantTicket, COURSE_PAYEURS, type AvancesCleaner, type CoursePayeur } from '@/lib/course';
import Loading from '@/components/Loading';
import { useFeedback } from '@/contexts/FeedbackContext';

// ════════════════════════════════════════════════════════════════════════════
//  Courses & avances — l'argent des courses / achats (machine à café, double
//  de clé…), en deux circuits qu'on ne mélange jamais :
//   • AVANCES : l'intervenant a payé avec son argent → on lui doit un
//     remboursement (note de frais), à part OU ajouté à sa paie d'un mois ;
//   • CARTE DE LA SOCIÉTÉ : rien à rembourser, à pointer avec le relevé.
//  Dans les deux cas, le client rembourse les achats au réel sur sa facture.
// ════════════════════════════════════════════════════════════════════════════

const chargerDb = () => import('@/lib/db');
const dateCourte = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });

export default function CoursesPage() {
  const { toast, confirm } = useFeedback();
  const [courses, setCourses] = useState<Mission[] | null>(null);
  const [onglet, setOnglet] = useState<'avances' | 'societe'>('avances');
  const [voirRemboursees, setVoirRemboursees] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [moisPaie, setMoisPaie] = useState(moisCourant());

  const charger = useCallback(async () => {
    const { getErrandMissionsDB } = await chargerDb();
    setCourses(await getErrandMissionsDB());
  }, []);
  useEffect(() => {
    let vivant = true;
    (async () => {
      const { getErrandMissionsDB } = await chargerDb();
      const lues = await getErrandMissionsDB();
      if (vivant) setCourses(lues);
    })();
    return () => { vivant = false; };
  }, []);

  const avances = useMemo(() => avancesParCleaner(courses ?? []), [courses]);
  const societe = useMemo(() => depensesSocieteParMois(courses ?? []), [courses]);
  const totalDu = avances.reduce((s, g) => s + g.aRembourser, 0);
  const totalSociete = societe.reduce((s, g) => s + g.total, 0);
  // Une intervention sans matériel n'a pas de ticket : seules les courses en exigent un.
  const sansTicket = (courses ?? []).filter(m => m.service === 'errand' && m.status === 'completed' && !((m.errandSpent ?? 0) > 0));

  async function rembourser(ids: string[], rembourse: boolean, surPaie?: string) {
    setEnvoi(true);
    const { setErrandReimbursedDB } = await chargerDb();
    const erreurs = (await Promise.all(ids.map(id => setErrandReimbursedDB(id, rembourse, surPaie)))).filter(r => r.error);
    setEnvoi(false);
    if (erreurs.length) toast(erreurs[0].error!, 'error');
    else toast(!rembourse ? 'Remboursement annulé.' : surPaie ? `Ajouté à la paie de ${libelleMois(surPaie)}.` : 'Marqué remboursé.', 'success');
    await charger();
  }

  async function toutSurPaie(g: AvancesCleaner<Mission>) {
    const ids = g.courses.filter(m => !m.errandReimbursedAt).map(m => m.id);
    if (!ids.length) return;
    const ok = await confirm({
      title: `Ajouter ${money(g.aRembourser)} à la paie de ${g.cleanerName} ?`,
      message: `Le montant apparaîtra sur sa fiche de paie de ${libelleMois(moisPaie)}, en « remboursement d’avance » (frais, hors salaire), et sera versé avec sa paie.`,
      confirmLabel: 'Ajouter à sa paie',
    });
    if (ok) await rembourser(ids, true, moisPaie);
  }

  async function toutRembourser(g: AvancesCleaner<Mission>) {
    const ids = g.courses.filter(m => !m.errandReimbursedAt).map(m => m.id);
    if (!ids.length) return;
    const ok = await confirm({
      title: `Rembourser ${money(g.aRembourser)} à ${g.cleanerName} ?`,
      message: `${ids.length} course${ids.length > 1 ? 's' : ''} passe${ids.length > 1 ? 'nt' : ''} en « remboursé ». Faites le virement à part de sa paie.`,
      confirmLabel: 'Marquer remboursé',
    });
    if (ok) await rembourser(ids, true);
  }

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ color: '#1A1A1A' }}>Courses &amp; avances</h1>
        <p className="text-sm mt-1" style={{ color: '#A8A09A' }}>
          L’argent des courses / achats. Le client rembourse les achats au réel sur sa facture ; ici, ce que nous devons aux intervenants et ce que la carte a payé.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="rounded-2xl border p-4" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
          <p className="text-xs" style={{ color: '#A8A09A' }}>À rembourser aux intervenants</p>
          <p className="text-xl font-bold mt-0.5" style={{ color: totalDu > 0 ? '#C48A2A' : '#1A1A1A' }}>{money(totalDu)}</p>
        </div>
        <div className="rounded-2xl border p-4" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
          <p className="text-xs" style={{ color: '#A8A09A' }}>Payé avec la carte de la société</p>
          <p className="text-xl font-bold mt-0.5" style={{ color: '#1A1A1A' }}>{money(totalSociete)}</p>
        </div>
      </div>

      <div className="flex gap-1 mb-5 p-1 rounded-2xl w-fit" style={{ backgroundColor: '#F5F3EF' }}>
        {([['avances', 'Avances des intervenants'], ['societe', 'Carte de la société']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setOnglet(k)} className="px-4 py-2 rounded-xl text-sm font-medium"
            style={{ backgroundColor: onglet === k ? '#FFFFFF' : 'transparent', color: onglet === k ? '#1A1A1A' : '#A8A09A' }}>
            {l}
          </button>
        ))}
      </div>

      {sansTicket.length > 0 && (
        <div className="rounded-2xl border mb-5 overflow-hidden" style={{ backgroundColor: '#FFFFFF', borderColor: '#C48A2A40' }}>
          <p className="text-xs px-4 py-2.5 border-b font-semibold" style={{ backgroundColor: '#C48A2A12', color: '#9A6A1E', borderColor: '#F2EFE9' }}>
            {sansTicket.length} course{sansTicket.length > 1 ? 's' : ''} terminée{sansTicket.length > 1 ? 's' : ''} sans ticket : renseignez le montant directement.
          </p>
          {sansTicket.map(m => <SaisieTicket key={m.id} m={m} onSaved={charger} />)}
        </div>
      )}

      {courses === null ? <Loading variant="skeleton" rows={3} /> : onglet === 'avances' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <label className="flex items-center gap-2 text-xs cursor-pointer select-none" style={{ color: '#7A7068' }}>
              <input type="checkbox" checked={voirRemboursees} onChange={e => setVoirRemboursees(e.target.checked)} className="accent-[#C9A84C]" />
              Afficher aussi les avances déjà remboursées
            </label>
            <label className="flex items-center gap-2 text-xs" style={{ color: '#7A7068' }}>
              Mois de paie
              <input type="month" value={moisPaie} onChange={e => e.target.value && setMoisPaie(e.target.value)}
                className="px-2 py-1 rounded-lg border text-xs" style={{ borderColor: '#E8E4DC', color: '#1A1A1A' }} />
            </label>
          </div>
          {avances.filter(g => voirRemboursees || g.aRembourser > 0).length === 0 ? (
            <Vide texte="Aucune avance à rembourser." />
          ) : (
            <div className="space-y-3">
              {avances.filter(g => voirRemboursees || g.aRembourser > 0).map(g => (
                <div key={g.cleanerId} className="rounded-2xl border overflow-hidden" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
                  <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b" style={{ borderColor: '#F2EFE9' }}>
                    <div>
                      <p className="font-semibold" style={{ color: '#1A1A1A' }}>{g.cleanerName}</p>
                      <p className="text-xs" style={{ color: '#A8A09A' }}>
                        À rembourser : <b style={{ color: g.aRembourser > 0 ? '#C48A2A' : '#7A7068' }}>{money(g.aRembourser)}</b>
                        {g.rembourse > 0 && <> · déjà remboursé : {money(g.rembourse)}</>}
                      </p>
                    </div>
                    {g.aRembourser > 0 && (
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => toutSurPaie(g)} disabled={envoi}
                          className="px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-50" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
                          Ajouter à sa paie ({libelleMois(moisPaie)})
                        </button>
                        <button onClick={() => toutRembourser(g)} disabled={envoi}
                          className="px-3 py-2 rounded-xl text-xs font-semibold border disabled:opacity-50" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>
                          Remboursé à part
                        </button>
                      </div>
                    )}
                  </div>
                  {g.courses.filter(m => voirRemboursees || !m.errandReimbursedAt).map(m => (
                    <LigneCourse key={m.id} m={m}>
                      {m.errandReimbursedAt ? (
                        <button onClick={() => rembourser([m.id], false)} disabled={envoi}
                          className="text-[11px] px-2 py-1 rounded-lg border disabled:opacity-50" style={{ borderColor: '#E8E4DC', color: '#3F6B4F' }}>
                          {m.errandPayPeriod
                            ? `Sur la paie de ${libelleMois(m.errandPayPeriod)} · retirer`
                            : `Remboursé le ${new Date(m.errandReimbursedAt).toLocaleDateString('fr-FR')} · annuler`}
                        </button>
                      ) : (
                        <span className="flex gap-1.5">
                          <button onClick={() => rembourser([m.id], true, moisPaie)} disabled={envoi}
                            className="text-[11px] px-2 py-1 rounded-lg border disabled:opacity-50" style={{ borderColor: '#C9A84C', color: '#8A6A1E' }}>
                            Sur la paie
                          </button>
                          <button onClick={() => rembourser([m.id], true)} disabled={envoi}
                            className="text-[11px] px-2 py-1 rounded-lg border disabled:opacity-50" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>
                            À part
                          </button>
                        </span>
                      )}
                    </LigneCourse>
                  ))}
                </div>
              ))}
            </div>
          )}
        </>
      ) : societe.length === 0 ? (
        <Vide texte="Aucune dépense avec la carte de la société." />
      ) : (
        <div className="space-y-3">
          {societe.map(g => (
            <div key={g.mois} className="rounded-2xl border overflow-hidden" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
              <div className="px-4 py-3 flex items-center justify-between border-b" style={{ borderColor: '#F2EFE9' }}>
                <p className="font-semibold capitalize" style={{ color: '#1A1A1A' }}>{libelleMois(g.mois)}</p>
                <p className="text-sm font-semibold" style={{ color: '#1A1A1A' }}>{money(g.total)}</p>
              </div>
              {g.courses.map(m => <LigneCourse key={m.id} m={m} avecIntervenant />)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LigneCourse({ m, avecIntervenant, sansMontant, children }: { m: Mission; avecIntervenant?: boolean; sansMontant?: boolean; children?: React.ReactNode }) {
  const depasse = depasseBudget(m.errandSpent, m.errandBudget);
  return (
    <div className="px-4 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-b last:border-b-0" style={{ borderColor: '#F7F5F1' }}>
      <span className="text-xs tabular-nums shrink-0" style={{ color: '#A8A09A', width: 40 }}>{dateCourte(m.date)}</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm truncate" style={{ color: '#1A1A1A' }}>{m.property || 'Course'}</p>
        <p className="text-xs truncate" style={{ color: '#A8A09A' }}>
          {avecIntervenant && m.cleanerName ? `${m.cleanerName} · ` : ''}{(m.service === 'repair' ? m.repairDetails : m.errandDetails) ?? ''}
        </p>
      </div>
      {!sansMontant && (
        <span className="text-sm font-semibold tabular-nums" style={{ color: depasse ? '#B85A50' : '#1A1A1A' }}
          title={depasse ? `Au-dessus du budget accepté (${money(m.errandBudget ?? 0)})` : undefined}>
          {money(m.errandSpent ?? 0)}
        </span>
      )}
      {children}
    </div>
  );
}

// Saisie directe du ticket par l'admin (course terminée sans ticket).
function SaisieTicket({ m, onSaved }: { m: Mission; onSaved: () => Promise<void> }) {
  const { toast } = useFeedback();
  const [montant, setMontant] = useState('');
  const [payeur, setPayeur] = useState<CoursePayeur>('company');
  const [envoi, setEnvoi] = useState(false);
  async function enregistrer() {
    const spent = montantTicket(montant);
    if (spent == null) { toast('Indiquez le montant du ticket.', 'error'); return; }
    setEnvoi(true);
    const { saveErrandTicketDB } = await chargerDb();
    const res = await saveErrandTicketDB(m.id, { spent, paidBy: payeur });
    setEnvoi(false);
    if (res.error) { toast(res.error, 'error'); return; }
    toast('Ticket enregistré.', 'success');
    await onSaved();
  }
  return (
    <LigneCourse m={m} avecIntervenant sansMontant>
      <input inputMode="decimal" value={montant} onChange={e => setMontant(e.target.value)} placeholder="Montant (€)"
        className="w-24 px-2 py-1 rounded-lg border text-xs" style={{ borderColor: '#E8E4DC', color: '#1A1A1A' }} />
      <select value={payeur} onChange={e => setPayeur(e.target.value as CoursePayeur)}
        className="px-2 py-1 rounded-lg border text-xs" style={{ borderColor: '#E8E4DC', color: '#1A1A1A' }}>
        {COURSE_PAYEURS.map(p => <option key={p.key} value={p.key}>{p.admin}</option>)}
      </select>
      <button onClick={enregistrer} disabled={envoi}
        className="text-[11px] px-2.5 py-1 rounded-lg font-semibold disabled:opacity-50" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
        {envoi ? '…' : 'Enregistrer'}
      </button>
    </LigneCourse>
  );
}

function Vide({ texte }: { texte: string }) {
  return (
    <div className="rounded-2xl border p-8 text-center" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
      <p className="text-sm" style={{ color: '#7A7068' }}>{texte}</p>
    </div>
  );
}
