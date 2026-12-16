# Fontes legais e situação de cada valor

Todo número que o simulador usa e não vem dos motores oficiais está aqui: de onde veio, como foi
conferido e o que ainda falta. Situação: **oficial** (texto da lei ou banco da calculadora da
Receita), **conferido** (reproduz dados oficiais), **publicado** (norma publicada confirmada em
várias fontes, mas sem leitura direta do Diário Oficial) ou **estimativa** (hipótese do simulador,
que o usuário pode trocar).

Texto legal usado: LC 214/2025 compilada no Planalto, com as alterações da LC 227/2026
(https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm), baixada em 16/12/2026. O Diário
Oficial (in.gov.br → www.gov.br) não estava acessível na rede de desenvolvimento.

## Simples Nacional (código: `apps/web/src/server/regras/simples/`)

| Item | Situação | Fonte | Como foi conferido |
|---|---|---|---|
| Até 2026: Anexos I a V (faixas, alíquota nominal, parcela a deduzir, repartição) | Oficial | LC 123/2006, Anexos I a V (redação da LC 155/2016) — `anexos.ts` | Cada faixa soma 100%; alíquota efetiva contínua da 1ª à 5ª faixa; batem com as tabelas de 2027 e 2029 da LC 214 (que mantêm alíquotas e parcelas e só trocam PIS/Cofins por CBS/IBS e parte do ICMS/ISS por IBS) em todos os anexos e faixas |
| 2027 em diante: faixas, repartição com CBS e IBS e teto do ISS, ano a ano (2027-2028, 2029, 2030, 2031, 2032, 2033+) | Oficial | LC 214/2025, Anexos XVIII a XXII, com a LC 227/2026 — `tabelas-lc214.ts`, **gerado do texto do Planalto** por `scripts/lei/` | Extração automática ignora o texto riscado (revogado); cada faixa soma 100%; reproduz o teste oficial da Receita (2027, Anexos I, II e V, até a 4ª casa) |
| Teto do ISS na 5ª faixa (Anexos III e IV): 5% até 2028, 4,5% / 4% / 3,5% / 3% de 2029 a 2032; acima dele, cada tributo = (efetiva − teto) × multiplicador da lei | Oficial | Notas dos Anexos III e IV (LC 123 até 2026; LC 214 com redação da LC 227 a partir de 2027) | Testes reproduzem as fórmulas da lei (ex.: 2029, IBS = (efetiva − 4,5%) × 4,8%) |
| Alíquota efetiva = (RBT12 × nominal − parcela a deduzir) ÷ RBT12 | Oficial | LC 123/2006, art. 18, § 1º-A | Reproduz o teste oficial da Receita |
| Sublimite (R$ 3,6 mi): ICMS, ISS e IBS fora do DAS | Oficial | LC 123/2006, arts. 13-A e 19; motor oficial (campo impedimentoSublimite) | — |
| Fator R (folha ÷ RBT12 ≥ 28% → Anexo III) | Oficial | LC 123/2006, art. 18, §§ 5º-J e 5º-M | — |
| RBT12 proporcional de empresa com menos de 12 meses | Oficial | LC 123/2006, art. 18, § 2º | — |

Observação: o teste oficial da Receita traz, no Anexo IV, CBS de 2,0119%; pela tabela da lei, com a
mesma receita, dá 2,0120%. Os Anexos III e IV desse teste parecem ter valores ajustados à mão (os
pares com e sem redistribuição do ISS diferem onde a lei diz que coincidem).

## Regime Regular (código: `apps/web/src/server/regras/aliquotas-referencia.ts`)

| Ano | CBS | IBS estadual | IBS municipal | Situação | Fonte |
|---|---|---|---|---|---|
| 2026 | 0,90% | 0,10% | 0,00% | Oficial | LC 214/2025, arts. 343 e 346 (ano de teste); iguais ao banco oficial da calculadora |
| 2027 | 10,40% | 0,05% | 0,05% | Publicado | CBS: referência de 10,5% (Resolução do Senado nº 61/2026, DOU 11/12/2026, confirmada em várias fontes) menos 0,1 ponto (LC 214, art. 347). IBS: LC 214, art. 344 (oficial) |
| 2028 | 10,40% | 0,05% | 0,05% | Estimativa | Repete 2027 até a fixação da referência de 2028 |
| 2029-2032 | 10,50% | 85% de (17,7% × 10%...40%) | 15% de (17,7% × 10%...40%) | Estimativa | As referências oficiais serão calculadas pela arrecadação (LC 214, arts. 353 a 365). IBS cheio de 17,7% = estimativa do Ministério da Fazenda (referência total de 26,5%); divisão estadual × municipal próxima da arrecadação de ICMS × ISS |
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

## O que ainda falta conferir

1. **Extratos reais do PGDAS-D** (a partir de 2027, ou simulações oficiais): com a receita dos
   12 meses e as alíquotas de CBS/IBS do extrato, um teste automático confere o cálculo de ponta a
   ponta, inclusive o arredondamento.
2. **Diário Oficial:** ler a Resolução do Senado nº 61/2026 (CBS de 2027).
3. **Alíquotas de 2028 em diante:** trocar as estimativas pelos valores oficiais quando forem
   fixados (Senado / Comitê Gestor do IBS).
4. **Atualizações da lei:** quando a LC 214 mudar, rodar `scripts/lei/` e os testes.
