ATUALIZAÇÃO LP LAVA CAR EXPRESS

1) Faça backup do repositório atual antes de substituir arquivos.
2) No Supabase do projeto LPLAVACAREXPRESS, abra SQL Editor.
3) Execute SQL-STORAGE-IMAGENS.sql.
   - O script cria o bucket público lp-media, permite leitura pública das imagens
     e restringe upload/alteração/exclusão a usuários reconhecidos por is_admin().
   - Adiciona image_url à tabela services sem remover dados.
4) Substitua os arquivos do projeto pelos arquivos deste pacote e faça commit.
5) Na Vercel, mantenha VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.
6) Teste com uma conta administradora: cadastrar serviço com foto; cadastrar produto com foto;
   conferir catálogo público; criar uma venda de teste; solicitar agendamento.

IMPORTANTE:
- O código envia os arquivos ao bucket lp-media e grava a URL pública gerada em image_url.
- Produtos usam o campo image_url que já existe.
- Serviços recebem image_url pelo SQL acima.
- Não cole chaves service_role no frontend.
- O projeto ainda precisa ser validado no build e em teste real no Supabase após o SQL.
- O catálogo público exibe produtos ativos com estoque maior que zero.
