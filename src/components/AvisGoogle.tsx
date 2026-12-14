'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Icon from '@/components/Icon';

// Lien officiel « Demander des avis » de la fiche Google (place ID
// ChIJTReHW23q9EcRLFJ65uqCrTM). Ne pas le remplacer par l'URL longue : le
// lien court reste valable si Google change le format de la page d'avis.
export const GOOGLE_REVIEW_URL = 'https://g.page/r/CSxSeubqgq0zEBM/review';

// Message envoyé au client (SMS, WhatsApp, e-mail…) après une intervention.
// Signé au nom de l'équipe, jamais d'une personne. Aucune contrepartie proposée
// (interdit par Google) et envoyé à TOUS les clients, pas seulement aux contents.
export const MESSAGE_AVIS = `Bonjour,

Merci de nous avoir fait confiance pour votre ménage. Si vous êtes satisfait de notre intervention, un avis sur Google nous aiderait beaucoup — cela prend moins d'une minute :
${GOOGLE_REVIEW_URL}

Bonne journée,
L'équipe MonCleanerPro`;

/**
 * Partager le lien d'avis : sur téléphone, ouvre le menu de partage du système
 * (WhatsApp, SMS, e-mail, Messenger…). Sans menu de partage (ordinateur), on
 * propose WhatsApp, SMS et la copie du message.
 */
export function PartagerAvis({ className = '' }: { className?: string }) {
  const [repli, setRepli] = useState(false);
  const [copie, setCopie] = useState(false);

  const partager = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try { await navigator.share({ title: 'Votre avis compte', text: MESSAGE_AVIS }); return; }
      catch (e) { if ((e as Error)?.name === 'AbortError') return; /* sinon : repli */ }
    }
    setRepli(true);
  };
  const copier = async () => {
    try { await navigator.clipboard.writeText(MESSAGE_AVIS); setCopie(true); setTimeout(() => setCopie(false), 2000); }
    catch { /* presse-papiers refusé */ }
  };
  const texte = encodeURIComponent(MESSAGE_AVIS);

  return (
    <div className={className}>
      <button onClick={partager}
        className="w-full rounded-xl bg-ink text-white px-4 min-h-[44px] text-sm font-medium inline-flex items-center justify-center gap-2">
        <Icon name="share" size={15} /> Envoyer le lien d’avis au client
      </button>
      {repli && (
        <div className="mt-2 grid grid-cols-3 gap-2">
          <a href={`https://wa.me/?text=${texte}`} target="_blank" rel="noopener noreferrer"
            className="rounded-xl border border-line bg-surface min-h-[44px] text-xs font-medium text-ink inline-flex items-center justify-center">WhatsApp</a>
          <a href={`sms:?&body=${texte}`}
            className="rounded-xl border border-line bg-surface min-h-[44px] text-xs font-medium text-ink inline-flex items-center justify-center">SMS</a>
          <button onClick={copier}
            className="rounded-xl border border-line bg-surface min-h-[44px] text-xs font-medium text-ink inline-flex items-center justify-center">{copie ? 'Copié' : 'Copier'}</button>
        </div>
      )}
    </div>
  );
}

// Règles Google à respecter (sinon les avis sont supprimés, voire la fiche) :
// on invite TOUS les clients de la même façon (pas de filtre « seulement les
// contents »), et jamais de contrepartie (remise, cadeau) contre un avis.

function useQr(url: string) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let annule = false;
    QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1A1A1A', light: '#FFFFFF' } })
      .then(s => { if (!annule) setSvg(s); })
      .catch(() => {});
    return () => { annule = true; };
  }, [url]);
  return svg;
}

function QrBox({ svg, size }: { svg: string; size: number }) {
  return (
    <div className="shrink-0 rounded-xl bg-white p-2 border border-line" style={{ width: size, height: size }}
      aria-label="QR code vers la page d'avis Google" role="img">
      {svg && <div className="w-full h-full [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: svg }} />}
    </div>
  );
}

/**
 * Bouton côté agent : à la fin d'un ménage chez un particulier présent, l'agent
 * affiche le QR en grand sur son téléphone et le client le scanne.
 */
export function AvisGoogleAgent({ className = '', variant = 'bouton' }: { className?: string; variant?: 'bouton' | 'nav' }) {
  const svg = useQr(GOOGLE_REVIEW_URL);
  const [ouvert, setOuvert] = useState(false);

  useEffect(() => {
    if (!ouvert) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ouvert]);

  return (
    <>
      {variant === 'nav' ? (
        // Onglet de la barre du bas : même gabarit que les liens voisins, mais
        // il ouvre le QR par-dessus l'écran au lieu de changer de page.
        <button onClick={() => setOuvert(true)}
          className={`flex-1 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${className}`}
          style={{ color: '#A8A09A', minHeight: '60px', padding: '10px 0' }}>
          <Icon name="star" size={22} />
          <span className="text-xs font-medium">Avis</span>
        </button>
      ) : (
        <button onClick={() => setOuvert(true)}
          className={`w-full rounded-xl border border-line bg-surface px-4 min-h-[44px] text-sm font-medium text-ink inline-flex items-center justify-center gap-2 ${className}`}>
          <Icon name="star" size={15} /> QR avis Google pour le client
        </button>
      )}
      {ouvert && (
        <div role="dialog" aria-modal="true" aria-label="QR code avis Google"
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/70" onClick={() => setOuvert(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center" onClick={e => e.stopPropagation()}>
            <p className="font-semibold text-ink">Votre avis compte</p>
            <p className="text-sm text-muted mt-1">Scannez avec l’appareil photo de votre téléphone</p>
            <div className="mt-4 flex justify-center"><QrBox svg={svg} size={240} /></div>
            <p className="text-xs text-muted mt-4">Merci de votre confiance — l’équipe MonCleanerPro</p>
            {/* Client absent ou pressé : on lui envoie le lien plutôt que le QR. */}
            <PartagerAvis className="mt-4" />
            <button onClick={() => setOuvert(false)} className="mt-4 w-full rounded-xl bg-surface min-h-[44px] text-sm font-medium text-ink">Fermer</button>
          </div>
        </div>
      )}
    </>
  );
}

