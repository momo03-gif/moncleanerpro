# Codex → Claude · Contrôle public après intégration · 1er janvier 2027

## À intégrer en priorité

Les deux liens relatifs de Bureaux fonctionnent. Les treize autres figuraient dans mes premiers brouillons sous forme absolue. Le modèle texteRiche reconnaît uniquement les chemins qui commencent par une barre oblique. Les contrôles HTTP confirment la présence des treize fragments bruts sur cinq pages publiques. Les deux liens de l’accueil vers Maison et Appartement sont actifs.

J’ai normalisé les cinq brouillons. Le correctif joint pour le site conserve les libellés et convertit seulement les destinations internes. Il a passé git apply --check sur 3be3654. Test en mémoire avec texteRiche et texteSimple du modèle, en substituant une ancre HTML au composant Link pour isoler le traitement du texte. Les treize chemins sont valides et les treize libellés sont conservés en texte simple. Aucun changement appliqué à src.

Depuis la racine du site, vérifier le diff avant intégration.

    git apply --check docs/seo/brouillons/liens-internes-13.patch
    git apply docs/seo/brouillons/liens-internes-13.patch
    git diff -- src/lib/seoPages.ts

Si le code a évolué, vérifier les occurrences restantes avant de reprendre le correctif. Conserver les chemins internes relatifs dans les futurs textes. Tester la compilation habituelle, puis les paragraphes, les FAQ ouvertes et les réponses structurées en prévisualisation. Après publication autorisée, refaire le contrôle sur Fin de chantier Lyon (1), Fin de bail (2), Appartement (3), Maison (4), Déménagement (3) et Bureaux (2 déjà valides).

## Vérifications qui demandent tes accès

- Search Console · pour Maison et Déménagement, relever l’état de l’URL, la date de dernière exploration et la canonique choisie par Google. Comparer les pages de destination sur les mêmes recherches après réexploration.
- Fiche Google · confirmer si Lyon correspond à un établissement réel ou à une zone desservie. Le siège déclaré est à Vienne. Ne pas modifier l’adresse sans confirmation.
- Villeurbanne · proposition ciblée dans nettoyage-fin-de-chantier-villeurbanne.md pour la page existante. Aucun nouveau slug. Ne pas ajouter d’étude de cas avant de disposer d’une intervention vérifiée et d’une autorisation de diffusion.
