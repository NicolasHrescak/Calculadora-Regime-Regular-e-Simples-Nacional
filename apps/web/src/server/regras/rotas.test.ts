import { describe, expect, it } from "vitest";
import { GET as aliquotasSimples } from "@/app/api/simples/aliquotas/route";
import { GET as aliquotasReferencia } from "@/app/api/aliquotas-referencia/route";

async function chamar(rota: (r: Request) => Promise<Response>, caminho: string) {
  const resposta = await rota(new Request(`http://localhost${caminho}`));
  return { status: resposta.status, corpo: await resposta.json() };
}

describe("GET /api/simples/aliquotas", () => {
  it("calcula a partir da receita de 12 meses", async () => {
    const { status, corpo } = await chamar(aliquotasSimples, "/api/simples/aliquotas?rbt12=720000&ano=2027&folha12=250000");
    expect(status).toBe(200);
    expect(corpo.anexos.I).toMatchObject({ faixa: 3, pCBSSN: "1.1612", pIBSSN: "0.0129" });
    expect(corpo.linhaMotor.fatorR).toBe(true);
    expect(corpo.rbt12Proporcional).toBe(false);
  });

  it("aceita valor no formato brasileiro", async () => {
    const { corpo } = await chamar(aliquotasSimples, "/api/simples/aliquotas?rbt12=720.000,00&ano=2027");
    expect(corpo.rbt12).toBe("720000.00");
  });

  it("calcula a receita proporcional de empresa nova", async () => {
    const { corpo } = await chamar(aliquotasSimples, "/api/simples/aliquotas?receitaPeriodo=180000&meses=3&ano=2027");
    expect(corpo).toMatchObject({ rbt12: "720000.00", rbt12Proporcional: true });
  });

  it("422 acima do limite do Simples, 400 sem receita", async () => {
    expect(await chamar(aliquotasSimples, "/api/simples/aliquotas?rbt12=5000000&ano=2027")).toMatchObject({
      status: 422,
      corpo: { erro: { codigo: "regra-de-negocio" } },
    });
    expect((await chamar(aliquotasSimples, "/api/simples/aliquotas?ano=2027")).status).toBe(400);
    expect((await chamar(aliquotasSimples, "/api/simples/aliquotas?rbt12=abc&ano=2027")).status).toBe(400);
  });
});

describe("GET /api/aliquotas-referencia", () => {
  it("devolve a tabela de 2026 a 2033 e a situação do Imposto Seletivo", async () => {
    const { status, corpo } = await chamar(aliquotasReferencia, "/api/aliquotas-referencia");
    expect(status).toBe(200);
    expect(corpo.aliquotas).toHaveLength(8);
    expect(corpo.impostoSeletivo.aliquotasDefinidasEmLei).toBe(false);
  });

  it("filtra por ano e recusa ano fora do intervalo", async () => {
    expect((await chamar(aliquotasReferencia, "/api/aliquotas-referencia?ano=2027")).corpo.aliquotas[0].cbs).toBe("10.40");
    expect((await chamar(aliquotasReferencia, "/api/aliquotas-referencia?ano=2020")).status).toBe(400);
  });
});
