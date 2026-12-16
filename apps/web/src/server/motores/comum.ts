import { z } from "zod";

/**
 * Valor decimal como texto ("88.00"), como os motores devolvem. Fica como texto de propósito:
 * converter para number perderia precisão; a conversão para centavos acontece no cálculo do
 * simulador, num lugar só.
 */
export const decimal = z.string().regex(/^-?\d+(\.\d+)?$/, "esperado um decimal em texto, como 88.00");

/** Data no formato AAAA-MM-DD. */
export const dataIso = z.iso.date({ error: "Data inválida: use o formato AAAA-MM-DD." });

/** Erro de um item no cálculo com observabilidade (o resto da operação segue calculado). */
export const erroItemSchema = z
  .object({
    code: z.string(),
    title: z.string().optional(),
    detail: z.string().optional(),
    pointer: z.string().optional(),
  })
  .loose();

export type ErroItem = z.infer<typeof erroItemSchema>;

export function query(parametros: Record<string, string>): string {
  return new URLSearchParams(parametros).toString();
}
