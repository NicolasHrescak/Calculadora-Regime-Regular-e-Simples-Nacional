# Arquitetura do Simulador RTC

## Objetivo

Aplicação web responsiva para donos de pequenas e médias empresas, gestores financeiros e contadores.
O usuário informa uma operação (venda de produto ou prestação de serviço) e vê, em linguagem simples,
quanto de CBS, IBS e Imposto Seletivo ela gera em cada cenário:

| Cenário | Motor usado | Papel no resultado |
|---|---|---|
| A. Simples, IBS/CBS dentro do DAS | API Simples Nacional | Decisão (A × B) |
| B. Simples, IBS/CBS por fora (regime regular desses tributos) | API Regime Regular | Decisão (A × B) |
| C. Regime Regular (Lucro Presumido / Real) | API Regime Regular | Referência |

A comparação **A × B** é completa: a empresa continua no Simples, e os demais tributos do DAS não
mudam entre as duas opções. A comparação com **C** é só referência, porque IRPJ, CSLL e INSS ficam de
fora. A interface nunca diz "regime mais vantajoso" e mantém esse aviso sempre visível.

## Visão geral

```
 Navegador (celular/PC)
        │ HTTPS
        ▼
┌──────────────────────────────┐
│  Web + BFF (Next.js)         │  único serviço exposto: formulário, dashboard,
│                              │  chamadas aos motores, tradução dos JSONs, cache, limites
└──────┬───────────────┬───────┘
       │ rede interna do Docker (motores sem portas publicadas)
       ▼               ▼
┌─────────────┐  ┌─────────────┐
│ API Regime  │  │ API Simples │   motores oficiais, sem alteração, em commit fixo
│ Regular     │  │ Nacional    │
│ :8080 /api  │  │ :8082 /api  │
└──────┬──────┘  └──────┬──────┘
       └── volume banco-rtc (SQLite, somente leitura) ──┘
                     ▲
              db-init (gera com Flyway no build, copia na subida)
```

### Por que um BFF

- **Segurança:** as APIs oficiais não têm autenticação e não podem ficar abertas na internet.
- **Orquestração:** o BFF chama os motores e junta os resultados num modelo único de comparação.
  Se um motor falhar, mostra o resultado parcial.
- **Tradução:** o front nunca recebe o JSON bruto da Receita; mudanças de contrato ficam numa camada só.
- **Cache:** UFs, municípios, NCM, NBS e atividades mudam pouco.
- **SaaS:** limites de uso, e na fase 2 login, histórico e planos.

## Decisões (2026-12-16)

| # | Decisão |
|---|---|
| 1 | Front e BFF juntos em **Next.js (TypeScript)**; Tailwind + shadcn/ui, React Hook Form + Zod, Recharts. |
| 2 | Motores oficiais **sem alteração**, em **commit fixo**, atualizados de propósito e testados com o smoke test. |
| 3 | Banco SQLite gerado uma vez e compartilhado **somente leitura** pelos dois motores. |
| 4 | Comparar **3 cenários** (A, B, C acima). |
| 5 | **MVP só com tributos sobre consumo.** IRPJ, CSLL e INSS ficam fora. |
| 6 | **Fase 2:** estimativa completa do **Lucro Presumido**. O Lucro Real fica fora (depende da contabilidade). |
| 7 | **Alíquota efetiva do Simples nos dois modos:** o sistema calcula a partir do faturamento dos últimos 12 meses (RBT12) e da atividade (padrão), ou o contador digita a alíquota do PGDAS-D (modo avançado). |
| 8 | **MVP sem login**, com limite de uso por IP. Login, histórico, planos e PDF na fase 2. |
| 9 | Hospedagem **ainda não definida**: o Compose é genérico e roda em qualquer máquina com Docker. |

## Descobertas sobre as APIs oficiais (verificadas no código e com as APIs rodando)

Versões: Regime Regular 1.7.3 (commit `0d4b073`), Simples Nacional 1.0.2 (commit `a926d5a`), banco V0074.

1. **A API do Simples não calcula o cenário B.** Com `tpRegimeIBSCBS = 1` (optante pelo regime regular
   do IBS/CBS), o item volta `NAO_CALCULADO`, motivo `REGIME_SOMENTE_RECEITA`: "o item leva ao Simples
   apenas a receita bruta". O cenário B é calculado no motor do Regime Regular, que não recebe o regime
   do emitente.
2. **A API do Simples não calcula a alíquota efetiva.** Ela recebe `pCBSSN`/`pIBSSN` prontos (hoje do
   PGDAS-D; a integração oficial está só no ROADMAP da Receita). Por isso a decisão 7: o cálculo a partir
   do RBT12 é nosso (etapa 3) e precisa ser validado contra exemplos do PGDAS-D.
3. **O Regime Regular só tem alíquotas de referência cadastradas para 2026.** A partir de 2027, a operação
   precisa trazer as alíquotas em `aliquotasNominais` (`cbs`, `ibsEstadual`, `ibsMunicipal`). O exemplo
   oficial usa 8,8 / 0,05 / 0,05 para 2027. O simulador vai manter uma tabela de alíquotas por ano, com a
   fonte de cada valor e aviso de estimativa (etapa 3).
4. **Campos obrigatórios além do que o usuário vê:** `cClassTrib` (classificação tributária, 6 dígitos)
   e `cst`. Padrão: `000001` / `000` (tributação integral), consultáveis nos dados abertos para o modo
   avançado. No Simples também: `tpDoc` (55 NF-e, 65 NFC-e; serviços pela NFS-e no endpoint
   `/nao-assistido`), `CRT` e `cAtivSN` (atividade).
5. **O Imposto Seletivo chega pronto no Simples** (`valorImpostoSeletivo`). Quando o NCM tem IS, o BFF
   calcula primeiro no Regime Regular e repassa o valor. Sem IS, as chamadas podem ser paralelas.
6. **Endpoint do Simples:** `POST /api/calculadora/observabilidade/simples-nacional/nao-assistido`
   (aceita todos os documentos, inclusive NFS-e). O endpoint "clássico" sem `/nao-assistido` só aceita
   NF-e/NFC-e e alíquotas por item.
7. **Consultas úteis ao formulário** (Regime Regular, base `/api/calculadora/dados-abertos`): `/ufs`,
   `/ufs/municipios?siglaUf=SP`, `/ncm?ncm=...&data=...`, `/nbs`, classificações tributárias.
   No Simples: `/api/calculadora/simples-nacional/atividades?data=...` (com anexo, fator R e documentos
   admitidos).
8. **Os motores calculam o débito da operação.** O custo real do cenário B é o débito menos os créditos
   das compras da empresa, que os motores não recebem. Ponto aberto para a etapa 4: mostrar o débito e o
   crédito gerado ao cliente, e talvez pedir uma estimativa opcional de compras com crédito.

9. **O Imposto Seletivo também precisa das alíquotas informadas** em `aliquotasNominais.impostoSeletivo`
   (ad valorem e/ou ad rem), além de `impostoSeletivo.impostoInformado` no exemplo oficial. A tabela de
   alíquotas da etapa 3 precisa cobrir o IS dos produtos sujeitos a ele.
10. **A lista de NCM vigentes só traz o último nível da descrição** (3.054 dos 10.516 códigos são só
    "Outros"). A consulta por código (`/ncm?ncm=`) devolve capítulo, posição, subposição, item e subitem,
    mas não os níveis intermediários de 5 dígitos (ex.: "Refrigeradores do tipo doméstico").

## Decisões da etapa 2 (2026-12-16)

| # | Decisão |
|---|---|
| 10 | Índice de busca de NCM montado pelo BFF na subida: básico na hora (lista de vigentes) e completo em segundo plano (uma consulta por grupo de 7 dígitos, ~8.500 chamadas, ~30 s). |
| 11 | Índices por **mês** de vigência, para não remontar o índice a cada data. A busca só ajuda a achar o código: o cálculo valida o código na data exata. |
| 12 | Marcação de Imposto Seletivo na busca só para o NCM efetivamente consultado; a simulação sempre consulta o NCM escolhido. |
| 13 | Ordenação: termo que abre um nível da descrição (o produto) vale mais que termo dentro dela (peças, acessórios); lista curta de sinônimos populares com prioridade. |
| 14 | Erros da API em formato único, em português: 400 parâmetros, 503 motor fora do ar, 502 contrato quebrado (registrado no log), 500 interno sem detalhes. |
| 15 | Valores decimais dos motores mantidos como texto até o cálculo do simulador (sem perda de precisão). |

11. **A referência da CBS de 2027 é 10,5%** (Resolução do Senado nº 61/2026), cobrada a 10,4% em
    2027-2028. O exemplo oficial da calculadora ainda usa 8,8% e está desatualizado.
12. **O banco oficial não tem a tabela de alíquotas efetivas do Simples** (ela fica no banco
    centralizado da Receita, alimentado pelo PGDAS-D). As tabelas do DAS com CBS e IBS foram
    extraídas do texto da LC 214/2025 (Anexos XVIII a XXII, com a LC 227/2026): ver
    [fontes-legais.md](fontes-legais.md).
13. **De 2029 em diante a CBS fica com todo o antigo PIS + Cofins** (o IBS de 2027-2028, de cerca
    de 0,17 ponto da repartição, volta para a CBS), e o IBS passa a vir de ICMS e ISS. O teto do ISS
    na 5ª faixa dos Anexos III e IV cai de 5% para 3% até 2032, e o excedente vai também para o IBS
    (redação da LC 227/2026).

## Decisões da etapa 3 (2026-12-16)

| # | Decisão |
|---|---|
| 16 | Cálculos tributários com decimal exato (BigInt), arredondamento meio para cima só no fim; alíquotas do Simples com 4 casas, como no teste oficial. |
| 17 | Toda alíquota que não vem dos motores tem situação (oficial, conferida, publicada, estimativa) e fonte, devolvidas pela API para a tela avisar o usuário. |
| 18 | Tabelas do Simples de 2027 em diante geradas do texto oficial da LC 214/2025 por script versionado (`scripts/lei/`), nunca deduzidas por fórmula; texto riscado (revogado) é ignorado. |
| 19 | Imposto Seletivo: sem alíquota em lei; só é calculado se o usuário informar a alíquota. |
| 20 | Alíquota do Simples em dois modos: calculada pela receita de 12 meses (padrão) ou informada pelo contador (linha do PGDAS-D, validada pelo contrato do motor). |

## Decisões da etapa 4 (2026-12-17)

| # | Decisão |
|---|---|
| 21 | Nesta venda, os cenários B (Simples com IBS/CBS por fora) e C (Regime Regular) têm o mesmo CBS/IBS: os dois vêm do motor do Regime Regular. A tela mostra os três, com B marcado como "opção no Simples" e C como "referência", e explica que a diferença entre eles está em IRPJ, CSLL e INSS. |
| 22 | Um único local por operação: o de destino (onde o IBS é devido), que é o que o motor do Regime Regular recebe. A origem não é pedida. |
| 23 | Crédito para o cliente = CBS + IBS do cenário (o Imposto Seletivo não gera crédito). Os créditos das compras da própria empresa ficam fora da simulação, com aviso; incluí-los depende de decisão do dono. |
| 24 | Produto sujeito ao IS sem alíquota informada: vai ao motor com alíquota zero (o motor exige os dados do IS) e a tela avisa. Com alíquota informada, o IS calculado no Regime Regular é repassado ao Simples. |
| 25 | Acima do sublimite, o IBS do cenário A (fora do DAS) é o calculado pelo motor do Regime Regular. |
| 26 | Datas de 2027 (CBS e IBS no Simples) a 2033 (fim da transição). |
| 27 | A busca de produtos e serviços usa o índice do mês atual (pronto na subida do servidor); o cálculo confere o código na data exata. Com o índice ainda incompleto, a busca se refaz sozinha. |
| 28 | Visualização: cartões com o total de cada cenário e barras em % da venda numa só cor (azul validado contra o fundo), com detalhe no foco/hover e tabela nos detalhes técnicos. |

### Exemplo verificado (venda de R$ 1.000 em camisetas, NCM 6109.10.00, São Paulo, 15/03/2027)

| Cenário | Tributos sobre a operação | Observação |
|---|---|---|
| A. Simples dentro do DAS (Anexo I, alíquotas de teste oficiais) | R$ 11,74 | CBS R$ 11,61 + IBS R$ 0,13 |
| B / C. Regime Regular (alíquotas 2027 do exemplo oficial) | R$ 89,00 | CBS R$ 88,00 + IBS R$ 1,00 |

As alíquotas do Simples usadas aqui são as do teste oficial, não de uma empresa real. Os arquivos estão em
`scripts/exemplos/`.

## Etapas

1. **Fundação (concluída):** motores em Docker, banco compartilhado, smoke test.
2. **Web + BFF (concluída):** app Next.js no Compose; cliente tipado dos dois motores (Zod); rotas de
   consulta com cache; busca de NCM/NBS por descrição; página de status.
3. **Regras próprias (concluída):** alíquota efetiva do Simples pelas tabelas da lei (RBT12, anexo,
   Fator R, sublimite, teto do ISS, transição até 2033) e alíquotas de referência por ano, com fontes.
4. **Telas (concluída):** formulário em 3 passos (empresa → venda → local e data) e resultado comparativo.
5. **Produção:** limite por IP, avisos legais, Compose de produção com HTTPS, deploy.

Fase 2: login, histórico, PDF, estimativa do Lucro Presumido.
