-- 18/12/2026 : mesure d'audience anonyme de Banzic (ce que les visiteurs regardent et touchent, et combien de temps ils restent)
-- Aucune donnée personnelle : pas de compte, pas d'adresse IP, pas de texte tapé. « visite » est un numéro tiré au hasard
-- à chaque ouverture de l'appli (oublié quand on la ferme). Les lignes sont effacées au bout de 90 jours.
-- Le public peut seulement ajouter des lignes ; personne ne peut les lire avec la clé publique.
create table if not exists public.clics (
  id bigint generated always as identity primary key,
  visite text not null check (char_length(visite) between 8 and 40),
  type text not null check (type in ('arrivee', 'ecran', 'clic', 'depart')),
  ecran text check (char_length(ecran) <= 40),
  rubrique text check (char_length(rubrique) <= 80),
  cible text check (char_length(cible) <= 120),
  provenance text check (char_length(provenance) <= 80),
  secondes integer check (secondes between 0 and 86400),
  mobile boolean,
  connecte boolean,
  cree_le timestamptz not null default now()
);
create index if not exists clics_cree_le on public.clics (cree_le);
alter table public.clics enable row level security;
revoke all on public.clics from anon, authenticated;
grant insert (visite, type, ecran, rubrique, cible, provenance, secondes, mobile, connecte) on public.clics to anon, authenticated;
drop policy if exists clics_ajout on public.clics;
create policy clics_ajout on public.clics for insert to anon, authenticated with check (cree_le > now() - interval '1 minute');

-- Ménage : de temps en temps, une insertion efface ce qui a plus de 90 jours
create or replace function public.clics_menage() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if random() < 0.02 then delete from public.clics where cree_le < now() - interval '90 days'; end if;
  return null;
end $f$;
drop trigger if exists clics_menage on public.clics;
create trigger clics_menage after insert on public.clics for each statement execute function public.clics_menage();
revoke execute on function public.clics_menage() from public, anon, authenticated;
