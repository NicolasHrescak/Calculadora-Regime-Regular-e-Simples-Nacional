import { connection } from "next/server";

/**
 * Responsável pelo simulador (controlador dos dados, na LGPD), lido das variáveis de ambiente
 * RESPONSAVEL_NOME e RESPONSAVEL_CONTATO na hora do pedido. Use dentro de <Suspense>.
 */
export async function Responsavel({ campo }: { campo: "nome" | "contato" }) {
  await connection();
  const valor = campo === "nome" ? process.env.RESPONSAVEL_NOME : process.env.RESPONSAVEL_CONTATO;
  return valor?.trim() ? <strong>{valor.trim()}</strong> : <em>(a definir antes da publicação)</em>;
}
