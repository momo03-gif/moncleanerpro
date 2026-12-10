'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Icon from '@/components/Icon';
import { AvisGoogleAgent, GOOGLE_REVIEW_URL } from '@/components/AvisGoogle';
import { Button, Card, PageTitle } from '@/components/ui';

// Message à copier dans un SMS / WhatsApp / e-mail après une intervention.
// Signé au nom de l'équipe, jamais d'une personne. Aucune contrepartie proposée
// (interdit par Google) et envoyé à TOUS les clients, pas seulement aux contents.
const MESSAGE = `Bonjour,

Merci de nous avoir fait confiance pour votre ménage. Si vous êtes satisfait de notre intervention, un avis sur Google nous aiderait beaucoup — cela prend moins d'une minute :
${GOOGLE_REVIEW_URL}

Bonne journée,
L'équipe MonCleanerPro`;

export default function AdminAvisPage() {
  const [svg, setSvg] = useState('');
  const [copie, setCopie] = useState<'' | 'lien' | 'message'>('');

  useEffect(() => {
    let annule = false;
    QRCode.toString(GOOGLE_REVIEW_URL, { type: 'svg', margin: 1, errorCorrectionLevel: 'H', color: { dark: '#1A1A1A', light: '#FFFFFF' } })
      .then(s => { if (!annule) setSvg(s); })
      .catch(() => {});
    return () => { annule = true; };
  }, []);

  const copier = async (quoi: 'lien' | 'message') => {
    try {
      await navigator.clipboard.writeText(quoi === 'lien' ? GOOGLE_REVIEW_URL : MESSAGE);
      setCopie(quoi);
      setTimeout(() => setCopie(''), 2000);
    } catch { /* presse-papiers refusé : le texte reste sélectionnable à l'écran */ }
  };

  const telecharger = () => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'qr-avis-google-moncleanerpro.svg'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-5 mcp-in">
      <div className="print:hidden">
        <PageTitle title="Avis Google" subtitle="QR code et message pour demander un avis aux clients" />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Carte imprimable : seule partie visible à l'impression. */}
        <Card className="p-6 text-center avis-carte">
          <p className="text-lg font-bold text-ink">Votre avis compte</p>
          <p className="text-sm text-muted mt-1">Scannez avec l’appareil photo de votre téléphone</p>
          <div className="mx-auto mt-4 w-56 h-56 [&>svg]:w-full [&>svg]:h-full" role="img" aria-label="QR code avis Google"
            dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="text-xs text-muted mt-4">Merci de votre confiance — l’équipe MonCleanerPro</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2 print:hidden">
            <Button variant="primary" size="sm" onClick={() => window.print()}><Icon name="invoice" size={14} /> Imprimer</Button>
            <Button variant="ghost" size="sm" onClick={telecharger} disabled={!svg}>Télécharger le QR</Button>
          </div>
        </Card>

        <div className="space-y-5 print:hidden">
          {/* Sur le téléphone, devant le client : QR en grand, à scanner. */}
          <AvisGoogleAgent />
          <Card className="p-5">
            <h2 className="font-semibold text-ink">Lien direct</h2>
            <p className="mt-2 text-sm break-all text-muted">{GOOGLE_REVIEW_URL}</p>
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => copier('lien')}><Icon name="copy" size={14} /> {copie === 'lien' ? 'Copié' : 'Copier le lien'}</Button>
              <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer"
                className="text-xs px-3 min-h-[44px] inline-flex items-center rounded-lg border border-line text-muted font-medium">Tester</a>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-semibold text-ink">Message à envoyer après une intervention</h2>
            <pre className="mt-3 whitespace-pre-wrap text-sm text-muted font-sans leading-relaxed">{MESSAGE}</pre>
            <Button className="mt-3" variant="secondary" size="sm" onClick={() => copier('message')}>
              <Icon name="copy" size={14} /> {copie === 'message' ? 'Copié' : 'Copier le message'}
            </Button>
          </Card>

          <Card className="p-5">
            <h2 className="font-semibold text-ink">Règles Google à respecter</h2>
            <ul className="mt-2 text-sm text-muted space-y-1.5 list-disc pl-5">
              <li>Demander à tous les clients, pas seulement à ceux qui sont contents.</li>
              <li>Ne jamais offrir de remise, cadeau ou avantage contre un avis.</li>
              <li>Ne pas rédiger d’avis à la place d’un client, ni en faire laisser par l’équipe.</li>
            </ul>
            <p className="mt-2 text-xs text-muted">Sinon Google supprime les avis et peut suspendre la fiche.</p>
          </Card>
        </div>
      </div>

      {/* À l'impression : uniquement la carte, centrée. */}
      <style>{`@media print {
        body * { visibility: hidden; }
        .avis-carte, .avis-carte * { visibility: visible; }
        .avis-carte { position: absolute; left: 50%; top: 40px; transform: translateX(-50%); width: 360px; border: 1px solid #ddd; box-shadow: none; }
      }`}</style>
    </div>
  );
}
