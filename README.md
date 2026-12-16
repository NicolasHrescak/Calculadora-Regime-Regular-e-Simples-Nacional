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

## Situação

| Etapa | Conteúdo | Situação |
|---|---|---|
| 1 | Motores oficiais em Docker + banco compartilhado + smoke test | **Concluída** |
| 2 | Aplicação web Next.js (front + BFF) conversando com os motores | Em andamento |
| 3 | Cálculo da alíquota efetiva do Simples + tabela de alíquotas de referência por ano | A fazer |
| 4 | Formulário em 3 passos + dashboard comparativo | A fazer |
| 5 | Limite de uso por IP, avisos legais, deploy | A fazer |

## Como rodar

Requisitos: [Docker](https://docs.docker.com/get-docker/) com Docker Compose (Docker Desktop no
Windows/macOS) e cerca de 3 GB de memória livres.

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

O primeiro build baixa o código oficial, compila as duas APIs e gera o banco: leva alguns minutos.
Os seguintes usam cache.

Acompanhe até as duas APIs aparecerem como `healthy` (cerca de 1 minuto depois de subir):

```bash
docker compose ps
```

Com o `docker-compose.dev.yml`, as APIs ficam acessíveis só na sua máquina:

- Swagger do Regime Regular: http://localhost:8080/api/swagger-ui.html
- Swagger do Simples Nacional: http://localhost:8082/api/swagger-ui.html

Sem o arquivo dev (`docker compose up -d --build`), nenhuma porta é publicada: é o modo de produção,
em que só a aplicação web (etapa 2) conversa com as APIs.

### Teste automático

```bash
./scripts/smoke-test.sh
```

Confere consultas e cálculos reais nos dois motores, com os exemplos de `scripts/exemplos/`.
No Windows, rode no Git Bash ou no WSL.

### Parar

```bash
docker compose down
```

## Estrutura

```
docker-compose.yml        motores + banco (produção: sem portas publicadas)
docker-compose.dev.yml    publica as APIs em 127.0.0.1 para Swagger e testes
docker/db-init/           gera o banco SQLite oficial (Flyway) e o copia para o volume compartilhado
engines/Dockerfile        compila e empacota um motor oficial a partir de um commit fixo
scripts/smoke-test.sh     teste das duas APIs
scripts/exemplos/         operações de exemplo (também servem de referência para o BFF)
docs/arquitetura.md       arquitetura, decisões e descobertas
```

## Atualizar os motores oficiais

As versões ficam fixas por commit em `docker-compose.yml` (`x-versoes`). Para atualizar:

1. Leia o `CHANGELOG.md` dos dois repositórios oficiais.
2. Troque os dois commits (o banco vem do Regime Regular e é usado pelos dois motores).
3. Rode `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build` e `./scripts/smoke-test.sh`.

Se um resultado mudar, o teste falha de propósito, para a mudança ser conferida antes de ir para produção.

As imagens base são do Microsoft Build of OpenJDK 25 (`mcr.microsoft.com/openjdk/jdk:25-ubuntu`).
Para usar outra distribuição do Java 25, passe `BUILD_IMAGE` e `RUNTIME_IMAGE` como `args` do build.
