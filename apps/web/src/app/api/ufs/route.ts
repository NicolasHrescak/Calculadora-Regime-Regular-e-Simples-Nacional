import { connection } from "next/server";
import { tratar } from "@/server/api";
import { servicos } from "@/server/servicos";

/** UFs, na ordem do código IBGE. */
export async function GET(request: Request) {
  await connection();
  return tratar(async () => ({ ufs: await servicos().ufs() }), { request, tipo: "consulta" });
}
