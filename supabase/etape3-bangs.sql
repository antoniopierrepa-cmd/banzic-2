-- Banzic · étape 3 : les bangs des Bangers sur les soirées et les discothèques, partagés entre tous les téléphones.
-- Appliquée sur Supabase le 03/12/2026 avec l’accord d’Antonio.
-- Sans cette table, l'appli marche quand même : chaque téléphone ne voit que son propre bang.
--
-- cle = « s:<id de la soirée>|<journée de sortie> » ou « c:<id de la discothèque>|<journée de sortie> »
-- (la journée de sortie change à 8 h du matin, comme dans le Check-in).
-- Un seul bang par téléphone et par soirée ; une soirée est « Validée » à 3 Bangers.

create table if not exists public.bangs (
  id        uuid primary key default gen_random_uuid(),
  cle       text not null check (char_length(cle) between 3 and 120),
  appareil  text not null check (char_length(appareil) between 8 and 40),
  dj        text check (dj is null or char_length(dj) <= 40),
  cree_le   timestamptz not null default now()
);
create unique index if not exists bangs_un_par_appareil on public.bangs (cle, appareil);
create index if not exists bangs_recents on public.bangs (cree_le desc);

alter table public.bangs enable row level security;
drop policy if exists "lire bangs" on public.bangs;
create policy "lire bangs" on public.bangs for select using (cree_le > now() - interval '3 days');
drop policy if exists "ajouter bang" on public.bangs;
create policy "ajouter bang" on public.bangs for insert
  with check (cree_le > now() - interval '5 minutes' and cree_le < now() + interval '5 minutes');
grant select, insert on public.bangs to anon, authenticated;
-- Pas de modification ni de suppression depuis l’appli.
