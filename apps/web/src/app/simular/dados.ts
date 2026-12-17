import { lerDinheiro, lerPercentual } from "@/lib/formato";
import type { EntradaSimulacao } from "@/server/simulacao/entrada";

/**
 * Estado do formulário do simulador, validação de cada passo e montagem do pedido ao BFF.
 * Sem React: testável à parte (dados.test.ts).
 */

export interface Atividade {
  codigo: string;
  descricao: string;
  anexoSemFatorR?: string | null;
  anexoComFatorR?: string | null;
  sujeitaFatorR: boolean;
  disponivel: boolean;
  tpDocsAdmissiveis: string[];
}

export interface Dados {
  regimeAtual?: "simples" | "regular";
  tipo?: "produto" | "servico";
  atividade: string;
  modoAliquota: "automatico" | "informado";
  rbt12: string;
  folha12: string;
  /** Modo informado, atividade com Fator R: anexo em que a empresa está (III = folha ≥ 28%). */
  anexoInformado: "III" | "V";
  pCBSSN: string;
  pIBSSN: string;
  codigo: string;
  codigoFormatado: string;
  descricaoCodigo: string;
  impostoSeletivo?: boolean;
  aliquotaIs: string;
  valor: string;
  cClassTrib: string;
  uf: string;
  municipio: string;
  nomeMunicipio: string;
  data: string;
  usarAliquotasRR: boolean;
  cbs: string;
  ibsEstadual: string;
  ibsMunicipal: string;
}

export type Erros = Partial<Record<keyof Dados, string>>;

export const PRIMEIRA_DATA = "2027-01-01";
export const ULTIMA_DATA = "2033-12-31";
const LIMITE_SIMPLES = 4_800_000;

/** Hoje, se estiver no período simulável (2027 a 2033); senão, o extremo mais próximo. */
export function dataPadrao(hoje: string): string {
  if (hoje < PRIMEIRA_DATA) return PRIMEIRA_DATA;
  if (hoje > ULTIMA_DATA) return ULTIMA_DATA;
  return hoje;
}

export function dadosIniciais(hoje: string): Dados {
  return {
    atividade: "",
    modoAliquota: "automatico",
    rbt12: "",
    folha12: "",
    anexoInformado: "III",
    pCBSSN: "",
    pIBSSN: "",
    codigo: "",
    codigoFormatado: "",
    descricaoCodigo: "",
    aliquotaIs: "",
    valor: "",
    cClassTrib: "",
    uf: "",
    municipio: "",
    nomeMunicipio: "",
    data: dataPadrao(hoje),
    usarAliquotasRR: false,
    cbs: "",
    ibsEstadual: "",
    ibsMunicipal: "",
  };
}

const DOCS_PRODUTO = ["55", "65"];

/** Atividades do Simples que combinam com o que a empresa vende. */
export function atividadesDoTipo(atividades: Atividade[], tipo: Dados["tipo"]): Atividade[] {
  if (!tipo) return [];
  return atividades.filter((a) => {
    if (!a.disponivel || a.codigo === "90") return false;
    const deProduto = a.tpDocsAdmissiveis.some((d) => DOCS_PRODUTO.includes(d));
    return tipo === "produto" ? deProduto : !deProduto;
  });
}

export function errosDoPasso(passo: 1 | 2 | 3, d: Dados, atividade: Atividade | undefined): Erros {
  const erros: Erros = {};
  if (passo === 1) {
    if (!d.regimeAtual) erros.regimeAtual = "Escolha o regime atual da empresa.";
    if (!d.tipo) erros.tipo = "Escolha o que a empresa vende.";
    if (!d.atividade || !atividade) erros.atividade = "Escolha a atividade da empresa.";
    if (d.modoAliquota === "automatico") {
      const rbt12 = lerDinheiro(d.rbt12);
      if (!rbt12 || Number(rbt12) <= 0) erros.rbt12 = "Informe a receita dos últimos 12 meses.";
      else if (Number(rbt12) > LIMITE_SIMPLES) erros.rbt12 = "Acima de R$ 4,8 milhões a empresa não pode ser do Simples Nacional.";
      if (atividade?.sujeitaFatorR && !lerDinheiro(d.folha12)) {
        erros.folha12 = "Esta atividade depende do Fator R: informe a folha de salários dos últimos 12 meses.";
      }
    } else {
      if (!lerPercentual(d.pCBSSN)) erros.pCBSSN = "Informe a alíquota da CBS do extrato, em %.";
      if (!lerPercentual(d.pIBSSN)) erros.pIBSSN = "Informe a alíquota do IBS do extrato, em %.";
    }
  }
  if (passo === 2) {
    if (!d.codigo) erros.codigo = d.tipo === "servico" ? "Busque e escolha o serviço." : "Busque e escolha o produto.";
    const valor = lerDinheiro(d.valor);
    if (!valor || Number(valor) <= 0) erros.valor = "Informe o valor da venda.";
    if (d.aliquotaIs && !lerPercentual(d.aliquotaIs)) erros.aliquotaIs = "Alíquota inválida: use um número, como 10.";
    if (d.cClassTrib && !/^\d{6}$/.test(d.cClassTrib)) erros.cClassTrib = "A classificação tributária tem 6 dígitos.";
  }
  if (passo === 3) {
    if (!d.uf) erros.uf = "Escolha a UF.";
    if (!d.municipio) erros.municipio = "Escolha o município.";
    if (!d.data || d.data < PRIMEIRA_DATA || d.data > ULTIMA_DATA) erros.data = "Escolha uma data de 2027 a 2033.";
    if (d.usarAliquotasRR) {
      if (!lerPercentual(d.cbs)) erros.cbs = "Informe a CBS em %.";
      if (!lerPercentual(d.ibsEstadual)) erros.ibsEstadual = "Informe o IBS estadual em %.";
      if (!lerPercentual(d.ibsMunicipal)) erros.ibsMunicipal = "Informe o IBS municipal em %.";
    }
  }
  return erros;
}

/** Anexo da atividade no modo informado (o da linha do PGDAS-D). */
export function anexoDaAtividade(atividade: Atividade, d: Dados): string {
  if (atividade.sujeitaFatorR) return d.anexoInformado;
  return atividade.anexoSemFatorR ?? atividade.anexoComFatorR ?? "I";
}

export function montarEntrada(d: Dados, atividade: Atividade): EntradaSimulacao {
  const aliquotasSimples: EntradaSimulacao["empresa"]["aliquotasSimples"] =
    d.modoAliquota === "automatico"
      ? {
          modo: "automatico",
          rbt12: lerDinheiro(d.rbt12)!,
          ...(lerDinheiro(d.folha12) ? { folha12: lerDinheiro(d.folha12) } : {}),
        }
      : {
          modo: "informado",
          linha: {
            impedimentoSublimite: false,
            ...(atividade.sujeitaFatorR ? { fatorR: d.anexoInformado === "III" } : {}),
            [`anexo${anexoDaAtividade(atividade, d)}`]: { pCBSSN: lerPercentual(d.pCBSSN)!, pIBSSN: lerPercentual(d.pIBSSN)! },
          },
        };

  return {
    empresa: { regimeAtual: d.regimeAtual!, atividade: d.atividade, aliquotasSimples },
    operacao: {
      tipo: d.tipo!,
      codigo: d.codigo,
      valor: lerDinheiro(d.valor)!,
      ...(d.cClassTrib ? { cClassTrib: d.cClassTrib } : {}),
      ...(d.impostoSeletivo && lerPercentual(d.aliquotaIs) ? { aliquotaImpostoSeletivo: Number(lerPercentual(d.aliquotaIs)) } : {}),
    },
    local: { uf: d.uf, municipio: Number(d.municipio) },
    data: d.data,
    ...(d.usarAliquotasRR
      ? {
          aliquotasRegimeRegular: {
            cbs: Number(lerPercentual(d.cbs)),
            ibsEstadual: Number(lerPercentual(d.ibsEstadual)),
            ibsMunicipal: Number(lerPercentual(d.ibsMunicipal)),
          },
        }
      : {}),
  };
}
