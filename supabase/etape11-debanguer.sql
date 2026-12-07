-- Banzic · Supabase · étape 11 (07/12/2026) : un Banger peut retirer son bang sur un DJ (geste « unlike »).
-- Appliquée sur Supabase le 07/12/2026 avec l'accord d'Antonio (correction demandée : on ne pouvait pas débanguer).
alter table public.interactions drop constraint if exists interactions_type_check;
alter table public.interactions add constraint interactions_type_check
  check (type = any (array['like', 'unlike', 'commentaire', 'abonne', 'desabonne', 'reponse', 'like_com', 'unlike_com']));

-- Compteur public du nombre de bangers de chaque DJ (dernier geste de chaque compte : like ou unlike), jamais qui.
create or replace view public.dj_compteurs with (security_barrier = true) as
  select dj_cle, count(*) filter (where dernier = 'like')::integer as bangers
  from (select dj_cle, appareil, (array_agg(type order by cree_le desc) filter (where type in ('like', 'unlike')))[1] as dernier
        from public.interactions group by dj_cle, appareil) t
  group by dj_cle;
revoke all on public.dj_compteurs from anon, authenticated;
grant select on public.dj_compteurs to anon, authenticated;
