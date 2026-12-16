/**
 * Cache em memória com validade (TTL) e limite de tamanho (descarta o usado há mais tempo).
 *
 * Guarda a Promise, não o valor: chamadas simultâneas com a mesma chave esperam a mesma carga,
 * e o motor é consultado uma vez só. Uma carga que falha sai do cache na hora, para a próxima
 * chamada tentar de novo.
 *
 * O simulador roda num único processo, então um cache no processo basta. Com várias instâncias,
 * cada uma terá o seu (aceitável para dados de referência como UFs, NCM e atividades).
 */
export interface Cache<T> {
  obter(chave: string, carregar: () => Promise<T>): Promise<T>;
  limpar(): void;
  readonly tamanho: number;
}

export interface OpcoesCache {
  ttlMs: number;
  maxEntradas?: number;
  /** Relógio injetável, para testes. */
  agora?: () => number;
}

interface Entrada<T> {
  valor: Promise<T>;
  expiraEm: number;
}

export function criarCache<T>({ ttlMs, maxEntradas = 200, agora = Date.now }: OpcoesCache): Cache<T> {
  const entradas = new Map<string, Entrada<T>>();

  return {
    obter(chave, carregar) {
      const atual = entradas.get(chave);
      if (atual && atual.expiraEm > agora()) {
        // Reinsere para marcar como usada recentemente.
        entradas.delete(chave);
        entradas.set(chave, atual);
        return atual.valor;
      }

      const entrada: Entrada<T> = { valor: carregar(), expiraEm: agora() + ttlMs };
      entradas.delete(chave);
      entradas.set(chave, entrada);
      entrada.valor.catch(() => {
        if (entradas.get(chave) === entrada) entradas.delete(chave);
      });

      while (entradas.size > maxEntradas) {
        const maisAntiga = entradas.keys().next().value;
        if (maisAntiga === undefined) break;
        entradas.delete(maisAntiga);
      }
      return entrada.valor;
    },
    limpar() {
      entradas.clear();
    },
    get tamanho() {
      return entradas.size;
    },
  };
}

const HORA = 60 * 60 * 1000;
export const TTL = { referencia: 12 * HORA, status: 15 * 1000 } as const;
