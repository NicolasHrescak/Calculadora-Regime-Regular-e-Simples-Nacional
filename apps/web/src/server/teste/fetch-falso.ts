/** fetch falso para testes: responde por trecho de URL e registra as chamadas. */

export interface RespostaFalsa {
  status?: number;
  corpo?: unknown;
  /** Corpo cru (texto), para simular respostas que não são JSON. */
  texto?: string;
}

export interface ChamadaRegistrada {
  url: string;
  metodo: string;
  corpo?: unknown;
}

export function criarFetchFalso(rotas: Record<string, RespostaFalsa | (() => never)>) {
  const chamadas: ChamadaRegistrada[] = [];

  const fetchFalso = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = String(entrada);
    chamadas.push({
      url,
      metodo: init?.method ?? "GET",
      corpo: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });
    const chave = Object.keys(rotas)
      .filter((trecho) => url.includes(trecho))
      .sort((a, b) => b.length - a.length)[0];
    if (chave === undefined) throw new TypeError(`fetch failed: rota não simulada ${url}`);
    const rota = rotas[chave];
    if (typeof rota === "function") return rota();
    const texto = rota.texto ?? (rota.corpo === undefined ? "" : JSON.stringify(rota.corpo));
    return new Response(texto, { status: rota.status ?? 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;

  return { fetch: fetchFalso, chamadas };
}
