import { describe, expect, it } from "vitest";
import { formatarData, formatarDecimal, formatarPercentual, formatarReais, lerDinheiro, lerPercentual } from "./formato";

describe("formatação pt-BR", () => {
  it("formata reais com milhar e centavos", () => {
    expect(formatarReais("1234.5")).toBe("R$ 1.234,50");
    expect(formatarReais("0.13")).toBe("R$ 0,13");
    expect(formatarReais("1000000")).toBe("R$ 1.000.000,00");
    expect(formatarReais("-93.26")).toBe("R$ -93,26");
  });

  it("formata percentual e data", () => {
    expect(formatarPercentual("10.5")).toBe("10,50%");
    expect(formatarPercentual("1.1612", 4)).toBe("1,1612%");
    expect(formatarDecimal("7.575", 2)).toBe("7,57"); // corta, não arredonda: o BFF já manda arredondado
    expect(formatarData("2027-03-15")).toBe("15/03/2027");
  });

  it("lê valores digitados", () => {
    expect(lerDinheiro("1.000,50")).toBe("1000.50");
    expect(lerDinheiro("R$ 720.000,00")).toBe("720000.00");
    expect(lerDinheiro("1000.5")).toBe("1000.5");
    expect(lerDinheiro("abc")).toBeUndefined();
    expect(lerDinheiro("")).toBeUndefined();
    expect(lerPercentual("1,1612")).toBe("1.1612");
    expect(lerPercentual("10%")).toBe("10");
    expect(lerPercentual("x")).toBeUndefined();
  });
});
