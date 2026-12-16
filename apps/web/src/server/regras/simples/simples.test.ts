import { describe, expect, it } from "vitest";
import { aliquotasEfetivasSchema } from "../../motores/simples-nacional";
import { dec } from "../decimal";
import { ANEXOS, NUMEROS_ANEXO } from "./anexos";
import {
  calcularAliquotasSimples,
  calcularAnexo,
  encontrarFaixa,
  ErroRegra,
  linhaParaMotor,
  rbt12Proporcional,
} from "./aliquota-efetiva";
import { TABELAS_LC214 } from "./tabelas-lc214";
import { regrasDaFaixa } from "./transicao";

const soma = (valores: object) =>
  Object.values(valores).reduce((total, v) => total.mais(v), dec(0n)).fixo(2);

describe("tabelas da LC 123 (Anexos I a V)", () => {
  it.each(NUMEROS_ANEXO)("Anexo %s: cada faixa soma 100%%", (n) => {
    for (const faixa of ANEXOS[n].faixas) expect(soma(faixa.reparticao), `faixa ${faixa.numero}`).toBe("100.00");
  });

  it.each(NUMEROS_ANEXO)("Anexo %s: a alíquota efetiva é contínua da 1ª à 5ª faixa", (n) => {
    // A parcela a deduzir existe para não haver salto: no limite, as duas faixas dão o mesmo valor.
    // Confere alíquotas e parcelas a deduzir. Na 6ª faixa há queda proposital: ICMS e ISS saem do DAS.
    const faixas = ANEXOS[n].faixas;
    for (let i = 0; i < 4; i++) {
      const limite = dec(faixas[i].ate);
      const efetiva = (f: (typeof faixas)[number]) =>
        limite.vezes(f.aliquota).menos(dec(f.deduzir).vezes(100)).dividido(limite).fixo(6);
      expect(efetiva(faixas[i + 1]), `limite da faixa ${i + 1}`).toBe(efetiva(faixas[i]));
    }
  });

  it("escolhe a faixa pelo limite (inclusive)", () => {
    expect(encontrarFaixa("I", dec("180000.00")).numero).toBe(1);
    expect(encontrarFaixa("I", dec("180000.01")).numero).toBe(2);
    expect(encontrarFaixa("I", dec("4800000.00")).numero).toBe(6);
    expect(() => encontrarFaixa("I", dec("4800000.01"))).toThrow(ErroRegra);
  });
});

describe("transição da Reforma Tributária (LC 214/2025 + LC 227/2026)", () => {
  const rep = (anexo: "I" | "II" | "III" | "IV" | "V", faixa: number, ano: number) =>
    Object.fromEntries(Object.entries(regrasDaFaixa(anexo, faixa, ano).reparticao).map(([t, v]) => [t, v.fixo(2)]));

  it("2027-2028: PIS + Cofins viram CBS + IBS", () => {
    expect(rep("I", 1, 2027)).toMatchObject({ cbs: "15.33", ibs: "0.17", icms: "34.00" });
    expect(rep("III", 1, 2028)).toMatchObject({ cbs: "15.43", ibs: "0.17", iss: "33.50" });
    expect(rep("I", 1, 2027).pis).toBeUndefined();
  });

  it.each(NUMEROS_ANEXO)("Anexo %s, faixas 1 a 5 de 2027: CBS + IBS = PIS + Cofins da LC 123, demais tributos iguais", (n) => {
    for (let f = 1; f <= 5; f++) {
      const lc123 = ANEXOS[n].faixas[f - 1].reparticao;
      const lc214 = regrasDaFaixa(n, f, 2027).reparticao;
      expect(lc214.cbs!.mais(lc214.ibs!).fixo(2), `faixa ${f}`).toBe(dec(lc123.pis!).mais(lc123.cofins!).fixo(2));
      for (const t of ["irpj", "csll", "cpp", "ipi", "icms", "iss"] as const) {
        expect(lc214[t]?.fixo(2), `faixa ${f}, ${t}`).toBe(lc123[t] === undefined ? undefined : dec(lc123[t]).fixo(2));
      }
    }
  });

  it("até 2026 vale a LC 123, sem CBS/IBS", () => {
    const r = regrasDaFaixa("I", 1, 2026);
    expect(r.cbsIbsNoDas).toBe(false);
    expect(r.reparticao.cbs).toBeUndefined();
    expect(r.fonte).toContain("LC 123");
  });

  it("2029 a 2033: ICMS e ISS passam ao IBS; a CBS fica com todo o antigo PIS + Cofins", () => {
    const icms = (ano: number) => rep("I", 1, ano).icms;
    expect([2028, 2029, 2030, 2031, 2032, 2033].map(icms)).toEqual(["34.00", "30.60", "27.20", "23.80", "20.40", undefined]);
    expect(rep("I", 1, 2029)).toMatchObject({ cbs: "15.50", ibs: "3.40" });
    expect(rep("I", 1, 2033)).toMatchObject({ cbs: "15.50", ibs: "34.00" });
    expect(rep("III", 1, 2033).iss).toBeUndefined();
  });

  it("6ª faixa em 2027-2028: nominal 0,10 ponto menor e repartição própria, sem IBS", () => {
    expect(regrasDaFaixa("I", 6, 2027).aliquota.fixo(2)).toBe("18.90");
    expect(rep("I", 6, 2027)).toEqual({ irpj: "13.58", csll: "10.06", cbs: "34.02", cpp: "42.34" });
    expect(regrasDaFaixa("I", 6, 2029).aliquota.fixo(2)).toBe("19.00");
  });

  it("teto do ISS na 5ª faixa cai de 5% (2027) a 3% (2032) e some em 2033", () => {
    const teto = (ano: number) => regrasDaFaixa("III", 5, ano).tetoIss?.teto.fixo(1);
    expect([2026, 2027, 2029, 2030, 2031, 2032, 2033].map(teto)).toEqual(["5.0", "5.0", "4.5", "4.0", "3.5", "3.0", undefined]);
    expect(regrasDaFaixa("III", 4, 2029).tetoIss).toBeUndefined();
  });

  it("as tabelas extraídas da lei somam 100% em todas as faixas e períodos", () => {
    for (const n of NUMEROS_ANEXO) {
      for (const periodo of TABELAS_LC214[n]) {
        expect(periodo.faixas).toHaveLength(6);
        periodo.reparticao.forEach((r, i) => expect(soma(r), `${n} ${periodo.de} faixa ${i + 1}`).toBe("100.00"));
      }
    }
  });

  it("cobre todos os anos de 2027 em diante, sem lacunas", () => {
    for (const n of NUMEROS_ANEXO) {
      for (let ano = 2027; ano <= 2040; ano++) expect(() => regrasDaFaixa(n, 1, ano), `${n} ${ano}`).not.toThrow();
    }
  });
});

describe("alíquota efetiva", () => {
  /**
   * Linha oficial do teste da Receita (calculadora-rtc-simples-nacional,
   * SimplesNacionalNaoAssistidoControllerTest: contribuinte de teste em 03/2027).
   * Com RBT12 = R$ 720.000 (3ª faixa), o cálculo reproduz os Anexos I, II e V até a 4ª casa.
   */
  const oficial = calcularAliquotasSimples({ rbt12: "720000", ano: 2027 });

  it.each([
    ["I", "1.1612", "0.0129"],
    ["II", "1.1184", "0.0121"],
    ["V", "3.2534", "0.0363"],
  ] as const)("reproduz o teste oficial da Receita: Anexo %s", (anexo, cbs, ibs) => {
    expect(oficial.anexos[anexo]).toMatchObject({ faixa: 3, pCBSSN: cbs, pIBSSN: ibs, situacao: "conferida" });
  });

  it("Anexo IV fica a 0,0001 do teste oficial (cujos Anexos III e IV parecem ter valores ajustados à mão)", () => {
    expect(oficial.anexos.IV.pCBSSN).toBe("2.0120"); // oficial: 2.0119
    expect(oficial.anexos.IV.pIBSSN).toBe("0.0220");
  });

  it("1ª faixa: alíquota efetiva igual à nominal", () => {
    expect(calcularAnexo("I", dec("100000"), 2027).aliquotaEfetiva).toBe("4.0000");
  });

  it("Anexo III, 5ª faixa (LC 123): ISS limitado a 5% e os demais pela fórmula da lei", () => {
    // Efetiva acima de 14,92537%: IRPJ = (efetiva − 5%) × 6,02%, CPP × 65,26% ...
    const r = calcularAnexo("III", dec("3500000"), 2026);
    const efetiva = Number(r.aliquotaEfetiva);
    expect(efetiva).toBeGreaterThan(14.92537);
    expect(r.porTributo.iss).toBe("5.0000");
    expect(Number(r.porTributo.irpj)).toBeCloseTo((efetiva - 5) * 0.0602, 4);
    expect(Number(r.porTributo.cpp)).toBeCloseTo((efetiva - 5) * 0.6526, 4);
    expect(Number(soma(r.porTributo))).toBeCloseTo(efetiva, 2);
  });

  it("Anexo III, 5ª faixa (2029, LC 227): ISS limitado a 4,5% e parte do excedente vai ao IBS", () => {
    const r = calcularAnexo("III", dec("3500000"), 2029);
    const efetiva = Number(r.aliquotaEfetiva);
    expect(r.porTributo.iss).toBe("4.5000");
    expect(Number(r.pIBSSN)).toBeCloseTo((efetiva - 4.5) * 0.048, 4);
    expect(Number(r.pCBSSN)).toBeCloseTo((efetiva - 4.5) * 0.2233, 4);
  });

  it("com o teto do ISS, o par 'sem redistribuição' fica abaixo do padrão", () => {
    const r = calcularAnexo("III", dec("3500000"), 2027);
    expect(Number(r.semRedistribuicaoISS!.pCBSSN)).toBeLessThan(Number(r.pCBSSN));
    const abaixoDoTeto = calcularAnexo("III", dec("720000"), 2027);
    expect(abaixoDoTeto.semRedistribuicaoISS).toEqual({ pCBSSN: abaixoDoTeto.pCBSSN, pIBSSN: abaixoDoTeto.pIBSSN });
  });

  it("acima do sublimite: sem IBS no DAS e com aviso", () => {
    const r = calcularAliquotasSimples({ rbt12: "4000000", ano: 2027 });
    expect(r.impedimentoSublimite).toBe(true);
    expect(r.anexos.I).toMatchObject({ faixa: 6, aliquotaNominal: "18.90", pIBSSN: null });
    expect(r.avisos.join(" ")).toContain("sublimite");
  });

  it("todas as alíquotas vêm de tabelas da lei, com a fonte", () => {
    for (const ano of [2026, 2027, 2029, 2033]) {
      const r = calcularAliquotasSimples({ rbt12: "500000", ano });
      expect(r.situacao).toBe("conferida");
      expect(r.anexos.I.fonte).toContain(ano < 2027 ? "LC 123" : "LC 214");
    }
  });

  it("antes de 2027 avisa que não há CBS/IBS no DAS", () => {
    const r = calcularAliquotasSimples({ rbt12: "500000", ano: 2026 });
    expect(r.anexos.I.pCBSSN).toBe("0.0000");
    expect(r.avisos[0]).toContain("2027");
  });

  it("recusa receita zerada ou acima do limite", () => {
    expect(() => calcularAliquotasSimples({ rbt12: "0", ano: 2027 })).toThrow(ErroRegra);
    expect(() => calcularAliquotasSimples({ rbt12: "4800000.01", ano: 2027 })).toThrow("4,8 milhões");
  });
});

describe("Fator R e início de atividade", () => {
  it("Fator R: folha ≥ 28% da receita", () => {
    expect(calcularAliquotasSimples({ rbt12: "1000000", folha12: "280000", ano: 2027 })).toMatchObject({
      fatorR: true,
      percentualFatorR: "28.00",
    });
    expect(calcularAliquotasSimples({ rbt12: "1000000", folha12: "279999.99", ano: 2027 }).fatorR).toBe(false);
    expect(calcularAliquotasSimples({ rbt12: "1000000", ano: 2027 }).fatorR).toBeUndefined();
  });

  it("RBT12 proporcional para empresa com menos de 12 meses", () => {
    expect(rbt12Proporcional("150000", 3)).toBe("600000.00");
    expect(rbt12Proporcional("40000", 1)).toBe("480000.00");
    expect(() => rbt12Proporcional("1000", 0)).toThrow(ErroRegra);
  });
});

describe("linha para o motor oficial", () => {
  it("é aceita pelo contrato do motor do Simples", () => {
    const linha = linhaParaMotor(calcularAliquotasSimples({ rbt12: "720000", folha12: "250000", ano: 2027 }));
    expect(aliquotasEfetivasSchema.parse(linha)).toEqual(linha);
    expect(linha.anexoI).toEqual({ pCBSSN: "1.1612", pIBSSN: "0.0129" });
    expect(linha.anexoIII?.semRedistribuicaoISS).toBeDefined();
    expect(linha.fatorR).toBe(true);
  });

  it("omite o IBS com impedimento pelo sublimite", () => {
    const linha = linhaParaMotor(calcularAliquotasSimples({ rbt12: "4000000", ano: 2027 }));
    expect(linha.impedimentoSublimite).toBe(true);
    expect(linha.anexoI).toEqual({ pCBSSN: expect.any(String) });
  });
});
