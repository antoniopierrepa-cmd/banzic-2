-- Banzic · Supabase · étape 9 (07/12/2026) : bangs, abonnements et commentaires des fiches DJ réservés aux Bangers connectés.
-- Appliquée sur Supabase le 07/12/2026 avec l'accord d'Antonio, juste après la mise en ligne de l'appli correspondante.
-- Chaque ligne porte l'identifiant du compte connecté : impossible d'agir sans compte ou au nom d'un autre.

revoke insert on public.interactions from anon;
grant insert on public.interactions to authenticated;
drop policy if exists "ajouter interaction" on public.interactions;
create policy "ajouter interaction" on public.interactions for insert to authenticated
  with check (appareil = auth.uid()::text
              and cree_le > now() - interval '5 minutes' and cree_le < now() + interval '5 minutes');
