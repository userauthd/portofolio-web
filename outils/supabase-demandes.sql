-- =========================================================
-- Demandes envoyées depuis la page Services (onglet « Demandes » de l'admin)
--
-- À exécuter UNE SEULE FOIS, après supabase.sql :
--   SQL Editor → New query → coller tout ce fichier → Run
--
-- Les visiteurs peuvent seulement AJOUTER une demande : ils ne peuvent ni
-- lire, ni modifier, ni supprimer celles des autres. Seul l'administrateur
-- les consulte, change leur statut et les supprime.
-- =========================================================

create table if not exists public.demandes (
  id         uuid primary key default gen_random_uuid(),
  cree_le    timestamptz not null default now(),
  nom        text not null check (char_length(nom) between 2 and 100),
  telephone  text not null check (char_length(telephone) between 6 and 30),
  email      text not null default '' check (char_length(email) <= 120),
  entreprise text not null default '' check (char_length(entreprise) <= 100),
  service    text not null check (char_length(service) between 2 and 80),
  besoin     text not null check (char_length(besoin) between 5 and 2000),
  delai      text not null default '' check (char_length(delai) <= 40),
  statut     text not null default 'nouvelle' check (statut in ('nouvelle', 'en_cours', 'traitee')),
  note       text not null default '' check (char_length(note) <= 2000)  -- note privée de l'admin
);
alter table public.demandes enable row level security;

grant insert on public.demandes to anon, authenticated;
grant select, update, delete on public.demandes to authenticated;

-- Visiteurs : une nouvelle demande, sans note ni autre statut
create policy "visiteurs : envoient une demande" on public.demandes
  for insert to anon, authenticated
  with check (statut = 'nouvelle' and note = '');

create policy "admin : lit les demandes" on public.demandes
  for select to authenticated using (public.est_admin());
create policy "admin : modifie une demande" on public.demandes
  for update to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "admin : supprime une demande" on public.demandes
  for delete to authenticated using (public.est_admin());

create index if not exists demandes_cree_le on public.demandes (cree_le desc);
