import { lerParametros, parametrosBusca, tratar } from "@/server/api";
import { hoje, servicos } from "@/server/servicos";

/**
 * Busca de produtos (NCM) por descrição ou código.
 * GET /api/ncm?q=camiseta&data=2027-03-15&limite=20
 */
export async function GET(request: Request) {
  return tratar(async () => {
    const { q, data, limite } = lerParametros(request, parametrosBusca);
    return servicos().buscarNcm(q, data ?? hoje(), limite);
  }, { request, tipo: "busca" });
}
