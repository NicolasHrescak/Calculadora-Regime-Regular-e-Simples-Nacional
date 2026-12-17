import { lerParametros, parametrosBusca, tratar } from "@/server/api";
import { hoje, servicos } from "@/server/servicos";

/**
 * Busca de serviços (NBS) por descrição ou código.
 * GET /api/nbs?q=consultoria&data=2027-03-15&limite=20
 */
export async function GET(request: Request) {
  return tratar(async () => {
    const { q, data, limite } = lerParametros(request, parametrosBusca);
    return servicos().buscarNbs(q, data ?? hoje(), limite);
  }, { request, tipo: "busca" });
}
