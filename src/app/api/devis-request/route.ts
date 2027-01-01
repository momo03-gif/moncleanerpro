import { SEO_SLUGS } from '@/lib/seoPages';
import { quoteOrigin } from '@/lib/origin';
import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';
import { evaluerSpam } from '@/lib/spamScore';
import { grilleTarifs, configSimulateur } from '@/lib/devisServeur';
import { lignesSelection, lignesSimulation, etatSimulationValide, type Selection } from '@/lib/devisEstimation';
import { computeQuote, type SimulatorState } from '@/lib/devisSimulator';

// ══════════════════════════════════════════════════════════════════════════════
//  Demande de devis — route SERVEUR (service_role). Sert DEUX entrées :
//   • la page publique /devis-en-ligne (visiteur anonyme) ;
//   • l'espace partenaire /airbnb/devis (conciergerie connectée) qui passe en plus
//     `partnerType` / `partnerLabel` pour que l'admin voie d'où vient la demande.
//  Enregistre le devis en BROUILLON (source 'public' → « à traiter » côté admin)
//  ET notifie tous les admins. Passe par le serveur pour ne PAS dépendre des droits
//  anonymes (lecture de `users`, écriture `notifications`) et bypasser la RLS.
//  Les notifications sont best-effort : elles ne doivent jamais faire échouer la
//  demande du client.
// ══════════════════════════════════════════════════════════════════════════════

export const runtime = 'nodejs';

interface Line { nom: string; quantite: number; prix_unitaire: number; total: number; }

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 }); }

  const clientName = String(body?.clientName ?? '').trim();
  const clientEmail = String(body?.clientEmail ?? '').trim();
  // Le téléphone a sa propre colonne : c'est le moyen le plus rapide de rappeler
  // un client, il ne doit pas rester noyé dans le texte de l'adresse.
  const clientPhone = String(body?.clientPhone ?? '').trim();
  const clientAddress = String(body?.clientAddress ?? '').trim();
  const description = String(body?.description ?? '').trim();
  // Les LIGNES et le TOTAL se recalculent ici depuis la grille : le navigateur
  // n'envoie que ce qui a été choisi (cases cochées, ou réglages du simulateur),
  // il n'a plus les prix. `lines`/`total` bruts ne restent acceptés que pour une
  // page encore ouverte sur l'ancienne version (brouillon revu par l'admin).
  let lines: Line[] = Array.isArray(body?.lines) ? (body.lines as Line[]) : [];
  let total = Number(body?.total) || 0;
  if (body?.selection && typeof body.selection === 'object') {
    lines = lignesSelection(await grilleTarifs(), body.selection as Selection);
    total = Math.round(lines.reduce((t, l) => t + l.total, 0) * 100) / 100;
  } else if (body?.simulation && typeof body.simulation === 'object') {
    const cfg = await configSimulateur();
    if (cfg) {
      const q = computeQuote(cfg, etatSimulationValide(cfg, body.simulation as Partial<SimulatorState>));
      lines = lignesSimulation(q);
      total = q.total;
    }
  }
  // Origine de la demande. 'devis' = visiteur du site ; 'airbnb' = partenaire
  // connecté. `source` reste 'public' : la colonne n'accepte que admin|public
  // (contrainte CHECK) et le sens attendu côté admin est bien « à traiter ».
  const partnerType = String(body?.partnerType ?? '').trim() || 'devis';
  const partnerLabel = String(body?.partnerLabel ?? '').trim();
  // D'où vient la demande (page SEO, domaine externe, campagne). Calculée côté
  // client, où seul le référent est connu. Voir src/lib/origin.ts.
  const origine = quoteOrigin(String(body?.origin ?? ''), body?.quotePage, SEO_SLUGS);
  if (!clientName || !clientEmail) return NextResponse.json({ error: 'Nom et email requis.' }, { status: 200 });

  // ── Filtre anti-robot ──────────────────────────────────────────────────────
  // Des robots ont trouvé le formulaire : démarchage en anglais, numéro à
  // l'étranger, aucune prestation cochée. Cf. spamScore.ts pour les règles, et
  // surtout pour le principe : plusieurs indices sont nécessaires, un client
  // maladroit passe toujours.
  const verdict = evaluerSpam({
    clientName, clientEmail, clientPhone, clientAddress, description, total,
    lignes: lines.length,
    honeypot: String(body?.website ?? ''),          // champ piège, invisible à l'écran
    dureeSaisieMs: Number(body?.elapsedMs) || undefined,
  });
  if (verdict.issue === 'spam') {
    // On répond « c'est envoyé » : dire à un robot qu'il est repéré l'aide à
    // s'adapter. Rien n'est enregistré, rien ne sonne.
    console.warn('devis-request spam écarté:', verdict.score, verdict.motifs.join(' · '));
    return NextResponse.json({ ok: true, number: null }, { status: 200 });
  }

  let admin;
  try { admin = getSupabaseAdmin(); }
  catch (e) { console.error('devis-request admin client:', e); return NextResponse.json({ error: 'Service indisponible.' }, { status: 200 }); }

  // Numéro DEV-AAAA-0001 (incrément annuel).
  const year = new Date().getFullYear();
  const { data: existing } = await admin.from('devis').select('number').like('number', `DEV-${year}-%`);
  const max = (existing ?? []).reduce((m: number, r: { number: string }) => {
    const n = parseInt(String(r.number).split('-')[2] ?? '0', 10);
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  const number = `DEV-${year}-${String(max + 1).padStart(4, '0')}`;

  const row = {
    number, partner_label: partnerLabel || clientName || 'Demande en ligne', partner_type: partnerType,
    client_name: clientName, client_email: clientEmail,
    client_phone: clientPhone || null, client_address: clientAddress || null,
    description: description || null, lines, total, status: 'brouillon', source: 'public',
    origine: origine || null,
  };
  let { error } = await admin.from('devis').insert(row);
  // Tant que migration_devis_origine.sql n'est pas passée, la colonne n'existe
  // pas : on réessaie sans elle. Perdre l'origine est regrettable ; perdre la
  // demande du client ne l'est pas — c'est exactement le bug du 28 août.
  if (error && /origine/.test(error.message)) {
    const withoutOrigine: Partial<typeof row> = { ...row };
    delete withoutOrigine.origine;
    ({ error } = await admin.from('devis').insert(withoutOrigine));
  }
  if (error) { console.error('devis-request insert:', error.message); return NextResponse.json({ error: "Enregistrement impossible, réessayez." }, { status: 200 }); }

  // Notifier les admins (best-effort).
  // Sauf en cas de doute : la demande est en base, l'admin la verra dans sa
  // liste « à traiter », mais elle ne fait pas sonner son téléphone.
  if (verdict.issue === 'doute') {
    console.warn('devis-request douteux (enregistré, non notifié):', verdict.score, verdict.motifs.join(' · '));
    return NextResponse.json({ ok: true, number }, { status: 200 });
  }

  try {
    const { data: admins } = await admin.from('users').select('id').eq('role', 'admin');
    const canal = partnerType === 'airbnb' ? 'depuis son espace partenaire' : 'en ligne';
    const message = `${clientName} a demandé un devis ${canal}${total ? ` (~${Math.round(total)} €)` : ''}. À traiter.`;
    const rows = (admins ?? []).map((u: { id: string }) => ({
      user_id: u.id, role: 'admin', title: 'Nouvelle demande de devis',
      message, type: 'devis_request', mission_id: null,
    }));
    if (rows.length) {
      await admin.from('notifications').insert(rows);
      // Push best-effort (ne bloque pas la réponse).
      try {
        const origin = new URL(req.url).origin;
        fetch(`${origin}/api/push`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            // Appel de serveur à serveur : la route /api/push exige désormais
            // un appelant identifié, et il n'y a pas de session ici.
            ...(process.env.CRON_SECRET ? { Authorization: `Bearer ${process.env.CRON_SECRET}` } : {}),
          },
          body: JSON.stringify({
            items: (admins ?? []).map((u: { id: string }) => ({
              userId: u.id, title: 'Nouvelle demande de devis', body: message,
              url: '/admin/devis', tag: 'devis_request',
            })),
          }),
        }).catch(() => {});
      } catch { /* ignore */ }
    }
  } catch (e) { console.error('devis-request notify:', e); }

  return NextResponse.json({ ok: true, number }, { status: 200 });
}
