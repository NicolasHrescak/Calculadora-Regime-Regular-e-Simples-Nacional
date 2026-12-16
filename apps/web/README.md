# apps/web

Aplicação web do simulador (Next.js): telas e BFF (backend para o front-end) que conversa com os
motores oficiais da Receita Federal.

## Desenvolvimento local

Suba os motores (na raiz do repositório):

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

Depois, nesta pasta:

```bash
npm install
npm run dev
```

O app abre em http://localhost:3000 e usa os motores em `127.0.0.1:8080` e `127.0.0.1:8082`
(veja `.env.example` para mudar os endereços).

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Testes automáticos (Vitest) |
| `npm run typecheck` | Checagem de tipos |
| `npm run lint` | ESLint |
| `npm run build` | Build de produção (saída `standalone`, usada no Docker) |

## Estrutura

```
src/app/            páginas e rotas da API (BFF)
src/server/         código só do servidor: clientes dos motores, cache, busca de NCM/NBS
```
