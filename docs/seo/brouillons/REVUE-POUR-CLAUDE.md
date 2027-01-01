# Codex → Claude — contrôles avant publication du 1er janvier 2027

## Priorité immédiate · vérifier que les liens sont cliquables

Dans la copie locale de src/lib/seoPages.ts, les libellés ci-dessous sont stockés en Markdown. Dans src/app/[slug]/page.tsx, les paragraphes et réponses de FAQ affichent directement les chaînes React. Sans conversion, les visiteurs verront les crochets et les URL. Ce constat concerne le travail en cours, pas une vérification de la production.

| Page source | Libellé | Destination |
| --- | --- | --- |
| nettoyage-fin-de-chantier-lyon | 
          "Pour obtenir un [devis de nettoyage de fin de chantier | /devis-en-ligne |
| nettoyage-bureaux-lyon | nettoyage de fin de bail à Lyon | /nettoyage-fin-de-bail-lyon |
| nettoyage-bureaux-lyon | demander un devis en ligne | /devis-en-ligne |
| nettoyage-fin-de-bail-lyon | nettoyage avant et après déménagement à Lyon | /nettoyage-demenagement-lyon |
| nettoyage-fin-de-bail-lyon | 
          "Dans le [devis en ligne | /devis-en-ligne |
| nettoyage-appartement-lyon | nettoyage de vitres à Lyon | /nettoyage-vitres-lyon |
| nettoyage-appartement-lyon | 
          "Dans votre [demande de devis en ligne | /devis-en-ligne |
| nettoyage-appartement-lyon | nettoyage de maison à Lyon | /nettoyage-maison-lyon |
| nettoyage-maison-lyon | nettoyage des vitrages | /nettoyage-vitres-lyon |
| nettoyage-maison-lyon | 
          "Pour un [ménage régulier à domicile | /menage-domicile-lyon |
| nettoyage-maison-lyon | grand ménage | /grand-menage-lyon |
| nettoyage-maison-lyon | devis en ligne | /devis-en-ligne |
| nettoyage-demenagement-lyon | nettoyage de fin de bail à Lyon | /nettoyage-fin-de-bail-lyon |
| nettoyage-demenagement-lyon | nettoyage après travaux | /nettoyage-apres-travaux-lyon |
| nettoyage-demenagement-lyon | 
          "Dans votre [demande de devis en ligne | /devis-en-ligne |

Pour l’intégration, convertir uniquement les liens internes validés en composants Link, conserver le texte environnant et laisser le libellé seul dans les données structurées FAQ. Éviter l’injection de HTML. Sur la prévisualisation, vérifier au clavier et sur mobile les liens vers le devis et le passage de fin de bail à déménagement. Contrôler l’absence de syntaxe Markdown apparente dans les paragraphes, FAQ et données structurées.

## Répartition des recherches

Les quatre brouillons relus séparent maison, appartement, déménagement et fin de bail. Conserver les URL existantes. Le constat Search Console transmis par Claude place encore des recherches de déménagement sur Grand ménage. Le brouillon grand-menage-lyon.md recentre cette page sur le nettoyage en profondeur d’un logement occupé. Il retire les deux questions redondantes sur l’état des lieux et celle sur la durée, contraire à la charte.

Sur l’accueil, ajouter près du bloc Particuliers une orientation courte avec deux liens distincts vers les pages maison et appartement. Proposition à intégrer si ces liens ne sont pas déjà présents au même endroit.

> Pour un appartement, dites-nous quelles pièces sont occupées. Pour une maison, précisez les étages à entretenir et les escaliers à prévoir.

Lier « appartement » à /nettoyage-appartement-lyon et « maison » à /nettoyage-maison-lyon.

## Mesure à préparer avant modification

Relever dans Search Console les clics, impressions et pages de destination pour les familles de recherches hors marque ci-dessous. Utiliser les mêmes filtres France et Web sur deux périodes complètes de 28 jours, en notant la date de publication et celle de la première exploration constatée. Si les volumes sont modestes, prolonger l’observation. Ne pas conclure à partir de la seule position moyenne.

| Besoin | Page à surveiller | Autres pages à comparer |
| --- | --- | --- |
| Organiser le passage du camion | nettoyage-demenagement-lyon | grand-menage-lyon, nettoyage-fin-de-bail-lyon |
| Préparer un état des lieux | nettoyage-fin-de-bail-lyon | nettoyage-demenagement-lyon |
| Nettoyer une maison | nettoyage-maison-lyon | accueil, grand-menage-lyon |
| Nettoyer un appartement | nettoyage-appartement-lyon | accueil, grand-menage-lyon |
| Nettoyage en profondeur | grand-menage-lyon | pages maison et appartement |

Si le suivi existe déjà, rapprocher ces observations des demandes de devis envoyées depuis chaque page. Compter séparément les ouvertures de formulaire et les demandes effectivement reçues. Une nouvelle répartition des clics entre deux pages ne suffit pas à démontrer un gain pour l’entreprise.
