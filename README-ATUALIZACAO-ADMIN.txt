LP LAVA CAR EXPRESS — VERSÃO COM FLUXO INICIAL DE VENDAS

O QUE FOI ALTERADO
- Adicionado o módulo Vendas ao painel administrativo.
- O formulário de venda permite selecionar cliente (opcional), produtos para revenda e serviços ativos, quantidade, desconto, valor recebido e forma de pagamento.
- A criação da venda chama a função existente public.lp_create_sale do Supabase.
- A função do banco é responsável por validar o estoque, gravar a venda e seus itens, registrar o pagamento inicial e gerar as movimentações de saída do estoque.
- O módulo Pagamentos agora é somente consulta. Isso evita inserir pagamentos manualmente sem atualizar sales.paid_cents e o status da venda.
- O campo de estoque foi retirado da edição comum de produtos, pois alterar stock_qty diretamente não cria stock_movements e deixa o histórico inconsistente.
- Corrigidas as opções de forma de pagamento para usar os valores aceitos pelo banco: pix, cash, debit, credit e other.

IMPORTANTE — LIMITAÇÕES DESTA ETAPA
1. A função lp_create_sale existente aceita apenas uma forma de pagamento e um valor recebido inicial por venda. Pagamento dividido (ex.: parte Pix e parte dinheiro) ainda não foi implementado.
2. Não foi criado fluxo de recebimentos posteriores, pois o schema enviado não apresentou uma função/trigger que atualize automaticamente sales.paid_cents e sales.status ao inserir pagamentos avulsos.
3. A tela de caixa, abertura/fechamento, entradas e retiradas ainda não foi implementada.
4. Ajustes e entradas de estoque ainda precisam de uma tela que chame lp_stock_adjust. O estoque não deve ser alterado diretamente pelo formulário comum.
5. O sistema de permissões para funcionários ainda não foi implementado; a função de venda existente exige public.is_admin().
6. Nenhuma alteração foi aplicada ao Supabase remoto. Nenhum SQL novo foi executado.
7. O projeto não foi publicado no GitHub nem na Vercel.

VALIDAÇÃO
- A sintaxe JavaScript/JSX de src/App.jsx foi validada com o compilador TypeScript disponível no ambiente.
- Não foi possível concluir npm install dentro do tempo disponível; portanto, o build completo do Vite ainda precisa ser executado após instalar as dependências.

PUBLICAÇÃO
- Extraia o ZIP e substitua os arquivos do repositório pela versão incluída.
- Faça commit/push para a branch main.
- Aguarde o deploy da Vercel.
- Teste primeiro com uma venda de baixo valor e um produto de teste com estoque disponível.
- Não execute SQL financeiro antigo ou scripts que recriem tabelas existentes.
