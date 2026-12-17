import { connection } from "next/server";
import { tratar } from "@/server/api";
import { servicos } from "@/server/servicos";

/** Situação dos motores oficiais (versões) e do índice de busca de NCM. */
export async function GET(request: Request) {
  await connection();
  return tratar(() => servicos().status(), { request, tipo: "consulta" });
}
