/**
 * Os fixtures em __fixtures__ são respostas REAIS dos motores oficiais (Regime Regular 1.7.3,
 * Simples Nacional 1.0.2, banco V0074), capturadas com as operações de scripts/exemplos/
 * (copiadas aqui como operacao-*.json). Se a Receita mudar
 * o contrato, recapture-os e estes testes mostram o que mudou.
 */
import { describe, expect, it } from "vitest";
import { lerConfigMotores } from "../config";
import { ErroMotor } from "../http";
import { criarFetchFalso } from "../teste/fetch-falso";
import rrCalculo from "./__fixtures__/rr-calculo.json";
import rrCalculoErroItem from "./__fixtures__/rr-calculo-erro-item.json";
import rrCalculoIs from "./__fixtures__/rr-calculo-imposto-seletivo.json";
import rrErro404 from "./__fixtures__/rr-erro-404.json";
import rrMunicipios from "./__fixtures__/rr-municipios-sp.json";
import rrNbs from "./__fixtures__/rr-nbs-lista.json";
import rrNcm8471 from "./__fixtures__/rr-ncm-84713012.json";
import rrNcmVigentes from "./__fixtures__/rr-ncm-vigentes.json";
import rrUfs from "./__fixtures__/rr-ufs.json";
import rrVersao from "./__fixtures__/rr-versao.json";
import snAtividades from "./__fixtures__/sn-atividades.json";
import snCalculo from "./__fixtures__/sn-calculo.json";
import snSomenteReceita from "./__fixtures__/sn-calculo-somente-receita.json";
import snErroValidacao from "./__fixtures__/sn-erro-validacao.json";
import snVersao from "./__fixtures__/sn-versao.json";
import operacaoRegimeRegular from "./__fixtures__/operacao-regime-regular.json";
import operacaoSimples from "./__fixtures__/operacao-simples-nacional.json";
import { criarClienteRegimeRegular, type OperacaoRegimeRegular } from "./regime-regular";
import { criarClienteSimplesNacional, type OperacaoSimplesNacional } from "./simples-nacional";

const config = lerConfigMotores({
  MOTOR_REGIME_REGULAR_URL: "http://rr:8080/api/",
  MOTOR_SIMPLES_NACIONAL_URL: "http://sn:8082/api",
});

describe("configuração", () => {
  it("usa os padrões do desenvolvimento local", () => {
    expect(lerConfigMotores({})).toEqual({
      regimeRegularUrl: "http://127.0.0.1:8080/api",
      simplesNacionalUrl: "http://127.0.0.1:8082/api",
      timeoutMs: 15000,
    });
  });

  it("lê as variáveis de ambiente e remove a barra final", () => {
    expect(config.regimeRegularUrl).toBe("http://rr:8080/api");
    expect(lerConfigMotores({ MOTOR_TIMEOUT_MS: "abc" }).timeoutMs).toBe(15000);
  });
});

describe("cliente do Regime Regular", () => {
  it("consulta dados abertos nos caminhos oficiais", async () => {
    const { fetch, chamadas } = criarFetchFalso({
      "/dados-abertos/versao": { corpo: rrVersao },
      "/dados-abertos/ufs/municipios": { corpo: rrMunicipios },
      "/dados-abertos/ufs": { corpo: rrUfs },
      "/dados-abertos/ncm/vigentes": { corpo: rrNcmVigentes },
      "/dados-abertos/ncm?": { corpo: rrNcm8471 },
      "/dados-abertos/nbs/lista": { corpo: rrNbs },
    });
    const cliente = criarClienteRegimeRegular(config, fetch);

    expect((await cliente.versao()).versaoDb).toBe("V0074");
    expect((await cliente.ufs()).find((uf) => uf.sigla === "SP")?.codigo).toBe(35);
    expect(await cliente.municipios("SP")).toContainEqual({ codigo: 3550308, nome: "São Paulo" });
    expect((await cliente.consultarNcm("84713012", "2027-03-15")).subposicao).toMatch(/portáteis/);
    expect((await cliente.ncmVigentes("2027-03-15")).map((n) => n.ncm)).toContain("61091000");
    expect((await cliente.nbsVigentes("2027-03-15")).length).toBeGreaterThan(0);

    expect(chamadas.map((c) => c.url)).toEqual([
      "http://rr:8080/api/calculadora/dados-abertos/versao",
      "http://rr:8080/api/calculadora/dados-abertos/ufs",
      "http://rr:8080/api/calculadora/dados-abertos/ufs/municipios?siglaUf=SP",
      "http://rr:8080/api/calculadora/dados-abertos/ncm?ncm=84713012&data=2027-03-15",
      "http://rr:8080/api/calculadora/dados-abertos/ncm/vigentes?data=2027-03-15",
      "http://rr:8080/api/calculadora/dados-abertos/nbs/lista?data=2027-03-15",
    ]);
  });

  it("recusa data em formato errado antes de chamar o motor", async () => {
    const { fetch, chamadas } = criarFetchFalso({});
    const cliente = criarClienteRegimeRegular(config, fetch);
    expect(() => cliente.ncmVigentes("15/03/2027")).toThrow();
    expect(chamadas).toHaveLength(0);
  });

  it("calcula e valida a resposta (venda de R$ 1.000, CBS R$ 88,00)", async () => {
    const { fetch, chamadas } = criarFetchFalso({ "/observabilidade/regime-geral": { corpo: rrCalculo } });
    const cliente = criarClienteRegimeRegular(config, fetch);
    const resultado = await cliente.calcular(operacaoRegimeRegular as OperacaoRegimeRegular);

    expect(chamadas[0]).toMatchObject({ metodo: "POST", url: "http://rr:8080/api/calculadora/observabilidade/regime-geral" });
    expect(resultado.total?.tribCalc.IBSCBSTot?.gCBS.vCBS).toBe("88.00");
    expect(resultado.total?.tribCalc.IBSCBSTot?.gIBS.vIBS).toBe("1.00");
    expect(resultado.objetos[0].tribCalc?.IBSCBS?.memoriaCalculo?.cbs).toContain("8,80%");
  });

  it("lê o Imposto Seletivo", async () => {
    const { fetch } = criarFetchFalso({ "/observabilidade/regime-geral": { corpo: rrCalculoIs } });
    const resultado = await criarClienteRegimeRegular(config, fetch).calcular(operacaoRegimeRegular as OperacaoRegimeRegular);
    expect(resultado.objetos[0].tribCalc?.IS?.vIS).toBe("15.00");
    expect(resultado.total?.tribCalc.ISTot?.vIS).toBe("15.00");
  });

  it("lê erro por item, sem total", async () => {
    const { fetch } = criarFetchFalso({ "/observabilidade/regime-geral": { corpo: rrCalculoErroItem } });
    const resultado = await criarClienteRegimeRegular(config, fetch).calcular(operacaoRegimeRegular as OperacaoRegimeRegular);
    expect(resultado.objetos[0].estadoItem).toBe("INCONSISTENCIA_ENTRADA");
    expect(resultado.objetos[0].erros?.[0].code).toBe("REG-011");
    expect(resultado.total).toBeUndefined();
  });

  it("não envia operação inválida", () => {
    const { fetch, chamadas } = criarFetchFalso({});
    const cliente = criarClienteRegimeRegular(config, fetch);
    const semAliquotas = structuredClone(operacaoRegimeRegular) as Record<string, unknown>;
    (semAliquotas.itens as Record<string, unknown>[])[0].aliquotasNominais = undefined;
    expect(() => cliente.calcular(semAliquotas as OperacaoRegimeRegular)).toThrow();
    expect(chamadas).toHaveLength(0);
  });

  it("traz o detalhe oficial em erro HTTP", async () => {
    const { fetch } = criarFetchFalso({ "/dados-abertos/ncm?": { status: 404, corpo: rrErro404 } });
    const erro = await criarClienteRegimeRegular(config, fetch)
      .consultarNcm("99999999", "2027-03-15")
      .catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroMotor);
    expect((erro as ErroMotor).message).toContain("não encontrada");
  });
});

describe("cliente do Simples Nacional", () => {
  it("lista atividades", async () => {
    const { fetch, chamadas } = criarFetchFalso({
      "/versao": { corpo: snVersao },
      "/atividades": { corpo: snAtividades },
    });
    const cliente = criarClienteSimplesNacional(config, fetch);
    expect((await cliente.versao()).versaoApp).toBe("1.0.2");
    const atividades = await cliente.atividades("2027-03-15");
    expect(atividades.find((a) => a.codigo === "09")).toMatchObject({ sujeitaFatorR: true, tpDocsAdmissiveis: ["91"] });
    expect(chamadas[1].url).toBe("http://sn:8082/api/calculadora/simples-nacional/atividades?data=2027-03-15");
  });

  it("calcula dentro do DAS (total R$ 11,74)", async () => {
    const { fetch, chamadas } = criarFetchFalso({ "/nao-assistido": { corpo: snCalculo } });
    const resultado = await criarClienteSimplesNacional(config, fetch).calcular(operacaoSimples as OperacaoSimplesNacional);
    expect(chamadas[0].url).toBe("http://sn:8082/api/calculadora/observabilidade/simples-nacional/nao-assistido");
    expect(resultado.oper.regimeApuracao).toBe("SN_PLENO");
    expect(resultado.total?.totalTributos).toBe("11.74");
    expect(resultado.resolucaoAliquotas?.itens?.[0].anexoAplicado).toBe("I");
  });

  it("reconhece o optante pelo regime regular (a API não calcula)", async () => {
    const { fetch } = criarFetchFalso({ "/nao-assistido": { corpo: snSomenteReceita } });
    const resultado = await criarClienteSimplesNacional(config, fetch).calcular(operacaoSimples as OperacaoSimplesNacional);
    expect(resultado.oper.regimeApuracao).toBe("SOMENTE_RECEITA");
    expect(resultado.objetos[0].motivoEstado?.codigo).toBe("REGIME_SOMENTE_RECEITA");
    expect(resultado.total?.totalTributos).toBeUndefined();
  });

  it("traz os códigos VSN no erro de validação (HTTP 422)", async () => {
    const { fetch } = criarFetchFalso({ "/nao-assistido": { status: 422, corpo: snErroValidacao } });
    const erro = (await criarClienteSimplesNacional(config, fetch)
      .calcular(operacaoSimples as OperacaoSimplesNacional)
      .catch((e: unknown) => e)) as ErroMotor;
    expect(erro.status).toBe(422);
    expect(erro.problema?.errors?.map((e) => e.code)).toContain("VSN-013");
  });
});
