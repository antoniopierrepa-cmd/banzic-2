-- Banzic · Supabase · étape 7 (07/12/2026) : seuls les Bangers connectés peuvent liker ou suivre un lieu.
-- PAS ENCORE APPLIQUÉE : à lancer seulement avec l'accord d'Antonio.
-- Chaque geste porte l'identifiant du compte connecté : impossible de liker sans compte ou au nom d'un autre.

revoke insert on public.lieux_gestes from anon;
grant insert on public.lieux_gestes to authenticated;
drop policy if exists "ajouter geste lieu" on public.lieux_gestes;
create policy "ajouter geste lieu" on public.lieux_gestes for insert to authenticated
  with check (appareil = auth.uid()::text
              and cree_le > now() - interval '5 minutes' and cree_le < now() + interval '5 minutes');

-- Les gestes envoyés sans compte pendant le premier essai (identifiant de téléphone) ne comptent plus.
delete from public.lieux_gestes where appareil !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
