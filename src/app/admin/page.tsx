'use client';

import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { cleInstantane, creerInstantane, lireInstantaneMemoire } from '@/lib/instantane';
import Link from 'next/link';
import type { OpenIncident } from '@/lib/missionReports';
import type { Mission } from '@/lib/types';
import { formatHour } from '@/lib/format';
import { missionStatusCfg } from '@/lib/labels';
import { serviceLabel, SERVICE_BADGE } from '@/lib/service';
import { collapseGroups } from '@/lib/missionOrder';
import { todayStr, addDaysStr } from '@/lib/dateRange';
import Loading from '@/components/Loading';
import { vueFacture } from '@/lib/factureStatut';
import { computeStats, todayISO, type Prospect } from '@/lib/prospectsCompute';
import { moneyCentimes as money } from '@/lib/format';
import Icon from '@/components/Icon';

// Perf : la couche données (supabase) est importée en différé → elle ne pèse
// pas sur le chargement initial du tableau de bord.
const loadDb = () => import('@/lib/db');
const loadReports = () => import('@/lib/missionReports');

// Cache mémoire de session pour un affichage instantané en revenant sur le
// tableau de bord (rafraîchi en arrière-plan).
type DashCache = { missions: Mission[]; cleaners: any[]; pending: any[]; incidents: OpenIncident[]; failingFeeds: number };

const DONE = (s: string) => s === 'completed' || s === 'cancelled';

// Tuile opérationnelle cliquable. tone : 'gold' | 'alert' (rouge) | 'warn' (orange) | 'plain'.
function Tile({ label, value, sub, href, tone = 'plain' }: {
  label: string; value: string | number; sub?: string; href?: string; tone?: 'gold' | 'alert' | 'warn' | 'plain';
}) {
  const palette = {
    gold:  { bg: '#C9A84C', border: '#C9A84C', label: '#7A6030', value: '#1A1A1A', sub: '#7A6030' },
    alert: { bg: '#FFFFFF', border: '#EAC4BE', label: '#B85A50', value: '#B85A50', sub: '#C98A82' },
    warn:  { bg: '#FFFFFF', border: '#EBD9A8', label: '#A87B1E', value: '#A87B1E', sub: '#C0A560' },
    plain: { bg: '#FFFFFF', border: '#E8E4DC', label: '#A8A09A', value: '#1A1A1A', sub: '#A8A09A' },
  }[tone];
  const inner = (
    <div className="rounded-2xl p-4 md:p-5 border h-full transition-shadow hover:shadow-sm" style={{ backgroundColor: palette.bg, borderColor: palette.border }}>
      <p className="text-xs font-medium mb-2" style={{ color: palette.label }}>{label}</p>
      <p className="text-3xl font-bold" style={{ color: palette.value }}>{value}</p>
      {sub && <p className="text-xs mt-1" style={{ color: palette.sub }}>{sub}</p>}
    </div>
  );
  return href ? <Link href={href} className="block">{inner}</Link> : inner;
}

// « À faire » côté argent et clients : devis, factures, prospects. Mêmes règles
// que les écrans concernés (vueFacture, computeStats) — rien n'est recalculé ici.
interface AFaire {
  devis: number;
  enRetard: { n: number; montant: number };
  aPayer: { n: number; montant: number };
  relances: number;
}

async function chargerAFaire(): Promise<AFaire> {
  const [devis, factures, prospects] = await Promise.all([
    import('@/lib/devis').then(d => d.getDevisPendingCountDB()).catch(() => 0),
    loadDb().then(d => d.getInvoicesDB()).catch(() => []),
    fetch('/api/admin/prospects').then(r => (r.ok ? r.json() : null)).then(d => (d?.prospects ?? []) as Prospect[]).catch(() => [] as Prospect[]),
  ]);
  // Mêmes règles que l'écran Facturation (vueFacture) : rien n'est recalculé ici.
  const enRetard = { n: 0, montant: 0 }, aPayer = { n: 0, montant: 0 };
  for (const f of factures) {
    const v = vueFacture({ status: f.status, dueDate: f.dueDate, paidAt: f.paidAt });
    const cible = v.etat === 'en_retard' ? enRetard : v.etat === 'a_payer' ? aPayer : null;
    if (cible) { cible.n++; cible.montant += Number(f.total) || 0; }
  }
  return { devis, enRetard, aPayer, relances: computeStats(prospects, todayISO()).urgents };
}

export default function AdminDashboard() {
  // Affichage instantané (cf. lib/instantane) : dernière version gardée en
  // mémoire (navigation dans l'app) ou sur le téléphone (réouverture de l'app),
  // puis le chargement réseau la remplace.
  const { user } = useAuth();
  const cleDash = cleInstantane('admin-dashboard', user?.id);
  const instant = useMemo(() => creerInstantane<DashCache>(cleDash), [cleDash]);
  const cached = lireInstantaneMemoire<DashCache>(cleDash) ?? undefined;
  const [missions, setMissions] = useState<Mission[]>(cached?.missions ?? []);
  const [cleaners, setCleaners] = useState<any[]>(cached?.cleaners ?? []);
  const [pending, setPending] = useState<any[]>(cached?.pending ?? []);
  const [incidents, setIncidents] = useState<OpenIncident[]>(cached?.incidents ?? []);
  const [failingFeeds, setFailingFeeds] = useState<number>(cached?.failingFeeds ?? 0);
  // Connexions « muettes » : synchronisées sans erreur, mais plus alimentées.
  const [muettes, setMuettes] = useState<{ conciergerie: string; logiciel: string; joursSilence: number; derniereNouvelle: string; flux: number }[]>([]);
  const [loading, setLoading] = useState(cached === undefined);
  const [actionErr, setActionErr] = useState<string | null>(null);
  // « À faire » côté argent et clients : devis, factures, prospects. Chargé à
  // part, sans retarder le tableau de bord ; un échec laisse simplement le bloc vide.
  const [aFaire, setAFaire] = useState<AFaire | null>(null);
  const [incidentErr, setIncidentErr] = useState<string | null>(null);

  // Dates LOCALES (pas UTC) : sinon le tableau de bord affiche la veille entre
  // minuit et 2h du matin en heure française.
  const today = todayStr();
  const tomorrow = addDaysStr(1);

  async function loadPending() {
    const { getPendingHotelsDB, getPendingAirbnbPartnersDB } = await loadDb();
    const [hotels, partners] = await Promise.all([getPendingHotelsDB(), getPendingAirbnbPartnersDB()]);
    const list = [
      ...hotels.map((h: any) => ({ ...h, kind: 'hotel' as const })),
      ...partners.map((p: any) => ({ ...p, kind: 'airbnb' as const })),
    ];
    setPending(list);
    return list;
  }

  useEffect(() => {
    async function load() {
      const [db, reports] = await Promise.all([loadDb(), loadReports()]);
      // Perf : le tableau de bord n'affiche que le jour même, le lendemain, les
      // retards récents et les rendez-vous à venir → on borne à ~90 jours
      // d'historique (le futur reste inclus). Évite de charger tout l'historique.
      const since = addDaysStr(-90);
      const [m, c, inc, feeds] = await Promise.all([
        db.getMissionsDB(since), db.getCleaners(), reports.getOpenIncidentsDB(), db.getAllReservationFeeds(),
      ]);
      const failing = feeds.filter(f => f.lastSyncStatus === 'error').length;
      setMissions(m); setCleaners(c); setIncidents(inc);
      setFailingFeeds(failing);
      // Indépendant du reste : un échec ici ne retarde pas le tableau de bord.
      db.getConnexionsMuettes().then(setMuettes).catch(() => {});
      chargerAFaire().then(setAFaire).catch(() => {});
      const pendingList = await loadPending();
      instant.marquerFrais({ missions: m, cleaners: c, pending: pendingList, incidents: inc, failingFeeds: failing });
      setLoading(false);
    }
    // Rien en mémoire (app rouverte) : on affiche la version gardée sur le téléphone.
    void instant.afficherInstantane(v => {
      setMissions(v.missions); setCleaners(v.cleaners); setPending(v.pending);
      setIncidents(v.incidents); setFailingFeeds(v.failingFeeds); setLoading(false);
    });
    load();
  }, [instant]);

  // Incident traité : il quitte le tableau de bord. Le constat reste dans le
  // rapport de la mission (historique du logement).
  async function resoudreIncident(missionId: string) {
    setIncidentErr(null);
    const avant = incidents;
    setIncidents(l => l.filter(i => i.missionId !== missionId));
    try {
      const { resolveIncidentDB } = await loadReports();
      await resolveIncidentDB(missionId);
    } catch (e) {
      setIncidents(avant);
      setIncidentErr(e instanceof Error ? e.message : 'Enregistrement impossible.');
    }
  }

  // L'échec doit être visible : sinon la fiche reste en attente et le partenaire
  // se voit refuser la connexion alors que l'admin a cru le valider.
  async function handleApprove(h: any) {
    setActionErr(null);
    try {
      const { approveAirbnbPartnerDB, approveHotelDB } = await loadDb();
      if (h.kind === 'airbnb') await approveAirbnbPartnerDB(h.id); else await approveHotelDB(h.id);
      await loadPending();
    } catch (e) {
      setActionErr(`Validation impossible pour ${h.name} : ${e instanceof Error ? e.message : 'erreur inconnue'}`);
    }
  }
  async function handleRefuse(h: any) {
    setActionErr(null);
    try {
      const { refuseAirbnbPartnerDB, refuseHotelDB } = await loadDb();
      if (h.kind === 'airbnb') await refuseAirbnbPartnerDB(h.id); else await refuseHotelDB(h.id);
      await loadPending();
    } catch (e) {
      setActionErr(`Refus impossible pour ${h.name} : ${e instanceof Error ? e.message : 'erreur inconnue'}`);
    }
  }

  // ── Calculs opérationnels ──────────────────────────────────────────────────
  const todayMissions = missions.filter(m => m.date === today)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const todayDone = todayMissions.filter(m => m.status === 'completed').length;
  const tomorrowCount = missions.filter(m => m.date === tomorrow && !DONE(m.status)).length;
  const overdue = missions.filter(m => m.date < today && !DONE(m.status));
  // « À assigner » : missions de terrain sans cleaner. Un rendez-vous confié à un admin
  // (assigneeUserId, sans cleanerId) n'est PAS « à assigner ».
  // Une mission confiée à un prestataire est entre ses mains : il choisit l'agent.
  const unassigned = missions.filter(m => !m.cleanerId && !m.assigneeUserId && !m.prestataireId && !DONE(m.status));
  const available = cleaners.filter(c => !['busy', 'offline', 'inactive'].includes(c.status));

  // Rendez-vous à venir (aujourd'hui et après), pour les rendre visibles quelle que
  // soit leur date — pas seulement dans le planning du jour.
  const upcomingAppointments = missions
    .filter(m => m.service === 'appointment' && m.date >= today && !DONE(m.status))
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))
    .slice(0, 6);

  if (loading) return <Loading className="p-6 text-sm" />;

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ color: '#1A1A1A' }}>Tableau de bord</h1>
        <p className="text-sm mt-1 capitalize" style={{ color: '#A8A09A' }}>
          {new Date().toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* ── Alerte : synchronisation en panne ── */}
      {muettes.map(c => (
        <Link key={c.conciergerie + c.logiciel} href="/admin/reservations" className="block mb-3">
          <div className="rounded-2xl border px-5 py-3.5 flex items-center gap-3" style={{ borderColor: '#EAC4BE', backgroundColor: '#FBECEA' }}>
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#B85A50' }} />
            <p className="text-sm" style={{ color: '#B85A50' }}>
              <span className="font-semibold">{c.conciergerie} ({c.logiciel}) : plus aucune nouvelle réservation depuis {c.joursSilence} jours.</span>{' '}
              La synchronisation répond sans erreur, mais le logiciel de la conciergerie a peut-être changé — les ménages des réservations récentes ne sont pas créés.
            </p>
            <span className="ml-auto text-xs shrink-0" style={{ color: '#B85A50' }}>Voir →</span>
          </div>
        </Link>
      ))}
      {failingFeeds > 0 && (
        <Link href="/admin/reservations" className="block mb-6">
          <div className="rounded-2xl border px-5 py-3.5 flex items-center gap-3" style={{ borderColor: '#EAC4BE', backgroundColor: '#FBECEA' }}>
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#B85A50' }} />
            <p className="text-sm font-semibold" style={{ color: '#B85A50' }}>
              {failingFeeds} calendrier{failingFeeds > 1 ? 's' : ''} ne se synchronise{failingFeeds > 1 ? 'nt' : ''} plus — des ménages risquent de ne plus se créer automatiquement.
            </p>
            <span className="ml-auto text-xs shrink-0" style={{ color: '#B85A50' }}>Voir →</span>
          </div>
        </Link>
      )}

      {/* ── Cockpit : 6 tuiles opérationnelles ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 md:gap-4 mb-8">
        <Tile label="Aujourd'hui" value={todayMissions.length} sub={`${todayDone} terminées`} href="/admin/missions?view=today" tone="gold" />
        <Tile label="Demain" value={tomorrowCount} sub="à venir" href="/admin/missions?view=tomorrow" />
        <Tile label="En retard" value={overdue.length} sub={overdue.length ? 'à régler' : 'rien à signaler'} href="/admin/missions?view=overdue" tone={overdue.length ? 'alert' : 'plain'} />
        <Tile label="À assigner" value={unassigned.length} sub={unassigned.length ? 'sans cleaner' : 'tout est assigné'} href="/admin/missions?view=unassigned" tone={unassigned.length ? 'warn' : 'plain'} />
        <Tile label="Incidents" value={incidents.length} sub={incidents.length ? 'à traiter' : 'aucun'} href={incidents.length ? '#incidents' : undefined} tone={incidents.length ? 'alert' : 'plain'} />
        <Tile label="Cleaners dispos" value={available.length} sub={`sur ${cleaners.length}`} href="/admin/cleaners" />
      </div>

      {/* ── À faire : devis, factures, relances ── */}
      {aFaire && (() => {
        const lignes = [
          aFaire.devis > 0 && { href: '/admin/devis', tone: '#C9A84C',
            texte: `${aFaire.devis} demande${aFaire.devis > 1 ? 's' : ''} de devis à traiter` },
          aFaire.enRetard.n > 0 && { href: '/admin/facturation?tab=history', tone: '#B85A50',
            texte: `${aFaire.enRetard.n} facture${aFaire.enRetard.n > 1 ? 's' : ''} en retard de paiement`, montant: aFaire.enRetard.montant },
          aFaire.aPayer.n > 0 && { href: '/admin/facturation?tab=history', tone: '#C48A2A',
            texte: `${aFaire.aPayer.n} facture${aFaire.aPayer.n > 1 ? 's' : ''} en attente de paiement`, montant: aFaire.aPayer.montant },
          aFaire.relances > 0 && { href: '/admin/prospects', tone: '#7A7068',
            texte: `${aFaire.relances} prospect${aFaire.relances > 1 ? 's' : ''} à relancer` },
        ].filter(Boolean) as { href: string; tone: string; texte: string; montant?: number }[];
        if (lignes.length === 0) return null;
        return (
          <div className="rounded-2xl border overflow-hidden mb-8" style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF' }}>
            <div className="px-5 py-3.5 flex items-center gap-3 border-b" style={{ borderColor: '#F2EFE9', backgroundColor: '#FAFAF8' }}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#C9A84C' }} />
              <h2 className="font-semibold text-sm" style={{ color: '#1A1A1A' }}>À faire</h2>
            </div>
            {lignes.map((l, i) => (
              <Link key={l.texte} href={l.href}
                className={`px-5 py-3 flex items-center gap-3 hover:bg-[#FAFAF8] ${i < lignes.length - 1 ? 'border-b' : ''}`} style={{ borderColor: '#F2EFE9' }}>
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: l.tone }} />
                <span className="text-sm flex-1 min-w-0" style={{ color: '#1A1A1A' }}>{l.texte}</span>
                {l.montant != null && <span className="text-sm font-semibold shrink-0" style={{ color: '#1A1A1A' }}>{money(l.montant)}</span>}
                <span className="shrink-0" style={{ color: '#A8A09A' }}><Icon name="chevronRight" size={14} /></span>
              </Link>
            ))}
          </div>
        );
      })()}

      {/* ── Comptes en attente ── */}
      {pending.length > 0 && (
        <div className="rounded-2xl border overflow-hidden mb-8" style={{ borderColor: '#C48A2A40', backgroundColor: '#FFFFFF' }}>
          <div className="px-5 py-3.5 flex items-center gap-3 border-b" style={{ borderColor: '#F2EFE9', backgroundColor: '#C48A2A08' }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#C48A2A' }} />
            <h2 className="font-semibold text-sm" style={{ color: '#1A1A1A' }}>Comptes en attente</h2>
            <span className="ml-auto text-xs px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: '#C48A2A18', color: '#C48A2A' }}>{pending.length}</span>
          </div>
          {actionErr && (
            <div role="alert" className="mx-5 mt-4 rounded-xl border px-4 py-3 text-sm"
              style={{ borderColor: '#E4B7B1', backgroundColor: '#FDF3F2', color: '#8A3A31' }}>
              {actionErr}
            </div>
          )}
          {pending.map((h, i) => (
            <div key={h.id} className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 ${i < pending.length - 1 ? 'border-b' : ''}`} style={{ borderColor: '#F2EFE9' }}>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold" style={{ color: '#1A1A1A' }}>{h.name}</p>
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: h.kind === 'airbnb' ? '#C9A84C15' : '#F5F3EF', color: h.kind === 'airbnb' ? '#C9A84C' : '#7A7068' }}>
                    {h.kind === 'airbnb' ? 'Airbnb' : 'Hôtel'}
                  </span>
                </div>
                {h.address && <p className="text-xs" style={{ color: '#A8A09A' }}>{h.address}</p>}
                <p className="text-xs" style={{ color: '#A8A09A' }}>
                  {h.email && <a href={`mailto:${h.email}`} className="hover:underline" style={{ color: '#A8A09A' }}>{h.email}</a>}
                  {h.phone && <>{h.email ? ' · ' : ''}<a href={`tel:${h.phone.replace(/\s+/g, '')}`} className="font-medium hover:underline" style={{ color: '#C9A84C' }}>{h.phone}</a></>}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => handleApprove(h)} className="px-4 py-2 rounded-xl text-sm font-semibold" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>Valider</button>
                <button onClick={() => handleRefuse(h)} className="px-4 py-2 rounded-xl text-sm border" style={{ borderColor: '#E8E4DC', color: '#B85A50' }}>Refuser</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Incidents signalés (rapports avec un dégât/problème) ── */}
      {incidents.length > 0 && (
        <div id="incidents" className="rounded-2xl border overflow-hidden mb-8 scroll-mt-4" style={{ borderColor: '#EAC4BE', backgroundColor: '#FFFFFF' }}>
          <div className="px-5 py-3.5 flex items-center gap-3 border-b" style={{ borderColor: '#F2EFE9', backgroundColor: '#B85A5008' }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#B85A50' }} />
            <h2 className="font-semibold text-sm" style={{ color: '#1A1A1A' }}>Incidents signalés</h2>
            <span className="ml-auto text-xs px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: '#B85A5015', color: '#B85A50' }}>{incidents.length}</span>
          </div>
          {incidentErr && (
            <div role="alert" className="mx-5 mt-4 rounded-xl border px-4 py-3 text-sm"
              style={{ borderColor: '#E4B7B1', backgroundColor: '#FDF3F2', color: '#8A3A31' }}>
              {incidentErr}
            </div>
          )}
          {incidents.slice(0, 6).map((inc, i) => (
            <div key={inc.missionId} className={`px-5 py-3.5 flex items-start gap-3 ${i < Math.min(incidents.length, 6) - 1 ? 'border-b' : ''}`} style={{ borderColor: '#F2EFE9' }}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium truncate" style={{ color: '#1A1A1A' }}>{inc.property || 'Logement'}</p>
                  {inc.date && (
                    <span className="text-xs shrink-0" style={{ color: '#A8A09A' }}>
                      {new Date(inc.date + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  )}
                </div>
                <p className="text-sm mt-0.5" style={{ color: '#B85A50' }}>{inc.issues}</p>
              </div>
              {/* Clore l'incident : il quitte le tableau de bord, le constat reste
                  dans le rapport de la mission. */}
              <button onClick={() => resoudreIncident(inc.missionId)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border shrink-0"
                style={{ borderColor: '#E8E4DC', color: '#5A8A6A' }}>
                Marquer comme traité
              </button>
            </div>
          ))}
          {incidents.length > 6 && (
            <p className="px-5 py-2.5 text-xs border-t" style={{ borderColor: '#F2EFE9', color: '#A8A09A' }}>
              Et {incidents.length - 6} autre{incidents.length - 6 > 1 ? 's' : ''} : traitez les plus anciens pour les voir apparaître.
            </p>
          )}
        </div>
      )}

      {/* ── Rendez-vous à venir ── */}
      {upcomingAppointments.length > 0 && (
        <div className="rounded-2xl border overflow-hidden mb-8" style={{ borderColor: '#7C5CBF33', backgroundColor: '#FFFFFF' }}>
          <div className="px-4 sm:px-5 py-3.5 flex items-center gap-3 border-b" style={{ borderColor: '#F2EFE9', backgroundColor: '#7C5CBF08' }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#7C5CBF' }} />
            <h2 className="font-semibold text-sm" style={{ color: '#1A1A1A' }}>Rendez-vous à venir</h2>
            <span className="ml-auto text-xs px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: '#7C5CBF15', color: '#7C5CBF' }}>{upcomingAppointments.length}</span>
          </div>
          {upcomingAppointments.map((m, i) => (
            <div key={m.id} className={`px-4 sm:px-5 py-3.5 flex items-center gap-3 sm:gap-4 ${i < upcomingAppointments.length - 1 ? 'border-b' : ''}`} style={{ borderColor: '#F2EFE9' }}>
              <div className="shrink-0 text-center" style={{ width: 52 }}>
                <p className="text-xs font-semibold capitalize" style={{ color: '#7C5CBF' }}>
                  {new Date(m.date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })}
                </p>
                <p className="text-[11px]" style={{ color: '#A8A09A' }}>{formatHour(m.time) || '—'}</p>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate" style={{ color: '#1A1A1A' }}>{m.property || 'Rendez-vous'}</p>
                <p className="text-xs truncate" style={{ color: (m.cleanerName || m.assigneeName) ? '#A8A09A' : '#B85A50' }}>
                  {m.cleanerName || m.assigneeName || 'Non assigné'}
                </p>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded font-semibold shrink-0" style={{ backgroundColor: '#7C5CBF15', color: '#7C5CBF' }}>Rendez-vous</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Planning du jour + cleaners ── */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold" style={{ color: '#1A1A1A' }}>Aujourd'hui ({todayMissions.length})</h2>
            <Link href="/admin/missions" className="text-sm" style={{ color: '#C9A84C' }}>Voir tout →</Link>
          </div>
          <div className="rounded-2xl overflow-hidden border" style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF' }}>
            {todayMissions.length === 0 && <div className="p-8 text-center text-sm" style={{ color: '#A8A09A' }}>Rien de prévu aujourd'hui</div>}
            {(() => {
              // Interventions ponctuelles multi-cleaners regroupées en une seule ligne.
              const entries = collapseGroups(todayMissions);
              return entries.map((e, i) => {
                const m = e.mission;
                const cfg = missionStatusCfg(m.status, m.noShow);
                const isAppointment = m.service === 'appointment';
                const badge = SERVICE_BADGE[m.service ?? 'cleaning'];
                // Assigné(s) : intervention groupée → liste ; RDV → cleaner ou admin.
                const who = e.groupSize > 1
                  ? `${e.groupSize} intervenants${e.assignees.length ? ` · ${e.assignees.join(', ')}` : ''}`
                  : (m.cleanerName || m.assigneeName || (isAppointment ? 'Non assigné' : 'Non assignée'));
                // Ligne cliquable : ouvre la mission dans l'écran Missions, mise en
                // évidence — pour l'assigner ou la suivre sans la chercher.
                return (
                  <Link key={m.groupId || m.id} href={`/admin/missions?view=today&mission=${m.id}`}
                    className={`px-5 py-3.5 flex items-center gap-4 hover:bg-[#FAFAF8] ${i < entries.length - 1 ? 'border-b' : ''}`} style={{ borderColor: '#F2EFE9' }}>
                    <span className="text-sm font-semibold tabular-nums shrink-0" style={{ color: '#7A7068', width: 44 }}>{formatHour(m.time) || '—'}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: '#1A1A1A' }}>{m.property}</p>
                        {(isAppointment || m.service === 'delivery') && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0" style={{ backgroundColor: badge.bg, color: badge.color }}>{serviceLabel(m.service)}</span>
                        )}
                        {e.groupSize > 1 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0" style={{ backgroundColor: '#5A8A6A15', color: '#5A8A6A' }}>Ponctuelle</span>
                        )}
                      </div>
                      <p className="text-xs truncate" style={{ color: (m.cleanerName || m.assigneeName || e.groupSize > 1) ? '#A8A09A' : '#B85A50' }}>{who}</p>
                    </div>
                    <span className="text-xs px-2 py-1 rounded-full font-medium shrink-0" style={{ backgroundColor: cfg.bg, color: cfg.color }}>{cfg.label}</span>
                  </Link>
                );
              });
            })()}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold" style={{ color: '#1A1A1A' }}>Cleaners</h2>
            <Link href="/admin/cleaners" className="text-sm" style={{ color: '#C9A84C' }}>Voir tout →</Link>
          </div>
          <div className="rounded-2xl overflow-hidden border" style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF' }}>
            {cleaners.map((c, i) => {
              const load = todayMissions.filter(m => m.cleanerId === c.id).length;
              const dispo = !['busy', 'offline', 'inactive'].includes(c.status);
              return (
                <div key={c.id} className={`px-5 py-4 flex items-center gap-3 ${i < cleaners.length - 1 ? 'border-b' : ''}`} style={{ borderColor: '#F2EFE9' }}>
                  <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0" style={{ backgroundColor: '#C9A84C18', color: '#C9A84C' }}>{c.name.charAt(0)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: '#1A1A1A' }}>{c.name}</p>
                    <p className="text-xs" style={{ color: '#A8A09A' }}>{load > 0 ? `${load} mission${load > 1 ? 's' : ''} aujourd'hui` : 'libre aujourd\'hui'}</p>
                  </div>
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dispo ? '#5A8A6A' : '#A8A09A' }} title={dispo ? 'Disponible' : 'Indisponible'} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
