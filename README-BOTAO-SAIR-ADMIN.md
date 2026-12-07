# Botão Sair do Admin

O painel já possuía a ação `supabase.auth.signOut()` no rodapé da barra lateral, mas podia ficar fora da área visível em telas menores.
Esta atualização:
- adiciona o botão destacado **Sair do admin** no topo do painel;
- mantém o botão **Sair da conta** na barra lateral;
- permite rolagem na barra lateral para acessar os controles inferiores.

Ao clicar, encerra a sessão Supabase e retorna à tela pública. Nenhuma alteração no banco é necessária.
