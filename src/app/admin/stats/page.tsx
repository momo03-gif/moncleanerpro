'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import type { Depense } from '@/lib/depensesApi';
import type { Mission } from '@/lib/types';
import { formatDuration, money } from '@/lib/format';
import { serviceParts, estFacturable } from '@/lib/service';
import { MISSION_TYPE_LABEL as typeLabel } from '@/lib/labels';
import { clientKindOf, CLIENT_KIND_LABEL, CLIENT_KIND_COLOR, type ClientKind } from '@/lib/clientKind';
import Loading from "@/components/Loading";
import Icon, { type IconName } from '@/components/Icon';
import { coutMainOeuvre } from '@/lib/pay';
import { bilanParActivite } from '@/lib/activite';
import { estServiceHoraire } from '@/lib/service';

// Perf : les panneaux lourds (RH, rentabilité) tirent la couche données ; on les
// charge en différé (chunks séparés) pour qu'ils ne pèsent pas sur le chargement
// initial de la page stats.
const RhPerfPanel = dynamic(() => import('./RhPerfPanel'), { loading: () => <Loading className="p-4 md:p-6 text-sm" /> });
const ProfitabilityPanel = dynamic(() => import('./ProfitabilityPanel'), { loading: () => <Loading className="p-4 md:p-6 text-sm" /> });

// Perf : couche données importée en différé → supabase hors du chemin critique.
const loadStatsData = async () => {
  const [db, dep] = await Promise.all([import('@/lib/db'), import('@/lib/depensesApi')]);
  return { getMissionsDB: db.getMissionsDB, getCleaners: db.getCleaners, getDepensesDB: dep.getDepensesDB, getApprovedHotelsDB: db.getApprovedHotelsDB };
};

export default function StatsPage() {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [cleaners, setCleaners] = useState<any[]>([]);
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [hotels, setHotels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'overview' | 'rentabilite'>('overview');
  const [voirToutServices, setVoirToutServices] = useState(false);

  useEffect(() => {
    (async () => {
      const { getMissionsDB, getCleaners, getDepensesDB, getApprovedHotelsDB } = await loadStatsData();
      const [m, c, d, h] = await Promise.all([getMissionsDB(), getCleaners(), getDepensesDB(), getApprovedHotelsDB()]);
      setMissions(m); setCleaners(c); setDepenses(d); setHotels(h); setLoading(false);
    })();
  }, []);

  if (loading) return <Loading className="p-4 md:p-6 text-sm" />;

  const total = missions.length;
  const completed = missions.filter(m => m.status === 'completed').length;
  const pending = missions.filter(m => m.status === 'pending').length;
  // Les livraisons ne sont pas facturées au client (à la charge de l'entreprise) :
  // exclues du CA. Leur coût reste dans les salaires/dépenses.
  const isBillable = (m: Mission) => estFacturable(m.service);
  const billable = missions.filter(isBillable);
  const revenue = missions.filter(m => m.status === 'completed' && isBillable(m)).reduce((s, m) => s + m.price, 0);
  const avgPrice = billable.length > 0 ? Math.round(billable.reduce((s, m) => s + m.price, 0) / billable.length) : 0;

  // Bénéfice net tout compris = revenus − salaires cleaners − dépenses (TTC).
  const salariesAll = missions.filter(m => m.status === 'completed').reduce((s, m) => s + coutMainOeuvre(m), 0);
  const depensesAll = depenses.reduce((s, d) => s + d.montantTtc, 0);
  const netAllIn = Math.round((revenue - salariesAll - depensesAll) * 100) / 100;

  // Ménage et services (intervention technique, course) : séparés.
  const parActivite = bilanParActivite(missions);
  // Interventions / courses terminées, mission par mission (les plus récentes d'abord).
  const lignesServices = missions
    .filter(m => m.status === 'completed' && estServiceHoraire(m.service))
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(m => {
      const cout = coutMainOeuvre(m);
      return {
        id: m.id, date: m.date, service: m.service,
        client: m.partnerName || m.requestedBy || m.property || '—',
        quoi: m.property || (m.service === 'repair' ? 'Intervention technique' : 'Course / achat'),
        minutes: Math.round(m.actualDurationMinutes ?? m.missionDurationMinutes ?? 0),
        facture: m.price || 0, cout, gain: Math.round(((m.price || 0) - cout) * 100) / 100,
      };
    });

  // Marge moyenne par mission (bénéfice dégagé sur chaque ménage facturé).
  const margePerMission = completed > 0 ? Math.round(((revenue - salariesAll) / completed) * 100) / 100 : 0;

  // ── Répartition par type de client : Airbnb / Hôtel / EHPAD ─────────────────
  const ehpadUserIds = new Set<string>(
    hotels.filter(h => h.client_type === 'ehpad').map(h => h.user_id).filter(Boolean),
  );
  const CLIENT_KINDS: ClientKind[] = ['airbnb', 'hotel', 'ehpad'];
  const byClientKind = CLIENT_KINDS.map(k => {
    const ms = missions.filter(m => clientKindOf(m, ehpadUserIds) === k);
    const done = ms.filter(m => m.status === 'completed');
    const ca = Math.round(done.filter(isBillable).reduce((s, m) => s + m.price, 0));
    const salaries = Math.round(done.reduce((s, m) => s + coutMainOeuvre(m), 0));
    return { kind: k, total: ms.length, done: done.length, ca, salaries, marge: ca - salaries };
  });

  // Top cleaner (le plus de missions terminées) + top partenaire Airbnb (CA généré).
  const cleanerCount = new Map<string, number>();
  missions.filter(m => m.status === 'completed' && m.cleanerName)
    .forEach(m => cleanerCount.set(m.cleanerName!, (cleanerCount.get(m.cleanerName!) ?? 0) + 1));
  const topCleanerEntry = [...cleanerCount.entries()].sort((a, b) => b[1] - a[1])[0];

  const partnerRevenue = new Map<string, number>();
  missions.filter(m => m.status === 'completed' && isBillable(m) && m.partnerName)
    .forEach(m => partnerRevenue.set(m.partnerName!, (partnerRevenue.get(m.partnerName!) ?? 0) + m.price));
  const topPartnerEntry = [...partnerRevenue.entries()].sort((a, b) => b[1] - a[1])[0];

  // ── Livraisons : nombre effectué + coût (gain livreur). Le coût est déjà inclus
  // dans les salaires ; on l'isole ici pour le suivi.
  const deliveryDone = missions.filter(m => m.status === 'completed' && serviceParts(m.service).delivery);
  const deliveriesCount = deliveryDone.length;
  const deliveriesCost = Math.round(deliveryDone.reduce((s, m) => s + coutMainOeuvre(m), 0) * 100) / 100;

  const byType: Record<string, number> = {};
  missions.forEach(m => { byType[m.type] = (byType[m.type] ?? 0) + 1; });

  // ── Pointage : temps réel vs prévu ──────────────────────────────────────────
  const tracked = missions.filter(m => m.actualDurationMinutes != null);
  const sumReal = tracked.reduce((s, m) => s + (m.actualDurationMinutes ?? 0), 0);
  const sumPlanned = tracked.reduce((s, m) => s + (m.missionDurationMinutes ?? 0), 0);
  const avgReal = tracked.length > 0 ? Math.round(sumReal / tracked.length) : 0;
  const avgPlanned = tracked.length > 0 ? Math.round(sumPlanned / tracked.length) : 0;

  // Moyenne réelle par appartement (nom de propriété).
  const byApt = new Map<string, { sum: number; n: number }>();
  tracked.forEach(m => {
    const key = m.property || 'Sans nom';
    const e = byApt.get(key) ?? { sum: 0, n: 0 };
    e.sum += m.actualDurationMinutes ?? 0; e.n += 1;
    byApt.set(key, e);
  });
  const aptAverages = Array.from(byApt.entries())
    .map(([name, e]) => ({ name, avg: Math.round(e.sum / e.n), n: e.n }))
    .sort((a, b) => b.n - a.n).slice(0, 8);

  // Moyenne réelle par cleaner.
  const cleanerAverages = cleaners.map(c => {
    const ms = tracked.filter(m => m.cleanerId === c.id);
    const sum = ms.reduce((s, m) => s + (m.actualDurationMinutes ?? 0), 0);
    return { name: c.name, avg: ms.length > 0 ? Math.round(sum / ms.length) : 0, n: ms.length };
  }).filter(c => c.n > 0).sort((a, b) => b.n - a.n);

  const topCleaner = cleaners.length > 0 ? cleaners.reduce((best, c) => {
    const count = missions.filter(m => m.cleanerId === c.id && m.status === 'completed').length;
    const bestCount = missions.filter(m => m.cleanerId === best.id && m.status === 'completed').length;
    return count > bestCount ? c : best;
  }, cleaners[0]) : null;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold" style={{ color: '#1A1A1A' }}>Statistiques</h1>
        <p className="text-sm mt-1" style={{ color: '#A8A09A' }}>Vue d'ensemble des performances &amp; rentabilité</p>
      </div>

      {/* Onglets : vue d'ensemble / rentabilité */}
      <div className="flex flex-wrap gap-1 mb-6 p-1 rounded-2xl w-fit" style={{ backgroundColor: '#F5F3EF' }}>
        {([['overview', "Vue d'ensemble"], ['rentabilite', 'Rentabilité']] as const).map(([v, l]) => (
          <button key={v} onClick={() => setView(v)} className="px-4 py-2 rounded-xl text-sm font-medium transition-all"
            style={{ backgroundColor: view === v ? '#FFFFFF' : 'transparent', color: view === v ? '#1A1A1A' : '#A8A09A', boxShadow: view === v ? '0 1px 3px rgba(0,0,0,0.08)' : 'none' }}>
            {l}
          </button>
        ))}
      </div>

      {view === 'rentabilite' && <ProfitabilityPanel />}

      {view === 'overview' && (<>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {([
          { label: 'Total missions', value: total, icon: 'missions' as IconName },
          { label: 'Taux de completion', value: total > 0 ? `${Math.round((completed / total) * 100)}%` : '0%', icon: 'check' as IconName },
          { label: 'Revenus générés', value: money(revenue), icon: 'wallet' as IconName, accent: true,
            sub: parActivite.services.missions > 0 ? `Ménage ${money(parActivite.menage.revenus)} · Interventions ${money(parActivite.services.revenus)}` : undefined },
          { label: 'Prix moyen', value: money(avgPrice), icon: 'stats' as IconName },
        ]).map(kpi => (
          <div key={kpi.label} className="rounded-2xl p-5 border" style={{ backgroundColor: kpi.accent ? '#C9A84C' : '#FFFFFF', borderColor: kpi.accent ? '#C9A84C' : '#E8E4DC' }}>
            <span className="mb-3 block" style={{ color: kpi.accent ? '#7A6030' : '#C9A84C' }}><Icon name={kpi.icon} size={24} /></span>
            <p className="text-2xl font-bold" style={{ color: '#1A1A1A' }}>{kpi.value}</p>
            <p className="text-xs mt-1" style={{ color: kpi.accent ? '#7A6030' : '#A8A09A' }}>{kpi.label}</p>
            {'sub' in kpi && kpi.sub && <p className="text-[11px] mt-1 leading-snug" style={{ color: '#7A6030' }}>{kpi.sub}</p>}
          </div>
        ))}
      </div>

      {/* Par activité : ce que rapporte le ménage, et à part les services. */}
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#7A7068' }}>Par activité</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {([
            { cle: 'menage', titre: 'Ménage', couleur: '#C9A84C', b: parActivite.menage },
            { cle: 'services', titre: 'Interventions et courses', couleur: '#3F5A78', b: parActivite.services },
          ] as const).map(a => (
            <div key={a.cle} className="rounded-2xl p-5 border" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: a.couleur }} />
                <span className="text-sm font-bold" style={{ color: '#1A1A1A' }}>{a.titre}</span>
                <span className="text-xs ml-auto" style={{ color: '#A8A09A' }}>
                  {a.b.missions} terminée{a.b.missions > 1 ? 's' : ''}
                  {a.cle === 'services' && a.b.minutes > 0 ? ` · ${formatDuration(a.b.minutes)} facturées` : ''}
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: '#A8A09A' }}>Revenus</span>
                  <span className="text-sm font-semibold" style={{ color: '#5A8A6A' }}>{money(a.b.revenus)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: '#A8A09A' }}>Salaires</span>
                  <span className="text-sm font-semibold" style={{ color: '#B85A50' }}>{money(a.b.salaires)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: '#A8A09A' }}>Marge</span>
                  <span className="text-sm font-bold" style={{ color: a.b.marge >= 0 ? '#1A1A1A' : '#B85A50' }}>{money(a.b.marge)}</span>
                </div>
                {a.cle === 'services' && a.b.materiel > 0 && (
                  <div className="flex items-center justify-between pt-1.5 mt-1.5 border-t" style={{ borderColor: '#F2EFE9' }}>
                    <span className="text-xs" style={{ color: '#A8A09A' }}>Matériel refacturé (hors CA)</span>
                    <span className="text-xs font-semibold" style={{ color: '#7A7068' }}>{money(a.b.materiel)}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        {/* Gain de chaque intervention / course : facturé − coût du cleaner. */}
        {lignesServices.length > 0 && (
          <div className="mt-4 rounded-2xl border overflow-x-auto" style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF' }}>
            <table className="w-full text-sm" style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#FAFAF8' }}>
                  {['Date', 'Intervention / course', 'Temps', 'Facturé', 'Coût', 'Gain'].map((h, i) => (
                    <th key={h} className={`px-3 py-2.5 text-xs font-semibold uppercase tracking-wider ${i >= 2 ? 'text-right' : 'text-left'}`} style={{ color: '#7A7068' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(voirToutServices ? lignesServices : lignesServices.slice(0, 10)).map((l, i) => (
                  <tr key={l.id} style={{ borderTop: i === 0 ? 'none' : '1px solid #F2EFE9' }}>
                    <td className="px-3 py-2.5 whitespace-nowrap" style={{ color: '#7A7068' }}>
                      {new Date(`${l.date}T12:00:00`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' })}
                    </td>
                    <td className="px-3 py-2.5" style={{ color: '#1A1A1A' }}>
                      <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{ backgroundColor: '#4A6A8A14', color: '#3F5A78' }}>
                        {l.service === 'repair' ? 'Intervention' : 'Course'}
                      </span>
                      {l.quoi}
                      {l.client !== l.quoi && <span className="text-xs" style={{ color: '#A8A09A' }}> · {l.client}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap" style={{ color: '#7A7068' }}>{l.minutes > 0 ? formatDuration(l.minutes) : '—'}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap" style={{ color: '#5A8A6A' }}>{money(l.facture)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap" style={{ color: '#B85A50' }}>{money(l.cout)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap font-semibold" style={{ color: l.gain >= 0 ? '#1A1A1A' : '#B85A50' }}>{money(l.gain)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#FAFAF8', borderTop: '2px solid #F2EFE9' }}>
                  <td className="px-3 py-3 font-semibold" style={{ color: '#1A1A1A' }} colSpan={2}>Total · {lignesServices.length}</td>
                  <td className="px-3 py-3 text-right font-semibold whitespace-nowrap" style={{ color: '#1A1A1A' }}>{formatDuration(parActivite.services.minutes)}</td>
                  <td className="px-3 py-3 text-right font-semibold whitespace-nowrap" style={{ color: '#5A8A6A' }}>{money(parActivite.services.revenus)}</td>
                  <td className="px-3 py-3 text-right font-semibold whitespace-nowrap" style={{ color: '#B85A50' }}>{money(parActivite.services.salaires)}</td>
                  <td className="px-3 py-3 text-right font-bold whitespace-nowrap" style={{ color: '#1A1A1A' }}>{money(parActivite.services.marge)}</td>
                </tr>
              </tfoot>
            </table>
            {lignesServices.length > 10 && (
              <button onClick={() => setVoirToutServices(v => !v)} className="w-full py-2.5 text-xs font-semibold border-t" style={{ borderColor: '#F2EFE9', color: '#9A7B22' }}>
                {voirToutServices ? 'Voir moins' : `Voir les ${lignesServices.length}`}
              </button>
            )}
          </div>
        )}
        <p className="text-[11px] mt-2" style={{ color: '#B0A795' }}>
          Ménage : livraisons comprises (jamais facturées, leur coût compte dans les salaires). Interventions : facturées au temps accordé ; courses : au temps réel.
        </p>
      </div>

      {/* Répartition par type de client : Airbnb / Hôtel / EHPAD */}
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#7A7068' }}>Par type de client</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {byClientKind.map(k => (
            <div key={k.kind} className="rounded-2xl p-5 border" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CLIENT_KIND_COLOR[k.kind] }} />
                <span className="text-sm font-bold" style={{ color: '#1A1A1A' }}>{CLIENT_KIND_LABEL[k.kind]}</span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: '#A8A09A' }}>Missions</span>
                  <span className="text-sm font-semibold" style={{ color: '#1A1A1A' }}>{k.total} <span className="text-xs font-normal" style={{ color: '#A8A09A' }}>({k.done} terminées)</span></span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: '#A8A09A' }}>Revenus</span>
                  <span className="text-sm font-semibold" style={{ color: '#5A8A6A' }}>{money(k.ca)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: '#A8A09A' }}>Marge (− salaires)</span>
                  <span className="text-sm font-semibold" style={{ color: '#1A1A1A' }}>{money(k.marge)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-[11px] mt-2" style={{ color: '#B0A795' }}>
          Airbnb = prix fixe par ménage · Hôtel / EHPAD = temps réel travaillé. Les EHPAD n&apos;apparaissent qu&apos;une fois les comptes marqués « EHPAD ».
        </p>
      </div>

      {/* Bénéfice net tout compris (revenus − salaires − dépenses) */}
      <div className="rounded-2xl p-5 border mb-8 flex flex-wrap items-center justify-between gap-3" style={{ backgroundColor: '#FAFAF8', borderColor: '#E8E4DC' }}>
        <div>
          <p className="text-xs uppercase tracking-wider" style={{ color: '#7A7068' }}>Bénéfice net (tout compris)</p>
          <p className="text-xs mt-0.5" style={{ color: '#A8A09A' }}>Revenus {money(revenue)} − salaires {money(Math.round(salariesAll))} − dépenses {money(Math.round(depensesAll))}</p>
        </div>
        <p className="text-3xl font-bold" style={{ color: netAllIn >= 0 ? '#5A8A6A' : '#B85A50' }}>{money(netAllIn)}</p>
      </div>

      {/* Pilotage : marge par mission + top cleaner + top partenaire Airbnb */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="rounded-2xl p-5 border" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
          <p className="text-xs uppercase tracking-wider mb-2" style={{ color: '#7A7068' }}>Marge moyenne / mission</p>
          <p className="text-2xl font-bold" style={{ color: margePerMission >= 0 ? '#5A8A6A' : '#B85A50' }}>{money(margePerMission)}</p>
          <p className="text-xs mt-1" style={{ color: '#A8A09A' }}>bénéfice par ménage facturé</p>
        </div>
        <div className="rounded-2xl p-5 border" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
          <p className="text-xs uppercase tracking-wider mb-2" style={{ color: '#7A7068' }}>Top cleaner</p>
          <p className="text-xl font-bold truncate" style={{ color: '#1A1A1A' }}>{topCleanerEntry?.[0] ?? '—'}</p>
          <p className="text-xs mt-1" style={{ color: '#A8A09A' }}>{topCleanerEntry ? `${topCleanerEntry[1]} missions terminées` : 'aucune donnée'}</p>
        </div>
        <div className="rounded-2xl p-5 border" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
          <p className="text-xs uppercase tracking-wider mb-2" style={{ color: '#7A7068' }}>Top partenaire Airbnb</p>
          <p className="text-xl font-bold truncate" style={{ color: '#1A1A1A' }}>{topPartnerEntry?.[0] ?? '—'}</p>
          <p className="text-xs mt-1" style={{ color: '#A8A09A' }}>{topPartnerEntry ? `${money(Math.round(topPartnerEntry[1]))} de CA` : 'aucune donnée'}</p>
        </div>
      </div>

      {/* Suivi des livraisons */}
      <div className="rounded-2xl p-5 border mb-8 flex flex-wrap items-center justify-between gap-3" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
        <div>
          <p className="text-xs uppercase tracking-wider" style={{ color: '#7A7068' }}>Livraisons effectuées</p>
          <p className="text-xs mt-0.5" style={{ color: '#A8A09A' }}>Coût livreurs (montant fixe par livraison) : {money(deliveriesCost)}</p>
        </div>
        <p className="text-3xl font-bold" style={{ color: '#C48A2A' }}>{deliveriesCount}</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl p-6 border" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
          <h2 className="font-semibold mb-5" style={{ color: '#1A1A1A' }}>Répartition par type</h2>
          {Object.keys(byType).length === 0 ? (
            <p className="text-sm" style={{ color: '#A8A09A' }}>Aucune donnée</p>
          ) : (
            <div className="space-y-4">
              {Object.entries(byType).map(([type, count]) => (
                <div key={type}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm" style={{ color: '#7A7068' }}>{typeLabel[type] ?? type}</span>
                    <span className="text-sm font-semibold" style={{ color: '#1A1A1A' }}>{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full" style={{ backgroundColor: '#F2EFE9' }}>
                    <div className="h-1.5 rounded-full" style={{ backgroundColor: '#C9A84C', width: `${(count / total) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {topCleaner && (
            <div className="rounded-2xl p-6 border" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
              <h2 className="font-semibold mb-4" style={{ color: '#1A1A1A' }}>Meilleur cleaner</h2>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold" style={{ backgroundColor: '#C9A84C18', color: '#C9A84C' }}>
                  {topCleaner.name.charAt(0)}
                </div>
                <div>
                  <p className="font-semibold" style={{ color: '#1A1A1A' }}>{topCleaner.name}</p>
                  <p className="text-sm" style={{ color: '#A8A09A' }}>
                    {missions.filter(m => m.cleanerId === topCleaner.id && m.status === 'completed').length} missions terminées
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl p-6 border" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
            <h2 className="font-semibold mb-4" style={{ color: '#1A1A1A' }}>Statuts</h2>
            <div className="space-y-3">
              {[
                { label: 'Terminées', count: completed, color: '#5A8A6A' },
                { label: 'En attente', count: pending, color: '#C48A2A' },
                { label: 'Acceptées', count: missions.filter(m => m.status === 'accepted').length, color: '#C9A84C' },
                { label: 'Annulées', count: missions.filter(m => m.status === 'cancelled').length, color: '#B85A50' },
              ].map(s => (
                <div key={s.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="text-sm" style={{ color: '#7A7068' }}>{s.label}</span>
                  </div>
                  <span className="text-sm font-semibold" style={{ color: '#1A1A1A' }}>{s.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Pointage : temps réel vs prévu ─────────────────────────────────── */}
      <div className="mt-8">
        <h2 className="font-semibold mb-1" style={{ color: '#1A1A1A' }}>Pointage — temps réel</h2>
        <p className="text-sm mb-5" style={{ color: '#A8A09A' }}>D'après les missions démarrées et terminées par les cleaners.</p>

        {tracked.length === 0 ? (
          <div className="rounded-2xl p-6 border text-sm" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC', color: '#A8A09A' }}>
            Aucune mission pointée pour le moment.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {[
                { label: 'Missions pointées', value: String(tracked.length) },
                { label: 'Temps réel moyen', value: formatDuration(avgReal) },
                { label: 'Temps prévu moyen', value: formatDuration(avgPlanned) },
                { label: 'Écart moyen', value: `${avgReal - avgPlanned > 0 ? '+' : ''}${avgReal - avgPlanned} min`, accent: true },
              ].map(kpi => (
                <div key={kpi.label} className="rounded-2xl p-5 border" style={{ backgroundColor: kpi.accent ? '#5B6EF512' : '#FFFFFF', borderColor: kpi.accent ? '#5B6EF540' : '#E8E4DC' }}>
                  <p className="text-2xl font-bold" style={{ color: kpi.accent ? '#5B6EF5' : '#1A1A1A' }}>{kpi.value}</p>
                  <p className="text-xs mt-1" style={{ color: '#A8A09A' }}>{kpi.label}</p>
                </div>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-2xl p-6 border" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
                <h3 className="font-semibold mb-4" style={{ color: '#1A1A1A' }}>Temps réel moyen par appartement</h3>
                <div className="space-y-3">
                  {aptAverages.map(a => (
                    <div key={a.name} className="flex items-center justify-between">
                      <span className="text-sm truncate pr-3" style={{ color: '#7A7068' }}>{a.name}</span>
                      <span className="text-sm font-semibold shrink-0" style={{ color: '#1A1A1A' }}>{formatDuration(a.avg)} <span style={{ color: '#A8A09A', fontWeight: 400 }}>· {a.n}</span></span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl p-6 border" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
                <h3 className="font-semibold mb-4" style={{ color: '#1A1A1A' }}>Temps réel moyen par cleaner</h3>
                {cleanerAverages.length === 0 ? (
                  <p className="text-sm" style={{ color: '#A8A09A' }}>Aucune donnée</p>
                ) : (
                  <div className="space-y-3">
                    {cleanerAverages.map(c => (
                      <div key={c.name} className="flex items-center justify-between">
                        <span className="text-sm truncate pr-3" style={{ color: '#7A7068' }}>{c.name}</span>
                        <span className="text-sm font-semibold shrink-0" style={{ color: '#1A1A1A' }}>{formatDuration(c.avg)} <span style={{ color: '#A8A09A', fontWeight: 400 }}>· {c.n}</span></span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <RhPerfPanel />
      </>)}
    </div>
  );
}
