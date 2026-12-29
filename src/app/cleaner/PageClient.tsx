'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useFeedback } from '@/contexts/FeedbackContext';
import { getMissionsForCleanerOuNull, getMissionByIdDB, declareNoShowDB } from '@/lib/db';
import { recordParkingPaymentClient, getMissionParkingClient, quoteParkingClient } from '@/lib/parkingApi';
import {
  submitStart, submitFinish, submitDeliver, submitWithdraw, submitExtraTime,
  initOfflineSync, syncQueue, queueSummary, dismissRejected, QUEUE_CHANGE_EVENT, type QueueSummary,
} from '@/lib/offline/queue';
import { ecouterMissions, fusionnerMissions } from '@/lib/missionsLive';
import type { Mission, ParkingPayment } from '@/lib/types';
import { sortMissionsForCleaner } from '@/lib/missionOrder';
import { serviceLabel, SERVICE_BADGE, serviceParts, estAuTemps } from '@/lib/service';
import { libelleSpecialite } from '@/lib/prestataireRegles';
import { cacheMissions, readCachedMissions, cacheTerrain, readCachedTerrain } from '@/lib/offline/store';
import { MISSION_TYPE_LABEL, missionStatusCfg, missionStatusLabel, missionOriginLabel } from '@/lib/labels';
import { formatDuration, formatHour, money } from '@/lib/format';
import { getApproxPosition } from '@/lib/geo';
import MapsModal from '@/components/MapsModal';
import MissionPhotos from '@/components/MissionPhotos';
import { PHOTOS_REQUISES_ERROR, photosApresExigees } from '@/lib/photosRegles';
import { noShowPossible, NO_SHOW_BOUTON, type NoShowMotif } from '@/lib/noShow';
import NoShowMotifChoix from '@/components/NoShowMotifChoix';
import TicketCourse from '@/components/TicketCourse';
import { aRembourser } from '@/lib/course';
import MissionReport from '@/components/MissionReport';
import RepairsPanel from '@/components/RepairsPanel';
import ChecklistPanel from '@/components/ChecklistPanel';
import SiteAccessVideo from '@/components/SiteAccessVideo';
import { getTerrainMap, getTerrainMapOuNull, type SiteContact, type GuestContact, type TerrainInfo } from '@/lib/fieldContact';
import Icon from '@/components/Icon';
import Loading from "@/components/Loading";

// Incréments proposés pour une demande de temps supplémentaire (minutes).
const EXTRA_TIME_OPTIONS = [15, 30, 45, 60];

const TYPE_LABEL = MISSION_TYPE_LABEL;

function parseMissionNotes(notes: string | undefined | null) {
  if (!notes) return { portalCode: null, keyboxCode: null, extra: '' };
  let text = notes;
  let portalCode: string | null = null;
  let keyboxCode: string | null = null;
  const pm = text.match(/Code portail\s*:\s*([^·]+)/);
  if (pm) { portalCode = pm[1].trim(); text = text.replace(pm[0], ''); }
  const km = text.match(/Boîte à clé\s*:\s*([^·]+)/);
  if (km) { keyboxCode = km[1].trim(); text = text.replace(km[0], ''); }
  return { portalCode, keyboxCode, extra: text.replace(/·/g, '').trim() };
}

function toDateStr(d: Date) {
  // Date LOCALE (pas UTC) : sinon « aujourd'hui » bascule d'un jour entre minuit
  // et 2h du matin en heure française (toISOString() renvoie l'UTC).
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateFR(d: string) {
  if (!d) return '';
  return new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

function getWeekBounds() {
  const d = new Date();
  const day = d.getDay();
  const start = new Date(d);
  start.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start: toDateStr(start), end: toDateStr(end) };
}

// ── Carte mission ─────────────────────────────────────────────────────────────

// ── Quand la clé n'est pas dans la boîte ─────────────────────────────────────
// Le cleaner est devant la porte : il lui faut quelqu'un à joindre, tout de
// suite. Le contact du logement (propriétaire, conciergerie, gardien) est le
// recours qui marche toujours. Le voyageur ne vient qu'en second, et seulement
// si la plateforme nous a donné de quoi le joindre — un calendrier Airbnb ne
// livre que les 4 derniers chiffres de son numéro et le lien de la conversation.
function AccessHelp({ site, guest }: { site?: SiteContact; guest?: GuestContact }) {
  const hasSite = !!(site?.phone || site?.name);
  const hasGuest = !!(guest?.phone || guest?.reservationUrl || guest?.phoneLast4 || guest?.name);
  if (!hasSite && !hasGuest) return null;

  return (
    <div className="px-3 py-2.5 rounded-xl" style={{ backgroundColor: '#F8F6F2' }}>
      <p className="text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: '#A8A09A' }}>
        Si l&apos;accès ne marche pas
      </p>

      {hasSite && (
        site!.phone ? (
          <a href={`tel:${site!.phone}`}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold"
            style={{ backgroundColor: '#1A1A1A', color: '#FFFFFF' }}>
            <Icon name="phone" size={15} />
            Appeler {site!.name || 'le contact du logement'}
          </a>
        ) : (
          // Un nom sans numéro n'est pas un contact : on le dit plutôt que de
          // laisser croire qu'il y a quelqu'un au bout.
          <p className="text-sm" style={{ color: '#7A7068' }}>
            {site!.name} — aucun numéro enregistré pour ce logement.
          </p>
        )
      )}

      {hasGuest && (
        <div className={hasSite ? 'mt-2' : ''}>
          {guest!.phone ? (
            <a href={`tel:${guest!.phone}`}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold border"
              style={{ borderColor: '#E8E4DC', color: '#1A1A1A' }}>
              <Icon name="phone" size={15} />
              Appeler le voyageur{guest!.name ? ` (${guest!.name})` : ''}
            </a>
          ) : (
            <p className="text-xs" style={{ color: '#7A7068' }}>
              Voyageur{guest!.name ? ` : ${guest!.name}` : ''}
              {guest!.phoneLast4 ? ` · numéro en ••${guest!.phoneLast4}` : ''}
              {!guest!.phoneLast4 && !guest!.reservationUrl ? ' — aucun numéro transmis par la plateforme.' : ''}
            </p>
          )}
          {!guest!.phone && guest!.reservationUrl && (
            <a href={guest!.reservationUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 mt-1.5 text-xs font-semibold underline"
              style={{ color: '#C48A2A' }}>
              Écrire au voyageur sur la plateforme
            </a>
          )}
        </div>
      )}
    </div>
  );
}

const extraStatusDefini = (st?: string | null) => st === 'pending' || st === 'approved' || st === 'refused';

function MissionCard({ mission, userId, onUpdate, highlight, terrain }: { mission: Mission; userId: string; onUpdate: () => void; highlight?: boolean; terrain?: TerrainInfo }) {
  const { confirm, toast } = useFeedback();
  const [mapsOpen, setMapsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  const [extraMinutes, setExtraMinutes] = useState(30);
  const [extraReason, setExtraReason] = useState('');
  const [extraError, setExtraError] = useState('');
  const [geoError, setGeoError] = useState('');
  // Parking (module Livraison) : saisie manuelle du montant, liée à l'adresse mission.
  const [parkingOpen, setParkingOpen] = useState(false);
  const [parkingAmount, setParkingAmount] = useState('');
  const [parkingDuration, setParkingDuration] = useState('');
  const [parkingBusy, setParkingBusy] = useState(false);
  const [parkingError, setParkingError] = useState('');
  const [parkingPayments, setParkingPayments] = useState<ParkingPayment[]>([]);
  // Tarif calculé par le fournisseur pour la durée (null = saisie manuelle du montant).
  const [parkingQuote, setParkingQuote] = useState<number | null>(null);
  const st = missionStatusCfg(mission.status, mission.noShow);
  // Livraison : pas de pointage ni GPS, juste un bouton « Livré ».
  const isDelivery = mission.service === 'delivery';
  // Rendez-vous : mission interne planifiée, sans GPS/pointage ni facturation.
  const isAppointment = mission.service === 'appointment';
  // Livraison et rendez-vous se clôturent en un clic, sans pointage GPS.
  const isSimple = isDelivery || isAppointment;
  const isOpen = mission.status !== 'completed' && mission.status !== 'cancelled';
  // Le stationnement concerne toute mission incluant une livraison (livraison pure
  // OU nettoyage + livraison) : c'est là que le livreur se déplace en véhicule.
  const hasDelivery = serviceParts(mission.service).delivery;
  // Le temps supplémentaire ne concerne que le travail AU TEMPS (ménage ou
  // intervention) — inutile sur une livraison pure.
  const hasCleaning = estAuTemps(mission.service);
  const canStart  = !isSimple && (mission.status === 'accepted' || mission.status === 'pending');
  const canFinish = !isSimple && mission.status === 'in_progress';
  const canDeliver = isSimple && isOpen;
  // Codes d'accès : servis par /api/missions/terrain (ils ne transitent plus par
  // une requête lisible publiquement). Repli sur les notes de la mission tant que
  // la jointure les porte encore — le temps que la colonne soit fermée en base.
  const notesParsees = parseMissionNotes(mission.notes);
  const portalCode = terrain?.portalCode ?? notesParsees.portalCode;
  const keyboxCode = terrain?.keyboxCode ?? notesParsees.keyboxCode;
  const extra = [terrain?.entryInstructions, terrain?.apartmentNotes, notesParsees.extra]
    .filter(Boolean).join(' · ') || notesParsees.extra;
  const notesIsLong = extra.length > 120;

  // Pointage : on capture une position approximative (best-effort) au démarrage
  // et à la fin. Le cleaner ne voit ni chrono ni durée réelle.
  // Pointage : hors-ligne, l'action est mise en file (heure + GPS capturés sur place)
  // et rejouée à la reconnexion — l'UI progresse tout de suite (cache optimiste).
  async function start() {
    setBusy(true); setGeoError('');
    const pos = await getApproxPosition();
    const res = await submitStart({ missionId: mission.id, userId, coords: pos });
    setBusy(false);
    if (res.error) { setGeoError(res.error); return; }
    onUpdate();
  }

  const [photosRequises, setPhotosRequises] = useState(false);
  // No show : le voyageur n'est pas venu, le logement est propre.
  const [noShowOpen, setNoShowOpen] = useState(false);
  const [noShowNote, setNoShowNote] = useState('');
  const [noShowMotif, setNoShowMotif] = useState<NoShowMotif>('no_show');
  const [noShowError, setNoShowError] = useState('');
  const canNoShow = (canStart || canFinish) && noShowPossible(mission.service);
  // Plus de temps, no show, désistement : rares, rangés derrière « Un souci ? »
  // pour que l'action du moment (Démarrer, Terminer) reste la seule en vue.
  const [soucisOpen, setSoucisOpen] = useState(false);
  const peutDemanderTemps = hasCleaning && (canStart || canFinish) && !extraStatusDefini(mission.extraTimeStatus);
  // Se désister : seulement avant d'avoir commencé (une livraison n'a pas de démarrage).
  const peutSeDesister = canStart || canDeliver;
  const soucis = [peutDemanderTemps && 'plus de temps', canNoShow && 'voyageur absent ou encore là', peutSeDesister && 'désistement']
    .filter(Boolean).join(', ');

  async function finish() {
    // Démarrer et terminer d'un même geste, à la fin, efface l'heure de passage :
    // 11 ménages clôturés en moins de 2 min en décembre 2026. Cette heure est la
    // preuve donnée au client en cas de réclamation. On le rappelle sans bloquer,
    // et sans afficher de durée (le cleaner ne voit pas de chrono).
    const debut = mission.startedAt ? new Date(mission.startedAt).getTime() : NaN;
    if (hasCleaning && Number.isFinite(debut) && Date.now() - debut < 5 * 60_000) {
      const ok = await confirm({
        title: 'Vous venez de démarrer cette mission',
        message: 'Est-elle vraiment terminée ? La prochaine fois, appuyez sur « Démarrer la mission » dès votre arrivée : l’heure de passage sert de preuve au client.',
        confirmLabel: 'Oui, c’est terminé', cancelLabel: 'Pas encore',
      });
      if (!ok) return;
    }
    setBusy(true); setGeoError('');
    const pos = await getApproxPosition();
    const res = await submitFinish({ missionId: mission.id, userId, coords: pos });
    setBusy(false);
    // Photos « après » manquantes : on ouvre le panneau photos sur l'appareil
    // photo plutôt que d'afficher une simple erreur.
    if (res.error === PHOTOS_REQUISES_ERROR) { setPhotosRequises(true); return; }
    if (res.error) { setGeoError(res.error); return; }
    onUpdate();
  }

  // Comme le parking : en ligne uniquement. La déclaration change ce qui est
  // facturé, elle ne se rejoue pas à l'aveugle plus tard.
  async function declareNoShow() {
    setNoShowError('');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setNoShowError('Le signalement nécessite une connexion internet.');
      return;
    }
    setBusy(true);
    const pos = await getApproxPosition();
    const res = await declareNoShowDB(mission.id, { coords: pos, note: noShowNote, motif: noShowMotif });
    setBusy(false);
    if (res.photosRequises) { setPhotosRequises(true); setNoShowError(res.error ?? ''); return; }
    if (res.error) { setNoShowError(res.error); return; }
    setNoShowOpen(false);
    toast('Signalement envoyé : mission clôturée sans ménage.', 'success');
    onUpdate();
  }

  async function deliver() {
    setBusy(true); setGeoError('');
    const res = await submitDeliver({ missionId: mission.id, userId });
    setBusy(false);
    if (res.error) { setGeoError(res.error); return; }
    onUpdate();
  }

  // Désistement : le cleaner renonce à SA mission. Elle n'est ni annulée ni
  // supprimée (il n'en a pas le droit) — elle retourne à l'admin qui la réattribue.
  async function withdraw() {
    const ok = await confirm({
      title: 'Se désister de cette mission ?',
      message: "Elle sera rendue à l'administrateur, qui la confiera à un autre cleaner.",
      confirmLabel: 'Me désister', danger: true,
    });
    if (!ok) return;
    setBusy(true); setGeoError('');
    const res = await submitWithdraw({ missionId: mission.id, userId });
    setBusy(false);
    if (res.error) { setGeoError(res.error); toast(res.error, 'error'); return; }
    toast('Mission rendue à l’administrateur.', 'success');
    onUpdate();
  }

  async function submitExtra() {
    setBusy(true); setExtraError('');
    const res = await submitExtraTime({ missionId: mission.id, userId, minutes: extraMinutes, reason: extraReason });
    setBusy(false);
    if (res.error) { setExtraError(res.error); return; }
    setExtraOpen(false); setExtraReason('');
    onUpdate();
  }

  // Réaffiche les paiements de parking déjà enregistrés (persistance après reload).
  useEffect(() => {
    if (!hasDelivery) return;
    getMissionParkingClient(mission.id).then(rows => { if (Array.isArray(rows)) setParkingPayments(rows); });
  }, [mission.id, hasDelivery]);

  // Récupère le tarif calculé pour la durée (si le fournisseur tarife). Sinon null →
  // le livreur saisit le montant lui-même.
  async function refreshParkingQuote(durationStr: string) {
    const dur = parseInt(durationStr, 10);
    if (!Number.isFinite(dur) || dur <= 0) { setParkingQuote(null); return; }
    const res = await quoteParkingClient(mission.id, dur);
    setParkingQuote(res?.quote?.amount ?? null);
  }

  async function payParking() {
    setParkingBusy(true); setParkingError('');
    // Le parking se paie EN LIGNE uniquement (pas de mise en file hors-ligne).
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setParkingError('Le paiement du parking nécessite une connexion internet.');
      setParkingBusy(false); return;
    }
    const dur = parkingDuration ? parseInt(parkingDuration, 10) : undefined;
    // Montant : tarif fournisseur s'il existe, sinon saisie manuelle du livreur.
    let amt: number;
    if (parkingQuote != null) {
      amt = parkingQuote;
    } else {
      amt = parseFloat(parkingAmount.replace(',', '.'));
      if (!Number.isFinite(amt) || amt <= 0) { setParkingError('Montant invalide.'); setParkingBusy(false); return; }
    }
    // Position du livreur : on ne peut payer qu'à proximité (≤ 200 m) de l'adresse mission.
    const pos = await getApproxPosition();
    const res = await recordParkingPaymentClient({ missionId: mission.id, amount: amt, durationMinutes: dur, lat: pos?.lat, lng: pos?.lng });
    setParkingBusy(false);
    if (res.error || !res.payment) { setParkingError(res.error || "Échec de l'enregistrement."); return; }
    setParkingPayments(prev => [res.payment as ParkingPayment, ...prev]);
    setParkingOpen(false); setParkingAmount(''); setParkingDuration(''); setParkingQuote(null);
  }

  const extraStatus = mission.extraTimeStatus;

  // Mise en avant de la mission active (en cours / prochaine à faire) : anneau doré.
  const inProgress = mission.status === 'in_progress';
  return (
    <div className="rounded-3xl border overflow-hidden transition-all [overflow-wrap:anywhere]"
      style={{
        backgroundColor: '#FFFFFF',
        borderColor: highlight ? '#C9A84C' : '#E8E4DC',
        boxShadow: highlight ? '0 0 0 3px #C9A84C22, 0 6px 18px rgba(26,26,26,0.06)' : '0 1px 2px rgba(26,26,26,0.04)',
      }}>
      {mapsOpen && mission.address && <MapsModal address={mission.address} onClose={() => setMapsOpen(false)} />}

      {/* Bandeau « en cours » pour repérer instantanément la mission active. */}
      {highlight && inProgress && (
        <div className="px-5 py-1.5 text-xs font-semibold flex items-center gap-1.5" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: '#1A1A1A' }} /> En cours
        </div>
      )}

      {/* En-tête : l'heure d'abord (c'est ce qu'on cherche), puis le lieu. */}
      <div className="px-4 py-4 border-b flex items-stretch gap-3" style={{ borderColor: '#F2EFE9' }}>
        <div className="w-[68px] shrink-0 rounded-xl flex flex-col items-center justify-center py-2"
          style={{ backgroundColor: isDelivery ? '#C48A2A12' : '#C9A84C14' }}>
          <span style={{ color: isDelivery ? '#C48A2A' : '#9A7B22' }}>
            <Icon name={isDelivery ? 'delivery' : isAppointment ? 'calendar' : 'clock'} size={16} />
          </span>
          <span className="text-lg font-bold leading-tight mt-0.5 tabular-nums" style={{ color: '#1A1A1A' }}>
            {mission.time ? formatHour(mission.time) : '—'}
          </span>
          <span className="text-[10px] capitalize" style={{ color: '#A8A09A' }}>
            {new Date(mission.date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[15px] font-semibold leading-snug" style={{ color: '#1A1A1A' }}>{mission.property || 'Mission'}</h3>
            <span className="text-[11px] px-2.5 py-1 rounded-full font-semibold shrink-0"
              style={{ backgroundColor: st.bg, color: st.color }}>{missionStatusLabel(mission.status, mission.service, mission.noShow)}</span>
          </div>
          {mission.address && (
            <button onClick={() => setMapsOpen(true)}
              className="flex items-center gap-1 mt-1 text-left transition-colors max-w-full"
              style={{ color: '#7A7068' }}
              onMouseEnter={e => (e.currentTarget.style.color = '#C9A84C')}
              onMouseLeave={e => (e.currentTarget.style.color = '#7A7068')}>
              <Icon name="pin" size={13} className="shrink-0" />
              <span className="text-xs truncate underline decoration-dotted underline-offset-2">{mission.address}</span>
            </button>
          )}
        </div>
      </div>

      {/* Infos */}
      <div className="px-5 py-4 space-y-3">
        {(() => {
          // La prochaine arrivée : celle du serveur (avec le nombre de voyageurs)
          // si on l'a, sinon celle notée sur la mission.
          const a = terrain?.prochaineArrivee;
          const date = a?.date ?? mission.nextArrival;
          if (!date) return null;
          const heure = a?.heure ?? mission.nextArrivalTime;
          const voyageurs = a?.voyageurs;
          const quiArrive = voyageurs ? `${voyageurs} voyageur${voyageurs > 1 ? 's' : ''}` : 'Prochains voyageurs';
          return date === mission.date ? (
            <div className="px-3 py-2.5 rounded-xl text-sm font-bold" style={{ backgroundColor: '#FEE2E2', color: '#B91C1C' }}>
              {quiArrive} arrive{!voyageurs || voyageurs > 1 ? 'nt' : ''} le jour même{heure ? ` à ${formatHour(heure)}` : ''} — terminer à temps
            </div>
          ) : (
            <p className="text-xs flex items-center gap-1.5" style={{ color: '#7A7068' }}>
              <Icon name="user" size={13} />
              {voyageurs
                ? <span><b style={{ color: '#1A1A1A' }}>{quiArrive}</b> attendu{voyageurs > 1 ? 's' : ''} le </span>
                : <span>Prochaine arrivée : </span>}
              {new Date(date + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}{heure ? ` à ${formatHour(heure)}` : ''}
            </p>
          );
        })()}
        {/* UNE seule petite ligne, discrète, qui se remplace selon l'avancement :
            cleaner → « Linge déjà livré » ; livreur → « Ménage commencé », puis
            « Ménage terminé », ou « Logement déjà livré ». Jamais deux à la fois. */}
        {(() => {
          const h = (x?: string) => (x ? ` à ${x.replace(':', 'h')}` : '');
          const texte = terrain?.dejaLivre
            ? `${isDelivery ? 'Logement déjà livré' : 'Linge déjà livré'}${h(terrain.dejaLivre.heure)}`
            : isDelivery && terrain?.menage
              ? `${terrain.menage.statut === 'en_cours' ? 'Ménage commencé' : 'Ménage terminé'}${h(terrain.menage.heure)}`
              : null;
          if (!texte) return null;
          // Pastille sobre : fond crème, un point de couleur pour l'état.
          const enCours = !terrain?.dejaLivre && terrain?.menage?.statut === 'en_cours';
          const point = terrain?.dejaLivre ? '#6E9E7A' : enCours ? '#C9A84C' : '#B5ADA5';
          return (
            <div><span className="inline-flex items-center gap-1.5 text-[11px] font-medium pl-2 pr-2.5 py-[3px] rounded-full border"
              style={{ backgroundColor: '#FAF8F4', borderColor: '#EFEBE3', color: '#8A8078' }}>
              <span className="relative flex w-1.5 h-1.5">
                {enCours && <span className="absolute inset-0 rounded-full animate-ping opacity-60" style={{ backgroundColor: point }} />}
                <span className="relative w-1.5 h-1.5 rounded-full" style={{ backgroundColor: point }} />
              </span>
              {texte}
            </span></div>
          );
        })()}
        {/* Maison louée à la chambre : le cleaner doit savoir CE QU'IL FAIT avant
            d'arriver — toute la maison, ou telle(s) chambre(s) + les communs.
            Placé au-dessus de l'heure : c'est l'information la plus structurante
            de la mission, elle ne doit pas se noyer dans les métadonnées. */}
        {mission.coveredUnits && (
          <div className="mb-3 px-3 py-2 rounded-xl border"
            style={{ backgroundColor: mission.wholeProperty ? '#FBF4E2' : '#F5F3EF', borderColor: mission.wholeProperty ? '#EBD9A8' : '#E8E4DC' }}>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: '#A8A09A' }}>À faire</p>
            <p className="text-sm font-semibold mt-0.5" style={{ color: '#1A1A1A' }}>{mission.coveredUnits}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {(mission.missionDurationMinutes ?? 0) > 0 && (
            <div className="flex items-center gap-1.5" style={{ color: '#C9A84C' }}>
              <Icon name="timer" size={15} />
              <span className="text-sm" style={{ color: '#7A7068' }}>{formatDuration(mission.missionDurationMinutes)}</span>
            </div>
          )}
          {/* Origine : type de site / récurrent / source — sans objet pour un rendez-vous. */}
          {!isAppointment && (
            <span className="text-xs px-2 py-0.5 rounded"
              style={{ backgroundColor: mission.source === 'airbnb' ? '#C9A84C15' : '#F5F3EF', color: mission.source === 'airbnb' ? '#C9A84C' : '#7A7068' }}>
              {missionOriginLabel(mission)}
            </span>
          )}
          {/* Prestation à réaliser — toujours visible et explicite pour le cleaner. */}
          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded font-semibold"
            style={{ backgroundColor: SERVICE_BADGE[mission.service ?? 'cleaning'].bg, color: SERVICE_BADGE[mission.service ?? 'cleaning'].color }}>
            {serviceParts(mission.service).delivery && <Icon name="delivery" size={12} />}
            {serviceLabel(mission.service)}
          </span>
          {/* Type de ménage : pertinent uniquement si la prestation inclut le nettoyage. */}
          {serviceParts(mission.service).cleaning && (
            <span className="text-xs px-2 py-0.5 rounded" style={{ backgroundColor: '#F5F3EF', color: '#7A7068' }}>
              {TYPE_LABEL[mission.type] ?? mission.type}
            </span>
          )}
        </div>

        {mission.requestedBy && (
          <p className="text-xs" style={{ color: '#A8A09A' }}>
            Client : <span style={{ color: '#1A1A1A', fontWeight: 500 }}>{mission.requestedBy}</span>
          </p>
        )}

        {(portalCode || keyboxCode || extra) && (
          <>
            {(portalCode || keyboxCode) && (
              <div className={`grid gap-2 ${portalCode && keyboxCode ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {portalCode && (
                  <div className="rounded-xl px-3 py-2.5 border" style={{ backgroundColor: '#C9A84C10', borderColor: '#C9A84C40' }}>
                    <p className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1" style={{ color: '#9A7B22' }}>
                      <Icon name="lock" size={11} /> Code portail
                    </p>
                    <p className="text-xl font-mono font-bold tracking-wider mt-0.5 select-all" style={{ color: '#1A1A1A' }}>{portalCode}</p>
                  </div>
                )}
                {keyboxCode && (
                  <div className="rounded-xl px-3 py-2.5 border" style={{ backgroundColor: '#5B6EF50D', borderColor: '#5B6EF533' }}>
                    <p className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1" style={{ color: '#5B6EF5' }}>
                      <Icon name="lock" size={11} /> Boîte à clés
                    </p>
                    <p className="text-xl font-mono font-bold tracking-wider mt-0.5 select-all" style={{ color: '#1A1A1A' }}>{keyboxCode}</p>
                  </div>
                )}
              </div>
            )}
            {extra && (
              <div className="px-3 py-2.5 rounded-xl" style={{ backgroundColor: '#F8F6F2' }}>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: '#A8A09A' }}>Consignes</p>
                <p className="text-sm leading-snug" style={{
                  color: '#7A7068',
                  ...(notesIsLong && !notesOpen ? {
                    overflow: 'hidden', display: '-webkit-box',
                    WebkitLineClamp: 3, WebkitBoxOrient: 'vertical',
                  } : {}),
                }}>
                  {extra}
                </p>
                {notesIsLong && (
                  <button onClick={() => setNotesOpen(o => !o)}
                    className="mt-1.5 text-xs font-medium"
                    style={{ color: '#C9A84C' }}>
                    {notesOpen ? 'Voir moins ↑' : 'Voir plus ↓'}
                  </button>
                )}
              </div>
            )}
          </>
        )}

        <AccessHelp site={terrain?.siteContact} guest={terrain?.guest} />

        {/* Vidéo d'accès du logement (si le site en a une) : comment s'y rendre,
            où trouver la clé. Chargée à la demande — aucun téléchargement auto. */}
        {(terrain?.accessVideoUrl ?? mission.accessVideoUrl) && mission.airbnbId && (
          <SiteAccessVideo airbnbId={mission.airbnbId}
            videoUrl={(terrain?.accessVideoUrl ?? mission.accessVideoUrl)!} mode="view" />
        )}

        {/* Course / achat : quoi acheter ou faire, et dans quel budget. */}
        {mission.service === 'errand' && (
          <div className="px-3 py-2.5 rounded-xl" style={{ backgroundColor: '#B07A4A12' }}>
            <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: '#8A5A2E' }}>Course à faire</p>
            {mission.errandDetails && <p className="text-sm leading-snug whitespace-pre-wrap" style={{ color: '#4A4540' }}>{mission.errandDetails}</p>}
            {mission.errandBudget != null && (
              <p className="text-xs mt-1" style={{ color: '#7A7068' }}>Budget maximum : <b>{money(mission.errandBudget)}</b> — ne pas dépasser sans accord.</p>
            )}
            {mission.status === 'completed' && mission.errandPaidBy === 'cleaner' && (mission.errandSpent ?? 0) > 0 && (
              <p className="text-xs mt-1 font-medium" style={{ color: aRembourser(mission) ? '#C48A2A' : '#3F6B4F' }}>
                {aRembourser(mission)
                  ? `Avance de ${money(mission.errandSpent ?? 0)} : remboursement en attente.`
                  : `Avance de ${money(mission.errandSpent ?? 0)} remboursée le ${new Date(mission.errandReimbursedAt!).toLocaleDateString('fr-FR')}.`}
              </p>
            )}
          </div>
        )}

        {/* Intervention : le travail à faire, en premier plan. */}
        {mission.service === 'repair' && (
          <div className="px-3 py-2.5 rounded-xl" style={{ backgroundColor: '#4A6A8A12' }}>
            <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: '#3F5A78' }}>
              {mission.repairSpecialite ? libelleSpecialite(mission.repairSpecialite) : 'Travail à faire'}
            </p>
            {mission.repairDetails && <p className="text-sm leading-snug whitespace-pre-wrap" style={{ color: '#4A4540' }}>{mission.repairDetails}</p>}
          </div>
        )}

        {/* Consignes de livraison — affichées quand la mission inclut une livraison. */}
        {serviceParts(mission.service).delivery && mission.deliveryInstructions && (
          <div className="px-3 py-2.5 rounded-xl" style={{ backgroundColor: '#C48A2A12' }}>
            <p className="text-xs font-semibold uppercase tracking-wide mb-1 flex items-center gap-1.5" style={{ color: '#C48A2A' }}>
              <Icon name="delivery" size={14} /> Livraison
            </p>
            <p className="text-sm leading-snug" style={{ color: '#7A7068' }}>{mission.deliveryInstructions}</p>
          </div>
        )}
      </div>

      {/* Photos avant/après + rapport + temps supplémentaire — sans objet pour un
          rendez-vous (pas de logement à photographier / rapporter). */}
      {mission.status !== 'cancelled' && !isAppointment
        && (isSimple || mission.status === 'in_progress' || mission.status === 'completed') && (
        <div className="px-5 pb-4 space-y-3">
          {/* Photos d'abord : ce sont elles qui permettent de terminer. Pas pour une
              livraison : inutiles au livreur (11/11/2026). */}
          {!isDelivery && (
            <MissionPhotos key={photosRequises ? 'photos-requises' : 'photos'} missionId={mission.id} mode="cleaner"
              userId={userId} defaultOpen={photosRequises || mission.status === 'in_progress'} exigeApres={photosRequises}
              modifiable={mission.status !== 'completed'} />
          )}
          {/* Checklist du logement : le standard demandé par la conciergerie, à
              cocher au fur et à mesure. */}
          {mission.airbnbId && serviceParts(mission.service).cleaning && (
            <ChecklistPanel airbnbId={mission.airbnbId} missionId={mission.id} mode="run"
              authorName={mission.cleanerName} readOnly={mission.status === 'completed'}
              showTimes defaultOpen={mission.status === 'in_progress'} />
          )}
          <MissionReport missionId={mission.id} mode="cleaner" userId={userId} units={mission.coveredUnitNames} />
          {/* Réparations du logement : ce que le cleaner signale ici reste ouvert
              jusqu'à ce que le propriétaire l'ait fait réparer. */}
          {mission.airbnbId && (
            <RepairsPanel airbnbId={mission.airbnbId} missionId={mission.id}
              role="cleaner" authorName={mission.cleanerName} />
          )}

          {/* Temps supplémentaire : utile uniquement pour le NETTOYAGE (rallonger une
              durée de ménage). Masqué sur les missions de livraison pure. */}
          {hasCleaning && (extraStatus === 'pending' ? (
            <div className="px-3 py-2.5 rounded-xl text-xs" style={{ backgroundColor: '#C9A84C15', color: '#C48A2A' }}>
              Demande de +{mission.extraTimeMinutes} min envoyée — en attente de validation.
            </div>
          ) : extraStatus === 'approved' ? (
            <div className="px-3 py-2.5 rounded-xl text-xs font-medium" style={{ backgroundColor: '#5A8A6A15', color: '#5A8A6A' }}>
              Temps supplémentaire accordé (+{mission.extraTimeMinutes} min).
            </div>
          ) : extraStatus === 'refused' ? (
            <div className="px-3 py-2.5 rounded-xl text-xs" style={{ backgroundColor: '#B85A5012', color: '#B85A50' }}>
              Demande de temps supplémentaire refusée.
            </div>
          ) : null)}
        </div>
      )}

      {/* Stationnement (livraison) — saisie manuelle du montant, liée à l'adresse.
          Visible dès qu'une livraison est à effectuer et que la mission est ouverte. */}
      {hasDelivery && isOpen && (
        <div className="px-5 pb-4 space-y-2">
          {parkingPayments.length > 0 && (
            <div className="px-3 py-2.5 rounded-xl text-xs font-medium space-y-0.5" style={{ backgroundColor: '#5A8A6A15', color: '#5A8A6A' }}>
              {parkingPayments.map(p => (
                <div key={p.id}>
                  Parking payé{p.amount != null ? ` : ${p.amount.toFixed(2)} €` : ''}
                  {` à ${new Date(p.paidAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`}
                  {p.durationMinutes ? ` · ${p.durationMinutes} min` : ''}
                </div>
              ))}
            </div>
          )}
          {!parkingOpen ? (
            <button onClick={() => setParkingOpen(true)}
              className="w-full py-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2"
              style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>
              <Icon name="wallet" size={15} /> Payer le parking
            </button>
          ) : (
            <div className="rounded-xl p-3 space-y-2.5" style={{ backgroundColor: '#F8F6F2' }}>
              <p className="text-[11px]" style={{ color: '#7A7068' }}>
                {parkingQuote != null
                  ? 'Choisissez la durée — le tarif est calculé automatiquement.'
                  : 'Montant du stationnement payé pour cette livraison.'}
              </p>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] mb-1" style={{ color: '#A8A09A' }}>Durée (min{parkingQuote != null ? '' : ', fac.'})</label>
                  <input value={parkingDuration}
                    onChange={e => { setParkingDuration(e.target.value); refreshParkingQuote(e.target.value); }}
                    inputMode="numeric" placeholder="30"
                    className="w-full px-3 py-2 rounded-lg text-sm border"
                    style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF', color: '#1A1A1A', outline: 'none' }} />
                </div>
                <div className="flex-1">
                  {parkingQuote != null ? (
                    <>
                      <label className="block text-[11px] mb-1" style={{ color: '#A8A09A' }}>Tarif</label>
                      <div className="w-full px-3 py-2 rounded-lg text-sm border font-semibold"
                        style={{ borderColor: '#E8E4DC', backgroundColor: '#F5F3EF', color: '#1A1A1A' }}>
                        {parkingQuote.toFixed(2)} €
                      </div>
                    </>
                  ) : (
                    <>
                      <label className="block text-[11px] mb-1" style={{ color: '#A8A09A' }}>Montant (€)</label>
                      <input value={parkingAmount} onChange={e => setParkingAmount(e.target.value)}
                        inputMode="decimal" placeholder="2,50"
                        className="w-full px-3 py-2 rounded-lg text-sm border"
                        style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF', color: '#1A1A1A', outline: 'none' }} />
                    </>
                  )}
                </div>
              </div>
              {parkingError && <p className="text-[11px]" style={{ color: '#B85A50' }}>{parkingError}</p>}
              <div className="flex gap-2">
                <button onClick={payParking} disabled={parkingBusy}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50"
                  style={{ backgroundColor: '#C48A2A', color: '#FFFFFF' }}>
                  {parkingBusy ? '...' : 'Enregistrer le paiement'}
                </button>
                <button onClick={() => { setParkingOpen(false); setParkingError(''); }} disabled={parkingBusy}
                  className="px-4 py-2.5 rounded-xl text-xs border" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>
                  Annuler
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      {(canStart || canFinish || canDeliver) && (
        <div className="px-5 pb-5 space-y-2">
          {geoError && (
            <p className="text-xs px-3 py-2.5 rounded-xl" style={{ backgroundColor: '#B85A5012', color: '#B85A50' }}>{geoError}</p>
          )}
          {/* Livraison / rendez-vous : un seul clic pour clôturer, sans pointage ni GPS. */}
          {canDeliver && (
            <button onClick={deliver} disabled={busy}
              className="w-full py-3.5 rounded-2xl text-[15px] font-semibold disabled:opacity-50 transition-all flex items-center justify-center gap-2 active:scale-[0.99]"
              style={{ backgroundColor: isAppointment ? '#7C5CBF' : '#C48A2A', color: '#FFFFFF' }}>
              {!isAppointment && <Icon name="delivery" size={16} />}
              {busy ? '...' : isAppointment ? 'Marquer comme terminé' : 'Marquer comme livré'}
            </button>
          )}
          {canStart && (
            <button onClick={start} disabled={busy}
              className="w-full py-3.5 rounded-2xl text-[15px] font-semibold disabled:opacity-50 transition-all flex items-center justify-center gap-2 active:scale-[0.99]"
              style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
              {busy ? '...' : <><Icon name="play" size={16} /> Démarrer la mission</>}
            </button>
          )}
          {/* Course : le ticket d'abord, puis « Terminer ». */}
          {canFinish && (mission.service === 'errand' || mission.service === 'repair') && <TicketCourse mission={mission} onSaved={onUpdate} />}
          {canFinish && (
            <button onClick={finish} disabled={busy || (mission.service === 'errand' && !(mission.errandSpent != null && mission.errandPaidBy))}
              className="w-full py-3.5 rounded-2xl text-[15px] font-semibold disabled:opacity-50 transition-all flex items-center justify-center gap-2 active:scale-[0.99]"
              style={{ backgroundColor: '#5A8A6A', color: '#FFFFFF' }}>
              {busy ? '...' : <><Icon name="check" size={16} /> Terminer la mission</>}
            </button>
          )}
          {canFinish && photosApresExigees(mission.service) && (
            <p className="text-[11px] text-center" style={{ color: photosRequises ? '#B85A50' : '#A8A09A' }}>
              {photosRequises ? 'Ajoutez une photo « après » dans le panneau Photos ci-dessus, puis terminez.' : 'Une photo « après » au minimum est demandée pour terminer.'}
            </p>
          )}
          {/* Un souci ? Plus de temps, no show, désistement — rares, repliés. */}
          {soucis && (
            soucisOpen || noShowOpen || extraOpen ? (
              <div className="rounded-xl border p-3 space-y-2" style={{ borderColor: '#E8E4DC' }}>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold" style={{ color: '#7A7068' }}>Un souci ?</p>
                  <button onClick={() => { setSoucisOpen(false); setNoShowOpen(false); setExtraOpen(false); }}
                    aria-label="Fermer" style={{ color: '#A8A09A' }}><Icon name="close" size={14} /></button>
                </div>
                {peutDemanderTemps && (!extraOpen ? (
                  <button onClick={() => setExtraOpen(true)}
                    className="w-full py-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2"
                    style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>
                    <Icon name="timer" size={14} /> Demander plus de temps
                  </button>
                ) : (
                  <div className="rounded-xl p-3 space-y-2.5" style={{ backgroundColor: '#F8F6F2' }}>
                    <p className="text-[11px]" style={{ color: '#7A7068' }}>
                      Appartement très sale ? Prenez-le en photo et demandez du temps en plus.
                    </p>
                    <div className="flex gap-1.5">
                      {EXTRA_TIME_OPTIONS.map(opt => (
                        <button key={opt} onClick={() => setExtraMinutes(opt)}
                          className="flex-1 py-2 rounded-lg text-xs font-semibold transition-all"
                          style={{ backgroundColor: extraMinutes === opt ? '#C9A84C' : '#FFFFFF', color: extraMinutes === opt ? '#1A1A1A' : '#7A7068', border: '1px solid #E8E4DC' }}>
                          +{opt}
                        </button>
                      ))}
                    </div>
                    <input value={extraReason} onChange={e => setExtraReason(e.target.value)}
                      placeholder="Motif (facultatif)"
                      className="w-full px-3 py-2 rounded-lg text-sm border"
                      style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF', color: '#1A1A1A', outline: 'none' }} />
                    {extraError && <p className="text-[11px]" style={{ color: '#B85A50' }}>{extraError}</p>}
                    <div className="flex gap-2">
                      <button onClick={submitExtra} disabled={busy}
                        className="flex-1 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50"
                        style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
                        {busy ? '...' : `Demander +${extraMinutes} min`}
                      </button>
                      <button onClick={() => { setExtraOpen(false); setExtraError(''); }} disabled={busy}
                        className="px-4 py-2.5 rounded-xl text-xs border" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>
                        Annuler
                      </button>
                    </div>
                  </div>
                ))}
                {/* No show / prolongation : ménage impossible ou inutile — clôture sans ménage. */}
                {canNoShow && (noShowOpen ? (
                  <div className="rounded-xl p-3 space-y-2.5" style={{ backgroundColor: '#F8F6F2' }}>
                    <p className="text-sm font-semibold" style={{ color: '#1A1A1A' }}>{NO_SHOW_BOUTON}</p>
                    <NoShowMotifChoix valeur={noShowMotif} onChange={setNoShowMotif} />
                    <p className="text-[11px] leading-snug" style={{ color: '#7A7068' }}>
                      {noShowMotif === 'prolongation'
                        ? <>Le voyageur est encore dans le logement ? N&apos;entrez pas. Prenez une photo de la porte (panneau Photos ci-dessus), puis confirmez. La mission sera clôturée sans ménage.</>
                        : <>Le voyageur n&apos;est pas venu et le logement est propre ? Prenez au moins une photo du logement tel que vous l&apos;avez trouvé (panneau Photos ci-dessus), puis confirmez. La mission sera clôturée sans ménage.</>}
                    </p>
                    <input value={noShowNote} onChange={e => setNoShowNote(e.target.value)}
                      placeholder="Ce que vous avez constaté (facultatif)"
                      className="w-full px-3 py-2 rounded-lg text-sm border"
                      style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF', color: '#1A1A1A', outline: 'none' }} />
                    {noShowError && <p className="text-[11px]" style={{ color: '#B85A50' }}>{noShowError}</p>}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button onClick={declareNoShow} disabled={busy}
                        className="w-full sm:flex-1 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50"
                        style={{ backgroundColor: '#8A6BB0', color: '#FFFFFF' }}>
                        {busy ? '...' : noShowMotif === 'prolongation' ? 'Confirmer : voyageur encore présent' : 'Confirmer : logement non utilisé'}
                      </button>
                      <button onClick={() => { setNoShowOpen(false); setNoShowError(''); }} disabled={busy}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs border" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>
                        Annuler
                      </button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setNoShowOpen(true)} disabled={busy}
                    className="w-full py-2.5 rounded-xl text-xs font-semibold border disabled:opacity-50"
                    style={{ borderColor: '#E8E4DC', color: '#8A6BB0' }}>
                    {NO_SHOW_BOUTON}
                  </button>
                ))}
                {/* Seule sortie possible pour le cleaner : rendre la mission à
                    l'admin, et seulement AVANT de l'avoir commencée. */}
                {peutSeDesister && (
                  <button onClick={withdraw} disabled={busy}
                    className="w-full py-2 rounded-xl text-xs font-medium disabled:opacity-50 transition-all"
                    style={{ color: '#B85A50' }}>
                    Me désister de cette mission
                  </button>
                )}
              </div>
            ) : (
              <button onClick={() => setSoucisOpen(true)}
                className="w-full py-2 rounded-xl text-xs font-medium" style={{ color: '#A8A09A' }}>
                Un souci ? <span style={{ color: '#C9C2B8' }}>({soucis})</span>
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

// ── Dashboard cleaner ─────────────────────────────────────────────────────────

export default function CleanerDashboard() {
  const { user } = useAuth();
  const [missions, setMissions] = useState<Mission[]>([]);
  // Dernière liste affichée, lisible depuis l'écoute temps réel (mise à jour ciblée).
  const missionsRef = useRef<Mission[]>([]);
  useEffect(() => { missionsRef.current = missions; }, [missions]);
  const [loading, setLoading] = useState(true);
  // Terminées repliées par défaut : le cleaner voit d'abord ce qu'il lui reste.
  const [showDone, setShowDone] = useState(false);
  // Dates précises repliées : les raccourcis suffisent presque toujours, et le
  // bloc dépliant libère l'écran pour les missions.
  const [showDates, setShowDates] = useState(false);
  // Horodatage de la dernière synchro quand on affiche des données du cache
  // (hors-ligne). null = données à jour (en ligne).
  // Codes d'accès, vidéo, contacts : une seule requête après le planning
  // (cf. /api/missions/terrain). Une table vide = rien à afficher, jamais une
  // erreur qui ferait tomber la liste des missions.
  const [terrain, setTerrain] = useState<Record<string, TerrainInfo>>({});
  const [offlineSince, setOfflineSince] = useState<string | null>(null);
  // File d'actions hors-ligne en attente / refusées.
  const [sync, setSync] = useState<QueueSummary>({ pending: 0, rejected: 0 });
  const today = toDateStr(new Date());
  const [dateStart, setDateStart] = useState(today);
  const [dateEnd, setDateEnd] = useState(today);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';

  const load = useCallback(async () => {
    if (!user) return;
    // Hors-ligne : on sert directement le dernier planning connu (IndexedDB) sans
    // tenter le réseau, et on affiche le bandeau « données de [heure] ».
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const cached = await readCachedMissions(user.id);
      if (cached) { setMissions(cached.missions); setOfflineSince(cached.syncedAt); }
      setTerrain(await readCachedTerrain<TerrainInfo>(user.id));
      setLoading(false);
      return;
    }
    // En ligne : affichage instantané du dernier planning connu (cache IndexedDB)
    // pendant qu'on rafraîchit en arrière-plan (stale-while-revalidate). Rouvrir
    // la page ou y revenir affiche donc les missions tout de suite, sans attente.
    const cached = await readCachedMissions(user.id);
    if (cached && cached.missions.length > 0) { setMissions(cached.missions); setLoading(false); }
    // Perf : on ne charge que ~6 mois d'historique (les missions futures sont
    // toujours incluses) — inutile de tirer tout l'historique sur mobile, et ça
    // évite que la requête ralentisse à mesure que les missions s'accumulent.
    const since = toDateStr(new Date(Date.now() - 183 * 86400000));
    const m = await getMissionsForCleanerOuNull(since);
    // Réseau faible ou coupé alors que le téléphone se croit en ligne : on garde
    // le planning et les codes d'accès du téléphone, jamais un écran vide.
    if (m === null) {
      if (cached) { setMissions(cached.missions); setOfflineSince(cached.syncedAt); }
      setTerrain(await readCachedTerrain<TerrainInfo>(user.id));
      setLoading(false);
      return;
    }
    const enriched = m;
    setMissions(enriched);
    setOfflineSince(null);
    // Les missions s'affichent dès maintenant : le bloc d'accès arrive ensuite.
    setLoading(false);
    // Codes d'accès, directives, vidéo et contacts : UNE requête, indépendante du
    // planning. En cas d'échec, le cleaner garde ses missions — il lui manque
    // seulement le bloc d'accès, et il peut appeler l'agence.
    const aFaire = enriched.filter(x => x.status !== 'completed' && x.status !== 'cancelled').map(x => x.id);
    const t = await getTerrainMapOuNull(enriched.map(x => x.id));
    if (t) {
      setTerrain(t);
      // Gardés sur le téléphone pour les seules missions encore à faire.
      await cacheTerrain(user.id, t, aFaire);
    } else {
      setTerrain(await readCachedTerrain<TerrainInfo>(user.id));
    }
    // On ne persiste pas un planning vide par-dessus un cache existant (une requête
    // en échec renvoie [] — inutile d'écraser des données valides).
    if (enriched.length > 0) await cacheMissions(user.id, enriched);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
    if (!user) return;
    // Recharge au changement d'état réseau : bascule bandeau ↔ données à jour.
    window.addEventListener('online', load);
    window.addEventListener('offline', load);
    // Mise à jour ciblée : le signal concerne TOUTE l'entreprise ; on ne relit
    // que les missions modifiées, et le serveur ne rend que celles du cleaner.
    const stop = ecouterMissions(load, {
      surIds: async ids => {
        const relues = await Promise.all(ids.map(id => getMissionByIdDB(id)));
        if (relues.every(r => r && !r.mission) && ids.every(id => !missionsRef.current.some(m => m.id === id))) return;
        const next = fusionnerMissions(missionsRef.current, ids, relues);
        setMissions(next);
        const nouvelles = relues.flatMap(r => (r?.mission ? [r.mission.id] : []));
        if (nouvelles.length) getTerrainMap(nouvelles).then(t => setTerrain(prev => ({ ...prev, ...t }))).catch(() => {});
        if (next.length > 0) cacheMissions(user.id, next).catch(() => {});
      },
    });
    return () => {
      window.removeEventListener('online', load);
      window.removeEventListener('offline', load);
      stop();
    };
  }, [load, user]);

  // Synchro de la file hors-ligne : auto au retour du réseau, et rafraîchissement de
  // l'indicateur + du planning à chaque changement d'état de la file.
  useEffect(() => {
    if (!user) return;
    initOfflineSync();
    const refresh = () => { queueSummary().then(setSync); load(); };
    refresh();
    window.addEventListener(QUEUE_CHANGE_EVENT, refresh);
    return () => window.removeEventListener(QUEUE_CHANGE_EVENT, refresh);
  }, [user, load]);

  if (!user) return null;
  if (loading) return <Loading className="p-5 pt-8" variant="skeleton" />;

  const isToday = dateStart === today && dateEnd === today;
  const isSingleDay = dateStart === dateEnd;
  const tomorrow = toDateStr(new Date(Date.now() + 86400000));
  const { start: weekStart, end: weekEnd } = getWeekBounds();

  // Les missions terminées passent en bas : la prochaine à faire est toujours en tête.
  const filteredMissions = sortMissionsForCleaner(
    missions.filter(m => m.date >= dateStart && m.date <= dateEnd && m.status !== 'cancelled')
  );

  const completedCount = filteredMissions.filter(m => m.status === 'completed').length;

  function getPeriodLabel() {
    if (isToday) return "Missions d'aujourd'hui";
    if (isSingleDay) return `Missions du ${formatDateFR(dateStart)}`;
    return `Missions du ${formatDateFR(dateStart)} au ${formatDateFR(dateEnd)}`;
  }

  // Bornes "Toutes" : de la 1re à la dernière mission du cleaner
  const allDates = missions.map(m => m.date).filter(Boolean).sort();
  const allStart = allDates[0] ?? today;
  const allEnd = allDates[allDates.length - 1] ?? today;

  const quickFilters = [
    { label: "Auj.", start: today, end: today },
    { label: 'Demain', start: tomorrow, end: tomorrow },
    { label: 'Semaine', start: weekStart, end: weekEnd },
    { label: 'Toutes', start: allStart, end: allEnd },
  ];

  // Missions hors période (info quand la vue courante est vide)
  const outOfRangeCount = missions.filter(m => m.status !== 'cancelled' && (m.date < dateStart || m.date > dateEnd)).length;

  return (
    <div className="p-5 mcp-in">
      {/* Bandeau hors-ligne : données servies depuis le dernier cache local. */}
      {offlineSince && (
        <div className="mb-4 flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium"
          style={{ backgroundColor: '#F5F3EF', color: '#7A7068', border: '1px solid #E8E4DC' }}>
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#A8A09A' }} />
          Hors-ligne · données de {new Date(offlineSince).toLocaleString('fr-FR', {
            day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
          })}
        </div>
      )}

      {/* Indicateur de synchro : actions faites hors-ligne, en attente de rejeu. */}
      {sync.pending > 0 && (
        <div className="mb-3 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium"
          style={{ backgroundColor: '#C9A84C15', color: '#C48A2A', border: '1px solid #C9A84C40' }}>
          <span>{sync.pending} action{sync.pending > 1 ? 's' : ''} en attente de synchro</span>
          <button onClick={() => syncQueue()}
            className="px-2.5 py-1 rounded-lg font-semibold shrink-0"
            style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
            Synchroniser
          </button>
        </div>
      )}

      {/* Actions refusées à la reco (trop loin / GPS manquant) — à refaire sur place. */}
      {sync.rejected > 0 && (
        <div className="mb-3 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium"
          style={{ backgroundColor: '#B85A5012', color: '#B85A50', border: '1px solid #B85A5033' }}>
          <span>{sync.rejected} action{sync.rejected > 1 ? 's' : ''} refusée{sync.rejected > 1 ? 's' : ''} — à refaire sur place</span>
          <button onClick={() => dismissRejected()}
            className="px-2.5 py-1 rounded-lg font-semibold shrink-0 border"
            style={{ borderColor: '#B85A5055', color: '#B85A50' }}>
            Effacer
          </button>
        </div>
      )}

      {/* En-tête : prénom + date du jour en clair. */}
      <div className="mb-4 pt-1 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm" style={{ color: '#A8A09A' }}>{greeting},</p>
          <h1 className="text-2xl font-bold leading-tight truncate" style={{ color: '#1A1A1A' }}>{user.name.split(' ')[0]}</h1>
        </div>
        <p className="text-xs font-medium capitalize shrink-0 pb-1" style={{ color: '#7A7068' }}>
          {new Date(today + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>

      {/* Période : barre compacte ; les dates précises se déplient au besoin. */}
      <div className="mb-4">
        <div className="flex gap-1 p-1 rounded-2xl" style={{ backgroundColor: '#F0EDE7' }} role="tablist" aria-label="Période">
          {quickFilters.map(opt => {
            const isActive = dateStart === opt.start && dateEnd === opt.end;
            return (
              <button key={opt.label} role="tab" aria-selected={isActive}
                onClick={() => { setDateStart(opt.start); setDateEnd(opt.end); }}
                className="flex-1 min-h-[40px] rounded-xl text-xs font-semibold transition-all"
                style={{
                  backgroundColor: isActive ? '#FFFFFF' : 'transparent',
                  color: isActive ? '#1A1A1A' : '#7A7068',
                  boxShadow: isActive ? '0 1px 3px rgba(26,26,26,0.10)' : 'none',
                }}>
                {opt.label}
              </button>
            );
          })}
          <button onClick={() => setShowDates(s => !s)} aria-expanded={showDates} aria-label="Choisir des dates"
            className="w-11 min-h-[40px] rounded-xl flex items-center justify-center shrink-0 transition-all"
            style={{
              backgroundColor: showDates || !quickFilters.some(o => o.start === dateStart && o.end === dateEnd) ? '#FFFFFF' : 'transparent',
              color: '#7A7068',
            }}>
            <Icon name="calendar" size={16} />
          </button>
        </div>

        {showDates && (
          <div className="mt-2 grid grid-cols-2 gap-2 rounded-2xl border p-3" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
            <div>
              <label htmlFor="date-du" className="block text-xs mb-1" style={{ color: '#A8A09A' }}>Du</label>
              <input id="date-du" type="date" value={dateStart}
                onChange={e => { setDateStart(e.target.value); if (e.target.value > dateEnd) setDateEnd(e.target.value); }}
                className="w-full px-3 py-2.5 rounded-xl text-sm border"
                style={{ borderColor: '#E8E4DC', backgroundColor: '#FAFAF8', color: '#1A1A1A', outline: 'none' }} />
            </div>
            <div>
              <label htmlFor="date-au" className="block text-xs mb-1" style={{ color: '#A8A09A' }}>Au</label>
              <input id="date-au" type="date" value={dateEnd} min={dateStart}
                onChange={e => setDateEnd(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-sm border"
                style={{ borderColor: '#E8E4DC', backgroundColor: '#FAFAF8', color: '#1A1A1A', outline: 'none' }} />
            </div>
          </div>
        )}
      </div>

      {/* Progression : ce qui est fait / ce qui reste, en un coup d'œil. */}
      {filteredMissions.length > 0 && (() => {
        const total = filteredMissions.length;
        const pct = Math.round((completedCount / total) * 100);
        const allDone = completedCount === total;
        const reste = total - completedCount;
        return (
          <div className="rounded-2xl px-4 py-3 mb-5 border flex items-center gap-4"
            style={{ backgroundColor: allDone ? '#5A8A6A' : '#FFFFFF', borderColor: allDone ? '#5A8A6A' : '#E8E4DC' }}>
            <p className="text-xl font-bold leading-none tabular-nums shrink-0" style={{ color: allDone ? '#FFFFFF' : '#1A1A1A' }}>
              {completedCount}<span className="text-sm font-semibold" style={{ opacity: 0.5 }}>/{total}</span>
            </p>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium mb-1.5" style={{ color: allDone ? '#E4F0E8' : '#7A7068' }}>
                {allDone ? 'Tout est terminé, bravo' : `${reste} mission${reste > 1 ? 's' : ''} à faire`}
              </p>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: allDone ? 'rgba(255,255,255,0.35)' : '#F0EDE7' }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: allDone ? '#FFFFFF' : '#C9A84C' }} />
              </div>
            </div>
          </div>
        );
      })()}

      {/* Liste missions */}
      <h2 className="text-sm font-bold mb-3" style={{ color: '#1A1A1A' }}>{getPeriodLabel()}</h2>

      {filteredMissions.length === 0 ? (
        <div className="rounded-2xl p-10 flex flex-col items-center text-center border" style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF' }}>
          <span className="mb-3" style={{ color: '#D4CEC4' }}><Icon name="today" size={30} /></span>
          <p className="font-medium text-sm" style={{ color: '#1A1A1A' }}>Aucune mission prévue</p>
          <p className="text-xs mt-1" style={{ color: '#A8A09A' }}>pour cette période</p>
          {outOfRangeCount > 0 && (
            <button onClick={() => { setDateStart(allStart); setDateEnd(allEnd); }}
              className="mt-4 px-5 py-2.5 rounded-xl text-sm font-semibold" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
              Voir mes {outOfRangeCount} mission{outOfRangeCount > 1 ? 's' : ''} sur d'autres dates →
            </button>
          )}
        </div>
      ) : (() => {
        const todo = filteredMissions.filter(m => m.status !== 'completed');
        const done = filteredMissions.filter(m => m.status === 'completed');
        // Mission active mise en avant : celle en cours, sinon la prochaine à faire.
        const activeId = (todo.find(m => m.status === 'in_progress') ?? todo[0])?.id;
        return (
          <div className="space-y-3">
            {todo.map(m => (
              <MissionCard key={m.id} mission={m} userId={user.id} onUpdate={load} highlight={m.id === activeId}
                terrain={terrain[m.id]} />
            ))}

            {/* Terminées : repliées, hors du chemin, dépliables au besoin. */}
            {done.length > 0 && (
              <div className="pt-1">
                <button onClick={() => setShowDone(s => !s)}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold"
                  style={{ color: '#A8A09A' }}>
                  {done.length} terminée{done.length > 1 ? 's' : ''}
                  <span className="transition-transform" style={{ transform: showDone ? 'rotate(180deg)' : 'none' }}>
                    <Icon name="chevronDown" size={14} />
                  </span>
                </button>
                {showDone && (
                  <div className="space-y-3 mt-1">
                    {done.map(m => <MissionCard key={m.id} mission={m} userId={user.id} onUpdate={load} />)}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
