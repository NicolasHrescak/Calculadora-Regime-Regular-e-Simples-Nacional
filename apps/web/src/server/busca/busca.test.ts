import { describe, expect, it } from "vitest";
import ncm61091000 from "../motores/__fixtures__/rr-ncm-61091000.json";
import ncm84713012 from "../motores/__fixtures__/rr-ncm-84713012.json";
import ncm22030000 from "../motores/__fixtures__/rr-ncm-22030000.json";
import nbsLista from "../motores/__fixtures__/rr-nbs-lista.json";
import type { NcmConsulta, NcmVigente } from "../motores/regime-regular";
import { IndiceNbs, formatarNbs } from "./nbs";
import { IndiceNcm, formatarNcm, type SituacaoIndice } from "./ncm";
import { comSinonimosNcm } from "./sinonimos";
import { buscar, codigoDaConsulta, criarDocumento, palavras, semHtml, semTracosIniciais, singular, termosDaConsulta } from "./texto";

describe("texto", () => {
  it("normaliza acentos, maiúsculas, HTML e plural simples", () => {
    expect(palavras("Camisetas (<i>T-shirts</i>) de ALGODÃO")).toEqual(["camiseta", "t", "shirt", "de", "algodao"]);
    expect(semHtml("área de 140cm<sup>2</sup>")).toBe("área de 140cm2");
    expect(semTracosIniciais("-- Outros")).toBe("Outros");
  });

  it("leva plurais ao singular, igual no índice e na consulta", () => {
    const casos = { automoveis: "automovel", animais: "animal", colchoes: "colchao", motores: "motor", bens: "bem", camisetas: "camiseta" };
    for (const [plural, esperado] of Object.entries(casos)) expect(singular(plural)).toBe(esperado);
    expect(palavras("Automóveis")).toEqual(palavras("automóvel"));
    expect(singular("gas")).toBe("gas");
  });

  it("troca palavras populares pelos termos oficiais", () => {
    expect(comSinonimosNcm("geladeira duplex")).toBe("refrigeradores duplex");
    expect(comSinonimosNcm("camiseta")).toBe("camiseta");
  });

  it("ignora palavras vazias na consulta", () => {
    expect(termosDaConsulta("camiseta de algodão")).toEqual(["camiseta", "algodao"]);
    expect(termosDaConsulta("de")).toEqual(["de"]);
  });

  it("reconhece consulta por código", () => {
    expect(codigoDaConsulta("6109.10")).toBe("610910");
    expect(codigoDaConsulta("camiseta")).toBeUndefined();
    expect(codigoDaConsulta("6")).toBeUndefined();
  });

  it("põe o produto antes das peças e acessórios dele", () => {
    const pneu = criarDocumento("pneu", "40111000", [
      { peso: 6, texto: "Do tipo utilizado em automóveis de passageiros" },
      { peso: 3, texto: "Pneumáticos novos, de borracha" },
    ]);
    const carro = criarDocumento("carro", "87032100", [
      { peso: 6, texto: "De cilindrada não superior a 1.000cm3" },
      { peso: 3, texto: "Automóveis de passageiros e outros veículos automóveis" },
    ]);
    expect(buscar([pneu, carro], "automóveis de passageiros", 2)).toEqual(["carro", "pneu"]);
  });

  it("formata códigos", () => {
    expect(formatarNcm("61091000")).toBe("6109.10.00");
    expect(formatarNbs("109055000")).toBe("1.0905.50.00");
  });
});

const vigentes: NcmVigente[] = [
  { ncm: "22030000", descricao: "Cervejas de malte." },
  { ncm: "61091000", descricao: "- De algodão" },
  { ncm: "61099000", descricao: "- De outras matérias têxteis" },
  { ncm: "84713012", descricao: "De peso inferior a 3,5kg, com tela de área superior a 140cm<sup>2</sup>, mas inferior a 560cm<sup>2</sup>" },
  { ncm: "84713019", descricao: "Outras" },
];

const hierarquias: Record<string, NcmConsulta> = {
  "22030000": ncm22030000,
  "61091000": ncm61091000,
  "61099000": { ...ncm61091000, subitem: "De outras matérias têxteis" },
  "84713012": ncm84713012,
};

function clienteFalso(opcoes: { falharVigentes?: boolean; falharConsulta?: string[] } = {}) {
  let consultas = 0;
  return {
    get consultas() {
      return consultas;
    },
    ncmVigentes: async () => {
      if (opcoes.falharVigentes) throw new Error("motor fora do ar");
      return vigentes;
    },
    consultarNcm: async (ncm: string) => {
      consultas++;
      if (opcoes.falharConsulta?.includes(ncm)) throw new Error("falhou");
      const h = hierarquias[ncm];
      if (!h) throw new Error(`NCM não simulado: ${ncm}`);
      return h;
    },
  };
}

async function indiceCompleto(cliente: ReturnType<typeof clienteFalso>) {
  let terminou!: (s: SituacaoIndice) => void;
  const fim = new Promise<SituacaoIndice>((resolve) => (terminou = resolve));
  const indice = new IndiceNcm(cliente, "2027-03-01", { concorrencia: 2, aoTerminar: terminou });
  await indice.iniciar();
  return { indice, situacao: await fim };
}

describe("índice de NCM", () => {
  it("no índice básico, só encontra pelo último nível", async () => {
    const indice = new IndiceNcm(clienteFalso(), "2027-03-01", { concorrencia: 1 });
    // Sem esperar o completo: confere logo após o básico.
    await indice.iniciar();
    expect(indice.buscar("algodão", 10).map((r) => r.codigo)).toContain("61091000");
  });

  it("no índice completo, encontra pela hierarquia (camiseta → 6109)", async () => {
    const cliente = clienteFalso();
    const { indice, situacao } = await indiceCompleto(cliente);
    expect(situacao).toMatchObject({ estado: "completo", progresso: 1, falhas: 0 });

    const camisetas = indice.buscar("camiseta", 10);
    expect(camisetas.map((r) => r.codigo)).toEqual(["61091000", "61099000"]);
    expect(camisetas[0]).toMatchObject({
      codigoFormatado: "6109.10.00",
      descricao: "De algodão",
      contexto: ["Vestuário e seus acessórios, de malha.", expect.stringContaining("Camisetas (T-shirts)")],
    });
    expect(indice.buscar("camiseta algodão", 10).map((r) => r.codigo)).toEqual(["61091000"]);
    expect(indice.buscar("geladeira", 10)).toEqual([]);
    expect(indice.buscar("processamento de dados portáteis", 10).map((r) => r.codigo)).toEqual(["84713012", "84713019"]);
  });

  it("consulta uma vez por grupo de 7 dígitos", async () => {
    const cliente = clienteFalso();
    await indiceCompleto(cliente);
    // 2203000, 6109100, 6109900, 8471301 → 4 grupos (84713012 e 84713019 compartilham o grupo)
    expect(cliente.consultas).toBe(4);
  });

  it("sem resultado, tenta sinônimos populares (notebook → processamento de dados portáteis)", async () => {
    const { indice } = await indiceCompleto(clienteFalso());
    expect(indice.buscar("notebook", 10).map((r) => r.codigo)).toEqual(["84713012", "84713019"]);
  });

  it("marca Imposto Seletivo só nos NCMs consultados", async () => {
    const { indice } = await indiceCompleto(clienteFalso());
    expect(indice.buscar("cerveja", 1)[0]).toMatchObject({ codigo: "22030000", impostoSeletivo: true });
    expect(indice.buscar("84713019", 1)[0].impostoSeletivo).toBeUndefined();
  });

  it("busca por código", async () => {
    const { indice } = await indiceCompleto(clienteFalso());
    expect(indice.buscar("6109", 10).map((r) => r.codigo)).toEqual(["61091000", "61099000"]);
    expect(indice.buscar("6109.10", 10).map((r) => r.codigo)).toEqual(["61091000"]);
  });

  it("segue quando a consulta de um grupo falha", async () => {
    const { indice, situacao } = await indiceCompleto(clienteFalso({ falharConsulta: ["84713012"] }));
    expect(situacao.falhas).toBe(1);
    expect(indice.buscar("camiseta", 10)).toHaveLength(2);
  });

  it("permite nova tentativa quando a lista de NCM falha", async () => {
    const indice = new IndiceNcm(clienteFalso({ falharVigentes: true }), "2027-03-01");
    await expect(indice.iniciar()).rejects.toThrow("motor fora do ar");
    expect(indice.estado.estado).toBe("erro");
    await expect(indice.iniciar()).rejects.toThrow(); // tenta de novo, não fica preso no erro antigo
  });
});

describe("índice de NBS", () => {
  const indice = new IndiceNbs(nbsLista);

  it("encontra serviços pela descrição", () => {
    const resultados = indice.buscar("consultoria financeira", 5);
    expect(resultados[0]).toEqual({
      codigo: "109055000",
      codigoFormatado: "1.0905.50.00",
      descricao: "Serviços de consultoria financeira",
    });
  });

  it("busca por código", () => {
    expect(indice.buscar("1.0905", 5).map((r) => r.codigo)).toContain("109055000");
  });
});
