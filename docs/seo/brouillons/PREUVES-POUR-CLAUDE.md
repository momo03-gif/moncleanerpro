# Preuves de suivi des bureaux · 2 janvier 2027

Base vérifiée sur `d6d199a`. Les deux diff sont indépendants. Depuis la racine, vérifier leur application avant intégration.

```sh
git apply --check docs/seo/brouillons/exemple-rapport-bureaux.patch docs/seo/brouillons/fiche-controle-bureaux.patch
```

## Rapport de passage

`exemple-rapport-bureaux.patch` ajoute dans `src/app/[slug]/page.tsx` un exemple réservé à la page bureaux, avant les sections longues. Le modèle de texte existant ne permettait pas les coches et le bouton final. Le rendu conditionnel évite de modifier le type partagé. Le bouton reprend `lienDevis(p.slug)` pour conserver la provenance.

Site et date fictifs, zones cochées, photos obligatoires, signalement du manque de savon, retour et confirmation du réassort. L’exemple suppose que le réassort nous est confié. Les photos sont décrites, aucune donnée client n’est affichée. Ne pas présenter cet exemple comme une référence réelle.

## Fiche de contrôle

`fiche-controle-bureaux.patch` crée la page statique `/fiche-controle-nettoyage-bureaux`, l’inscrit dans le sitemap et ajoute un lien dans les paragraphes de contrôle des pages bureaux et entreprise via `src/lib/seoPages.ts`. La fiche propose des cases à cocher sur papier, des lignes pour les remarques et le suivi, et un lien retour masqué à l’impression. Les points à contrôler dépendent du cahier des charges. Confirmer le circuit de reprise avec l’équipe et dater les révisions à la publication.

## Contrôles

Les deux correctifs passent ensemble `git apply --check --whitespace=error` dans le dépôt. Sur une copie temporaire de HEAD avec les deux modifications et les dépendances locales, `npx tsc --noEmit` réussit et `npx vitest run` valide 785 tests dans 67 fichiers. Application inverse vérifiée à blanc dans la copie, puis copie supprimée. Aucun changement dans les sources du dépôt courant, le JSON-LD ou les coordonnées.

Relecture du balisage mobile et des classes d’impression uniquement. Avant publication, contrôler à 360 px le retour à la ligne du titre et du bouton, puis vérifier les coupures de zones dans l’aperçu A4. Aucun build de production effectué.

## Annuaires

`textes-annuaires.md` couvre les 17 entrées des rubriques 1, 2 et 4 du plan. Les partenaires de la rubrique 3 ne proposent pas de fiche à remplir dans le plan. La CCI oriente vers un club. Les catégories sont indicatives. Vérifier l’admissibilité, les champs disponibles et les limites de caractères avant saisie. Les destinations correspondent aux pages du dépôt. Aucune inscription ni démarche externe.
