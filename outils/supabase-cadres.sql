-- =========================================================
-- Finitions de cadres ajoutées depuis l'admin
--
-- À exécuter UNE SEULE FOIS, après supabase.sql :
--   SQL Editor → New query → coller tout ce fichier → Run
--
-- Les échantillons photo sont rangés dans le stockage « projets »,
-- dossier cadres/ (mêmes droits : lecture publique, écriture admin).
-- =========================================================

create table if not exists public.cadres (
  id          uuid primary key default gen_random_uuid(),
  nom         text not null,                    -- ex. « Bois clair sculpté »
  mode        text not null default 'couleurs' check (mode in ('couleurs', 'photo')),
  -- couleurs : { "c1": "#…", "c2": "#…", "effet": "uni|bois|strie|perles", "filet": "#…" ou null }
  -- photo    : { "filet": "#…" ou null }
  couleurs    jsonb not null default '{}',
  echantillon text,                             -- mode photo : chemin de l'échantillon (bord extérieur en haut)
  publie      boolean not null default true,
  cree_le     timestamptz not null default now()
);
alter table public.cadres enable row level security;

create policy "visiteurs : finitions publiées" on public.cadres
  for select to anon, authenticated using (publie or public.est_admin());
create policy "admin : ajoute une finition" on public.cadres
  for insert to authenticated with check (public.est_admin());
create policy "admin : modifie une finition" on public.cadres
  for update to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "admin : supprime une finition" on public.cadres
  for delete to authenticated using (public.est_admin());
