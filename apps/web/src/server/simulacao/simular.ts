import type { ClienteRegimeRegular, OperacaoRegimeRegular } from "../motores/regime-regular";
import type {
  AliquotasEfetivas,
  AtividadeSimples,
  ClienteSimplesNacional,
  OperacaoSimplesNacional,
} from "../motores/simples-nacional";
import { aliquotasDoAno, type SituacaoAliquota } from "../regras/aliquotas-referencia";
import { dec, type Decimal } from "../regras/decimal";
import { calcularAliquotasSimples, ErroRegra, linhaParaMotor, type ResultadoSimples } from "../regras/simples/aliquota-efetiva";
import { entradaSimulacaoSchema } from "./entrada";

/**
 * Simulação de uma venda nos três cenários, com os motores oficiais:
 *
 * - A "simples-das": Simples Nacional com CBS e IBS dentro do DAS (motor do Simples, com as
 *   alíquotas efetivas calculadas pela receita ou informadas pelo contador). Acima do sublimite,
 *   o IBS sai do DAS e é o do motor do Regime Regular.
 * - B "simples-por-fora": Simples Nacional optando pelo regime regular do IBS e da CBS. O motor do
 *   Simples não calcula este caso (SOMENTE_RECEITA); o valor é o do motor do Regime Regular.
 * - C "regime-regular": Lucro Presumido / Real. Mesmo valor de B nesta venda: a diferença entre
 *   B e C está em IRPJ, CSLL e INSS, fora desta simulação.
 *
 * O motor do Regime Regular roda primeiro porque o do Simples recebe o Imposto Seletivo pronto.
 */

export type IdCenario = "simples-das" | "simples-por-fora" | "regime-regular";

export interface Cenario {
  id: IdCenario;
  titulo: string;
  /** "decisao": A × B é uma escolha real da empresa; "referencia": C só serve de comparação. */
  papel: "decisao" | "referencia";
  /** Valores em R$, 2 casas. */
  cbs: string;
  ibs: string;
  impostoSeletivo: string;
  total: string;
  /** Total ÷ valor da venda, em %, 2 casas. */
  percentualDaVenda: string;
  /** CBS + IBS que um cliente empresa do regime regular pode descontar (crédito). */
  creditoCliente: string;
}

export interface ResultadoSimulacao {
  entrada: {
    data: string;
    ano: number;
    valor: string;
    tipo: "produto" | "servico";
    codigo: string;
    descricao?: string;
    uf: string;
    municipio: number;
    regimeAtual: "simples" | "regular";
    atividade: { codigo: string; descricao: string };
  };
  cenarios: Cenario[];
  /** Quanto B custa a mais que A nesta venda (CBS + IBS) — e o crédito a mais que o cliente ganha. */
  diferencaSairDoDas: string;
  aliquotas: {
    simples: {
      modo: "automatico" | "informado";
      anexo?: string;
      faixa?: number;
      aliquotaEfetivaTotal?: string;
      pCBSSN?: string;
      pIBSSN?: string;
      impedimentoSublimite: boolean;
      fonte: string;
    };
    regimeRegular: {
      cbs: string;
      ibsEstadual: string;
      ibsMunicipal: string;
      situacao: SituacaoAliquota | "informada";
      fonte: string;
    };
  };
  impostoSeletivo: { sujeito: boolean; calculado: boolean; aliquota?: number };
  memoriaCalculo: { simples: Record<string, string>; regimeRegular: Record<string, string> };
  avisos: string[];
}

export interface DependenciasSimulacao {
  regimeRegular: Pick<ClienteRegimeRegular, "calcular" | "consultarNcm">;
  simplesNacional: Pick<ClienteSimplesNacional, "calcular">;
  atividades: (data: string) => Promise<AtividadeSimples[]>;
  descreverServico: (nbs: string, data: string) => Promise<string | undefined>;
}

const DOCS_PRODUTO = ["55", "65"];

export async function simular(bruta: unknown, deps: DependenciasSimulacao): Promise<ResultadoSimulacao> {
  const e = entradaSimulacaoSchema.parse(bruta);
  const ano = Number(e.data.slice(0, 4));
  const valor = dec(e.operacao.valor);
  const ehProduto = e.operacao.tipo === "produto";
  const avisos: string[] = [];

  // ---------- Atividade do Simples e documento fiscal ----------
  const atividade = (await deps.atividades(e.data)).find((a) => a.codigo === e.empresa.atividade);
  if (!atividade || !atividade.disponivel) throw new ErroRegra("Atividade do Simples Nacional não encontrada para esta data.");
  if (atividade.codigo === "90") throw new ErroRegra("Operações não tributáveis não geram CBS nem IBS: não há o que comparar.");
  const atividadeDeProduto = atividade.tpDocsAdmissiveis.some((d) => DOCS_PRODUTO.includes(d));
  if (atividadeDeProduto !== ehProduto) {
    throw new ErroRegra(
      ehProduto
        ? "A atividade escolhida é de prestação de serviços. Para vender um produto, escolha uma atividade de comércio ou indústria."
        : "A atividade escolhida é de venda de mercadorias. Para um serviço, escolha uma atividade de serviços.",
    );
  }
  const tpDoc = ehProduto ? "55" : atividade.tpDocsAdmissiveis.includes("91") ? "91" : atividade.tpDocsAdmissiveis[0];
  const nfse = tpDoc === "91";

  // ---------- Produto ou serviço ----------
  const codigo = e.operacao.codigo;
  let descricao: string | undefined;
  let sujeitoIs = false;
  if (ehProduto) {
    const ncm = await deps.regimeRegular.consultarNcm(codigo, e.data);
    descricao = ncm.subitem ?? ncm.item ?? ncm.subposicao ?? ncm.posicao;
    sujeitoIs = ncm.tributadoPeloImpostoSeletivo;
  } else {
    descricao = await deps.descreverServico(codigo, e.data);
  }
  const aliquotaIs = e.operacao.aliquotaImpostoSeletivo;
  if (sujeitoIs && aliquotaIs === undefined) {
    avisos.push(
      "Este produto está sujeito ao Imposto Seletivo, mas a lei ainda não definiu a alíquota. O imposto não foi incluído; se souber a alíquota, informe-a no modo avançado.",
    );
  }

  // ---------- Regime Regular (cenários B e C) ----------
  const referencia = aliquotasDoAno(ano);
  const aliquotasRR = e.aliquotasRegimeRegular ?? {
    cbs: Number(referencia.cbs),
    ibsEstadual: Number(referencia.ibsEstadual),
    ibsMunicipal: Number(referencia.ibsMunicipal),
  };
  if (!e.aliquotasRegimeRegular && referencia.situacao === "estimativa") {
    avisos.push(`As alíquotas de CBS e IBS do Regime Regular para ${ano} ainda não foram fixadas: o simulador usa uma estimativa.`);
  }

  const operacaoRR: OperacaoRegimeRegular = {
    id: "simulacao",
    versao: "1.0.0",
    dhFatoGerador: `${e.data}T12:00:00-03:00`,
    municipio: e.local.municipio,
    uf: e.local.uf,
    itens: [
      {
        numero: 1,
        ...(ehProduto ? { ncm: codigo } : { nbs: codigo }),
        cst: e.operacao.cst,
        cClassTrib: e.operacao.cClassTrib,
        baseCalculo: valor.numero(),
        ...(sujeitoIs ? { impostoSeletivo: { cst: "000", cClassTrib: "000001", baseCalculo: valor.numero() } } : {}),
        aliquotasNominais: { ...aliquotasRR, ...(sujeitoIs ? { impostoSeletivo: { adValorem: aliquotaIs ?? 0 } } : {}) },
      },
    ],
  };
  const resultadoRR = await deps.regimeRegular.calcular(operacaoRR);
  const itemRR = resultadoRR.objetos[0];
  if (!itemRR || itemRR.erros?.length || !itemRR.tribCalc?.IBSCBS) {
    throw new ErroRegra(`O motor do Regime Regular não calculou esta operação: ${itemRR?.erros?.[0]?.detail ?? itemRR?.estadoItem ?? "sem resposta"}`);
  }
  const grupoRR = itemRR.tribCalc.IBSCBS.gIBSCBS;
  const cbsRR = dec(grupoRR?.gCBS.vCBS ?? "0");
  const ibsRR = dec(grupoRR?.vIBS ?? "0");
  const impostoSeletivo = dec(itemRR.tribCalc.IS?.vIS ?? "0");

  // ---------- Alíquotas do Simples ----------
  let linha: AliquotasEfetivas;
  let calculo: ResultadoSimples | undefined;
  if (e.empresa.aliquotasSimples.modo === "automatico") {
    const { rbt12, folha12 } = e.empresa.aliquotasSimples;
    calculo = calcularAliquotasSimples({ rbt12, ano, folha12 });
    linha = linhaParaMotor(calculo);
    avisos.push(...calculo.avisos);
  } else {
    linha = e.empresa.aliquotasSimples.linha;
  }
  if (atividade.sujeitaFatorR && linha.fatorR === undefined) {
    throw new ErroRegra("Esta atividade depende do Fator R: informe a folha de salários dos últimos 12 meses.");
  }
  const impedimento = linha.impedimentoSublimite === true;

  // ---------- Simples Nacional (cenário A) ----------
  const operacaoSN: OperacaoSimplesNacional = {
    id: "simulacao",
    versao: "3.0.0",
    data: e.data,
    tpDoc,
    ...(nfse
      ? { opSimpNac: "3", regApIBSCBSSN: impedimento ? "2" : "1", regApTribSN: impedimento ? "2" : "1" }
      : { CRT: impedimento ? "2" : "1" }),
    aliquotasEfetivas: linha,
    itens: [
      {
        numero: 1,
        cAtivSN: atividade.codigo,
        cClassTrib: e.operacao.cClassTrib,
        ...(ehProduto ? { ncm: codigo } : { nbs: codigo }),
        baseCalculo: valor.fixo(2),
        ...(nfse ? { tribISSQN: "1", tpRetISSQN: "1" } : { valorImpostoSeletivo: impostoSeletivo.fixo(2) }),
      },
    ],
  };
  const resultadoSN = await deps.simplesNacional.calcular(operacaoSN);
  const itemSN = resultadoSN.objetos[0];
  if (!itemSN || itemSN.erros?.length) {
    throw new ErroRegra(`O motor do Simples Nacional não calculou esta operação: ${itemSN?.erros?.[0]?.detail ?? "sem resposta"}`);
  }
  if (itemSN.estadoItem !== "CALCULADO" || !itemSN.tribCalc) {
    throw new ErroRegra(itemSN.motivoEstado?.descricao ?? "O motor do Simples Nacional não calculou esta operação.");
  }
  const cbsSN = dec(itemSN.tribCalc.vCBSSN ?? "0");
  // Acima do sublimite o IBS sai do DAS e é recolhido como no regime regular.
  const ibsSN = impedimento ? ibsRR : dec(itemSN.tribCalc.vIBSSN ?? "0");

  // ---------- Cenários ----------
  const cenario = (id: IdCenario, titulo: string, papel: Cenario["papel"], cbs: Decimal, ibs: Decimal): Cenario => {
    const total = cbs.mais(ibs).mais(impostoSeletivo);
    return {
      id,
      titulo,
      papel,
      cbs: cbs.fixo(2),
      ibs: ibs.fixo(2),
      impostoSeletivo: impostoSeletivo.fixo(2),
      total: total.fixo(2),
      percentualDaVenda: total.dividido(valor).vezes(100).fixo(2),
      creditoCliente: cbs.mais(ibs).fixo(2),
    };
  };
  const cenarios = [
    cenario("simples-das", "Simples Nacional, tudo no DAS", "decisao", cbsSN, ibsSN),
    cenario("simples-por-fora", "Simples Nacional, IBS e CBS por fora", "decisao", cbsRR, ibsRR),
    cenario("regime-regular", "Regime Regular (Lucro Presumido ou Real)", "referencia", cbsRR, ibsRR),
  ];
  avisos.push(
    "Nos cenários com IBS e CBS por fora do DAS, a empresa também desconta os créditos das suas compras, o que reduz o valor a pagar. Esses créditos não entram nesta simulação.",
  );

  // ---------- Alíquotas usadas ----------
  const resolucao = resultadoSN.resolucaoAliquotas?.itens?.[0];
  const anexo = resolucao?.anexoAplicado as keyof ResultadoSimples["anexos"] | undefined;
  const doAnexo = calculo && anexo ? calculo.anexos[anexo] : undefined;

  return {
    entrada: {
      data: e.data,
      ano,
      valor: valor.fixo(2),
      tipo: e.operacao.tipo,
      codigo,
      descricao,
      uf: e.local.uf,
      municipio: e.local.municipio,
      regimeAtual: e.empresa.regimeAtual,
      atividade: { codigo: atividade.codigo, descricao: atividade.descricao },
    },
    cenarios,
    diferencaSairDoDas: cbsRR.mais(ibsRR).menos(cbsSN).menos(ibsSN).fixo(2),
    aliquotas: {
      simples: {
        modo: e.empresa.aliquotasSimples.modo,
        anexo: resolucao?.anexoAplicado,
        faixa: doAnexo?.faixa,
        aliquotaEfetivaTotal: doAnexo?.aliquotaEfetiva,
        pCBSSN: resolucao?.pCBSSN ?? itemSN.tribCalc.pCBSSN ?? undefined,
        pIBSSN: impedimento ? undefined : (resolucao?.pIBSSN ?? itemSN.tribCalc.pIBSSN ?? undefined),
        impedimentoSublimite: impedimento,
        fonte: doAnexo?.fonte ?? "Alíquotas informadas pelo usuário (PGDAS-D)",
      },
      regimeRegular: {
        cbs: dec(aliquotasRR.cbs).fixo(2),
        ibsEstadual: dec(aliquotasRR.ibsEstadual).fixo(2),
        ibsMunicipal: dec(aliquotasRR.ibsMunicipal).fixo(2),
        situacao: e.aliquotasRegimeRegular ? "informada" : referencia.situacao,
        fonte: e.aliquotasRegimeRegular ? "Alíquotas informadas pelo usuário" : referencia.fonte,
      },
    },
    impostoSeletivo: { sujeito: sujeitoIs, calculado: sujeitoIs && aliquotaIs !== undefined, aliquota: aliquotaIs },
    memoriaCalculo: {
      simples: itemSN.tribCalc.memoriaCalculo ?? {},
      regimeRegular: {
        ...(itemRR.tribCalc.IBSCBS.memoriaCalculo ?? {}),
        ...(itemRR.tribCalc.IS?.memoriaCalculo ? { impostoSeletivo: itemRR.tribCalc.IS.memoriaCalculo } : {}),
      },
    },
    avisos,
  };
}
