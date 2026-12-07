-- Banzic · Supabase · étape 5 (07/12/2026) : vrais comptes Banger (Google ou lien par e-mail, sans mot de passe).
-- PAS ENCORE APPLIQUÉE : à lancer seulement avec l'accord d'Antonio.
-- Avant : activer Google et l'e-mail dans Supabase > Authentication > Sign In / Providers,
-- et ajouter l'adresse du site dans Authentication > URL Configuration (Site URL + Redirect URLs).

-- 1. La fiche Banger de chaque compte : lisible et modifiable seulement par son propriétaire.
create table if not exists public.bangers (
  id      uuid primary key references auth.users (id) on delete cascade,
  profil  jsonb not null default '{}'::jsonb check (pg_column_size(profil) < 200000),
  cree_le timestamptz not null default now(),
  maj     timestamptz not null default now()
);
alter table public.bangers enable row level security;
revoke all on public.bangers from anon, authenticated;
grant select, insert, update on public.bangers to authenticated;

drop policy if exists "ma fiche lire" on public.bangers;
create policy "ma fiche lire" on public.bangers for select to authenticated using (id = auth.uid());
drop policy if exists "ma fiche creer" on public.bangers;
create policy "ma fiche creer" on public.bangers for insert to authenticated with check (id = auth.uid());
drop policy if exists "ma fiche modifier" on public.bangers;
create policy "ma fiche modifier" on public.bangers for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.bangers_maj() returns trigger language plpgsql set search_path = public as $$
begin new.maj := now(); return new; end $$;
drop trigger if exists bangers_maj on public.bangers;
create trigger bangers_maj before update on public.bangers for each row execute function public.bangers_maj();

-- 2. « Supprimer mon compte » : efface le compte de la personne connectée, et seulement le sien (sa fiche part avec).
create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
