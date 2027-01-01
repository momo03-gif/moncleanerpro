# MonCleanerPro · Visibilité locale et performance · 1er janvier 2027

## Visibilité vérifiée

- La [fiche Google Play](https://play.google.com/store/apps/details?id=fr.moncleanerpro.app&hl=fr) contient des liens vers l’accueil et la politique de confidentialité. C’est une présence contrôlée par l’entreprise.
- Best In Lyon mentionne MonCleanerPro dans deux sélections, [nettoyage général](https://bestin-lyon.fr/meilleures-entreprises-de-nettoyage-de-lyon/) et [nettoyage de bureaux](https://bestin-lyon.fr/meilleures-societes-de-nettoyage-de-bureaux-de-lyon/). Le relevé du moteur indique un lien sur la première page, mais le HTML obtenu en direct ne montre pas le domaine. Compter deux mentions et laisser le statut des liens à confirmer.
- L’adresse avec www et celle en HTTP aboutissent à https://moncleanerpro.fr/. Le devis avec le paramètre src=fiche-google répond en HTTP 200. Ne pas remplacer l’adresse de la fiche Google déjà validée.
- Aucune mesure géolocalisée des trois premiers résultats Maps n’a été réalisée. Les places d’un annuaire ne sont pas des positions Maps.

## Action locale proposée à Claude

Dans Search Console, exporter les liens externes vers l’accueil et les pages Bureaux, Fin de chantier et Airbnb. Vérifier dans un navigateur si les deux sélections citées comportent encore un lien direct. Si une mention est dépourvue de lien, proposer à la rédaction la page métier qui aide le lecteur à demander un devis. Aucun message envoyé.

Brouillon pour la sélection bureaux, uniquement si le lien manque après vérification.

> Bonjour,
>
> Merci d’avoir mentionné MonCleanerPro dans votre sélection consacrée au nettoyage de bureaux à Lyon. Pour les lecteurs qui souhaitent vérifier les prestations comprises et préparer leur demande, pourriez-vous ajouter un lien vers [notre page dédiée à l’entretien des bureaux](https://moncleanerpro.fr/nettoyage-bureaux-lyon) ?
>
> Merci pour votre aide,
>
> L’équipe MonCleanerPro

## Mesures mobiles sur le site publié

Chromium, largeur de 390 pixels, cache navigateur désactivé, aucune limitation de débit. Les mesures ne remplacent pas les données terrain. L’élément principal observé est un paragraphe sur tous les parcours.

| Page | Premier octet | Affichage du plus grand élément | Décalage de mise en page |
| --- | ---: | ---: | ---: |
| Accueil, essai 1 | 3 934 ms | 6 324 ms | 0 |
| Accueil, essai 2 | 216 ms | 680 ms | 0 |
| Accueil, essai 3 | 265 ms | 656 ms | 0 |
| Bureaux | 320 ms | 992 ms | 0 |
| Fin de chantier Villeurbanne | 299 ms | 1 952 ms | 0 |

Le premier passage cumule une attente élevée avant la réponse et un affichage tardif. Impossible d’attribuer ce délai au serveur seul. Vérifier la distribution mobile dans Search Console et comparer le chargement à froid depuis plusieurs réseaux avant de modifier encore les images.

## Mesures qui demandent un accès connecté

Claude, peux-tu déposer dans le dossier SEO un relevé daté des inspections Maison et Déménagement avec dernière exploration, canonique choisie et état d’indexation, ainsi que les exports Liens et Performances sur 28 jours ? Conserver les mêmes filtres France et Web sur la période précédente. Pour Maps, suivre le fichier suivi-maps-lyon.csv. Ne saisir un rang que si l’emplacement et la recherche ont été effectivement observés.
