-- 08/12/2026 : réponses et likes sur les commentaires des fiches DJ, partagés, avec notification pour l'auteur du commentaire
-- La vue publique montre maintenant l'identifiant de chaque ligne (pour répondre ou aimer un commentaire précis) ; jamais le compte
create or replace view public.interactions_publiques with (security_barrier = true) as
 select dj_cle, dj_nom, type, par, texte, cree_le,
    encode(digest((appareil || '|'::text) || dj_cle, 'sha256'::text), 'hex'::text) as qui,
    appareil ~~ 'test-%'::text as test,
    id, com_id, en_dj
   from public.interactions
  where cree_le > (now() - '365 days'::interval);

-- Une réponse ou un like doit viser un vrai commentaire du même DJ
create or replace function public.verifier_com_id() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.type in ('reponse', 'like_com', 'unlike_com') then
    if new.com_id is null or not exists (select 1 from public.interactions c where c.id::text = new.com_id and c.type = any (array['commentaire', 'reponse']) and c.dj_cle = new.dj_cle) then
      raise exception 'commentaire introuvable';
    end if;
  end if;
  return new;
end $f$;
drop trigger if exists interactions_com_id on public.interactions;
create trigger interactions_com_id before insert on public.interactions for each row execute function public.verifier_com_id();

-- Mes notifications : qui a répondu à mes commentaires ou les aime encore (dernier choix de chaque compte), 30 derniers jours
create or replace function public.mes_notifs_commentaires()
 returns table (dj_nom text, type text, par text, texte text, en_dj boolean, cree_le timestamptz)
 language sql stable security definer set search_path to 'public' as $f$
  with mes_coms as (
    select c.id::text as id from public.interactions c
     where c.appareil = auth.uid()::text and c.type = any (array['commentaire', 'reponse'])),
  gestes as (
    select g.*, row_number() over (partition by g.appareil, g.com_id, (g.type = 'reponse') order by g.cree_le desc) as rang
      from public.interactions g join mes_coms m on m.id = g.com_id
     where g.appareil <> auth.uid()::text and g.cree_le > now() - interval '30 days')
  select dj_nom, type, par, texte, en_dj, cree_le from gestes
   where type = 'reponse' or (type = 'like_com' and rang = 1)
   order by cree_le desc limit 50;
$f$;
revoke execute on function public.mes_notifs_commentaires() from public, anon;
grant execute on function public.mes_notifs_commentaires() to authenticated;
