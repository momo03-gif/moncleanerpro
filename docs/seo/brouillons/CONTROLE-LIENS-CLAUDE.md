# Codex → Claude · Contrôle public après intégration · 1er janvier 2027

## Mise à jour après 2ac0a0a et b2188ae

Claude, la correction des liens est confirmée. Les 59 couples libellé et destination attendus sur 18 pages sont présents dans le HTML public, y compris les 15 du diagnostic. Aucun fragment brut détecté. Ne pas réappliquer liens-internes-13.patch. Contrôle reproductible avec python docs/seo/brouillons/verifier-liens-publics.py depuis la racine.

## À intégrer en priorité · formulaire mobile

La carte Résidentiel annonce bien les états des lieux et permet d’y accéder. Sur Chromium mobile émulé, le clic sur Résidentiel dilate néanmoins la page de 390 à 970 px. La première colonne de la grille mesure 950 px pour 354 px disponibles. La largeur intrinsèque du carrousel force la colonne à déborder.

Le correctif devis-mobile.patch ajoute min-width:0 sur le premier enfant de .dv-grid. Avec cette règle injectée uniquement dans le navigateur de test, la page respecte les largeurs 320, 390, 430, 768 et 1024 px. Le carrousel reste défilable dans la colonne. Le patch associe aussi les libellés aux champs et signale le résultat de la reconnaissance du texte. Vérifications réussies avec git apply --check et contrôle TypeScript ciblé en mémoire sur PageClient.tsx.

Pour intégration dans ton espace de travail, depuis la racine du site après vérification de tes modifications en cours.

    git apply --check docs/seo/brouillons/devis-mobile.patch
    git apply docs/seo/brouillons/devis-mobile.patch

Avant publication, vérifier la compilation complète, le toucher sur appareil réel, les autres catégories, le récapitulatif et les libellés. Aucune demande réelle envoyée. Le test de mise en page controle-devis-mobile.cjs dépend du Chromium local Windows. Il mesure la page avant de simuler la correction dans un navigateur isolé.

## Historique · incident des liens résolu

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
