// Manifest PWA servi comme route (et NON via app/manifest.ts) : ainsi Next
// n'injecte pas automatiquement le <link rel="manifest"> sur toutes les pages.
// Le lien est ajouté côté client UNIQUEMENT sur le domaine app (voir PwaSetup),
// pour que la vitrine (moncleanerpro.fr) ne soit jamais installable comme « app ».
export const dynamic = 'force-static';

export function GET() {
  const manifest = {
    name: 'MonCleanerPro',
    short_name: 'MonCleaner',
    description: 'Missions de ménage, photos et comptes-rendus pour les équipes et les clients de MonCleanerPro',
    start_url: '/',
    display: 'standalone',
    background_color: '#FAFAF8',
    theme_color: '#C9A84C',
    orientation: 'portrait-primary',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      // Icônes à thème (Android 13+) : silhouette blanche sur fond transparent,
      // qu'Android recolore. L'icône pleine donnerait un carré uni.
      { src: '/icon-512-monochrome.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
    ],
    // Pas de raccourcis : l'app sert plusieurs rôles (intervenant, client,
    // admin) et un raccourci ne vaut que pour un seul ; « / » redirige déjà
    // chacun vers son espace.
  };
  return new Response(JSON.stringify(manifest), {
    headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=3600' },
  });
}
