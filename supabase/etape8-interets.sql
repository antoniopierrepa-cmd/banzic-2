-- Banzic · Supabase · étape 8 (07/12/2026) : « Ça m'intéresse » sur les soirées, compté et partagé (statistiques des partenaires).
-- PAS ENCORE APPLIQUÉE : à lancer seulement avec l'accord d'Antonio.
-- Seuls les Bangers connectés comptent ; chaque geste porte l'identifiant du compte ; le dernier geste de chacun compte.

create table if not exists public.soirees_interets (
  id         uuid primary key default gen_random_uuid(),
  soiree_id  text not null check (char_length(soiree_id) between 1 and 160),
  type       text not null check (type in ('interesse', 'plus_interesse')),
  appareil   text not null check (char_length(appareil) between 8 and 40),
  cree_le    timestamptz not null default now()
);
create index if not exists soirees_interets_soiree on public.soirees_interets (soiree_id, appareil, cree_le desc);

alter table public.soirees_interets enable row level security;
revoke all on public.soirees_interets from anon, authenticated;
grant insert on public.soirees_interets to authenticated;
drop policy if exists "ajouter interet" on public.soirees_interets;
create policy "ajouter interet" on public.soirees_interets for insert to authenticated
  with check (appareil = auth.uid()::text and cree_le > now() - interval '5 minutes' and cree_le < now() + interval '5 minutes');

-- Compteurs publics : seulement le nombre d'intéressés par soirée, jamais qui.
create or replace view public.soirees_interets_compteurs with (security_barrier = true) as
  select soiree_id, count(*) filter (where dernier = 'interesse')::integer as interesses
  from (select soiree_id, appareil, (array_agg(type order by cree_le desc))[1] as dernier
        from public.soirees_interets group by soiree_id, appareil) t
  group by soiree_id;
revoke all on public.soirees_interets_compteurs from anon, authenticated;
grant select on public.soirees_interets_compteurs to anon, authenticated;
