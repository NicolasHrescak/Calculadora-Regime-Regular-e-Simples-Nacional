/**
 * Um único objeto por processo, guardado em globalThis.
 *
 * O Next.js pode carregar o mesmo módulo mais de uma vez (instrumentation, rotas, recarga no
 * desenvolvimento). Sem isto, cada cópia teria o seu cache e o seu índice de busca.
 */
const REGISTRO = Symbol.for("simulador-rtc.singletons");

type Registro = Map<string, unknown>;

export function singleton<T>(nome: string, criar: () => T): T {
  const global = globalThis as typeof globalThis & { [REGISTRO]?: Registro };
  const registro = (global[REGISTRO] ??= new Map());
  if (!registro.has(nome)) registro.set(nome, criar());
  return registro.get(nome) as T;
}
