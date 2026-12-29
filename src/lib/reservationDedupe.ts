// ── Un séjour, même vu par deux calendriers, reste UN séjour ────────────────
//
//  POURQUOI CE MODULE EXISTE
//  Un logement peut porter plusieurs calendriers : c'est le cas normal du
//  propriétaire qui loue sur Airbnb, Booking et Abritel, et c'est aussi ce qui
//  arrive quand un logement connecté à un PMS garde en plus son ancien lien
//  iCal. Les deux flux décrivent alors LE MÊME séjour, avec des identifiants
//  externes différents : la déduplication par (feed_id, external_uid) ne peut
//  rien y faire, elle ne dédoublonne qu'à l'intérieur d'un flux.
//
//  Résultat visible : « 2 départs aujourd'hui » pour un seul voyageur qui s'en
//  va. Les ménages, eux, étaient déjà protégés — materializeMissions fusionne
//  les départs d'une même date en un seul ménage. C'est donc le COMPTAGE qui
//  mentait, pas le planning des interventions.
//
//  LA RÈGLE : même logement, mêmes nuits = même séjour. Un logement ne peut pas
//  être loué deux fois pour les mêmes dates ; deux lignes identiques sont donc
//  forcément le même séjour vu deux fois.
//
//  CE QU'ON GARDE des deux : la ligne la plus utile — celle qui porte déjà le
//  ménage, puis celle qui connaît les heures d'arrivée et de départ, puis la
//  plus ancienne. Jamais un panachage : on ne fabrique pas une réservation qui
//  n'a jamais existé dans aucun calendrier.

import type { Reservation } from './types';

/** Deux séjours identiques pour un même logement ne peuvent pas coexister. */
const cle = (r: Reservation) => `${r.airbnbId}|${r.checkIn}|${r.checkOut}`;

/** Ce qui rend une ligne préférable à sa jumelle, du plus décisif au moins. */
function score(r: Reservation): number {
  let n = 0;
  if (r.missionId) n += 8;              // le ménage y est rattaché
  if (r.checkOutTime) n += 4;           // heure de départ connue
  if (r.checkInTime) n += 2;            // heure d'arrivée connue
  if (r.guestName) n += 1;              // voyageur identifié
  return n;
}

/**
 * Réduit les séjours en double, en conservant l'ordre d'arrivée des éléments.
 *
 * `annulee` : une réservation annulée ne masque jamais une confirmée. Deux
 * annulées se dédoublonnent entre elles normalement.
 */
export function dedupeStays(reservations: Reservation[]): Reservation[] {
  const garde = new Map<string, Reservation>();
  const ordre: string[] = [];

  for (const r of reservations) {
    // Sans logement ni dates, on ne peut rien rapprocher : on laisse passer.
    if (!r.airbnbId || !r.checkIn || !r.checkOut) {
      const seul = `brut|${r.id}`;
      garde.set(seul, r); ordre.push(seul);
      continue;
    }

    const k = `${r.status === 'cancelled' ? 'x' : 'ok'}|${cle(r)}`;
    const deja = garde.get(k);
    if (!deja) { garde.set(k, r); ordre.push(k); continue; }

    // À égalité de richesse, la plus ancienne gagne : c'est celle que les
    // écrans affichaient déjà, et changer d'identifiant sans raison casserait
    // les liens ouverts par le partenaire.
    const mieux = score(r) > score(deja)
      || (score(r) === score(deja) && (r.createdAt ?? '') < (deja.createdAt ?? ''));
    if (mieux) garde.set(k, r);
  }

  return ordre.map(k => garde.get(k)!);
}

/**
 * Les séjours vus plusieurs fois, pour le diagnostic.
 *
 * Sert à dire à l'exploitant QUELS logements portent deux calendriers qui se
 * recouvrent — parce que masquer le doublon à l'écran ne répare pas la cause,
 * et qu'il vaut mieux débrancher le flux en trop que le corriger chaque mois.
 */
export function doublonsSejours(reservations: Reservation[]): {
  airbnbId: string; apartmentName?: string; checkIn: string; checkOut: string;
  fois: number; plateformes: string[];
}[] {
  const groupes = new Map<string, Reservation[]>();
  for (const r of reservations) {
    if (r.status === 'cancelled' || !r.airbnbId || !r.checkIn || !r.checkOut) continue;
    const k = cle(r);
    (groupes.get(k) ?? groupes.set(k, []).get(k)!).push(r);
  }

  const out = [];
  for (const rs of groupes.values()) {
    if (rs.length < 2) continue;
    out.push({
      airbnbId: rs[0].airbnbId,
      apartmentName: rs[0].apartmentName,
      checkIn: rs[0].checkIn,
      checkOut: rs[0].checkOut,
      fois: rs.length,
      plateformes: Array.from(new Set(rs.map(r => r.platform).filter(Boolean))) as string[],
    });
  }
  return out.sort((a, b) => a.checkOut.localeCompare(b.checkOut));
}

/**
 * Les séjours qui se CHEVAUCHENT sur un même logement.
 *
 * Un logement ne peut pas héberger deux voyageurs en même temps : deux séjours
 * qui se recouvrent sont donc forcément une anomalie — le plus souvent deux
 * calendriers qui décrivent les mêmes nuits avec des bornes différentes, ou un
 * flux qui exporte des périodes d'indisponibilité plutôt que des séjours.
 *
 * C'est le signal que `doublonsSejours` ne voit pas : lui ne rapproche que des
 * dates STRICTEMENT identiques, et deux bornes décalées d'un jour lui échappent.
 *
 * Un départ et une arrivée le MÊME JOUR ne sont pas un chevauchement : c'est la
 * rotation normale de la courte durée, et c'est précisément ce qui déclenche un
 * ménage. La comparaison se fait donc sur l'intervalle [arrivée, départ[.
 */
export function chevauchements(reservations: Reservation[]): {
  airbnbId: string; apartmentName?: string;
  a: { checkIn: string; checkOut: string; platform?: string; status: string };
  b: { checkIn: string; checkOut: string; platform?: string; status: string };
}[] {
  const parLogement = new Map<string, Reservation[]>();
  for (const r of reservations) {
    if (r.status === 'cancelled' || !r.airbnbId || !r.checkIn || !r.checkOut) continue;
    (parLogement.get(r.airbnbId) ?? parLogement.set(r.airbnbId, []).get(r.airbnbId)!).push(r);
  }

  const out = [];
  for (const [airbnbId, rs] of parLogement) {
    const tries = [...rs].sort((x, y) => x.checkIn.localeCompare(y.checkIn));
    for (let i = 0; i < tries.length; i++) {
      for (let j = i + 1; j < tries.length; j++) {
        const a = tries[i], b = tries[j];
        // Trié par arrivée : dès que b commence après la fin de a, aucun des
        // suivants ne peut chevaucher a non plus.
        if (b.checkIn >= a.checkOut) break;
        if (a.checkIn >= b.checkOut) continue;
        out.push({
          airbnbId,
          apartmentName: a.apartmentName ?? b.apartmentName,
          a: { checkIn: a.checkIn, checkOut: a.checkOut, platform: a.platform, status: a.status },
          b: { checkIn: b.checkIn, checkOut: b.checkOut, platform: b.platform, status: b.status },
        });
      }
    }
  }
  return out.sort((x, y) => x.a.checkIn.localeCompare(y.a.checkIn));
}

/** Une occupation du logement, telle qu'un calendrier la décrit. */
export interface Occupation {
  feedId?: string;
  checkIn: string;
  checkOut: string;
}

/**
 * Un départ est-il crédible, sachant ce que disent les AUTRES calendriers ?
 *
 * Deux calendriers décrivent souvent le même séjour avec des bornes
 * différentes : Airbnb ferme les dates vendues sur Booking, mais s'arrête
 * parfois une nuit trop tôt. Prendre la borne la plus courte, c'est envoyer
 * l'intervenant pendant que le voyageur est encore là — la pire erreur
 * possible, bien pire qu'un ménage oublié.
 *
 * La règle : un départ annoncé STRICTEMENT à l'intérieur d'une occupation
 * décrite par un AUTRE calendrier n'est pas un départ. Le vrai se produira à la
 * fin de la période la plus longue.
 *
 * « Un autre calendrier » compte : deux lignes du MÊME flux qui se contredisent
 * sont une incohérence de la plateforme, qu'on n'arbitre pas — sinon un flux
 * qui exporte des périodes larges effacerait les rotations qu'il contient.
 */
export function departCredible(
  depart: { feedId?: string; date: string },
  occupations: Occupation[],
): boolean {
  return !occupations.some(o =>
    o.feedId !== depart.feedId          // un autre calendrier, pas le même
    && o.checkIn < depart.date          // l'occupation a commencé avant
    && depart.date < o.checkOut,        // et ne se termine pas ce jour-là
  );
}

/** Une période fermée, candidate à n'être que le reflet d'un séjour vendu ailleurs. */
export interface PeriodeFermee {
  platform?: string;
  checkIn: string;
  checkOut: string;
}

/** Un séjour réellement vendu, avec la plateforme qui l'a vendu. */
export interface SejourVendu {
  platform?: string;
  checkIn: string;
  checkOut: string;
}

/**
 * Cette période fermée n'est-elle que le REFLET d'un séjour vendu ailleurs ?
 *
 * C'est la règle qui fait cohabiter deux plateformes sur un même logement, et
 * c'est ainsi que travaillent les gestionnaires de canaux. Quand un voyageur
 * réserve sur Airbnb, le calendrier Booking se ferme automatiquement sur les
 * mêmes nuits — et inversement. Ce blocage n'est pas un second séjour : c'est
 * le même, vu depuis l'autre plateforme.
 *
 * Le critère est la PLATEFORME. Un blocage qui recouvre un séjour vendu par
 * une AUTRE plateforme est son reflet, et ne doit produire ni occupation ni
 * ménage. Deux périodes d'une MÊME plateforme, en revanche, décrivent deux
 * séjours distincts qui s'enchaînent : les confondre effacerait la rotation
 * entre les deux, et c'est un ménage perdu.
 *
 * Un départ et une arrivée le même jour ne se recouvrent pas : la comparaison
 * porte sur l'intervalle [arrivée, départ[.
 */
export function estRefletDUnSejour(
  periode: PeriodeFermee,
  sejoursVendus: SejourVendu[],
): boolean {
  return sejoursVendus.some(s =>
    s.platform !== periode.platform          // vendu par une AUTRE plateforme
    && s.checkIn < periode.checkOut
    && periode.checkIn < s.checkOut,
  );
}

/**
 * Cette ligne décrit-elle une OCCUPATION du logement ?
 *
 * LA définition, valable pour tous les écrans et pour le moteur. Elle a vécu
 * dispersée — le moteur créait un ménage là où l'écran annonçait « libre » —
 * et deux réponses différentes à « est-il occupé ? » dans le même produit,
 * c'est un ménage envoyé chez un voyageur ou un logement livré sale.
 *
 * Un séjour confirmé en est une. Une période fermée d'un flux BOOKING aussi :
 * Booking emploie le même intitulé pour un séjour vendu et pour une date
 * fermée, sa période est donc le seul signal dont on dispose. Un blocage
 * Airbnb, lui, veut vraiment dire « le propriétaire garde son logement ».
 *
 * ⚠️ `FILTRE_OCCUPATION` dans `reservationSync.ts` exprime la MÊME règle en
 * PostgREST, pour filtrer côté base. Les deux doivent bouger ensemble.
 */
export function estOccupation(r: { status?: string; platform?: string }): boolean {
  return r.status === 'confirmed' || (r.status === 'blocked' && r.platform === 'booking');
}

/** Une occupation située, avec sa plateforme — pour comparer les calendriers entre eux. */
export interface OccupationSituee {
  airbnbId: string;
  apartmentName?: string;
  platform?: string;
  checkIn: string;
  checkOut: string;
}

/** Des nuits vendues sur une plateforme, que l'autre n'a pas fermées. */
export interface ANotifierAFermer {
  airbnbId: string;
  apartmentName?: string;
  /** La plateforme qui continue de vendre ces nuits. */
  plateformeAFermer: string;
  /** Celle qui a déjà vendu le séjour. */
  vendueSur: string;
  /** Première nuit à fermer, et matin de libération. */
  du: string;
  au: string;
}

const JOUR = 86400000;
const versJour = (iso: string) => new Date(iso + 'T00:00:00Z').getTime();
const versIso = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * Les nuits qu'une plateforme continue de vendre alors qu'une autre les a déjà
 * réservées.
 *
 * C'EST LE RISQUE QUI COÛTE LE PLUS CHER À UN HÔTE. Quand un logement est
 * commercialisé sur Airbnb et sur Booking, chaque vente doit fermer le
 * calendrier d'en face. Si la fermeture n'arrive pas — synchronisation
 * interrompue, lien expiré, fermeture manuelle oubliée — la seconde plateforme
 * vend les mêmes nuits, et deux voyageurs se présentent à la même porte.
 *
 * L'iCal ne sait que LIRE : on ne peut pas fermer les dates à sa place. On peut
 * en revanche le voir venir, et c'est déjà beaucoup. On compare donc nuit par
 * nuit ce que chaque calendrier déclare, et on rend les trous.
 *
 * `plateformesParLogement` dit quelles plateformes sont réellement connectées
 * pour ce logement : sans cette liste, on réclamerait de fermer un calendrier
 * qui n'existe pas.
 */
export function nuitsAFermerAilleurs(
  occupations: OccupationSituee[],
  plateformesParLogement: Map<string, string[]>,
): ANotifierAFermer[] {
  const parLogement = new Map<string, OccupationSituee[]>();
  for (const o of occupations) {
    if (!o.airbnbId || !o.checkIn || !o.checkOut || o.checkOut <= o.checkIn) continue;
    (parLogement.get(o.airbnbId) ?? parLogement.set(o.airbnbId, []).get(o.airbnbId)!).push(o);
  }

  const out: ANotifierAFermer[] = [];

  for (const [airbnbId, liste] of parLogement) {
    const plateformes = plateformesParLogement.get(airbnbId) ?? [];
    if (plateformes.length < 2) continue;   // une seule plateforme : rien à fermer ailleurs

    for (const cible of plateformes) {
      // Les nuits que la plateforme CIBLE déclare déjà occupées.
      const couvertes = new Set<string>();
      for (const o of liste) {
        if (o.platform !== cible) continue;
        for (let t = versJour(o.checkIn); t < versJour(o.checkOut); t += JOUR) couvertes.add(versIso(t));
      }

      // Les nuits vendues ailleurs, et que la cible ne couvre pas.
      const trous = new Map<string, string>();   // nuit → plateforme vendeuse
      for (const o of liste) {
        if (!o.platform || o.platform === cible) continue;
        for (let t = versJour(o.checkIn); t < versJour(o.checkOut); t += JOUR) {
          const nuit = versIso(t);
          if (!couvertes.has(nuit)) trous.set(nuit, o.platform);
        }
      }
      if (trous.size === 0) continue;

      // Nuits consécutives d'une même origine = une seule alerte : « bloquez du
      // 27 au 29 » se lit, « bloquez le 27, le 28 » se subit.
      const nuits = [...trous.keys()].sort();
      let debut = nuits[0];
      let precedent = nuits[0];
      const nom = liste.find(o => o.apartmentName)?.apartmentName;
      const pousser = (fin: string) => out.push({
        airbnbId, apartmentName: nom,
        plateformeAFermer: cible, vendueSur: trous.get(debut)!,
        du: debut, au: versIso(versJour(fin) + JOUR),
      });

      for (const nuit of nuits.slice(1)) {
        const contigu = versJour(nuit) === versJour(precedent) + JOUR;
        if (!contigu || trous.get(nuit) !== trous.get(debut)) { pousser(precedent); debut = nuit; }
        precedent = nuit;
      }
      pousser(precedent);
    }
  }

  return out.sort((a, b) => a.du.localeCompare(b.du));
}

/**
 * Les occupations RÉELLES d'un jeu de réservations, reflets écartés.
 *
 * `estOccupation` dit ce qui occupe ; celle-ci enlève en plus les périodes qui
 * ne sont que le reflet d'un séjour vendu sur une autre plateforme. Sans ce
 * second tri, un blocage plus large que le séjour qu'il recopie remplit des
 * nuits libres : le calendrier affiche « occupé » mercredi alors que le
 * voyageur arrive jeudi.
 *
 * C'est la vue que doivent partager TOUS les écrans. Le moteur appliquait déjà
 * les deux règles pour créer les ménages ; les calendriers n'en appliquaient
 * qu'une, et montraient donc autre chose que ce que le moteur décidait.
 */
export function occupationsReelles<T extends {
  airbnbId?: string; status?: string; platform?: string; checkIn: string; checkOut: string;
}>(reservations: T[]): T[] {
  const occupations = reservations.filter(estOccupation);

  // Les séjours VENDUS, par logement : ceux qu'une plateforme annonce comme des
  // réservations, et qui font autorité sur les blocages d'en face.
  const vendusParLogement = new Map<string, SejourVendu[]>();
  for (const r of occupations) {
    if (r.status !== 'confirmed') continue;
    const k = r.airbnbId ?? '';
    (vendusParLogement.get(k) ?? vendusParLogement.set(k, []).get(k)!)
      .push({ platform: r.platform, checkIn: r.checkIn, checkOut: r.checkOut });
  }

  return occupations.filter(r =>
    r.status === 'confirmed'
    || !estRefletDUnSejour(
      { platform: r.platform, checkIn: r.checkIn, checkOut: r.checkOut },
      vendusParLogement.get(r.airbnbId ?? '') ?? [],
    ),
  );
}

/** Une période d'un flux, telle que la synchro la garde. */
export interface PeriodeFlux {
  id: string;
  feedId?: string;
  platform?: string;
  checkIn: string;
  checkOut: string;
  /** La ligne n'est plus dans le flux (Booking retire les nuits déjà commencées). */
  disparu?: boolean;
}

/**
 * Le VRAI départ d'une période Booking, quand une rotation s'y cache.
 *
 * Booking n'exporte pas un évènement par séjour avec ses propres bornes : chaque
 * réservation commence à sa date d'arrivée mais se termine à la FIN du bloc de
 * nuits fermées qui suit. Deux voyageurs qui s'enchaînent (26→28 puis 28→30)
 * sortent donc en « 26→30 » et « 28→30 ». Lus tels quels, les deux partent le
 * 30, et le ménage du 28 — entre les deux voyageurs — disparaît (Casa Sol,
 * 28/12/2026).
 *
 * La règle : dans un même flux Booking, une période qui COMMENCE strictement à
 * l'intérieur d'une autre marque une arrivée, donc le départ du voyageur
 * précédent. Le départ de la période englobante est le plus tôt de ces débuts.
 *
 * Une ligne disparue du flux ne compte ni comme arrivée ni comme période
 * englobante : quand Booking retire les nuits déjà commencées, il republie le
 * reste du séjour avec un nouvel identifiant (27→30 au lieu de 26→30). Ce n'est
 * pas un nouveau voyageur. Le ménage de la rotation, lui, a été créé avant.
 *
 * Renvoie, par identifiant de ligne, la date de départ corrigée — uniquement
 * pour les lignes qui en ont une.
 */
export function departsCaches(periodes: PeriodeFlux[]): Map<string, string> {
  const out = new Map<string, string>();
  const booking = periodes.filter(p => p.platform === 'booking' && !p.disparu);
  for (const a of booking) {
    let depart: string | undefined;
    for (const b of booking) {
      if (b.id === a.id || b.feedId !== a.feedId) continue;
      if (a.checkIn < b.checkIn && b.checkIn < a.checkOut && (!depart || b.checkIn < depart)) {
        depart = b.checkIn;
      }
    }
    if (depart) out.set(a.id, depart);
  }
  return out;
}

/**
 * Une période Booking qui disparaît du flux est-elle vraiment annulée ?
 *
 * Non si le séjour a déjà commencé : Booking retire de son calendrier les nuits
 * passées, puis le séjour entier le jour de sa dernière nuit. Le voyageur est
 * pourtant là, et il part le lendemain. L'annuler supprimait le ménage de son
 * départ (Casa Sol, 20/12/2026). Une annulation se fait avant l'arrivée.
 */
export function disparitionEstAnnulation(
  r: { platform?: string | null; checkIn: string },
  today: string,
): boolean {
  return !(r.platform === 'booking' && r.checkIn <= today);
}
