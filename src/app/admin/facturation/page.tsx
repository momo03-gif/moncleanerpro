'use client';

import type React from 'react';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import type { Mission, CompanyInfo, InvoiceLine, InvoiceRecord } from '@/lib/types';
import { lignesFacture, totauxFacture, appliquerCorrections, type MenageAFacturer } from '@/lib/factureLignes';
import { montantsDepuisLignesHT, montantsFactureEnregistree } from '@/lib/factureTva';
import { vueFacture } from '@/lib/factureStatut';
import { inputStyle } from '@/lib/ui';
import { MISSION_TYPE_LABEL } from '@/lib/labels';
import { estFacturable } from '@/lib/service';
import { LIBELLE_ACHATS } from '@/lib/course';
import Icon from '@/components/Icon';
import Loading from "@/components/Loading";
import { InvoiceDoc } from '@/components/InvoiceDoc';
import { moneyCentimes as money } from '@/lib/format';

// Perf : couche données importée en différé → supabase hors du chemin critique.
const loadDb = () => import('@/lib/db');

function partnerLabel(m: Mission): string {
  if (m.source === 'airbnb') return m.partnerName || 'Airbnb (sans partenaire)';
  return m.requestedBy || m.property || 'Hôtel';
}

function monthBounds(d = new Date()) {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const fmt = (x: Date) => x.toISOString().split('T')[0];
  return { from: fmt(first), to: fmt(last) };
}

function fmtDateFR(d: string) {
  if (!d) return '—';
  return new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

const TYPE_LABEL = MISSION_TYPE_LABEL;


// Demande au serveur la fourniture de chaque ménage. `figer` n'est vrai qu'au
// moment où la facture part : le montant est alors écrit sur la mission et ne
// suivra plus une renégociation ultérieure de la fiche du logement.
async function chargerFournitures(
  missionIds: string[], figer = false,
): Promise<Record<string, { montant: number; libelle: string; kits: number }>> {
  if (missionIds.length === 0) return {};
  try {
    const res = await fetch('/api/factures', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'fournitures', missionIds, figer }),
    });
    if (!res.ok) return {};
    return (await res.json()).fournitures ?? {};
  } catch { return {}; }
}

export default function FacturationPage() {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [company, setCompany] = useState<CompanyInfo>({});
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  // Fiches partenaires : elles portent l’adresse et l’e-mail de facturation du
  // client, mentions attendues sur une facture. La facture ne connaissait
  // jusqu’ici que le LIBELLÉ du partenaire, déduit des missions.
  const [accounts, setAccounts] = useState<{ name: string; email: string; phone: string; address: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<'new' | 'history'>('new');
  // ?tab=history (bloc « À faire » du tableau de bord) ouvre l'historique, là où
  // se suivent les paiements. Lu après le montage : la page est rendue côté serveur.
  useEffect(() => {
    // Une seule fois, au montage : l'URL n'est pas lisible pendant le rendu serveur.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (new URLSearchParams(window.location.search).get('tab') === 'history') setTab('history');
  }, []);
  const [viewing, setViewing] = useState<InvoiceRecord | null>(null);
  // Dépôt du PDF et règlement : une facture à la fois, avec son message d'erreur.
  const [invoiceBusy, setInvoiceBusy] = useState<string | null>(null);
  const [invoiceErr, setInvoiceErr] = useState('');

  const init = monthBounds();
  const [from, setFrom] = useState(init.from);
  const [to, setTo] = useState(init.to);
  const [partner, setPartner] = useState('');
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [savedMsg, setSavedMsg] = useState('');
  const [recipient, setRecipient] = useState('');
  const [sending, setSending] = useState(false);
  const [sendMsg, setSendMsg] = useState('');

  const [showSettings, setShowSettings] = useState(false);
  const [companyForm, setCompanyForm] = useState<CompanyInfo>({});
  const [savingCompany, setSavingCompany] = useState(false);

  async function loadAll() {
    const { getCompanyInfoDB, getInvoicesDB, getPartnerAccountsDB } = await loadDb();
    const [c, inv, acc] = await Promise.all([getCompanyInfoDB(), getInvoicesDB(), getPartnerAccountsDB()]);
    setCompany(c); setCompanyForm(c); setInvoices(inv); setAccounts(acc);
    setLoading(false);
  }
  useEffect(() => { loadAll(); }, []);

  // Les missions : seulement depuis le début de la période, pas tout l'historique.
  // On ne recharge que si la période recule avant ce qui est déjà en mémoire.
  const [missionsDepuis, setMissionsDepuis] = useState<string | null>(null);
  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || (missionsDepuis && from >= missionsDepuis)) return;
    let annule = false;
    (async () => {
      const { getMissionsDB } = await loadDb();
      const m = await getMissionsDB(from);
      if (!annule) { setMissions(m); setMissionsDepuis(from); }
    })();
    return () => { annule = true; };
  }, [from, missionsDepuis]);

  // Les livraisons ne sont JAMAIS facturées au client : elles sont à la charge de
  // l'entreprise. On facture les ménages (y compris un éventuel legacy « ménage +
  // livraison ») et les interventions (petits travaux).
  const done = useMemo(
    () => missions.filter(m => {
      if (m.status !== 'completed' || m.date < from || m.date > to) return false;
      return estFacturable(m.service); // livraison seule / rendez-vous → exclus
    }),
    [missions, from, to],
  );
  const partners = useMemo(() => {
    const map = new Map<string, number>();
    done.forEach(m => map.set(partnerLabel(m), (map.get(partnerLabel(m)) ?? 0) + 1));
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [done]);

  const selMissions = useMemo(
    () => done.filter(m => partnerLabel(m) === partner).sort((a, b) => a.date.localeCompare(b.date)),
    [done, partner],
  );

  // ── Linge et consommables ─────────────────────────────────────────────────
  // Le prix d'un kit vit dans profit_config, fermée au navigateur : c'est le
  // serveur qui rend la fourniture de chaque ménage. On la demande dès que la
  // sélection change, et on la FIGE au moment où la facture part.
  const [fournitures, setFournitures] = useState<Record<string, { montant: number; libelle: string; kits: number }>>({});

  const selIds = useMemo(() => selMissions.map(m => m.id).join(','), [selMissions]);
  useEffect(() => {
    const ids = selIds ? selIds.split(',') : [];
    if (ids.length === 0) { setFournitures({}); return; }
    let annule = false;
    (async () => {
      const f = await chargerFournitures(ids);
      if (!annule) setFournitures(f);
    })();
    return () => { annule = true; };
  }, [selIds]);

  const menages: MenageAFacturer[] = appliquerCorrections(
    selMissions.map(m => ({
      id: m.id,
      date: m.date,
      logement: m.property || (m.source === 'hotel' ? (m.requestedBy || 'Chambre') : 'Logement'),
      // No show : on facture le déplacement, pas un ménage — et pas de linge.
      // Intervention : facturée comme telle, sans linge non plus.
      type: m.noShow ? (m.noShowReason === 'prolongation' ? 'no_show_prolongation' : 'no_show')
        : m.service === 'repair' || m.service === 'errand' ? m.service : m.type,
      cleaner: m.cleanerName || '—',
      prix: m.price || 0,
      // Course / intervention : les achats (matériel) refacturés au prix du
      // ticket, sur leur propre ligne (hors base du crédit d'impôt, comme le
      // linge). No show : rien.
      fourniture: m.service === 'errand' || m.service === 'repair'
        ? ((m.errandSpent ?? 0) > 0 ? { montant: m.errandSpent!, libelle: LIBELLE_ACHATS, kits: 0, horsTva: true } : null)
        : m.noShow ? null : (fournitures[m.id] ?? null),
    })),
    amounts,
  );

  // Une ligne de fourniture n'a pas d'`id` : InvoiceDoc ne la rend donc pas
  // modifiable. Le linge se facture ce qu'il coûte, il ne se retouche pas.
  const lignes = lignesFacture(menages);
  const liveLines = lignes.map(l => ({
    id: l.fourniture ? undefined : l.missionId,
    date: l.date, label: l.label, type: l.type, apartment: l.apartment,
    cleaner: l.cleaner, qty: l.quantite,
    unitPrice: l.unitPrice, amount: l.amount,
    ...(l.horsTva ? { horsTva: true } : {}),
  }));
  const totaux = totauxFacture(lignes);
  // Les prix du site sont HT : la TVA s'AJOUTE (lib/factureTva.ts). `total` est
  // le montant dû TTC — c'est lui qu'on enregistre, comme avant.
  const montants = montantsDepuisLignesHT(liveLines, !!company.vat);
  const total = montants.ttc;
  const partnerType = selMissions[0]?.source ?? 'airbnb';

  // Le libellé vient des missions, la fiche vient des comptes : on les relie par
  // le nom, insensible à la casse et aux accents. Sans correspondance, la facture
  // s’imprime comme avant — sans adresse — plutôt que de refuser de s’afficher.
  const normName = (v: string) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const billingFor = (label: string) => accounts.find(a => normName(a.name) === normName(label ?? ''));

  const today = new Date();
  const invoiceNo = partner
    ? `FAC-${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}-${partner.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'XXXX'}`
    : '';

  function setThisMonth() { const b = monthBounds(); setFrom(b.from); setTo(b.to); }
  function setLastMonth() { const d = new Date(); d.setMonth(d.getMonth() - 1); const b = monthBounds(d); setFrom(b.from); setTo(b.to); }

  function buildText(): string {
    const head = `Facture ${invoiceNo} — ${partner}\nPériode : ${fmtDateFR(from)} au ${fmtDateFR(to)}\n\n`;
    const body = liveLines.map(l => `• ${fmtDateFR(l.date)} — ${l.label} : ${l.amount.toFixed(2)} €`).join('\n');
    const detail = montants.tvaApplicable
      ? `\n\nTotal HT : ${montants.ht.toFixed(2)} €\nTVA 20 % : ${montants.tva.toFixed(2)} €${montants.debours > 0 ? `\nAchats refacturés au réel : ${montants.debours.toFixed(2)} €` : ''}`
      : '';
    const foot = `${detail}\n\nTotal${montants.tvaApplicable ? ' TTC' : ''} : ${total.toFixed(2)} €\n\n${company.name || 'MonCleanerPro'}`;
    return head + body + foot;
  }
  function buildHtml(): string {
    const companyName = company.name || 'MonCleanerPro';
    const info = [company.address, [company.email, company.phone].filter(Boolean).join('  ·  '),
      [company.siret && `SIRET ${company.siret}`, company.vat && `TVA ${company.vat}`].filter(Boolean).join('  ·  ')]
      .filter(Boolean).map(x => `<div style="color:#B8AE9E;font-size:11px;line-height:1.7">${x}</div>`).join('');
    const rows = liveLines.map((l, i) =>
      `<tr style="background:${i % 2 ? '#FAF8F3' : '#FFFFFF'}">
        <td style="padding:10px 12px;font-size:13px;color:#4A443D;border-bottom:1px solid #F0EBE0">${fmtDateFR(l.date)}</td>
        <td style="padding:10px 12px;font-size:13px;color:#1A1A1A;font-weight:600;border-bottom:1px solid #F0EBE0">${l.apartment || l.label}</td>
        <td style="padding:10px 12px;font-size:13px;color:#4A443D;border-bottom:1px solid #F0EBE0">${TYPE_LABEL[l.type] ?? l.type}</td>
        <td style="padding:10px 12px;font-size:13px;color:#1A1A1A;font-weight:700;text-align:right;border-bottom:1px solid #F0EBE0">${money(l.amount)}</td></tr>`).join('');
    return `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #ECE7DC;border-radius:16px;overflow:hidden">
      <div style="background:#0D0D0D;padding:26px 30px">
        <div style="font-size:18px;font-weight:800;letter-spacing:0.12em;color:#FFFFFF"><span style="display:inline-block;width:24px;height:24px;border-radius:6px;background:#C9A84C;color:#0D0D0D;font-weight:800;text-align:center;line-height:24px;font-size:13px;margin-right:6px;vertical-align:middle">M</span>MONCLEANERPRO</div>
        <div style="font-size:10px;font-weight:600;letter-spacing:0.3em;text-transform:uppercase;color:#C9A84C;margin-top:5px;margin-left:24px">Nettoyage Professionnel</div>
      </div>
      <div style="padding:28px 30px">
        ${info}
        <p style="margin:20px 0 2px;font-size:20px;font-weight:300;letter-spacing:0.16em;color:#0D0D0D">FACTURE <span style="font-weight:700;font-size:14px;color:#C9A84C">${invoiceNo}</span></p>
        <p style="margin:6px 0 2px;font-size:13px">Facturé à : <strong>${partner}</strong></p>
        <p style="margin:0 0 16px;color:#8A8178;font-size:12px">Période : ${fmtDateFR(from)} – ${fmtDateFR(to)}</p>
        <table style="width:100%;border-collapse:collapse;border-radius:10px;overflow:hidden">
          <tr style="background:#0D0D0D">
            <th style="text-align:left;padding:10px 12px;font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:#E9E2D2">Date</th>
            <th style="text-align:left;padding:10px 12px;font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:#E9E2D2">Appartement</th>
            <th style="text-align:left;padding:10px 12px;font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:#E9E2D2">Prestation</th>
            <th style="text-align:right;padding:10px 12px;font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:#E9E2D2">Montant</th>
          </tr>
          ${rows}
        </table>
        <table style="width:100%;margin-top:18px"><tr>
          <td></td>
          <td style="width:220px">
            ${montants.tvaApplicable ? `<div style="font-size:12px;color:#4A443D;text-align:right;line-height:1.8;margin-bottom:8px">
              Sous-total HT <strong style="color:#1A1A1A">${money(montants.ht)}</strong><br>
              TVA 20 % <strong style="color:#1A1A1A">${money(montants.tva)}</strong>${montants.debours > 0 ? `<br>Achats refacturés au réel <strong style="color:#1A1A1A">${money(montants.debours)}</strong>` : ''}
            </div>` : ''}
            <div style="background:#C9A84C;border-radius:12px;padding:14px 18px;text-align:right">
              <span style="font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#1A1A1A">Total TTC</span>
              <div style="font-size:21px;font-weight:800;color:#1A1A1A;margin-top:2px">${money(total)}</div>
            </div>
          </td>
        </tr></table>
        ${company.iban ? `<p style="margin:18px 0 0;font-size:12px;color:#4A443D">Paiement par virement — IBAN <strong style="font-family:monospace">${company.iban}</strong>${company.bic ? ` · BIC ${company.bic}` : ''}</p>` : ''}
        <p style="margin:22px 0 0;font-size:14px;font-weight:700;color:#0D0D0D">Merci pour votre confiance.</p>
        <p style="margin:4px 0 0;font-size:12px;color:#8A8178">L'équipe ${companyName}</p>
      </div>
    </div>`;
  }

  async function sendInvoiceEmail() {
    if (!recipient) { setSendMsg("Renseignez l'email du destinataire."); return; }
    setSending(true); setSendMsg('');
    try {
      const res = await fetch('/api/send-invoice', {
        method: 'POST',
        // Pas de clé côté navigateur : NEXT_PUBLIC_* part dans le bundle client,
        // donc lisible par tous. C'est la session admin (cookie httpOnly) qui
        // autorise l'envoi — même garde que pour les devis.
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: recipient,
          subject: `Facture ${invoiceNo} — ${company.name || 'MonCleanerPro'}`,
          text: buildText(), html: buildHtml(),
        }),
      });
      const data = await res.json();
      if (!res.ok) { setSendMsg('Erreur : ' + (data.error || res.status)); }
      else {
        setSendMsg('Facture envoyée à ' + recipient + ' ✓');
        if (partner) await handleSaveInvoice(); // archive auto à l'envoi
      }
    } catch (e: any) { setSendMsg('Erreur : ' + e.message); }
    setSending(false);
  }

  function sendWhatsApp() { window.open(`https://wa.me/?text=${encodeURIComponent(buildText())}`, '_blank'); }

  async function handleSaveInvoice() {
    // On fige la fourniture au moment où la facture est archivée : ce qui a été
    // facturé ne doit plus bouger si le forfait linge est renégocié plus tard.
    const fige = await chargerFournitures(selMissions.map(m => m.id), true);
    if (Object.keys(fige).length > 0) setFournitures(fige);

    // `horsTva` est conservé dans la facture archivée : sans lui, une facture
    // avec des achats de course ne se relirait pas au bon format.
    const lines: InvoiceLine[] = liveLines.map(({ date, label, type, amount, apartment, cleaner, qty, unitPrice, horsTva }) =>
      ({ date, label, type, amount, apartment, cleaner, qty, unitPrice, ...(horsTva ? { horsTva } : {}), prixHT: true }));
    const { saveInvoiceDB, getInvoicesDB } = await loadDb();
    const res = await saveInvoiceDB({ number: invoiceNo, partnerLabel: partner, partnerType, periodFrom: from, periodTo: to, total, lines, recipientEmail: recipient || undefined });
    if (res.error) { setSavedMsg('Erreur : ' + res.error); return; }
    setSavedMsg('Facture enregistrée dans l\'historique ✓');
    setInvoices(await getInvoicesDB());
    setTimeout(() => setSavedMsg(''), 4000);
  }

  async function handleSaveCompany(e: React.FormEvent) {
    e.preventDefault();
    setSavingCompany(true);
    const { saveCompanyInfoDB } = await loadDb();
    await saveCompanyInfoDB(companyForm);
    setCompany(companyForm);
    setShowSettings(false);
    setSavingCompany(false);
  }

  if (loading || missionsDepuis === null) return <Loading className="p-6 text-sm" />;

  const COMPANY_FIELDS: { label: string; key: keyof CompanyInfo; placeholder: string }[] = [
    { label: 'Nom / Raison sociale', key: 'name', placeholder: 'MonCleanerPro SARL' },
    { label: 'Adresse', key: 'address', placeholder: '10 rue Exemple, 69003 Lyon' },
    { label: 'SIRET', key: 'siret', placeholder: '123 456 789 00012' },
    { label: 'N° TVA', key: 'vat', placeholder: 'FR12345678901' },
    { label: 'Email', key: 'email', placeholder: 'contact@moncleanerpro.com' },
    { label: 'Téléphone', key: 'phone', placeholder: '06 12 34 56 78' },
    { label: 'IBAN', key: 'iban', placeholder: 'FR76 1234 5678 9012 3456 7890 123' },
    { label: 'BIC', key: 'bic', placeholder: 'AGRIFRPP123' },
  ];

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      {/* ── Contrôles (non imprimés) ── */}
      <div className="print-hidden">
        <div className="flex items-start justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: '#1A1A1A' }}>Facturation</h1>
            <p className="text-sm mt-1" style={{ color: '#A8A09A' }}>Factures des missions réalisées pour vos partenaires</p>
          </div>
          <button onClick={() => setShowSettings(s => !s)} className="px-4 py-2.5 rounded-xl text-sm font-semibold border shrink-0" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>
            Mes informations
          </button>
        </div>

        {/* Réglages société */}
        {showSettings && (
          <form onSubmit={handleSaveCompany} className="rounded-2xl border p-5 mb-6" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
            <h2 className="font-semibold mb-4" style={{ color: '#1A1A1A' }}>Informations de l'entreprise (affichées sur les factures)</h2>
            <div className="grid md:grid-cols-2 gap-3">
              {COMPANY_FIELDS.map(f => (
                <div key={f.key} className={f.key === 'address' ? 'md:col-span-2' : ''}>
                  <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: '#7A7068' }}>{f.label}</label>
                  <input value={companyForm[f.key] ?? ''} onChange={e => setCompanyForm(p => ({ ...p, [f.key]: e.target.value }))}
                    placeholder={f.placeholder} className="w-full px-4 py-2.5 rounded-xl text-sm border" style={inputStyle}
                    onFocus={e => (e.currentTarget.style.borderColor = '#C9A84C')} onBlur={e => (e.currentTarget.style.borderColor = '#E8E4DC')} />
                </div>
              ))}
            </div>
            <button type="submit" disabled={savingCompany} className="mt-4 px-6 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>
              {savingCompany ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </form>
        )}

        {/* Onglets. Les DEVIS ont leur propre écran (/admin/devis) : ils ont leur
            cycle de vie, leurs demandes entrantes et leur grille tarifaire — les
            garder ici obligeait à traverser la facturation pour y accéder. */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="flex gap-1 p-1 rounded-2xl w-fit" style={{ backgroundColor: '#F5F3EF' }}>
            {([['new', 'Nouvelle facture'], ['history', `Historique (${invoices.length})`]] as const).map(([v, label]) => (
              <button key={v} onClick={() => { setTab(v); setViewing(null); }} className="px-4 py-2 rounded-xl text-sm font-medium transition-all"
                style={{ backgroundColor: tab === v ? '#FFFFFF' : 'transparent', color: tab === v ? '#1A1A1A' : '#A8A09A', boxShadow: tab === v ? '0 1px 3px rgba(0,0,0,0.08)' : 'none' }}>
                {label}
              </button>
            ))}
          </div>
          <Link href="/admin/devis" className="text-sm font-semibold" style={{ color: '#C9A84C' }}>
            Devis et demandes →
          </Link>
        </div>

        {/* ── NOUVELLE FACTURE : contrôles ── */}
        {tab === 'new' && (
          <div className="rounded-2xl border p-5 mb-6 space-y-4" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#7A7068' }}>Période</label>
              <div className="flex flex-wrap gap-2 mb-3">
                <button onClick={setThisMonth} className="px-3 py-1.5 rounded-xl text-xs font-medium border" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>Ce mois</button>
                <button onClick={setLastMonth} className="px-3 py-1.5 rounded-xl text-xs font-medium border" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>Mois dernier</button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs mb-1.5" style={{ color: '#A8A09A' }}>Du</label>
                  <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-full px-4 py-2.5 rounded-xl text-sm border" style={inputStyle} />
                </div>
                <div>
                  <label className="block text-xs mb-1.5" style={{ color: '#A8A09A' }}>Au</label>
                  <input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} className="w-full px-4 py-2.5 rounded-xl text-sm border" style={inputStyle} />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#7A7068' }}>Partenaire</label>
              <select value={partner} onChange={e => { setPartner(e.target.value); setAmounts({}); }}
                className="w-full px-4 py-3 rounded-xl text-sm border appearance-none" style={{ ...inputStyle, color: partner ? '#1A1A1A' : '#A8A09A' }}>
                <option value="">Sélectionner un partenaire</option>
                {partners.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}
              </select>
              {partners.length === 0 && <p className="text-xs mt-2" style={{ color: '#A8A09A' }}>Aucune mission terminée sur cette période.</p>}
            </div>
            {partner && liveLines.length > 0 && (
              <div className="pt-1 space-y-3">
                {/* Prestations et fournitures séparées : le crédit d'impôt ne
                    porte que sur le ménage, jamais sur le linge. Le total dû
                    reste la somme des deux. */}
                {totaux.fournitures > 0 && (
                  <div className="rounded-xl border px-4 py-3" style={{ borderColor: '#F2EFE9', backgroundColor: '#FAFAF8' }}>
                    <div className="flex items-center justify-between text-xs" style={{ color: '#7A7068' }}>
                      <span>Prestations de ménage</span>
                      <span className="font-semibold" style={{ color: '#1A1A1A' }}>{money(totaux.prestations)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs mt-1" style={{ color: '#7A7068' }}>
                      <span>Linge et consommables</span>
                      <span className="font-semibold" style={{ color: '#1A1A1A' }}>{money(totaux.fournitures)}</span>
                    </div>
                    <p className="text-[11px] mt-2" style={{ color: '#A8A09A' }}>
                      Seules les prestations ouvrent droit au crédit d’impôt : le linge est une marchandise.
                    </p>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 items-center">
                  <button onClick={() => window.print()} className="px-5 py-2.5 rounded-xl text-sm font-semibold" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>Imprimer / PDF</button>
                  <button onClick={handleSaveInvoice} className="px-5 py-2.5 rounded-xl text-sm font-semibold border" style={{ borderColor: '#C9A84C', color: '#C9A84C' }}>Enregistrer</button>
                  <button onClick={sendWhatsApp} className="px-5 py-2.5 rounded-xl text-sm font-semibold border" style={{ borderColor: '#E8E4DC', color: '#5A8A6A' }}>WhatsApp</button>
                  {savedMsg && <span className="text-xs font-medium" style={{ color: '#5A8A6A' }}>{savedMsg}</span>}
                </div>
                {/* Envoi email réel (SMTP) */}
                <div className="flex flex-wrap gap-2 items-center pt-3 border-t" style={{ borderColor: '#F2EFE9' }}>
                  <input type="email" value={recipient} onChange={e => setRecipient(e.target.value)}
                    placeholder="email du partenaire" className="flex-1 min-w-[200px] px-4 py-2.5 rounded-xl text-sm border" style={inputStyle}
                    onFocus={e => (e.currentTarget.style.borderColor = '#C9A84C')} onBlur={e => (e.currentTarget.style.borderColor = '#E8E4DC')} />
                  <button onClick={sendInvoiceEmail} disabled={sending} className="px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ backgroundColor: '#1A1A1A', color: '#FFFFFF' }}>
                    {sending ? 'Envoi...' : 'Envoyer la facture'}
                  </button>
                  {sendMsg && <span className="text-xs font-medium" style={{ color: sendMsg.startsWith('Erreur') ? '#B85A50' : '#5A8A6A' }}>{sendMsg}</span>}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── HISTORIQUE : liste ── */}
        {tab === 'history' && !viewing && (
          invoices.length === 0 ? (
            <div className="rounded-2xl p-10 text-center border" style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF' }}>
              <p className="text-sm" style={{ color: '#A8A09A' }}>Aucune facture enregistrée</p>
            </div>
          ) : (
            <div className="space-y-2 mb-6">
              {invoiceErr && (
                <p role="alert" className="text-xs px-4 py-2 rounded-lg" style={{ backgroundColor: '#B85A5015', color: '#B85A50' }}>{invoiceErr}</p>
              )}
              {invoices.map(inv => {
                const v = vueFacture({ status: inv.status, dueDate: inv.dueDate, paidAt: inv.paidAt });
                const rouge = v.couleur === 'rouge';
                return (
                <div key={inv.id} className="rounded-2xl border px-5 py-4" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8E4DC' }}>
                  <button onClick={() => setViewing(inv)} className="w-full text-left flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: '#1A1A1A' }}>{inv.partnerLabel}</p>
                      <p className="text-xs" style={{ color: '#A8A09A' }}>{inv.number} · {fmtDateFR(inv.periodFrom)} → {fmtDateFR(inv.periodTo)}{inv.lines.length > 0 ? ` · ${inv.lines.length} mission${inv.lines.length > 1 ? 's' : ''}` : ''}</p>
                      {(inv.relance2At || inv.relance1At) && v.etat !== 'payee' && (
                        <p className="text-[11px] mt-0.5" style={{ color: '#B85A50' }}>
                          {inv.relance2At ? `2 relances envoyées (dernière le ${fmtDateFR(inv.relance2At.slice(0, 10))})` : `Relancée le ${fmtDateFR(inv.relance1At!.slice(0, 10))}`}
                        </p>
                      )}
                    </div>
                    {/* Même code couleur que chez le client : vert réglé, rouge dû. */}
                    <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0"
                      style={rouge ? { backgroundColor: '#B85A5015', color: '#B85A50' } : { backgroundColor: '#5A8A6A15', color: '#5A8A6A' }}>
                      {v.libelle}
                    </span>
                    <span className="text-sm font-bold shrink-0" style={{ color: '#1A1A1A' }}>{inv.total.toFixed(2)} €</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t" style={{ borderColor: '#F0EDE7' }}>
                    {/* Déposer le PDF : celui de l'app, ou celui du comptable. */}
                    <label className="text-xs font-medium px-3 py-1.5 rounded-lg cursor-pointer"
                      style={{ backgroundColor: '#F5F3EF', color: '#7A7068' }}>
                      {inv.hasFile ? 'Remplacer le PDF' : 'Déposer le PDF'}
                      <input type="file" accept="application/pdf" className="hidden"
                        onChange={async e => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          setInvoiceBusy(inv.id);
                          const { uploadInvoiceFileDB } = await loadDb();
                          const res = await uploadInvoiceFileDB(inv.id, file);
                          setInvoiceBusy(null);
                          if (res.error) { setInvoiceErr(res.error); return; }
                          setInvoiceErr(''); await loadAll();
                        }} />
                    </label>

                    {inv.hasFile && <span className="text-[11px]" style={{ color: '#5A8A6A' }}>Document déposé — le client peut le télécharger</span>}

                    <button
                      onClick={async () => {
                        setInvoiceBusy(inv.id);
                        const { setInvoicePaidDB } = await loadDb();
                        const res = await setInvoicePaidDB(inv.id, v.etat !== 'payee');
                        setInvoiceBusy(null);
                        if (res.error) { setInvoiceErr(res.error); return; }
                        setInvoiceErr(''); await loadAll();
                      }}
                      disabled={invoiceBusy === inv.id}
                      className="text-xs font-medium px-3 py-1.5 rounded-lg ml-auto disabled:opacity-50"
                      style={v.etat === 'payee'
                        ? { backgroundColor: '#F5F3EF', color: '#7A7068' }
                        : { backgroundColor: '#5A8A6A15', color: '#5A8A6A' }}>
                      {invoiceBusy === inv.id ? '…' : v.etat === 'payee' ? 'Annuler le règlement' : 'Marquer payée'}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )
        )}

        {/* Barre d'action quand on visualise une facture de l'historique */}
        {tab === 'history' && viewing && (
          <div className="flex flex-wrap gap-2 mb-6 items-center">
            <button onClick={() => setViewing(null)} className="px-4 py-2.5 rounded-xl text-sm font-medium border" style={{ borderColor: '#E8E4DC', color: '#7A7068' }}>← Retour</button>
            <button onClick={() => window.print()} className="px-5 py-2.5 rounded-xl text-sm font-semibold" style={{ backgroundColor: '#C9A84C', color: '#1A1A1A' }}>Imprimer / PDF</button>
          </div>
        )}
      </div>

      {/* ── Rendu facture ── */}
      {tab === 'new' && partner && liveLines.length > 0 && (
        <InvoiceDoc company={company} number={invoiceNo} partnerLabel={partner} partnerType={partnerType} status="pending"
          clientAddress={billingFor(partner)?.address} clientEmail={billingFor(partner)?.email}
          clientPhone={billingFor(partner)?.phone}
          from={from} to={to} lines={liveLines} total={total} montants={montants} editable onAmount={(id, v) => setAmounts(a => ({ ...a, [id]: v }))} />
      )}
      {tab === 'new' && (!partner || liveLines.length === 0) && (
        <div className="rounded-2xl p-10 flex flex-col items-center text-center border print-hidden" style={{ borderColor: '#E8E4DC', backgroundColor: '#FFFFFF' }}>
          <span className="mb-3" style={{ color: '#D4CEC4' }}><Icon name="invoice" size={30} /></span>
          <p className="font-medium text-sm" style={{ color: '#1A1A1A' }}>Choisissez une période puis un partenaire</p>
          <p className="text-xs mt-1" style={{ color: '#A8A09A' }}>La facture des missions terminées s'affichera ici</p>
        </div>
      )}
      {tab === 'history' && viewing && (
        <InvoiceDoc company={company} number={viewing.number} partnerLabel={viewing.partnerLabel}
          partnerType={viewing.partnerType} status={viewing.status}
          clientAddress={billingFor(viewing.partnerLabel)?.address} clientEmail={billingFor(viewing.partnerLabel)?.email}
          clientPhone={billingFor(viewing.partnerLabel)?.phone}
          from={viewing.periodFrom} to={viewing.periodTo} lines={viewing.lines} total={viewing.total}
          montants={montantsFactureEnregistree(viewing.lines, viewing.total, !!company.vat)} />
      )}
    </div>
  );
}
