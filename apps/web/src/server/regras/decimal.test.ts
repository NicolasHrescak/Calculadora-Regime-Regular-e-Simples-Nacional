import { describe, expect, it } from "vitest";
import { dec } from "./decimal";

describe("Decimal", () => {
  it("evita o erro de ponto flutuante do JavaScript", () => {
    expect((1.005).toFixed(2)).toBe("1.00"); // o problema: 1,005 vira 1,00499999...
    expect(dec("1.005").fixo(2)).toBe("1.01");
    expect(dec("18.125").vezes("0.2").dividido("100").fixo(4)).toBe("0.0363");
  });

  it("arredonda meio para cima, inclusive negativos", () => {
    expect(dec("1.23445").fixo(4)).toBe("1.2345");
    expect(dec("1.23444").fixo(4)).toBe("1.2344");
    expect(dec("-0.005").fixo(2)).toBe("-0.01");
    expect(dec("2.5").fixo(0)).toBe("3");
  });

  it("faz as quatro operações", () => {
    expect(dec("720000").vezes("9.50").menos(dec("13860").vezes(100)).dividido("720000").fixo(6)).toBe("7.575000");
    expect(dec("0.1").dividido("9.1").fixo(8)).toBe("0.01098901");
    expect(dec("10").mais("0.05").menos("0.05").toString()).toBe("10");
  });

  it("aceita number e recusa texto inválido", () => {
    expect(dec(0.1).mais(0.2).fixo(2)).toBe("0.30");
    expect(() => dec("1,5")).toThrow();
    expect(() => dec("1").dividido(0)).toThrow("Divisão por zero");
  });

  it("compara", () => {
    expect(dec("3600000.01").maiorQue("3600000")).toBe(true);
    expect(dec("5").menorOuIgual("5.00")).toBe(true);
    expect(dec("0").ehZero()).toBe(true);
  });
});
