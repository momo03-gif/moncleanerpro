import Image from 'next/image';
import Link from 'next/link';
import PlanDuSite from '@/components/PlanDuSite';
import BoutonGooglePlay from '@/components/BoutonGooglePlay';
import type { Metadata } from 'next';
import { VITRINE_VIEWPORT } from '@/lib/vitrineViewport';
import Motion from './Motion';
import { SERVED_CITIES } from '@/lib/seoPages';
import TrustBar, { ReviewsInline } from '@/components/TrustBar';
import QuickQuote from '@/components/QuickQuote';
import { SINCE, ENTITY_ID, PROFILES, REVIEWS, CHIFFRES, AVIS_CHOISIS } from '@/lib/proof';
import CookieSettingsLink from '@/components/CookieSettingsLink';
import FloatingContact from '@/components/FloatingContact';

// ════════════════════════════════════════════════════════════════════════════
//  Vitrine publique MonCleanerPro (remplace le site Hostinger Horizons).
//  Contenu rendu côté serveur (SEO + perf) ; les animations sont une couche
//  d'amélioration progressive (Motion.tsx) — sans JS, tout reste visible.
//  Charte : or #C9A84C, encre #1A1A1A, crème #FAFAF8. Aucun emoji, icônes ligne.
//  NB : la livraison est un usage interne, jamais un service vendu → non listée.
// ════════════════════════════════════════════════════════════════════════════

const APP_URL = 'https://app.moncleanerpro.fr';
const PHONE = '07 83 43 17 00';
const PHONE_HREF = 'tel:+33783431700';
const EMAIL = 'info@moncleanerpro.fr';

const TITLE = 'Société de nettoyage à Lyon, entreprise pro — MonCleanerPro';
const DESC =
  "Société de nettoyage à Lyon : bureaux, écoles, salles de sport, copropriétés, conciergeries et Airbnb, hôtels. Mêmes équipes à chaque passage, suivi photo, devis sous 24h.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: [
    'nettoyage Lyon', 'société de nettoyage Lyon', 'ménage professionnel Lyon',
    'nettoyage hôtel Lyon', 'nettoyage EHPAD', 'ménage Airbnb Lyon', 'conciergerie Airbnb',
    'ménage entre voyageurs', 'nettoyage fin de chantier Lyon', 'grand ménage Lyon',
    'entreprise de nettoyage Rhône-Alpes', 'devis nettoyage Lyon',
  ],
  alternates: { canonical: 'https://moncleanerpro.fr/' },
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    url: 'https://moncleanerpro.fr/',
    siteName: 'MonCleanerPro',
    title: TITLE,
    description: DESC,
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'MonCleanerPro — Nettoyage professionnel à Lyon' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC, images: ['/og-image.png'] },
  applicationName: 'MonCleanerPro',
  authors: [{ name: 'MonCleanerPro' }],
  creator: 'MonCleanerPro',
  publisher: 'MonCleanerPro',
  category: 'Services de nettoyage',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
};

export const viewport = VITRINE_VIEWPORT;

const GOLD = '#C9A84C';
// Or assombri pour les PETITS textes sur fond clair : l'or vif y était trop pâle
// pour être lu (contraste insuffisant). L'or vif reste sur boutons et titres.
const GOLD_TXT = '#8A6A1E';
const INK = '#1A1A1A';
const VOID = '#0D0D0D';
const CREAM = '#FAFAF8';
const MUTED = '#7A7068';
const BORDER = '#E8E4DC';

// ── Icônes ligne (SVG sobres) ───────────────────────────────────────────────────
function Icon({ path, size = 24 }: { path: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">{path}</svg>
  );
}
const IconCheck = <><path d="M20 6 9 17l-5-5" /></>;
const IconPin = <><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>;
const IconPhone = <><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2 4.2 2 2 0 0 1 4 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.6a16 16 0 0 0 6 6l1.1-1.1a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" /></>;
const IconMail = <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m2 7 10 6 10-6" /></>;
const IconUsers = <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" /></>;

// Bénéfices du crédit d'impôt listés sur la vitrine. Aucun chiffre de tarif :
// la règle produit veut que le prix n'apparaisse qu'à l'écran d'estimation.
const creditPoints = [
  'Vous ne réglez que la moitié, dès la première intervention',
  'Valable même si vous n’êtes pas imposable',
  'Ménage régulier, grand ménage, vitres, sols et textiles chez vous',
  'Une inscription unique, puis plus aucune démarche',
  'Attestation fiscale annuelle fournie',
];

// Les clients réguliers d'abord : c'est l'activité que l'entreprise veut
// développer (29/12/2026). Les autres métiers restent dans le pied de page.
const sectors = [
  { title: 'Bureaux et entreprises', href: '/nettoyage-bureaux-lyon', img: '/photos/secteurs/bureaux.jpg', alt: 'Plateau de bureaux lumineux', text: "Entretien de vos locaux tôt le matin ou après la fermeture, au rythme convenu : sols, sanitaires, cuisine, poubelles, vitrages." },
  { title: 'Écoles et crèches', href: '/nettoyage-ecole-creche-lyon', img: '/photos/secteurs/ecole.jpg', alt: 'Salle de classe rangée, tables alignées', text: "Classes, dortoirs, sanitaires et cantine remis en état hors présence des enfants, avec des produits adaptés aux tout-petits." },
  { title: 'Salles de sport', href: '/nettoyage-salle-de-sport-lyon', img: '/photos/secteurs/salle-de-sport.jpg', alt: 'Salle de sport lumineuse avec appareils', text: "Vestiaires, douches, plateaux et machines : un entretien quotidien calé sur vos horaires, sans gêner vos adhérents." },
  { title: 'Copropriétés', href: '/nettoyage-copropriete-lyon', img: '/photos/secteurs/copropriete-hall.jpg', alt: 'Hall d’immeuble avec ascenseurs et sol en marbre', text: "Halls, escaliers, ascenseurs et locaux poubelles. Chaque passage est photographié : la preuve est faite pour le syndic." },
  { title: 'Conciergeries et Airbnb', href: '/menage-airbnb-lyon', img: '/photos/airbnb/salon-lumineux.jpg', alt: 'Salon d’un logement en location courte durée', text: "Ménage entre voyageurs planifié depuis votre calendrier, linge et consommables, photos et rapport après chaque départ." },
  { title: 'Hôtels et résidences', href: '/nettoyage-hotel-lyon', img: '/photos/secteurs/hotel.jpg', alt: 'Chambre d’hôtel préparée', text: "Chambres, parties communes et résidences seniors, avec la cadence et la discrétion qu'exige l'accueil du public." },
];

// Trois portes d'entrée en haut de page : l'accueil parlait à tout le monde à
// la fois (hôtels, EHPAD, conciergeries, particuliers), personne ne s'y
// reconnaissait. Chaque profil mène à SA page, avec SON argumentaire.
const profils = [
  { titre: 'Entreprise ou établissement', href: '/entreprise-nettoyage-lyon' },
  { titre: 'Conciergerie ou propriétaire Airbnb', href: '/menage-airbnb-lyon' },
  { titre: 'Particulier', href: '/menage-domicile-lyon' },
];

// Ce que la plateforme montre de chaque ménage : le vrai avantage, jusqu'ici
// résumé en « suivi digital » et caché dans la FAQ.
const plateforme = [
  { icon: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /><path d="m9 15 2 2 4-4" /></>,
    title: 'Planifié tout seul', text: 'Votre calendrier Airbnb, Booking ou votre logiciel de gestion est synchronisé : chaque départ de voyageur crée son ménage, sans message de votre part.' },
  { icon: <><rect x="3" y="5" width="18" height="15" rx="2" /><circle cx="12" cy="12.5" r="3.5" /><path d="M8 5l1.5-2h5L16 5" /></>,
    title: 'Photos après chaque passage', text: 'L’intervenant photographie le logement terminé. Vous les retrouvez dans votre espace, sans vous déplacer.' },
  { icon: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h4" /></>,
    title: 'Rapport d’état', text: 'Consommables à prévoir, dégât constaté, objet oublié par un voyageur : c’est signalé le jour même.' },
  { icon: <><path d="M20 7H4l1.5 12a2 2 0 0 0 2 1.7h9a2 2 0 0 0 2-1.7Z" /><path d="M9 7V5a3 3 0 0 1 6 0v2" /></>,
    title: 'Linge et consommables', text: 'Fournis et suivis si vous le souhaitez : draps, serviettes, produits d’accueil, au rythme de vos séjours.' },
];

const steps = [
  { n: '01', title: 'Nous visitons vos locaux', text: 'Un échange par téléphone, puis une visite si nécessaire : surfaces, horaires, points sensibles. Le devis écrit suit sous 24h.' },
  { n: '02', title: 'Une équipe attitrée démarre', text: 'Les mêmes intervenants à chaque passage, avec les consignes de votre site. En cas d’absence, un remplaçant prend le relais.' },
  { n: '03', title: 'Vous suivez chaque passage', text: 'Heure, photos et remarques de chaque intervention dans votre espace en ligne. Un point ne va pas ? Nous repassons sous 48h.' },
];

// Les trois premières répondent comme un assistant IA a besoin qu'on lui
// réponde : qui, quoi, où — en faits nets, sans prix (cf. devis en ligne).
const faq = [
  { q: 'Qui est MonCleanerPro ?', a: `MonCleanerPro est une société de nettoyage professionnel basée à Lyon depuis ${SINCE}. Nous intervenons pour les conciergeries et propriétaires Airbnb, les hôtels et EHPAD, les entreprises, les chantiers et les particuliers, à Lyon, dans toute la métropole et le Rhône.` },
  { q: 'Faites-vous le ménage Airbnb entre deux voyageurs ?', a: "Oui. Nous synchronisons votre calendrier (Airbnb, Booking ou votre logiciel de gestion) pour planifier chaque ménage automatiquement après le départ, avec check-list, photos et rapport d’état à chaque passage. Le linge et les consommables peuvent être fournis." },
  { q: 'Le ménage à domicile ouvre-t-il droit au crédit d’impôt ?', a: "Oui, pour les particuliers : le ménage à domicile relève des services à la personne, avec l’avance immédiate gérée par Interservices, la coopérative de services à la personne qui facture nos prestations à domicile : une fois inscrit chez eux, vous ne réglez que la moitié au moment de la prestation. Les locations touristiques et les locaux professionnels n’y ouvrent pas droit." },
  { q: 'Sous combien de temps ai-je mon devis ?', a: "Sous 24h, par écrit. Pour des locaux professionnels, nous proposons une visite avant de chiffrer. Une estimation en ligne est aussi disponible pour le ménage des logements." },
  { q: 'Proposez-vous des contrats d’entretien réguliers ?', a: "Oui, c’est l’essentiel de notre activité : bureaux, écoles et crèches, salles de sport, copropriétés, commerces, avec la fréquence de votre choix et une équipe attitrée." },
  { q: 'Quelle est votre zone d’intervention ?', a: "Lyon, Villeurbanne et l’ensemble de la métropole lyonnaise, plus une large partie du Rhône-Alpes. Vérifiez votre zone au moment du devis." },
  { q: 'Vos intervenants sont-ils déclarés et assurés ?', a: "Oui. Nos intervenants sont déclarés, formés et travaillent avec une liste de contrôle par site. Chaque passage est enregistré avec son heure et des photos." },
];

// ── Données structurées (SEO) ───────────────────────────────────────────────────
const jsonLdBusiness = {
  '@context': 'https://schema.org', '@type': 'CleaningService', '@id': ENTITY_ID,
  name: 'MonCleanerPro', description: DESC, url: 'https://moncleanerpro.fr',
  telephone: '+33783431700', email: EMAIL,
  image: 'https://moncleanerpro.fr/og-image.png', logo: 'https://moncleanerpro.fr/icon-512.png',
  priceRange: '€€',
  // SERVED_CITIES est déjà dédupliqué et inclut Villeurbanne (page fin de chantier).
  areaServed: [
    ...SERVED_CITIES.map(name => ({ '@type': 'City', name })),
    { '@type': 'AdministrativeArea', name: 'Métropole de Lyon' }, { '@type': 'AdministrativeArea', name: 'Rhône-Alpes' },
  ],
  address: { '@type': 'PostalAddress', addressLocality: 'Lyon', addressRegion: 'Auvergne-Rhône-Alpes', addressCountry: 'FR' },
  // Rattache le site à la fiche Google Business. C'est ce lien qui permet à
  // Google de traiter les deux comme une seule entité — et donc de faire
  // remonter la fiche (avis, horaires, itinéraire) sur les requêtes de marque.
  // À NE PAS confondre avec un balisage d'avis : la note reste sur la fiche,
  // jamais dans le JSON-LD du site (voir le rappel dans lib/proof.ts).
  sameAs: PROFILES,
  foundingDate: String(SINCE),
  // Horaires réels de joignabilité, pas d'ouverture d'un local : l'activité
  // s'exerce chez le client. Déclarer un showroom qui n'existe pas est le
  // meilleur moyen de récolter un avis négatif sur une porte fermée.
  openingHoursSpecification: [
    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '19:00' },
    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Saturday'], opens: '09:00', closes: '17:00' },
  ],
  serviceType: ['Nettoyage hôtelier', 'Nettoyage EHPAD', 'Ménage Airbnb et conciergerie', 'Grand ménage', 'Nettoyage de fin de chantier', 'Nettoyage de bureaux', 'Nettoyage de copropriété', 'Nettoyage de vitres'],
};
const jsonLdFaq = {
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
};
const jsonLdOrg = {
  // Même @id que le CleaningService : une seule entreprise, deux descriptions.
  '@context': 'https://schema.org', '@type': 'Organization', '@id': ENTITY_ID,
  name: 'MonCleanerPro', url: 'https://moncleanerpro.fr',
  logo: 'https://moncleanerpro.fr/icon-512.png',
  image: 'https://moncleanerpro.fr/og-image.png',
  email: EMAIL,
  contactPoint: [{ '@type': 'ContactPoint', telephone: '+33783431700', contactType: 'customer service', areaServed: 'FR', availableLanguage: 'French' }],
  sameAs: PROFILES,
  foundingDate: String(SINCE),
};
const jsonLdWebsite = {
  '@context': 'https://schema.org', '@type': 'WebSite',
  name: 'MonCleanerPro', url: 'https://moncleanerpro.fr',
  inLanguage: 'fr-FR', publisher: { '@id': ENTITY_ID },
};

// ── Styles d'animation/finitions (scopés « mcp- », injectés en SSR) ──────────────
const STYLES = `
.mcp-js [data-reveal]{opacity:0;transform:translateY(30px);transition:opacity .8s cubic-bezier(.16,.84,.24,1),transform .8s cubic-bezier(.16,.84,.24,1);will-change:opacity,transform}
.mcp-js [data-reveal].mcp-in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.mcp-js [data-reveal]{opacity:1!important;transform:none!important;transition:none}}
#mcp-header{transition:box-shadow .3s ease,background-color .3s ease}
#mcp-header.mcp-scrolled{box-shadow:0 8px 30px rgba(26,26,26,.07)}
.mcp-card{transition:transform .35s cubic-bezier(.16,.84,.24,1),box-shadow .35s ease,border-color .35s ease}
.mcp-card:hover{transform:translateY(-5px);box-shadow:0 22px 45px -20px rgba(26,26,26,.28);border-color:rgba(201,168,76,.55)}
.mcp-btn{transition:transform .2s ease,box-shadow .25s ease,opacity .2s ease}
.mcp-btn:hover{transform:translateY(-2px)}
.mcp-btn-gold:hover{box-shadow:0 14px 30px -10px rgba(201,168,76,.75)}
.mcp-link{transition:color .2s ease,opacity .2s ease}
.mcp-gold-grad{background:linear-gradient(100deg,#E7C868,#C9A84C 55%,#A8873B);-webkit-background-clip:text;background-clip:text;color:transparent}
.mcp-hero{position:relative;overflow:hidden}
.mcp-glow{position:absolute;border-radius:9999px;filter:blur(72px);opacity:.5;pointer-events:none}
.mcp-glow-1{width:540px;height:540px;background:radial-gradient(circle,rgba(201,168,76,.45),transparent 65%);top:-170px;right:-130px;animation:mcpFloat 15s ease-in-out infinite}
.mcp-glow-2{width:440px;height:440px;background:radial-gradient(circle,rgba(201,168,76,.20),transparent 65%);bottom:-170px;left:-110px;animation:mcpFloat 19s ease-in-out infinite reverse}
@keyframes mcpFloat{0%,100%{transform:translate(0,0)}50%{transform:translate(34px,28px)}}
.mcp-js .mcp-rise{opacity:0;transform:translateY(24px);animation:mcpRise .9s cubic-bezier(.16,.84,.24,1) forwards}
@keyframes mcpRise{to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.mcp-glow{animation:none}.mcp-js .mcp-rise{opacity:1;transform:none;animation:none}}
@media (min-width:1024px){.mcp-hero-grid{grid-template-columns:1.15fr .85fr}}
details.mcp-faq summary::-webkit-details-marker{display:none}
.mcp-chip{transition:transform .35s cubic-bezier(.16,.84,.24,1),box-shadow .35s ease}
.mcp-chip:hover{transform:translateY(-3px);box-shadow:0 14px 30px -16px rgba(26,26,26,.25)}
`;

function Btn({ href, children, variant = 'gold', external = false }: {
  href: string; children: React.ReactNode; variant?: 'gold' | 'outline' | 'dark'; external?: boolean;
}) {
  const cls = 'mcp-btn inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold'
    + (variant === 'gold' ? ' mcp-btn-gold' : '');
  const styles: React.CSSProperties =
    variant === 'gold' ? { backgroundColor: GOLD, color: INK }
    : variant === 'dark' ? { backgroundColor: INK, color: '#FFFFFF' }
    : { backgroundColor: 'transparent', color: INK, border: `1px solid ${BORDER}` };
  return (
    <a href={href} className={cls} style={styles} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {children}
    </a>
  );
}

export default function VitrinePage() {
  return (
    <main style={{ backgroundColor: CREAM, color: INK }}>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBusiness) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdFaq).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdOrg).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdWebsite).replace(/</g, '\\u003c') }} />
      <Motion />

      {/* ── NAV ───────────────────────────────────────────────────────────── */}
      <header id="mcp-header" className="sticky top-0 z-40 border-b" style={{ backgroundColor: 'rgba(250,250,248,0.82)', borderColor: BORDER, backdropFilter: 'saturate(180%) blur(10px)' }}>
        <div className="max-w-7xl mx-auto px-5 h-16 flex items-center justify-between">
          <a href="#top" className="flex items-center gap-2.5 shrink-0">
            <Image src="/logo-mark.png" alt="MonCleanerPro" width={34} height={34} style={{ width: 34, height: 34, borderRadius: 8 }} />
            <span className="font-bold text-[15px]" style={{ letterSpacing: '-0.01em' }}>MonCleaner<span style={{ color: GOLD }}>Pro</span></span>
          </a>
          <nav className="hidden md:flex items-center gap-7 text-sm" style={{ color: MUTED }}>
            <a href="#secteurs" className="mcp-link hover:opacity-70">Secteurs</a>
            <a href="#plateforme" className="mcp-link hover:opacity-70">Suivi en ligne</a>
            <a href="#process" className="mcp-link hover:opacity-70">Méthode</a>
            <a href="#avis" className="mcp-link hover:opacity-70">Avis</a>
            <Link href="/blog" className="mcp-link hover:opacity-70">Blog</Link>
            <a href="#faq" className="mcp-link hover:opacity-70">FAQ</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <a href={`${APP_URL}/login`} target="_blank" rel="noopener noreferrer"
              className="mcp-btn hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border"
              style={{ borderColor: BORDER, color: INK }}>Espace client</a>
            <Link href="/devis-en-ligne#depuis=accueil" className="mcp-btn mcp-btn-gold inline-flex items-center px-4 py-2 rounded-xl text-sm font-semibold" style={{ backgroundColor: GOLD, color: INK }}>Devis gratuit</Link>
          </div>
        </div>
      </header>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section id="top" className="mcp-hero" style={{ backgroundColor: VOID, color: '#FFFFFF' }}>
        <div className="relative max-w-7xl mx-auto px-5 py-24 md:py-28 grid mcp-hero-grid gap-12 items-center">
          <div className="max-w-3xl">
            <div className="mcp-rise inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium mb-7" style={{ animationDelay: '0ms', backgroundColor: 'rgba(201,168,76,0.12)', color: GOLD, border: '1px solid rgba(201,168,76,0.25)' }}>
              <span style={{ color: GOLD }}><Icon path={IconPin} size={14} /></span> Lyon &amp; Rhône-Alpes
            </div>
            <h1 className="text-4xl md:text-6xl font-bold leading-[1.05]" style={{ letterSpacing: '-0.02em' }}>
              Votre société de nettoyage à Lyon<br />
              <span style={{ color: GOLD }}>qui tient ses promesses.</span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed" style={{ color: '#B8B2A8' }}>
              Entretien régulier de bureaux, d’écoles, de salles de sport et de copropriétés,
              ménage des locations courte durée. Les mêmes intervenants à chaque passage,
              et des photos de chaque intervention à consulter dans votre espace.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Btn href="/devis-en-ligne#depuis=accueil" variant="gold">Demander un devis gratuit</Btn>
              <a href={PHONE_HREF} className="mcp-btn inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold" style={{ backgroundColor: 'transparent', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.22)' }}>
                <Icon path={IconPhone} size={18} /> {PHONE}
              </a>
            </div>
            {/* La note Google, argument le plus fort, à côté du bouton de devis —
                elle n'apparaissait qu'en bas de page. */}
            <div className="mcp-rise mt-7" style={{ animationDelay: '300ms' }}><ReviewsInline tone="dark" /></div>
            <div className="mcp-rise mt-10" style={{ animationDelay: '360ms' }}>
              <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: '#8A857C' }}>Vous êtes</p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {profils.map(pr => (
                  <Link key={pr.href} href={pr.href}
                    className="mcp-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold"
                    style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.16)' }}>
                    {pr.titre} <span aria-hidden style={{ color: GOLD }}>→</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
          {/* Vraies photos, prises par nos intervenants à la fin d'un passage.
              Pas de banque d'images : un visiteur reconnaît tout de suite une
              photo de stock, et c'est ce qui donne l'impression d'un site « modèle ». */}
          <figure className="mcp-rise hidden lg:block" style={{ animationDelay: '200ms' }}>
            <div className="grid grid-cols-2 gap-3">
              <div className="relative overflow-hidden rounded-2xl col-span-2" style={{ aspectRatio: '16 / 10' }}>
                <Image src="/photos/airbnb/salon-lumineux.jpg" alt="Salon remis en ordre après le passage de notre intervenante" fill sizes="(min-width: 1024px) 480px, 0px" style={{ objectFit: 'cover' }} />
              </div>
              <div className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: '1 / 1' }}>
                <Image src="/photos/airbnb/cuisine-ilot.jpg" alt="Cuisine nettoyée, plan de travail dégagé" fill sizes="(min-width: 1024px) 240px, 0px" style={{ objectFit: 'cover' }} />
              </div>
              <div className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: '1 / 1' }}>
                <Image src="/photos/airbnb/chambre-serviettes.jpg" alt="Chambre préparée avec linge propre" fill sizes="(min-width: 1024px) 240px, 0px" style={{ objectFit: 'cover' }} />
              </div>
            </div>
            <figcaption className="mt-3 text-xs" style={{ color: '#8A857C' }}>Photos prises par nos intervenants à la fin de leur passage.</figcaption>
          </figure>
        </div>
      </section>

      {/* ── CHIFFRES CLÉS ─────────────────────────────────────────────────── */}
      <section style={{ backgroundColor: INK, color: '#FFFFFF' }}>
        <div className="max-w-7xl mx-auto px-5 py-10 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {CHIFFRES.map((c, i) => (
            <div key={c.libelle} data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
              <p className="text-3xl md:text-4xl font-bold" {...(c.anime ? { 'data-count': c.valeur } : {})} style={{ color: GOLD, letterSpacing: '-0.02em' }}>{c.valeur}</p>
              <p className="mt-1 text-sm" style={{ color: '#B8B2A8' }}>{c.libelle}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── SECTEURS ──────────────────────────────────────────────────────── */}
      <section id="secteurs" className="max-w-7xl mx-auto px-5 py-20 md:py-28">
        <div data-reveal>
          <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: GOLD_TXT }}>Nos secteurs</p>
          <h2 className="mt-3 text-3xl md:text-4xl font-bold" style={{ letterSpacing: '-0.02em' }}>Des locaux entretenus, semaine après semaine</h2>
          <p className="mt-4 max-w-2xl" style={{ color: MUTED }}>
            Chaque type de lieu a ses horaires, ses contraintes et ses points sensibles.
            Nous organisons l’entretien autour des vôtres.
          </p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {sectors.map((s, i) => (
            <a key={s.title} href={s.href} data-reveal className="mcp-card block overflow-hidden rounded-2xl border" style={{ backgroundColor: '#FFFFFF', borderColor: BORDER, transitionDelay: `${i * 70}ms` }}>
              <div className="relative" style={{ aspectRatio: '16 / 10' }}>
                <Image src={s.img} alt={s.alt} fill sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" style={{ objectFit: 'cover' }} />
              </div>
              <div className="p-7">
                <h3 className="text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: MUTED }}>{s.text}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: GOLD_TXT }}>En savoir plus <span aria-hidden>→</span></span>
              </div>
            </a>
          ))}
        </div>
        <p className="mt-6" style={{ color: MUTED }}>
          Vos travaux se terminent ? Découvrez ce que couvre la <Link href="/nettoyage-fin-de-chantier-lyon" className="underline underline-offset-2" style={{ color: INK }}>remise en état de fin de chantier</Link> avant la remise des clés.
        </p>
      </section>

      {/* ── PLATEFORME : ce que voit le client de chaque ménage ───────────────
          L'avantage qui distingue MonCleanerPro, surtout pour une conciergerie.
          Il se résumait à « suivi digital » ; ici il se montre point par point. */}
      <section id="plateforme" style={{ backgroundColor: VOID, color: '#FFFFFF' }}>
        <div className="max-w-7xl mx-auto px-5 py-20 md:py-28 grid lg:grid-cols-[0.9fr_1.1fr] gap-14 items-center">
          <div data-reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: GOLD }}>Suivi en ligne</p>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold" style={{ letterSpacing: '-0.02em' }}>
              Chaque passage, vérifiable depuis votre téléphone
            </h2>
            <p className="mt-4" style={{ color: '#B8B2A8' }}>
              Vous n’avez pas besoin de passer vérifier. L’heure, les photos et les remarques
              de chaque intervention sont consignées dans votre espace client, que vous gériez
              des bureaux, une copropriété ou des logements en location.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-2 max-w-sm" aria-label="Exemples de photos de fin de passage">
              {['four-nettoye', 'coin-repas', 'salon-vert'].map(n => (
                <div key={n} className="relative overflow-hidden rounded-lg" style={{ aspectRatio: '1 / 1', border: '1px solid rgba(255,255,255,0.12)' }}>
                  <Image src={`/photos/airbnb/${n}.jpg`} alt="Photo de fin de passage, telle que le client la reçoit" fill sizes="120px" style={{ objectFit: 'cover' }} />
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs" style={{ color: '#8A857C' }}>Ce que reçoit le client après un passage.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Btn href="#devis" variant="gold">Demander un devis</Btn>
              <Link href="/menage-airbnb-lyon" className="mcp-btn inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold" style={{ color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.22)' }}>
                Conciergeries et Airbnb
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
              <p className="text-sm" style={{ color: '#B8B2A8' }}>Déjà client ? Suivez vos passages dans l’application.</p>
              <BoutonGooglePlay />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {plateforme.map((f, i) => (
              <div key={f.title} data-reveal className="rounded-2xl p-6" style={{ backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.10)', transitionDelay: `${i * 70}ms` }}>
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: 'rgba(201,168,76,0.14)', color: GOLD }}>
                  <Icon path={f.icon} size={22} />
                </div>
                <h3 className="font-bold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: '#B8B2A8' }}>{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── QUI NOUS SOMMES ─────────────────────────────────────────────────
          Le côté humain : une équipe locale, des gens qui reviennent. Écrit en
          « nous », jamais au nom d'une seule personne. */}
      <section id="equipe" style={{ backgroundColor: CREAM }}>
        <div className="max-w-7xl mx-auto px-5 py-20 md:py-28 grid lg:grid-cols-2 gap-14 items-center">
          <div data-reveal className="grid grid-cols-3 gap-3 order-2 lg:order-1">
            {[
              { src: '/photos/airbnb/chambre-lit-fait.jpg', alt: 'Lit fait au carré avec linge blanc' },
              { src: '/photos/airbnb/salle-de-bain.jpg', alt: 'Salle de bain nettoyée et séchée' },
              { src: '/photos/airbnb/refrigerateur-nettoye.jpg', alt: 'Réfrigérateur vidé et nettoyé' },
            ].map((ph, i) => (
              <div key={ph.src} className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: '3 / 4', marginTop: i === 1 ? 28 : 0 }}>
                <Image src={ph.src} alt={ph.alt} fill sizes="(min-width: 1024px) 200px, 33vw" style={{ objectFit: 'cover' }} />
              </div>
            ))}
          </div>
          <div data-reveal className="order-1 lg:order-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: GOLD_TXT }}>Qui nous sommes</p>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold" style={{ letterSpacing: '-0.02em' }}>Une équipe lyonnaise, les mêmes personnes à chaque passage</h2>
            <div className="mt-5 space-y-4 leading-relaxed" style={{ color: '#4A443D' }}>
              <p>
                MonCleanerPro est né à Lyon en {SINCE}. Nous sommes une équipe d’intervenants
                déclarés, formés chez nous, et nous travaillons dans la durée avec la plupart
                de nos clients.
              </p>
              <p>
                Chez vous, ce sont les mêmes personnes qui reviennent : elles connaissent vos
                locaux, vos horaires et vos petites consignes. Quand l’une d’elles est absente,
                c’est nous qui organisons le remplacement, pas vous.
              </p>
              <p>
                Et si quelque chose ne va pas, vous avez un interlocuteur direct, qui répond
                au téléphone.
              </p>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Btn href={PHONE_HREF} variant="dark"><Icon path={IconPhone} size={18} /> Nous appeler</Btn>
              <Btn href="#avis" variant="outline">Ce que disent nos clients</Btn>
            </div>
          </div>
        </div>
      </section>

      {/* ── AVIS CLIENTS : les vrais, ceux de la fiche Google ─────────────────
          Placés tôt : ils répondent à « est-ce qu'on peut leur faire
          confiance ? » avant qu'on demande quoi que ce soit au visiteur. */}
      <section id="avis" style={{ backgroundColor: '#FFFFFF', borderBottom: `1px solid ${BORDER}` }}>
        <div className="max-w-7xl mx-auto px-5 py-20 md:py-28">
          <div data-reveal className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: GOLD_TXT }}>Avis Google vérifiés</p>
              <h2 className="mt-3 text-3xl md:text-4xl font-bold" style={{ letterSpacing: '-0.02em' }}>Ce que disent nos clients</h2>
              <div className="mt-4"><ReviewsInline /></div>
            </div>
            <Btn href={REVIEWS.url} variant="outline" external>Lire tous les avis sur Google</Btn>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {AVIS_CHOISIS.map((t, i) => (
              <figure key={t.nom} data-reveal className="mcp-card rounded-2xl p-7 flex flex-col" style={{ backgroundColor: CREAM, border: `1px solid ${BORDER}`, transitionDelay: `${(i % 3) * 90}ms` }}>
                <div className="flex gap-1 mb-4" style={{ color: GOLD }} role="img" aria-label="5 étoiles sur 5">
                  {[0, 1, 2, 3, 4].map(k => (
                    <svg key={k} width={16} height={16} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 2.9 6.3 6.8.7-5 4.6 1.4 6.7L12 17.8 5.9 20.9l1.4-6.7-5-4.6 6.8-.7Z" /></svg>
                  ))}
                </div>
                <blockquote className="text-sm leading-relaxed flex-1" style={{ color: INK }}>« {t.texte} »</blockquote>
                <figcaption className="mt-5 text-sm">
                  <span className="font-bold">{t.nom}</span>
                  <span style={{ color: MUTED }}> · {t.contexte}</span>
                  <span className="block text-xs mt-0.5" style={{ color: MUTED }}>Avis Google · {t.date}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          {/* Lien interne vers la page avis : elle porte la requête « société de
              nettoyage lyon avis », que l'accueil captait jusqu'ici par défaut. */}
          <p data-reveal className="mt-8 text-sm" style={{ color: MUTED }}>
            D’où viennent ces avis et comment les lire :{' '}
            <Link href="/avis-moncleanerpro" className="font-semibold underline" style={{ color: INK }}>tous nos avis clients expliqués</Link>
          </p>
        </div>
      </section>

      {/* ── DEMANDE DE DEVIS, DANS LA PAGE ────────────────────────────────────
          Remontée juste après les avis : le visiteur vient de lire les preuves,
          c'est le moment de lui proposer d'agir. Elle était tout en bas, après le
          bloc contact. Même formulaire, même table, même écran admin que les
          pages SEO. */}
      <TrustBar withReviews={false} />
      <section id="devis" aria-label="Demander un devis" style={{ backgroundColor: '#FFFFFF', borderBottom: `1px solid ${BORDER}` }}>
        <div className="max-w-5xl mx-auto px-5 py-14 md:py-16">
          <div data-reveal className="max-w-2xl mx-auto">
            <QuickQuote service="nettoyage professionnel" slug="accueil" />
          </div>
        </div>
      </section>

      {/* ── CRÉDIT D'IMPÔT ────────────────────────────────────────────────────
          Ne s'adresse QU'aux particuliers chez eux : un meublé touristique et un
          local professionnel n'ouvrent aucun droit. Le bloc le dit noir sur
          blanc — une conciergerie qui croit y avoir droit se retourne contre
          nous, et la nuance ne coûte qu'une ligne.
          Aucun tarif ici : le chiffrage reste à l'écran d'estimation. */}
      <section id="credit-impot" style={{ backgroundColor: CREAM, borderTop: `1px solid ${BORDER}` }}>
        <div className="max-w-7xl mx-auto px-5 py-20 md:py-28 grid lg:grid-cols-2 gap-14 items-center">
          <div data-reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: GOLD_TXT }}>Particuliers</p>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold" style={{ letterSpacing: '-0.02em' }}>
              La moitié de votre ménage prise en charge par l’État
            </h2>
            <p className="mt-4" style={{ color: MUTED }}>
              L’entretien de votre domicile ouvre droit au crédit d’impôt services à la personne.
              Grâce à l’avance immédiate de l’URSSAF, gérée par Interservices — la coopérative de
              services à la personne qui facture nos prestations à domicile —, cette moitié n’est pas
              à avancer : une fois inscrit chez eux, elle est déduite de ce que vous réglez. Les foyers non imposables
              y ont droit aussi — c’est un crédit d’impôt, pas une réduction.
            </p>
            <ul className="mt-7 space-y-3">
              {creditPoints.map(t => (
                <li key={t} className="flex gap-3 text-sm">
                  <span className="mt-0.5 flex-shrink-0" style={{ color: GOLD }}><Icon path={IconCheck} size={18} /></span>
                  <span style={{ color: INK }}>{t}</span>
                </li>
              ))}
            </ul>
            <div className="mt-9 flex flex-wrap gap-3">
              <Btn href="/devis-en-ligne#depuis=accueil" variant="gold">Estimer avec le crédit d’impôt</Btn>
              <Btn href="/credit-impot-menage-domicile" variant="outline">Comment ça marche</Btn>
            </div>
            <p className="mt-6 text-sm" style={{ color: MUTED }}>
              Pour un appartement, dites-nous quelles pièces sont occupées :{' '}
              <Link href="/nettoyage-appartement-lyon" className="underline underline-offset-2" style={{ color: INK }}>nettoyage d’appartement à Lyon</Link>.
              Pour une maison, précisez les étages et les escaliers :{' '}
              <Link href="/nettoyage-maison-lyon" className="underline underline-offset-2" style={{ color: INK }}>nettoyage de maison à Lyon</Link>.
            </p>
          </div>
          <div data-reveal className="rounded-2xl border p-9 md:p-11" style={{ backgroundColor: '#FFFFFF', borderColor: BORDER }}>
            <p className="text-6xl md:text-7xl font-bold" style={{ color: '#A8873B', letterSpacing: '-0.03em' }}>50 %</p>
            <p className="mt-3 text-lg font-bold" style={{ color: INK }}>pris en charge, déduits immédiatement</p>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: MUTED }}>
              Dans la limite de 12 000 € de dépenses par an et par foyer fiscal, majorée de 1 500 €
              par enfant à charge ou par personne de plus de 65 ans au foyer.
            </p>
            <div className="mt-7 pt-7 border-t" style={{ borderColor: BORDER }}>
              <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: MUTED }}>Ce qui n’y ouvre pas droit</p>
              <p className="mt-3 text-sm leading-relaxed" style={{ color: MUTED }}>
                Le ménage d’une location Airbnb ou d’un meublé touristique, et le nettoyage de locaux
                professionnels : ce sont des activités, pas un domicile. Ces prestations restent
                facturées normalement.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── COMMENT ÇA MARCHE ─────────────────────────────────────────────── */}
      <section id="process" className="max-w-7xl mx-auto px-5 py-20 md:py-28">
        <div data-reveal>
          <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: GOLD_TXT }}>Méthode</p>
          <h2 className="mt-3 text-3xl md:text-4xl font-bold" style={{ letterSpacing: '-0.02em' }}>Comment nous travaillons</h2>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.n} data-reveal className="mcp-card rounded-2xl border p-7" style={{ backgroundColor: '#FFFFFF', borderColor: BORDER, transitionDelay: `${i * 90}ms` }}>
              <p className="text-4xl font-bold" style={{ color: 'rgba(201,168,76,0.35)', letterSpacing: '-0.02em' }}>{s.n}</p>
              <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: MUTED }}>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────────────────── */}
      <section id="faq" className="max-w-7xl mx-auto px-5 py-20 md:py-28">
        <div className="grid lg:grid-cols-[0.8fr_1.2fr] gap-12">
          <div data-reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: GOLD_TXT }}>Questions fréquentes</p>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold" style={{ letterSpacing: '-0.02em' }}>Tout ce qu’il faut savoir</h2>
            <p className="mt-4" style={{ color: MUTED }}>Une autre question ? Appelez-nous, on répond vite.</p>
            <div className="mt-6"><Btn href={PHONE_HREF} variant="outline"><Icon path={IconPhone} size={18} /> {PHONE}</Btn></div>
          </div>
          <div data-reveal>
            {faq.map(f => (
              <details key={f.q} className="mcp-faq group py-5 border-b" style={{ borderColor: BORDER }}>
                <summary className="flex items-center justify-between cursor-pointer list-none font-semibold">
                  {f.q}
                  <span className="ml-4 shrink-0 transition-transform group-open:rotate-45" style={{ color: GOLD }}><Icon path={<><path d="M12 5v14M5 12h14" /></>} size={20} /></span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: MUTED }}>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA CONTACT ───────────────────────────────────────────────────── */}
      <section id="contact" style={{ backgroundColor: VOID, color: '#FFFFFF' }}>
        <div className="max-w-7xl mx-auto px-5 py-20 md:py-24 text-center">
          <h2 data-reveal className="text-3xl md:text-5xl font-bold" style={{ letterSpacing: '-0.02em' }}>Prêt à confier votre nettoyage ?</h2>
          <p data-reveal className="mt-5 max-w-xl mx-auto text-lg" style={{ color: '#B8B2A8' }}>
            Recevez un devis gratuit et transparent sous 24h, sans engagement.
          </p>
          <div data-reveal className="mt-9 flex flex-wrap justify-center gap-3">
            <Btn href="/devis-en-ligne#depuis=accueil" variant="gold">Demander un devis gratuit</Btn>
            <a href={`${APP_URL}/login`} target="_blank" rel="noopener noreferrer" className="mcp-btn inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold" style={{ backgroundColor: 'transparent', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.22)' }}>
              <Icon path={IconUsers} size={18} /> Accéder à mon espace
            </a>
          </div>
          <div data-reveal className="mt-10 flex flex-wrap justify-center gap-x-10 gap-y-3 text-sm" style={{ color: '#B8B2A8' }}>
            <a href={PHONE_HREF} className="mcp-link inline-flex items-center gap-2 hover:opacity-80"><span style={{ color: GOLD }}><Icon path={IconPhone} size={16} /></span> {PHONE}</a>
            <a href={`mailto:${EMAIL}`} className="mcp-link inline-flex items-center gap-2 hover:opacity-80"><span style={{ color: GOLD }}><Icon path={IconMail} size={16} /></span> {EMAIL}</a>
          </div>
        </div>
      </section>

      {/* ── FOOTER ────────────────────────────────────────────────────────── */}
      <footer style={{ backgroundColor: INK, color: '#B8B2A8' }}>
        <PlanDuSite />

        <div className="max-w-7xl mx-auto px-5 py-12 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <Image src="/logo-mark.png" alt="MonCleanerPro" width={38} height={38} style={{ width: 38, height: 38, borderRadius: 9 }} />
            <div>
              <p className="font-bold text-[15px]" style={{ color: '#FFFFFF' }}>MonCleaner<span style={{ color: GOLD }}>Pro</span></p>
              <p className="text-xs">Nettoyage professionnel · Lyon &amp; Rhône-Alpes</p>
            </div>
          </div>
          <BoutonGooglePlay />
          <div className="flex flex-wrap items-center gap-x-7 gap-y-2 text-sm">
            <a href="#secteurs" className="mcp-link hover:opacity-80">Secteurs</a>
            <Link href="/avis-moncleanerpro" className="mcp-link hover:opacity-80">Avis clients</Link>
            <Link href="/blog" className="mcp-link hover:opacity-80">Blog</Link>
            <Link href="/devis-en-ligne#depuis=accueil" className="mcp-link hover:opacity-80">Devis gratuit</Link>
            <a href={`${APP_URL}/login`} target="_blank" rel="noopener noreferrer" className="mcp-link hover:opacity-80">Espace client</a>
          </div>
        </div>
        <div className="border-t" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
          <div className="max-w-7xl mx-auto px-5 py-5 text-xs flex flex-wrap items-center justify-between gap-3">
            <span>MonCleanerPro — depuis {SINCE}. Tous droits réservés.</span>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <Link href="/mentions-legales" className="mcp-link hover:opacity-80">Mentions légales</Link>
              <Link href="/confidentialite" className="mcp-link hover:opacity-80">Confidentialité</Link>
              <CookieSettingsLink className="mcp-link hover:opacity-80" />
              <span>{PHONE} · {EMAIL}</span>
            </div>
          </div>
        </div>
      </footer>

      <FloatingContact />
    </main>
  );
}
