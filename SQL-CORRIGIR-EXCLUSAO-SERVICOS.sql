-- Correção da exclusão de serviços no painel administrativo.
-- Remove primeiro os itens de agendamento que referenciam o serviço,
-- depois remove o serviço. Preserva os agendamentos em si.
-- Execute no Supabase SQL Editor do projeto usado pelo Lava Car Express.

create or replace function public.lp_admin_delete_service(p_service_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not_authorized';
  end if;

  if p_service_id is null then
    raise exception 'ID do serviço inválido.';
  end if;

  delete from public.appointment_items
  where service_id = p_service_id;

  delete from public.services
  where id = p_service_id;

  if not found then
    raise exception 'Serviço não encontrado.';
  end if;
end;
$$;

revoke all on function public.lp_admin_delete_service(bigint) from public;
grant execute on function public.lp_admin_delete_service(bigint) to authenticated;
