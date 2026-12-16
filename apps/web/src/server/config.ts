/**
 * Configuração dos motores oficiais, lida das variáveis de ambiente em tempo de execução.
 * Os padrões servem ao desenvolvimento local (docker-compose.dev.yml publica as APIs em 127.0.0.1).
 */

export interface ConfigMotores {
  /** Base da API do Regime Regular, até o contexto `/api` (sem barra final). */
  regimeRegularUrl: string;
  /** Base da API do Simples Nacional, até o contexto `/api` (sem barra final). */
  simplesNacionalUrl: string;
  /** Tempo máximo de cada chamada a um motor, em milissegundos. */
  timeoutMs: number;
}

const PADRAO: ConfigMotores = {
  regimeRegularUrl: "http://127.0.0.1:8080/api",
  simplesNacionalUrl: "http://127.0.0.1:8082/api",
  timeoutMs: 15_000,
};

export function lerConfigMotores(env: Record<string, string | undefined> = process.env): ConfigMotores {
  const timeout = Number(env.MOTOR_TIMEOUT_MS);
  return {
    regimeRegularUrl: semBarraFinal(env.MOTOR_REGIME_REGULAR_URL || PADRAO.regimeRegularUrl),
    simplesNacionalUrl: semBarraFinal(env.MOTOR_SIMPLES_NACIONAL_URL || PADRAO.simplesNacionalUrl),
    timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : PADRAO.timeoutMs,
  };
}

function semBarraFinal(url: string): string {
  return url.replace(/\/+$/, "");
}
