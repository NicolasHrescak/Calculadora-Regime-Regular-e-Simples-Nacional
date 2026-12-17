import { singleton } from "./singleton";

/**
 * Limite de uso por IP (balde de fichas), em memória.
 *
 * Cada IP tem um balde por tipo de rota, que se enche continuamente até a capacidade. Cada pedido
 * gasta uma ficha; sem fichas, o pedido é recusado (HTTP 429) com o tempo até a próxima ficha.
 *
 * O IP vem do cabeçalho X-Forwarded-For. Em produção, o Caddy (docker-compose.prod.yml) reescreve
 * esse cabeçalho com o IP real do cliente e o app não fica exposto diretamente. Sem o Caddy na
 * frente, o cliente pode falsificar o cabeçalho e o limite deixa de valer.
 *
 * Um processo, um contador: com várias instâncias, cada uma conta à parte (aceitável no MVP).
 */

export type TipoLimite = "simulacao" | "busca" | "consulta";

/** Pedidos por minuto, por IP. */
export const LIMITES: Record<TipoLimite, number> = {
  /** Cada simulação chama os dois motores. Uma pessoa não faz mais que algumas por minuto. */
  simulacao: 20,
  /** A busca acompanha a digitação (com espera entre teclas) e se refaz enquanto o índice é montado. */
  busca: 120,
  /** UFs, municípios, atividades, alíquotas, consulta de NCM. */
  consulta: 120,
};

export interface ResultadoLimite {
  permitido: boolean;
  limite: number;
  restante: number;
  /** Milissegundos até haver ficha de novo (0 se permitido). */
  esperarMs: number;
}

interface Balde {
  fichas: number;
  atualizadoEm: number;
}

export interface OpcoesLimitador {
  porMinuto: number;
  agora?: () => number;
  /** Acima disso, baldes cheios (inativos) são descartados. */
  maxBaldes?: number;
}

export function criarLimitador({ porMinuto, agora = Date.now, maxBaldes = 10_000 }: OpcoesLimitador) {
  const baldes = new Map<string, Balde>();
  const porMs = porMinuto / 60_000;

  function limpar(instante: number) {
    for (const [chave, balde] of baldes) {
      if (balde.fichas + (instante - balde.atualizadoEm) * porMs >= porMinuto) baldes.delete(chave);
    }
  }

  return {
    consumir(chave: string): ResultadoLimite {
      const instante = agora();
      const anterior = baldes.get(chave);
      const fichas = anterior
        ? Math.min(porMinuto, anterior.fichas + (instante - anterior.atualizadoEm) * porMs)
        : porMinuto;

      if (fichas < 1) {
        baldes.set(chave, { fichas, atualizadoEm: instante });
        return { permitido: false, limite: porMinuto, restante: 0, esperarMs: Math.ceil((1 - fichas) / porMs) };
      }
      baldes.set(chave, { fichas: fichas - 1, atualizadoEm: instante });
      if (baldes.size > maxBaldes) limpar(instante);
      return { permitido: true, limite: porMinuto, restante: Math.floor(fichas - 1), esperarMs: 0 };
    },
    get tamanho() {
      return baldes.size;
    },
  };
}

/** IP do cliente: a última entrada do X-Forwarded-For (a do proxy mais próximo, o Caddy). */
export function ipDoCliente(request: Request): string {
  const encaminhado = request.headers.get("x-forwarded-for");
  const ultimo = encaminhado?.split(",").at(-1)?.trim();
  return ultimo || request.headers.get("x-real-ip")?.trim() || "desconhecido";
}

const limitadores = () =>
  singleton("limitadores", () => ({
    simulacao: criarLimitador({ porMinuto: LIMITES.simulacao }),
    busca: criarLimitador({ porMinuto: LIMITES.busca }),
    consulta: criarLimitador({ porMinuto: LIMITES.consulta }),
  }));

/** Desligado com LIMITE_DE_USO=desligado (ex.: testes de carga internos). */
export function verificarLimite(request: Request, tipo: TipoLimite): ResultadoLimite | undefined {
  if (process.env.LIMITE_DE_USO === "desligado") return undefined;
  return limitadores()[tipo].consumir(ipDoCliente(request));
}
