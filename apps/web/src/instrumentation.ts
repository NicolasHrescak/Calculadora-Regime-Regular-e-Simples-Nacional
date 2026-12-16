/**
 * Executado uma vez quando o servidor Next.js sobe: prepara o índice de busca de NCM do mês atual
 * em segundo plano (sem atrasar a subida). Desligue com AQUECER_INDICES=false.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.AQUECER_INDICES === "false") return;

  const { servicos } = await import("./server/servicos");
  void servicos().aquecer();
}
