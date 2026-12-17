import { z } from "zod";
import type { ConfigMotores } from "../config";
import { chamarMotor } from "../http";
import { dataIso, decimal, erroItemSchema, query } from "./comum";

/**
 * Cliente do motor oficial do Regime Regular (calculadora-rtc-regime-regular).
 * Base: {regimeRegularUrl}/calculadora. Contratos verificados na versão 1.7.3 (banco V0074).
 */

// ---------- Consultas (dados abertos) ----------

export const versaoRegimeRegularSchema = z
  .object({
    versaoApp: z.string(),
    versaoDb: z.string(),
    dataVersaoDb: z.string(),
    descricaoVersaoDb: z.string().optional(),
    ambiente: z.string().optional(),
  })
  .loose();

export const ufSchema = z.object({ codigo: z.number().int(), nome: z.string(), sigla: z.string().length(2) });
export const municipioSchema = z.object({ codigo: z.number().int(), nome: z.string() });

/** Hierarquia completa de um NCM. Os níveis ausentes não vêm no JSON. */
export const ncmConsultaSchema = z
  .object({
    capitulo: z.string().optional(),
    posicao: z.string().optional(),
    subposicao: z.string().optional(),
    item: z.string().optional(),
    subitem: z.string().optional(),
    temAliquotaAdRem: z.boolean(),
    temAliquotaAdValorem: z.boolean(),
    tributadoPeloImpostoSeletivo: z.boolean(),
  })
  .loose();

/** NCM vigente: só o último nível da descrição (ex.: "-- Outros"). */
export const ncmVigenteSchema = z.object({ ncm: z.string().regex(/^\d{8}$/), descricao: z.string() });
export const nbsSchema = z.object({ codigo: z.string().regex(/^\d{9}$/), descricao: z.string() });

export type Uf = z.infer<typeof ufSchema>;
export type Municipio = z.infer<typeof municipioSchema>;
export type NcmConsulta = z.infer<typeof ncmConsultaSchema>;
export type NcmVigente = z.infer<typeof ncmVigenteSchema>;
export type Nbs = z.infer<typeof nbsSchema>;

// ---------- Cálculo (POST /observabilidade/regime-geral) ----------

const aliquotasNominaisSchema = z.object({
  cbs: z.number().nonnegative(),
  ibsEstadual: z.number().nonnegative(),
  ibsMunicipal: z.number().nonnegative(),
  impostoSeletivo: z
    .object({ adValorem: z.number().nonnegative().optional(), adRem: z.number().nonnegative().optional() })
    .optional(),
});

export const operacaoRegimeRegularSchema = z.object({
  id: z.string().min(1),
  versao: z.string().min(1),
  /** Data e hora do fato gerador com fuso, ex.: 2027-03-15T10:00:00-03:00. */
  dhFatoGerador: z.iso.datetime({ offset: true }),
  /** Código IBGE do município (7 dígitos). */
  municipio: z.number().int(),
  uf: z.string().length(2),
  itens: z
    .array(
      z.object({
        numero: z.number().int().positive(),
        ncm: z.string().regex(/^\d{8}$/).optional(),
        nbs: z.string().regex(/^\d{9}$/).optional(),
        cst: z.string().regex(/^\d{3}$/),
        cClassTrib: z.string().regex(/^\d{6}$/),
        baseCalculo: z.number().nonnegative().optional(),
        quantidade: z.number().nonnegative().optional(),
        unidade: z.string().optional(),
        impostoSeletivo: z
          .object({
            cst: z.string(),
            cClassTrib: z.string(),
            baseCalculo: z.number().nonnegative(),
            quantidade: z.number().nonnegative().optional(),
            unidade: z.string().optional(),
            impostoInformado: z.number().nonnegative().optional(),
          })
          .optional(),
        /** Obrigatórias a partir de 2027: o banco oficial só tem alíquotas de referência de 2026. */
        aliquotasNominais: aliquotasNominaisSchema,
      }),
    )
    .min(1),
});

export type OperacaoRegimeRegular = z.infer<typeof operacaoRegimeRegularSchema>;

const gIBSCBSSchema = z
  .object({
    vBC: decimal,
    gIBSUF: z.object({ pIBSUF: decimal, vIBSUF: decimal }).loose(),
    gIBSMun: z.object({ pIBSMun: decimal, vIBSMun: decimal }).loose(),
    vIBS: decimal,
    gCBS: z.object({ pCBS: decimal, vCBS: decimal }).loose(),
  })
  .loose();

const objetoRegimeRegularSchema = z
  .object({
    nObj: z.number().int(),
    /** Ex.: CALCULO_SIMULADO; INCONSISTENCIA_ENTRADA quando o item tem erro. */
    estadoItem: z.string(),
    erros: z.array(erroItemSchema).optional(),
    tribCalc: z
      .object({
        IBSCBS: z
          .object({
            CST: z.string(),
            cClassTrib: z.string(),
            gIBSCBS: gIBSCBSSchema.optional(),
            memoriaCalculo: z.record(z.string(), z.string()).optional(),
          })
          .loose()
          .optional(),
        IS: z
          .object({ vBCIS: decimal.optional(), pIS: decimal.optional(), vIS: decimal, memoriaCalculo: z.string().optional() })
          .loose()
          .optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

export const resultadoRegimeRegularSchema = z
  .object({
    objetos: z.array(objetoRegimeRegularSchema),
    /** Ausente quando nenhum item pôde ser calculado. */
    total: z
      .object({
        tribCalc: z
          .object({
            IBSCBSTot: z
              .object({
                vBCIBSCBS: decimal,
                gIBS: z.object({ vIBS: decimal }).loose(),
                gCBS: z.object({ vCBS: decimal }).loose(),
              })
              .loose()
              .optional(),
            ISTot: z.object({ vIS: decimal }).loose().optional(),
          })
          .loose(),
      })
      .loose()
      .optional(),
  })
  .loose();

export type ResultadoRegimeRegular = z.infer<typeof resultadoRegimeRegularSchema>;

// ---------- Cliente ----------

export function criarClienteRegimeRegular(config: ConfigMotores, fetchImpl?: typeof fetch) {
  const base = `${config.regimeRegularUrl}/calculadora`;
  const get = <T>(caminho: string, schema: z.ZodType<T>) =>
    chamarMotor({ motor: "regime-regular", url: `${base}${caminho}`, schema, timeoutMs: config.timeoutMs, fetchImpl });

  return {
    versao: () => get("/dados-abertos/versao", versaoRegimeRegularSchema),
    ufs: () => get("/dados-abertos/ufs", z.array(ufSchema)),
    municipios: (siglaUf: string) =>
      get(`/dados-abertos/ufs/municipios?${query({ siglaUf })}`, z.array(municipioSchema)),
    consultarNcm: (ncm: string, data: string) =>
      get(`/dados-abertos/ncm?${query({ ncm, data: dataIso.parse(data) })}`, ncmConsultaSchema),
    ncmVigentes: (data: string) =>
      get(`/dados-abertos/ncm/vigentes?${query({ data: dataIso.parse(data) })}`, z.array(ncmVigenteSchema)),
    nbsVigentes: (data: string) =>
      get(`/dados-abertos/nbs/lista?${query({ data: dataIso.parse(data) })}`, z.array(nbsSchema)),
    calcular: (operacao: OperacaoRegimeRegular) =>
      chamarMotor({
        motor: "regime-regular",
        url: `${base}/observabilidade/regime-geral`,
        corpo: operacaoRegimeRegularSchema.parse(operacao),
        schema: resultadoRegimeRegularSchema,
        timeoutMs: config.timeoutMs,
        fetchImpl,
      }),
  };
}

export type ClienteRegimeRegular = ReturnType<typeof criarClienteRegimeRegular>;
