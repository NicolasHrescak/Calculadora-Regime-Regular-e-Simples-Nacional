import { describe, expect, it } from "vitest";
import { z } from "zod";
import { chamarMotor, ErroMotor } from "./http";
import { criarFetchFalso } from "./teste/fetch-falso";

const schema = z.object({ valor: z.string() });
const base = { motor: "regime-regular" as const, schema, timeoutMs: 1000 };

async function capturarErro(promessa: Promise<unknown>): Promise<ErroMotor> {
  try {
    await promessa;
  } catch (erro) {
    if (erro instanceof ErroMotor) return erro;
    throw erro;
  }
  throw new Error("era esperado um ErroMotor");
}

describe("chamarMotor", () => {
  it("faz GET e devolve a resposta validada", async () => {
    const { fetch, chamadas } = criarFetchFalso({ "/ok": { corpo: { valor: "88.00", extra: 1 } } });
    const resultado = await chamarMotor({ ...base, url: "http://motor/ok", fetchImpl: fetch });
    expect(resultado).toEqual({ valor: "88.00" });
    expect(chamadas).toEqual([{ url: "http://motor/ok", metodo: "GET", corpo: undefined }]);
  });

  it("faz POST com corpo JSON quando há corpo", async () => {
    const { fetch, chamadas } = criarFetchFalso({ "/calc": { corpo: { valor: "1" } } });
    await chamarMotor({ ...base, url: "http://motor/calc", corpo: { a: 1 }, fetchImpl: fetch });
    expect(chamadas[0]).toMatchObject({ metodo: "POST", corpo: { a: 1 } });
  });

  it("transforma falha de rede em erro 'indisponivel'", async () => {
    const { fetch } = criarFetchFalso({});
    const erro = await capturarErro(chamarMotor({ ...base, url: "http://motor/fora", fetchImpl: fetch }));
    expect(erro.tipo).toBe("indisponivel");
    expect(erro.motor).toBe("regime-regular");
  });

  it("usa o detalhe oficial (problem details) em respostas de erro", async () => {
    const { fetch } = criarFetchFalso({
      "/nbs": { status: 404, corpo: { title: "NBS não encontrada", detail: "NBS de código 999 não encontrada", status: 404 } },
    });
    const erro = await capturarErro(chamarMotor({ ...base, url: "http://motor/nbs", fetchImpl: fetch }));
    expect(erro.tipo).toBe("http");
    expect(erro.status).toBe(404);
    expect(erro.message).toBe("NBS de código 999 não encontrada");
  });

  it("aceita erro sem corpo JSON", async () => {
    const { fetch } = criarFetchFalso({ "/x": { status: 503, texto: "Service Unavailable" } });
    const erro = await capturarErro(chamarMotor({ ...base, url: "http://motor/x", fetchImpl: fetch }));
    expect(erro.tipo).toBe("http");
    expect(erro.message).toContain("503");
  });

  it("recusa resposta 200 fora do contrato", async () => {
    const { fetch } = criarFetchFalso({ "/mudou": { corpo: { valor: 88 } } });
    const erro = await capturarErro(chamarMotor({ ...base, url: "http://motor/mudou", fetchImpl: fetch }));
    expect(erro.tipo).toBe("resposta-invalida");
    expect(erro.message).toContain("valor");
  });
});
