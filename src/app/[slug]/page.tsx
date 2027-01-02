import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Motion from '../accueil/Motion';
import { SEO_PAGES, SEO_SLUGS, getSeoPage, getCityGeo } from '@/lib/seoPages';
import { getBlogPost } from '@/lib/blogPosts';
import TrustBar, { ReviewsInline } from '@/components/TrustBar';
import { SINCE, ENTITY_ID, PROFILES, REVIEWS, AVIS_CHOISIS } from '@/lib/proof';
import CookieSettingsLink from '@/components/CookieSettingsLink';
import QuickQuote from '@/components/QuickQuote';
import FloatingContact from '@/components/FloatingContact';
import PlanDuSite from '@/components/PlanDuSite';
import BoutonGooglePlay from '@/components/BoutonGooglePlay';
import { VITRINE_VIEWPORT } from '@/lib/vitrineViewport';
import type React from 'react';

// Liens internes écrits en Markdown dans les textes ([libellé](/chemin)) → vrais liens.
const LIEN_MD = /\[([^\]]+)\]\((?:https?:\/\/(?:www\.)?moncleanerpro\.fr)?(\/[^)\s]*)\)/g;
function lienDevis(slug: string) {
  return `/devis-en-ligne#depuis=${slug}`;
}

function texteRiche(t: string, slug: string) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of t.matchAll(LIEN_MD)) {
    if (m.index! > last) out.push(t.slice(last, m.index));
    out.push(<Link key={m.index} href={m[2] === '/devis-en-ligne' ? lienDevis(slug) : m[2]} className="underline underline-offset-2">{m[1]}</Link>);
    last = m.index! + m[0].length;
  }
  if (last < t.length) out.push(t.slice(last));
  return out;
}
const texteSimple = (t: string) => t.replace(LIEN_MD, '$1');


// Page publique : zoom autorisé (cf. lib/vitrineViewport.ts).
export const viewport = VITRINE_VIEWPORT;

// Pages d'atterrissage SEO (service × Lyon) — rendu 100 % statique.
// dynamicParams=false : seuls les slugs connus existent, tout le reste → 404
// (les routes statiques comme /admin, /login gardent la priorité).
export const dynamicParams = false;
export function generateStaticParams() {
  return SEO_SLUGS.map(slug => ({ slug }));
}

const APP_URL = 'https://app.moncleanerpro.fr';
const PHONE = '07 83 43 17 00';
const PHONE_HREF = 'tel:+33783431700';
const EMAIL = 'info@moncleanerpro.fr';
// Photo en tête de chaque page. Deux sources :
//  - /photos/airbnb/ : VRAIES photos prises par nos intervenants (logements) ;
//  - /photos/secteurs/ : illustrations libres de droits (docs/photos-secteurs-sources.md).
// Les illustrations ne sont jamais légendées comme nos interventions.
type Couverture = { src: string; alt: string };
const S = (f: string, alt: string): Couverture => ({ src: `/photos/secteurs/${f}.jpg`, alt });
const A = (f: string, alt: string): Couverture => ({ src: `/photos/airbnb/${f}.jpg`, alt });
const BUREAUX = S('bureaux', 'Plateau de bureaux lumineux');
const PAR_SLUG: Record<string, Couverture> = {
  'nettoyage-bureaux-lyon': BUREAUX,
  'prix-nettoyage-bureaux-lyon': BUREAUX,
  'contrat-nettoyage-entreprise-lyon': BUREAUX,
  'entreprise-nettoyage-lyon': S('agent-bureaux', 'Agent d’entretien dans des bureaux'),
  'meilleure-entreprise-nettoyage-lyon': S('vitres', 'Salle de réunion baignée de lumière'),
  'nettoyage-ecole-creche-lyon': S('ecole', 'Salle de classe rangée, tables alignées'),
  'nettoyage-salle-de-sport-lyon': S('salle-de-sport', 'Salle de sport lumineuse avec appareils'),
  'nettoyage-studio-yoga-pilates-lyon': S('salle-de-sport', 'Salle de sport lumineuse'),
  'nettoyage-copropriete-lyon': S('copropriete-hall', 'Hall d’immeuble avec ascenseurs et sol en marbre'),
  'nettoyage-hotel-lyon': S('hotel', 'Chambre d’hôtel préparée'),
  'nettoyage-ehpad-lyon': S('ehpad', 'Résidents d’une résidence seniors autour d’un jeu d’échecs'),
  'nettoyage-commerce-lyon': S('commerce', 'Boutique claire et rangée'),
  'nettoyage-restaurant-lyon': S('restaurant', 'Salle de restaurant dressée'),
  'nettoyage-cabinet-medical-lyon': S('cabinet-medical', 'Salle d’attente d’un cabinet médical'),
  'nettoyage-clinique-lyon': S('cabinet-medical', 'Salle d’attente d’un établissement de santé'),
  'nettoyage-laboratoire-lyon': S('laboratoire', 'Paillasse de laboratoire et appareils'),
  'nettoyage-lyon-gerland': S('laboratoire', 'Paillasse de laboratoire'),
  'nettoyage-vitres-lyon': S('vitres', 'Grandes baies vitrées d’une salle de réunion'),
  'nettoyage-entrepot-lyon': S('entrepot', 'Entrepôt vide au sol propre'),
  'nettoyage-industriel-lyon': S('entrepot', 'Grand local d’activité au sol propre'),
  'nettoyage-salon-de-the-lyon': S('salon-de-the', 'Salle d’un café, tables et comptoir'),
  'nettoyage-agence-bancaire-lyon': S('agence', 'Hall d’accueil lumineux'),
  'nettoyage-de-nuit-lyon': S('nuit', 'Immeuble de bureaux éclairé en soirée'),
  'nettoyage-eglise-lieu-de-culte-lyon': S('eglise', 'Nef d’une église, bancs alignés'),
  'nettoyage-fin-de-chantier-lyon': S('fin-de-chantier', 'Logement neuf, vide et propre après travaux'),
  'nettoyage-apres-travaux-lyon': S('logement-vide', 'Pièce rénovée, vide et propre'),
  'prix-nettoyage-fin-de-chantier-lyon': S('fin-de-chantier', 'Logement neuf après travaux'),
  'nettoyage-fin-de-bail-lyon': S('logement-vide', 'Pièce vide prête pour l’état des lieux'),
  'nettoyage-demenagement-lyon': S('logement-vide', 'Pièce vide après déménagement'),
  'femme-de-menage-lyon': S('menage-salon', 'Lavage du sol d’un salon lumineux'),
  'menage-domicile-lyon': S('menage-cuisine', 'Ménage dans une cuisine'),
  'nettoyage-maison-lyon': S('cuisine-maison', 'Cuisine de maison propre et lumineuse'),
  'nettoyage-livraison-programme-neuf': S('immeuble-neuf', 'Immeuble neuf'),
  'nettoyage-lyon-part-dieu': BUREAUX,
  'nettoyage-lyon-vaise': BUREAUX,
  'nettoyage-vieux-lyon': S('lyon-quais', 'Quais de Saône et Vieux Lyon'),
  'nettoyage-croix-rousse': S('lyon-vue-aerienne', 'Lyon vue du ciel'),
  'nettoyage-lyon-confluence': S('lyon-vue-aerienne', 'Lyon vue du ciel, Saône et Rhône'),
  'nettoyage-lyon-6-tete-dor': S('lyon-fourviere', 'Toits de Lyon et colline de Fourvière'),
};
// Vraies photos de logements, en rotation stable selon la page.
const LOGEMENTS: Couverture[] = [
  A('salon-lumineux', 'Salon remis en ordre après un passage'),
  A('cuisine-ilot', 'Cuisine nettoyée, plan de travail dégagé'),
  A('chambre-lit-fait', 'Lit fait avec linge propre'),
  A('salle-de-bain', 'Salle de bain nettoyée'),
  A('salon-vert', 'Séjour rangé et aéré'),
  A('chambre-serviettes', 'Chambre préparée avec linge propre'),
];
function couverture(p: { slug: string; cluster?: string; scope?: string }): Couverture {
  if (PAR_SLUG[p.slug]) return PAR_SLUG[p.slug];
  if (p.scope === 'national') return p.slug.startsWith('nettoyage-fin-de-chantier-') && !['nettoyage-fin-de-chantier-france'].includes(p.slug)
    ? S('chantier-en-cours', 'Immeuble en fin de construction') : S('immeuble-neuf', 'Immeuble neuf');
  if (p.cluster === 'fin-de-chantier') return S('fin-de-chantier', 'Logement neuf après travaux');
  if (p.cluster === 'communes') return S('lyon-fourviere', 'Lyon et sa métropole');
  if (p.cluster === 'quartiers-lyon') return S('lyon-vue-aerienne', 'Lyon vue du ciel');
  if (p.cluster === 'entreprises') return BUREAUX;
  const h = [...p.slug].reduce((n, c) => n + c.charCodeAt(0), 0);
  return LOGEMENTS[h % LOGEMENTS.length];
}
const GOLD = '#C9A84C', INK = '#1A1A1A', VOID = '#0D0D0D', CREAM = '#FAFAF8', MUTED = '#7A7068', BORDER = '#E8E4DC';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getSeoPage(slug);
  if (!p) return {};
  const url = `https://moncleanerpro.fr/${p.slug}`;
  return {
    title: p.title,
    description: p.description,
    // Les mots-clés d'appui suivent la portée de la page : accoler « nettoyage
    // Lyon » à une page qui vise les chantiers nationaux brouille son sujet.
    keywords: p.scope === 'national'
      ? [p.keyword, `entreprise ${p.keyword}`, `société ${p.keyword}`, 'nettoyage fin de chantier France', 'nettoyage gros chantier', 'devis nettoyage chantier']
      : [p.keyword, `${p.keyword} pas cher`, `société ${p.keyword}`, 'nettoyage Lyon', 'devis nettoyage Lyon'],
    alternates: { canonical: url },
    openGraph: {
      type: 'website', locale: 'fr_FR', url, siteName: 'MonCleanerPro',
      title: p.title, description: p.description,
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: p.h1 }],
    },
    twitter: { card: 'summary_large_image', title: p.title, description: p.description, images: ['/og-image.png'] },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  };
}

function Check({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>;
}

const STYLES = `
@media (min-width:1024px){.mcp-hero-grid{grid-template-columns:1.2fr .8fr}}
.mcp-js [data-reveal]{opacity:0;transform:translateY(28px);transition:opacity .8s cubic-bezier(.16,.84,.24,1),transform .8s cubic-bezier(.16,.84,.24,1)}
.mcp-js [data-reveal].mcp-in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.mcp-js [data-reveal]{opacity:1!important;transform:none!important;transition:none}}
.mcp-card{transition:transform .35s cubic-bezier(.16,.84,.24,1),box-shadow .35s ease,border-color .35s ease}
.mcp-card:hover{transform:translateY(-5px);box-shadow:0 22px 45px -20px rgba(26,26,26,.28);border-color:rgba(201,168,76,.55)}
.mcp-btn{transition:transform .2s ease,box-shadow .25s ease}.mcp-btn:hover{transform:translateY(-2px)}
.mcp-btn-gold:hover{box-shadow:0 14px 30px -10px rgba(201,168,76,.75)}
.mcp-gold-grad{background:linear-gradient(100deg,#E7C868,#C9A84C 55%,#A8873B);-webkit-background-clip:text;background-clip:text;color:transparent}
.mcp-hero{position:relative;overflow:hidden}
.mcp-glow{position:absolute;border-radius:9999px;filter:blur(72px);opacity:.5;pointer-events:none;width:480px;height:480px;background:radial-gradient(circle,rgba(201,168,76,.4),transparent 65%);top:-160px;right:-120px;animation:mcpFloat 15s ease-in-out infinite}
@keyframes mcpFloat{0%,100%{transform:translate(0,0)}50%{transform:translate(30px,26px)}}
.mcp-js .mcp-rise{opacity:0;transform:translateY(22px);animation:mcpRise .9s cubic-bezier(.16,.84,.24,1) forwards}
@keyframes mcpRise{to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.mcp-glow{animation:none}.mcp-js .mcp-rise{opacity:1;transform:none;animation:none}}
.seo-prose h2{font-size:1.5rem;font-weight:700;letter-spacing:-.02em;color:${INK};margin:0 0 .8rem}
.seo-prose p{font-size:1.02rem;line-height:1.8;color:#3F3A34;margin:.8rem 0}
.seo-prose ul{margin:.9rem 0 0 1.15rem;list-style:disc}
.seo-prose li{font-size:1.02rem;line-height:1.75;color:#3F3A34;margin:.45rem 0}
@media (min-width:768px){.seo-prose h2{font-size:1.7rem}}
`;

export default async function SeoLandingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getSeoPage(slug);
  if (!p) notFound();
  const couv = couverture(p);

  const url = `https://moncleanerpro.fr/${p.slug}`;
  // Maillage interne : on privilégie les liens curatés (`related`), puis les pages
  // du même cluster, et on complète avec d'autres prestations. Déverser les 20+
  // pages dilue le jus et brouille le signal thématique.
  const pick = (slug: string) => SEO_PAGES.find(x => x.slug === slug && x.slug !== p.slug);
  const curated = (p.related ?? []).map(pick).filter((x): x is typeof SEO_PAGES[number] => !!x);
  const sameCluster = p.cluster
    ? SEO_PAGES.filter(x => x.cluster === p.cluster && x.slug !== p.slug && !curated.includes(x))
    : [];
  const fill = SEO_PAGES.filter(x => x.slug !== p.slug && !curated.includes(x) && !sameCluster.includes(x));
  const others = [...curated, ...sameCluster, ...fill].slice(0, 6);
  const posts = (p.relatedPosts ?? []).map(getBlogPost).filter((x): x is NonNullable<ReturnType<typeof getBlogPost>> => !!x);

  // Zone desservie : la commune réelle de la page (+ coordonnées) pour un signal
  // géo précis ; « Lyon » par défaut pour les pages de service.
  // Les pages `scope: 'national'` (gros chantiers) desservent la France entière :
  // sans ce cas, une page « fin de chantier à Lille » serait balisée comme
  // desservie depuis le Rhône, ce qui est faux et affaiblit la page.
  const geo = getCityGeo(p.slug);
  const national = p.scope === 'national';
  // Un quartier (`withinCity`) se déclare en `Place` contenu dans sa commune.
  // Le baliser en `City` reviendrait à affirmer que « La Part-Dieu » est une
  // commune : c'est faux, et un signal faux ne rapporte rien.
  const areaServed = geo
    ? {
        '@type': geo.withinCity ? 'Place' : 'City', name: geo.city,
        // La localité d'un quartier reste la commune : un code postal 69003
        // appartient à Lyon, pas à « La Part-Dieu ».
        ...(geo.postalCode ? { address: { '@type': 'PostalAddress', addressLocality: geo.withinCity ?? geo.city, postalCode: geo.postalCode, addressRegion: geo.region ?? 'Rhône', addressCountry: 'FR' } } : {}),
        geo: { '@type': 'GeoCoordinates', latitude: geo.lat, longitude: geo.lng },
        ...(geo.withinCity ? { containedInPlace: { '@type': 'City', name: geo.withinCity } } : {}),
      }
    : national
      ? { '@type': 'Country', name: 'France' }
      : { '@type': 'City', name: 'Lyon' };

  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'Service',
      name: p.h1, serviceType: p.keyword, description: p.description, url,
      ...(p.photos?.length ? { image: p.photos.map(ph => `https://moncleanerpro.fr${ph.src}`) } : {}),
      areaServed,
      provider: {
        '@type': 'CleaningService', '@id': ENTITY_ID, name: 'MonCleanerPro', url: 'https://moncleanerpro.fr',
        telephone: '+33783431700', email: EMAIL,
        // Même entité que la fiche Google Business et que l'accueil : répété ici
        // pour que chaque page d'atterrissage porte le rattachement, et pas
        // seulement la home. Une page SEO est souvent la première vue par Google.
        sameAs: PROFILES,
        // Le prestataire, lui, intervient nationalement sur les gros chantiers :
        // on le déclare au niveau `provider`, pendant que `areaServed` ci-dessus
        // garde le grain fin de la ville visée par la page.
        ...(national
          ? { areaServed: { '@type': 'Country', name: 'France' } }
          : geo ? { areaServed: { '@type': 'City', name: geo.withinCity ?? geo.city } } : {}),
      },
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Accueil', item: 'https://moncleanerpro.fr/' },
        { '@type': 'ListItem', position: 2, name: p.h1, item: url },
      ],
    },
    {
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: p.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: texteSimple(f.a) } })),
    },
  ];

  return (
    <main style={{ backgroundColor: CREAM, color: INK }}>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      {jsonLd.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(j).replace(/</g, '\\u003c') }} />)}
      <Motion />

      {/* Nav */}
      <header className="sticky top-0 z-40 border-b" style={{ backgroundColor: 'rgba(250,250,248,0.85)', borderColor: BORDER, backdropFilter: 'saturate(180%) blur(10px)' }}>
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/logo-mark.png" alt="MonCleanerPro" width={34} height={34} style={{ width: 34, height: 34, borderRadius: 8 }} />
            <span className="font-bold text-[15px]" style={{ letterSpacing: '-0.01em' }}>MonCleaner<span style={{ color: GOLD }}>Pro</span></span>
          </Link>
          <nav aria-label="Navigation principale" className="hidden md:flex items-center gap-7 text-sm" style={{ color: MUTED }}>
            <Link href="/#secteurs" className="hover:opacity-70">Secteurs</Link>
            <Link href="/#process" className="hover:opacity-70">Méthode</Link>
            <Link href="/avis-moncleanerpro" className="hover:opacity-70">Avis</Link>
            <Link href="/blog" className="hover:opacity-70">Blog</Link>
          </nav>
          <div className="flex items-center gap-2">
            <a href={PHONE_HREF} className="hidden sm:inline-flex items-center px-3 py-2 text-sm font-semibold" style={{ color: INK }}>{PHONE}</a>
            <Link href={lienDevis(p.slug)} className="mcp-btn mcp-btn-gold inline-flex items-center px-4 py-2 rounded-xl text-sm font-semibold" style={{ backgroundColor: GOLD, color: INK }}>Devis gratuit</Link>
          </div>
        </div>
      </header>

      {/* Fil d'Ariane */}
      <nav aria-label="Fil d’Ariane" className="max-w-5xl mx-auto px-5 pt-6 text-xs" style={{ color: MUTED }}>
        <Link href="/" className="hover:underline">Accueil</Link> <span style={{ color: BORDER }}>/</span> <span style={{ color: INK }}>{p.h1}</span>
      </nav>

      {/* Hero */}
      <section className="mcp-hero" style={{ backgroundColor: VOID, color: '#FFFFFF' }}>
        <div className="relative mx-auto px-5 py-20 md:py-24 max-w-7xl grid mcp-hero-grid gap-12 items-center">
          <div>
          <p className="mcp-rise text-xs font-semibold uppercase tracking-[0.2em]" style={{ animationDelay: '0ms', color: GOLD }}>{p.eyebrow} · Lyon &amp; Rhône-Alpes</p>
          <h1 className="mcp-rise mt-4 text-4xl md:text-5xl font-bold leading-[1.08]" style={{ animationDelay: '80ms', letterSpacing: '-0.02em' }}>
            {p.h1}
          </h1>
          <p className="mcp-rise mt-6 max-w-2xl text-lg leading-relaxed" style={{ animationDelay: '160ms', color: '#B8B2A8' }}>{texteRiche(p.intro, p.slug)}</p>
          <div className="mcp-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: '240ms' }}>
            <Link href={lienDevis(p.slug)} className="mcp-btn mcp-btn-gold inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold" style={{ backgroundColor: GOLD, color: INK }}>Devis gratuit sous 24h</Link>
            <a href={PHONE_HREF} className="mcp-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold" style={{ color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.22)' }}>{PHONE}</a>
          </div>
          {/* Preuve sociale au niveau du bouton : c'est là qu'elle lève l'hésitation. */}
          <div className="mcp-rise mt-6" style={{ animationDelay: '300ms' }}><ReviewsInline tone="dark" /></div>
          </div>
          <div className="mcp-rise relative hidden lg:block overflow-hidden rounded-2xl" style={{ aspectRatio: '4 / 5', animationDelay: '200ms' }}>
            <Image src={couv.src} alt={couv.alt} fill priority sizes="440px" style={{ objectFit: 'cover' }} />
          </div>
        </div>
      </section>

      {/* Points forts */}
      <section className="max-w-5xl mx-auto px-5 py-16 md:py-20">
        <div className="grid gap-5 md:grid-cols-3">
          {p.highlights.map((h, i) => (
            <div key={h.title} data-reveal className="mcp-card rounded-2xl border p-7" style={{ backgroundColor: '#FFFFFF', borderColor: BORDER, transitionDelay: `${i * 70}ms` }}>
              <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: 'rgba(201,168,76,0.12)', color: GOLD }}><Check size={22} /></div>
              <h2 className="text-base font-bold">{h.title}</h2>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: MUTED }}>{h.text}</p>
            </div>
          ))}
        </div>

        {/* Ce qui est inclus */}
        <div data-reveal className="mt-10 rounded-2xl border p-7 md:p-9" style={{ backgroundColor: '#FFFFFF', borderColor: BORDER }}>
          <h2 className="text-xl font-bold">Ce que comprend notre prestation</h2>
          <ul className="mt-5 grid sm:grid-cols-2 gap-3">
            {p.includes.map(item => (
              <li key={item} className="flex items-start gap-3 text-sm">
                <span className="mt-0.5 shrink-0" style={{ color: GOLD }}><Check size={18} /></span>
                <span className="font-medium">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Vrais avis Google, affichés tels quels. Aucun balisage d'avis ici :
            les étoiles dans Google viennent de la fiche, pas du site (proof.ts). */}
        {p.showReviews && (
          <div data-reveal className="mt-10">
            <h2 className="text-xl font-bold">Ce que disent nos clients sur Google</h2>
            <p className="mt-2 text-sm" style={{ color: MUTED }}>
              Extraits d’avis publiés sur notre fiche Google, reproduits mot pour mot{REVIEWS.rating ? ` — ${String(REVIEWS.rating).replace('.', ',')}/5 sur ${REVIEWS.count} avis` : ''}.
            </p>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {AVIS_CHOISIS.map(a => (
                <figure key={a.nom + a.date} className="rounded-2xl border p-6" style={{ backgroundColor: '#FFFFFF', borderColor: BORDER }}>
                  <blockquote className="text-sm leading-relaxed" style={{ color: '#3F3A34' }}>« {a.texte} »</blockquote>
                  <figcaption className="mt-4 text-xs" style={{ color: MUTED }}>
                    <span className="font-semibold" style={{ color: INK }}>{a.nom}</span> · {a.contexte} · {a.date}
                  </figcaption>
                </figure>
              ))}
            </div>
            <a href={REVIEWS.url} target="_blank" rel="noopener noreferrer" className="mcp-btn mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold border" style={{ borderColor: BORDER, color: INK, backgroundColor: '#FFFFFF' }}>
              Lire tous les avis sur Google <span aria-hidden style={{ color: GOLD }}>→</span>
            </a>
          </div>
        )}

        {/* Photos réelles, prises après nos passages. */}
        {p.photos && p.photos.length > 0 && (
          <div data-reveal className="mt-10">
            <h2 className="text-xl font-bold">Des logements prêts pour l’arrivée suivante</h2>
            <p className="mt-2 text-sm" style={{ color: MUTED }}>Photos prises par nos équipes à la fin de leur intervention, dans des logements que nous entretenons.</p>
            <div className="mt-5 grid grid-cols-2 md:grid-cols-3 gap-3">
              {p.photos.map(ph => (
                <figure key={ph.src} className="relative overflow-hidden rounded-xl border" style={{ borderColor: BORDER, aspectRatio: '4 / 3' }}>
                  <Image src={ph.src} alt={ph.alt} fill sizes="(min-width: 768px) 320px, 50vw" style={{ objectFit: 'cover' }} />
                </figure>
              ))}
            </div>
          </div>
        )}
      </section>

      {p.slug === 'nettoyage-bureaux-lyon' && (
        <section className="mx-auto max-w-5xl px-5 pb-12">
          <div className="rounded-2xl border-t-4 p-5 sm:p-8" style={{ backgroundColor: CREAM, borderColor: GOLD, color: INK }}>
            <h2 className="text-2xl font-bold">Exemple de rapport de passage</h2>
            <p className="mt-2">Après chaque passage, nous partageons le rapport dans votre application.</p>
            <p className="mt-5 text-sm">Site et date fictifs</p>
            <p className="font-semibold">Bureaux – exemple · 14 octobre 2026</p>
            <h3 className="mt-5 font-semibold">Zones traitées</h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {['Accueil', 'Open space', 'Salles de réunion', 'Sanitaires', 'Cuisine et espace pause'].map(zone => (
                <li key={zone} className="flex items-center gap-2">
                  <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 20 20" fill="none" stroke="#806019" strokeWidth="2">
                    <path d="m3 10 5 5 9-10" />
                  </svg>
                  {zone}
                </li>
              ))}
            </ul>
            <h3 className="mt-5 font-semibold">Photos « après » obligatoires à chaque passage</h3>
            <p>Nous joignons les photos de chaque intervention, consultables dans votre espace.</p>
            <h3 className="mt-5 font-semibold">Remarque de l’agent</h3>
            <p>La réserve de savon des sanitaires est presque vide.</p>
            <h3 className="mt-5 font-semibold">Votre retour et notre suivi</h3>
            <p>Vous voyez cette remarque dans l’application et vous pouvez y répondre. Nous la reprenons avec vous et vous confirmons la suite donnée.</p>
            <Link href={lienDevis(p.slug)} className="mcp-btn mcp-btn-gold mt-6 inline-flex max-w-full rounded-xl px-5 py-3 text-sm font-semibold" style={{ backgroundColor: GOLD, color: INK }}>
              Demander un devis gratuit
            </Link>
          </div>
        </section>
      )}

      {/* Contenu long (pages pilier) — facultatif : les pages courtes n'en ont pas.
          C'est ce qui permet de traiter un mot-clé concurrentiel en profondeur
          plutôt qu'en 250 mots. */}
      {p.sections && p.sections.length > 0 && (
        <section className="max-w-5xl mx-auto px-5 pb-4">
          <div className="seo-prose">
            {p.sections.map(s => (
              <div key={s.h2} data-reveal className="mb-10">
                <h2>{s.h2}</h2>
                {s.paragraphs?.map((t, i) => <p key={i}>{texteRiche(t, p.slug)}</p>)}
                {s.list && <ul>{s.list.map((it, i) => <li key={i}>{texteRiche(it, p.slug)}</li>)}</ul>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="max-w-5xl mx-auto px-5 pb-16 md:pb-20">
        <h2 data-reveal className="text-2xl font-bold" style={{ letterSpacing: '-0.02em' }}>Questions fréquentes</h2>
        <div data-reveal className="mt-6">
          {p.faq.map(f => (
            <details key={f.q} className="group py-5 border-b" style={{ borderColor: BORDER }}>
              <summary className="flex items-center justify-between cursor-pointer list-none font-semibold">
                {f.q}
                <span className="ml-4 shrink-0 transition-transform group-open:rotate-45" style={{ color: GOLD }}>+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed" style={{ color: MUTED }}>{texteRiche(f.a, p.slug)}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Réassurance + engagement de reprise. Placé après la FAQ : le visiteur a
          eu ses réponses, c'est le moment où l'objection restante est la confiance. */}
      <TrustBar />

      {/* Formulaire court, au pic de conviction — juste après la réassurance et
          AVANT le maillage interne, qui invite par nature à quitter la page. */}
      <section className="max-w-5xl mx-auto px-5 py-14 md:py-16">
        <div data-reveal className="max-w-2xl mx-auto">
          <QuickQuote service={p.keyword} slug={p.slug} />
        </div>
      </section>

      {/* Maillage interne : pages liées (curatées) */}
      {/* Le libellé suit le cluster. Sur une page commune, les liens voisins sont
          des communes : annoncer « à voir aussi sur ce sujet » décrirait mal un
          voisinage géographique, et c'est ce lien-là que le visiteur local suit. */}
      <section className="max-w-5xl mx-auto px-5 pb-16 md:pb-20">
        <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: GOLD }}>
          {p.cluster === 'communes'
            ? 'Nos secteurs d’intervention autour de Lyon'
            : p.cluster ? 'À voir aussi sur ce sujet' : 'Nos autres prestations à Lyon'}
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {others.map(o => (
            <Link key={o.slug} href={`/${o.slug}`} data-reveal className="mcp-card flex items-center justify-between gap-3 rounded-xl border p-4" style={{ backgroundColor: '#FFFFFF', borderColor: BORDER }}>
              <span className="text-sm font-semibold">{o.h1}</span>
              <span style={{ color: GOLD }} aria-hidden>→</span>
            </Link>
          ))}
        </div>

        {/* Vers le blog : les articles captent les requêtes informationnelles et
            renvoient le visiteur vers cette page commerciale. */}
        {posts.length > 0 && (
          <div className="mt-10">
            <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: GOLD }}>Nos conseils</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {posts.map(b => (
                <Link key={b.slug} href={`/blog/${b.slug}`} data-reveal className="mcp-card block rounded-xl border p-4" style={{ backgroundColor: '#FFFFFF', borderColor: BORDER }}>
                  <span className="text-sm font-semibold leading-snug">{b.title}</span>
                  <span className="mt-2 block text-xs font-semibold" style={{ color: GOLD }}>Lire l’article →</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* CTA */}
      <section style={{ backgroundColor: VOID, color: '#FFFFFF' }}>
        <div className="max-w-5xl mx-auto px-5 py-16 md:py-20 text-center">
          <h2 className="text-3xl md:text-4xl font-bold" style={{ letterSpacing: '-0.02em' }}>Parlons de votre besoin</h2>
          <p className="mt-4 max-w-xl mx-auto" style={{ color: '#B8B2A8' }}>Un devis écrit sous 24h, gratuit et sans engagement. Pour des locaux professionnels, nous passons voir les lieux avant de chiffrer.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={lienDevis(p.slug)} className="mcp-btn mcp-btn-gold inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold" style={{ backgroundColor: GOLD, color: INK }}>Demander un devis gratuit</Link>
            <a href={`${APP_URL}/login`} target="_blank" rel="noopener noreferrer" className="mcp-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold" style={{ color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.22)' }}>Espace client</a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ backgroundColor: INK, color: '#B8B2A8' }}>
        <PlanDuSite />
        <div className="max-w-7xl mx-auto px-5 py-10 border-t flex flex-wrap items-center justify-between gap-5" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
          <Link href="/" className="flex items-center gap-3">
            <Image src="/logo-mark.png" alt="MonCleanerPro" width={36} height={36} style={{ width: 36, height: 36, borderRadius: 9 }} />
            <span className="font-bold" style={{ color: '#FFFFFF' }}>MonCleaner<span style={{ color: GOLD }}>Pro</span></span>
          </Link>
          <BoutonGooglePlay />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
            <Link href="/mentions-legales" className="hover:opacity-80">Mentions légales</Link>
            <Link href="/confidentialite" className="hover:opacity-80">Confidentialité</Link>
            <CookieSettingsLink className="hover:opacity-80" />
            <span>{PHONE} · {EMAIL}</span>
            <span>Depuis {SINCE}</span>
          </div>
        </div>
      </footer>

      <FloatingContact />
    </main>
  );
}
