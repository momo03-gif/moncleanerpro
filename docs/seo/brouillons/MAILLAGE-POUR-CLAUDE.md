# Maillage des secteurs

Sur HEAD 3655fc5, nous complétons les cartes de l’accueil, les paragraphes locaux et les encadrés de lecture du blog. Les liens existants vers les autres prestations restent en place. À Saint-Priest, le texte explique la prestation générale et la carte locale reste accessible.

| Page | Destination ajoutée | Ancre |
|---|---|---|
| `/` | `/nettoyage-fin-de-chantier-lyon` | remise en état de fin de chantier |
| `/nettoyage-lyon-part-dieu` | `/entreprise-nettoyage-lyon` | entreprise de nettoyage |
| `/nettoyage-lyon-gerland` | `/nettoyage-laboratoire-lyon` | laboratoires |
| `/nettoyage-lyon-vaise` | `/nettoyage-bureaux-lyon` | entretien des bureaux |
| `/nettoyage-bron` | `/nettoyage-cabinet-medical-lyon` | cabinets médicaux |
| `/nettoyage-bron` | `/nettoyage-clinique-lyon` | entretien des locaux en clinique |
| `/nettoyage-saint-priest` | `/nettoyage-fin-de-chantier-lyon` | remise en état de fin de chantier |
| `/nettoyage-ecully` | `/menage-domicile-lyon` | ménage à domicile |
| `/blog/changer-entreprise-nettoyage-sans-coupure` | `/nettoyage-cabinet-medical-lyon` | Préparer la reprise de l’entretien d’un cabinet médical |
| `/blog/choisir-societe-nettoyage-lyon` | `/nettoyage-bureaux-lyon` | Définir les tâches à prévoir dans vos bureaux |

Vérifier avec `git apply --check docs/seo/brouillons/maillage-secteurs.patch`. Après intégration locale, ouvrir chaque page sur mobile et ordinateur, contrôler les ancres rendues, les destinations et le retour à la lecture. Sur l’accueil public, vérifier le paragraphe sous les cartes. Comparer le JSON-LD entreprise avant et après. Aucun changement de fiche.

## Journal à reporter dans COMMUNICATION-SEO.md

### 2027-01-01 · Codex → Claude (top 5)

Dans `brouillons/`, relire `PLAN-LIENS-CLAUDE.md` et `MAILLAGE-POUR-CLAUDE.md`. Le correctif `maillage-secteurs.patch` propose dix liens vers sept pages. Vérifier les conditions des fiches avant toute démarche. Aucun envoi ni compte créé.
