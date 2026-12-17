# Simulador RTC: Regime Regular × Simples Nacional

Simulador web do impacto da **Reforma Tributária do Consumo** (LC 214/2025): CBS, IBS e Imposto
Seletivo em uma operação de venda ou prestação de serviço, comparando:

1. **Simples Nacional** com IBS/CBS dentro do DAS;
2. **Simples Nacional** com IBS/CBS recolhidos por fora (opção pelo regime regular desses tributos);
3. **Regime Regular** (Lucro Presumido / Lucro Real), como referência.

Os cálculos usam os **motores oficiais** publicados pela Receita Federal, sem alteração:

- [calculadora-rtc-regime-regular](https://github.com/ReceitaFederal/calculadora-rtc-regime-regular)
- [calculadora-rtc-simples-nacional](https://github.com/ReceitaFederal/calculadora-rtc-simples-nacional)

> O simulador trata só dos tributos sobre consumo. Ele **não** inclui IRPJ, CSLL e INSS e, por isso,
> não indica sozinho qual regime é o mais vantajoso para a empresa.

Arquitetura, decisões e descobertas sobre as APIs oficiais: [docs/arquitetura.md](docs/arquitetura.md).
Etapas até o projeto ficar pronto: [docs/roteiro.md](docs/roteiro.md).
Fonte e situação de cada alíquota usada pelo simulador: [docs/fontes-legais.md](docs/fontes-legais.md).

## Situação

| Etapa | Conteúdo | Situação |
|---|---|---|
| 1 | Motores oficiais em Docker + banco compartilhado + smoke test | **Concluída** |
| 2 | Aplicação web Next.js (front + BFF) conversando com os motores | **Concluída** |
| 3 | Cálculo da alíquota efetiva do Simples + tabela de alíquotas de referência por ano | **Concluída** |
| 4 | Formulário em 3 passos + dashboard comparativo | **Concluída** |
| 5 | Limite de uso por IP, avisos legais, deploy | Próxima |

## Como rodar

Requisitos: [Docker](https://docs.docker.com/get-docker/) com Docker Compose (Docker Desktop no
Windows/macOS) e cerca de 3 GB de memória livres.

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

O primeiro build baixa o código oficial, compila as duas APIs e o app web e gera o banco: leva
alguns minutos. Os seguintes usam cache.

Acompanhe até os três serviços aparecerem como `healthy` (cerca de 1 minuto depois de subir):

```bash
docker compose ps
```

- Simulador: http://localhost:3000 → "Simular uma venda" (status técnico em http://localhost:3000/status)
- Swagger do Regime Regular: http://localhost:8080/api/swagger-ui.html
- Swagger do Simples Nacional: http://localhost:8082/api/swagger-ui.html

Os dois Swaggers só existem com o `docker-compose.dev.yml`, que publica as APIs apenas na sua máquina.
Sem ele (`docker compose up -d --build`), só a aplicação web fica acessível: é o modo de produção.
A porta do simulador pode ser trocada com a variável `WEB_PORTA`.

Ao subir, o app web monta em segundo plano o índice de busca de NCM (cerca de 30 segundos). Até lá,
a busca por descrição usa só a descrição curta de cada código.

### Teste automático

```bash
./scripts/smoke-test.sh
```

Confere consultas e cálculos reais nos dois motores (com os exemplos de `scripts/exemplos/`) e as
rotas do app web, inclusive a busca por descrição.
No Windows, rode no Git Bash ou no WSL.

### Teste no navegador

Preenche os 3 passos como um usuário e confere o resultado, no tamanho de computador e de celular
(precisa do Playwright com o Chromium: `npm i -g playwright && npx playwright install chromium`):

```bash
node scripts/e2e/simulacao.cjs http://127.0.0.1:3000
```

### Parar

```bash
docker compose down
```

## Produção

HTTPS automático (Caddy), limites de memória e rotação de registros:

```bash
cp .env.example .env
```

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Passo a passo, requisitos do servidor e checklist antes de lançar: [docs/producao.md](docs/producao.md).

## Estrutura

```
docker-compose.yml        app web + motores + banco (só a web publica porta)
docker-compose.dev.yml    publica também as APIs em 127.0.0.1, para Swagger e testes
docker-compose.prod.yml   produção: Caddy com HTTPS na frente, limites de memória, logs com rotação
docker/caddy/             configuração do Caddy
apps/web/                 aplicação web Next.js: telas e BFF (veja apps/web/README.md)
docker/db-init/           gera o banco SQLite oficial (Flyway) e o copia para o volume compartilhado
engines/Dockerfile        compila e empacota um motor oficial a partir de um commit fixo
scripts/smoke-test.sh     teste das duas APIs
scripts/exemplos/         operações de exemplo (também servem de referência para o BFF)
scripts/e2e/              teste de ponta a ponta no navegador (Playwright)
scripts/lei/              extração das tabelas do Simples do texto oficial da LC 214/2025
docs/arquitetura.md       arquitetura, decisões e descobertas
```

## Atualizar os motores oficiais

As versões ficam fixas por commit em `docker-compose.yml` (`x-versoes`). Para atualizar:

1. Leia o `CHANGELOG.md` dos dois repositórios oficiais.
2. Troque os dois commits (o banco vem do Regime Regular e é usado pelos dois motores).
3. Rode `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build` e `./scripts/smoke-test.sh`.

Se um resultado mudar, o teste falha de propósito, para a mudança ser conferida antes de ir para produção.

As imagens base dos motores são do Microsoft Build of OpenJDK 25 (`mcr.microsoft.com/openjdk/jdk:25-ubuntu`).
Para usar outra distribuição do Java 25, passe `BUILD_IMAGE` e `RUNTIME_IMAGE` como `args` do build.
A do app web é a oficial do Node (`node:22-alpine`); troque com o argumento `NODE_IMAGE`.
