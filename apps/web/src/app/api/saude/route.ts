/** Verificação de vida do servidor web (usada pelo healthcheck do Docker). Não consulta os motores. */
export function GET() {
  return Response.json({ ok: true });
}
