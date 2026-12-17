import { z } from "zod";
import type { ConfigMotores } from "../config";
import { chamarMotor } from "../http";
import { dataIso, decimal, erroItemSchema, query } from "./comum";

/**
 * Cliente do motor oficial do Simples Nacional (calculadora-rtc-simples-nacional).
 * Base: {simplesNacionalUrl}. Contratos verificados na versão 1.0.2 (banco V0074).
 *
 * Usa o endpoint NÃO ASSISTIDO, que aceita todos os documentos (inclusive NFS-e) e recebe a linha
 * de alíquotas efetivas do contribuinte. A API não calcula a alíquota efetiva a partir do RBT12:
 * isso é feito pelo simulador (etapa 3) ou informado pelo contador.
 */

// ---------- Consultas ----------

export const versaoSimplesNacionalSchema = z
  .object({
    versaoApp: z.string(),
    versaoDb: z.string(),
    dataVersaoDb: z.string(),
    descricaoVersaoDb: z.string().optional(),
    ambiente: z.string().optional(),
  })
  .loose();

export const atividadeSimplesSchema = z
  .object({
    codigo: z.string().regex(/^\d{2}$/),
    ordem: z.number().int(),
    descricao: z.string(),
    anexoSemFatorR: z.string().nullish(),
    anexoComFatorR: z.string().nullish(),
    sujeitaFatorR: z.boolean(),
    rotuloAnexo: z.string(),
    rotuloCurtoAnexo: z.string(),
    disponivel: z.boolean(),
    anexosFaltantes: z.array(z.string()),
    /** NAO_APLICAVEL, OPCIONAL... */
    modoFatorR: z.string(),
    /** Documentos fiscais admitidos: 55 NF-e, 65 NFC-e, 91 NFS-e... */
    tpDocsAdmissiveis: z.array(z.string()),
  })
  .loose();

export type AtividadeSimples = z.infer<typeof atividadeSimplesSchema>;

// ---------- Cálculo (POST /calculadora/observabilidade/simples-nacional/nao-assistido) ----------

/** Alíquota em pontos percentuais, como texto (ex.: "1.1612"), para não perder casas decimais. */
const percentual = z.string().regex(/^\d{1,3}(\.\d{1,34})?$/, "percentual em texto, como 1.1612");

const parAliquotasSchema = z.object({ pCBSSN: percentual.optional(), pIBSSN: percentual.optional() });

export const aliquotasEfetivasSchema = z.object({
  fatorR: z.boolean().optional(),
  impedimentoSublimite: z.boolean().optional(),
  anexoI: parAliquotasSchema.optional(),
  anexoII: parAliquotasSchema.optional(),
  anexoIII: parAliquotasSchema.extend({ semRedistribuicaoISS: parAliquotasSchema.optional() }).optional(),
  anexoIV: parAliquotasSchema.extend({ semRedistribuicaoISS: parAliquotasSchema.optional() }).optional(),
  anexoV: parAliquotasSchema.extend({ semRedistribuicaoISS: parAliquotasSchema.optional() }).optional(),
});

export type AliquotasEfetivas = z.infer<typeof aliquotasEfetivasSchema>;

export const operacaoSimplesNacionalSchema = z.object({
  id: z.string().min(1),
  versao: z.string().min(1),
  data: dataIso,
  /** 55 NF-e, 65 NFC-e, 91 NFS-e... */
  tpDoc: z.string(),
  /** Documentos com CRT: 1 Simples, 2 excesso de sublimite. */
  CRT: z.string().optional(),
  /** 1 = optou pelo regime regular do IBS/CBS: a API NÃO calcula (SOMENTE_RECEITA). */
  tpRegimeIBSCBS: z.string().optional(),
  /** Campos do regime no vocabulário da NFS-e. */
  opSimpNac: z.string().optional(),
  regApIBSCBSSN: z.string().optional(),
  regApTribSN: z.string().optional(),
  tpEnteGov: z.string().optional(),
  aliquotasEfetivas: aliquotasEfetivasSchema.optional(),
  itens: z
    .array(
      z.object({
        numero: z.number().int().positive(),
        cAtivSN: z.string().regex(/^\d{2}$/).optional(),
        cClassTrib: z.string().regex(/^\d{6}$/),
        ncm: z.string().regex(/^\d{8}$/).optional(),
        nbs: z.string().regex(/^\d{9}$/).optional(),
        baseCalculo: decimal,
        valorImpostoSeletivo: decimal.optional(),
        tribISSQN: z.string().optional(),
        tpRetISSQN: z.string().optional(),
        tpBM: z.string().optional(),
      }),
    )
    .min(1),
});

export type OperacaoSimplesNacional = z.infer<typeof operacaoSimplesNacionalSchema>;

const objetoSimplesSchema = z
  .object({
    nObj: z.number().int(),
    /** CALCULADO, NAO_CALCULADO, INCONSISTENCIA_ENTRADA... */
    estadoItem: z.string(),
    motivoEstado: z.object({ codigo: z.string(), descricao: z.string() }).loose().optional(),
    erros: z.array(erroItemSchema).optional(),
    tribCalc: z
      .object({
        vRBSNitem: decimal,
        tpRBSN: z.number().int().optional(),
        tpRBSNDescricao: z.string().optional(),
        vBC: decimal.optional(),
        pIBSSN: decimal.optional(),
        vIBSSN: decimal.optional(),
        vIBSPendSusp: decimal.optional(),
        pCBSSN: decimal.optional(),
        vCBSSN: decimal.optional(),
        vCBSPendSusp: decimal.optional(),
        IS: z.object({ valor: decimal }).loose().optional(),
        totalItem: decimal.optional(),
        memoriaCalculo: z.record(z.string(), z.string()).optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

export const resultadoSimplesNacionalSchema = z
  .object({
    oper: z
      .object({
        data: z.string(),
        tpDoc: z.string(),
        /** SN_PLENO, SN_SUBLIMITE, SOMENTE_RECEITA... */
        regimeApuracao: z.string(),
      })
      .loose(),
    resolucaoAliquotas: z
      .object({
        itens: z
          .array(
            z
              .object({
                numero: z.number().int(),
                cAtivSN: z.string().optional(),
                anexoAplicado: z.string().optional(),
                /** Nulo com impedimento pelo sublimite (IBS fora do DAS). */
                pIBSSN: decimal.nullish(),
                pCBSSN: decimal.nullish(),
                motivo: z.string().optional(),
              })
              .loose(),
          )
          .optional(),
      })
      .loose()
      .optional(),
    objetos: z.array(objetoSimplesSchema),
    total: z
      .object({
        vRBSNtot: decimal,
        vIBSSNtot: decimal.optional(),
        vCBSSNtot: decimal.optional(),
        totalIs: decimal.optional(),
        totalTributos: decimal.optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

export type ResultadoSimplesNacional = z.infer<typeof resultadoSimplesNacionalSchema>;

// ---------- Cliente ----------

export function criarClienteSimplesNacional(config: ConfigMotores, fetchImpl?: typeof fetch) {
  const base = config.simplesNacionalUrl;
  const get = <T>(caminho: string, schema: z.ZodType<T>) =>
    chamarMotor({ motor: "simples-nacional", url: `${base}${caminho}`, schema, timeoutMs: config.timeoutMs, fetchImpl });

  return {
    versao: () => get("/versao", versaoSimplesNacionalSchema),
    atividades: (data: string) =>
      get(`/calculadora/simples-nacional/atividades?${query({ data: dataIso.parse(data) })}`, z.array(atividadeSimplesSchema)),
    calcular: (operacao: OperacaoSimplesNacional) =>
      chamarMotor({
        motor: "simples-nacional",
        url: `${base}/calculadora/observabilidade/simples-nacional/nao-assistido`,
        corpo: operacaoSimplesNacionalSchema.parse(operacao),
        schema: resultadoSimplesNacionalSchema,
        timeoutMs: config.timeoutMs,
        fetchImpl,
      }),
  };
}

export type ClienteSimplesNacional = ReturnType<typeof criarClienteSimplesNacional>;
