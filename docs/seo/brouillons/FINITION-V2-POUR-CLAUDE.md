# Finition v2 pour Claude

Base master 66f5ee2. Cette version remplace la v1. Les photos de fin de passage sont obligatoires à chaque intervention et consultables dans l’application. Les photos fournies pour un devis et les restrictions de prise de vue dans les pièces confidentielles restent distinctes.

| Fichier | Avant | Après |
| --- | --- | --- |
| src/app/accueil/page.tsx | Titre, paragraphe et boutons animés avec délai | Affichage immédiat. Même promesse sur les intervenants, accès aux photos explicite. |
| src/app/accueil/page.tsx | Trois tailles fixes et première image prioritaire | Sous 1024 px, taille déclarée de 0 px. Sinon 480 ou 240 px. Retrait de priority pour éviter le chargement prioritaire sur mobile. |
| src/app/accueil/page.tsx | Sérialisation brute de la FAQ, de l’organisation et du site | Échappement de < en \u003c. Objet et script jsonLdBusiness intégralement conservés. |
| src/app/[slug]/page.tsx | geo.city et sérialisation brute | withinCity en priorité puis city, même échappement. CleaningService conservé. |
| src/app/sitemap.ts | Accueil et devis datés du 29 juillet 2026 | 1er janvier 2027 pour ces deux URL, sans changer la date globale. |
| src/lib/seoPages.ts · grand-menage-lyon | Remise à neuf et répétition des échéances | Surfaces à nettoyer, pièces à garder accessibles après une réception ou une longue fermeture. |
| src/lib/seoPages.ts · nettoyage-fin-de-chantier-villeurbanne | État des lieux répété et assurance sur le parquet | Préparation des accès, exemple aux Gratte-Ciel, FAQ sur parquet, défauts et retouches. |
| src/lib/seoPages.ts · grand ménage, chantier Villeurbanne et nettoyage de nuit | 24 septembre 2026 | 1er janvier 2027 pour refléter les révisions. |

## Suivi photo dans src/lib/seoPages.ts

Extraits repérés par ligne sur HEAD.

| Page et ligne | Avant | Après |
| --- | --- | --- |
| menage-location-courte-duree-lyon L423 | réassort et rapport daté avec photos sur demande | réassort et rapport avec photos à chaque passage |
| menage-location-courte-duree-lyon L425 | vous recevez un rapport daté. Nous pouvons y joindre des photos si vous le souhaitez. | vous retrouvez dans l’application un rapport daté avec les photos de fin de passage. |
| menage-location-courte-duree-lyon L429 | le rapport daté et, si vous le souhaitez, les photos du passage | le rapport daté et les photos de chaque passage dans votre espace |
| menage-location-courte-duree-lyon L440 | avec photos sur demande | avec photos consultables en ligne |
| nettoyage-fin-de-chantier-lyon L806 | Nous pouvons transmettre des photos au propriétaire ou à l’agence qui prépare la visite. | Après chaque intervention, vous pouvez consulter les photos dans votre espace et les montrer au propriétaire ou à l’agence qui prépare la visite. |
| nettoyage-bureaux-lyon L1235 | les photos de fin de passage pour les zones où vous les autorisez | les photos prises à la fin de chaque passage dans les zones autorisées |
| nettoyage-bureaux-lyon L1275 | vous pouvez conserver un suivi écrit sans photo. | nous consignons les tâches par écrit. Vous retrouvez les photos des autres zones dans l’application après chaque passage. |
| entreprise-nettoyage-lyon L2273 | Nous pouvons joindre des photos avec votre accord. | Chaque compte rendu inclut les photos de fin de passage. |
| entreprise-nettoyage-lyon L2345 | Quand une photo aide à vérifier le résultat, nous pouvons joindre des vues avant et après l’intervention. | Nos intervenants doivent prendre des photos à la fin de chaque passage. Vous les consultez dans le compte rendu. |
| nettoyage-fin-de-bail-lyon L3565 | Nous pouvons vous envoyer des photos après le ménage. | Après chaque ménage, vous retrouvez les photos dans votre espace. |
| nettoyage-de-nuit-lyon L7345 | Personne n’est là pour voir. Le compte rendu remplace le contact, avec photos quand c’est utile. | Après chaque passage de nuit, vous pouvez consulter le compte rendu et les photos dans l’application. |
| nettoyage-appartement-lyon L7634 | Si vous gérez le bien à distance, nous pouvons vous transmettre des photos des espaces nettoyés. | Même à distance, vous pouvez consulter les photos des espaces nettoyés après chaque passage dans l’application. |
| nettoyage-maison-lyon L7687 | Si vous souhaitez des photos du passage, vous pouvez les consulter en ligne | Vous pouvez consulter en ligne les photos de chaque passage |
| nettoyage-demenagement-lyon L7859 | Nous pouvons vous envoyer des photos des pièces nettoyées, notamment des rangements avant que vous y déposiez vos affaires. | Après chaque passage, vous pouvez consulter les photos des pièces nettoyées dans votre espace avant d’y déposer vos affaires. |

## Vérification avant intégration

Lancer `git apply --check docs/seo/brouillons/finition-seo-mobile-v2.patch` à la racine. Après application locale, lancer le build. Vérifier à 375 et 1024 px le premier affichage et les requêtes des trois images. Comparer le script entreprise à celui de HEAD, lire les autres scripts avec JSON.parse et vérifier la ville d’un arrondissement. Contrôler les cinq dates du sitemap, puis la description, l’introduction, le point fort et la liste de la page location courte durée.
