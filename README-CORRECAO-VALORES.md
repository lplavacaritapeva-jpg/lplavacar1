# Correção de valores monetários

O banco usa campos `*_cents`, então os valores são armazenados em centavos.
O painel agora exibe os valores como reais (centavos / 100).
No cadastro/edição de produtos, informe custo e preço em reais; o painel converte para centavos ao salvar.
A validação da venda compara o valor recebido convertido para centavos com o total também em centavos.

## Atenção aos produtos já cadastrados
Produtos gravados antes desta correção podem ter sido salvos em reais dentro de uma coluna de centavos (ex.: `42` em vez de `4200`). Edite cada produto, informe novamente o custo e preço em reais (ex.: `42,00`) e salve após publicar esta versão. Não faça conversão manual no banco sem conferir cada registro.

Não há SQL para executar nesta correção.
