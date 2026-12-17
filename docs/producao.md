# Colocar o simulador no ar

Guia para publicar o simulador num servidor com Docker, com HTTPS automático (Caddy + Let's Encrypt).

## O que roda

| Serviço | Papel | Memória (limite) | Porta pública |
|---|---|---|---|
| `caddy` | HTTPS, redireciona HTTP → HTTPS, repassa ao app | 128 MB | 80 e 443 |
| `web` | Telas e BFF (Next.js) | 512 MB | — |
| `api-regime-regular` | Motor oficial do Regime Regular | 1 GB | — |
| `api-simples-nacional` | Motor oficial do Simples Nacional | 768 MB | — |
| `db-init` | Prepara o banco oficial ao subir e termina | — | — |

Medido com a stack em uso (índice de busca montado e simulações rodando): 130 MB, 590 MB e 380 MB
nos três serviços principais, sem reinícios. Nada guarda estado além dos certificados do Caddy.

## Requisitos do servidor

- Linux com **Docker** e **Docker Compose 2.24 ou mais novo**.
- **4 GB de RAM** (os limites somam cerca de 2,4 GB, mais o sistema), 2 vCPUs, 10 GB de disco.
- **Portas 80 e 443** abertas (e a do SSH, só para você).
- Um **domínio** com registro DNS tipo A (e AAAA, se houver IPv6) apontando para o IP do servidor.

## Primeira instalação

```bash
git clone https://github.com/NicolasHrescak/Calculadora-Regime-Regular-e-Simples-Nacional.git
```

```bash
cd Calculadora-Regime-Regular-e-Simples-Nacional
```

```bash
cp .env.example .env
```

Edite o `.env`: `DOMINIO` (ex.: `simulador.seudominio.com.br`), `RESPONSAVEL_NOME` e
`RESPONSAVEL_CONTATO` (aparecem nos termos de uso e na política de privacidade). Depois:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

O primeiro build baixa o código oficial, compila os motores e o app: leva alguns minutos. Na
primeira vez que o domínio é acessado, o Caddy obtém o certificado HTTPS sozinho.

## Conferir

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
```

Os serviços devem aparecer como `healthy`. Depois abra `https://SEU_DOMINIO/status`: os dois motores
"No ar" e o índice de busca "completo" (cerca de 30 segundos depois de subir). Para o teste completo
no navegador, de qualquer máquina com o Playwright:

```bash
node scripts/e2e/simulacao.cjs https://SEU_DOMINIO
```

## Atualizar

```bash
git pull
```

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Para atualizar os **motores oficiais** (novos commits da Receita): siga "Atualizar os motores
oficiais" no README e rode `./scripts/smoke-test.sh` numa máquina de testes antes de publicar.
Para atualizar as **tabelas do Simples** quando a LC 214 mudar: `scripts/lei/README.md`.

## Registros (logs)

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f web
```

Cada serviço guarda até 3 arquivos de 10 MB, com rotação automática. O Caddy não registra acessos.

## Segurança

- Só o Caddy publica portas. O limite de uso por IP depende disso: o Caddy reescreve o cabeçalho
  `X-Forwarded-For` com o IP real; com o app exposto diretamente, o limite poderia ser burlado.
- Firewall com só 80, 443 e SSH; acesso SSH por chave; atualizações automáticas do sistema.
- Cabeçalhos de segurança (CSP, HSTS, X-Frame-Options...) já vêm configurados.

## Antes de lançar

- [ ] `RESPONSAVEL_NOME` e `RESPONSAVEL_CONTATO` preenchidos.
- [ ] Termos de uso e política de privacidade revisados por um advogado.
- [ ] Textos das telas revisados por um contador.
- [ ] Cálculo do Simples conferido com extratos reais do PGDAS-D ([fontes-legais.md](fontes-legais.md)).
- [ ] CBS de 2027 (Resolução do Senado nº 61/2026) conferida no Diário Oficial.
- [ ] Teste no navegador (`scripts/e2e/simulacao.cjs`) contra o domínio, no computador e no celular.

## Limitações conhecidas

- O limite de uso e os índices de busca ficam na memória do processo: com mais de uma instância do
  app, cada uma teria os seus. Para o MVP, uma instância basta.
- Sem CDN: o tráfego vai direto ao servidor.
