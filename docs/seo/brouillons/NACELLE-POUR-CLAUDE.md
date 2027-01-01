# Nacelle et photos · relecture Claude

Le 01/01, l’utilisateur a confirmé que MonCleanerPro dispose d’une nacelle. Son utilisation dépend des accès et doit figurer au devis. Les travaux sur cordes restent exclus. Pour la location courte durée, le rapport reste systématique et les photos sont facultatives, comme dans la liste des prestations.

**Avant publication**, harmoniser aussi les conditions générales. La ligne 157 de `src/app/conditions-generales/page.tsx` exclut encore la nacelle. Ce fichier est hors patch.

Depuis la racine, vérifier avec `git apply --check docs/seo/brouillons/corrections-nacelle.patch` sur HEAD `ba34bba`. Le patch `finition-seo-mobile.patch` reprend la même introduction sur les photos. Intégrer cette modification une seule fois. Contrôler les FAQ affichées et les données structurées après intégration.

Extraits modifiés dans `src/lib/seoPages.ts`. Les lignes renvoient à la version avant application.

## `menage-location-courte-duree-lyon`

| Ligne | Avant | Après |
|---|---|---|
| 423 | rapport photo après chaque passage. | rapport daté avec photos sur demande. |
| 425 | Après chaque intervention, vous recevez un rapport photo daté. | Après chaque intervention, vous recevez un rapport daté. Nous pouvons y joindre des photos si vous le souhaitez. |

## `nettoyage-vitres-lyon`

| Ligne | Avant | Après |
|---|---|---|
| 1414 | Nettoyage de vitres à Lyon pour logements, bureaux et commerces. Vitrages accessibles depuis le sol ou l’intérieur, cadres, rebords et rails de baies. | Nettoyage de vitres à Lyon pour logements, bureaux et commerces. Cadres, rebords et rails de baies. Nacelle selon les accès, à prévoir au devis. |
| 1419 | Nous vérifions quelles faces sont accessibles depuis le sol ou l’intérieur du bâtiment. | Nous vérifions quelles faces sont accessibles depuis le sol, depuis l’intérieur ou en nacelle. |
| 1424 | Vitrines et parois vitrées de commerces accessibles depuis le sol ou l’intérieur | Vitrines et parois vitrées de commerces, en nacelle si les accès le permettent et si le devis le prévoit |
| 1437 | Nous indiquons au devis les surfaces que nous pouvons traiter. Nous ne réalisons pas de travaux sur cordes, en nacelle ou sur plateforme élévatrice. Si seule la face intérieure d’un vitrage est accessible, vous pouvez nous confier cette face et faire traiter l’extérieur séparément. | Selon les accès, nous pouvons prévoir au devis le lavage en nacelle des faces extérieures, hors travaux sur cordes. |
| 1511 | Oui, si elle est accessible en sécurité depuis le sol.  | Oui, depuis le sol ou, si les accès le permettent, en nacelle sur devis.  |

## `nettoyage-commerce-lyon`

| Ligne | Avant | Après |
|---|---|---|
| 1578 | sur les parties accessibles depuis le sol | sur les parties accessibles depuis le sol ou, selon les accès, en nacelle sur devis |
| 1643 | Nous cherchons avec vous un créneau qui laisse la devanture accessible depuis le sol. | Nous vérifions les accès pour prévoir au devis un lavage depuis le sol ou en nacelle. |

## `nettoyage-lyon-confluence`

| Ligne | Avant | Après |
|---|---|---|
| 2607 | Ensuite l’accessibilité réelle : ce qui est atteignable depuis l’intérieur ou depuis une perche relève de nous, ce qui exige un accès sur cordes relève d’un métier réglementé distinct que nous ne pratiquons pas et que nous vous disons de faire appel à un spécialiste plutôt que de bricoler. | Ensuite, nous vérifions les accès pour prévoir au devis un lavage depuis l’intérieur, à la perche ou en nacelle, hors travaux sur cordes. |
| 2624 | Uniquement ce qui est atteignable depuis l’intérieur ou à la perche. Les travaux sur cordes relèvent d’un métier réglementé distinct : nous vous orientons vers un spécialiste plutôt que de bricoler une solution. | Oui, selon les accès, nous pouvons prévoir au devis un lavage à la perche ou en nacelle, hors travaux sur cordes. |

## `nettoyage-croix-rousse`

| Ligne | Avant | Après |
|---|---|---|
| 2701 | Grandes surfaces vitrées d’un seul tenant : traitées à la perche, depuis l’intérieur, sans échafaudage ni improvisation. | Nous lavons les grandes vitres à la perche ou en nacelle selon les accès, comme indiqué au devis. |
| 2707 | Vitres d’atelier et grandes hauteurs accessibles à la perche | Vitres d’atelier en hauteur, à la perche ou en nacelle selon les accès |
| 2742 | Ce qui est accessible en sécurité depuis l’intérieur, à la perche télescopique, oui. Ce qui exigerait un échafaudage ou un accès sur cordes relève d’un métier distinct, et nous vous le disons plutôt que d’improviser. | Oui, si les accès permettent un lavage à la perche ou en nacelle, à prévoir au devis, hors échafaudage et travaux sur cordes. |

## `nettoyage-entrepot-lyon`

| Ligne | Avant | Après |
|---|---|---|
| 3270 | Nous repérons avec vous les racks et structures accessibles en fonction du stock et des accès disponibles. | Nous dépoussiérons les racks et les structures à la perche ou en nacelle selon les accès. |
| 3277 | depuis le sol ou à la perche | à la perche ou en nacelle selon les accès |
| 3312 | Nous intervenons par aspiration sur les surfaces accessibles, depuis le sol ou à la perche télescopique. Les hauteurs qui demandent une nacelle relèvent d’une entreprise spécialisée.  | Selon les accès, nous prévoyons au devis un dépoussiérage par aspiration à la perche ou en nacelle.  |

## `nettoyage-limonest`

| Ligne | Avant | Après |
|---|---|---|
| 4826 | Les baies de rez-de-chaussée accessibles depuis le sol, oui. Les façades et vitrages en hauteur relèvent d’une prestation de vitrerie spécifique, chiffrée à part. | Oui, depuis le sol ou, pour les vitrages en hauteur, en nacelle si les accès le permettent et si le devis le prévoit. |

## `nettoyage-fin-de-chantier-saint-priest`

| Ligne | Avant | Après |
|---|---|---|
| 5065 | Y accéder suppose une nacelle et une coordination avec les autres intervenants encore sur site, pas une échelle et de la bonne volonté. | Selon les accès, nous pouvons prévoir au devis une intervention en nacelle et la coordonner avec les autres intervenants. |
| 5076 | Oui : charpente, chemins de câbles, sprinklers et luminaires. C’est un poste à part entière, parce que cette poussière redescend sur le stock dès que la ventilation tourne. Il demande une nacelle et une coordination avec les intervenants encore présents. | Oui, pour la charpente, les chemins de câbles, les sprinklers et les luminaires, nous pouvons prévoir au devis une intervention à la perche ou en nacelle selon les accès. |

## `nettoyage-fin-de-chantier-tertiaire`

| Ligne | Avant | Après |
|---|---|---|
| 5609 | Les façades extérieures nécessitant une nacelle ou des travaux en hauteur relèvent d’une entreprise spécialisée, et nous le précisons dans le devis. | Pour les façades extérieures, nous pouvons prévoir au devis un lavage en nacelle selon les accès, hors travaux sur cordes. |

## `nettoyage-fin-de-chantier-industriel`

| Ligne | Avant | Après |
|---|---|---|
| 5635 | Limites annoncées', text: "Ce qui relève du travail en hauteur ou d’une filière spécialisée est identifié dans le devis, pas découvert sur place. | Travail en hauteur', text: "Selon les accès, nous pouvons prévoir au devis une intervention en nacelle sur les charpentes, sous-faces de toiture et bardages hauts. |
| 5675 | Le travail en hauteur nécessitant nacelle ou cordistes : charpentes, sous-faces de toiture et bardages hauts relèvent d’entreprises spécialisées et habilitées | Les travaux sur cordes |
| 5698 | Non lorsque cela relève du travail en hauteur avec nacelle ou cordistes : c’est une activité spécialisée et habilitée, et nous ne la revendiquons pas. Nous traitons les structures et hauteurs accessibles en sécurité, et nous le précisons explicitement dans le devis. | Oui, selon les accès, nous pouvons prévoir au devis un dépoussiérage à la perche ou en nacelle, hors travaux sur cordes. |

## `nettoyage-fin-de-chantier-marseille`

| Ligne | Avant | Après |
|---|---|---|
| 6089 | Les travaux en hauteur nécessitant nacelle ou cordistes sont exclus et signalés dans le devis. | Selon les accès, nous pouvons prévoir au devis une intervention en nacelle, hors travaux sur cordes. |
