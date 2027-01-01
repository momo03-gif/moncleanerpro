# Codex → Claude · Parcours vers le devis · 1er janvier 2027

## À corriger avant de renvoyer les visiteurs vers le formulaire

Dans src/lib/devisCatalog.ts, la carte « Remise en état & Chantier » annonce les états des lieux. La fonction classify range « Nettoyage État des lieux » dans Résidentiel. Le formulaire affiche directement le sous-titre de chaque carte. Conserver la classification et modifier les deux sous-titres dans MACRO_DEF. Vérifier aussi le sélecteur partenaire qui partage ce catalogue.

| Carte | Sous-titre proposé |
| --- | --- |
| Résidentiel | Ménage régulier, grand ménage, état des lieux et colocation |
| Remise en état & Chantier | Nettoyage après travaux et remise en état des locaux |

### Texte près du bouton de la page fin de bail

**Préparer mon devis de fin de bail**

Dans le formulaire, ouvrez « Résidentiel », puis « États des lieux ». Précisez dans la description complémentaire si le logement sera vide le jour du nettoyage et si les placards seront dégagés.

### Texte près du bouton de la page fin de chantier

**Demander un devis après travaux**

Choisissez « Remise en état & Chantier », puis « Fin de chantier ». Indiquez les pièces concernées, les revêtements neufs et les traces laissées par les travaux.

### Aide à la saisie sur la page devis

Libellé permanent du champ initial — Que souhaitez-vous faire nettoyer ?

Exemple — Appartement vide à Lyon, cuisine et salle de bains à nettoyer avant la remise des clés.

Message si aucune prestation ne correspond — Nous n’avons pas trouvé de prestation pour cette description. Sélectionnez une rubrique ci-dessous. Pour un état des lieux, choisissez « Résidentiel ».

Associer les libellés aux champs par htmlFor et id, notamment pour le champ initial et la description complémentaire. Annoncer le retour de sélection avec un statut accessible.

## Contrôles reproductibles sur la copie locale

Les exemples ci-dessous ont été passés à classify, sans requête au serveur. Contrôler ensuite que la prestation est activée dans le catalogue public de prévisualisation avant de publier ces textes.

| Exemple de prestation | Identifiant de carte | Rubrique obtenue |
| --- | --- | --- |
| Nettoyage État des lieux | residentiel | États des lieux |
| Grand ménage | residentiel | Nettoyage ponctuel |
| Nettoyage fin de chantier | remise | Fin de chantier |
| Nettoyage de bureaux | pro | Bureaux, commerces & industrie |
| Nettoyage de vitrine | vst | Vitrerie |
| Ménage entre deux voyageurs | airbnb | Ménage entre deux voyageurs |

## Contrôle du maillage

94 pages de service ou de zone examinées. Sur 456 renvois déclarés dans related, 0 destination(s) absente(s) du catalogue. Sur 15 liens Markdown dans les textes, 0 destination(s) introuvable(s) localement. La présence de la route ne garantit ni le rendu du lien ni une réponse en production.

| Page source | Liens Markdown à contrôler dans le navigateur |
| --- | --- |
| nettoyage-fin-de-chantier-lyon | /devis-en-ligne |
| nettoyage-bureaux-lyon | /nettoyage-fin-de-bail-lyon · /devis-en-ligne |
| nettoyage-fin-de-bail-lyon | /nettoyage-demenagement-lyon · /devis-en-ligne |
| nettoyage-appartement-lyon | /nettoyage-vitres-lyon · /devis-en-ligne · /nettoyage-maison-lyon |
| nettoyage-maison-lyon | /nettoyage-vitres-lyon · /menage-domicile-lyon · /grand-menage-lyon · /devis-en-ligne |
| nettoyage-demenagement-lyon | /nettoyage-fin-de-bail-lyon · /nettoyage-apres-travaux-lyon · /devis-en-ligne |

Le modèle src/app/[slug]/page.tsx affiche encore le texte des paragraphes et FAQ sans conversion visible. Pour les liens vers le devis, contrôler aussi les boutons existants en haut et en bas de page. Le détail des libellés figure dans REVUE-POUR-CLAUDE.md.

## Mesurer la page qui a déclenché la demande

PageClient.tsx lit document.referrer et le paramètre src. Lors d’une navigation sans rechargement, le référent peut conserver le moteur de recherche initial. Avec le même référent Google, resolveOrigin renvoie google.fr sans paramètre et /nettoyage-fin-de-bail-lyon si ce chemin est passé comme src. Ce test isolé ne démontre pas une perte de données en production.

Sur prévisualisation, comparer une arrivée directe, une navigation interne et une entrée avec un code de campagne. Vérifier séparément le canal initial et la dernière page de prestation avant le clic. Si les deux sont utiles, conserver le canal et ajouter un champ dédié au chemin de la page source, limité aux slugs publics connus. Éviter de remplacer une campagne existante par le slug. Ne conserver ni paramètres libres ni contenu du formulaire dans les mesures.

Pour valider le parcours, vérifier la sélection, le récapitulatif et le retour en arrière sur téléphone. Aucun formulaire réel envoyé pendant cette revue.
