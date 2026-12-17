import { describe, expect, it } from "vitest";
import { GET as buscarNcm } from "@/app/api/ncm/route";
import { criarLimitador, ipDoCliente, LIMITES } from "./limite";

describe("limitador por IP", () => {
  it("permite até o limite e depois recusa, com o tempo de espera", () => {
    let agora = 0;
    const limitador = criarLimitador({ porMinuto: 3, agora: () => agora });
    expect([1, 2, 3].map(() => limitador.consumir("a").permitido)).toEqual([true, true, true]);
    const recusado = limitador.consumir("a");
    expect(recusado).toMatchObject({ permitido: false, restante: 0 });
    expect(recusado.esperarMs).toBe(20_000); // 3 por minuto = 1 ficha a cada 20 s
    agora = 20_000;
    expect(limitador.consumir("a").permitido).toBe(true);
  });

  it("conta cada IP à parte", () => {
    const limitador = criarLimitador({ porMinuto: 1, agora: () => 0 });
    expect(limitador.consumir("a").permitido).toBe(true);
    expect(limitador.consumir("a").permitido).toBe(false);
    expect(limitador.consumir("b").permitido).toBe(true);
  });

  it("descarta baldes cheios quando passa do máximo", () => {
    let agora = 0;
    const limitador = criarLimitador({ porMinuto: 10, agora: () => agora, maxBaldes: 2 });
    limitador.consumir("a");
    limitador.consumir("b");
    agora = 60_000; // os baldes de a e b se encheram de novo
    limitador.consumir("c");
    expect(limitador.tamanho).toBe(1);
  });

  it("usa a última entrada do X-Forwarded-For (a do proxy mais próximo)", () => {
    const pedido = (cabecalhos: Record<string, string>) => new Request("http://x/", { headers: cabecalhos });
    expect(ipDoCliente(pedido({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe("2.2.2.2");
    expect(ipDoCliente(pedido({ "x-forwarded-for": "3.3.3.3" }))).toBe("3.3.3.3");
    expect(ipDoCliente(pedido({ "x-real-ip": "4.4.4.4" }))).toBe("4.4.4.4");
    expect(ipDoCliente(pedido({}))).toBe("desconhecido");
  });
});

describe("limite nas rotas", () => {
  it("responde 429 com Retry-After e mensagem em português depois do limite", async () => {
    const pedido = () => new Request("http://x/api/ncm?q=a", { headers: { "x-forwarded-for": "9.9.9.9" } });
    // q=a é recusado como parâmetro inválido (400) sem chamar os motores, mas conta no limite.
    for (let i = 0; i < LIMITES.busca; i++) expect((await buscarNcm(pedido())).status).toBe(400);
    const resposta = await buscarNcm(pedido());
    expect(resposta.status).toBe(429);
    expect(Number(resposta.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await resposta.json()).erro).toMatchObject({ codigo: "limite-de-uso", mensagem: expect.stringContaining("Tente de novo") });
    // Outro IP segue normal.
    const outro = new Request("http://x/api/ncm?q=a", { headers: { "x-forwarded-for": "8.8.8.8" } });
    expect((await buscarNcm(outro)).status).toBe(400);
  });
});
