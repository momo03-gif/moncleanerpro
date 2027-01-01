import type { Tarif } from './devis';

// ════════════════════════════════════════════════════════════════════════════
//  Catalogue de prestations pour les sélecteurs de devis — module PUR, partagé
//  entre la page publique (/devis-en-ligne) et l'espace partenaire (/airbnb/devis).
//  Il classe CHAQUE prestation de la grille Supabase en macro-catégorie → section
//  d'après son NOM (et non la colonne `categorie`) : le classement reste correct
//  même si la grille est ré-importée sans catégories.
//  Les PRIX ne sont jamais rendus ici : chaque page décide où (et si) elle les
//  affiche — la règle métier est de ne les dévoiler qu'à l'écran d'estimation.
// ════════════════════════════════════════════════════════════════════════════

export type Mode = 'forfait' | 'm2' | 'unit' | 'quote';
export interface Item { tarif: Tarif; name: string; detail: string | null; unitLabel: string | null; mode: Mode; min: number | null; max: number | null; }
export interface Section {
  title: string;
  single: boolean;
  items: Item[];
  /**
   * Section dont les items forment une progression de taille de logement
   * (Studio → T1 → … → Maison). L'écran la présente en carrousel : on fait
   * défiler du plus petit au plus grand, ce qu'une liste verticale ne montre pas.
   */
  typology?: boolean;
}
export interface Macro { id: string; title: string; tagline: string; sections: Section[] }

// ── Macro-catégories (ordre + libellés) ────────────────────────────────────────
// Airbnb a sa propre carte : une conciergerie et un particulier ne cherchent pas
// la même chose et ne se reconnaissent pas dans le même intitulé. Les mélanger
// obligeait la conciergerie à entrer dans « Résidentiel » pour se trouver.
export const MACRO_DEF: { id: string; title: string; tagline: string }[] = [
  { id: 'residentiel', title: 'Résidentiel', tagline: 'Ménage régulier, grand nettoyage, état des lieux, colocation' },
  { id: 'airbnb', title: 'Airbnb & Conciergerie', tagline: 'Ménage entre deux voyageurs, linge, consommables' },
  { id: 'pro', title: 'Locaux professionnels', tagline: 'Bureaux, commerces, santé, éducation et copropriétés' },
  { id: 'remise', title: 'Remise en état & Chantier', tagline: 'Fin de chantier, remise en état après sinistre' },
  { id: 'vst', title: 'Vitres · Sols · Textiles', tagline: 'Vitrerie, traitement des sols et textiles d’ameublement' },
  { id: 'ext', title: 'Extérieurs & Spécifiques', tagline: 'Extérieurs, situations particulières et prestations à la carte' },
];
// Ordre des sections dans chaque macro-catégorie.
export const SECTION_ORDER: Record<string, string[]> = {
  residentiel: ['Entretien classique du logement', 'Nettoyage ponctuel', 'États des lieux', 'Coliving / Colocation'],
  airbnb: ['Ménage entre deux voyageurs', 'Linge & consommables'],
  pro: ['Bureaux, commerces & industrie', 'Santé, petite enfance & éducation', 'Autres établissements'],
  remise: ['Fin de chantier', 'Remise en état & sinistres'],
  vst: ['Vitrerie', 'Sols', 'Textile'],
  ext: ['Extérieurs & façades', 'Cuisine, sanitaires & désinfection', 'Situations spécifiques', 'Espaces communs & techniques', 'Traitement de l’air & odeurs', 'Finitions & détails'],
};
const SINGLE_SECTIONS = new Set(['Entretien classique du logement', 'Coliving / Colocation']);

/** La section du catalogue qui porte le linge et les consommables. Elle sert
 *  aussi HORS devis : c'est cette tarification qui donne le prix d'un kit sur
 *  une fiche de logement (cf. lib/linge.ts). Une seule grille à tenir. */
export const SECTION_LINGE = 'Linge & consommables';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Classe une prestation dans une macro-catégorie + section d'après son NOM.
export function classify(t: Tarif): { macro: string; section: string } {
  const n = norm(t.nom);
  // Résidentiel & Airbnb
  if (/entretien classique/.test(n)) return { macro: 'residentiel', section: 'Entretien classique du logement' };
  if (/ponctuel|grand menage|grand nettoyage/.test(n)) return { macro: 'residentiel', section: 'Nettoyage ponctuel' };
  if (/coliving|colocation/.test(n)) return { macro: 'residentiel', section: 'Coliving / Colocation' };
  // Airbnb & conciergerie : carte à part. Le linge et les consommables sont
  // séparés du ménage lui-même — ce sont deux décisions distinctes pour une
  // conciergerie (elle peut fournir son propre linge).
  if (/linge|consommable|\bkit\b/.test(n)) return { macro: 'airbnb', section: SECTION_LINGE };
  if (/hebergement|airbnb|courte duree|location saisonniere|conciergerie|voyageur/.test(n)) {
    return { macro: 'airbnb', section: 'Ménage entre deux voyageurs' };
  }
  // Vitres · Sols · Textiles (avant "pro" pour capter vitrine/vitrerie)
  if (/canape|fauteuil|matelas|moquette|chaise|tapis|tete de lit/.test(n)) return { macro: 'vst', section: 'Textile' };
  if (/tous.*sols|traitement.*sol|\bsols?\b|parquet|prestations techniques|decapage|lustrage|cristallisation|monobrosse/.test(n)) return { macro: 'vst', section: 'Sols' };
  if (/fenetre|baie|velux|vitrine|veranda|vitre|vitrage|carreau/.test(n)) return { macro: 'vst', section: 'Vitrerie' };
  // Remise en état & chantier
  if (/fin de chantier/.test(n)) return { macro: 'remise', section: 'Fin de chantier' };
  // L'état des lieux est un moment de la vie d'un LOGEMENT (entrée, sortie de
  // location), pas un chantier : le particulier le cherche dans « Résidentiel ».
  // La règle reste ici, après « fin de chantier », pour qu'un état des lieux de
  // fin de chantier parte bien du côté chantier.
  if (/etat des lieux/.test(n)) return { macro: 'residentiel', section: 'États des lieux' };
  if (/remise en etat|apres squat|apres sinistre|apres travaux|insalubre|succession/.test(n)) return { macro: 'remise', section: 'Remise en état & sinistres' };
  // Locaux professionnels
  if (/bureau|boutique|commerce|entrepot|hangar|usine|industrie|atelier/.test(n)) return { macro: 'pro', section: 'Bureaux, commerces & industrie' };
  if (/cabinet|medical|dentaire|creche|ecole|college/.test(n)) return { macro: 'pro', section: 'Santé, petite enfance & éducation' };
  if (/sport|restaurant|hotel|copropriete|immeuble/.test(n)) return { macro: 'pro', section: 'Autres établissements' };
  // Extérieurs & Spécifiques (sous-sections)
  if (/exterieur|terrasse|balcon|facade|haute pression|karcher|panneaux solaires|enseigne|toiture|gouttiere/.test(n)) return { macro: 'ext', section: 'Extérieurs & façades' };
  if (/cuisine|salle de bain|sanitaire|desinfection|degraissage|four|hotte/.test(n)) return { macro: 'ext', section: 'Cuisine, sanitaires & désinfection' };
  if (/debarras|encombrant|tag|graffiti|moisissure|deces|diogene/.test(n)) return { macro: 'ext', section: 'Situations spécifiques' };
  if (/parking|ascenseur|local poubelle|\bvmc\b|climatiseur|ventilation/.test(n)) return { macro: 'ext', section: 'Espaces communs & techniques' };
  if (/desodorisation|odeur|air/.test(n)) return { macro: 'ext', section: 'Traitement de l’air & odeurs' };
  return { macro: 'ext', section: 'Finitions & détails' };
}

// Détails / descriptions par prestation (améliore la lisibilité côté client).
export const DETAILS: Record<string, string> = {
  'Nettoyage ponctuel': 'Nettoyage complet : printemps, après travaux, avant/après vente ou location',
  'Nettoyage Hébergement': 'Ménage entre deux locations, du studio au T5',
  'Gestion du linge': 'Lit, serviettes : lavage, séchage, repassage, mise en place',
  'Kit consommables': 'Papier toilette, savon, shampoing, café, thé, liquide vaisselle, sacs, éponge',
  'Bureaux (Quotidien, Hebdo, Mensuel)': 'Fréquence quotidienne, hebdomadaire ou mensuelle',
  'Bureaux (Taux horaire)': 'Facturation à la durée d’intervention',
  'Copropriétés': 'Hall, escaliers, ascenseur, local poubelle, parking',
  'Nettoyage Fin de Chantier': 'Appartement, maison, commerce, local, bureau, immeuble',
  'Remise en état globale': 'Après travaux, sinistre, squat, succession, déménagement, dégât des eaux',
  'Nettoyage État des lieux': 'Cuisine, salle de bain, vitres, plinthes, portes, sols inclus',
  'Traitements tous sols': 'Carrelage, parquet, PVC, moquette, marbre, pierre, béton ciré, résine',
  'Cuisine (Détail)': 'Placards, hotte, four, micro-ondes, frigo, congélateur, lave-vaisselle',
  'Salle de bain (Détail)': 'Détartrage, paroi de douche, robinetterie, joints, WC',
  'Nettoyage extérieur global': 'Terrasse, balcon, cour, garage, allée, façade, toiture, gouttières',
  'Débarras complet': 'Appartement, maison, garage, cave, grenier',
  'Coliving - 1 chambre + communs': 'Chambre + parties communes (cuisine, salon, sanitaires)',
  'Coliving - 2 chambres + communs': '2 chambres + parties communes',
  'Coliving - 3 chambres (maison complete)': 'Maison entière en colocation',
};

// Libellé d'unité par mots-clés du nom (pour le stepper « 6 fenêtre(s) »).
export function unitLabelFor(t: Tarif): string | null {
  const n = t.nom.toLowerCase();
  if (t.unite === 'heure') return 'heure(s)';
  const map: [RegExp, string][] = [
    [/fenetre|fenêtre/, 'fenêtre(s)'], [/baie/, 'baie(s)'], [/velux/, 'Velux'], [/porte-|porte /, 'porte(s)'],
    [/volet/, 'volet(s)'], [/store/, 'store(s)'], [/moustiquaire/, 'moustiquaire(s)'], [/canape|canapé/, 'canapé(s)'],
    [/fauteuil/, 'fauteuil(s)'], [/matelas/, 'matelas'], [/cuisine/, 'cuisine(s)'], [/salle de bain/, 'salle(s) de bain'],
    [/sanitaire/, 'bloc(s)'], [/hébergement|hebergement/, 'logement(s)'], [/linge/, 'kit(s)'], [/consommable|kit/, 'kit(s)'],
    [/copropriete|copropriété|ascenseur|passage/, 'passage(s)'], [/escalier/, 'volée(s)'], [/luminaire/, 'luminaire(s)'],
    [/poignee|poignée/, 'poignée(s)'], [/vmc/, 'grille(s)'], [/climatiseur/, 'unité(s)'], [/plinthe/, 'ml'],
    [/enseigne/, 'enseigne(s)'], [/local poubelle/, 'local/locaux'],
  ];
  for (const [re, label] of map) if (re.test(n)) return label;
  if (t.unite === 'piece') return 'unité(s)';
  return null;
}

export function modeFor(t: Tarif): Mode {
  const hasPrice = t.prixMin != null || t.prixMax != null || t.prix > 0;
  if (!hasPrice) return 'quote';
  if (t.unite === 'm2') return 'm2';
  if (t.unite === 'forfait') return 'forfait';
  return 'unit';
}

export function displayName(t: Tarif): string {
  return t.nom.replace(/^Entretien classique\s*-\s*/i, '').replace(/^Coliving\s*-\s*/i, '');
}

/**
 * Rang d'une typologie de logement, du plus petit au plus grand.
 * null quand le libellé n'en est pas une — la section n'est alors pas un
 * carrousel et garde son ordre d'origine.
 */
export function typologyRank(name: string): number | null {
  const n = norm(name).trim();
  if (/^studio/.test(n)) return 0;
  const t = /^t\s?(\d+)/.exec(n);
  if (t) return Number(t[1]);
  if (/^(maison|villa)/.test(n)) return 90;
  return null;
}

/**
 * La section décrit-elle une progression de tailles de logement ?
 * On exige au moins trois items TOUS reconnus : deux entrées ne font pas une
 * progression, et un seul intrus rendrait le tri arbitraire.
 */
export function isTypologySection(items: Item[]): boolean {
  return items.length >= 3 && items.every(i => typologyRank(i.name) !== null);
}

export function toItem(t: Tarif): Item {
  return { tarif: t, name: displayName(t), detail: DETAILS[t.nom] ?? null, unitLabel: unitLabelFor(t), mode: modeFor(t), min: t.prixMin ?? (t.prix > 0 ? t.prix : null), max: t.prixMax ?? (t.prix > 0 ? t.prix : null) };
}

// Prestations trop sensibles pour un écran non-admin (restent dispo côté admin).
export function isHiddenPublic(t: Tarif): boolean {
  return /(deces|diogene|sinistre|squat)/.test(norm(t.nom));
}

// Construit les macro-catégories → sections → items.
export function buildCatalog(tarifs: Tarif[]): Macro[] {
  const buckets = new Map<string, Map<string, Item[]>>();
  for (const t of tarifs) {
    if (isHiddenPublic(t)) continue;
    const { macro, section } = classify(t);
    const secMap = buckets.get(macro) ?? buckets.set(macro, new Map()).get(macro)!;
    (secMap.get(section) ?? secMap.set(section, []).get(section)!).push(toItem(t));
  }
  const out: Macro[] = [];
  for (const m of MACRO_DEF) {
    const secMap = buckets.get(m.id);
    if (!secMap) continue;
    const order = SECTION_ORDER[m.id] ?? [...secMap.keys()];
    const titles = [...order.filter(tt => secMap.has(tt)), ...[...secMap.keys()].filter(tt => !order.includes(tt))];
    const sections: Section[] = titles.map(title => {
      const items = secMap.get(title)!;
      // Une progression de tailles arrive de la base dans l'ordre de création
      // (T4, Studio, T1, Maison…) : on la remet dans l'ordre, sinon le carrousel
      // ne raconte rien.
      const typology = isTypologySection(items);
      if (typology) items.sort((a, b) => typologyRank(a.name)! - typologyRank(b.name)!);
      return { title, single: SINGLE_SECTIONS.has(title), items, typology };
    });
    if (sections.length) out.push({ id: m.id, title: m.title, tagline: m.tagline, sections });
  }
  return out;
}

/**
 * Vrai si cette prestation relève du linge et des consommables.
 *
 * Exposé pour que la facturation d'un logement reprenne EXACTEMENT la même
 * tarification que le devis en ligne, au lieu d'entretenir un prix de kit à
 * part qui finit toujours par diverger.
 */
export function estFourniture(nom: string): boolean {
  return classify({ nom } as Tarif).section === SECTION_LINGE;
}
