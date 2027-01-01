import { PLAY_STORE_URL } from '@/lib/proof';

// Badge officiel Google Play, affiché tel quel depuis les serveurs de Google
// (règles d'utilisation de la marque : ne pas modifier le badge). iOS : pas encore publié.
const BADGE = 'https://play.google.com/intl/en_us/badges/static/images/badges/fr_badge_web_generic.png';

export default function BoutonGooglePlay() {
  return (
    <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" className="inline-block hover:opacity-90">
      {/* eslint-disable-next-line @next/next/no-img-element -- image distante officielle, non optimisable */}
      <img src={BADGE} alt="Disponible sur Google Play" width={194} height={75} loading="lazy" style={{ height: 75, width: 'auto', margin: '-11px -12px' }} />
    </a>
  );
}
