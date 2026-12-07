-- Banzic · Supabase · étape 4 (07/12/2026) : sécurité après la revue du code.
-- Appliquée sur Supabase le 07/12/2026 avec l'accord d'Antonio, juste après la mise en ligne de l'appli
-- qui lit « interactions_publiques » et « bangs_publics ».
-- Peut être relancée sans risque.

create extension if not exists pgcrypto with schema extensions;

-- 1. Les visiteurs ne peuvent plus modifier, effacer ni vider aucune table (ils n'en avaient pas besoin).
revoke update, delete, truncate, references, trigger on all tables in schema public from anon, authenticated;
-- Tables remplies seulement par Banzic (radar, imports) : aucun ajout depuis l'appli.
revoke insert on public.soirees, public.nightlife_events_catalog, public.djs from anon, authenticated;
-- La fiche Banger (étape 5) reste modifiable par son propriétaire connecté.
grant update on public.bangers to authenticated;

-- 2. Le journal des erreurs n'est plus lisible par le public (il contenait l'identifiant du téléphone et le navigateur).
drop policy if exists "lire erreurs" on public.erreurs;
revoke select on public.erreurs from anon, authenticated;
grant insert on public.erreurs to anon, authenticated;

-- 3. L'identifiant des téléphones n'est plus jamais lisible : on ne pouvait pas savoir qui est allé où.
--    À la place, une empreinte différente pour chaque fiche DJ / chaque soirée : impossible de suivre un téléphone d'une soirée à l'autre.
revoke select on public.interactions, public.bangs, public.ambiances from anon, authenticated;
grant insert on public.interactions, public.bangs, public.ambiances to anon, authenticated;
grant select (id, soiree_id, score, bpm, niveau, danse, cree_le) on public.ambiances to anon, authenticated;

create or replace view public.interactions_publiques with (security_barrier = true) as
  select dj_cle, dj_nom, type, par, texte, cree_le,
         encode(extensions.digest(appareil || '|' || dj_cle, 'sha256'), 'hex') as qui,
         (appareil like 'test-%') as test
  from public.interactions
  where cree_le > now() - interval '365 days';

create or replace view public.bangs_publics with (security_barrier = true) as
  select cle, dj, cree_le, encode(extensions.digest(appareil || '|' || cle, 'sha256'), 'hex') as qui
  from public.bangs
  where cree_le > now() - interval '3 days';

-- La vue d'ambiance compte les Bangers sans montrer leurs identifiants.
create or replace view public.ambiance_live with (security_invoker = false) as
  select soiree_id, round(avg(score))::integer as score, round(avg(bpm))::integer as bpm, avg(danse) as danse,
         count(distinct appareil)::integer as bangers, max(cree_le) as dernier
  from public.ambiances
  where cree_le > now() - interval '30 minutes'
  group by soiree_id;

revoke all on public.interactions_publiques, public.bangs_publics, public.ambiance_live from anon, authenticated;
grant select on public.interactions_publiques, public.bangs_publics, public.ambiance_live to anon, authenticated;

-- 4. Plus de photo ou de lien piégé enregistrable dans la base (protection en plus de celle de l'appli).
alter table public.declarations drop constraint if exists declarations_photo_sure;
alter table public.declarations add constraint declarations_photo_sure
  check (dj_photo is null or dj_photo ~ '^https://[^"''<>[:space:]`\\]+$') not valid;
alter table public.djs drop constraint if exists djs_photo_sure;
alter table public.djs add constraint djs_photo_sure
  check (coalesce(profil->>'photo', '') = '' or profil->>'photo' ~ '^https://[^"''<>[:space:]`\\]+$') not valid;

-- 5. « banguer » : un commentaire déjà posé ne peut plus être écrasé par n'importe qui, et le texte est nettoyé.
--    (La vraie limite « un bang par personne » viendra avec les comptes Google, étape 5.)
create or replace function public.banguer(p_table text, p_id text, p_temp smallint default null, p_com text default null)
returns void language plpgsql security definer set search_path = public as $$
declare c text := nullif(regexp_replace(coalesce(p_com, ''), '[<>"`]', '', 'g'), '');
begin
  if c is not null and char_length(c) > 80 then raise exception 'commentaire trop long'; end if;
  if p_temp is not null and (p_temp < 0 or p_temp > 100) then raise exception 'valeur hors limites'; end if;
  if p_table = 'declarations' then
    update declarations set conf = conf + 1, temp = coalesce(p_temp, temp), com = coalesce(com, c) where id = p_id and fin > now();
  elsif p_table = 'spots' then
    update spots set conf = conf + 1, maj = now(), temp = coalesce(p_temp, temp), com = coalesce(com, c) where id = p_id and maj > now() - interval '3 hours';
  end if;
end $$;

-- 6. Nettoyage automatique des tables qui grossissaient sans fin (toutes les nuits à 5 h, heure de Paris en hiver).
select cron.unschedule('banzic-nettoyage-2') where exists (select 1 from cron.job where jobname = 'banzic-nettoyage-2');
select cron.schedule('banzic-nettoyage-2', '0 4 * * *', $$
  delete from public.ambiances where cree_le < now() - interval '2 days';
  delete from public.bangs where cree_le < now() - interval '4 days';
  delete from public.erreurs where cree_le < now() - interval '30 days';
  delete from public.interactions where cree_le < now() - interval '400 days';
$$);
