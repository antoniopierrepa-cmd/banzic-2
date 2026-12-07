-- 07/12/2026 : seuls les comptes Banger validés DJ par l'équipe BANZIC peuvent publier une fiche DJ
-- (appliqué en base le 07/12/2026 à 23 h 45, avec la remise à zéro des données de test)
create table if not exists public.djs_valides (uid uuid primary key references auth.users(id) on delete cascade, cle text, valide_le timestamptz default now());
alter table public.djs_valides enable row level security;
revoke all on public.djs_valides from anon, authenticated;

create or replace function public.publier_dj(p_cle text, p_nom text, p_jeton text, p_profil jsonb)
 returns boolean language plpgsql security definer set search_path to 'public','extensions'
as $f$
declare h text := encode(digest(p_jeton, 'sha256'), 'hex');
begin
  if auth.uid() is null or not exists (select 1 from public.djs_valides v where v.uid = auth.uid()) then return false; end if;
  if char_length(coalesce(p_jeton, '')) < 20 then return false; end if;
  insert into public.djs (cle, nom, profil, jeton_hash, maj) values (p_cle, p_nom, coalesce(p_profil, '{}'::jsonb), h, now())
  on conflict (cle) do update set nom = excluded.nom, profil = excluded.profil, maj = now() where public.djs.jeton_hash = h;
  return found;
end $f$;
revoke execute on function public.publier_dj(text,text,text,jsonb) from public, anon;
grant execute on function public.publier_dj(text,text,text,jsonb) to authenticated;
-- Valider un DJ : insert into public.djs_valides (uid, cle) values ('<id du compte>', '<nom du dj en minuscules>');
