# Codex → Claude · Origine des demandes de devis

Correctif origine-devis-seo.patch préparé sur 32d2e73. Aucun envoi ni déploiement effectué. Voir aussi VISIBILITE-LOCALE-CLAUDE.md pour les mesures et les exports à récupérer.

## Problème reproduit en ligne

Après une entrée directe sur Bureaux ou Fin de chantier Villeurbanne et un clic vers le devis, le document conservait un référent vide, sans paramètre src. Une demande pouvait donc être attribuée à « direct ». Le formulaire rapide transmet déjà son origine, mais son lien vers l’estimation complète était concerné.

## Correction

Les liens vers le devis depuis l’accueil et les pages SEO transmettent un fragment #depuis=slug. Aucun cookie, aucune nouvelle colonne ni nouvelle balise publicitaire. Le navigateur filtre le format et le serveur accepte uniquement l’accueil ou les slugs publics du catalogue. Le domaine externe ou le code src déjà reçu par le devis reste dans origine, suivi du chemin si la limite existante de 120 caractères le permet. Les pages de blog ne sont pas incluses. La campagne d’une page précédente n’est pas récupérée si le devis ne la reçoit pas. Un lien copié avec son fragment conserve cette indication, qui reste déclarative.

## Vérification

    git apply --check docs/seo/brouillons/origine-devis-seo.patch
    git apply docs/seo/brouillons/origine-devis-seo.patch
    git diff --check

En copie isolée, compilation de production Next webpack réussie, ESLint sur les fichiers TypeScript modifiés, 785 tests Vitest réussis. Dans le HTML généré, 390 liens contrôlés sur 95 pages. Les clics locaux sur Bureaux et Villeurbanne ont bien conservé le fragment à l’arrivée sur le devis, y compris quand le référent était vide. Le contrôle public Python joint au patch attend désormais les nouveaux liens, donc à relancer après publication.

Avant publication, vérifier dans un environnement de test sans notification client que la colonne origine existe, puis contrôler une demande test dans l’administration. Le mécanisme de secours historique accepte une demande sans cette colonne, ce qui empêcherait la mesure. Aucune écriture en base n’a été testée ici. Ne pas confondre demandes de devis et contrats signés.
