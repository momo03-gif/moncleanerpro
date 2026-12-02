-- Services hors ménage (intervention, course) faits par l'équipe : facturés AU
-- TEMPS RÉEL × un taux horaire client, matériel refacturé au prix du ticket.
-- Le cleaner y est payé à un taux « services » distinct de son taux ménage.
alter table cleaners      add column if not exists service_rate numeric;                    -- null = taux habituel
alter table profit_config add column if not exists service_client_rate numeric not null default 0;
alter table missions      add column if not exists service_client_rate numeric;             -- figé à la création
