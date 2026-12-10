import 'server-only';
import { getSupabaseAdmin } from './supabaseAdmin';
import { sendPushToUser } from './webpush';

// ════════════════════════════════════════════════════════════════════════════
//  Notifications d'ÉVÉNEMENTS (mission créée, terminée, annulée…) — SERVEUR.
//
//  Elles partaient du navigateur, qui relisait la mission avec la clé publique
//  et écrivait la notification lui-même. Elles sont désormais envoyées par la
//  route qui fait l'action (cf. /api/missions) : l'identité de l'auteur vient
//  de la session, la notification part même si le téléphone coupe juste après,
//  et le push est envoyé directement.
//  Toutes les fonctions avalent leurs erreurs : une notification qui échoue ne
//  doit JAMAIS casser l'action métier.
//  La cloche (lecture, « lu ») et les abonnements push : cf. notifications.ts.
// ════════════════════════════════════════════════════════════════════════════

const db = () => getSupabaseAdmin();

type Recipient = { userId: string; role: 'admin' | 'cleaner' | 'partner' | 'hotel' | 'airbnb' | 'prestataire' };

// Libellés des prestations hôtel (pour les messages de notification).
const HOTEL_TYPE_LABEL: Record<string, string> = {
  menage: 'Ménage courant', grand_menage: 'Grand ménage', checkin: 'Check-in', checkout: 'Check-out',
};
type NotifInput = Recipient & { title: string; message: string; type: string; missionId?: string | null; /** Lien du push (défaut : accueil du rôle). */ url?: string };

function fmtDate(d: string): string {
  if (!d) return '';
  return new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function trimTime(t?: string | null): string {
  return (t ?? '').substring(0, 5);
}
function urlForRole(role: string): string {
  switch (role) {
    case 'admin': return '/admin/missions';
    case 'cleaner': return '/cleaner';
    case 'airbnb':
    case 'partner': return '/airbnb/missions';
    case 'hotel': return '/hotel/historique';
    case 'prestataire': return '/prestataire';
    default: return '/';
  }
}

// ── Résolution des destinataires ───────────────────────────────────────────────
async function adminUserIds(): Promise<string[]> {
  const { data } = await db().from('users').select('id').eq('role', 'admin');
  return (data ?? []).map((u: { id: string }) => u.id);
}

interface MissionContext {
  place: string;
  date: string;
  time: string;
  cleanerUserId: string | null;
  cleanerName: string | null;
  createdBy: string | null;
  createdByRole: string | null;
  partnerId: string | null;
  /** Le service rendu : une livraison ne s'annonce pas comme un ménage. */
  service: string | null;
  /** Compte du prestataire à qui la mission est confiée (sous-traitance). */
  prestataireUserId: string | null;
}

async function loadMissionContext(missionId: string): Promise<MissionContext | null> {
  const { data, error } = await db()
    .from('missions')
    .select('*, airbnbs(name)')
    .eq('id', missionId)
    .single();
  if (error || !data) return null;

  const apt = (data as { airbnbs?: { name?: string } | null }).airbnbs;
  const place = apt?.name || data.property_name || data.client_name || 'Mission';

  let cleanerUserId: string | null = null;
  if (data.cleaner_id) {
    const { data: c } = await db().from('cleaners').select('user_id').eq('id', data.cleaner_id).single();
    cleanerUserId = c?.user_id ?? null;
  }
  let prestataireUserId: string | null = null;
  const prestataireId = (data as { prestataire_id?: string | null }).prestataire_id;
  if (prestataireId) {
    const { data: pr } = await db().from('prestataires').select('user_id').eq('id', prestataireId).maybeSingle();
    prestataireUserId = (pr?.user_id as string | undefined) ?? null;
  }
  return {
    place, date: data.date_from ?? '', time: trimTime(data.time_from),
    cleanerUserId, cleanerName: data.cleaner_name ?? null,
    createdBy: data.created_by ?? null, createdByRole: data.created_by_role ?? null,
    partnerId: (data as { partner_id?: string | null }).partner_id ?? null,
    service: (data as { service?: string | null }).service ?? null,
    prestataireUserId,
  };
}

// ── Insertion + déclenchement push ─────────────────────────────────────────────
async function dispatch(rows: NotifInput[]) {
  if (rows.length === 0) return;
  try {
    await db().from('notifications').insert(rows.map(r => ({
      user_id: r.userId, role: r.role, title: r.title, message: r.message,
      type: r.type, mission_id: r.missionId ?? null,
    })));
  } catch (e) {
    console.error('notifications insert error:', e);
  }
  // Push (best-effort) : envoyé directement d'ici, sur tous les appareils abonnés.
  await Promise.all(rows.map(r =>
    sendPushToUser(r.userId, { title: r.title, body: r.message, url: r.url ?? urlForRole(r.role), tag: `${r.type}-${r.missionId ?? ''}` })
      .catch(e => console.error('push:', e))));
}

// ════════════════════════════════════════════════════════════════════════════
//  ÉVÉNEMENTS MÉTIER (appelés depuis db.ts)
// ════════════════════════════════════════════════════════════════════════════

// A. Un partenaire (hôtel / Airbnb) crée une mission → admin
export async function notifyPartnerCreatedMission(partnerName: string, date: string, time: string, missionId?: string | null) {
  try {
    const admins = await adminUserIds();
    await dispatch(admins.map(id => ({
      userId: id, role: 'admin' as const,
      title: 'Nouvelle mission',
      message: `${partnerName} a créé une mission pour le ${fmtDate(date)} à ${trimTime(time)}.`,
      type: 'mission_created', missionId: missionId ?? null,
    })));
  } catch (e) { console.error('notifyPartnerCreatedMission:', e); }
}

// A ter. Décision de l'équipe sur une demande hôtel → l'hôtel est prévenu
// (acceptée ou refusée). Évite qu'il ait à vérifier son suivi manuellement.
export async function notifyHotelRequestDecision(hotelUserId: string, accepted: boolean, typePrestation: string, date: string) {
  if (!hotelUserId) return;
  try {
    const label = HOTEL_TYPE_LABEL[typePrestation] ?? 'Ménage';
    await dispatch([{
      userId: hotelUserId, role: 'hotel',
      title: accepted ? 'Demande acceptée' : 'Demande refusée',
      message: accepted
        ? `Votre demande « ${label} » du ${fmtDate(date)} a été acceptée. Un agent va intervenir.`
        : `Votre demande « ${label} » du ${fmtDate(date)} a été refusée. Contactez l'équipe si besoin.`,
      type: accepted ? 'request_accepted' : 'request_refused',
    }]);
  } catch (e) { console.error('notifyHotelRequestDecision:', e); }
}

// A bis. Des nuits vendues sur une plateforme que l'autre n'a pas fermées.
//
// C'est le risque qui coûte le plus cher à un hôte : deux voyageurs devant la
// même porte. L'iCal ne sait que LIRE les calendriers — nous ne pouvons pas
// fermer les dates à sa place, seulement le voir venir. La notification part
// donc DÈS l'arrivée de la réservation, pendant qu'il est encore temps
// d'aller fermer l'autre calendrier à la main.
//
// Formulée comme une alerte, jamais comme une garantie : promettre d'empêcher
// une double réservation serait promettre ce qu'on ne peut pas tenir.
export async function notifyPartnerDatesAFermer(
  partnerUserId: string,
  logement: string,
  plateformeAFermer: string,
  vendueSur: string,
  du: string,
  au: string,
) {
  if (!partnerUserId) return;
  try {
    const nom = (p: string) => p.charAt(0).toUpperCase() + p.slice(1);
    await dispatch([{
      userId: partnerUserId, role: 'airbnb',
      title: `À bloquer sur ${nom(plateformeAFermer)}`,
      message: `${logement} est réservé sur ${nom(vendueSur)} du ${fmtDate(du)} au ${fmtDate(au)}, `
        + `mais ${nom(plateformeAFermer)} ne bloque pas ces nuits et peut encore les vendre. `
        + `Bloquez-les pour éviter une double réservation.`,
      type: 'sync',
    }]);
  } catch (e) { console.error('notifyPartnerDatesAFermer:', e); }
}

// A bis. Alerte de SYNCHRONISATION → admins (changement de date sur mission assignée,
// flux en panne, réservation annulée alors que la mission est assignée).
export async function notifyAdminsSync(title: string, message: string, missionId?: string | null) {
  try {
    const admins = await adminUserIds();
    await dispatch(admins.map(id => ({
      userId: id, role: 'admin' as const, title, message, type: 'sync', missionId: missionId ?? null,
    })));
  } catch (e) { console.error('notifyAdminsSync:', e); }
}

// Un sous-traitant demande à devenir prestataire (inscription publique) → admins.
export async function notifyAdminsNouveauPrestataire(nom: string) {
  try {
    const admins = await adminUserIds();
    await dispatch(admins.map(id => ({
      userId: id, role: 'admin' as const,
      title: 'Demande prestataire',
      message: `${nom} demande à travailler avec nous comme prestataire. À valider dans Équipe › Prestataires.`,
      type: 'prestataire_request', missionId: null,
    })));
  } catch (e) { console.error('notifyAdminsNouveauPrestataire:', e); }
}

// A bis. Un cleaner DEMANDE une mission → admins. Il ne se l'assigne pas lui-même :
// tant que l'admin n'a pas validé, la mission reste à pourvoir.
export async function notifyAdminsMissionRequested(missionId: string, cleanerName: string) {
  try {
    const ctx = await loadMissionContext(missionId);
    const admins = await adminUserIds();
    const quand = ctx ? ` du ${fmtDate(ctx.date)} à ${ctx.time} (${ctx.place})` : '';
    await dispatch(admins.map(id => ({
      userId: id, role: 'admin' as const,
      title: 'Demande de mission',
      message: `${cleanerName} demande la mission${quand}. À valider ou refuser.`,
      type: 'mission_requested', missionId,
    })));
  } catch (e) { console.error('notifyAdminsMissionRequested:', e); }
}

// A ter. Décision de l'admin sur une demande → le cleaner concerné.
export async function notifyCleanerRequestDecision(missionId: string, cleanerId: string, approved: boolean) {
  try {
    const ctx = await loadMissionContext(missionId);
    const { data: c } = await db().from('cleaners').select('user_id').eq('id', cleanerId).single();
    if (!c?.user_id) return;
    const quand = ctx ? ` du ${fmtDate(ctx.date)} à ${ctx.time} (${ctx.place})` : '';
    await dispatch([{
      userId: c.user_id, role: 'cleaner',
      title: approved ? 'Mission validée' : 'Demande refusée',
      message: approved
        ? `Votre demande pour la mission${quand} est validée. Elle est dans votre planning.`
        : `Votre demande pour la mission${quand} n'a pas été retenue.`,
      type: approved ? 'mission_new' : 'mission_request_refused', missionId,
    }]);
  } catch (e) { console.error('notifyCleanerRequestDecision:', e); }
}

// A quater. L'admin retire une mission à un cleaner → ce cleaner. Il compte
// dessus et a peut-être organisé sa journée autour : il doit l'apprendre.
export async function notifyCleanerMissionUnassigned(missionId: string, cleanerId: string, reprisePar = "l'administrateur") {
  try {
    const ctx = await loadMissionContext(missionId);
    const { data: c } = await db().from('cleaners').select('user_id').eq('id', cleanerId).single();
    if (!c?.user_id) return;
    const quand = ctx ? ` du ${fmtDate(ctx.date)} à ${ctx.time} (${ctx.place})` : '';
    await dispatch([{
      userId: c.user_id, role: 'cleaner',
      title: 'Mission retirée',
      message: `La mission${quand} ne vous est plus attribuée. Elle a été reprise par ${reprisePar}.`,
      type: 'mission_unassigned', missionId,
    }]);
  } catch (e) { console.error('notifyCleanerMissionUnassigned:', e); }
}

// A sexies. Sous-traitance : l'admin confie une mission à un prestataire, ou la
// lui reprend. C'est lui qui choisira l'agent : il doit le savoir tout de suite.
export async function notifyPrestataireMissionConfiee(missionId: string) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx?.prestataireUserId) return;
    await dispatch([{
      userId: ctx.prestataireUserId, role: 'prestataire',
      title: 'Nouvelle mission à attribuer',
      message: `Mission le ${fmtDate(ctx.date)} à ${ctx.time} pour ${ctx.place}. Choisissez l'agent qui s'en charge.`,
      type: 'mission_new', missionId,
    }]);
  } catch (e) { console.error('notifyPrestataireMissionConfiee:', e); }
}

/**
 * Un lot de missions confiées d'un coup (prestataire attitré d'un logement,
 * ménages récurrents…) : UNE notification, pas une par mission.
 */
export async function notifyPrestataireMissionsConfiees(prestataireUserId: string, missionIds: string[]) {
  if (missionIds.length === 0) return;
  if (missionIds.length === 1) return notifyPrestataireMissionConfiee(missionIds[0]);
  try {
    await dispatch([{
      userId: prestataireUserId, role: 'prestataire',
      title: `${missionIds.length} nouvelles missions à attribuer`,
      message: `${missionIds.length} missions vous ont été confiées. Choisissez l'agent qui s'en charge pour chacune.`,
      type: 'mission_new', missionId: missionIds[0],
    }]);
  } catch (e) { console.error('notifyPrestataireMissionsConfiees:', e); }
}

export async function notifyPrestataireMissionReprise(missionId: string, prestataireUserId: string) {
  try {
    const ctx = await loadMissionContext(missionId);
    const quand = ctx ? ` du ${fmtDate(ctx.date)} à ${ctx.time} (${ctx.place})` : '';
    await dispatch([{
      userId: prestataireUserId, role: 'prestataire',
      title: 'Mission retirée',
      message: `La mission${quand} ne vous est plus confiée.`,
      type: 'mission_unassigned', missionId,
    }]);
  } catch (e) { console.error('notifyPrestataireMissionReprise:', e); }
}

export async function notifyPrestataireAgentDesiste(missionId: string, agentName: string | null) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx?.prestataireUserId) return;
    await dispatch([{
      userId: ctx.prestataireUserId, role: 'prestataire',
      title: 'Mission à réattribuer',
      message: `${agentName ?? 'Votre agent'} s'est désisté de la mission du ${fmtDate(ctx.date)} à ${ctx.time} (${ctx.place}). Choisissez un autre agent.`,
      type: 'mission_withdrawn', missionId,
    }]);
  } catch (e) { console.error('notifyPrestataireAgentDesiste:', e); }
}

/** Message libre au prestataire d'une mission (synchro des réservations). */
export async function notifyPrestataireSync(missionId: string, title: string, message: string) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx?.prestataireUserId) return;
    await dispatch([{ userId: ctx.prestataireUserId, role: 'prestataire', title, message, type: 'mission_modified', missionId }]);
  } catch (e) { console.error('notifyPrestataireSync:', e); }
}

/** La synchro des réservations a changé la mission d'un cleaner (date…) → ce cleaner. */
export async function notifyCleanerSync(missionId: string, title: string, message: string) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx?.cleanerUserId) return;
    await dispatch([{ userId: ctx.cleanerUserId, role: 'cleaner', title, message, type: 'mission_modified', missionId }]);
  } catch (e) { console.error('notifyCleanerSync:', e); }
}

/** Le relevé d'un mois est marqué payé → le prestataire. */
export async function notifyPrestatairePaiement(userId: string, periode: string, montant: number) {
  try {
    const [a, m] = periode.split('-').map(Number);
    const mois = new Date(a, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const euros = (Math.round(montant * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    await dispatch([{
      userId, role: 'prestataire', title: 'Paiement effectué',
      message: `Votre relevé de ${mois} est réglé : ${euros} €.`, type: 'prestataire_paiement', missionId: null,
    }]);
  } catch (e) { console.error('notifyPrestatairePaiement:', e); }
}

// A quinquies. L'admin transfère en bloc les missions d'un intervenant à un
// autre (arrêt, congés, départ). LES DEUX doivent l'apprendre de nous : celui
// qui perd sa semaine de travail comme celui qui hérite de vingt interventions.
// Une seule notification chacun, jamais vingt.
export async function notifyMissionsTransferees(
  fromCleanerId: string, toCleanerId: string, nombre: number,
  premiere?: string, derniere?: string,
) {
  try {
    if (nombre <= 0) return;
    const { data: cs } = await db().from('cleaners')
      .select('id, name, user_id').in('id', [fromCleanerId, toCleanerId]);
    const source = (cs ?? []).find(c => c.id === fromCleanerId);
    const cible = (cs ?? []).find(c => c.id === toCleanerId);

    const periode = premiere
      ? (derniere && derniere !== premiere
          ? ` du ${fmtDate(premiere)} au ${fmtDate(derniere)}`
          : ` du ${fmtDate(premiere)}`)
      : '';
    const combien = `${nombre} mission${nombre > 1 ? 's' : ''}`;

    const rows: NotifInput[] = [];
    if (cible?.user_id) {
      rows.push({
        userId: cible.user_id, role: 'cleaner', title: 'Missions transférées',
        message: `${combien}${periode} vous ${nombre > 1 ? 'ont' : 'a'} été transférée${nombre > 1 ? 's' : ''}`
          + `${source?.name ? ` (auparavant ${source.name})` : ''}. Vérifiez votre planning.`,
        type: 'mission_assigned',
      });
    }
    if (source?.user_id) {
      rows.push({
        userId: source.user_id, role: 'cleaner', title: 'Missions retirées',
        message: `${combien}${periode} ${nombre > 1 ? 'ne vous sont plus attribuées' : 'ne vous est plus attribuée'}`
          + `${cible?.name ? ` : ${cible.name} les reprend` : ''}.`,
        type: 'mission_unassigned',
      });
    }
    await dispatch(rows);
  } catch (e) { console.error('notifyMissionsTransferees:', e); }
}

// B. Nouvelle mission pour un cleaner (assignation) → cleaner
export async function notifyCleanerNewMission(missionId: string) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx || !ctx.cleanerUserId) return;
    await dispatch([{
      userId: ctx.cleanerUserId, role: 'cleaner',
      title: 'Nouvelle mission',
      message: `Vous avez une mission le ${fmtDate(ctx.date)} à ${ctx.time} pour ${ctx.place}.`,
      type: 'mission_new', missionId,
    }]);
  } catch (e) { console.error('notifyCleanerNewMission:', e); }
}

// C. Mission modifiée → admin + cleaner (si assignée)
export async function notifyMissionModified(missionId: string, actorRole: string, actorId: string) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx) return;
    const admins = await adminUserIds();
    const message = `La mission ${ctx.place} du ${fmtDate(ctx.date)} a été modifiée.`;
    const rows: NotifInput[] = [];
    admins.forEach(id => {
      if (actorRole === 'admin' && id === actorId) return; // pas d'auto-notif
      rows.push({ userId: id, role: 'admin', title: 'Mission modifiée', message, type: 'mission_modified', missionId });
    });
    if (ctx.cleanerUserId && ctx.cleanerUserId !== actorId) {
      rows.push({ userId: ctx.cleanerUserId, role: 'cleaner', title: 'Mission modifiée', message, type: 'mission_modified', missionId });
    }
    if (ctx.prestataireUserId && ctx.prestataireUserId !== actorId) {
      rows.push({ userId: ctx.prestataireUserId, role: 'prestataire', title: 'Mission modifiée', message, type: 'mission_modified', missionId });
    }
    await dispatch(rows);
  } catch (e) { console.error('notifyMissionModified:', e); }
}

// D. Mission annulée → admin + cleaner (si assignée). À appeler AVANT suppression.
export async function notifyMissionCancelled(missionId: string, actorRole: string, actorId: string) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx) return;
    const admins = await adminUserIds();
    const message = `La mission ${ctx.place} du ${fmtDate(ctx.date)} a été annulée.`;
    const rows: NotifInput[] = [];
    admins.forEach(id => {
      if (actorRole === 'admin' && id === actorId) return;
      rows.push({ userId: id, role: 'admin', title: 'Mission annulée', message, type: 'mission_cancelled', missionId });
    });
    if (ctx.cleanerUserId && ctx.cleanerUserId !== actorId) {
      rows.push({ userId: ctx.cleanerUserId, role: 'cleaner', title: 'Mission annulée', message, type: 'mission_cancelled', missionId });
    }
    if (ctx.prestataireUserId && ctx.prestataireUserId !== actorId) {
      rows.push({ userId: ctx.prestataireUserId, role: 'prestataire', title: 'Mission annulée', message, type: 'mission_cancelled', missionId });
    }
    await dispatch(rows);
  } catch (e) { console.error('notifyMissionCancelled:', e); }
}

// D bis. Désistement d'un cleaner → admin uniquement.
// La mission n'est pas annulée : elle est retombée dans le pool non assigné et
// attend une réattribution. Le message doit donc appeler à l'action, pas annoncer
// une annulation. `cleanerName` est passé par l'appelant car la mission vient
// justement d'être détachée du cleaner.
export async function notifyMissionWithdrawn(missionId: string, cleanerName: string | null) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx) return;
    const admins = await adminUserIds();
    const who = cleanerName ?? 'Un cleaner';
    const message = `${who} s'est désisté de la mission ${ctx.place} du ${fmtDate(ctx.date)}. Elle est à réattribuer.`;
    await dispatch(admins.map(id => ({
      userId: id, role: 'admin' as const, title: 'Désistement cleaner',
      message, type: 'mission_withdrawn', missionId,
    })));
  } catch (e) { console.error('notifyMissionWithdrawn:', e); }
}

// E. Mission terminée → admin + partenaire/client créateur
export async function notifyMissionCompleted(missionId: string) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx) return;
    const admins = await adminUserIds();
    const message = `La mission ${ctx.place} a été terminée par ${ctx.cleanerName ?? 'le cleaner'}.`;
    const rows: NotifInput[] = admins.map(id => ({
      userId: id, role: 'admin' as const, title: 'Mission terminée', message, type: 'mission_completed', missionId,
    }));
    // Le partenaire est identifié par partner_id (autoritaire, y compris pour les
    // ménages AUTO-synchronisés dont created_by est null), sinon par le créateur.
    // Message orienté « compte-rendu » : on l'invite à consulter photos + rapport.
    const partnerRecipient = ctx.partnerId ?? ctx.createdBy;
    if (partnerRecipient) {
      // Une livraison n'est pas un ménage : l'annoncer comme tel faisait croire
      // au partenaire que son logement avait été nettoyé.
      const livraison = ctx.service === 'delivery';
      const partnerMsg = livraison
        ? `Livraison effectuée à ${ctx.place}.`
        : `Ménage terminé à ${ctx.place}. Touchez pour voir les photos et le compte-rendu.`;
      rows.push({
        userId: partnerRecipient, role: 'partner',
        title: livraison ? 'Livraison effectuée' : 'Ménage terminé',
        message: partnerMsg, type: 'mission_completed', missionId,
        // Le push ouvre le ménage lui-même, pas la liste.
        url: livraison || ctx.createdByRole === 'hotel' ? undefined : `/airbnb/mission/${missionId}`,
      });
    }
    await dispatch(rows);
  } catch (e) { console.error('notifyMissionCompleted:', e); }
}

// E bis. No show (logement non utilisé) → admins + partenaire. Le partenaire
// doit comprendre qu'aucun ménage n'a été fait, et pourquoi il est facturé.
export async function notifyMissionNoShow(missionId: string, by: 'cleaner' | 'admin', motif: 'no_show' | 'prolongation' = 'no_show') {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx) return;
    const prolongation = motif === 'prolongation';
    const rows: NotifInput[] = [];
    if (by === 'cleaner') {
      const admins = await adminUserIds();
      const message = prolongation
        ? `${ctx.cleanerName ?? 'Le cleaner'} signale que le voyageur est encore dans le logement ${ctx.place} : ménage impossible.`
        : `${ctx.cleanerName ?? 'Le cleaner'} signale que le logement ${ctx.place} n'a pas été utilisé : aucun ménage nécessaire.`;
      rows.push(...admins.map(id => ({
        userId: id, role: 'admin' as const,
        title: prolongation ? 'Prolongation — voyageur encore présent' : 'No show — logement non utilisé',
        message, type: 'mission_no_show', missionId,
      })));
    }
    const partnerRecipient = ctx.partnerId ?? ctx.createdBy;
    if (partnerRecipient) {
      rows.push({
        userId: partnerRecipient, role: 'partner',
        title: prolongation ? 'Voyageur encore présent' : 'Logement non utilisé',
        message: prolongation
          ? `Nous sommes passés à ${ctx.place} : le voyageur était encore dans le logement, le ménage n'a pas pu être fait. Le déplacement est facturé au forfait.`
          : `Nous sommes passés à ${ctx.place} : le logement n'a pas été utilisé, aucun ménage n'était nécessaire. Le déplacement est facturé au forfait.`,
        type: 'mission_no_show', missionId,
      });
    }
    await dispatch(rows);
  } catch (e) { console.error('notifyMissionNoShow:', e); }
}

// F. Le cleaner demande du temps supplémentaire → admin
export async function notifyExtraTimeRequested(missionId: string, minutes: number) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx) return;
    const admins = await adminUserIds();
    const message = `${ctx.cleanerName ?? 'Un cleaner'} demande +${minutes} min pour ${ctx.place} (${fmtDate(ctx.date)}).`;
    await dispatch(admins.map(id => ({
      userId: id, role: 'admin' as const,
      title: 'Demande de temps', message, type: 'extra_time_requested', missionId,
    })));
  } catch (e) { console.error('notifyExtraTimeRequested:', e); }
}

// G. L'admin approuve / refuse la demande → cleaner
export async function notifyExtraTimeResolved(missionId: string, approved: boolean) {
  try {
    const ctx = await loadMissionContext(missionId);
    if (!ctx || !ctx.cleanerUserId) return;
    const message = approved
      ? `Votre demande de temps supplémentaire pour ${ctx.place} a été acceptée.`
      : `Votre demande de temps supplémentaire pour ${ctx.place} a été refusée.`;
    await dispatch([{
      userId: ctx.cleanerUserId, role: 'cleaner',
      title: approved ? 'Temps accordé' : 'Temps refusé',
      message, type: 'extra_time_resolved', missionId,
    }]);
  } catch (e) { console.error('notifyExtraTimeResolved:', e); }
}
