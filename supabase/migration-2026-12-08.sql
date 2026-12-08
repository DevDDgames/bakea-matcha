-- Mise à jour du 08/12/2026 — à exécuter une fois dans Supabase > SQL Editor > Run
-- Mémorise l'envoi du rappel de la veille (évite tout doublon)
alter table public.orders add column if not exists reminder_sent_at timestamptz;
