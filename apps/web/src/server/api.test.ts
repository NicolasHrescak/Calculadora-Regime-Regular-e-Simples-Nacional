import { describe, expect, it, vi } from "vitest";
import { lerParametros, parametrosBusca, respostaDeErro, tratar } from "./api";
import { ErroMotor } from "./http";

async function corpo(resposta: Response) {
  return { status: resposta.status, ...(await resposta.json()) };
}

describe("respostas de erro da API", () => {
  it("parâmetro inválido → 400 com mensagem em português", async () => {
    const erro = await tratar(async () => lerParametros(new Request("http://x/api/ncm?q=a"), parametrosBusca));
    expect(await corpo(erro)).toEqual({
      status: 400,
      erro: {
        codigo: "parametros-invalidos",
        mensagem: "Digite ao menos 2 caracteres.",
        detalhes: [{ campo: "q", mensagem: "Digite ao menos 2 caracteres." }],
      },
    });
  });

  it("data em formato errado → 400", async () => {
    const erro = await tratar(async () =>
      lerParametros(new Request("http://x/api/ncm?q=arroz&data=15/03/2027"), parametrosBusca),
    );
    expect((await corpo(erro)).erro.mensagem).toBe("Data inválida: use o formato AAAA-MM-DD.");
  });

  it("motor fora do ar → 503", async () => {
    const r = await corpo(respostaDeErro(new ErroMotor("simples-nacional", "indisponivel", "ECONNREFUSED")));
    expect(r).toMatchObject({ status: 503, erro: { codigo: "motor-indisponivel", motor: "simples-nacional" } });
    expect(r.erro.mensagem).toContain("Simples Nacional");
  });

  it("reconhece erro de motor criado por outra cópia do módulo (instrumentation × rotas)", async () => {
    // Simula a outra cópia: um objeto sem a classe deste módulo, só com a marca compartilhada.
    const deOutraCopia = Object.assign(new Error("ENOTFOUND"), {
      [Symbol.for("simulador-rtc.ErroMotor")]: true,
      motor: "simples-nacional",
      tipo: "indisponivel",
    });
    expect(deOutraCopia instanceof ErroMotor).toBe(false);
    expect((await corpo(respostaDeErro(deOutraCopia))).status).toBe(503);
  });

  it("reconhece erro de validação de outra cópia do Zod", async () => {
    const deOutraCopia = Object.assign(new Error("inválido"), {
      name: "ZodError",
      issues: [{ path: ["data"], message: "Data inválida" }],
    });
    expect((await corpo(respostaDeErro(deOutraCopia))).status).toBe(400);
  });

  it("erro HTTP do motor mantém o detalhe oficial; 404 continua 404", async () => {
    const r = await corpo(respostaDeErro(new ErroMotor("regime-regular", "http", "NCM não encontrada", 404)));
    expect(r).toMatchObject({ status: 404, erro: { codigo: "motor-http", mensagem: "NCM não encontrada" } });
  });

  it("contrato quebrado → 502 e registro no log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await corpo(respostaDeErro(new ErroMotor("regime-regular", "resposta-invalida", "campo vCBS ausente", 200)));
    expect(r).toMatchObject({ status: 502, erro: { codigo: "motor-resposta-invalida" } });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("vCBS"));
    log.mockRestore();
  });

  it("erro inesperado → 500 sem expor detalhes", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await corpo(await tratar(async () => Promise.reject(new Error("segredo interno"))));
    expect(r).toEqual({ status: 500, erro: { codigo: "interno", mensagem: "Erro interno. Tente de novo em instantes." } });
    log.mockRestore();
  });

  it("sucesso → JSON com status 200", async () => {
    const r = await tratar(async () => ({ ok: true }));
    expect(await corpo(r)).toEqual({ status: 200, ok: true });
  });
});
