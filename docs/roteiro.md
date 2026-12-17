# Roteiro do projeto

Etapas até o MVP estar no ar, e o que vem depois. Para cada etapa: o que será feito, quando ela está
pronta e o que depende do dono do projeto. Decisões e descobertas técnicas: [arquitetura.md](arquitetura.md).

| Etapa | Tamanho | Depende do dono do projeto? | Situação |
|---|---|---|---|
| 1. Fundação | Médio | Não | **Concluída** |
| 2. App web + BFF | Médio | Não | **Concluída** |
| 3. Regras próprias | **Grande** | Extratos do PGDAS-D (ajuda muito) | **Concluída** |
| 4. Telas do MVP | Grande | Decisão sobre compras; revisão dos textos | **Concluída** |
| 5. Produção | Médio | Hospedagem, domínio, nome | Em andamento |
| Fase 2 | Grande | Prioridades | Depois do MVP |

## Etapa 1: Fundação (concluída)

- Motores oficiais da Receita (Regime Regular e Simples Nacional) compilados de commits fixos, em Docker.
- Banco SQLite oficial gerado com Flyway e compartilhado somente leitura.
- `scripts/smoke-test.sh` com consultas e cálculos reais.

## Etapa 2: App web + BFF (concluída)

- App Next.js (TypeScript, Tailwind) em `apps/web`, no Docker Compose, único serviço exposto.
- Cliente dos dois motores com validação Zod da entrada e da saída: se a Receita mudar o contrato, o erro
  aparece na hora, em vez de um valor errado.
- Rotas de consulta no BFF, com cache: UFs, municípios, NCM, NBS, atividades do Simples.
- Busca de NCM/NBS **por descrição** (a API oficial só consulta pelo código).
- Página técnica de status: motores no ar e versões.
- Testes automáticos dessa camada.

**Pronta quando:** o site abre, mostra o status dos motores e encontra um NCM pela descrição.

Entregue: rotas `/api/status`, `/api/ufs`, `/api/ufs/{uf}/municipios`, `/api/atividades`, `/api/ncm`,
`/api/nbs`; página `/status`; índice de NCM com hierarquia completa (~30 s na subida); sinônimos
populares (geladeira, notebook, carro...); 55 testes automáticos; smoke test cobrindo o app web.

## Etapa 3: Regras próprias (concluída)

O que os motores oficiais não calculam:

- **Alíquota efetiva do Simples (modo automático):** tabelas dos Anexos I a V (faixas de RBT12, alíquota
  nominal, parcela a deduzir); fórmula `(RBT12 × alíquota − parcela a deduzir) ÷ RBT12`; parcela da CBS e
  do IBS dentro do DAS em cada ano da transição; Fator R (Anexo III × V); sublimite de R$ 3,6 mi e teto de
  R$ 4,8 mi; empresa com menos de 12 meses.
- **Modo avançado:** o contador digita a alíquota do PGDAS-D.
- **Tabela de alíquotas de referência por ano (2027–2033):** CBS, IBS estadual e municipal, com fonte e
  marcação de estimativa, num arquivo fácil de atualizar.
- Testes extensos, inclusive contra o exemplo oficial da Receita.

**Pronta quando:** o cálculo bate com extratos reais do PGDAS-D.

Entregue: alíquota efetiva do Simples (`/api/simples/aliquotas`) com as tabelas da LC 214/2025
(Anexos XVIII a XXII, com a LC 227/2026) extraídas do texto oficial, e alíquotas de referência por ano
(`/api/aliquotas-referencia`), com situação e fonte de cada valor ([fontes-legais.md](fontes-legais.md)).
Reproduz o teste oficial da Receita (2027, Anexos I, II e V, até a 4ª casa). **Pendente:** conferir com
extratos reais do PGDAS-D; trocar as alíquotas estimadas do Regime Regular de 2028 em diante pelas
oficiais quando forem fixadas.

## Etapa 4: Telas do MVP (concluída)

1. Início: o que a reforma muda, em linguagem simples, e "Simular".
2. Passo 1, empresa: atividade, faturamento 12 meses, folha (se houver Fator R) ou alíquota do PGDAS-D.
3. Passo 2, operação: produto/serviço com busca por descrição, valor; avançado: classificação tributária.
4. Passo 3, local e data.
5. Cálculo no BFF: Imposto Seletivo primeiro (se houver), depois os motores em paralelo.
6. Resultado: 3 cards (Simples dentro do DAS, Simples por fora, Regime Regular), gráfico, crédito gerado
   ao cliente, aviso fixo sobre IRPJ/CSLL/INSS e "ver detalhes técnicos" com a memória de cálculo oficial.
7. Celular, acessibilidade, glossário e testes de ponta a ponta (Playwright).
8. Busca de NCM: ampliar a lista de sinônimos com as buscas reais sem bom resultado (o app pode
   registrar, sem dados pessoais, as buscas que não encontraram nada).

**Depende do dono:** decidir se pedimos uma estimativa opcional de compras com crédito; revisão dos textos
por um contador.

Entregue: página inicial; `/simular` com os 3 passos e o resultado (destaque, cartões, barras, avisos,
detalhes técnicos com a memória de cálculo oficial, glossário); `POST /api/simular`; teste de ponta a
ponta no navegador (`scripts/e2e/simulacao.cjs`, computador e celular). **Pendente:** créditos das
compras da empresa (decisão do dono; hoje há um aviso no resultado), revisão dos textos por um contador,
ampliar os sinônimos da busca com buscas reais.

## Etapa 5: Produção (em andamento)

- Limite de uso por IP; termos de uso, aviso legal e LGPD.
- CI no GitHub Actions: build, smoke test e testes a cada envio.
- Compose de produção com HTTPS (Caddy), limites de memória e reinício automático.
- Conferir no texto oficial todos os itens marcados como "publicado" ou "estimativa" em
  [fontes-legais.md](fontes-legais.md).
- Hospedagem (sugestão: servidor virtual com Docker e ~4 GB de RAM), domínio.
- Rotina de atualização dos motores oficiais.
- Beta com usuários reais e ajustes.

**Pronta quando:** o site está no ar com domínio e HTTPS.

Feito: limite de uso por IP; termos de uso e política de privacidade; cabeçalhos de segurança e CSP;
`docker-compose.prod.yml` com Caddy (HTTPS automático), limites de memória e rotação de registros,
testado localmente (HTTPS, limite à prova de IP falso, fluxo completo, sem estouro de memória); guia
[producao.md](producao.md); CI no GitHub Actions. **Falta (depende do dono):** hospedagem, domínio,
nome do produto, responsável e contato, revisões (advogado e contador) e o beta.
**Depende do dono:** hospedagem, domínio, nome do produto, testadores do beta.

## Fase 2

- Login (Auth.js) e PostgreSQL; histórico e comparação de simulações salvas; PDF.
- Estimativa completa do Lucro Presumido (IRPJ, CSLL, contribuição sobre a folha).
- Simulação com várias operações ou do mês inteiro.
- Planos e pagamento, se o SaaS for cobrado.
- Alíquotas oficiais do PGDAS-D quando a Receita liberar a integração.
