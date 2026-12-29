import 'server-only';
import nodemailer from 'nodemailer';
import type { SupabaseClient } from '@supabase/supabase-js';
import { senderFor } from './mailFrom';
import { notifyAdminsSync } from './notificationEvents';
import { aujourdhuiParis } from './dateParis';
import { relanceDue } from './relancesFacturesRegle';

// Relances automatiques des factures impayées, lancées chaque matin par le cron.
// Emails signés « L'équipe MonCleanerPro », rédigés en « nous ». L'admin est
// prévenu de chaque relance envoyée.

const eur = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const dateFr = (iso: string) => new Date(iso.slice(0, 10) + 'T12:00:00Z')
  .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });

function message(n: 1 | 2, f: { number: string; total: number; dueDate: string }, iban: string | null) {
  const virement = iban
    ? `par virement sur notre compte (IBAN ${iban})`
    : 'par virement, aux coordonnées bancaires indiquées sur la facture';
  const intro = n === 1
    ? `Sauf erreur de notre part, la facture ${f.number} d'un montant de ${eur(f.total)}, arrivée à échéance le ${dateFr(f.dueDate)}, n'a pas encore été réglée.`
    : `Nous revenons vers vous au sujet de la facture ${f.number} d'un montant de ${eur(f.total)}, échue depuis le ${dateFr(f.dueDate)}, qui reste à ce jour impayée.`;
  return [
    'Bonjour,', '',
    intro, '',
    `Pourriez-vous procéder au règlement ${virement} ? Si le paiement est déjà parti, merci de ne pas tenir compte de ce message. Et si vous avez besoin d'un nouvel exemplaire de la facture, répondez simplement à cet email.`,
    ...(n === 2 ? ['', 'En cas de difficulté, n\'hésitez pas à nous appeler : nous trouverons une solution ensemble.'] : []),
    '', 'Merci pour votre confiance.', '',
    'Bien cordialement,', "L'équipe MonCleanerPro", '07 83 43 17 00 — moncleanerpro.fr',
  ].join('\n');
}

export async function envoyerRelancesFactures(db: SupabaseClient): Promise<{ envoyees: number; erreurs: number }> {
  const user = process.env.SMTP_USER; const pass = process.env.SMTP_PASS;
  if (!user || !pass) return { envoyees: 0, erreurs: 0 };
  const today = aujourdhuiParis();

  const { data } = await db.from('invoices')
    .select('id, number, partner_label, total, status, paid_at, due_date, recipient_email, relances_auto, relance1_at, relance2_at')
    .eq('relances_auto', true).neq('status', 'paid').not('due_date', 'is', null).not('recipient_email', 'is', null)
    .lt('due_date', today);
  const aTraiter = (data ?? []).map(f => ({ f, n: relanceDue({
    status: f.status, paidAt: f.paid_at, dueDate: f.due_date, recipientEmail: f.recipient_email,
    relancesAuto: f.relances_auto, relance1At: f.relance1_at, relance2At: f.relance2_at,
  }, today) })).filter(x => x.n !== null);
  if (!aTraiter.length) return { envoyees: 0, erreurs: 0 };

  const { data: company } = await db.from('company_info').select('iban').eq('id', 1).maybeSingle();
  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.hostinger.com', port, secure: port === 465, auth: { user, pass },
  });
  const from = senderFor('devis');

  let envoyees = 0, erreurs = 0;
  for (const { f, n } of aTraiter) {
    const numero = f.number ?? 'sans numéro';
    try {
      await transporter.sendMail({
        from, replyTo: from, to: f.recipient_email,
        subject: `Facture ${numero} — ${n === 1 ? 'rappel de paiement' : 'second rappel'}`,
        text: message(n!, { number: numero, total: Number(f.total), dueDate: f.due_date }, company?.iban ?? null),
      });
      // Marqué APRÈS l'envoi : un échec sera retenté demain, jamais un doublon.
      await db.from('invoices').update(n === 1 ? { relance1_at: new Date().toISOString() } : { relance2_at: new Date().toISOString() }).eq('id', f.id);
      envoyees++;
      await notifyAdminsSync(`Relance ${n === 1 ? '1' : '2'} envoyée — facture ${numero}`,
        `${f.partner_label ?? 'Le client'} (${f.recipient_email}) a reçu un rappel pour ${eur(Number(f.total))}. Marquez la facture « payée » dès réception du virement.`
        + (n === 2 ? ' C\'était le dernier rappel automatique : un appel s\'impose si rien n\'arrive.' : ''));
    } catch (e) {
      erreurs++;
      console.error('relance facture', f.id, (e as Error).message);
    }
  }
  return { envoyees, erreurs };
}
