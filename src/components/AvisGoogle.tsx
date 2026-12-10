'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import QRCode from 'qrcode';
import Icon from '@/components/Icon';

// Lien officiel « Demander des avis » de la fiche Google (place ID
// ChIJTReHW23q9EcRLFJ65uqCrTM). Ne pas le remplacer par l'URL longue : le
// lien court reste valable si Google change le format de la page d'avis.
export const GOOGLE_REVIEW_URL = 'https://g.page/r/CSxSeubqgq0zEBM/review';

// Règles Google à respecter (sinon les avis sont supprimés, voire la fiche) :
// on invite TOUS les clients de la même façon (pas de filtre « seulement les
// contents »), et jamais de contrepartie (remise, cadeau) contre un avis.

const MASQUE_KEY = 'mcp-avis-google-masque';
const MASQUE_JOURS = 60;
const MASQUE_EVT = 'mcp-avis-google-masque';

// true = encart à afficher (jamais masqué, ou masqué il y a plus de MASQUE_JOURS).
function lireVisible() {
  const t = Number(localStorage.getItem(MASQUE_KEY) || 0);
  return !t || Date.now() - t > MASQUE_JOURS * 86400000;
}
function abonner(cb: () => void) {
  window.addEventListener(MASQUE_EVT, cb);
  window.addEventListener('storage', cb);
  return () => { window.removeEventListener(MASQUE_EVT, cb); window.removeEventListener('storage', cb); };
}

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
 * Encart côté client (conciergerie, hôtel). Masquable : un client fidèle ne
 * doit pas le voir à chaque visite. Il revient après {@link MASQUE_JOURS} jours.
 */
export function AvisGoogleClient({ className = '' }: { className?: string }) {
  const svg = useQr(GOOGLE_REVIEW_URL);
  // Lu via useSyncExternalStore : rien au rendu serveur (pas de localStorage),
  // puis la vraie valeur côté navigateur, sans setState dans un effet.
  const visible = useSyncExternalStore(abonner, lireVisible, () => false);

  if (!visible) return null;

  const masquer = () => {
    localStorage.setItem(MASQUE_KEY, String(Date.now()));
    window.dispatchEvent(new Event(MASQUE_EVT));
  };

  return (
    <section className={`rounded-2xl border border-gold-line bg-gold-soft p-5 flex items-center gap-5 ${className}`}>
      <div className="hidden sm:block"><QrBox svg={svg} size={112} /></div>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold text-ink">Votre avis nous aide</h2>
        <p className="text-sm text-muted mt-1 leading-relaxed">
          Vous êtes satisfait de nos interventions ? Quelques mots sur Google aident d’autres propriétaires et
          établissements à nous trouver. Scannez le QR code avec votre téléphone, ou cliquez ci-dessous.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 bg-gold text-ink font-semibold text-sm px-4 min-h-[44px] rounded-xl">
            <Icon name="star" size={15} /> Laisser un avis Google
          </a>
          <button onClick={masquer} className="text-xs text-muted px-3 min-h-[44px]">Plus tard</button>
        </div>
      </div>
    </section>
  );
}

/**
 * Bouton côté agent : à la fin d'un ménage chez un particulier présent, l'agent
 * affiche le QR en grand sur son téléphone et le client le scanne.
 */
export function AvisGoogleAgent({ className = '' }: { className?: string }) {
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
      <button onClick={() => setOuvert(true)}
        className={`w-full rounded-xl border border-line bg-surface px-4 min-h-[44px] text-sm font-medium text-ink inline-flex items-center justify-center gap-2 ${className}`}>
        <Icon name="star" size={15} /> Montrer le QR « avis Google » au client
      </button>
      {ouvert && (
        <div role="dialog" aria-modal="true" aria-label="QR code avis Google"
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/70" onClick={() => setOuvert(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center" onClick={e => e.stopPropagation()}>
            <p className="font-semibold text-ink">Votre avis compte</p>
            <p className="text-sm text-muted mt-1">Scannez avec l’appareil photo de votre téléphone</p>
            <div className="mt-4 flex justify-center"><QrBox svg={svg} size={240} /></div>
            <p className="text-xs text-muted mt-4">Merci de votre confiance — l’équipe MonCleanerPro</p>
            <button onClick={() => setOuvert(false)} className="mt-4 w-full rounded-xl bg-surface min-h-[44px] text-sm font-medium text-ink">Fermer</button>
          </div>
        </div>
      )}
    </>
  );
}
