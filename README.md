# LP Lava Car Express

Projeto React + Vite pronto para publicação na Vercel.

## Configuração na Vercel

1. Envie o conteúdo desta pasta `lp-lava-car` para um repositório GitHub.
2. Na Vercel, selecione **Add New → Project** e importe o repositório.
3. Configure:
   - Framework Preset: **Vite**
   - Root Directory: `./` (se os arquivos desta pasta estiverem na raiz do repositório)
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Install Command: `npm install`
4. Clique em **Deploy**.

O arquivo `vercel.json` já configura o redirecionamento de rotas para aplicações SPA.
Não é necessário configurar variáveis de ambiente para esta versão visual.

## Executar localmente

```bash
npm install
npm run dev
```

## Logo

A navegação e o rodapé utilizam o mesmo arquivo oficial: `public/logo.png`.
