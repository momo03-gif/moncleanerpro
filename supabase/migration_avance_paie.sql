-- ══════════════════════════════════════════════════════════════════════════════
-- MonCleanerPro — Avance d'un intervenant remboursée SUR SA PAIE (au lieu d'un
-- virement à part). Idempotent, purement additif.
-- ⚠️ À EXÉCUTER AVANT LE DÉPLOIEMENT : le bouton « Ajouter à sa paie » écrit
-- errand_pay_period.
--
-- errand_pay_period = mois de la fiche de paie qui rembourse l'avance (AAAA-MM).
--   • vide + errand_reimbursed_at rempli → remboursée à part (virement) ;
--   • rempli → remboursée sur la paie de ce mois (ligne « Remboursement d'avance »
--     sur la fiche, ajoutée au total à verser, hors salaire).
-- ══════════════════════════════════════════════════════════════════════════════

ALTER TABLE missions ADD COLUMN IF NOT EXISTS errand_pay_period TEXT;
DO $$ BEGIN
  ALTER TABLE missions ADD CONSTRAINT missions_errand_pay_period_check
    CHECK (errand_pay_period IS NULL OR errand_pay_period ~ '^\d{4}-(0[1-9]|1[0-2])$');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
