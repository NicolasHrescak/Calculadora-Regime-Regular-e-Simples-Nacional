import { z } from "zod";
import { lerParametros, parametrosData, tratar } from "@/server/api";
import { semHtml } from "@/server/busca/texto";
import { formatarNcm } from "@/server/busca/ncm";
import { hoje, servicos } from "@/server/servicos";

/**
 * Consulta oficial de um NCM na data (padrão: hoje): descrição completa e sujeição ao Imposto
 * Seletivo. Usada quando o usuário escolhe o produto no simulador.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/ncm/[codigo]">) {
  return tratar(async () => {
    const { codigo } = z
      .object({ codigo: z.string().transform((c) => c.replace(/\D/g, "")).pipe(z.string().regex(/^\d{8}$/, "O NCM tem 8 dígitos.")) })
      .parse(await ctx.params);
    const data = lerParametros(request, parametrosData).data ?? hoje();
    const ncm = await servicos().consultarNcm(codigo, data);
    const niveis = [ncm.capitulo, ncm.posicao, ncm.subposicao, ncm.item].filter((t): t is string => Boolean(t)).map(semHtml);
    return {
      codigo,
      codigoFormatado: formatarNcm(codigo),
      descricao: semHtml(ncm.subitem ?? ncm.item ?? ncm.subposicao ?? ncm.posicao ?? ""),
      contexto: niveis,
      impostoSeletivo: ncm.tributadoPeloImpostoSeletivo,
    };
  }, { request, tipo: "consulta" });
}
