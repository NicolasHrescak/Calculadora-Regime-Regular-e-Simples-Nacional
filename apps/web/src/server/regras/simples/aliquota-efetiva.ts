import type { AliquotasEfetivas } from "../../motores/simples-nacional";
import { dec, type Decimal } from "../decimal";
import { ANEXOS, LIMITE_SIMPLES, NUMEROS_ANEXO, SUBLIMITE, type Faixa, type NumeroAnexo, type Tributo } from "./anexos";
import { regrasDaFaixa, type Situacao } from "./transicao";

/**
 * Alíquota efetiva do Simples Nacional a partir da receita bruta dos últimos 12 meses (RBT12),
 * como faz o PGDAS-D (LC 123/2006, art. 18):
 *
 *   alíquota efetiva = (RBT12 × alíquota nominal − parcela a deduzir) ÷ RBT12
 *
 * e a parte de cada tributo = alíquota efetiva × percentual de repartição da faixa no ano.
 * O resultado alimenta o motor oficial do Simples (pCBSSN e pIBSSN de cada anexo).
 */

/** Regra de negócio violada pela entrada (ex.: RBT12 acima do limite do Simples). */
export class ErroRegra extends Error {
  readonly ehErroRegra = true;
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroRegra";
  }
}

export interface ResultadoAnexo {
  anexo: NumeroAnexo;
  faixa: number;
  /** Em %. */
  aliquotaNominal: string;
  /** Em R$. */
  parcelaDeduzir: string;
  /** Em %, 4 casas. */
  aliquotaEfetiva: string;
  /** Alíquota efetiva de cada tributo do DAS, em %, 4 casas (já com o teto do ISS aplicado). */
  porTributo: Partial<Record<Tributo, string>>;
  /** CBS e IBS para o motor oficial, em pontos percentuais (4 casas). pIBSSN nulo com impedimento. */
  pCBSSN: string;
  pIBSSN: string | null;
  /** Anexos com ISS: o par quando o ISS não entra no DAS (sem a redistribuição do excesso). */
  semRedistribuicaoISS?: { pCBSSN: string; pIBSSN: string | null };
  situacao: Situacao;
  /** Norma de onde vêm as tabelas usadas. */
  fonte: string;
}

export interface ResultadoSimples {
  ano: number;
  rbt12: string;
  /** Acima de R$ 3,6 mi: ICMS, ISS e IBS ficam fora do DAS. */
  impedimentoSublimite: boolean;
  /** Folha ÷ RBT12 ≥ 28% (atividades sujeitas ao Fator R vão para o Anexo III). Indefinido sem folha. */
  fatorR?: boolean;
  /** Folha ÷ RBT12, em %, 2 casas. */
  percentualFatorR?: string;
  anexos: Record<NumeroAnexo, ResultadoAnexo>;
  /** Pior situação entre os anexos: "estimativa" se algum valor ainda não foi conferido. */
  situacao: Situacao;
  avisos: string[];
}

export interface EntradaSimples {
  /** Receita bruta dos últimos 12 meses, em R$. */
  rbt12: string | number;
  /** Ano da operação (define a repartição da transição). */
  ano: number;
  /** Folha de salários dos últimos 12 meses (inclui pró-labore e encargos), para o Fator R. */
  folha12?: string | number;
}

export function encontrarFaixa(anexo: NumeroAnexo, rbt12: Decimal): Faixa {
  const faixa = ANEXOS[anexo].faixas.find((f) => rbt12.menorOuIgual(f.ate));
  if (!faixa) throw new ErroRegra("Receita bruta acima do limite do Simples Nacional (R$ 4,8 milhões em 12 meses).");
  return faixa;
}

export function calcularAnexo(anexo: NumeroAnexo, rbt12: Decimal, ano: number): ResultadoAnexo {
  const regras = regrasDaFaixa(anexo, encontrarFaixa(anexo, rbt12).numero, ano);
  const efetiva = rbt12.vezes(regras.aliquota).menos(regras.deduzir.vezes("100")).dividido(rbt12);

  // Parte de cada tributo pela repartição da faixa.
  const semTeto: Partial<Record<Tributo, Decimal>> = {};
  for (const [tributo, percentual] of Object.entries(regras.reparticao) as [Tributo, Decimal][]) {
    semTeto[tributo] = efetiva.vezes(percentual).dividido("100");
  }

  // Teto do ISS (5ª faixa dos Anexos III e IV): ISS = teto e os demais pela fórmula da lei.
  let comTeto = semTeto;
  const teto = regras.tetoIss;
  if (teto && semTeto.iss?.maiorQue(teto.teto)) {
    const excedente = efetiva.menos(teto.teto);
    comTeto = { iss: teto.teto };
    for (const [tributo, multiplicador] of Object.entries(teto.multiplicadores) as [Tributo, Decimal][]) {
      comTeto[tributo] = excedente.vezes(multiplicador).dividido("100");
    }
  }

  const impedimento = rbt12.maiorQue(SUBLIMITE);
  const par = (valores: Partial<Record<Tributo, Decimal>>) => ({
    pCBSSN: (valores.cbs ?? dec(0n)).fixo(4),
    pIBSSN: impedimento ? null : (valores.ibs ?? dec(0n)).fixo(4),
  });

  return {
    anexo,
    faixa: regras.faixa,
    aliquotaNominal: regras.aliquota.fixo(2),
    parcelaDeduzir: regras.deduzir.fixo(2),
    aliquotaEfetiva: efetiva.fixo(4),
    porTributo: Object.fromEntries(Object.entries(comTeto).map(([t, v]) => [t, v.fixo(4)])),
    ...par(comTeto),
    ...(semTeto.iss ? { semRedistribuicaoISS: par(semTeto) } : {}),
    situacao: regras.situacao,
    fonte: regras.fonte,
  };
}

export function calcularAliquotasSimples({ rbt12, ano, folha12 }: EntradaSimples): ResultadoSimples {
  const receita = dec(rbt12);
  if (!receita.maiorQue(0)) throw new ErroRegra("Informe a receita bruta dos últimos 12 meses (maior que zero).");
  if (receita.maiorQue(LIMITE_SIMPLES)) {
    throw new ErroRegra("Receita bruta acima do limite do Simples Nacional (R$ 4,8 milhões em 12 meses).");
  }

  const anexos = Object.fromEntries(NUMEROS_ANEXO.map((n) => [n, calcularAnexo(n, receita, ano)])) as Record<
    NumeroAnexo,
    ResultadoAnexo
  >;
  const impedimentoSublimite = receita.maiorQue(SUBLIMITE);
  const avisos: string[] = [];

  if (ano < 2027) avisos.push("No Simples Nacional, a CBS e o IBS só entram no DAS a partir de 2027.");
  if (impedimentoSublimite) {
    avisos.push(
      "Receita acima de R$ 3,6 milhões (sublimite): ICMS, ISS e IBS são recolhidos fora do DAS; dentro dele fica a CBS.",
    );
  }
  const situacao: Situacao = Object.values(anexos).some((a) => a.situacao === "estimativa") ? "estimativa" : "conferida";

  let fatorR: boolean | undefined;
  let percentualFatorR: string | undefined;
  if (folha12 !== undefined) {
    const folha = dec(folha12);
    if (folha.comparar(0) < 0) throw new ErroRegra("A folha de salários não pode ser negativa.");
    const razao = folha.dividido(receita).vezes("100");
    percentualFatorR = razao.fixo(2);
    fatorR = razao.comparar("28") >= 0;
  }

  return { ano, rbt12: receita.fixo(2), impedimentoSublimite, fatorR, percentualFatorR, anexos, situacao, avisos };
}

/**
 * RBT12 de empresa com menos de 12 meses de atividade (LC 123, art. 18, § 2º):
 * a média mensal da receita do período × 12. No primeiro mês, a receita do próprio mês × 12.
 */
export function rbt12Proporcional(receitaDoPeriodo: string | number, meses: number): string {
  if (!Number.isInteger(meses) || meses < 1 || meses > 12) throw new ErroRegra("Meses de atividade: de 1 a 12.");
  return dec(receitaDoPeriodo).dividido(meses).vezes(12).fixo(2);
}

/** Linha de alíquotas efetivas no formato do motor oficial do Simples (endpoint não assistido). */
export function linhaParaMotor(resultado: ResultadoSimples): AliquotasEfetivas {
  const par = (a: ResultadoAnexo) => ({
    pCBSSN: a.pCBSSN,
    ...(a.pIBSSN === null ? {} : { pIBSSN: a.pIBSSN }),
  });
  const comIss = (a: ResultadoAnexo) => ({
    ...par(a),
    ...(a.semRedistribuicaoISS
      ? { semRedistribuicaoISS: par({ ...a, ...a.semRedistribuicaoISS }) }
      : {}),
  });
  const { anexos } = resultado;
  return {
    ...(resultado.fatorR === undefined ? {} : { fatorR: resultado.fatorR }),
    impedimentoSublimite: resultado.impedimentoSublimite,
    anexoI: par(anexos.I),
    anexoII: par(anexos.II),
    anexoIII: comIss(anexos.III),
    anexoIV: comIss(anexos.IV),
    anexoV: comIss(anexos.V),
  };
}
