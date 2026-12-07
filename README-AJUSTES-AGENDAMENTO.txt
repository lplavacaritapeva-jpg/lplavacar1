LP LAVA CAR EXPRESS — AJUSTES DE AGENDAMENTO

Nesta versão:
- A listagem administrativa de agendamentos tenta carregar os itens vinculados e mostra o nome do serviço.
- O formulário público valida a data e horário antes de enviar.
- O formulário não exibe mais mensagem de sucesso quando o vínculo do serviço falha; mostra o erro retornado pelo Supabase.

IMPORTANTE:
- Este pacote altera o código do site, mas não altera o banco Supabase remoto.
- O relacionamento appointments -> appointment_items precisa existir como chave estrangeira para que a consulta do nome do serviço funcione.
- Se o agendamento continuar falhando, copie a mensagem completa exibida no formulário/painel. Ela indica qual política, tabela ou coluna precisa ser corrigida.
- O módulo Vendas depende da função SQL public.lp_create_sale. Se o Supabase retornar "function ... does not exist" ou outro erro, o SQL correspondente precisa ser aplicado/verificado no projeto correto.
- Não coloque chaves service_role no código do navegador. Configure apenas VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY nas variáveis de ambiente da Vercel.

PUBLICAÇÃO:
1. Faça uma cópia de segurança do projeto atual.
2. Substitua os arquivos pelo conteúdo deste ZIP (ou ao menos src/App.jsx e este README).
3. Faça commit/push para o GitHub.
4. Aguarde o novo deploy da Vercel.
5. Teste primeiro um agendamento com um serviço e uma venda de teste.
