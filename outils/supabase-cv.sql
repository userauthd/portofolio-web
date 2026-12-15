-- =========================================================
-- CV géré depuis l'admin (onglet « CV »)
--
-- À exécuter UNE SEULE FOIS, après supabase.sql :
--   SQL Editor → New query → coller tout ce fichier → Run
--
-- Le PDF est rangé dans le stockage « projets », dossier cv/.
-- La table « reglages » dit au site quel CV afficher :
--   - aucune ligne « cv »          → le fichier cv.pdf du site (d'origine) ;
--   - { "chemin": "cv/…pdf", … }   → le CV envoyé depuis l'admin ;
--   - { "masque": true }           → bouton « Télécharger le CV » masqué.
-- =========================================================

create table if not exists public.reglages (
  cle        text primary key,
  valeur     jsonb not null default '{}',
  modifie_le timestamptz not null default now()
);
alter table public.reglages enable row level security;

create policy "visiteurs : lisent les réglages" on public.reglages
  for select to anon, authenticated using (true);
create policy "admin : ajoute un réglage" on public.reglages
  for insert to authenticated with check (public.est_admin());
create policy "admin : modifie un réglage" on public.reglages
  for update to authenticated using (public.est_admin()) with check (public.est_admin());
create policy "admin : supprime un réglage" on public.reglages
  for delete to authenticated using (public.est_admin());

-- Le stockage accepte aussi les PDF (10 Mo maximum par fichier)
update storage.buckets
set allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png', 'application/pdf'],
    file_size_limit = 10485760
where id = 'projets';
