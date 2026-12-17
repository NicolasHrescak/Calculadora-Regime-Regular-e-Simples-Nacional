import { tratar } from "@/server/api";
import { servicos } from "@/server/servicos";

/**
 * Simula uma venda nos três cenários (Simples com tudo no DAS, Simples com IBS/CBS por fora e
 * Regime Regular), com os motores oficiais. Corpo: ver src/server/simulacao/entrada.ts.
 */
export async function POST(request: Request) {
  return tratar(async () => {
    let corpo: unknown;
    try {
      corpo = await request.json();
    } catch {
      return Response.json(
        { erro: { codigo: "parametros-invalidos", mensagem: "Envie os dados da simulação em JSON." } },
        { status: 400 },
      );
    }
    return servicos().simular(corpo);
  }, { request, tipo: "simulacao" });
}
