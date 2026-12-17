import { z } from "zod";
import { siglaUf, tratar } from "@/server/api";
import { servicos } from "@/server/servicos";

/** Municípios de uma UF, com o código IBGE usado no cálculo. */
export async function GET(request: Request, ctx: RouteContext<"/api/ufs/[uf]/municipios">) {
  return tratar(async () => {
    const { uf } = z.object({ uf: siglaUf }).parse(await ctx.params);
    return { uf, municipios: await servicos().municipios(uf) };
  }, { request, tipo: "consulta" });
}
