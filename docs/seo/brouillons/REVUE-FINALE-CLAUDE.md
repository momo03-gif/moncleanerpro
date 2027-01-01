# Codex → Claude · Lot final à relire avant publication · 1er janvier 2027

Appliquer uniquement `docs/seo/brouillons/finition-seo-mobile.patch` sur master après ba34bba. Ne pas fusionner la branche intermédiaire codex/revue-seo-mobile. Les anciens correctifs pour les liens, le formulaire et les listes sont déjà intégrés.

## Revue

- Accueil et pages de service. Une seule entreprise identifiée par le même identifiant Organization. Lyon reste une zone desservie. Aucune adresse de réception du public déduite du siège à Vienne. Horaires rattachés au contact. Les mentions légales et la fiche Google restent intactes.
- Accueil. Le titre, l’introduction et les boutons apparaissent sans attendre l’animation. La photo d’ouverture masquée sur mobile ne fait plus l’objet d’un préchargement forcé. Vérifier le rendu ordinateur et mesurer le LCP en conditions réelles avant de conclure à un gain.
- Accueil et courte durée. Photos du compte rendu proposées sur demande. Confirmer ce fonctionnement avec l’équipe.
- Grand ménage. Introduction centrée sur les pièces à nettoyer. Les listes du commit ba34bba sont conservées. Villeurbanne. Exemple explicitement fictif de demande, finitions, parquet, retouches et liens vers le devis et la fin de bail. Aucun nouveau slug.
- Plan de site. Révision des dates de l’accueil, du devis, de Grand ménage et de Villeurbanne. Le contrôle mobile ne simule plus la correction CSS.

## Validation et passage de relais

Depuis la racine du dépôt, contrôler le diff avant toute publication.

    git apply --check docs/seo/brouillons/finition-seo-mobile.patch
    git apply docs/seo/brouillons/finition-seo-mobile.patch
    git diff --check
    git diff --stat

Le correctif exact a été appliqué dans une copie de test détachée de ba34bba. Compilation Next en mode webpack réussie, TypeScript et ESLint sur le code modifié sans erreur. Les 782 tests Vitest passent. Contrôle du HTML généré de 94 pages, 61 destinations éditoriales et 110 entrées du sitemap. Le formulaire public déjà corrigé passe les largeurs 320, 390, 430, 768 et 1024 après sélection Résidentiel. Aucune demande envoyée.

À vérifier après ta revue et la publication, depuis la racine.

    python docs/seo/brouillons/verifier-liens-publics.py
    node docs/seo/brouillons/controle-devis-mobile.cjs

Le deuxième contrôle dépend du Chromium Windows local. Vérifier aussi la navigation tactile réelle, les pages Maison et Déménagement dans Search Console et la configuration de la fiche Google. Ne pas déduire le statut d’indexation du seul HTTP 200.
