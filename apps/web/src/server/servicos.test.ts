import { describe, expect, it } from "vitest";
import rrMunicipios from "./motores/__fixtures__/rr-municipios-sp.json";
import rrNbs from "./motores/__fixtures__/rr-nbs-lista.json";
import rrUfs from "./motores/__fixtures__/rr-ufs.json";
import rrVersao from "./motores/__fixtures__/rr-versao.json";
import snAtividades from "./motores/__fixtures__/sn-atividades.json";
import { criarServicos, hoje, mesDeVigencia } from "./servicos";
import { criarFetchFalso } from "./teste/fetch-falso";

const config = { regimeRegularUrl: "http://rr/api", simplesNacionalUrl: "http://sn/api", timeoutMs: 1000 };

describe("datas", () => {
  it("usa o fuso de Brasília", () => {
    // 02:00 UTC de 1º de janeiro ainda é 31 de dezembro em Brasília.
    expect(hoje(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12-31");
  });

  it("agrupa a vigência por mês", () => {
    expect(mesDeVigencia("2027-03-15")).toBe("2027-03-01");
  });
});

describe("serviços", () => {
  it("informa motor fora do ar sem falhar o status", async () => {
    const { fetch } = criarFetchFalso({ "rr/api/calculadora/dados-abertos/versao": { corpo: rrVersao } });
    const status = await criarServicos(config, fetch).status();
    expect(status.motores).toEqual([
      { motor: "regime-regular", disponivel: true, versaoApp: "1.7.3", versaoDb: "V0074", dataVersaoDb: "2026-11-26" },
      { motor: "simples-nacional", disponivel: false, erro: expect.stringContaining("indisponível") },
    ]);
    expect(status.indiceNcm).toBeNull();
  });

  it("guarda em cache UFs, municípios e atividades", async () => {
    const { fetch, chamadas } = criarFetchFalso({
      "/ufs/municipios": { corpo: rrMunicipios },
      "/ufs": { corpo: rrUfs },
      "/atividades": { corpo: snAtividades },
    });
    const servicos = criarServicos(config, fetch);
    for (let i = 0; i < 2; i++) {
      await servicos.ufs();
      await servicos.municipios("SP");
      await servicos.atividades("2027-03-15");
    }
    expect(chamadas).toHaveLength(3);
  });

  it("busca NBS no mês de vigência", async () => {
    const { fetch, chamadas } = criarFetchFalso({ "/nbs/lista": { corpo: rrNbs } });
    const resposta = await criarServicos(config, fetch).buscarNbs("consultoria", "2027-03-15", 3);
    expect(resposta.mes).toBe("2027-03-01");
    expect(resposta.resultados).toHaveLength(3);
    expect(chamadas[0].url).toContain("data=2027-03-01");
  });
});
