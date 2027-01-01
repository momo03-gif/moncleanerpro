# Corrections des listes des 25 pages de Lyon

Base `6d9dec9` · 102 changements proposés dans `src/lib/seoPages.ts`. Les numéros commencent à 1. Chaque ligne de points forts regroupe le titre et son texte.

## Vérification avant intégration

Depuis la racine, exécuter `git apply --check docs/seo/brouillons/corrections-listes-25-pages.patch`. Après application, relire `git diff -- src/lib/seoPages.ts` et vérifier les listes et les liens sur les pages concernées.

Les cinq champs ont été relus sur les 25 pages. Tous les mots-clés restent inchangés. Seul le surtitre de la page appartement change. Les 138 destinations de `related` existent avant et après correction, sans doublon par page ni lien vers soi-même. Les substitutions sont éditoriales. Les délais de devis et les mentions de durée d’engagement restent admis.

**Point à arbitrer avant publication.** Sur `menage-location-courte-duree-lyon`, l’introduction annonce encore « Après chaque intervention, vous recevez un rapport photo daté. » Les listes rendent les photos facultatives conformément à la demande. Proposition hors correctif pour l’introduction — « Après chaque intervention, vous recevez un rapport daté. Nous pouvons y joindre des photos si vous le souhaitez. »

## nettoyage-hotel-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Cadence hôtelière tenue — Rotation rapide des chambres entre deux clients, avec un standard constant même en forte occupation. | Chambres à blanc et recouches — Nous organisons les passages avec la réception ou la gouvernante selon les départs et les arrivées. | Distinguer les chambres occupées des départs sans promettre de rapidité. |
| highlights 2 | Chambres & parties communes — Salles de bains, literie, sols, accueil, couloirs et espaces communs : tout est couvert. | Chambres et espaces communs — Nous entretenons les chambres, l’accueil et les espaces communs convenus avec votre équipe. | Éviter de couvrir implicitement toutes les tâches du petit-déjeuner. |
| includes 1 | Remise en état des chambres entre séjours | Recouche en cours de séjour ou remise à blanc au départ | Reprendre les deux cas du planning hôtelier. |

## menage-location-courte-duree-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 3 | Propriétaires non résidents — Vous ne vivez pas à Lyon ? Le rapport photo après chaque passage remplace le contrôle sur place. | Suivi à distance — Vous pouvez consulter le rapport daté et, si vous le souhaitez, les photos du passage. | Distinguer le rapport des photos facultatives. |
| includes 8 | Rapport photo daté après chaque intervention | Rapport daté après chaque intervention, avec photos sur demande | Garder le choix des photos. |
| includes 4 | Réassort des consommables et de la vaisselle manquante | Réassort des consommables et de la vaisselle selon vos consignes et les réserves disponibles | Ne pas promettre l’achat de vaisselle. |

## nettoyage-ehpad-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Protocoles d’hygiène stricts — Des procédures adaptées aux environnements sensibles, appliquées avec méthode. | Protocole de l’établissement — Nous suivons les consignes de chaque unité pour l’accès aux chambres et l’entretien des surfaces. | La résidence fixe les consignes. |
| includes 2 | Désinfection des sanitaires et surfaces de contact | Désinfection des sanitaires et points de contact selon le protocole de l’établissement | Respecter les consignes de chaque unité. |

## nettoyage-fin-de-chantier-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 2 | Traces, projections, adhésifs — Peinture, plâtre, colle, silicone, étiquettes et films de protection retirés sans abîmer les supports neufs. | Traces et protections — Nous repérons avec vous les films à retirer et adaptons le traitement des traces au support. | Certains films doivent rester en place. |
| includes 1 | Retrait des protections, films, adhésifs et étiquettes | Retrait des protections, films et adhésifs désignés avec vous | Préserver les films permanents. |
| includes 2 | Dépoussiérage de haut en bas (plafonds, luminaires, points hauts) | Dépoussiérage de haut en bas, y compris les points hauts accessibles | Limiter les hauteurs à celles accessibles. |
| includes 4 | Élimination des projections de peinture, plâtre, colle et silicone | Traitement des projections de peinture, de plâtre, de colle et de silicone selon le support | Éviter de garantir la disparition de toute trace. |
| includes 5 | Nettoyage des vitres, encadrements et rebords, sans traces | Nettoyage des faces vitrées accessibles, des encadrements et des rebords prévus au devis | Tenir compte des accès et du devis. |
| highlights 1 | La poussière traitée à la source — Dépoussiérage de haut en bas, points hauts et recoins compris — pas un simple passage d’aspirateur qui la remet en suspension. | Dépoussiérage de haut en bas — Nous commençons par les points hauts accessibles avant de reprendre les recoins et les sols. | Aligner les points hauts sur les accès réels. |

## prix-nettoyage-fin-de-chantier-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Estimation immédiate — Décrivez votre bien et vos besoins en ligne : vous obtenez une fourchette tout de suite, sans attendre un rappel. | Estimation en ligne — Décrivez les pièces concernées, les traces et les accès pour obtenir une estimation en ligne. | Supprimer la fourchette et distinguer estimation et devis écrit. |
| includes 4 | La durée estimée et le nombre d’intervenants prévus | Le nombre d’intervenants prévus et les zones à nettoyer | Retirer la durée du ménage. |
| includes 1 | Une estimation immédiate à partir de votre description | Une estimation en ligne selon les pièces et les travaux décrits | Reprendre la formulation du point fort. |

## grand-menage-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 2 | Ponctuel ou avant/après — Idéal pour un déménagement, une entrée dans les lieux ou après une réception. | Grand ménage ponctuel — Nous reprenons les pièces qui demandent un nettoyage en profondeur, par exemple avant une mise en vente. | Réserver le déménagement à sa page. |
| related 1 | nettoyage-fin-de-bail-lyon | nettoyage-demenagement-lyon | Orienter directement les demandes liées au transport. La fin de bail reste liée dans le texte. |

## nettoyage-bureaux-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| includes 1 | Entretien des postes de travail et surfaces | Entretien des parties dégagées des postes de travail | Respecter les dossiers laissés sur place. |
| includes 4 | Sols, vitres intérieures et espaces communs | Sols et espaces communs, vitres intérieures selon le planning convenu | Distinguer le lavage périodique des vitres. |
| includes 5 | Gestion des corbeilles et réassort consommables | Vidage des corbeilles prévues et réassort des consommables si vous nous le confiez | Le réassort est facultatif. |
| highlights 3 | Postes & espaces communs — Bureaux, salles de réunion, sanitaires, cuisine et accueil : un standard constant partout. | Postes et espaces communs — Nous définissons avec vous les surfaces à entretenir et la fréquence de passage dans chaque espace. | Éviter une prestation uniforme dans toutes les pièces. |

## nettoyage-copropriete-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Parties communes complètes — Halls, escaliers, paliers, ascenseurs, local vélos et local poubelles : rien n’est laissé de côté. | Parties communes — Nous repérons avec le syndic les entrées, paliers, escaliers, ascenseurs et locaux à entretenir. | Les zones varient selon l’immeuble. |
| highlights 2 | Passages réguliers fiables — Une fréquence tenue dans la durée, sans oublis, avec un interlocuteur pour le syndic. | Fréquence par zone — Nous adaptons les passages à la fréquentation du hall et des étages avec le syndic. | Retirer la garantie absolue d’absence d’oubli. |
| highlights 3 | Sortie / rentrée des bacs — Gestion des conteneurs et entretien du local poubelles, selon le calendrier de collecte. | Gestion des bacs — Nous convenons avec le syndic des tâches confiées à notre équipe et de celles que garde le gardien. | Le gardien peut conserver la sortie des bacs. |
| includes 4 | Local poubelles et sortie / rentrée des bacs | Entretien du local poubelles, sortie et rentrée des bacs selon le cahier des charges | Préciser la répartition contractuelle. |
| related 5 | nettoyage-eglise-lieu-de-culte-lyon | contrat-nettoyage-entreprise-lyon | Le cahier des charges du syndic est plus pertinent qu’un lieu de culte. |

## nettoyage-vitres-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 2 | Commerces & particuliers — Vitrines de magasins, façades vitrées de bureaux, fenêtres et baies de logements. | Vitrines, fenêtres et baies — Nous vérifions quelles faces sont accessibles depuis le sol ou l’intérieur du bâtiment. | Écarter toute promesse de façade en hauteur. |
| includes 2 | Vitrines et façades vitrées de commerces | Vitrines et parois vitrées de commerces accessibles depuis le sol ou l’intérieur | Appliquer la même limite aux commerces. |
| includes 4 | Encadrements, rebords et traces nettoyés | Cadres, rebords et parties accessibles des rails, sans démontage | Reprendre la limite donnée pour les baies. |

## nettoyage-commerce-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 2 | La vitrine en priorité — C’est le premier contact avec le passant. Vitrage, encadrements et devanture traités sans traces. | Entretien de la vitrine — Nous vérifions avec vous les faces accessibles et les films ou lettrages à préserver. | Tenir compte de la grille et des adhésifs. |
| includes 2 | Vitrine, devanture et surfaces vitrées sans traces | Vitrine et devanture selon les accès et les faces convenues | La vitrine peut être prévue séparément. |

## nettoyage-restaurant-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 3 | Dégraissage en profondeur — Sols de cuisine, plinthes, carrelages muraux et abords de plonge : la graisse s’accumule là où on ne regarde plus. | Cuisine selon votre plan de nettoyage — Nous dégraissons les sols, plinthes, carrelages et abords de plonge que vous nous confiez. | Respecter la répartition avec la brigade. |
| includes 3 | Dégraissage des sols et carrelages muraux de cuisine | Dégraissage des sols et carrelages muraux de cuisine prévus dans votre plan | Limiter la cuisine aux surfaces confiées. |
| includes 4 | Abords de plonge, plinthes et siphons de sol | Abords de plonge, plinthes et siphons de sol selon vos consignes | Respecter le plan du restaurant. |
| includes 5 | Vitrerie intérieure, devanture et terrasse vitrée | Vitrerie accessible de la salle, de la devanture et de la terrasse selon le devis | La terrasse dépend du périmètre retenu. |
| includes 6 | Sortie des déchets et entretien du local poubelles | Sortie des déchets et entretien du local poubelles si vous nous les confiez | Le restaurant peut garder ces tâches. |

## nettoyage-cabinet-medical-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Points de contact systématiques — Poignées, interrupteurs, accoudoirs, comptoir d’accueil, terminaux de paiement : traités à chaque passage, pas une fois par semaine. | Points de contact — Nous traitons les poignées, interrupteurs et accoudoirs prévus. Pour le terminal de paiement, nous suivons les consignes d’entretien de l’appareil. | Distinguer le terminal des surfaces courantes. |
| highlights 2 | Du plus propre au plus sale — Un ordre d’intervention strict et du matériel distinct par zone, pour ne jamais transférer de contamination d’une pièce à l’autre. | Du plus propre au plus sale — Nous suivons l’ordre prévu et utilisons du matériel distinct par zone. | Supprimer la garantie de risque zéro. |
| includes 2 | Salle de soins : surfaces, mobilier et sols | Salles de consultation — sols et mobilier courant dégagé uniquement | Exclure les surfaces de soins. |
| includes 5 | Sanitaires désinfectés et réapprovisionnés | Désinfection des sanitaires et réassort convenu | Le réassort dépend de l’accord. |
| includes 6 | Gestion des corbeilles et des déchets non médicaux | Vidage des seules corbeilles identifiées pour les déchets non médicaux | Respecter le tri défini par le cabinet. |
| related 4 | nettoyage-tassin-la-demi-lune | entreprise-nettoyage-lyon | Remplacer le renvoi isolé vers Tassin par le suivi des locaux professionnels. |

## nettoyage-clinique-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 2 | Du plus propre au plus sale — Matériel distinct par zone et ordre d’intervention strict, pour ne jamais transférer de contamination d’un secteur à l’autre. | Du plus propre au plus sale — Nous utilisons du matériel distinct par zone et suivons l’ordre fixé par votre protocole. | Supprimer la garantie de risque zéro. |
| highlights 3 | Chambres remises en état — Remise en état de la chambre à la sortie du patient, pour qu’elle soit prête à l’accueil suivant sans attendre. | Chambres occupées et sorties — Nous distinguons avec votre équipe l’entretien des chambres occupées et les tâches prévues à la sortie du patient. | Distinguer les deux situations sans promettre une disponibilité immédiate. |
| includes 1 | Chambres : surfaces, mobilier, points de contact, sanitaires et sols | Entretien des chambres occupées selon le protocole de la clinique | Limiter les surfaces aux tâches confiées. |
| includes 2 | Remise en état complète de la chambre à la sortie du patient | Remise en état de la chambre à la sortie selon le protocole de la clinique | Éviter une prise en charge intégrale implicite. |
| includes 4 | Hall d’accueil, salles d’attente et salles de consultation | Hall et salles d’attente. En salle de consultation libre, uniquement les sols et le mobilier courant prévus au protocole | Délimiter les surfaces en consultation. |
| includes 8 | Gestion des corbeilles et des déchets non médicaux | Vidage des corbeilles désignées pour les déchets non médicaux | Limiter la collecte aux corbeilles indiquées. |

## nettoyage-laboratoire-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 2 | Sols et circulations — Sols des laboratoires, couloirs, escaliers et ascenseurs entretenus avec des méthodes adaptées aux revêtements techniques. | Sols et circulations — Nous délimitons avec votre responsable qualité les sols autorisés et les circulations à entretenir. Les salles propres sont exclues. | Un accès physique ne suffit pas à autoriser le nettoyage. |
| includes 1 | Sols des laboratoires et des zones techniques accessibles | Sols des zones autorisées par le laboratoire, hors salles propres | Conserver la limite dans la liste. |
| includes 7 | Corbeilles et déchets non dangereux | Vidage des corbeilles ordinaires désignées par votre équipe | Ne pas inclure tous les déchets non dangereux. |

## menage-domicile-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Un intervenant attitré — La même personne d’une fois sur l’autre : elle connaît votre logement, vos priorités et vos habitudes. | Votre intervenant habituel — Nous prévoyons la même personne pour les passages réguliers et organisons un remplacement en cas d’absence. | Tenir compte des remplacements. |
| related 5 | nettoyage-croix-rousse | femme-de-menage-lyon | Privilégier le service cité dans le lot 5 au quartier. |
| related 6 | nettoyage-lyon-6-tete-dor | prix-menage-domicile-lyon | Orienter vers la préparation du devis à domicile. |

## entreprise-nettoyage-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 2 | Des équipes salariées et formées — Les mêmes intervenants reviennent chez vous. Un site tenu par des visages qui changent chaque semaine n'est jamais tenu longtemps. | Des équipes salariées et formées — Nous organisons les passages et les remplacements selon les consignes de votre site. | Éviter la comparaison dévalorisante et prévoir les absences. |
| highlights 3 | Ce qui est fait est écrit — Chaque intervention est tracée dans notre application : heure d'arrivée, prestations réalisées, anomalies constatées, photos si nécessaire. | Compte rendu dans l’application — Vous retrouvez les tâches réalisées et les anomalies signalées. Nous pouvons joindre des photos avec votre accord. | Les photos sont facultatives. |
| includes 1 | Une visite ou un échange précis avant tout chiffrage | Une visite des locaux avant le devis ferme | L’estimation en ligne peut précéder la visite. |
| highlights 1 | Un interlocuteur, pas un standard — Vous parlez à la personne qui connaît votre site et votre planning, pas à un service client qui découvre votre dossier à chaque appel. | Un interlocuteur pour votre site — Vous pouvez revoir le planning avec la personne qui connaît vos locaux et les consignes d’accès. | Retirer la comparaison avec un service client anonyme. |

## nettoyage-salle-de-sport-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Passages hors affluence — Tôt le matin, en milieu d’après-midi ou après fermeture : le nettoyage ne se fait pas au milieu des adhérents. | Passages hors affluence — Nous organisons le nettoyage par zone selon les cours et les accès disponibles pour les adhérents. | Le club peut rester ouvert. |
| highlights 3 | Le matériel désinfecté, pas juste essuyé — Poignées, réglages, assises, tapis de sol : les surfaces de contact sont traitées avec un temps de pose respecté. | Surfaces de contact accessibles — Nous désinfectons les poignées, réglages et assises accessibles selon les consignes du club. | Éviter de promettre la désinfection de tout l’appareil. |
| includes 1 | Désinfection des surfaces de contact du matériel cardio et musculation | Désinfection des surfaces de contact accessibles des appareils de cardio et de musculation | Exclure les parties internes. |

## nettoyage-ecole-creche-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Produits adaptés au jeune public — Choix des produits et rinçage des surfaces à hauteur d’enfant : ce qui est touché et porté à la bouche ne garde pas de résidu. | Entretien des surfaces à hauteur d’enfant — Nous suivons vos consignes pour les produits et le rinçage des surfaces confiées à notre équipe. | Éviter une garantie de résidu nul et toute ambiguïté sur les jouets. |
| highlights 2 | Hors présence des enfants — Interventions avant l’ouverture ou après la fermeture. Un local en cours de nettoyage n’est pas un local où l’on accueille. | Hors présence des enfants — Nous intervenons après le départ des enfants ou, à votre demande, dans une zone isolée qui leur est inaccessible. | Conserver l’exception prévue en période d’accueil. |
| includes 2 | Dortoirs, lits et mobilier de couchage | Dortoirs, sols entre les lits et sous les couchages accessibles | Le texte ne confie ni les lits ni le linge. |
| related 2 | nettoyage-cabinet-medical-lyon | nettoyage-vitres-lyon | La vitrerie est prévue pendant les fermetures. |
| related 3 | nettoyage-ehpad-lyon | nettoyage-bureaux-lyon | Les locaux administratifs figurent dans la prestation. |
| highlights 3 | Personnel stable et déclaré — Les mêmes intervenants reviennent, connus de l’équipe. Dans ces établissements, le passage d’inconnus n’est pas neutre. | Équipe et consignes — Nous reprenons avec votre équipe les consignes propres à chaque pièce. | Éviter la promesse de personnel immuable. |

## nettoyage-entrepot-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Sols traités mécaniquement — Autolaveuse adaptée à la surface et au revêtement. Au-delà de quelques centaines de mètres carrés, le manuel ne tient ni le délai ni le résultat. | Entretien des sols — Nous choisissons l’autolaveuse en fonction du revêtement et de la largeur disponible dans les allées. | Retirer le seuil de surface non étayé. |
| highlights 2 | La poussière traitée en hauteur — Racks, poutres, gaines, luminaires, grilles de ventilation : c’est là qu’elle se reconstitue, et donc là qu’il faut aller la chercher. | Dépoussiérage en hauteur — Nous repérons avec vous les racks et structures accessibles en fonction du stock et des accès disponibles. | Limiter les hauteurs aux parties accessibles. |
| includes 2 | Dégagement des zones de sécurité et reprise des marquages au sol | Nettoyage des zones de sécurité et des marquages au sol, sans remise en peinture | Distinguer lavage et réfection. |
| includes 3 | Dépoussiérage des racks, structures et hauteurs accessibles en nacelle ou à la perche | Dépoussiérage des parties accessibles des racks et structures, à la perche ou en nacelle selon les accès | Ne pas promettre le déplacement des stocks. |

## nettoyage-industriel-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 2 | Votre production reste à vos équipes — Machines, postes de travail et déchets de production restent à vous. Notre périmètre est écrit avant le premier passage. | Locaux industriels — Nous entretenons les locaux et les sols accessibles. Les machines, lignes, postes et déchets de production restent exclus, même à l’arrêt. | Maintenir les exclusions pendant les arrêts. |
| highlights 3 | Calé sur vos arrêts — Arrêt de ligne, maintenance programmée, fermeture estivale : les remises en état lourdes se font quand la production s’arrête. | Arrêts techniques — Nous planifions avec vous la remise en état des zones libérées par vos équipes. | Limiter l’intervention aux locaux disponibles. |
| includes 2 | Allées de circulation, marquages au sol et zones de sécurité dégagés | Nettoyage des allées dégagées, des marquages au sol et des zones de sécurité accessibles | Le site libère les zones de travail. |
| includes 6 | Remise en état complète pendant les arrêts techniques | Remise en état des locaux accessibles pendant les arrêts techniques | Écarter la remise en état des équipements. |
| commentaire | le site de PRODUCTION (ateliers, sols gras, machines à l'arrêt, arrêts techniques), là où la page entrepôt traite le stockage et la logistique. | les sols et circulations des ateliers (machines exclues même à l’arrêt), là où la page entrepôt traite le stockage et la logistique. | Éviter qu’une future rédaction inclue les machines à l’arrêt. |

## nettoyage-fin-de-bail-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Sur le calendrier de l'état des lieux — Nous nous calons sur votre date de rendez-vous, pas l'inverse. L'intervention a lieu avant, jamais le matin même dans l'urgence. | Avant l’état des lieux — Nous convenons d’un passage qui vous laisse le temps de vérifier le logement avant la remise des clés. | Reprendre la marge de vérification sans interdire un créneau. |
| highlights 2 | Les points réellement contrôlés — Nous traitons en priorité ce que regarde un état des lieux : cuisine, sanitaires, vitrages, sols, traces et fixations murales. | Préparation de la visite de sortie — Nous vérifions la cuisine, les sanitaires, les vitrages, les sols et les traces nettoyables sur les murs. | Écarter les réparations et les fixations murales. |
| highlights 3 | Logement vide ou encore meublé — Nous intervenons dans les deux cas. Un logement entièrement vidé se traite mieux et plus vite — nous vous le disons si ça vaut le coup d'attendre. | Logement vide ou encore meublé — Indiquez-nous les meubles qui resteront sur place pour repérer les surfaces accessibles. | Supprimer la comparaison de rapidité. |
| includes 5 | Traces sur les murs, interrupteurs, poignées et portes | Traces nettoyables sur les murs, entretien des interrupteurs, poignées et portes | Distinguer salissure et peinture abîmée. |
| related 4 | nettoyage-apres-travaux-lyon | nettoyage-demenagement-lyon | Relier la remise des clés au départ du mobilier. |

## prix-nettoyage-bureaux-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Un prix par passage, stable — Une fois le périmètre écrit, le montant ne bouge pas d'un mois à l'autre. Aucune régularisation surprise en fin de trimestre. | Estimation en ligne — Indiquez les surfaces à entretenir, les pièces concernées et la fréquence souhaitée. | Remplacer la garantie de facturation mensuelle par la première étape du devis. |
| highlights 2 | Devis écrit sous 24h — Après une visite ou un échange détaillé, un devis poste par poste, sans engagement de durée. | Devis écrit sous 24h — Après la visite des bureaux, nous détaillons les prestations et leurs fréquences dans un devis ferme, sans engagement de durée. | Un échange seul ne remplace pas la visite. |
| includes 1 | Une visite des locaux avant tout chiffrage | Une visite des bureaux avant le devis ferme | L’estimation en ligne reste possible avant la visite. |
| includes 3 | La durée prévue de chaque passage et le nombre d'intervenants | Le nombre d’intervenants et la fréquence des passages | Retirer la durée du ménage. |
| includes 2 | Un devis détaillé poste par poste, avec les fréquences | Un devis détaillé poste par poste, avec les opérations périodiques à part | Distinguer les tâches périodiques sans répéter les fréquences. |

## nettoyage-appartement-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| eyebrow | Appartement & maison | Appartements | Réserver les maisons à leur page. |
| highlights 1 | La prestation selon la situation — Emménagement, déménagement, logement encrassé ou entretien courant : chaque cas a sa méthode et son périmètre. | Entretien ou remise en état — Nous définissons avec vous les pièces à entretenir régulièrement et les surfaces à reprendre en profondeur. | Centrer le choix sur l’état de l’appartement. |
| highlights 2 | Appartement ou maison — Étages sans ascenseur, parquets anciens, maison sur plusieurs niveaux : nous préparons l’intervention en fonction du logement réel. | Accès à l’appartement — Précisez l’étage, la présence d’un ascenseur et les pièces qui resteront occupées. | Retirer la maison et garder les contraintes d’accès. |
| includes 1 | Nettoyage complet de logement vide (emménagement, déménagement) | Nettoyage d’un appartement vide ou meublé selon les surfaces accessibles | Laisser le calendrier du transport à la page déménagement. |

## nettoyage-maison-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 2 | Le même intervenant à chaque passage — Pour un entretien régulier, la même personne revient : elle connaît votre maison, vos habitudes et vos surfaces fragiles. | Votre intervenant habituel — Pour l’entretien régulier, nous prévoyons la même personne et organisons son remplacement en cas d’absence. | Prévoir les absences évoquées dans la FAQ. |
| highlights 3 | Photos et suivi en ligne — Chaque passage est enregistré avec des photos du résultat, que vous consultez sans être sur place. | Suivi en ligne — Si vous souhaitez des photos du passage, vous pouvez les consulter en ligne et nous indiquer les points à revoir. | Les photos restent facultatives. |
| highlights 4 | Reprise sous 48h — Un point ne vous convient pas ? Signalez-le sous 48h, nous repassons sans frais. | Points à revoir — Indiquez-nous l’étage, la pièce et la surface à reprendre. | Éviter de confondre délai de signalement et délai de reprise. |
| includes 1 | Dépoussiérage de toutes les pièces, y compris les points hauts accessibles | Dépoussiérage des pièces convenues et des points hauts accessibles | Certaines pièces peuvent rester fermées. |
| includes 3 | Salles de bains et WC de chaque niveau : détartrage, joints, robinetterie, miroirs | Détartrage et entretien des salles de bains et WC aux étages convenus | Respecter le choix par étage. |
| includes 5 | Sols de toutes les pièces, plinthes et angles | Sols, plinthes et angles des pièces retenues | Éviter d’inclure toute la maison par défaut. |

## nettoyage-demenagement-lyon

| Champ | Avant | Après | Raison |
|---|---|---|---|
| highlights 1 | Le bon moment : logement vide — Nous intervenons une fois les meubles partis, ou avant leur arrivée : c'est là qu'on atteint tout, derrière comme dessous. | Accès aux pièces — Nous intervenons avant l’arrivée des meubles ou après leur départ. Si des cartons restent sur place, nous repérons avec vous les zones libres. | Prévoir les départs en plusieurs étapes. |
| highlights 3 | Intérieur des rangements inclus — Placards, tiroirs, réfrigérateur, four : ce qu'on remplit en premier en arrivant, et ce qu'on oublie en partant. | Rangements et appareils vides — Nous nettoyons les placards et tiroirs libérés ainsi que les appareils prévus au devis. | Tenir compte des rangements encore occupés. |
| includes 1 | Intérieur et extérieur des placards, tiroirs et rangements | Intérieur et extérieur des placards, tiroirs et rangements libérés | Ne pas inclure les rangements encore pleins. |
| includes 5 | Traces sur les murs, portes, interrupteurs et poignées | Traces nettoyables sur les murs, portes, interrupteurs et poignées | Distinguer les salissures des différences de teinte. |
