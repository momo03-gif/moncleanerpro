import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Perf : tree-shaking ciblé des grosses libs pour n'embarquer que ce qui est
  // réellement utilisé dans chaque page (réduit le bundle initial).
  experimental: {
    optimizePackageImports: ['@sentry/nextjs', 'leaflet', '@supabase/supabase-js'],
  },

  // Vérification de propriété du domaine pour les applications mobiles.
  // Ces deux adresses sont IMPOSÉES par Android et iOS (chemin exact, à la
  // racine du domaine). On les fait pointer vers des routes pour que leur
  // contenu vienne de variables d'environnement — voir src/app/api/wellknown/.
  async rewrites() {
    return [
      { source: '/.well-known/assetlinks.json', destination: '/api/wellknown/assetlinks' },
      { source: '/.well-known/apple-app-site-association', destination: '/api/wellknown/aasa' },
    ];
  },

  // Redirections des adresses « attendues » vers les pages réelles.
  // Ces URL sont celles que les visiteurs (et nous-mêmes) tapent spontanément :
  // sans redirection elles renvoient un 404. Créer une seconde page au contenu
  // identique serait pire — c'est du contenu dupliqué. Redirection permanente
  // (308) : Google transfère le référencement vers l'URL canonique.
  async redirects() {
    return [
      { source: '/politique-confidentialite', destination: '/confidentialite', permanent: true },
      { source: '/politique-de-confidentialite', destination: '/confidentialite', permanent: true },
      { source: '/donnees-personnelles', destination: '/confidentialite', permanent: true },
      { source: '/mentions', destination: '/mentions-legales', permanent: true },
      { source: '/cgv', destination: '/conditions-generales', permanent: true },
      { source: '/conditions-generales-de-vente', destination: '/conditions-generales', permanent: true },
      { source: '/cgu', destination: '/conditions-generales', permanent: true },
      // Anciennes adresses encore explorées par Google (404 dans la Search Console).
      { source: '/contact', destination: '/#contact', permanent: true },
      { source: '/about', destination: '/', permanent: true },
      // www servait le site en 200 (simple canonique) : on redirige vers le domaine nu
      // pour ne garder qu'une seule version aux yeux des moteurs.
      { source: '/:path*', has: [{ type: 'host', value: 'www.moncleanerpro.fr' }], destination: 'https://moncleanerpro.fr/:path*', permanent: true },
    ];
  },
};

export default nextConfig;
