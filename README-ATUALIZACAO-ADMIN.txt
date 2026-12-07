ATUALIZACAO DO PAINEL LP LAVA CAR EXPRESS

O que foi implementado no frontend:
- Formulários administrativos de cadastro, edição e exclusão para agendamentos, clientes, veículos vinculados a clientes, pagamentos, produtos e despesas.
- Mantido o gerenciamento de serviços.
- Listagens com atualização e mensagens de erro do Supabase.
- Agendamento público passa a gerar código, gravar o agendamento e registrar o serviço em appointment_items.
- O módulo Veículos usa a tabela customer_vehicles, cuja estrutura foi confirmada no diagnóstico enviado.

IMPORTANTE:
1. O arquivo SQL-AGENDAMENTO-PUBLICO.sql contém políticas específicas para permitir INSERT público de solicitações pendentes. Revise e execute no SQL Editor do Supabase para habilitar o formulário público.
2. Não coloque service_role no frontend. Mantenha as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY já configuradas na Vercel.
3. A estrutura de sales não foi incluída no diagnóstico recebido; pagamentos exigem um sale_id existente. Para registrar pagamentos, primeiro deve existir uma venda válida.
4. O ZIP não foi publicado automaticamente no GitHub/Vercel. Substitua os arquivos do repositório e faça commit para iniciar novo deploy.
