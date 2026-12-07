-- Execute este SQL no Supabase de PRODUÇÃO.
-- Corrige a coluna ausente e habilita múltiplas fotos por veículo.
alter table public.sale_vehicles
  add column if not exists image_url text,
  add column if not exists image_urls text[] not null default '{}';

update public.sale_vehicles
set image_urls = array[image_url]
where image_url is not null
  and coalesce(array_length(image_urls, 1), 0) = 0;

notify pgrst, 'reload schema';
