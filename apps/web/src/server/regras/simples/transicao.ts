import { dec, type Decimal } from "../decimal";
import type { Faixa, Reparticao, Tributo } from "./anexos";

/**
 * Como a repartição do DAS muda com a Reforma Tributária (LC 214/2025, Anexos XVIII a XXII).
 *
 * - Até 2026: tabelas da LC 123 sem CBS/IBS (no Simples, CBS e IBS começam em 2027).
 * - 2027 e 2028: a parte de PIS + Cofins de cada faixa vira CBS + IBS. O IBS fica com a fração
 *   0,1 / 9,1 dessa parte (arredondada em 2 casas) e a CBS com o resto. Faixas 1 a 5 CONFERIDAS:
 *   reproduzem as alíquotas do teste oficial da Receita (Anexos I, II e V, até a 4ª casa) e as
 *   tabelas publicadas (Anexo I: CBS 15,33% + IBS 0,17%; Anexo III, 1ª faixa: 15,43% + 0,17%).
 *   A 6ª faixa tem a alíquota nominal reduzida em 0,10 ponto.
 * - 2029 a 2032: 10%, 20%, 30% e 40% da parte de ICMS e ISS passam para o IBS, e o teto do ISS
 *   cai na mesma proporção (5% × 0,9 = 4,5% em 2029...). ESTIMATIVA: segue o cronograma da
 *   transição (os mesmos fatores do banco oficial da calculadora), ainda não conferida com o texto
 *   dos Anexos XVIII a XXII.
 * - 2033 em diante: ICMS e ISS extintos; toda a sua parte vai para o IBS. ESTIMATIVA.
 *
 * O texto oficial da LC 214/2025 e os ajustes da LC 227/2026 precisam ser conferidos para
 * transformar as estimativas em valores conferidos (docs/fontes-legais.md).
 */

export type Situacao = "conferida" | "estimativa";

export interface ParametrosAno {
  ano: number;
  /** CBS e IBS fazem parte do DAS neste ano? */
  cbsIbsNoDas: boolean;
  /** Parte de ICMS e ISS convertida em IBS (0 a 1). */
  fatorIcmsIssParaIbs: Decimal;
  /** Redução da alíquota nominal da 6ª faixa, em pontos percentuais. */
  reducaoNominalFaixa6: Decimal;
  /** Alíquota efetiva máxima do ISS dentro do DAS, em %. */
  tetoIss: Decimal;
  /** Situação das faixas 1 a 5 (a 6ª é sempre estimativa a partir de 2027). */
  situacao: Situacao;
}

/** Fração da parte de PIS + Cofins que vira IBS em 2027 e 2028 (ver comentário do módulo). */
export const FRACAO_IBS_2027 = dec("0.1").dividido("9.1");

const FATORES: Record<number, string> = { 2029: "0.1", 2030: "0.2", 2031: "0.3", 2032: "0.4" };

export function parametrosDoAno(ano: number): ParametrosAno {
  if (!Number.isInteger(ano) || ano < 2018 || ano > 2100) throw new RangeError(`Ano fora do intervalo: ${ano}`);
  const fator = ano < 2029 ? dec(0n) : ano >= 2033 ? dec(1n) : dec(FATORES[ano]);
  return {
    ano,
    cbsIbsNoDas: ano >= 2027,
    fatorIcmsIssParaIbs: fator,
    reducaoNominalFaixa6: ano === 2027 || ano === 2028 ? dec("0.10") : dec(0n),
    tetoIss: dec("5").vezes(dec(1n).menos(fator)),
    situacao: ano <= 2028 ? "conferida" : "estimativa",
  };
}

/** Repartição da faixa no ano, em % do DAS (2 casas). Soma sempre 100. */
export function reparticaoNoAno(faixa: Faixa, ano: number): Partial<Record<Tributo, Decimal>> {
  const p = parametrosDoAno(ano);
  const base = paraDecimal(faixa.reparticao);
  if (!p.cbsIbsNoDas) return base;

  const { pis, cofins, icms, iss, ...resto } = base;
  const pisCofins = (pis ?? dec(0n)).mais(cofins ?? dec(0n));
  let ibs = pisCofins.vezes(FRACAO_IBS_2027).arredondado(2);
  const cbs = pisCofins.menos(ibs);

  const resultado: Partial<Record<Tributo, Decimal>> = { ...resto, cbs };
  for (const [tributo, valor] of [["icms", icms], ["iss", iss]] as const) {
    if (!valor) continue;
    const convertido = valor.vezes(p.fatorIcmsIssParaIbs).arredondado(2);
    ibs = ibs.mais(convertido);
    const restante = valor.menos(convertido);
    if (!restante.ehZero()) resultado[tributo] = restante;
  }
  resultado.ibs = ibs;
  return resultado;
}

function paraDecimal(reparticao: Reparticao): Partial<Record<Tributo, Decimal>> {
  return Object.fromEntries(Object.entries(reparticao).map(([t, v]) => [t, dec(v)])) as Partial<
    Record<Tributo, Decimal>
  >;
}
