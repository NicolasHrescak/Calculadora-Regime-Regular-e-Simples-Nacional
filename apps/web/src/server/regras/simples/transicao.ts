import { dec, type Decimal } from "../decimal";
import { ANEXOS, type NumeroAnexo, type Tributo } from "./anexos";
import { TABELAS_LC214 } from "./tabelas-lc214";

/**
 * Regras de uma faixa do Simples Nacional num ano:
 * - até 2026: LC 123/2006 (anexos.ts);
 * - de 2027 em diante: LC 214/2025, Anexos XVIII a XXII, com as alterações da LC 227/2026
 *   (tabelas-lc214.ts, extraídas do texto oficial). Nelas, PIS e Cofins viram CBS e IBS em
 *   2027-2028; de 2029 a 2032, 10% a 40% de ICMS e ISS passam ao IBS e o teto do ISS cai de 5% para
 *   3%; a partir de 2033, ICMS e ISS deixam de existir.
 *
 * Todos os valores vêm do texto legal: nenhuma regra de conversão é deduzida aqui.
 */

export type Situacao = "conferida" | "estimativa";

export interface RegraTetoIss {
  /** Alíquota efetiva máxima do ISS, em %. */
  teto: Decimal;
  /** Acima do teto: cada tributo = (alíquota efetiva − teto) × multiplicador ÷ 100. */
  multiplicadores: Partial<Record<Tributo, Decimal>>;
}

export interface RegrasDaFaixa {
  ano: number;
  anexo: NumeroAnexo;
  faixa: number;
  /** Limite superior da RBT12 da faixa, em R$. */
  ate: Decimal;
  /** Alíquota nominal, em %. */
  aliquota: Decimal;
  /** Parcela a deduzir, em R$. */
  deduzir: Decimal;
  /** Repartição dos tributos, em % do DAS. Soma 100. */
  reparticao: Partial<Record<Tributo, Decimal>>;
  /** Regra do teto do ISS (5ª faixa dos Anexos III e IV). */
  tetoIss?: RegraTetoIss;
  /** CBS e IBS fazem parte do DAS (a partir de 2027). */
  cbsIbsNoDas: boolean;
  situacao: Situacao;
  fonte: string;
}

const FONTE_LC123 = "LC 123/2006, Anexos I a V (redação da LC 155/2016)";
const FONTE_LC214 = "LC 214/2025, Anexos XVIII a XXII, com as alterações da LC 227/2026 (texto compilado do Planalto)";

export function regrasDaFaixa(anexo: NumeroAnexo, numeroFaixa: number, ano: number): RegrasDaFaixa {
  if (!Number.isInteger(ano) || ano < 2018 || ano > 2100) throw new RangeError(`Ano fora do intervalo: ${ano}`);
  const base = ANEXOS[anexo].faixas[numeroFaixa - 1];
  if (!base) throw new RangeError(`Faixa inexistente: ${numeroFaixa}`);

  if (ano < 2027) {
    const nota = ANEXOS[anexo].tetoIss5aFaixa;
    return {
      ano,
      anexo,
      faixa: numeroFaixa,
      ate: dec(base.ate),
      aliquota: dec(base.aliquota),
      deduzir: dec(base.deduzir),
      reparticao: paraDecimal(base.reparticao),
      tetoIss: nota && numeroFaixa === 5 ? { teto: dec(nota.teto), multiplicadores: paraDecimal(nota.multiplicadores) } : undefined,
      cbsIbsNoDas: false,
      situacao: "conferida",
      fonte: FONTE_LC123,
    };
  }

  const periodo = TABELAS_LC214[anexo].find((p) => p.de <= ano && (p.ate === null || ano <= p.ate));
  if (!periodo) throw new RangeError(`Sem tabela da LC 214 para o Anexo ${anexo} em ${ano}`);
  const faixa = periodo.faixas[numeroFaixa - 1];
  return {
    ano,
    anexo,
    faixa: numeroFaixa,
    ate: dec(base.ate),
    aliquota: dec(faixa.aliquota),
    deduzir: dec(faixa.deduzir),
    reparticao: paraDecimal(periodo.reparticao[numeroFaixa - 1]),
    tetoIss:
      periodo.tetoIss && numeroFaixa === 5
        ? { teto: dec(periodo.tetoIss.teto), multiplicadores: paraDecimal(periodo.tetoIss.multiplicadores) }
        : undefined,
    cbsIbsNoDas: true,
    situacao: "conferida",
    fonte: FONTE_LC214,
  };
}

function paraDecimal(valores: Partial<Record<Tributo, string>>): Partial<Record<Tributo, Decimal>> {
  return Object.fromEntries(Object.entries(valores).map(([t, v]) => [t, dec(v)])) as Partial<Record<Tributo, Decimal>>;
}
