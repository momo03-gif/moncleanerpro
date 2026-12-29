import Link from 'next/link';
import { SEO_PAGES, getCityGeo } from '@/lib/seoPages';

const GOLD = '#C9A84C';

// ── Plan du site (pied de page) ─────────────────────────────────────────────
// Toutes les pages de référencement, rangées par métier avec un libellé
// humain. Le titre de la page sert de libellé, débarrassé de « à Lyon » quand
// la colonne le dit déjà.
type LienPlan = { slug: string; libelle: string };
type PageSeo = (typeof SEO_PAGES)[number];
const sansLyon = (t: string) => t.replace(/\s*:.*$/, '').replace(/\s+(à|de|sur) Lyon\b.*$/, '').replace(/^Nettoyage de fin de chantier/, 'Fin de chantier');
const villeDe = (slug: string) => getCityGeo(slug)?.city ?? slug;
const estVille = (slug: string) => !!getCityGeo(slug);
const pagesOu = (f: (p: PageSeo) => boolean, libelle: (p: PageSeo) => string): LienPlan[] =>
  SEO_PAGES.filter(f).map(p => ({ slug: p.slug, libelle: libelle(p) }));
const PLAN_DU_SITE: { titre: string; groupes: { titre?: string; pages: LienPlan[] }[] }[] = [
  { titre: 'Entreprises et établissements', groupes: [
    { pages: pagesOu(p => p.cluster === 'entreprises' && !estVille(p.slug), p => sansLyon(p.h1)) },
  ] },
  { titre: 'Particuliers', groupes: [
    { pages: pagesOu(p => (p.cluster === 'particuliers' || !p.cluster) && !estVille(p.slug) && p.slug !== 'avis-moncleanerpro' && p.scope !== 'national', p => sansLyon(p.h1)) },
  ] },
  { titre: 'Locations et conciergeries', groupes: [
    { pages: pagesOu(p => p.cluster === 'airbnb' && !estVille(p.slug), p => sansLyon(p.h1)) },
    { titre: 'Autour de Lyon', pages: pagesOu(p => p.cluster === 'airbnb' && estVille(p.slug), p => villeDe(p.slug)) },
  ] },
  { titre: 'Chantiers', groupes: [
    { pages: pagesOu(p => p.cluster === 'fin-de-chantier' && !estVille(p.slug), p => sansLyon(p.h1)) },
    { titre: 'Autour de Lyon', pages: pagesOu(p => p.cluster === 'fin-de-chantier' && estVille(p.slug), p => villeDe(p.slug)) },
    { titre: 'Partout en France', pages: pagesOu(p => p.scope === 'national', p => estVille(p.slug) ? villeDe(p.slug) : sansLyon(p.h1).replace(/^Nettoyage (de |d’)?/, '').replace(/^./, c => c.toUpperCase())) },
  ] },
  { titre: 'Lyon et sa métropole', groupes: [
    { titre: 'Quartiers de Lyon', pages: pagesOu(p => !!getCityGeo(p.slug)?.withinCity, p => villeDe(p.slug)) },
    { titre: 'Communes', pages: pagesOu(p => p.cluster === 'communes', p => villeDe(p.slug)) },
  ] },
];

/** Plan du site du pied de page : toutes les pages de référencement, rangées
 *  par métier. Partagé par l'accueil et les pages de prestation. */
export default function PlanDuSite() {
  // Aucune page n'est retirée : c'est la présentation qui faisait « spam ».
  return (
    <nav aria-label="Plan du site" className="max-w-7xl mx-auto px-5 pt-14 pb-4 grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
      {PLAN_DU_SITE.map(col => (
        <div key={col.titre}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] mb-4" style={{ color: GOLD }}>{col.titre}</p>
          {col.groupes.map((gr, gi) => (
            <div key={gi} className="mb-5">
              {gr.titre && <p className="text-xs font-semibold mb-2" style={{ color: '#E9E2D2' }}>{gr.titre}</p>}
              <ul className="space-y-1.5 text-[13px]">
                {gr.pages.map(pg => (
                  <li key={pg.slug}><Link href={`/${pg.slug}`} className="mcp-link hover:opacity-80" style={{ color: '#9A948A' }}>{pg.libelle}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}
    </nav>
  );
}
