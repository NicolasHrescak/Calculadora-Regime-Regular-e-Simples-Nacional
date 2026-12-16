import { describe, expect, it } from "vitest";
import { operacaoRegimeRegularSchema } from "../motores/regime-regular";
import operacao from "../motores/__fixtures__/operacao-regime-regular.json";
import { aliquotasDoAno, aliquotasNominais, IMPOSTO_SELETIVO } from "./aliquotas-referencia";
import { dec } from "./decimal";

describe("alíquotas de referência do Regime Regular", () => {
  it("2026: valores do banco oficial", () => {
    expect(aliquotasDoAno(2026)).toMatchObject({ cbs: "0.90", ibsEstadual: "0.10", ibsMunicipal: "0.00", situacao: "oficial" });
  });

  it("2027: CBS de 10,5% cobrada a 10,4% + IBS de 0,1% (Resolução do Senado 61/2026)", () => {
    expect(aliquotasDoAno(2027)).toMatchObject({ cbs: "10.40", ibsEstadual: "0.05", ibsMunicipal: "0.05", situacao: "publicada" });
    expect(aliquotasDoAno(2027).fonte).toContain("61/2026");
  });

  it("2028 em diante é estimativa", () => {
    for (const ano of [2028, 2029, 2032, 2033, 2040]) expect(aliquotasDoAno(ano).situacao).toBe("estimativa");
  });

  it("IBS cresce na transição e fica cheio em 2033", () => {
    const ibs = (ano: number) => {
      const a = aliquotasDoAno(ano);
      return dec(a.ibsEstadual).mais(a.ibsMunicipal).fixo(2);
    };
    expect([2029, 2030, 2031, 2032, 2033].map(ibs)).toEqual(["1.77", "3.54", "5.31", "7.08", "17.70"]);
    expect(aliquotasDoAno(2033)).toMatchObject({ ibsEstadual: "15.05", ibsMunicipal: "2.65" });
  });

  it("recusa anos antes de 2026", () => {
    expect(() => aliquotasDoAno(2025)).toThrow(RangeError);
  });

  it("vira aliquotasNominais aceitas pelo contrato do motor", () => {
    const comAliquotas = structuredClone(operacao);
    comAliquotas.itens[0].aliquotasNominais = aliquotasNominais(2027);
    expect(operacaoRegimeRegularSchema.parse(comAliquotas).itens[0].aliquotasNominais).toEqual({
      cbs: 10.4,
      ibsEstadual: 0.05,
      ibsMunicipal: 0.05,
    });
  });

  it("Imposto Seletivo: sem alíquota definida em lei", () => {
    expect(IMPOSTO_SELETIVO.aliquotasDefinidasEmLei).toBe(false);
  });
});
