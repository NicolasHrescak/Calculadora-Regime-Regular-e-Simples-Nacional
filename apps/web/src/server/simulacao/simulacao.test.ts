/* eslint-disable @typescript-eslint/no-explicit-any -- os testes inspecionam o JSON livre enviado aos motores */
/**
 * Simulação pelo caminho completo do BFF (serviços → clientes → motores), com respostas REAIS dos
 * motores capturadas em __fixtures__ para as mesmas operações que a simulação monta.
 */
import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import ncm22030000 from "../motores/__fixtures__/rr-ncm-22030000.json";
import ncm61091000 from "../motores/__fixtures__/rr-ncm-61091000.json";
import rrErroItem from "../motores/__fixtures__/rr-calculo-erro-item.json";
import rrIs from "../motores/__fixtures__/rr-calculo-2027-is.json";
import rrProduto from "../motores/__fixtures__/rr-calculo-2027-produto.json";
import rrServico from "../motores/__fixtures__/rr-calculo-2027-servico.json";
import nbsLista from "../motores/__fixtures__/rr-nbs-lista.json";
import atividades from "../motores/__fixtures__/sn-atividades.json";
import snProduto from "../motores/__fixtures__/sn-calculo.json";
import snComIs from "../motores/__fixtures__/sn-calculo-com-is.json";
import snNfse from "../motores/__fixtures__/sn-calculo-nfse.json";
import snSomenteReceita from "../motores/__fixtures__/sn-calculo-somente-receita.json";
import snSublimite from "../motores/__fixtures__/sn-calculo-sublimite.json";
import { ErroRegra } from "../regras/simples/aliquota-efetiva";
import { criarServicos } from "../servicos";
import { criarFetchFalso, type RespostaFalsa } from "../teste/fetch-falso";
import type { EntradaSimulacao } from "./entrada";

const config = { regimeRegularUrl: "http://rr/api", simplesNacionalUrl: "http://sn/api", timeoutMs: 1000 };

function motores(rr: unknown, sn: unknown, ncm: unknown = ncm61091000) {
  const rotas: Record<string, RespostaFalsa> = {
    "/simples-nacional/atividades": { corpo: atividades },
    "/dados-abertos/ncm?": { corpo: ncm },
    "/dados-abertos/nbs/lista": { corpo: nbsLista },
    "/observabilidade/regime-geral": { corpo: rr },
    "/nao-assistido": { corpo: sn },
  };
  const falso = criarFetchFalso(rotas);
  const enviado = (trecho: string) => falso.chamadas.find((c) => c.url.includes(trecho))?.corpo as Record<string, any>;
  return { servicos: criarServicos(config, falso.fetch), chamadas: falso.chamadas, enviado };
}

const base: EntradaSimulacao = {
  empresa: { regimeAtual: "simples", atividade: "01", aliquotasSimples: { modo: "automatico", rbt12: "720.000,00" } },
  operacao: { tipo: "produto", codigo: "6109.10.00", valor: "1.000,00" },
  local: { uf: "sp", municipio: 3550308 },
  data: "2027-03-15",
};

function com(mudancas: Record<string, unknown>): EntradaSimulacao {
  const entrada = structuredClone(base) as Record<string, any>;
  for (const [caminho, valor] of Object.entries(mudancas)) {
    const partes = caminho.split(".");
    let alvo = entrada;
    for (const p of partes.slice(0, -1)) alvo = alvo[p];
    alvo[partes.at(-1)!] = valor;
  }
  return entrada as EntradaSimulacao;
}

const porId = (r: { cenarios: { id: string }[] }) => Object.fromEntries(r.cenarios.map((c) => [c.id, c])) as any;

describe("simulação de venda de produto", () => {
  it("compara os três cenários com os valores dos motores", async () => {
    const { servicos } = motores(rrProduto, snProduto);
    const r = await servicos.simular(base);
    const c = porId(r);

    expect(c["simples-das"]).toMatchObject({ cbs: "11.61", ibs: "0.13", total: "11.74", percentualDaVenda: "1.17", creditoCliente: "11.74" });
    expect(c["simples-por-fora"]).toMatchObject({ cbs: "104.00", ibs: "1.00", total: "105.00", papel: "decisao" });
    expect(c["regime-regular"]).toMatchObject({ total: "105.00", papel: "referencia" });
    expect(r.diferencaSairDoDas).toBe("93.26");
    expect(r.entrada).toMatchObject({ valor: "1000.00", codigo: "61091000", descricao: "De algodão", uf: "SP", ano: 2027 });
    expect(r.aliquotas.simples).toMatchObject({ modo: "automatico", anexo: "I", faixa: 3, pCBSSN: "1.1612", pIBSSN: "0.0129" });
    expect(r.aliquotas.regimeRegular).toMatchObject({ cbs: "10.40", ibsEstadual: "0.05", situacao: "publicada" });
    expect(r.memoriaCalculo.simples.cbs).toContain("1,1612%");
  });

  it("monta as operações dos dois motores", async () => {
    const { servicos, enviado, chamadas } = motores(rrProduto, snProduto);
    await servicos.simular(base);

    // O Regime Regular é chamado antes do Simples (que recebe o Imposto Seletivo pronto).
    const ordem = chamadas.map((c) => c.url).filter((u) => u.includes("regime-geral") || u.includes("nao-assistido"));
    expect(ordem[0]).toContain("regime-geral");

    expect(enviado("regime-geral")).toMatchObject({
      municipio: 3550308,
      uf: "SP",
      dhFatoGerador: "2027-03-15T12:00:00-03:00",
      itens: [{ ncm: "61091000", cst: "000", cClassTrib: "000001", baseCalculo: 1000, aliquotasNominais: { cbs: 10.4, ibsEstadual: 0.05, ibsMunicipal: 0.05 } }],
    });
    expect(enviado("regime-geral").itens[0].impostoSeletivo).toBeUndefined();
    expect(enviado("nao-assistido")).toMatchObject({
      tpDoc: "55",
      CRT: "1",
      aliquotasEfetivas: { impedimentoSublimite: false, anexoI: { pCBSSN: "1.1612", pIBSSN: "0.0129" } },
      itens: [{ cAtivSN: "01", ncm: "61091000", baseCalculo: "1000.00", valorImpostoSeletivo: "0.00" }],
    });
  });

  it("aceita a linha do PGDAS-D informada pelo contador", async () => {
    const { servicos, enviado } = motores(rrProduto, snProduto);
    const linha = { impedimentoSublimite: false, anexoI: { pCBSSN: "1.1612", pIBSSN: "0.0129" } };
    const r = await servicos.simular(com({ "empresa.aliquotasSimples": { modo: "informado", linha } }));
    expect(enviado("nao-assistido").aliquotasEfetivas).toEqual(linha);
    expect(r.aliquotas.simples).toMatchObject({ modo: "informado", anexo: "I", fonte: expect.stringContaining("informadas") });
  });

  it("usa as alíquotas do Regime Regular informadas no modo avançado", async () => {
    const { servicos, enviado } = motores(rrProduto, snProduto);
    const r = await servicos.simular(com({ aliquotasRegimeRegular: { cbs: 11.3, ibsEstadual: 0.05, ibsMunicipal: 0.05 } }));
    expect(enviado("regime-geral").itens[0].aliquotasNominais.cbs).toBe(11.3);
    expect(r.aliquotas.regimeRegular.situacao).toBe("informada");
  });

  it("avisa quando as alíquotas do ano são estimativa", async () => {
    const { servicos } = motores(rrProduto, snProduto);
    const r = await servicos.simular(com({ data: "2029-05-10" }));
    expect(r.avisos.join(" ")).toContain("estimativa");
  });
});

describe("simulação de serviço", () => {
  it("usa a NFS-e no Simples e o Fator R", async () => {
    const { servicos, enviado } = motores(rrServico, snNfse);
    const r = await servicos.simular(
      com({
        "empresa.atividade": "09",
        "empresa.aliquotasSimples": { modo: "automatico", rbt12: "720000", folha12: "250000" },
        operacao: { tipo: "servico", codigo: "1.1302.21.00", valor: "1000" },
      }),
    );
    expect(porId(r)["simples-das"]).toMatchObject({ cbs: "18.10", ibs: "0.20", total: "18.30" });
    expect(r.entrada.descricao).toBe("Serviços de contabilidade");
    expect(enviado("nao-assistido")).toMatchObject({
      tpDoc: "91",
      opSimpNac: "3",
      regApIBSCBSSN: "1",
      aliquotasEfetivas: { fatorR: true },
      itens: [{ cAtivSN: "09", nbs: "113022100", tribISSQN: "1", tpRetISSQN: "1" }],
    });
    expect(enviado("nao-assistido").CRT).toBeUndefined();
  });

  it("exige a folha para atividade com Fator R", async () => {
    const { servicos } = motores(rrServico, snNfse);
    const simulacao = servicos.simular(
      com({ "empresa.atividade": "09", operacao: { tipo: "servico", codigo: "113022100", valor: "1000" } }),
    );
    await expect(simulacao).rejects.toThrow("folha de salários");
    await expect(simulacao).rejects.toBeInstanceOf(ErroRegra);
  });
});

describe("Imposto Seletivo", () => {
  it("com alíquota informada: calcula o IS antes e repassa ao Simples; o IS não gera crédito", async () => {
    const { servicos, enviado } = motores(rrIs, snComIs, ncm22030000);
    const r = await servicos.simular(com({ operacao: { tipo: "produto", codigo: "22030000", valor: "150", aliquotaImpostoSeletivo: 10 } }));
    const c = porId(r);
    expect(c["simples-das"]).toMatchObject({ impostoSeletivo: "15.00", total: "16.76", creditoCliente: "1.76" });
    expect(c["simples-por-fora"]).toMatchObject({ cbs: "17.16", impostoSeletivo: "15.00", total: "32.32", creditoCliente: "17.32" });
    expect(r.impostoSeletivo).toEqual({ sujeito: true, calculado: true, aliquota: 10 });
    expect(enviado("regime-geral").itens[0]).toMatchObject({
      impostoSeletivo: { baseCalculo: 150 },
      aliquotasNominais: { impostoSeletivo: { adValorem: 10 } },
    });
    expect(enviado("nao-assistido").itens[0].valorImpostoSeletivo).toBe("15.00");
    expect(r.memoriaCalculo.regimeRegular.impostoSeletivo).toContain("ad valorem");
  });

  it("sem alíquota: alíquota zero no motor e aviso", async () => {
    const { servicos, enviado } = motores(rrIs, snComIs, ncm22030000);
    const r = await servicos.simular(com({ operacao: { tipo: "produto", codigo: "22030000", valor: "150" } }));
    expect(enviado("regime-geral").itens[0].aliquotasNominais.impostoSeletivo).toEqual({ adValorem: 0 });
    expect(r.impostoSeletivo).toMatchObject({ sujeito: true, calculado: false });
    expect(r.avisos[0]).toContain("Imposto Seletivo");
  });
});

describe("acima do sublimite", () => {
  it("CBS no DAS (CRT 2) e IBS como no regime regular", async () => {
    const { servicos, enviado } = motores(rrProduto, snSublimite);
    const r = await servicos.simular(
      com({ "empresa.aliquotasSimples": { modo: "automatico", rbt12: "4000000" }, data: "2030-06-01" }),
    );
    expect(enviado("nao-assistido")).toMatchObject({ CRT: "2", aliquotasEfetivas: { impedimentoSublimite: true } });
    expect(porId(r)["simples-das"]).toMatchObject({ cbs: "32.85", ibs: "1.00" });
    expect(r.aliquotas.simples).toMatchObject({ impedimentoSublimite: true, pCBSSN: "3.2852" });
    expect(r.aliquotas.simples.pIBSSN).toBeUndefined();
    expect(r.avisos.join(" ")).toContain("sublimite");
  });
});

describe("erros", () => {
  it("atividade de serviço com venda de produto", async () => {
    const { servicos } = motores(rrProduto, snProduto);
    await expect(servicos.simular(com({ "empresa.atividade": "14" }))).rejects.toThrow("prestação de serviços");
  });

  it("erro do item no Regime Regular vira mensagem com o detalhe oficial", async () => {
    const { servicos } = motores(rrErroItem, snProduto);
    await expect(servicos.simular(base)).rejects.toThrow("não vinculada");
  });

  it("item não calculado pelo Simples traz o motivo oficial", async () => {
    const { servicos } = motores(rrProduto, snSomenteReceita);
    await expect(servicos.simular(base)).rejects.toThrow("regime regular");
  });

  it("entrada inválida é recusada antes de chamar os motores", async () => {
    const { servicos, chamadas } = motores(rrProduto, snProduto);
    await expect(servicos.simular(com({ data: "2026-05-01" }))).rejects.toBeInstanceOf(ZodError);
    await expect(servicos.simular(com({ "operacao.codigo": "113022100" }))).rejects.toThrow("NCM, 8 dígitos");
    await expect(servicos.simular(com({ "operacao.valor": "0" }))).rejects.toThrow("maior que zero");
    expect(chamadas).toHaveLength(0);
  });
});
