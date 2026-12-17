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

## Rotas da API (BFF)

| Rota | O que devolve |
|---|---|
| `GET /api/saude` | `{ ok: true }` (healthcheck do Docker; não consulta os motores) |
| `GET /api/status` | Motores no ar, versões e progresso do índice de NCM |
| `GET /api/ufs` | UFs |
| `GET /api/ufs/{uf}/municipios` | Municípios da UF, com o código IBGE usado no cálculo |
| `GET /api/atividades?data=AAAA-MM-DD` | Atividades do Simples Nacional (anexo, Fator R, documentos) |
| `GET /api/ncm?q=camiseta&data=&limite=` | Busca de produtos por descrição ou código |
| `GET /api/nbs?q=consultoria&data=&limite=` | Busca de serviços por descrição ou código |
| `GET /api/simples/aliquotas?rbt12=720000&ano=2027&folha12=` | Alíquota efetiva do Simples por anexo, a partir da receita de 12 meses (ou `receitaPeriodo` + `meses` para empresa nova), com a linha pronta para o motor oficial |
| `GET /api/aliquotas-referencia?ano=2027` | CBS e IBS do Regime Regular por ano, com situação e fonte; situação do Imposto Seletivo |
| `GET /api/ncm/{codigo}?data=` | Consulta oficial de um NCM: descrição completa e sujeição ao Imposto Seletivo |
| `POST /api/simular` | Simula uma venda nos 3 cenários (corpo: `src/server/simulacao/entrada.ts`; exemplo: `scripts/exemplos/simulacao.json`) |

`data` é opcional (padrão: hoje, em Brasília). Erros sempre no formato
`{ "erro": { "codigo", "mensagem", ... } }`, com mensagem em português (400 parâmetro inválido,
422 regra de negócio, 503 motor fora do ar, 502 contrato quebrado).

## Estrutura

```
src/app/                 páginas (/, /simular, /status) e rotas da API
src/app/simular/         formulário em 3 passos (dados.ts testável à parte) e resultado
src/components/, src/lib/  busca de códigos compartilhada; formatação pt-BR
src/instrumentation.ts   prepara o índice de NCM quando o servidor sobe
src/server/config.ts     endereços dos motores (variáveis de ambiente)
src/server/http.ts       chamada aos motores, com tempo limite e erros classificados
src/server/motores/      clientes e contratos (Zod) dos dois motores; __fixtures__ = respostas reais
src/server/busca/        busca de NCM/NBS por descrição (texto, índices, sinônimos)
src/server/simulacao/    simulação dos 3 cenários (entrada validada e orquestração dos motores)
src/server/regras/       regras próprias: decimal exato, Simples (anexos, transição, alíquota
                         efetiva) e alíquotas de referência; fontes em docs/fontes-legais.md
src/server/servicos.ts   o que as rotas usam: clientes + cache + índices
src/server/api.ts        utilitários das rotas: parâmetros e respostas de erro
```

## Variáveis de ambiente

| Variável | Padrão | Uso |
|---|---|---|
| `MOTOR_REGIME_REGULAR_URL` | `http://127.0.0.1:8080/api` | Base da API do Regime Regular |
| `MOTOR_SIMPLES_NACIONAL_URL` | `http://127.0.0.1:8082/api` | Base da API do Simples Nacional |
| `MOTOR_TIMEOUT_MS` | `15000` | Tempo máximo de cada chamada a um motor |
| `AQUECER_INDICES` | (ligado) | `false` desliga a montagem do índice de NCM na subida |
