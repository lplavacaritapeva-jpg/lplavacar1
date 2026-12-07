LP LAVA CAR EXPRESS — ADMIN COM EXCLUSÃO E RESET DO AMBIENTE

O QUE FOI ADICIONADO
- Exclusão individual de clientes, veículos, agendamentos, produtos e despesas (nas telas de cadastro já existentes).
- Exclusão individual de serviços.
- Exclusão de pedidos da loja.
- Exclusão de pagamentos.
- Exclusão de vendas com seus itens e pagamentos relacionados.
- Ação "Limpar dados e começar do zero" na Visão geral do admin.

RESET GERAL
Apaga os dados operacionais: pedidos e itens, pagamentos, vendas e itens, agendamentos e itens, veículos de clientes, despesas, produtos, serviços e clientes.
Preserva a conta em Supabase Auth, a tabela public.admins, as variáveis de ambiente, buckets e configurações do projeto.

IMPORTANTE
1. Execute o arquivo SQL-ADMIN-EXCLUSAO-E-RESET.sql no SQL Editor do mesmo projeto Supabase usado pela Vercel.
2. Depois substitua os arquivos do projeto pelos deste ZIP e publique pelo GitHub.
3. No painel, Visão geral, use "Limpar dados e começar do zero". Será solicitada a frase LIMPAR TUDO.
4. Essa limpeza é irreversível. Ela não remove arquivos já enviados ao Storage nem usuários/credenciais do Supabase.
5. O botão de reset somente funcionará para uma sessão autenticada que passe por public.is_admin().
6. Não foi executado nenhum SQL no seu Supabase remoto nem publicado nenhum deploy nesta etapa.

OBSERVAÇÃO TÉCNICA
A exclusão de vendas também remove os registros associados em payments e sale_items. Se houver outras tabelas externas com FK para sales, o banco poderá rejeitar a exclusão; nesse caso o erro será exibido e nada será informado como concluído.
