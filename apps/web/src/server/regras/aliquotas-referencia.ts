import { dec } from "./decimal";

/**
 * Alíquotas de CBS e IBS do Regime Regular, ano a ano, para o motor oficial (aliquotasNominais).
 * O banco oficial da calculadora só tem as de 2026; a partir de 2027 a operação precisa trazê-las.
 *
 * Situação de cada ano:
 * - "oficial": está no banco oficial da calculadora da Receita.
 * - "publicada": fixada em norma publicada e conferida na LC 214/2025 (texto do Planalto); o valor
 *   da referência da CBS (Resolução do Senado nº 61/2026) foi confirmado em várias fontes, mas o
 *   Diário Oficial não estava acessível para conferência direta.
 * - "estimativa": hipótese do simulador, até haver valor oficial. O usuário pode trocar.
 *
 * Fontes e o que falta conferir: docs/fontes-legais.md.
 */

export type SituacaoAliquota = "oficial" | "publicada" | "estimativa";

export interface AliquotasDoAno {
  ano: number;
  /** Em %, como o motor oficial espera em aliquotasNominais. */
  cbs: string;
  ibsEstadual: string;
  ibsMunicipal: string;
  situacao: SituacaoAliquota;
  fonte: string;
}

/**
 * Estimativa da alíquota cheia do IBS (estadual + municipal), usada de 2029 em diante: 17,7%,
 * da estimativa do Ministério da Fazenda para a alíquota de referência total (26,5% = 8,8% CBS +
 * 17,7% IBS). Divisão estadual × municipal de 85% × 15%, próxima da arrecadação de ICMS × ISS.
 */
const IBS_CHEIO_ESTIMADO = dec("17.7");
const PARTE_ESTADUAL = dec("0.85");

/** Parte do IBS cheio cobrada em cada ano da transição (mesmos fatores do banco oficial). */
const FATOR_IBS: Record<number, string> = { 2029: "0.1", 2030: "0.2", 2031: "0.3", 2032: "0.4" };

const CBS_REFERENCIA_2027 = "10.5";

const FONTE_2027 =
  "CBS: referência de 10,5% para 2027 (Resolução do Senado Federal nº 61/2026, DOU de 11/12/2026), reduzida em 0,1 ponto " +
  "em 2027 e 2028 (LC 214/2025, art. 347) = 10,4%. IBS: 0,05% estadual + 0,05% municipal (LC 214/2025, art. 344).";

export function aliquotasDoAno(ano: number): AliquotasDoAno {
  if (!Number.isInteger(ano) || ano < 2026 || ano > 2100) {
    throw new RangeError("CBS e IBS existem a partir de 2026. Informe um ano a partir de 2026.");
  }
  if (ano === 2026) {
    return {
      ano,
      cbs: "0.90",
      ibsEstadual: "0.10",
      ibsMunicipal: "0.00",
      situacao: "oficial",
      fonte:
        "LC 214/2025, arts. 343 (IBS estadual 0,1%) e 346 (CBS 0,9%): ano de teste; os mesmos valores do banco oficial " +
        "da calculadora (ALIQUOTA_REFERENCIA, V0074).",
    };
  }
  if (ano <= 2028) {
    return {
      ano,
      cbs: dec(CBS_REFERENCIA_2027).menos("0.1").fixo(2),
      ibsEstadual: "0.05",
      ibsMunicipal: "0.05",
      situacao: ano === 2027 ? "publicada" : "estimativa",
      fonte: ano === 2027 ? FONTE_2027 : `Repete 2027 até a fixação da referência de 2028. ${FONTE_2027}`,
    };
  }
  const fator = ano >= 2033 ? dec(1n) : dec(FATOR_IBS[ano]);
  const ibs = IBS_CHEIO_ESTIMADO.vezes(fator).arredondado(2);
  const estadual = ibs.vezes(PARTE_ESTADUAL).arredondado(2);
  return {
    ano,
    cbs: dec(CBS_REFERENCIA_2027).fixo(2),
    ibsEstadual: estadual.fixo(2),
    ibsMunicipal: ibs.menos(estadual).fixo(2),
    situacao: "estimativa",
    fonte:
      `CBS: referência de 2027 (10,5%), sem a redução de 2027-2028. IBS: ${fator.vezes(100).fixo(0)}% de uma alíquota cheia ` +
      "estimada em 17,7% (estimativa do Ministério da Fazenda), dividida 85% estadual e 15% municipal. As referências " +
      "oficiais serão calculadas pela arrecadação (LC 214/2025, arts. 353 a 365).",
  };
}

/** No formato de aliquotasNominais do motor do Regime Regular. */
export function aliquotasNominais(ano: number): { cbs: number; ibsEstadual: number; ibsMunicipal: number } {
  const a = aliquotasDoAno(ano);
  return { cbs: Number(a.cbs), ibsEstadual: Number(a.ibsEstadual), ibsMunicipal: Number(a.ibsMunicipal) };
}

/**
 * Imposto Seletivo: o banco oficial (V0074) lista os NCMs sujeitos a ele de 2027 a 2033, mas com
 * todas as alíquotas vazias, e um script da Receita registra "alíquotas não definidas em lei".
 * Sem alíquota informada, o simulador não calcula o IS e avisa.
 */
export const IMPOSTO_SELETIVO = {
  aliquotasDefinidasEmLei: false,
  explicacao:
    "As alíquotas do Imposto Seletivo ainda não foram definidas em lei. O produto está sujeito ao imposto, " +
    "mas o valor só pode ser simulado se você informar a alíquota.",
  fonte: "Banco oficial da calculadora da Receita (ALIQUOTA_AD_VALOREM e ALIQUOTA_AD_REM com valores nulos de 2027 a 2033; migração V0056).",
} as const;
