import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { sendPushToUser } from '@/lib/webpush';
import { deleteExpiredMissionPhotosDB } from '@/lib/missionPhotos';
import { runReservationSync } from '@/lib/reservationSync';
import { genererRecurrents } from '@/lib/recurringServer';
import { runFunnelHealthCheck } from '@/lib/funnelHealth';
import { aujourdhuiParis, dansJoursParis } from '@/lib/dateParis';
import { purgerVieillesNotifications } from '@/lib/purgeNotifications';
import { envoyerPointAdmin } from '@/lib/pointAdmin';
import { envoyerRelancesFactures } from '@/lib/relancesFactures';

export const runtime = 'nodejs';

// Rappels automatiques (Vercel Cron) :
//   /api/cron/reminders?when=today    → missions du jour
//   /api/cron/reminders?when=tomorrow → missions de demain
// Protégé par CRON_SECRET (Vercel envoie « Authorization: Bearer <CRON_SECRET> »).
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get('authorization');
    const key = new URL(req.url).searchParams.get('key');
    if (auth !== `Bearer ${secret}` && key !== secret) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
  }

  // service_role : le cron doit lire missions/cleaners et écrire notifications même
  // une fois ces tables verrouillées RLS (la clé anon renverrait 0 ligne).
  const supabase = getSupabaseAdmin();

  const when = new URL(req.url).searchParams.get('when') === 'tomorrow' ? 'tomorrow' : 'today';

  // Date cible à Paris (AAAA-MM-JJ) — demain = le lendemain au CALENDRIER,
  // pas « maintenant + 24 h » (faux le jour d'un changement d'heure).
  const date = when === 'tomorrow' ? dansJoursParis(1) : aujourdhuiParis();

  // Missions de ce jour, assignées à un cleaner, ni annulées ni terminées
  const { data: missions } = await supabase
    .from('missions')
    .select('cleaner_id, status')
    .eq('date_from', date)
    .not('cleaner_id', 'is', null)
    .not('status', 'in', '(cancelled,done)');

  const counts: Record<string, number> = {};
  (missions ?? []).forEach((m: { cleaner_id: string }) => {
    counts[m.cleaner_id] = (counts[m.cleaner_id] ?? 0) + 1;
  });

  const title = when === 'tomorrow' ? 'Missions de demain' : 'Missions du jour';
  const results: { cleaner: string | null; count: number }[] = [];

  for (const cleanerId of Object.keys(counts)) {
    const n = counts[cleanerId];
    const { data: c } = await supabase.from('cleaners').select('user_id, name').eq('id', cleanerId).single();
    if (!c?.user_id) continue;

    const message = when === 'tomorrow'
      ? `Vous avez ${n} mission${n > 1 ? 's' : ''} prévue${n > 1 ? 's' : ''} demain.`
      : `Vous avez ${n} mission${n > 1 ? 's' : ''} aujourd'hui.`;

    await supabase.from('notifications').insert({
      user_id: c.user_id, role: 'cleaner', title, message,
      type: when === 'tomorrow' ? 'reminder_tomorrow' : 'reminder_today',
    });
    await sendPushToUser(c.user_id, { title, body: message, url: '/cleaner' });
    results.push({ cleaner: c.name, count: n });
  }

  // Purge quotidienne des photos expirées, branchée sur le run « today » pour
  // rester dans la limite de 2 crons de l'offre gratuite Vercel. Best-effort :
  // un échec de purge ne doit pas casser l'envoi des rappels.
  let photosDeleted = 0;
  if (when === 'today') {
    try { photosDeleted = (await deleteExpiredMissionPhotosDB()).deleted; }
    catch (e) { console.error('cleanup photos (piggyback):', e); }
  }

  // Synchronisation des réservations (piggyback : 2 crons gratuits déjà utilisés).
  // Importe les iCal des conciergeries/partenaires Airbnb et crée les missions de
  // ménage des départs. Best-effort : un échec ne casse pas l'envoi des rappels.
  let reservationsSync: { imported: number; missionsCreated: number; turnoversRefreshed: number; realigned: number } | null = null;
  try {
    const r = await runReservationSync();
    reservationsSync = {
      imported: r.feeds.reduce((s, f) => s + f.imported, 0),
      missionsCreated: r.materialized.created,
      turnoversRefreshed: r.materialized.refreshed,
      realigned: r.materialized.realigned,
    };
  } catch (e) { console.error('reservation sync (piggyback):', e); }

  // Génération des missions récurrentes (ménages programmés à jours fixes), sur un
  // horizon glissant. Piggyback best-effort : un échec ne casse pas les rappels.
  let recurringGenerated = 0;
  try { recurringGenerated = (await genererRecurrents()).created; }
  catch (e) { console.error('recurring generation (piggyback):', e); }

  // Surveillance de l’entonnoir de devis (piggyback : les 2 crons de l’offre
  // gratuite Vercel sont déjà pris). Écrit puis supprime une ligne de test dans
  // la table `devis` : si cette écriture échoue, celle des visiteurs échoue aussi
  // et l’admin est prévenu le jour même. Le 28 août 2026, faute de ce contrôle,
  // la panne a duré dix jours sans que personne ne s’en aperçoive.
  // Best-effort : un échec ici ne doit pas casser l’envoi des rappels.
  let funnelHealth: Awaited<ReturnType<typeof runFunnelHealthCheck>> | null = null;
  if (when === 'today') {
    try { funnelHealth = await runFunnelHealthCheck(supabase); }
    catch (e) { console.error('funnel health (piggyback):', e); }
  }

  // Purge quotidienne des notifications de plus de 40 jours (même run « today »,
  // même principe que les photos). Best-effort.
  let notificationsPurgees = 0;
  if (when === 'today') {
    try { notificationsPurgees = await purgerVieillesNotifications(supabase); }
    catch (e) { console.error('purge notifications (piggyback):', e); }
  }

  // Relances des factures impayées (run « today », le matin). Best-effort.
  let relancesFactures: Awaited<ReturnType<typeof envoyerRelancesFactures>> | null = null;
  if (when === 'today') {
    try { relancesFactures = await envoyerRelancesFactures(supabase); }
    catch (e) { console.error('relances factures (piggyback):', e); }
  }

  // Point du soir pour l'admin (run « tomorrow », 18 h), APRÈS la synchro :
  // ménages de demain sans intervenant, missions passées jamais clôturées.
  let pointAdmin: Awaited<ReturnType<typeof envoyerPointAdmin>> | null = null;
  if (when === 'tomorrow') {
    try { pointAdmin = await envoyerPointAdmin(supabase); }
    catch (e) { console.error('point admin (piggyback):', e); }
  }

  return NextResponse.json({ ok: true, when, date, notified: results.length, results, photosDeleted, reservationsSync, recurringGenerated, funnelHealth, notificationsPurgees, pointAdmin, relancesFactures });
}
