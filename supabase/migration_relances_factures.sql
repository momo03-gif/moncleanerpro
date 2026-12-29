-- Relances automatiques des factures impayées (29/12/2026).
-- recipient_email : l'adresse à laquelle la facture a été envoyée (les factures
-- ne sont pas toujours rattachées à un compte). relance1_at / relance2_at : dates
-- d'envoi des deux rappels, pour ne jamais relancer deux fois.
alter table invoices add column if not exists recipient_email text;
alter table invoices add column if not exists relance1_at timestamptz;
alter table invoices add column if not exists relance2_at timestamptz;
alter table invoices add column if not exists relances_auto boolean not null default true;
-- Les factures existantes (septembre-octobre 2026) ne sont jamais relancées
-- automatiquement : Kozy et Gaïa ont été relancés à la main le 29/12/2026.
update invoices set relances_auto = false where created_at < '2026-12-29';
