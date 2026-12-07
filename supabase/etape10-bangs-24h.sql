-- Banzic · Supabase · étape 10 (07/12/2026) : bangs sur place et relevés d'ambiance réservés aux Bangers connectés,
-- visibles 24 h, puis seulement des chiffres anonymes gardés pour les statistiques des clubs (évolution d'une année sur l'autre).
-- PAS ENCORE APPLIQUÉE : à lancer seulement avec l'accord d'Antonio, juste après la mise en ligne de l'appli correspondante.

-- 1. Seul un compte connecté bangue ou envoie un relevé, et seulement en son nom.
revoke insert on public.bangs, public.ambiances from anon;
grant insert on public.bangs, public.ambiances to authenticated;
drop policy if exists "ajouter bang" on public.bangs;
create policy "ajouter bang" on public.bangs for insert to authenticated
  with check (appareil = auth.uid()::text and cree_le > now() - interval '5 minutes' and cree_le < now() + interval '5 minutes');
drop policy if exists "ambiance envoyée sur place" on public.ambiances;
create policy "ambiance envoyée sur place" on public.ambiances for insert to authenticated
  with check (appareil = auth.uid()::text
              and cree_le >= now() - interval '2 minutes' and cree_le <= now() + interval '1 minute'
              and exists (select 1 from public.soirees s where s.id = ambiances.soiree_id and s.valide
                          and s.date between current_date - 1 and current_date + 1));

-- 2. Les bangs ne se voient que 24 h.
create or replace view public.bangs_publics with (security_barrier = true) as
  select cle, dj, cree_le, encode(extensions.digest(appareil || '|' || cle, 'sha256'), 'hex') as qui
  from public.bangs
  where cree_le > now() - interval '24 hours';

-- 3. Statistiques anonymes gardées (aucun identifiant) : une ligne par soirée ou discothèque et par jour.
create table if not exists public.stats_soirees (
  cle        text not null,
  jour       date not null,
  bangers    integer not null default 0,
  score_moy  numeric,
  bpm_moy    numeric,
  danse_moy  numeric,
  releves    integer not null default 0,
  primary key (cle, jour)
);
alter table public.stats_soirees enable row level security;
revoke all on public.stats_soirees from anon, authenticated;

-- 4. Chaque heure : on range les chiffres de plus de 24 h dans les statistiques, puis on efface les lignes détaillées.
create or replace function public.archiver_soirees() returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.stats_soirees as st (cle, jour, bangers)
    select split_part(cle, '|', 1), cree_le::date, count(distinct appareil) from public.bangs
    where cree_le < now() - interval '24 hours' group by 1, 2
  on conflict (cle, jour) do update set bangers = st.bangers + excluded.bangers;
  insert into public.stats_soirees as st (cle, jour, score_moy, bpm_moy, danse_moy, releves)
    select 's:' || soiree_id, cree_le::date, avg(score), avg(nullif(bpm, 0)), avg(danse), count(*) from public.ambiances
    where cree_le < now() - interval '24 hours' group by 1, 2
  on conflict (cle, jour) do update set
    score_moy = coalesce(excluded.score_moy, st.score_moy), bpm_moy = coalesce(excluded.bpm_moy, st.bpm_moy),
    danse_moy = coalesce(excluded.danse_moy, st.danse_moy), releves = st.releves + excluded.releves;
  delete from public.bangs where cree_le < now() - interval '24 hours';
  delete from public.ambiances where cree_le < now() - interval '24 hours';
end $$;
revoke all on function public.archiver_soirees() from public, anon, authenticated;

select cron.unschedule('banzic-archives-24h') where exists (select 1 from cron.job where jobname = 'banzic-archives-24h');
select cron.schedule('banzic-archives-24h', '7 * * * *', 'select public.archiver_soirees();');
