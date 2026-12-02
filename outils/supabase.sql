-- =========================================================
-- Base de données du site (Supabase)
--
-- À exécuter UNE SEULE FOIS, dans Supabase :
--   SQL Editor → New query → coller tout ce fichier → Run
--
-- Avant : créer ton compte administrateur
--   (Authentication → Users → Add user → Create new user,
--    cocher « Auto Confirm User »).
-- =========================================================

-- ---------- Administrateurs ----------
-- Seuls les comptes listés ici peuvent ajouter, modifier ou supprimer des projets.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;

create policy "admin : voit sa ligne" on public.admins
  for select to authenticated using (user_id = auth.uid());

create or replace function public.est_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Projets (page Réalisations et accueil) ----------
create table if not exists public.projets (
  id          uuid primary key default gen_random_uuid(),
  titre       text not null,
  description text not null default '',
  categories  text[] not null default '{}',   -- clés des filtres : identite, affiches, cadres…
  images      text[] not null default '{}',   -- chemins dans le stockage « projets » (1re = miniature)
  cadrage     text not null default '',       -- '', 'fit-top' (haut) ou 'fit-contain' (image entière)
  une         boolean not null default false, -- affiché aussi sur l'accueil
  publie      boolean not null default true,  -- visible par les visiteurs
  cree_le     timestamptz not null default now()
);
alter table public.projets enable row level security;

create policy "visiteurs : projets publiés" on public.projets
  for select to anon, authenticated using (publie or public.est_admin());
create policy "admin : ajoute" on public.projets
  for insert to authenticated with check (public.est_admin());
create policy "admin : modifie" on public.projets
  for update to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "admin : supprime" on public.projets
  for delete to authenticated using (public.est_admin());

-- ---------- Stockage des images ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('projets', 'projets', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "admin : voit les images" on storage.objects
  for select to authenticated using (bucket_id = 'projets' and public.est_admin());
create policy "admin : envoie des images" on storage.objects
  for insert to authenticated with check (bucket_id = 'projets' and public.est_admin());
create policy "admin : modifie des images" on storage.objects
  for update to authenticated using (bucket_id = 'projets' and public.est_admin());
create policy "admin : supprime des images" on storage.objects
  for delete to authenticated using (bucket_id = 'projets' and public.est_admin());

-- ---------- Ton compte devient administrateur ----------
-- Ajoute le(s) compte(s) existant(s), c'est-à-dire celui que tu viens de créer.
insert into public.admins (user_id)
select id from auth.users
on conflict do nothing;
