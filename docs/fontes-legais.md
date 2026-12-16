# Fontes legais e situação de cada valor

Todo número que o simulador usa e não vem dos motores oficiais está aqui: de onde veio, como foi
conferido e o que ainda falta. Situação: **oficial** (banco da calculadora da Receita), **conferido**
(reproduz dados oficiais), **publicado** (norma publicada, confirmada em várias fontes, falta ler o
texto oficial) ou **estimativa** (hipótese do simulador, que o usuário pode trocar).

> O texto oficial das leis (planalto.gov.br) e o Diário Oficial não estavam acessíveis na rede onde
> a etapa 3 foi desenvolvida. Os itens "publicado" e "estimativa" devem ser conferidos com eles
> antes do lançamento (etapa 5).

## Simples Nacional (código: `apps/web/src/server/regras/simples/`)

| Item | Situação | Fonte | Como foi conferido |
|---|---|---|---|
| Anexos I a V: faixas de RBT12, alíquota nominal, parcela a deduzir e repartição dos tributos | Conferido | LC 123/2006, Anexos I a V (redação da LC 155/2016) | Testes: cada faixa soma 100%; a alíquota efetiva é contínua nas fronteiras das faixas 1 a 5 (confere alíquotas e parcelas a deduzir); a parte de PIS + Cofins da 3ª faixa dos Anexos I, II, IV e V bate com o teste oficial da Receita |
| 2027-2028: PIS + Cofins viram CBS + IBS; IBS = 0,1/9,1 dessa parte (2 casas), CBS = o resto | Conferido nas faixas 1 a 5 | LC 214/2025, Anexos XVIII a XXII (tabelas publicadas em fontes secundárias: Anexo I CBS 15,33% + IBS 0,17%; Anexo III 1ª faixa 15,43% + 0,17%) | Reproduz até a 4ª casa as alíquotas do teste oficial da Receita (Anexos I, II e V, RBT12 R$ 720 mil, 03/2027) e as tabelas publicadas. A fração 0,1/9,1 é uma reconstrução que bate com todos os valores conhecidos; conferir todas as faixas no texto oficial |
| 6ª faixa em 2027-2028: alíquota nominal 0,10 ponto menor | Publicado | Fontes secundárias sobre os Anexos XVIII a XXII (ex.: Anexo I, 6ª faixa, 18,90%) | Repartição da 6ª faixa é **estimativa** (uma fonte mostra CBS 34,02% no Anexo I, divergente) |
| 2029-2032: 10%, 20%, 30%, 40% da parte de ICMS e ISS passam ao IBS; teto do ISS cai na mesma proporção (4,5% em 2029...) | Estimativa | Cronograma da transição; mesmos fatores do banco oficial (tabelas TRANSICAO_ALIQUOTA_COMPRA_GOV_SIMPLES_NACIONAL e TRANSFERENCIA_CBS_ENTE_GOV); teto de 4,5% em 2029 citado por calculadora de terceiros | Não conferido com o texto dos Anexos |
| 2033 em diante: ICMS e ISS extintos, parte toda no IBS | Estimativa | EC 132/2023 e LC 214/2025 (cronograma) | Não conferido com o texto dos Anexos |
| Teto do ISS (5%) e redistribuição do excesso aos tributos federais | Conferido | LC 123/2006, notas dos Anexos III e IV | Teste reproduz a regra da 5ª faixa do Anexo III (IRPJ = (efetiva − 5%) × 6,02%, CPP × 65,26%) |
| Sublimite (R$ 3,6 mi): ICMS, ISS e IBS fora do DAS | Conferido | LC 123/2006, arts. 13-A e 19; motor oficial (campo impedimentoSublimite) | — |
| Fator R (folha ÷ RBT12 ≥ 28% → Anexo III) | Conferido | LC 123/2006, art. 18, §§ 5º-J e 5º-M | — |
| Alíquota efetiva = (RBT12 × nominal − parcela a deduzir) ÷ RBT12 | Conferido | LC 123/2006, art. 18, § 1º-A | Reproduz o teste oficial da Receita |
| RBT12 proporcional de empresa com menos de 12 meses | Conferido | LC 123/2006, art. 18, § 2º | — |
| Ajustes da LC 227/2026 na LC 214/2025 | **Não verificado** | — | Conferir se mudaram as tabelas do Simples |

## Regime Regular (código: `apps/web/src/server/regras/aliquotas-referencia.ts`)

| Ano | CBS | IBS estadual | IBS municipal | Situação | Fonte |
|---|---|---|---|---|---|
| 2026 | 0,90% | 0,10% | 0,00% | Oficial | Banco oficial da calculadora (ALIQUOTA_REFERENCIA, V0074) |
| 2027 | 10,40% | 0,05% | 0,05% | Publicado | Resolução do Senado nº 61/2026 (DOU 11/12/2026): referência da CBS 10,5%, cobrada a 10,4% em 2027-2028 por causa do IBS de 0,1% |
| 2028 | 10,40% | 0,05% | 0,05% | Estimativa | Repete 2027 até a fixação da referência de 2028 |
| 2029-2032 | 10,50% | 85% de (17,7% × 10%...40%) | 15% de (17,7% × 10%...40%) | Estimativa | IBS cheio de 17,7% (estimativa do Ministério da Fazenda para a referência total de 26,5%); divisão estadual × municipal próxima da arrecadação de ICMS × ISS |
| 2033 | 10,50% | 15,05% | 2,65% | Estimativa | Idem |

O TCU havia calculado 11,3% para a CBS de 2027 (outubro de 2026); o Senado fixou 10,5%.

## Imposto Seletivo

As alíquotas **não estão definidas em lei**. O banco oficial (V0074) lista os 331 NCMs sujeitos ao
imposto de 2027 a 2033, mas com todas as alíquotas vazias; a migração V0056 registra "alíquotas não
definidas em lei". O simulador só calcula o IS se o usuário informar a alíquota.

## Fontes secundárias consultadas (16/12/2026)

- [Senado aprova alíquota de 10,5% para a CBS — Fenacon](https://fenacon.org.br/noticias/senado-aprova-aliquota-de-105-da-cbs-para-2027/)
- [Senado aprova alíquota de 10,5% para a CBS — CRC-MA](https://crcma.org.br/noticias/senado-aprova-aliquota-de-105-para-a-cbs)
- [TCU calcula alíquota da CBS em 11,3% para 2027 — Senado Notícias](https://www12.senado.leg.br/noticias/materias/2026/10/28/reforma-tributaria-tcu-calcula-aliquota-da-cbs-em-11-3-para-2027)
- [LC 214 e Simples Nacional — e-Auditoria](https://www.e-auditoria.com.br/blog/lc-214-simples-nacional-como-orientar-seus-clientes/)
- [Tabela do Simples Nacional 2027 — Conexes Contabilidade](https://conexescontabilidade.com.br/br/seo/tabela-simples-nacional-2027-anexos-e-a-cbs-no-das/) (diverge na 6ª faixa)
- [Reforma Tributária no Simples Nacional: o que muda em 2027 — Valor Final](https://valorfinal.com.br/guia/reforma-tributaria-simples-nacional)

## Dados oficiais usados como referência de teste

- Teste oficial da Receita, `SimplesNacionalNaoAssistidoControllerTest` (calculadora-rtc-simples-nacional,
  commit a926d5a): linha de alíquotas de um contribuinte de teste em 03/2027 — Anexo I 1,1612/0,0129;
  II 1,1184/0,0121; IV 2,0119/0,022; V 3,2534/0,0363. Os Anexos III e IV desse teste parecem ter valores
  ajustados à mão (os pares com e sem redistribuição do ISS diferem onde a regra diz que coincidem).

## Como ajudar a conferir

1. **Extratos reais do PGDAS-D** (a partir de 2027, ou simulações oficiais): com a receita dos
   12 meses e as alíquotas de CBS/IBS do extrato, um teste automático confere o cálculo.
2. **Acesso ao texto oficial** (planalto.gov.br) para ler os Anexos XVIII a XXII da LC 214/2025 e a
   LC 227/2026 e trocar as estimativas pelos valores da lei.
