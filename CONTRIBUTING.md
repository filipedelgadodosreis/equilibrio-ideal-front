# Contribuindo — equilibrio-ideal-front

## Branches

- O tronco é a **`develop`**. Todo commit vai direto nela, e cada push na
  `develop` publica no Railway.
- A **`main` é o protótipo de referência do design system. Não a altere**:
  nada de commit, merge ou rebase na `main`, nem a partir dela.
- O CI (`.github/workflows/ci.yml`) roda `npm ci`, `lint`, `test` e `build`
  a cada push na `develop`.

## Regras

1. **O front nunca depende de campo que a API em produção ainda não tem.**
   A API vai para produção primeiro; o front que usa o campo novo só entra
   depois que o deploy da API terminou.
2. **A API aceita o payload antigo e o novo**: campos novos são opcionais
   do lado dela. O front envia só os campos do formulário (ver
   `montarPayload` em `src/utils/paciente.js`).
3. **Migrations da API são só aditivas.** Remover ou renomear uma coluna
   leva duas entregas: primeiro o código para de usá-la, depois a coluna sai.
4. **Funcionalidade incompleta** entra na `develop` desligada por
   configuração (variável `VITE_*`), nunca pela metade e visível.
5. **Antes de cada push**: `npm run lint`, `npm test` e `npm run build`
   passando localmente.

## Comandos

```bash
npm ci
npm run dev        # usa .env / .env.local (API local em http://localhost:5297/api)
npm run lint
npm test           # Vitest + Testing Library (npm run test:watch para modo watch)
npm run build      # usa .env.production
```
