-- LP Lava Car Express: Storage de imagens
-- Execute no SQL Editor do projeto correto do Supabase.
-- Não apaga dados nem recria tabelas.

alter table public.services
  add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lp-media',
  'lp-media',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp','image/gif']
)
on conflict (id) do update
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "LP media public read" on storage.objects;
create policy "LP media public read"
on storage.objects for select
to public
using (bucket_id = 'lp-media');

drop policy if exists "LP media admin upload" on storage.objects;
create policy "LP media admin upload"
on storage.objects for insert
to authenticated
with check (bucket_id = 'lp-media' and public.is_admin());

drop policy if exists "LP media admin update" on storage.objects;
create policy "LP media admin update"
on storage.objects for update
to authenticated
using (bucket_id = 'lp-media' and public.is_admin())
with check (bucket_id = 'lp-media' and public.is_admin());

drop policy if exists "LP media admin delete" on storage.objects;
create policy "LP media admin delete"
on storage.objects for delete
to authenticated
using (bucket_id = 'lp-media' and public.is_admin());
