/**
 * Tabelas dos Anexos I a V da Lei Complementar 123/2006, na redação da LC 155/2016 (em vigor
 * desde 2018): faixas de receita bruta em 12 meses (RBT12), alíquota nominal, parcela a deduzir
 * e percentual de repartição dos tributos em cada faixa.
 *
 * Conferência: cada faixa soma 100% (teste automático), e a parte de PIS + Cofins das faixas 3
 * dos Anexos I, II, IV e V reproduz as alíquotas do teste oficial da Receita Federal
 * (calculadora-rtc-simples-nacional, contribuinte de teste em 03/2027, RBT12 = R$ 720.000).
 *
 * A partir de 2027 a LC 214/2025 (Anexos XVIII a XXII) troca PIS e Cofins por CBS e IBS no DAS e,
 * de 2029 a 2033, ICMS e ISS por IBS. Essas conversões ficam em transicao.ts; aqui está só a base.
 *
 * Valores como texto, para uso com Decimal (sem perda de precisão).
 */

export type NumeroAnexo = "I" | "II" | "III" | "IV" | "V";

/** Tributos da repartição do DAS. CBS e IBS só existem a partir de 2027 (ver transicao.ts). */
export type Tributo = "irpj" | "csll" | "cofins" | "pis" | "cpp" | "ipi" | "icms" | "iss" | "cbs" | "ibs";

export type Reparticao = Partial<Record<Tributo, string>>;

export interface Faixa {
  /** 1 a 6. */
  numero: number;
  /** Limite superior da RBT12 da faixa, em reais (inclusive). */
  ate: string;
  /** Alíquota nominal, em %. */
  aliquota: string;
  /** Parcela a deduzir, em reais. */
  deduzir: string;
  /** Percentual de repartição de cada tributo, em % do valor do DAS. Soma 100. */
  reparticao: Reparticao;
}

export interface Anexo {
  numero: NumeroAnexo;
  descricao: string;
  faixas: Faixa[];
  /**
   * Anexos III e IV: na 5ª faixa, quando a alíquota efetiva passa do limite indicado, o ISS fica
   * em 5% e a diferença vai, proporcionalmente, para os tributos federais da faixa.
   */
  tetoIss?: boolean;
}

/** Limite do Simples Nacional (RBT12) e sublimite para ICMS/ISS (e IBS) dentro do DAS. */
export const LIMITE_SIMPLES = "4800000.00";
export const SUBLIMITE = "3600000.00";

const LIMITES = ["180000.00", "360000.00", "720000.00", "1800000.00", "3600000.00", "4800000.00"];

function faixas(
  aliquotas: string[],
  deduzir: string[],
  colunas: Tributo[],
  linhas: string[][],
): Faixa[] {
  return LIMITES.map((ate, i) => ({
    numero: i + 1,
    ate,
    aliquota: aliquotas[i],
    deduzir: deduzir[i],
    reparticao: Object.fromEntries(
      colunas.map((tributo, j) => [tributo, linhas[i][j]]).filter(([, valor]) => valor !== "-"),
    ) as Reparticao,
  }));
}

export const ANEXOS: Record<NumeroAnexo, Anexo> = {
  I: {
    numero: "I",
    descricao: "Comércio",
    faixas: faixas(
      ["4.00", "7.30", "9.50", "10.70", "14.30", "19.00"],
      ["0", "5940.00", "13860.00", "22500.00", "87300.00", "378000.00"],
      ["irpj", "csll", "cofins", "pis", "cpp", "icms"],
      [
        ["5.50", "3.50", "12.74", "2.76", "41.50", "34.00"],
        ["5.50", "3.50", "12.74", "2.76", "41.50", "34.00"],
        ["5.50", "3.50", "12.74", "2.76", "42.00", "33.50"],
        ["5.50", "3.50", "12.74", "2.76", "42.00", "33.50"],
        ["5.50", "3.50", "12.74", "2.76", "42.00", "33.50"],
        ["13.50", "10.00", "28.27", "6.13", "42.10", "-"],
      ],
    ),
  },
  II: {
    numero: "II",
    descricao: "Indústria",
    faixas: faixas(
      ["4.50", "7.80", "10.00", "11.20", "14.70", "30.00"],
      ["0", "5940.00", "13860.00", "22500.00", "85500.00", "720000.00"],
      ["irpj", "csll", "cofins", "pis", "cpp", "ipi", "icms"],
      [
        ["5.50", "3.50", "11.51", "2.49", "37.50", "7.50", "32.00"],
        ["5.50", "3.50", "11.51", "2.49", "37.50", "7.50", "32.00"],
        ["5.50", "3.50", "11.51", "2.49", "37.50", "7.50", "32.00"],
        ["5.50", "3.50", "11.51", "2.49", "37.50", "7.50", "32.00"],
        ["5.50", "3.50", "11.51", "2.49", "37.50", "7.50", "32.00"],
        ["8.50", "7.50", "20.96", "4.54", "23.50", "35.00", "-"],
      ],
    ),
  },
  III: {
    numero: "III",
    descricao: "Serviços (inclusive os sujeitos ao Fator R com folha ≥ 28%)",
    tetoIss: true,
    faixas: faixas(
      ["6.00", "11.20", "13.50", "16.00", "21.00", "33.00"],
      ["0", "9360.00", "17640.00", "35640.00", "125640.00", "648000.00"],
      ["irpj", "csll", "cofins", "pis", "cpp", "iss"],
      [
        ["4.00", "3.50", "12.82", "2.78", "43.40", "33.50"],
        ["4.00", "3.50", "14.05", "3.05", "43.40", "32.00"],
        ["4.00", "3.50", "13.64", "2.96", "43.40", "32.50"],
        ["4.00", "3.50", "13.64", "2.96", "43.40", "32.50"],
        ["4.00", "3.50", "12.82", "2.78", "43.40", "33.50"],
        ["35.00", "15.00", "16.03", "3.47", "30.50", "-"],
      ],
    ),
  },
  IV: {
    numero: "IV",
    descricao: "Serviços (CPP fora do DAS: construção, vigilância, limpeza, advocacia...)",
    tetoIss: true,
    faixas: faixas(
      ["4.50", "9.00", "10.20", "14.00", "22.00", "33.00"],
      ["0", "8100.00", "12420.00", "39780.00", "183780.00", "828000.00"],
      ["irpj", "csll", "cofins", "pis", "iss"],
      [
        ["18.80", "15.20", "17.67", "3.83", "44.50"],
        ["19.80", "15.20", "20.55", "4.45", "40.00"],
        ["20.80", "15.20", "19.73", "4.27", "40.00"],
        ["17.80", "19.20", "18.90", "4.10", "40.00"],
        ["18.80", "19.20", "18.08", "3.92", "40.00"],
        ["53.50", "21.50", "20.55", "4.45", "-"],
      ],
    ),
  },
  V: {
    numero: "V",
    descricao: "Serviços sujeitos ao Fator R com folha < 28%",
    faixas: faixas(
      ["15.50", "18.00", "19.50", "20.50", "23.00", "30.50"],
      ["0", "4500.00", "9900.00", "17100.00", "62100.00", "540000.00"],
      ["irpj", "csll", "cofins", "pis", "cpp", "iss"],
      [
        ["25.00", "15.00", "14.10", "3.05", "28.85", "14.00"],
        ["23.00", "15.00", "14.10", "3.05", "27.85", "17.00"],
        ["24.00", "15.00", "14.92", "3.23", "23.85", "19.00"],
        ["21.00", "15.00", "15.74", "3.41", "23.85", "21.00"],
        ["23.00", "12.50", "14.10", "3.05", "23.85", "23.50"],
        ["35.00", "15.50", "16.44", "3.56", "29.50", "-"],
      ],
    ),
  },
};

export const NUMEROS_ANEXO: NumeroAnexo[] = ["I", "II", "III", "IV", "V"];

/** Tributos federais (para onde vai o excesso de ISS acima do teto, conforme a LC 123). */
export const FEDERAIS: Tributo[] = ["irpj", "csll", "cofins", "pis", "cpp", "ipi", "cbs"];
