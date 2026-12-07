-- Banzic · Supabase · étape 6 (07/12/2026) : likes et abonnés des lieux (clubs, bars, partenaires), partagés entre tous.
-- PAS ENCORE APPLIQUÉE : à lancer seulement avec l'accord d'Antonio.
-- Chaque geste est une ligne (like / unlike / suivi / plus_suivi) ; le dernier geste de chaque personne compte.
-- « appareil » = l'identifiant du compte si le Banger est connecté, sinon celui du téléphone. Il n'est jamais lisible.

create table if not exists public.lieux_gestes (
  id        uuid primary key default gen_random_uuid(),
  lieu_cle  text not null check (char_length(lieu_cle) between 2 and 160),
  type      text not null check (type in ('like', 'unlike', 'suivi', 'plus_suivi')),
  appareil  text not null check (char_length(appareil) between 8 and 40),
  cree_le   timestamptz not null default now()
);
create index if not exists lieux_gestes_lieu on public.lieux_gestes (lieu_cle, appareil, cree_le desc);

alter table public.lieux_gestes enable row level security;
revoke all on public.lieux_gestes from anon, authenticated;
grant insert on public.lieux_gestes to anon, authenticated;
drop policy if exists "ajouter geste lieu" on public.lieux_gestes;
create policy "ajouter geste lieu" on public.lieux_gestes for insert to anon, authenticated
  with check (cree_le > now() - interval '5 minutes' and cree_le < now() + interval '5 minutes');

-- Les compteurs publics : seulement des nombres par lieu, jamais qui a liké ou suivi.
create or replace view public.lieux_compteurs with (security_barrier = true) as
  select lieu_cle,
         count(*) filter (where dernier_like = 'like')::integer  as likes,
         count(*) filter (where dernier_suivi = 'suivi')::integer as abonnes
  from (
    select lieu_cle, appareil,
           (array_agg(type order by cree_le desc) filter (where type in ('like', 'unlike')))[1]     as dernier_like,
           (array_agg(type order by cree_le desc) filter (where type in ('suivi', 'plus_suivi')))[1] as dernier_suivi
    from public.lieux_gestes
    group by lieu_cle, appareil
  ) t
  group by lieu_cle;
revoke all on public.lieux_compteurs from anon, authenticated;
grant select on public.lieux_compteurs to anon, authenticated;
