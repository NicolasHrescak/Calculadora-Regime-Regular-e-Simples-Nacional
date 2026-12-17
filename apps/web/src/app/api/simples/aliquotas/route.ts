import { z } from "zod";
import { anoSimulacao, lerParametros, tratar, valorEmReais } from "@/server/api";
import { calcularAliquotasSimples, linhaParaMotor, rbt12Proporcional } from "@/server/regras/simples/aliquota-efetiva";

const parametros = z
  .object({
    ano: anoSimulacao,
    /** Receita bruta dos últimos 12 meses. */
    rbt12: valorEmReais.optional(),
    /** Empresa com menos de 12 meses: receita do período e número de meses. */
    receitaPeriodo: valorEmReais.optional(),
    meses: z.coerce.number().int().optional(),
    /** Folha de salários dos últimos 12 meses, para o Fator R. */
    folha12: valorEmReais.optional(),
  })
  .refine((p) => p.rbt12 !== undefined || (p.receitaPeriodo !== undefined && p.meses !== undefined), {
    message: "Informe a receita dos últimos 12 meses (rbt12) ou a receita do período e os meses de atividade.",
    path: ["rbt12"],
  });

/**
 * Alíquotas efetivas do Simples Nacional calculadas a partir da receita (modo automático).
 * GET /api/simples/aliquotas?rbt12=720000&ano=2027&folha12=200000
 * GET /api/simples/aliquotas?receitaPeriodo=150000&meses=3&ano=2027
 */
export async function GET(request: Request) {
  return tratar(async () => {
    const p = lerParametros(request, parametros);
    const rbt12 = p.rbt12 ?? rbt12Proporcional(p.receitaPeriodo!, p.meses!);
    const resultado = calcularAliquotasSimples({ rbt12, ano: p.ano, folha12: p.folha12 });
    return { ...resultado, rbt12Proporcional: p.rbt12 === undefined, linhaMotor: linhaParaMotor(resultado) };
  }, { request, tipo: "consulta" });
}
