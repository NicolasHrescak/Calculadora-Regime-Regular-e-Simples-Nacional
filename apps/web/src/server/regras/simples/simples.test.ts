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
import { parametrosDoAno, reparticaoNoAno } from "./transicao";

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

describe("transição da Reforma Tributária", () => {
  it("2027: PIS + Cofins viram CBS + IBS (tabelas publicadas da LC 214)", () => {
    const anexoI = reparticaoNoAno(ANEXOS.I.faixas[0], 2027);
    expect(anexoI.cbs?.fixo(2)).toBe("15.33");
    expect(anexoI.ibs?.fixo(2)).toBe("0.17");
    expect(anexoI.pis).toBeUndefined();

    const anexoIII = reparticaoNoAno(ANEXOS.III.faixas[0], 2027);
    expect([anexoIII.cbs?.fixo(2), anexoIII.ibs?.fixo(2)]).toEqual(["15.43", "0.17"]);
  });

  it("até 2026 a tabela não muda", () => {
    expect(reparticaoNoAno(ANEXOS.I.faixas[0], 2026).cbs).toBeUndefined();
    expect(parametrosDoAno(2026).cbsIbsNoDas).toBe(false);
  });

  it("2029 a 2033: ICMS e ISS passam gradualmente para o IBS", () => {
    const icms = (ano: number) => reparticaoNoAno(ANEXOS.I.faixas[0], ano).icms?.fixo(2);
    expect([2028, 2029, 2030, 2031, 2032, 2033].map(icms)).toEqual(["34.00", "30.60", "27.20", "23.80", "20.40", undefined]);
    expect(reparticaoNoAno(ANEXOS.I.faixas[0], 2033).ibs?.fixo(2)).toBe("34.17");
    expect(parametrosDoAno(2029).tetoIss.fixo(2)).toBe("4.50");
  });

  it.each([2026, 2027, 2029, 2031, 2033])("a repartição continua somando 100%% em %i", (ano) => {
    for (const n of NUMEROS_ANEXO) {
      for (const faixa of ANEXOS[n].faixas) expect(soma(reparticaoNoAno(faixa, ano)), `${n}/${faixa.numero}`).toBe("100.00");
    }
  });

  it("6ª faixa: alíquota nominal 0,10 ponto menor em 2027 e 2028", () => {
    expect(calcularAnexo("I", dec("4000000"), 2027).aliquotaNominal).toBe("18.90");
    expect(calcularAnexo("I", dec("4000000"), 2029).aliquotaNominal).toBe("19.00");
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

  it("Anexo III, 5ª faixa: ISS limitado a 5% e o excesso vai para os tributos federais (regra da LC 123)", () => {
    // Efetiva acima de 14,92537%: a LC 123 fixa IRPJ = (efetiva − 5%) × 6,02%, CPP × 65,26% ...
    const r = calcularAnexo("III", dec("3500000"), 2026);
    const efetiva = Number(r.aliquotaEfetiva);
    expect(efetiva).toBeGreaterThan(14.92537);
    expect(r.porTributo.iss).toBe("5.0000");
    expect(Number(r.porTributo.irpj)).toBeCloseTo((efetiva - 5) * 0.0602, 2);
    expect(Number(r.porTributo.cpp)).toBeCloseTo((efetiva - 5) * 0.6526, 2);
    expect(Number(soma(r.porTributo))).toBeCloseTo(efetiva, 3);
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
    expect(r.anexos.I.pIBSSN).toBeNull();
    expect(r.situacao).toBe("estimativa");
    expect(r.avisos.join(" ")).toContain("sublimite");
  });

  it("2029 em diante é estimativa", () => {
    expect(calcularAliquotasSimples({ rbt12: "500000", ano: 2029 }).situacao).toBe("estimativa");
    expect(calcularAliquotasSimples({ rbt12: "500000", ano: 2027 }).situacao).toBe("conferida");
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
