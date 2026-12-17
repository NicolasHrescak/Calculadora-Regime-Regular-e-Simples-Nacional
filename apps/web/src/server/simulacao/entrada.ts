import { z } from "zod";
import { aliquotasEfetivasSchema } from "../motores/simples-nacional";

/**
 * Entrada da simulação (POST /api/simular): o que o formulário de 3 passos envia.
 * Valores em reais como texto ("1000.00" ou "1.000,00"), para não perder precisão.
 */

const reais = z
  .string({ error: "Informe um valor em reais." })
  .trim()
  .transform((v) => (v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v))
  .pipe(z.string().regex(/^\d{1,13}(\.\d{1,2})?$/, "Valor inválido: use números, como 1000 ou 1.000,50."));

const reaisPositivo = reais.refine((v) => Number(v) > 0, "O valor precisa ser maior que zero.");

const percentual = z.coerce
  .number({ error: "Informe a alíquota em %." })
  .min(0, "A alíquota não pode ser negativa.")
  .max(100, "Alíquota acima de 100%.");

export const entradaSimulacaoSchema = z
  .object({
    empresa: z.object({
      /** Regime em que a empresa está hoje (muda só os textos do resultado). */
      regimeAtual: z.enum(["simples", "regular"]),
      /** Código da atividade do Simples Nacional (cAtivSN), da lista oficial. */
      atividade: z.string().regex(/^\d{2}$/, "Escolha a atividade da empresa."),
      aliquotasSimples: z.discriminatedUnion("modo", [
        z.object({
          modo: z.literal("automatico"),
          /** Receita bruta dos últimos 12 meses. */
          rbt12: reaisPositivo,
          /** Folha de salários dos últimos 12 meses (obrigatória para atividades com Fator R). */
          folha12: reais.optional(),
        }),
        z.object({
          modo: z.literal("informado"),
          /** Linha de alíquotas do PGDAS-D, no formato do motor oficial. */
          linha: aliquotasEfetivasSchema,
        }),
      ]),
    }),
    operacao: z
      .object({
        tipo: z.enum(["produto", "servico"]),
        /** NCM (8 dígitos) para produto; NBS (9 dígitos) para serviço. Pontos são ignorados. */
        codigo: z.string().transform((c) => c.replace(/\D/g, "")),
        valor: reaisPositivo,
        /** Modo avançado: classificação tributária e CST do IBS/CBS (padrão: tributação integral). */
        cClassTrib: z.string().regex(/^\d{6}$/).default("000001"),
        cst: z.string().regex(/^\d{3}$/).default("000"),
        /** Alíquota ad valorem do Imposto Seletivo, em %, se o usuário souber (não definida em lei). */
        aliquotaImpostoSeletivo: percentual.optional(),
      })
      .refine((o) => (o.tipo === "produto" ? /^\d{8}$/.test(o.codigo) : /^\d{9}$/.test(o.codigo)), {
        message: "Escolha o produto (NCM, 8 dígitos) ou o serviço (NBS, 9 dígitos).",
        path: ["codigo"],
      }),
    /** Local da operação: UF e município (código IBGE) de destino, onde o IBS é devido. */
    local: z.object({
      uf: z.string().regex(/^[A-Za-z]{2}$/, "Escolha a UF.").transform((u) => u.toUpperCase()),
      municipio: z.coerce.number().int().min(1000000, "Escolha o município.").max(9999999, "Escolha o município."),
    }),
    /** Data da operação: de 2027 (CBS e IBS no Simples) a 2033 (fim da transição). */
    data: z.iso
      .date({ error: "Data inválida: use o formato AAAA-MM-DD." })
      .refine((d) => d >= "2027-01-01" && d <= "2033-12-31", "Escolha uma data de 2027 a 2033."),
    /** Modo avançado: alíquotas do Regime Regular no lugar das de referência do simulador. */
    aliquotasRegimeRegular: z
      .object({ cbs: percentual, ibsEstadual: percentual, ibsMunicipal: percentual })
      .optional(),
  })
  .strict();

export type EntradaSimulacao = z.input<typeof entradaSimulacaoSchema>;
export type EntradaValidada = z.output<typeof entradaSimulacaoSchema>;
