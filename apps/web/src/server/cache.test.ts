import { describe, expect, it, vi } from "vitest";
import { criarCache } from "./cache";

describe("criarCache", () => {
  it("carrega uma vez e reaproveita dentro da validade", async () => {
    const cache = criarCache<number>({ ttlMs: 1000 });
    const carregar = vi.fn(async () => 42);
    expect(await cache.obter("a", carregar)).toBe(42);
    expect(await cache.obter("a", carregar)).toBe(42);
    expect(carregar).toHaveBeenCalledTimes(1);
  });

  it("junta chamadas simultâneas numa carga só", async () => {
    const cache = criarCache<number>({ ttlMs: 1000 });
    const carregar = vi.fn(() => new Promise<number>((resolve) => setTimeout(() => resolve(7), 5)));
    const [a, b] = await Promise.all([cache.obter("k", carregar), cache.obter("k", carregar)]);
    expect([a, b]).toEqual([7, 7]);
    expect(carregar).toHaveBeenCalledTimes(1);
  });

  it("recarrega depois de expirar", async () => {
    let agora = 0;
    const cache = criarCache<number>({ ttlMs: 100, agora: () => agora });
    const carregar = vi.fn(async () => agora);
    await cache.obter("a", carregar);
    agora = 150;
    expect(await cache.obter("a", carregar)).toBe(150);
    expect(carregar).toHaveBeenCalledTimes(2);
  });

  it("não guarda falhas", async () => {
    const cache = criarCache<number>({ ttlMs: 1000 });
    await expect(cache.obter("a", async () => Promise.reject(new Error("fora do ar")))).rejects.toThrow("fora do ar");
    await Promise.resolve();
    expect(await cache.obter("a", async () => 1)).toBe(1);
  });

  it("descarta a entrada usada há mais tempo quando passa do limite", async () => {
    const cache = criarCache<string>({ ttlMs: 1000, maxEntradas: 2 });
    await cache.obter("a", async () => "a");
    await cache.obter("b", async () => "b");
    await cache.obter("a", async () => "a"); // "a" passa a ser a mais recente
    await cache.obter("c", async () => "c"); // descarta "b"
    expect(cache.tamanho).toBe(2);
    const recarregar = vi.fn(async () => "b2");
    expect(await cache.obter("b", recarregar)).toBe("b2");
    expect(recarregar).toHaveBeenCalledTimes(1);
  });
});
