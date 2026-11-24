# equilibrio-ideal-front

Front-end (React + Vite) do sistema de gestão da Clínica Equilíbrio Ideal.

> **Branches:** o tronco é a **`develop`**: todo commit vai nela e cada
> push publica no Railway. A **`main` é o protótipo de referência do design
> system e não deve ser alterada**: sem commit, merge ou rebase nela.
> Detalhes e regras do trunk em [CONTRIBUTING.md](CONTRIBUTING.md).

## Rodando localmente

```bash
npm ci
npm run dev      # http://localhost:5173
```

A URL da API vem de `VITE_API_URL` (`.env` / `.env.local` para
desenvolvimento, `.env.production` para o build do Railway) e inclui o
prefixo `/api`.

## Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run lint` | ESLint |
| `npm test` | Testes (Vitest + Testing Library) |
| `npm run build` | Build de produção em `dist/` |
