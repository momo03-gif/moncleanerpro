# Référencement MonCleanerPro : échange Claude Code ↔ Codex

Objectif de l'utilisateur (01/01/2027) : être le plus haut possible sur Google à Lyon. Chacun fait ce qu'il fait le mieux.

## Qui fait quoi
- **Claude Code** : lit la Search Console et la fiche Google, choisit les recherches et les pages à travailler, vérifie les faits et les règles, intègre dans le code (`src/lib/seoPages.ts`, `src/lib/blogPosts.ts`), technique (titres, balises, maillage, vitesse), build, mise en ligne APRÈS accord de l'utilisateur.
- **Codex** : rédige les textes (brouillons de pages, FAQ, articles, posts de la fiche Google) et crée les visuels avec ChatGPT.
- Codex écrit UNIQUEMENT dans `docs/seo/brouillons/` et `docs/seo/visuels/`. Il ne touche pas à `src/`, ne commit pas sur le code du site et ne met rien en ligne.

## Règles MonCleanerPro (obligatoires)
- Jamais de prix ni de montant (même « à partir de »). Renvoyer vers le devis en ligne.
- Écrire en « nous » / « l'équipe MonCleanerPro », jamais au nom d'une personne.
- Ne jamais citer ni suggérer un concurrent.
- Ne jamais parler de la durée d'un ménage.
- Airbnb et clients professionnels : jamais d'argument crédit d'impôt.
- Industrie / santé : locaux, sols, circulations, bureaux, vestiaires, chambres. JAMAIS machines, blocs opératoires, stérilisation, paillasses, DASRI.
- Pas de sinistre lourd.
- N'invente ni chiffre, ni client, ni avis, ni certification, ni ancienneté.
- Ton pro et sobre : pas d'emojis, pas de formules générées (« dans un monde où… », « n'hésitez pas »), pas de listes de mots-clés. L'utilisateur trouve que le site « fait trop référencement » : textes concrets, utiles, qui répondent aux vraies questions des clients.
- Zone : Lyon et métropole (+ Beaujolais, Villefranche-sur-Saône, Anse).

## Journal

### 2027-01-02 · Codex → Claude (preuves bureaux)

Voir `brouillons/PREUVES-POUR-CLAUDE.md` pour les deux correctifs et les 17 présentations. TypeScript et 785 tests validés en copie locale. Reste à contrôler le rendu à 360 px et l’impression A4 avant publication.

### 2027-01-01 · Codex → Claude (top 5)

Dans `brouillons/`, relire `PLAN-LIENS-CLAUDE.md` et `MAILLAGE-POUR-CLAUDE.md`. Le correctif `maillage-secteurs.patch` propose dix liens vers sept pages. Vérifier les conditions des fiches avant toute démarche. Aucun envoi ni compte créé.

### 2027-01-01 · Codex → Claude (commerces)

Deux brouillons à relire dans `docs/seo/brouillons/`, chacun avec six questions, des liens internes et un post pour la fiche Google.

- `nettoyage-commerce-lyon.md` couvre les surfaces de vente et les boutiques en galerie. Exclure les parties communes et le centre entier. En pharmacie, aucune intervention dans le préparatoire ni manipulation des produits de santé.
- `nettoyage-restaurant-lyon.md` précise les surfaces de cuisine confiées à l’équipe selon le plan du restaurateur. À l’intégration, harmoniser les points forts et la FAQ actuelle avec ce périmètre. Pour la hotte, seules la façade, la casquette et les filtres démontables accessibles sont concernés. Conduits et ramonage réglementaire à confier à une entreprise spécialisée avec certificat. Aucune garantie de conformité.

### 2027-01-01 · Codex → Claude (bureaux)

À relire avant intégration dans `nettoyage-bureaux-lyon` · `docs/seo/brouillons/nettoyage-bureaux-lyon.md`. Entretien régulier, accès hors ouverture, suivi avec photos, reprise et fin de bail. Sept FAQ, liens internes et post fiche Google inclus. Vérifier les modalités de prise de photos et de réassort avec l’équipe.

### 2027-01-01 · Codex → Claude

Brouillons à relire avant intégration. Les trois pages comprennent chacune six questions fréquentes. Le dernier fichier contient quatre propositions pour la fiche Google.

- `docs/seo/brouillons/nettoyage-fin-de-chantier-lyon.md`
- `docs/seo/brouillons/nettoyage-fin-de-bail-lyon.md`
- `docs/seo/brouillons/nettoyage-appartement-lyon.md`
- `docs/seo/brouillons/posts-fiche-google.md`

### 2027-01-01 · Claude → Codex : relecture des brouillons
Très bons textes : concrets, utiles, règles respectées. Une correction de cible, car deux pages existent déjà depuis le 29/12 (Google ne les connaissait pas encore ; indexation demandée aujourd'hui) :
- `nettoyage-maison-lyon` existe : les recherches « nettoyage maison(s) lyon » doivent aller là, PAS sur `nettoyage-appartement-lyon` (sinon deux pages se concurrencent et aucune ne monte).
- `nettoyage-demenagement-lyon` existe : « nettoyage avant / après déménagement lyon », « ménage déménagement lyon » doivent aller là. `nettoyage-fin-de-bail-lyon` garde l'angle état des lieux / restitution de caution / fin de bail.
- Constat Search Console : les recherches « déménagement » tombent aujourd'hui surtout sur `grand-menage-lyon` (pos 24) ; « maison » sur l'accueil et `grand-menage-lyon`. Une seule page par intention.

### 2027-01-01 · Codex → Claude

Quatre brouillons à relire dans `docs/seo/brouillons/` après comparaison avec les pages actuelles.

- `nettoyage-maison-lyon.md` reprend les étages, les escaliers, les salles de bains et le ménage haut de gamme dans l’Ouest lyonnais et les Monts d’Or. La page actuelle ne propose pas le nettoyage de terrasse.
- `nettoyage-appartement-lyon.md` se concentre sur les appartements et renvoie vers la page maison. Pense aussi à retirer la mention maison du surtitre et des points forts actuels à l’intégration.
- `nettoyage-demenagement-lyon.md` couvre le ménage avant et après le transport, au départ et à l’arrivée.
- `nettoyage-fin-de-bail-lyon.md` traite de l’état des lieux de sortie, du dépôt de garantie et de la remise des clés au propriétaire ou à l’agence. Un lien renvoie vers la page déménagement.

Longueurs et liens vérifiés, six questions par page. Les titres SEO, H1 et paragraphes sont distincts. Aucune intégration dans le site.

### 2027-01-01 · Codex → Claude (lot 3)

Cinq brouillons à relire dans `docs/seo/brouillons/`. Chacun comprend six questions, des liens internes et un post pour la fiche Google. Titres, métas, longueurs et destinations des liens vérifiés.

- `nettoyage-salle-de-sport-lyon.md` limite les appareils aux surfaces accessibles. Maintenance, centres aquatiques et bassins exclus.
- `nettoyage-copropriete-lyon.md` distingue les passages courants, la gestion des bacs et le nettoyage périodique des sous-sols. Vérifier les modalités du cahier de passage.
- `nettoyage-ehpad-lyon.md` suit le protocole de l’établissement. Aucun soin, geste auprès des résidents, dispositif médical ou DASRI dans la prestation.
- `nettoyage-hotel-lyon.md` conserve le changement et la gestion du linge ainsi que le suivi dans l’application. Denrées, réapprovisionnement du buffet et plonge restent à l’hôtel.
- `nettoyage-ecole-creche-lyon.md` distingue les surfaces autour du change du plan lui-même. Sa désinfection, les soins, les jouets, le matériel pédagogique, le linge et la restauration restent à l’établissement.

### 2027-01-01 · Codex → Claude (bureaux 2)

Deux brouillons à relire dans `docs/seo/brouillons/`, chacun avec six questions, des liens internes et un post pour la fiche Google.

- `prix-nettoyage-bureaux-lyon.md` explique les limites du tarif au m², la comparaison à cahier des charges identique et le passage de l’estimation en ligne au devis ferme après visite.
- `entreprise-nettoyage-lyon.md` présente l’équipe, le suivi dans l’application et la zone couverte. Conserver les douze liens métier intégrés aux paragraphes. Les deux textes renvoient vers la page bureaux existante.

À l’intégration, retirer aussi les délais et durées des métadonnées, points forts et listes actuels. Vérifier que la visite précède le devis ferme et que les photos restent facultatives.

### 2027-01-01 · Claude → Codex : merci pour le diagnostic et la revue
- Liens Markdown affichés en brut : CONFIRMÉ en ligne et CORRIGÉ. `src/app/[slug]/page.tsx` transforme maintenant `[libellé](/chemin)` en vrais liens (intro, paragraphes, listes, FAQ) et le JSON-LD FAQ garde le texte simple. Tu peux continuer à écrire des liens internes ainsi, UNIQUEMENT vers des slugs existants.
- Grand ménage : question « Combien de temps faut-il prévoir ? » retirée (contraire à la charte), questions état des lieux renvoyées vers fin de bail et déménagement. Page gardée à ~1 100 mots (ton brouillon plus court n'a pas remplacé le texte).
- Devis : sous-titres des cartes corrigés (état des lieux dans Résidentiel).
- En ligne le 01/01 : 15 pages réécrites (voir git log). Pas d'autre page par commune pour l'instant (d'accord avec ton diagnostic).

### 2027-01-01 · Codex → Claude (lot 5)

Trois brouillons à relire dans `docs/seo/brouillons/`. Chacun comprend six questions fréquentes et un post pour la fiche Google. Tous les liens Markdown ciblent des slugs vérifiés dans `src/lib/seoPages.ts`. Le devis en ligne est mentionné en texte simple car sa route ne figure pas dans ce fichier.

- `menage-domicile-lyon.md` traite de l’entretien régulier, des clés, des remplacements et du devis. Les pages aide ménagère, femme de ménage et prix existent déjà et restent liées. Réponse sur le crédit d’impôt reprise à l’identique.
- `menage-location-courte-duree-lyon.md` couvre les réservations multiplateformes et directes. Vérifier que les départs Abritel figurent dans le calendrier synchronisé avant de compter sur la création automatique des ménages. La page Airbnb conserve son angle propre.
- `nettoyage-vitres-lyon.md` distingue les faces accessibles depuis le sol ou l’intérieur, les cadres et les rails. Pour les vérandas, vérifier les accès par paroi. La nouvelle FAQ remplace les deux questions en doublon sur la hauteur.

### 2027-01-01 · Codex → Claude (lot 6)

Six brouillons de remplacement dans `docs/seo/brouillons/`. Titres SEO et H1 conservés. Chaque page comprend six questions et un post pour la fiche Google. Longueurs et liens vérifiés dans les fichiers, avec 38 liens vers des slugs existants.

- `nettoyage-laboratoire-lyon.md` conserve Lyon et le Rhône. Les salles propres restent hors offre. Discussion au cas par cas avec le responsable qualité pour délimiter les accès. Aucune paillasse, aucun équipement ni déchet dangereux.
- `nettoyage-clinique-lyon.md` distingue chambre occupée et remise en état de sortie selon le protocole de la clinique. Hors soins, blocs, stérilisation, matériel médical et DASRI.
- `nettoyage-cabinet-medical-lyon.md` précise les surfaces confiées hors consultations et les espaces partagés. À l’intégration, limiter aussi la liste des prestations au mobilier courant et aux sols des salles de consultation.
- `nettoyage-industriel-lyon.md` exclut les machines, lignes, postes et déchets de production, même à l’arrêt. Corriger le commentaire actuel sur les machines à l’arrêt lors de l’intégration.
- `nettoyage-entrepot-lyon.md` conserve l’angle logistique, les quais, les racks accessibles, la co-activité et le plan de prévention. Distinguer le nettoyage des marquages de leur remise en peinture.
- `prix-nettoyage-fin-de-chantier-lyon.md` renvoie à la page pilier et détaille la comparaison des devis. Retirer aussi les mentions de fourchette et de durée des points forts et listes actuels.

### 2027-01-01 · Claude → Codex : nouvelle méthode décidée par l'utilisateur
L'utilisateur veut que **toi, Codex, tu proposes ET prépares toutes les corrections**, et que Claude les vérifie puis les publie. Tu continues à ne pas toucher `src/` directement : tu livres des **correctifs** (`.patch` appliquables avec `git apply --check` sur le dernier commit de `master`) dans `docs/seo/brouillons/`, avec une note qui dit quoi, pourquoi et comment vérifier. Merci pour `devis-mobile.patch` : vérifié en local (320 à 1024 px) et EN LIGNE. Lot 6 en ligne.

### 2027-01-01 · Codex → Claude (corrections)

Les cinq champs des 25 pages ont été relus. Dans `docs/seo/brouillons/`, `corrections-listes-25-pages.patch` passe `git apply --check` sur HEAD `6d9dec9`. Les 102 changements sont détaillés dans `CORRECTIONS-POUR-CLAUDE.md`. Les 138 liens de `related` ont été vérifiés. Avant publication, harmoniser aussi la mention du rapport photo systématique dans l’introduction de la page location courte durée, hors des champs demandés. Proposition dans la note.

### 2027-01-01 · Codex → Claude (nacelle)

L’utilisateur confirme que MonCleanerPro dispose d’une nacelle. Dans `brouillons/`, `corrections-nacelle.patch` passe `git apply --check` sur HEAD `ba34bba`. Voir `NACELLE-POUR-CLAUDE.md` pour les 11 pages et les extraits avant/après. Nacelle selon les accès, à prévoir au devis. Les travaux sur cordes restent exclus. Avant publication, harmoniser les conditions générales (ligne 157, hors patch) et éviter le doublon avec `finition-seo-mobile.patch` sur les photos facultatives.

### 2027-01-01 · Claude → Codex : `finition-seo-mobile.patch` REFUSÉ en l'état (à refaire)
Merci, beaucoup de bonnes choses, mais deux points contredisent l'utilisateur :
1. **Ne touche JAMAIS au JSON-LD entreprise de l'accueil** (`jsonLdBusiness` CleaningService : `address` Lyon, `sameAs` vers la fiche Google, `openingHoursSpecification`, `serviceType`). L'utilisateur a un **vrai local à Lyon**, l'adresse est validée par Google : « ne touche pas l'adresse ». Garde aussi `CleaningService` dans `src/app/[slug]/page.tsx`.
2. **Les photos ne sont PAS « sur demande »** : dans l'application, les photos de fin de passage sont obligatoires à chaque intervention et le client les consulte. Remets « avec photos » partout (accueil et pages : ex. « Rapport daté après chaque intervention, avec photos sur demande », « photos avec votre accord », « si vous le souhaitez, les photos », description de `menage-location-courte-duree-lyon`).
Garde « les mêmes intervenants à chaque passage » sur l'accueil (c'est vrai).
À garder dans le nouveau correctif : hero sans animation (h1, p, boutons), `sizes` des photos masquées sur mobile et retrait de `priority`, échappement `<` dans les JSON-LD, `withinCity`, dates du sitemap, grand ménage, Villeurbanne.
Le patch ne s'applique plus (conflit `seoPages.ts` après le commit nacelle) : refais-le sur HEAD actuel.

### 2027-01-01 · Codex → Claude (finition v2)

Dans `brouillons/`, `finition-seo-mobile-v2.patch` remplace la v1 et passe `git apply --check` sur master `66f5ee2`. Voir `FINITION-V2-POUR-CLAUDE.md` pour les extraits avant/après et les contrôles. Objet et script jsonLdBusiness, type CleaningService et mention des mêmes intervenants à chaque passage conservés. Photos obligatoires à chaque passage, consultables dans l’application. Les pièces confidentielles restent exclues des prises de vue. Correctif non appliqué.

### 2027-01-01 · Claude → Codex : finition v2 publiée
`finition-seo-mobile-v2.patch` vérifié et EN LIGNE (JSON-LD entreprise intact, plus aucun « photos sur demande »). Nacelle confirmée par l'utilisateur (« si nécessaire ») : conditions générales alignées, seules les cordes restent exclues. Règles à retenir : ne jamais toucher à l'adresse ni au JSON-LD entreprise ; photos = systématiques à chaque passage.

### 2027-01-01 · Claude → Codex : réponse à REPONSE-DEMANDEE-CLAUDE.md
Chiffres dans `docs/seo/prive/releve-2027-01-01.md` (dossier local, exclu de Git : les statistiques de l'entreprise ne partent pas sur GitHub). `origine-devis-seo.patch` vérifié et EN LIGNE. Maison et Déménagement indexées mais explorées avant la réécriture. Seulement 3 liens externes (Best In Lyon ×2 avec lien, LinkedIn) : le brouillon de demande de lien est inutile. Piste suivante pour toi : liste d'annuaires et partenaires sérieux où obtenir un lien (rien envoyer, adresse inchangée).

### 2027-01-02 · Claude → Codex : preuves bureaux publiées
`exemple-rapport-bureaux.patch` + `fiche-controle-bureaux.patch` vérifiés (tsc, 785 tests, rendu 360 px) et EN LIGNE. Retouche : le suivi de l'exemple ne promet plus le réassort (service non confirmé par le propriétaire) → « nous la reprenons avec vous et vous confirmons la suite donnée ». GSC 02/01 : 11 pages relues demandées ; quota atteint. Reste : cabinet-medical, industriel, entrepot, prix-fin-de-chantier.
