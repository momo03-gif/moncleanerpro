// ════════════════════════════════════════════════════════════════════════════
//  Moteur de synchronisation des réservations (SERVEUR uniquement).
//  À n'importer que dans des routes API : utilise le client service_role et
//  effectue des requêtes réseau sortantes (fetch des calendriers iCal).
//
//  Deux étapes :
//   1) syncAllFeeds()          → importe/actualise les réservations depuis les iCal
//   2) materializeMissions()   → transforme chaque DÉPART confirmé en mission ménage
//
//  Périmètre : appartements Airbnb / conciergerie. Les hôtels ne sont jamais touchés.
// ════════════════════════════════════════════════════════════════════════════

import * as Sentry from '@sentry/nextjs';
import { getSupabaseAdmin } from './supabaseAdmin';
import { classifyEvent, parseICal, type ICalEvent } from './ical';
import { detectPlatform } from './icalUrl';
import { serviceParts } from './service';
import { confierAuPrestataireAttitre } from './prestataireConfier';
import { creerLivraisonsAssociees, deplacerLivraisonsLiees, livraisonsLiees, retirerLivraisons } from './livraisonAuto';
import type { MissionService } from './types';
import {
  departCredible, departsCaches, disparitionEstAnnulation, estRefletDUnSejour, nuitsAFermerAilleurs,
  type Occupation, type OccupationSituee, type SejourVendu,
} from './reservationDedupe';
import { fetchSmoobuReservations } from './pms/smoobu';
import { fetchSuperhoteReservations } from './pms/superhote';
import { fetchHostawayReservations } from './pms/hostaway';
import { fetchBeds24Reservations } from './pms/beds24';
import { fetchLodgifyReservations } from './pms/lodgify';
import { REST_CONNECTORS } from './pms/catalog';
import { memoryTokenStore, type TokenStore, type PmsCallOptions } from './pms/rest';
import { notifyPartnerCreatedMission, notifyPartnerDatesAFermer, notifyAdminsSync, notifyPrestataireSync, notifyCleanerSync } from './notificationEvents';
import { gainPrestataire } from './prestataireRegles';
import { parseAirbnbDescription } from './guestContact';
import { shouldRealign } from './missionDefaults';
import { aujourdhuiParis as parisToday } from './dateParis';

// Horizon de matérialisation : on ne crée des missions que pour les départs
// d'aujourd'hui jusqu'à J+90 (au-delà, les calendriers évoluent encore trop).
const HORIZON_DAYS = 90;

// Ce qui compte comme une OCCUPATION du logement, pour PostgREST. Un séjour
// confirmé, ou une période fermée d'un flux Booking — puisque Booking emploie
// le même intitulé pour un séjour vendu et pour une date fermée. La règle est
// écrite ici une fois : deux définitions qui divergent annuleraient des
// ménages que l'autre vient de créer.
const FILTRE_OCCUPATION = 'status.eq.confirmed,and(status.eq.blocked,platform.eq.booking)';


// Heure de ménage par défaut quand le départ ne porte pas d'heure (cas iCal courant).
const DEFAULT_CHECKOUT_TIME = '11:00';

// Logiciels dont l'export iCal intitule « Blocked » de vrais séjours. Reconnus à
// l'adresse du calendrier (ils ne sont pas dans le registre des plateformes).
function blockedPeutEtreSejour(url?: string | null): boolean {
  if (!url) return false;
  try { return /(^|\.)rentalready\.io$/i.test(new URL(url).hostname); } catch { return false; }
}

// Date du jour au fuseau Europe/Paris (YYYY-MM-DD).
function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ── Maisons à annonces multiples ──────────────────────────────────────────────
// Une maison peut être commercialisée sous plusieurs annonces : l'annonce
// « maison entière » et une annonce par chambre. Elles partagent le même bien
// physique, donc le même déplacement de ménage.
//   • `parent_airbnb_id` (chambre → annonce maison entière) porte le lien.
//   • Tant que la migration n'est pas passée, ou qu'aucun lien n'est renseigné,
//     tout se comporte exactement comme avant (logements indépendants).
interface PropertyGroup {
  parentId: string;                                   // annonce « maison entière »
  units: { id: string; name: string }[];              // les chambres
}

// Cache par exécution : la synchro balaie beaucoup de flux, inutile de relire.
let groupCache: Map<string, PropertyGroup> | null = null;

// Construit la table « id de logement → groupe ». Renvoie une table VIDE si la
// lecture échoue : aucun regroupement, la synchro continue.
async function loadPropertyGroups(): Promise<Map<string, PropertyGroup>> {
  if (groupCache) return groupCache;
  const db = getSupabaseAdmin();
  const map = new Map<string, PropertyGroup>();
  const { data, error } = await db.from('airbnbs').select('id, name, parent_airbnb_id');
  if (error) {
    console.warn('loadPropertyGroups (regroupement desactive):', error.message);
    groupCache = map;
    return map;
  }
  const children = (data ?? []).filter((a: any) => a.parent_airbnb_id);
  const byParent = new Map<string, { id: string; name: string }[]>();
  for (const c of children) {
    const list = byParent.get(c.parent_airbnb_id) ?? [];
    list.push({ id: c.id, name: c.name });
    byParent.set(c.parent_airbnb_id, list);
  }
  for (const [parentId, units] of byParent) {
    const group: PropertyGroup = { parentId, units };
    map.set(parentId, group);
    for (const u of units) map.set(u.id, group);
  }
  groupCache = map;
  return map;
}

async function isInPropertyGroup(airbnbId: string): Promise<boolean> {
  return (await loadPropertyGroups()).has(airbnbId);
}

// ── Sources d'un flux ─────────────────────────────────────────────────────────

/** Lien iCal public : la voie universelle, mais des DATES seulement. */
async function fetchFromIcal(icalUrl: string | null): Promise<ICalEvent[]> {
  if (!icalUrl) throw new Error('Aucun lien iCal sur ce flux.');
  const url = icalUrl.replace(/^webcal:\/\//i, 'https://');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'MonCleanerPro/1.0' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseICal(await res.text());
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Jeton OAuth2 rangé DANS LE FLUX. Sur une plateforme sans serveur, chaque
 * démarrage à froid repart d'une mémoire vide : un jeton gardé en mémoire serait
 * redemandé sans cesse. Or Guesty n'en délivre que quelques-uns par 24 h et par
 * application — on couperait au client l'accès à son propre compte.
 *
 * Si la base ne répond pas, on retombe sur la mémoire : ça marche, c'est juste
 * moins économe.
 */
function feedTokenStore(feedId: string): TokenStore {
  const db = getSupabaseAdmin();
  return {
    async get() {
      const { data, error } = await db.from('reservation_feeds')
        .select('api_token, api_token_expires_at').eq('id', feedId).maybeSingle();
      if (error || !data?.api_token || !data.api_token_expires_at) return memoryTokenStore.get(feedId);
      return { token: data.api_token, expiresAt: new Date(data.api_token_expires_at).getTime() };
    },
    async set(_key, token, expiresAt) {
      const { error } = await db.from('reservation_feeds').update({
        api_token: token, api_token_expires_at: new Date(expiresAt).toISOString(),
      }).eq('id', feedId);
      // Écriture refusée : on garde au moins le jeton pour cette exécution.
      if (error) await memoryTokenStore.set(feedId, token, expiresAt);
    },
  };
}

/**
 * API du PMS de la conciergerie. Horizon identique à l'iCal (90 jours) : au-delà,
 * les réservations bougent trop pour qu'un ménage planifié ait du sens.
 */
async function fetchFromPms(
  feed: { id: string; platform: string; api_key?: string | null; api_secret?: string | null; external_property_id?: string | null },
  today: string,
): Promise<ICalEvent[]> {
  // Le secret est facultatif : Beds24 et Lodgify n'en ont pas. Chaque connecteur
  // vérifie lui-même ce dont il a besoin.
  if (!feed.api_key || !feed.external_property_id) {
    throw new Error('Connexion API incomplète (clé ou logement manquant).');
  }
  const fetcher = PMS_FETCHERS[feed.platform];
  if (!fetcher) throw new Error(`Connexion API non prise en charge pour ${feed.platform}.`);

  return fetcher(
    { apiKey: feed.api_key, apiSecret: feed.api_secret ?? undefined },
    feed.external_property_id,
    { from: today, to: addDays(today, HORIZON_DAYS) },
    { tokens: feedTokenStore(feed.id), tokenKey: feed.id },
  );
}

// Un connecteur par logiciel. Tous rendent la même forme d'évènements, ce qui
// laisse le reste du moteur intact. Ajouter un éditeur = une ligne ici.
type PmsFetcher = (
  creds: { apiKey: string; apiSecret?: string },
  propertyId: string,
  range: { from: string; to: string },
  opts?: PmsCallOptions,
) => Promise<ICalEvent[]>;

const PMS_FETCHERS: Record<string, PmsFetcher> = {
  // Connecteurs dédiés : écrits un par un contre la documentation de l'éditeur.
  smoobu: fetchSmoobuReservations,
  hostaway: fetchHostawayReservations,
  beds24: fetchBeds24Reservations,
  lodgify: fetchLodgifyReservations,
  superhote: fetchSuperhoteReservations,
  // Connecteurs déclaratifs : même socle pour tous (cf. pms/catalog.ts). Ajouter
  // un éditeur n'exige plus de toucher à ce fichier.
  ...Object.fromEntries(
    Object.entries(REST_CONNECTORS).map(([id, c]) => [id, c.fetchReservations as PmsFetcher]),
  ),
};

async function upsertReservation(
  db: ReturnType<typeof getSupabaseAdmin>,
  row: Record<string, unknown>,
): Promise<{ error: { message: string } | null }> {
  const { error } = await db.from('reservations').upsert(row, { onConflict: 'feed_id,external_uid' });
  return { error };
}

export interface FeedSyncResult {
  feedId: string;
  ok: boolean;
  imported: number;     // réservations créées ou mises à jour
  cancelled: number;    // réservations disparues du flux → annulées
  error?: string;
}

// ── ÉTAPE 1 : importer un flux ────────────────────────────────────────────────
export async function syncFeed(feed: {
  id: string; airbnb_id: string; partner_id: string | null;
  platform: string; ical_url: string | null; last_sync_status?: string | null;
  connection_kind?: string | null;
  api_key?: string | null; api_secret?: string | null; external_property_id?: string | null;
}): Promise<FeedSyncResult> {
  const db = getSupabaseAdmin();
  const today = parisToday();

  // La plateforme est RELUE depuis le lien, pas reprise de la colonne. Cette
  // colonne est écrite une fois, au branchement : un calendrier connecté avant
  // que sa plateforme soit reconnue garde « ical » pour toujours, et toutes les
  // règles qui en dépendent tombent à côté — c'est ainsi qu'un flux Booking peut
  // continuer d'être lu avec les règles d'Airbnb. Le lien, lui, ne ment pas.
  const platform = (feed.ical_url ? detectPlatform(feed.ical_url) : undefined) ?? feed.platform;

  try {
    // Deux sources possibles, une seule suite : le connecteur PMS renvoie la même
    // forme d'évènements que le parseur iCal, donc rien d'autre ne change ici.
    // L'API apporte en plus les heures d'arrivée/départ (départ tardif, arrivée
    // anticipée) et le nombre de voyageurs, que l'iCal ne transporte pas.
    const events = feed.connection_kind === 'api'
      ? await fetchFromPms(feed, today)
      : await fetchFromIcal(feed.ical_url);
    const seenUids = new Set<string>();
    let imported = 0;

    // Le logement fait-il partie d'une maison à annonces multiples ? Détermine si
    // les marqueurs de réservation croisée peuvent être ignorés sans rien perdre.
    const inGroup = await isInPropertyGroup(feed.airbnb_id);

    // État précédent (pour détecter un changement de date de départ sur une
    // réservation déjà transformée en mission).
    const { data: prevRows } = await db
      .from('reservations')
      .select('external_uid, status, check_out, check_out_time, mission_id')
      .eq('feed_id', feed.id);
    const prev = new Map<string, { status: string; check_out: string; check_out_time: string | null; mission_id: string | null }>(
      (prevRows ?? []).map((r: any) => [r.external_uid, { status: r.status, check_out: r.check_out, check_out_time: r.check_out_time, mission_id: r.mission_id }]),
    );

    for (const ev of events) {
      const status = classifyEvent(ev, inGroup, platform, { blockedPeutEtreSejour: blockedPeutEtreSejour(feed.ical_url) });
      seenUids.add(ev.uid);

      // Ce qu'on peut joindre du voyageur, selon la source : le téléphone quand
      // c'est une API de PMS, les 4 derniers chiffres et le lien de réservation
      // quand c'est un calendrier Airbnb. Rien pour les autres iCal.
      const hints = parseAirbnbDescription(ev.description);

      const row = {
        feed_id: feed.id,
        airbnb_id: feed.airbnb_id,
        partner_id: feed.partner_id,
        platform,
        external_uid: ev.uid,
        guest_name: ev.summary ?? null,
        status,
        check_in: ev.start,
        check_out: ev.end,
        check_in_time: ev.startTime ?? null,
        check_out_time: ev.endTime ?? null,
        guest_phone: status === 'confirmed' ? (ev.guestPhone ?? null) : null,
        guest_phone_last4: status === 'confirmed' ? (hints.phoneLast4 ?? null) : null,
        reservation_url: hints.reservationUrl ?? null,
        guests_count: status === 'confirmed' && ev.guests && ev.guests <= 99 ? ev.guests : null,
        raw: ev as unknown as Record<string, unknown>,
        updated_at: new Date().toISOString(),
      };

      // Upsert par (feed_id, external_uid). On NE touche pas mission_id : une
      // mission déjà créée reste rattachée même si la réservation est ré-importée.
      const { error } = await upsertReservation(db, row);
      if (error) { console.error('upsert reservation:', error.message); continue; }
      imported++;

      // Réservation ANNULÉE par la plateforme. Les API de logiciels (Hostify,
      // SuperHote, Lodgify…) ne retirent pas une réservation annulée : elles la
      // renvoient avec ce statut. Seule une réservation DISPARUE annulait son
      // ménage — 15 ménages fantômes à venir le 10/11/2026. Seulement sur une
      // ANNULATION explicite : une ligne reclassée « bloquée » garde son ménage
      // (cf. forcerMenagePourReservation).
      const avant = prev.get(ev.uid);
      if (status === 'cancelled' && avant?.mission_id && avant.status !== 'cancelled') {
        await handleCancelledReservationMission(avant.mission_id);
      }

      // FIX #1 — changement de date de départ après création de la mission.
      if (status === 'confirmed') {
        const before = prev.get(ev.uid);
        if (before?.mission_id && (before.check_out !== ev.end || (before.check_out_time ?? null) !== (ev.endTime ?? null))) {
          await applyReservationDateChange(before.mission_id, ev.end, ev.endTime ?? null, { feedId: feed.id, uid: ev.uid });
        }
      }
    }

    // Réservations futures encore « confirmed » mais absentes du flux → annulées.
    const { data: existing } = await db
      .from('reservations')
      .select('id, external_uid, mission_id, check_in, raw')
      .eq('feed_id', feed.id)
      .eq('status', 'confirmed')
      .gte('check_out', today);

    let cancelled = 0;
    for (const r of existing ?? []) {
      if (seenUids.has(r.external_uid)) continue;
      // Booking retire de son calendrier les séjours déjà commencés : le
      // voyageur est là, il part quand prévu. On garde la ligne (et son ménage),
      // marquée « disparue » pour ne plus la lire comme une nouvelle arrivée.
      if (!disparitionEstAnnulation({ platform, checkIn: r.check_in }, today)) {
        const raw = (r.raw ?? {}) as Record<string, unknown>;
        if (!raw.disparu) {
          await db.from('reservations').update({ raw: { ...raw, disparu: true } }).eq('id', r.id);
        }
        continue;
      }
      await db.from('reservations').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', r.id);
      cancelled++;
      // Mission auto liée : annulée si non assignée, sinon l'admin est alerté.
      if (r.mission_id) await handleCancelledReservationMission(r.mission_id);
    }

    await db.from('reservation_feeds').update({
      last_sync_at: new Date().toISOString(), last_sync_status: 'ok', last_error: null,
    }).eq('id', feed.id);

    return { feedId: feed.id, ok: true, imported, cancelled };
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    // FIX #2 — panne de synchro : toujours capturée dans Sentry ; l'admin n'est
    // prévenu qu'à la 1re bascule ok→error (évite le spam à chaque cron).
    Sentry.captureException(e, { tags: { area: 'reservation-sync', feedId: feed.id } });
    if (feed.last_sync_status !== 'error') {
      await notifyAdminsSync('Synchronisation en panne',
        `Un calendrier (${feed.platform}) ne se synchronise plus : ${message}. Des ménages risquent de ne plus se créer automatiquement.`);
    }
    await db.from('reservation_feeds').update({
      last_sync_at: new Date().toISOString(), last_sync_status: 'error', last_error: message,
    }).eq('id', feed.id);
    return { feedId: feed.id, ok: false, imported: 0, cancelled: 0, error: message };
  }
}

// FIX #3 — réservation annulée. Mission auto non assignée → on la supprime (pas de
// ménage fantôme, ni de carte « annulée » dans le planning ; recréée si la
// réservation est reconfirmée). Mission déjà assignée à un cleaner → on n'y touche pas mais on
// ALERTE l'admin (sinon le cleaner se déplace pour rien).
async function handleCancelledReservationMission(missionId: string) {
  const db = getSupabaseAdmin();

  // ⚠️ Une mission peut servir PLUSIEURS réservations : le garde-fou anti-doublon
  // rattache au même ménage tous les départs d'un logement à une même date (deux
  // calendriers pour un même bien, ou marqueurs « reserved » de Hostaway qui
  // apparaissent et disparaissent au fil de ses recalculs). Annuler la mission dès
  // qu'UNE de ces réservations disparaît supprimait un ménage pourtant dû : trois
  // ménages du lendemain ont ainsi été annulés à tort en production.
  // On ne l'annule donc que s'il ne reste PLUS AUCUNE réservation confirmée liée.
  // L'appelant a déjà basculé la réservation courante en 'cancelled' avant d'appeler
  // cette fonction : elle n'est donc pas comptée ici.
  const { count } = await db.from('reservations')
    .select('id', { count: 'exact', head: true })
    .eq('mission_id', missionId)
    .or(FILTRE_OCCUPATION);
  if ((count ?? 0) > 0) return;

  const { data: m } = await db.from('missions')
    .select('status, auto_synced, cleaner_name, prestataire_id, date_from, airbnbs(name)').eq('id', missionId).single();
  if (!m || !m.auto_synced) return;
  if (m.status === 'pending') {
    // Confiée à un prestataire (agent pas encore choisi) : il doit le savoir —
    // AVANT la suppression, qui emporte le contexte de la mission.
    if (m.prestataire_id) {
      const place = (m.airbnbs as { name?: string } | null)?.name ?? 'un logement';
      await notifyPrestataireSync(missionId, 'Mission annulée',
        `La réservation de ${place} a été annulée : la mission du ${fmtDateFr(m.date_from as string)} n'aura pas lieu.`);
    }
    // Ménage pas encore assigné d'une réservation annulée : on le SUPPRIME (pas
    // de carte « annulée » qui encombre le planning). Les réservations liées
    // sont détachées en effaçant aussi mission_created_at : si la réservation
    // est reconfirmée, l'étape 2 lui recrée un ménage (une suppression À LA
    // MAIN, elle, garde cette date et n'est pas recréée — cf. materializeMissions).
    const { data: liees } = await db.from('reservations').select('id').eq('mission_id', missionId);
    const livraisons = await livraisonsLiees(db, [missionId]);
    // Garde : toujours non assignée au moment de supprimer.
    const { data: supprimee, error: errSup } = await db.from('missions')
      .delete().eq('id', missionId).eq('status', 'pending').select('id');
    if (errSup) {
      console.error('suppression ménage annulé:', errSup.message);
      await db.from('missions').update({ status: 'cancelled' }).eq('id', missionId).eq('status', 'pending');
      return;
    }
    if (supprimee?.length) await retirerLivraisons(db, livraisons);
    // La clé étrangère a déjà effacé mission_id ; on efface aussi la date.
    if (supprimee?.length && liees?.length) {
      await db.from('reservations').update({ mission_created_at: null }).in('id', liees.map(x => x.id as string));
    }
  } else if (m.status !== 'cancelled' && m.status !== 'done') {
    const place = (m as any).airbnbs?.name ?? 'un logement';
    await notifyAdminsSync('Réservation annulée — mission assignée',
      `La réservation de ${place} a été annulée, mais la mission est assignée à ${m.cleaner_name ?? 'un cleaner'}. Pense à annuler la mission et à prévenir.`, missionId);
  }
}

// FIX #1 — le départ d'une réservation déjà matérialisée a changé. Mission pas
// encore commencée (à assigner OU assignée) → on la déplace à la vraie date de
// départ ; un cleaner / prestataire déjà dessus est PRÉVENU (jamais en douce).
// Mission en cours → on alerte l'admin (le cleaner est sur place). Mission déjà TERMINÉE
// ou ANNULÉE et départ repoussé (prolongation) → l'ancien ménage ne couvre plus
// ce départ : on détache la réservation, et l'étape 2 lui crée un nouveau ménage
// à la nouvelle date (sinon le vrai départ n'aurait aucun ménage — Baraban, 27/10).
async function applyReservationDateChange(
  missionId: string, newDate: string, newTime: string | null,
  resa: { feedId: string; uid: string },
) {
  const db = getSupabaseAdmin();
  const { data: m } = await db.from('missions')
    .select('status, auto_synced, prestataire_id, date_from, airbnbs(name)').eq('id', missionId).single();
  if (!m || !m.auto_synced) return;

  if ((m.status === 'done' || m.status === 'cancelled') && newDate > (m.date_from as string)) {
    const { error } = await db.from('reservations')
      .update({ mission_id: null, mission_created_at: null })
      .eq('feed_id', resa.feedId).eq('external_uid', resa.uid).eq('mission_id', missionId);
    if (error) { console.error('date change detach:', error.message); return; }
    const place = (m.airbnbs as { name?: string } | null)?.name ?? 'un logement';
    // Départ déjà passé : l'étape 2 ne crée pas de ménage dans le passé.
    const suite = newDate >= parisToday()
      ? 'Un nouveau ménage est prévu à la nouvelle date.'
      : 'Ce départ est déjà passé : vérifiez que le logement a bien été refait.';
    await notifyAdminsSync('Prolongation détectée',
      `Le départ du voyageur de ${place} est repoussé au ${fmtDateFr(newDate)}, après le ménage du ${fmtDateFr(m.date_from as string)}. ${suite}`, missionId);
    return;
  }

  // Mission partagée par plusieurs réservations (cf. handleCancelledReservationMission) :
  // la déplacer priverait les autres départs de leur ménage. On alerte plutôt.
  const { count } = await db.from('reservations')
    .select('id', { count: 'exact', head: true })
    .eq('mission_id', missionId)
    .eq('status', 'confirmed');
  if ((count ?? 0) > 1) {
    const place = (m as any).airbnbs?.name ?? 'un logement';
    await notifyAdminsSync('Changement de date — ménage partagé',
      `Le départ de ${place} a changé (nouveau départ : ${newDate}), mais ce ménage couvre plusieurs réservations. Vérifie le planning à la main.`, missionId);
    return;
  }

  if (m.status === 'pending' || m.status === 'assigned') {
    // Garde : elle n'a pas démarré entre-temps.
    const { data: deplacee } = await db.from('missions').update({
      date_from: newDate, time_from: newTime || DEFAULT_CHECKOUT_TIME,
    }).eq('id', missionId).in('status', ['pending', 'assigned']).select('id');
    if (!deplacee?.length) return;
    await deplacerLivraisonsLiees(db, missionId, newDate, newTime || DEFAULT_CHECKOUT_TIME);
    const place = (m.airbnbs as { name?: string } | null)?.name ?? 'un logement';
    const message = `Le départ du voyageur de ${place} a changé : la mission est déplacée au ${fmtDateFr(newDate)}.`;
    if (m.prestataire_id) await notifyPrestataireSync(missionId, 'Mission déplacée', message);
    if (m.status === 'assigned') {
      await notifyCleanerSync(missionId, 'Mission déplacée', message);
      await notifyAdminsSync('Mission déplacée (départ modifié)',
        `${message} Le cleaner assigné a été prévenu.`, missionId);
    }
  } else if (m.status !== 'cancelled' && m.status !== 'done') {
    const place = (m as any).airbnbs?.name ?? 'un logement';
    await notifyAdminsSync('Changement de date — mission en cours',
      `Le départ de ${place} a changé (nouveau départ : ${fmtDateFr(newDate)}) alors que le ménage est en cours : voyez avec le cleaner sur place.`, missionId);
  }
}

// ── ÉTAPE 2 : transformer les départs en missions de ménage ──────────────────
export interface MaterializeResult {
  created: number;
  /** Ménages dont l'arrivée suivante a changé depuis leur création. */
  refreshed: number;
  /** Ménages en attente réalignés sur la durée et le prix de la fiche. */
  realigned: number;
  details: { reservationId: string; missionId: string; airbnbId: string; date: string }[];
}

export async function materializeMissions(): Promise<MaterializeResult> {
  const db = getSupabaseAdmin();
  const today = parisToday();
  const horizon = addDays(today, HORIZON_DAYS);

  // ── Ce qui fait un ménage : une FIN D'OCCUPATION ──────────────────────────
  // Longtemps on n'a lu que les séjours « confirmés ». C'était confondre
  // l'étiquette et le fait : peu importe que le calendrier appelle une période
  // « réservation » ou « blocage », un logement occupé jusqu'au 29 se libère
  // le 29, et il faut y passer.
  //
  // La distinction garde son sens là où elle est fiable. Airbnb dit vraiment
  // « Not available » pour une date que le propriétaire s'est réservée, et lui
  // créer un ménage serait absurde. Booking, lui, emploie le même intitulé pour
  // un séjour vendu et pour une date fermée : sa fin de période est le seul
  // signal disponible, et l'ignorer c'est manquer le ménage.
  //
  // On retient donc les départs confirmés, PLUS la fin des périodes fermées des
  // flux Booking. Les doublons d'une même date sont fusionnés plus bas, et la
  // mission naît en `pending` : le faux positif se referme d'un clic, le ménage
  // manqué se découvre par un voyageur devant un logement sale.
  //
  // `mission_created_at` renseigné SANS `mission_id` = ce départ a eu un ménage,
  // supprimé à la main depuis (la clé étrangère s'efface, pas la date). On ne le
  // recrée pas en douce : « Forcer le ménage » le remet si c'était une erreur.
  // (Un départ repoussé, lui, efface les deux — cf. applyReservationDateChange.)
  const { data: occupationsBrutes } = await db
    .from('reservations')
    .select('id, feed_id, airbnb_id, platform, status, check_in, check_out, mission_id, disparu:raw->>disparu, missions!reservations_mission_id_fkey(date_from)')
    .or(FILTRE_OCCUPATION)
    .gte('check_out', today)
    .lte('check_in', horizon);

  // ── Rotations cachées dans un calendrier Booking ──────────────────────────
  // Booking termine chaque séjour à la fin du bloc de nuits fermées : deux
  // voyageurs 26→28 puis 28→30 sortent en « 26→30 » et « 28→30 ». Le vrai
  // départ du premier est l'arrivée du second (cf. departsCaches).
  type OccRow = { id: string; feed_id: string | null; airbnb_id: string; platform: string | null; status: string; check_in: string;
    check_out: string; mission_id: string | null; disparu: string | null; missions: { date_from: string } | null };
  const occRows = (occupationsBrutes ?? []) as unknown as OccRow[];
  const caches = departsCaches(occRows.map(o => ({
    id: o.id, feedId: o.feed_id ?? undefined, platform: o.platform ?? undefined,
    checkIn: o.check_in, checkOut: o.check_out, disparu: o.disparu === 'true',
  })));
  // Une période déjà rattachée au ménage de la FIN du bloc est détachée, pour
  // recevoir le ménage de sa vraie date. Le ménage de fin de bloc reste porté
  // par le séjour suivant.
  for (const o of occRows) {
    const vrai = caches.get(o.id);
    if (!vrai || vrai < today || !o.mission_id) continue;
    if (o.missions?.date_from && o.missions.date_from !== vrai) {
      await db.from('reservations').update({ mission_id: null, mission_created_at: null }).eq('id', o.id);
      o.mission_id = null;
      console.warn('materialize: rotation Booking cachee, sejour detache du menage de fin de bloc', { reservation: o.id, vrai });
    }
  }

  const { data: toutesDeparturesBrutes } = await db
    .from('reservations')
    .select('id, feed_id, airbnb_id, partner_id, platform, status, check_in, check_out, check_out_time')
    .or(FILTRE_OCCUPATION)
    .is('mission_id', null)
    .is('mission_created_at', null)
    .gte('check_out', today)
    .lte('check_out', horizon)
    .order('check_out');
  // Le départ retenu est le vrai : celui de la rotation cachée s'il y en a une.
  const toutesDepartures = (toutesDeparturesBrutes ?? [])
    .map(d => ({ ...d, check_out: caches.get(d.id) ?? d.check_out }))
    .filter(d => d.check_out >= today);

  // ── On ne nettoie pas un logement qu'un AUTRE calendrier dit encore occupé ──
  // Deux calendriers décrivent souvent le même séjour avec des bornes
  // différentes : Airbnb ferme les dates vendues sur Booking, mais s'arrête
  // parfois une nuit trop tôt. Retenir la borne la plus courte, c'est envoyer
  // l'intervenant pendant que le voyageur est encore là — bien pire qu'un
  // ménage oublié. On a besoin de TOUTES les occupations du logement pour en
  // juger, y compris celles qui portent déjà leur ménage.

  const occupationsParLogement = new Map<string, Occupation[]>();
  // Les séjours réellement VENDUS, par logement : ceux qu'une plateforme
  // annonce comme des réservations, pas comme des dates fermées.
  const vendusParLogement = new Map<string, SejourVendu[]>();
  for (const o of occRows) {
    const liste = occupationsParLogement.get(o.airbnb_id) ?? [];
    liste.push({ feedId: o.feed_id ?? undefined, checkIn: o.check_in, checkOut: o.check_out });
    occupationsParLogement.set(o.airbnb_id, liste);

    if (o.status === 'confirmed') {
      const v = vendusParLogement.get(o.airbnb_id) ?? [];
      v.push({ platform: o.platform ?? undefined, checkIn: o.check_in, checkOut: o.check_out });
      vendusParLogement.set(o.airbnb_id, v);
    }
  }

  const departures = (toutesDepartures ?? []).filter(d => {
    // 1) Deux plateformes sur un même logement se ferment mutuellement les
    //    dates vendues. Un blocage qui recouvre un séjour vendu AILLEURS n'est
    //    pas un second séjour : c'est le même, vu depuis l'autre plateforme.
    //    Sans cette règle, chaque réservation produirait deux ménages.
    if (d.status !== 'confirmed' && estRefletDUnSejour(
      { platform: d.platform ?? undefined, checkIn: d.check_in, checkOut: d.check_out },
      vendusParLogement.get(d.airbnb_id) ?? [],
    )) {
      console.warn('materialize: periode ignoree, reflet d un sejour vendu sur une autre plateforme',
        { reservation: d.id, date: d.check_out });
      return false;
    }

    // 2) Et on ne nettoie jamais une date qu'un AUTRE calendrier dit encore
    //    occupée : la borne la plus courte enverrait l'intervenant chez un
    //    voyageur encore présent.
    const ok = departCredible(
      { feedId: d.feed_id ?? undefined, date: d.check_out },
      occupationsParLogement.get(d.airbnb_id) ?? [],
    );
    if (!ok) {
      console.warn('materialize: depart ignore, logement encore occupe selon un autre calendrier',
        { reservation: d.id, date: d.check_out });
    }
    return ok;
  });

  const result: MaterializeResult = { created: 0, refreshed: 0, realigned: 0, details: [] };
  // Pas de départ à traiter ne veut pas dire rien à faire : les arrivées
  // suivantes des ménages déjà créés, elles, ont pu bouger.
  if (!departures || departures.length === 0) {
    result.refreshed = await refreshNextArrivals(today, horizon);
    result.realigned = await refreshMissionDefaults(today, horizon);
    return result;
  }

  // Cache des fiches appartement (durée, prix, partenaire).
  // `group_tiers` : forfait selon le NOMBRE de chambres à faire, porté par
  // l'annonce maison entière. Les espaces communs sont refaits à chaque passage,
  // quel que soit le nombre de chambres — le prix ne s'additionne donc pas
  // chambre par chambre (ex. Anse : 1 ch. 55 €, 2 ch. 60 €, maison 75 €).
  type Tier = { price?: number; minutes?: number };
  const aptCache = new Map<string, { partner_id: string | null; client_price: number; estimated_cleaning_minutes: number; group_tiers: Record<string, Tier> | null }>();
  async function getApt(id: string) {
    if (aptCache.has(id)) return aptCache.get(id)!;
    const { data } = await db.from('airbnbs')
      .select('partner_id, client_price, estimated_cleaning_minutes, group_tiers').eq('id', id).single();
    const apt = {
      partner_id: data?.partner_id ?? null,
      client_price: data?.client_price != null ? Number(data.client_price) : 0,
      estimated_cleaning_minutes: data?.estimated_cleaning_minutes != null ? Number(data.estimated_cleaning_minutes) : 60,
      group_tiers: (data as { group_tiers?: Record<string, Tier> } | null)?.group_tiers ?? null,
    };
    aptCache.set(id, apt);
    return apt;
  }

  // ── Regroupement par BIEN PHYSIQUE + date ───────────────────────────────────
  // Une maison à annonces multiples (entière + chambres) ne représente qu'UN
  // déplacement : tous les départs d'un même bien à une même date tombent dans le
  // même paquet et donneront UNE mission, portée par l'annonce « maison entière ».
  // Sans groupe défini, chaque paquet ne contient qu'un logement → comportement
  // identique à avant.
  type Departure = { id: string; airbnb_id: string; partner_id: string | null; check_out: string; check_out_time: string | null };
  type Bucket = { key: string; date: string; group?: PropertyGroup; deps: Departure[] };
  const groups = await loadPropertyGroups();
  const buckets = new Map<string, Bucket>();
  for (const dep of departures as Departure[]) {
    const group = groups.get(dep.airbnb_id);
    const key = group ? group.parentId : dep.airbnb_id;
    const id = `${key}|${dep.check_out}`;
    const b: Bucket = buckets.get(id) ?? { key, date: dep.check_out, group, deps: [] };
    b.deps.push(dep);
    buckets.set(id, b);
  }

  for (const bucket of buckets.values()) {
    const { key: targetAirbnbId, date, group, deps } = bucket;
    const first = deps[0];

    // Garde-fou anti-doublon : un ménage existe déjà pour CE bien à CETTE date,
    // on ne recrée pas — on rattache.
    //
    // Il ne regardait que les ménages AUTOMATIQUES, et c'était un trou : quand
    // l'exploitant avait créé le passage à la main — parce que la synchro ne
    // voyait pas encore le départ — la synchro en ajoutait un second le jour où
    // elle le voyait enfin. Deux ménages le même jour sur le même logement,
    // deux intervenants envoyés, et personne pour comprendre pourquoi.
    //
    // Un ménage à la main vaut un ménage : la journée est couverte, point. On
    // écarte seulement les livraisons, qui ne nettoient pas (cf. serviceParts).
    const { data: dupBrut } = await db
      .from('missions')
      .select('id, service')
      .eq('airbnb_id', targetAirbnbId)
      .eq('date_from', date)
      .neq('status', 'cancelled')
      .limit(10);
    const dup = (dupBrut ?? [])
      .filter(m => serviceParts(m.service as MissionService | null).cleaning)
      .slice(0, 1);
    if (dup.length > 0) {
      for (const d of deps) {
        await db.from('reservations')
          .update({ mission_id: dup[0].id, mission_created_at: new Date().toISOString() })
          .eq('id', d.id);
      }
      continue;
    }

    // Quoi faire ce jour-là ? Maison entière si l'annonce entière se libère, ou si
    // TOUTES les chambres partent le même jour (règle métier : 3 chambres sur 3 =
    // la maison entière, facturée comme telle).
    const departingIds = new Set(deps.map(d => d.airbnb_id));
    const departingRooms = group ? group.units.filter(u => departingIds.has(u.id)) : [];
    const wholeProperty = !group
      || departingIds.has(group.parentId)
      || departingRooms.length >= group.units.length;

    // Durée et prix : maison entière → ceux de l'annonce entière ; sinon somme des
    // chambres concernées (les communs sont inclus dans le tarif chambre).
    let minutes: number, price: number, partnerId: string | null;
    const parentApt = await getApt(targetAirbnbId);
    // Nombre de chambres à faire : la maison entière compte pour toutes.
    const roomCount = wholeProperty ? (group?.units.length ?? 1) : departingRooms.length;
    const tier = group ? parentApt.group_tiers?.[String(roomCount)] : undefined;

    if (tier) {
      // Forfait par palier (communs inclus à chaque passage).
      price = tier.price ?? parentApt.client_price;
      minutes = tier.minutes ?? parentApt.estimated_cleaning_minutes;
      partnerId = parentApt.partner_id;
    } else if (wholeProperty) {
      minutes = parentApt.estimated_cleaning_minutes; price = parentApt.client_price; partnerId = parentApt.partner_id;
    } else {
      // Pas de palier défini → ancien calcul : somme des chambres concernées.
      minutes = 0; price = 0; partnerId = null;
      for (const u of departingRooms) {
        const a = await getApt(u.id);
        minutes += a.estimated_cleaning_minutes; price += a.client_price;
        partnerId = partnerId ?? a.partner_id;
      }
      if (partnerId === null) partnerId = parentApt.partner_id;
    }

    // Prochaine arrivée sur le bien (turnover) — toutes annonces confondues.
    const scope = group ? [group.parentId, ...group.units.map(u => u.id)] : [targetAirbnbId];
    const { data: nextRes } = await db
      .from('reservations')
      .select('check_in, check_in_time')
      .in('airbnb_id', scope)
      .eq('status', 'confirmed')
      .gte('check_in', date)
      .order('check_in')
      .limit(1);
    const next = nextRes?.[0];

    // Bien groupé seulement : quelles chambres ce ménage couvre.
    // `covered_unit_names` porte la liste brute des chambres (toutes si la maison
    // entière est à faire) : elle sert au rapport de fin de mission pour demander
    // au cleaner DANS QUELLE chambre il a constaté un dégât ou trouvé un objet.
    const groupFields = group
      ? {
          covered_units: wholeProperty
            ? 'Maison entière'
            : departingRooms.map(u => u.name).join(' + ') + ' + communs',
          whole_property: wholeProperty,
          covered_unit_names: (wholeProperty ? group.units : departingRooms).map(u => u.name),
        }
      : {};

    const { data: mission, error } = await db.from('missions').insert({
      type: 'checkout',
      source: 'airbnb',
      partner_id: partnerId,
      created_by: null,
      created_by_role: 'system',
      airbnb_id: targetAirbnbId,
      date_from: date,
      time_from: first.check_out_time || DEFAULT_CHECKOUT_TIME,
      hours_worked: Math.round((minutes / 60) * 100) / 100,
      mission_duration_minutes: minutes,
      apartment_default_duration_snapshot: minutes,
      price,
      cleaner_gain: 0,
      next_arrival: next?.check_in || null,
      next_arrival_time: next?.check_in_time || null,
      status: 'pending',
      auto_synced: true,
      ...groupFields,
    }).select('id').single();

    if (error || !mission) { console.error('materialize mission insert:', error?.message); continue; }

    for (const d of deps) {
      await db.from('reservations').update({
        mission_id: mission.id, mission_created_at: new Date().toISOString(),
      }).eq('id', d.id);
    }

    // Notifie les admins (réutilise le canal « mission créée par un partenaire »).
    await notifyPartnerCreatedMission('La synchronisation automatique', date, DEFAULT_CHECKOUT_TIME, mission.id);
    // Logement avec un prestataire attitré : le ménage lui est confié d'office.
    await confierAuPrestataireAttitre(db, [mission.id]);
    await creerLivraisonsAssociees(db, [mission.id]);

    result.created++;
    result.details.push({ reservationId: first.id, missionId: mission.id, airbnbId: targetAirbnbId, date });
  }

  await alerterDatesAFermer(today, horizon);
  result.refreshed = await refreshNextArrivals(today, horizon);
  result.realigned = await refreshMissionDefaults(today, horizon);
  return result;
}

/**
 * Force le ménage d'UNE réservation, quel que soit ce que le calendrier en dit.
 *
 * POURQUOI CE BOUTON EXISTE
 * Certaines plateformes n'exportent pas des séjours mais des périodes
 * d'indisponibilité : Booking intitule « CLOSED » aussi bien une réservation
 * qu'une date bloquée, et un même bloc peut recouvrir deux séjours d'affilée.
 * Aucune règle automatique ne peut trancher à tous les coups — l'information
 * n'est pas dans le flux. Plutôt que de deviner, on laisse l'exploitant dire
 * « celle-ci est un vrai départ », puisque lui le sait.
 *
 * On rebascule la réservation en `confirmed` et on relance la matérialisation :
 * prix, durée, arrivée suivante, regroupement des chambres et garde-fou
 * anti-doublon sont ceux de la synchro, sans rien réimplémenter. Une synchro
 * ultérieure peut reclasser la ligne en « bloqué » — le ménage, lui, reste :
 * seule une réservation DISPARUE du calendrier annule sa mission.
 */
export async function forcerMenagePourReservation(
  reservationId: string,
): Promise<{ ok: boolean; missionId?: string; error?: string }> {
  const db = getSupabaseAdmin();

  const { data: r } = await db.from('reservations')
    .select('id, check_out, mission_id').eq('id', reservationId).single();
  if (!r) return { ok: false, error: 'Réservation introuvable.' };
  if (r.mission_id) return { ok: false, error: 'Un ménage est déjà rattaché à cette réservation.' };

  // Forcer = vouloir CE ménage, même si un précédent avait été supprimé.
  const { error } = await db.from('reservations')
    .update({ status: 'confirmed', mission_created_at: null, updated_at: new Date().toISOString() })
    .eq('id', reservationId);
  if (error) return { ok: false, error: error.message };

  const res = await materializeMissions();
  const cree = res.details.find(d => d.reservationId === reservationId);

  // Le ménage a pu être rattaché à une mission existante de la même date par le
  // garde-fou anti-doublon : on relit la ligne plutôt que de conclure à l'échec.
  const { data: apres } = await db.from('reservations')
    .select('mission_id').eq('id', reservationId).single();
  const missionId = cree?.missionId ?? apres?.mission_id ?? undefined;

  return missionId
    ? { ok: true, missionId }
    : { ok: false, error: "Le ménage n'a pas pu être créé — le départ est peut-être hors de l'horizon de 90 jours." };
}

/**
 * Prévient l'hôte quand une plateforme continue de vendre des nuits qu'une
 * autre a déjà réservées.
 *
 * Deux voyageurs devant la même porte, c'est ce qui coûte le plus cher à une
 * conciergerie — et l'iCal ne sait que LIRE : nous ne pouvons pas fermer les
 * dates à sa place, seulement le voir venir. L'alerte part donc au fil de la
 * synchronisation, pendant qu'il est encore temps d'aller fermer le calendrier
 * d'en face à la main.
 *
 * On ne prévient qu'UNE fois par période : la synchro tourne deux fois par
 * jour, et une alerte répétée deux fois par jour cesse d'être lue au bout de
 * trois jours. La trace se garde dans les notifications déjà envoyées.
 */
// Même formatage que la notification : l'empreinte anti-répétition cherche ces
// dates dans le message déjà envoyé, elle doit donc les écrire à l'identique.
const fmtDateFr = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

async function alerterDatesAFermer(today: string, horizon: string): Promise<void> {
  const db = getSupabaseAdmin();

  const { data: occ } = await db.from('reservations')
    .select('airbnb_id, partner_id, platform, check_in, check_out, airbnbs(name)')
    .or(FILTRE_OCCUPATION)
    .gte('check_out', today)
    .lte('check_in', horizon);
  if (!occ || occ.length === 0) return;

  // Quelles plateformes alimentent réellement chaque logement : sans cette
  // liste, on réclamerait de fermer un calendrier qui n'est pas connecté.
  const { data: feeds } = await db.from('reservation_feeds')
    .select('airbnb_id, platform').eq('active', true);
  const plateformesParLogement = new Map<string, string[]>();
  for (const f of feeds ?? []) {
    const l = plateformesParLogement.get(f.airbnb_id) ?? [];
    if (f.platform && !l.includes(f.platform)) l.push(f.platform);
    plateformesParLogement.set(f.airbnb_id, l);
  }

  const partnerParLogement = new Map<string, string>();
  const occupations: OccupationSituee[] = (occ as unknown as {
    airbnb_id: string; partner_id: string | null; platform: string | null;
    check_in: string; check_out: string; airbnbs: { name?: string } | null;
  }[]).map(o => {
    if (o.partner_id) partnerParLogement.set(o.airbnb_id, o.partner_id);
    return {
      airbnbId: o.airbnb_id,
      apartmentName: o.airbnbs?.name,
      platform: o.platform ?? undefined,
      checkIn: o.check_in,
      checkOut: o.check_out,
    };
  });

  for (const a of nuitsAFermerAilleurs(occupations, plateformesParLogement)) {
    const partnerId = partnerParLogement.get(a.airbnbId);
    if (!partnerId) continue;

    // Mêmes bornes, même plateforme à fermer, même logement : déjà dit. On
    // cherche les DATES dans le message — elles identifient la période sans
    // ambiguïté, là où un nom de logement peut manquer. Sans ce garde-fou,
    // l'hôte recevrait la même alerte deux fois par jour jusqu'au séjour.
    const empreinte = `du ${fmtDateFr(a.du)} au ${fmtDateFr(a.au)}`;
    const { count } = await db.from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', partnerId)
      .eq('type', 'sync')
      .ilike('title', `%${a.plateformeAFermer}%`)
      .ilike('message', `%${empreinte}%`)
      .gte('created_at', new Date(Date.now() - 60 * 86400000).toISOString());
    if ((count ?? 0) > 0) continue;

    await notifyPartnerDatesAFermer(
      partnerId, a.apartmentName ?? 'Votre logement',
      a.plateformeAFermer, a.vendueSur, a.du, a.au,
    );
    console.warn('sync: nuits vendues ailleurs non fermees', { logement: a.airbnbId, empreinte });
  }
}

async function refreshMissionDefaults(today: string, horizon: string): Promise<number> {
  const db = getSupabaseAdmin();

  const { data: missions } = await db.from('missions')
    .select('id, airbnb_id, mission_duration_minutes, apartment_default_duration_snapshot, price, prestataire_id, prestataire_rate_snapshot, airbnbs(estimated_cleaning_minutes, client_price)')
    .eq('auto_synced', true)
    .eq('status', 'pending')
    .gte('date_from', today)
    .lte('date_from', horizon);
  if (!missions || missions.length === 0) return 0;

  // Les maisons à annonces multiples sont hors de portée : leur durée et leur
  // prix dépendent des chambres qui se libèrent ce jour-là (forfaits par
  // palier), pas de la seule fiche. On les laisse telles qu'elles ont été
  // calculées à la création.
  const groups = await loadPropertyGroups();

  let changed = 0;
  for (const m of missions as unknown as {
    id: string; airbnb_id: string; mission_duration_minutes: number | null;
    apartment_default_duration_snapshot: number | null; price: number | null;
    prestataire_id: string | null; prestataire_rate_snapshot: number | null;
    airbnbs: { estimated_cleaning_minutes: number | null; client_price: number | null } | null;
  }[]) {
    if (!m.airbnbs || groups.has(m.airbnb_id)) continue;

    const apt = {
      minutes: m.airbnbs.estimated_cleaning_minutes != null ? Number(m.airbnbs.estimated_cleaning_minutes) : null,
      price: m.airbnbs.client_price != null ? Number(m.airbnbs.client_price) : null,
    };
    const mis = {
      minutes: m.mission_duration_minutes != null ? Number(m.mission_duration_minutes) : null,
      snapshot: m.apartment_default_duration_snapshot != null ? Number(m.apartment_default_duration_snapshot) : null,
      price: m.price != null ? Number(m.price) : null,
    };
    if (!shouldRealign(mis, apt)) continue;

    const minutes = apt.minutes ?? mis.minutes ?? 60;
    const { error } = await db.from('missions').update({
      mission_duration_minutes: minutes,
      apartment_default_duration_snapshot: minutes,
      hours_worked: Math.round((minutes / 60) * 100) / 100,
      price: apt.price ?? mis.price ?? 0,
      // Confiée à un prestataire : ce qu'on lui doit suit la durée, à son taux figé.
      ...(m.prestataire_id && m.prestataire_rate_snapshot != null
        ? { prestataire_gain: gainPrestataire(Number(m.prestataire_rate_snapshot), minutes) } : {}),
    }).eq('id', m.id);
    if (error) { console.error('refreshMissionDefaults:', error.message); continue; }
    changed++;
  }
  return changed;
}

// ── L'arrivée suivante, tenue à jour ──────────────────────────────────────────
// `next_arrival` est figé au moment où le ménage est créé. Or l'ordre normal des
// choses est l'inverse : le départ est connu trois mois à l'avance, le voyageur
// suivant réserve quinze jours avant. Sans ce passage, le cleaner lit « aucune
// arrivée » alors que quelqu'un entre à 15 h le jour même — c'est exactement
// l'information pour laquelle il regarde sa fiche.
//
// Deux requêtes, quel que soit le nombre de ménages : on charge la fenêtre puis
// on calcule en mémoire, et on n'écrit que ce qui a réellement changé.
async function refreshNextArrivals(today: string, horizon: string): Promise<number> {
  const db = getSupabaseAdmin();

  const { data: missions } = await db.from('missions')
    .select('id, airbnb_id, date_from, next_arrival, next_arrival_time')
    .eq('auto_synced', true)
    .in('status', ['pending', 'assigned', 'inprogress'])
    .gte('date_from', today)
    .lte('date_from', horizon);
  if (!missions || missions.length === 0) return 0;

  // Les arrivées peuvent tomber après l'horizon des ménages : on regarde plus
  // loin que lui, sinon un ménage du 90e jour n'aurait jamais son turnover.
  const { data: arrivals } = await db.from('reservations')
    .select('airbnb_id, check_in, check_in_time')
    .eq('status', 'confirmed')
    .gte('check_in', today)
    .lte('check_in', addDays(horizon, 30))
    .order('check_in');

  // Les arrivées d'une maison à annonces multiples valent pour tout le bien :
  // une chambre qui se remplit occupe la maison.
  const groups = await loadPropertyGroups();
  const byScope = new Map<string, { date: string; time: string | null }[]>();
  for (const a of arrivals ?? []) {
    const key = groups.get(a.airbnb_id)?.parentId ?? a.airbnb_id;
    const list = byScope.get(key) ?? [];
    list.push({ date: a.check_in, time: a.check_in_time ?? null });
    byScope.set(key, list);
  }

  let changed = 0;
  for (const m of missions) {
    const key = groups.get(m.airbnb_id)?.parentId ?? m.airbnb_id;
    // `arrivals` est trié : la première arrivée à partir du jour du ménage suffit.
    const next = (byScope.get(key) ?? []).find(a => a.date >= m.date_from) ?? null;
    const date = next?.date ?? null;
    const time = next?.time ?? null;
    if (date === (m.next_arrival ?? null) && time === (m.next_arrival_time ?? null)) continue;
    const { error } = await db.from('missions')
      .update({ next_arrival: date, next_arrival_time: time }).eq('id', m.id);
    if (error) { console.error('refreshNextArrivals:', error.message); continue; }
    changed++;
  }
  return changed;
}

/**
 * Ménages synchronisés, pas encore assignés, dont toutes les réservations liées
 * sont ANNULÉES. Chacun passe par handleCancelledReservationMission, qui
 * revérifie qu'aucun séjour n'occupe encore cette date, prévient un
 * prestataire, supprime le ménage et sa livraison, et libère la réservation
 * pour qu'un séjour reconfirmé retrouve son ménage. Un ménage assigné n'est
 * jamais touché ici : l'admin en est alerté au moment de l'annulation.
 * Renvoie le nombre de ménages supprimés.
 */
export async function nettoyerMenagesDeSejoursAnnules(): Promise<number> {
  const db = getSupabaseAdmin();
  const { data, error } = await db.from('missions')
    .select('id, reservations!reservations_mission_id_fkey(status)')
    .eq('auto_synced', true).eq('status', 'pending')
    .gte('date_from', parisToday());
  if (error) { console.error('nettoyerMenagesDeSejoursAnnules:', error.message); return 0; }
  let supprimes = 0;
  for (const m of (data ?? []) as unknown as { id: string; reservations: { status: string }[] | null }[]) {
    const liees = m.reservations ?? [];
    if (liees.length === 0 || !liees.every(r => r.status === 'cancelled')) continue;
    await handleCancelledReservationMission(m.id);
    const { count } = await db.from('missions').select('id', { count: 'exact', head: true }).eq('id', m.id);
    if (!count) supprimes++;
  }
  if (supprimes) console.warn(`Synchro : ${supprimes} ménage(s) de séjours annulés supprimé(s).`);
  return supprimes;
}

// ── Orchestration ─────────────────────────────────────────────────────────────
// Synchronise un ensemble de flux puis matérialise les missions. `feedFilter`
// permet de cibler un partenaire (bouton « Synchroniser maintenant ») ou un flux.
export async function runReservationSync(feedFilter?: { partnerId?: string; feedId?: string }): Promise<{
  feeds: FeedSyncResult[]; materialized: MaterializeResult;
}> {
  const db = getSupabaseAdmin();
  groupCache = null;   // relit les rattachements à chaque exécution
  // Les identifiants API ne sont lus QUE côté serveur (service_role), ici et
  // nulle part ailleurs — cf. FEED_SELECT dans db/reservations.ts pour le client.
  let query = db.from('reservation_feeds')
    .select('id, airbnb_id, partner_id, platform, ical_url, last_sync_status, '
      + 'connection_kind, api_key, api_secret, external_property_id')
    .eq('active', true);
  if (feedFilter?.feedId) query = query.eq('id', feedFilter.feedId);
  else if (feedFilter?.partnerId) query = query.eq('partner_id', feedFilter.partnerId);

  const { data: feeds } = await query;
  const results: FeedSyncResult[] = [];
  for (const f of feeds ?? []) {
    results.push(await syncFeed(f as unknown as Parameters<typeof syncFeed>[0]));
  }

  // Filet de sécurité : un ménage à venir dont TOUTES les réservations sont
  // annulées n'a plus lieu d'être, quel que soit le chemin qui l'a laissé.
  await nettoyerMenagesDeSejoursAnnules();

  // La matérialisation balaie toutes les réservations en attente (idempotente).
  const materialized = await materializeMissions();

  // Une connexion peut répondre « OK » et ne plus rien recevoir (logiciel de la
  // conciergerie changé de version, clé régénérée…) : on le détecte sur une
  // synchro COMPLÈTE uniquement — une synchro partielle ne voit pas tout.
  if (!feedFilter?.feedId && !feedFilter?.partnerId) {
    const { surveillerConnexionsMuettes } = await import('./syncSilenceServeur');
    await surveillerConnexionsMuettes();
  }
  return { feeds: results, materialized };
}
