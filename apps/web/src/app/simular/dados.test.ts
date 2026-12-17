import { describe, expect, it } from "vitest";
import atividades from "@/server/motores/__fixtures__/sn-atividades.json";
import { entradaSimulacaoSchema } from "@/server/simulacao/entrada";
import { atividadesDoTipo, dadosIniciais, dataPadrao, errosDoPasso, montarEntrada, type Atividade, type Dados } from "./dados";

const lista = atividades as Atividade[];
const atividade = (codigo: string) => lista.find((a) => a.codigo === codigo)!;

const preenchido: Dados = {
  ...dadosIniciais("2027-03-15"),
  regimeAtual: "simples",
  tipo: "produto",
  atividade: "01",
  rbt12: "720.000,00",
  codigo: "61091000",
  codigoFormatado: "6109.10.00",
  descricaoCodigo: "De algodão",
  valor: "1.000,00",
  uf: "SP",
  municipio: "3550308",
  nomeMunicipio: "São Paulo",
};

describe("formulário do simulador", () => {
  it("data padrão dentro de 2027 a 2033", () => {
    expect(dataPadrao("2026-12-17")).toBe("2027-01-01");
    expect(dataPadrao("2028-06-10")).toBe("2028-06-10");
    expect(dataPadrao("2040-01-01")).toBe("2033-12-31");
  });

  it("filtra atividades pelo que a empresa vende", () => {
    expect(atividadesDoTipo(lista, "produto").map((a) => a.codigo)).toEqual(["01", "02", "03", "04"]);
    const servicos = atividadesDoTipo(lista, "servico").map((a) => a.codigo);
    expect(servicos).toContain("09");
    expect(servicos).not.toContain("01");
    expect(servicos).not.toContain("90");
    expect(atividadesDoTipo(lista, undefined)).toEqual([]);
  });

  it("valida cada passo", () => {
    expect(Object.keys(errosDoPasso(1, dadosIniciais("2027-03-15"), undefined)).sort()).toEqual(
      ["atividade", "rbt12", "regimeAtual", "tipo"].sort(),
    );
    expect(errosDoPasso(1, preenchido, atividade("01"))).toEqual({});
    expect(errosDoPasso(1, { ...preenchido, rbt12: "5.000.000,00" }, atividade("01")).rbt12).toContain("4,8 milhões");
    expect(errosDoPasso(1, { ...preenchido, tipo: "servico", atividade: "09" }, atividade("09")).folha12).toContain("Fator R");
    expect(errosDoPasso(2, { ...preenchido, codigo: "", valor: "abc" }, atividade("01"))).toMatchObject({
      codigo: expect.any(String),
      valor: expect.any(String),
    });
    expect(errosDoPasso(3, { ...preenchido, data: "2026-05-01" }, atividade("01")).data).toContain("2027 a 2033");
    expect(errosDoPasso(3, preenchido, atividade("01"))).toEqual({});
  });

  it("monta o pedido aceito pelo BFF (modo automático)", () => {
    const entrada = montarEntrada(preenchido, atividade("01"));
    expect(entrada).toEqual({
      empresa: { regimeAtual: "simples", atividade: "01", aliquotasSimples: { modo: "automatico", rbt12: "720000.00" } },
      operacao: { tipo: "produto", codigo: "61091000", valor: "1000.00" },
      local: { uf: "SP", municipio: 3550308 },
      data: "2027-03-15",
    });
    expect(() => entradaSimulacaoSchema.parse(entrada)).not.toThrow();
  });

  it("monta a linha do PGDAS-D no anexo da atividade (modo informado, com Fator R)", () => {
    const dados: Dados = {
      ...preenchido,
      tipo: "servico",
      atividade: "09",
      codigo: "113022100",
      modoAliquota: "informado",
      anexoInformado: "V",
      pCBSSN: "3,2534",
      pIBSSN: "0,0363",
    };
    const entrada = montarEntrada(dados, atividade("09"));
    expect(entrada.empresa.aliquotasSimples).toEqual({
      modo: "informado",
      linha: { impedimentoSublimite: false, fatorR: false, anexoV: { pCBSSN: "3.2534", pIBSSN: "0.0363" } },
    });
    expect(() => entradaSimulacaoSchema.parse(entrada)).not.toThrow();
  });

  it("inclui IS e alíquotas do Regime Regular só quando informados", () => {
    const entrada = montarEntrada(
      { ...preenchido, impostoSeletivo: true, aliquotaIs: "10", usarAliquotasRR: true, cbs: "11,3", ibsEstadual: "0,05", ibsMunicipal: "0,05" },
      atividade("01"),
    );
    expect(entrada.operacao.aliquotaImpostoSeletivo).toBe(10);
    expect(entrada.aliquotasRegimeRegular).toEqual({ cbs: 11.3, ibsEstadual: 0.05, ibsMunicipal: 0.05 });
    expect(montarEntrada({ ...preenchido, aliquotaIs: "10" }, atividade("01")).operacao.aliquotaImpostoSeletivo).toBeUndefined();
  });
});
