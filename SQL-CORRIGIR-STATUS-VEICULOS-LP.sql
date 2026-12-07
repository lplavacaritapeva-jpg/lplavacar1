-- CORREÇÃO DO STATUS DOS VEÍCULOS DA LP LAVA CAR
-- Execute no SQL Editor do Supabase de PRODUÇÃO.

-- Remove a regra antiga que está rejeitando o status enviado pelo formulário.
alter table public.sale_vehicles
  drop constraint if exists sale_vehicles_status_check;

-- Padroniza registros antigos para os três valores usados pelo aplicativo.
update public.sale_vehicles
set status = case lower(trim(status))
  when 'available' then 'disponivel'
  when 'available_for_sale' then 'disponivel'
  when 'active' then 'disponivel'
  when 'disponível' then 'disponivel'
  when 'reserved' then 'reservado'
  when 'reservation' then 'reservado'
  when 'sold' then 'vendido'
  when 'unavailable' then 'vendido'
  else lower(trim(status))
end
where status is not null;

-- Cria a regra compatível com o formulário atual.
alter table public.sale_vehicles
  alter column status set default 'disponivel';

alter table public.sale_vehicles
  add constraint sale_vehicles_status_check
  check (status in ('disponivel', 'reservado', 'vendido'));

-- Atualiza a política pública para listar somente os disponíveis.
drop policy if exists "Public can view available sale vehicles" on public.sale_vehicles;
create policy "Public can view available sale vehicles"
on public.sale_vehicles for select to anon, authenticated
using (status = 'disponivel');

notify pgrst, 'reload schema';
