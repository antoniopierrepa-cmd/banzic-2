-- Banzic · Supabase · étape 11 (07/12/2026) : un Banger peut retirer son bang sur un DJ (geste « unlike »).
-- Appliquée sur Supabase le 07/12/2026 avec l'accord d'Antonio (correction demandée : on ne pouvait pas débanguer).
alter table public.interactions drop constraint if exists interactions_type_check;
alter table public.interactions add constraint interactions_type_check
  check (type = any (array['like', 'unlike', 'commentaire', 'abonne', 'desabonne', 'reponse', 'like_com', 'unlike_com']));
