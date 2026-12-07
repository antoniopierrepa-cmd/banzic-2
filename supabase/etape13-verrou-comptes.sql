-- 07/12/2026 : plus rien ne s'écrit sans compte (sauf le journal d'erreurs, privé en lecture)
-- Déclarations « DJ ici » / lives : seulement un DJ validé par BANZIC
drop policy if exists "ajouter decl" on public.declarations;
revoke insert on public.declarations from anon;
grant insert on public.declarations to authenticated;
create policy "ajouter decl" on public.declarations for insert to authenticated
  with check (conf = 0 and fin > now() and exists (select 1 from public.djs_valides v where v.uid = auth.uid()));
-- Signalements de spots : seulement un Banger connecté
drop policy if exists "ajouter spot" on public.spots;
revoke insert on public.spots from anon;
grant insert on public.spots to authenticated;
create policy "ajouter spot" on public.spots for insert to authenticated with check (conf = 0);
-- Confirmations (+1 Banger sur place) : seulement un Banger connecté
revoke execute on function public.banguer(text, text, smallint, text) from public, anon;
grant execute on function public.banguer(text, text, smallint, text) to authenticated;
