import { z } from "zod";
import { anoSimulacao, lerParametros, tratar } from "@/server/api";
import { aliquotasDoAno, IMPOSTO_SELETIVO } from "@/server/regras/aliquotas-referencia";

const parametros = z.object({ ano: anoSimulacao.optional() });

/**
 * Alíquotas de CBS e IBS do Regime Regular por ano, com a situação de cada valor
 * (oficial, publicada ou estimativa) e a fonte. Sem "ano", devolve 2026 a 2033.
 */
export async function GET(request: Request) {
  return tratar(async () => {
    const { ano } = lerParametros(request, parametros);
    const anos = ano ? [ano] : [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033];
    return { aliquotas: anos.map(aliquotasDoAno), impostoSeletivo: IMPOSTO_SELETIVO };
  }, { request, tipo: "consulta" });
}
