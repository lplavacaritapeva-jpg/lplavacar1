LP LAVA CAR EXPRESS — SITE RESPONSIVO E PAINEL ADMINISTRATIVO

ESTRUTURA
- Aplicação Vite + React.
- Painel administrativo com login Supabase Auth.
- Gestão de serviços (listar, cadastrar, editar e excluir).
- Consulta de agendamentos, clientes, veículos, pagamentos, produtos e despesas.
- Formulário público de solicitação de agendamento.
- Layout responsivo com menu mobile e navegação inferior no painel.

CONFIGURAÇÃO LOCAL
1. npm install
2. Crie .env.local baseado em .env.example.
3. Preencha VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.
4. npm run dev

VERCEL
Cadastre em Settings > Environment Variables:
VITE_SUPABASE_URL = https://mzgnemgvmautjtlnvugf.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY = sua chave sb_publishable_...
Depois faça um novo Deploy.

SEGURANÇA
- Use apenas chave publishable/anon no navegador. Nunca use service_role.
- A conta precisa existir no Supabase Auth e estar autorizada na tabela public.admins.
- As políticas RLS devem permitir acesso administrativo apenas a quem public.is_admin() reconhecer.

NOTAS SOBRE O BANCO
O código utiliza as tabelas existentes: services, appointments, customers, vehicles, payments, products e expenses.
O cadastro de serviços grava name, description, price_cents, duration_min e active (sem exigir coluna category).
O formulário público grava customer_name, phone, vehicle, plate, start_at, end_at, status e total_cents em appointments.
O dashboard de módulos gerais é de consulta. CRUD completo de clientes, veículos, caixa, estoque e despesas requer validar os campos e políticas reais dessas tabelas antes de ativar gravações.

ATUALIZAÇÃO VISUAL (07/12/2026)
- A imagem que aparecia à direita do banner principal foi corrigida.
- O banner agora utiliza a logo oficial em public/logo.png, no lugar da imagem roxa public/hero.png.
- A imagem antiga foi mantida no projeto, mas não é mais utilizada no banner.
