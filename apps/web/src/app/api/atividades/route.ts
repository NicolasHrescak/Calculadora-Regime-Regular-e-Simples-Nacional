import { lerParametros, parametrosData, tratar } from "@/server/api";
import { hoje, servicos } from "@/server/servicos";

/** Atividades do Simples Nacional vigentes na data (padrão: hoje), com anexo e Fator R. */
export async function GET(request: Request) {
  return tratar(async () => {
    const data = lerParametros(request, parametrosData).data ?? hoje();
    return { data, atividades: await servicos().atividades(data) };
  }, { request, tipo: "consulta" });
}
