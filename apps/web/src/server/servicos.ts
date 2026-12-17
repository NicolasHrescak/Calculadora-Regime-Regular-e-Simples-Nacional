import { TTL, criarCache } from "./cache";
import { lerConfigMotores, type ConfigMotores } from "./config";
import { IndiceNbs, type ResultadoNbs } from "./busca/nbs";
import { IndiceNcm, type ResultadoNcm, type SituacaoIndice } from "./busca/ncm";
import { ehErroMotor, type NomeMotor } from "./http";
import { criarClienteRegimeRegular, type Municipio, type NcmConsulta, type Uf } from "./motores/regime-regular";
import { criarClienteSimplesNacional, type AtividadeSimples } from "./motores/simples-nacional";
import { simular, type ResultadoSimulacao } from "./simulacao/simular";
import { singleton } from "./singleton";

/**
 * Serviços do BFF: o que as rotas da API usam. Junta os clientes dos motores, o cache e os
 * índices de busca, num único objeto por processo.
 */

export interface StatusMotor {
  motor: NomeMotor;
  disponivel: boolean;
  versaoApp?: string;
  versaoDb?: string;
  dataVersaoDb?: string;
  erro?: string;
}

export interface Status {
  motores: StatusMotor[];
  indiceNcm: (SituacaoIndice & { mes: string }) | null;
}

export interface ResultadoBusca<T> {
  resultados: T[];
  /** Mês de vigência usado na busca (AAAA-MM-01). */
  mes: string;
  indice?: SituacaoIndice;
}

/** Data de hoje em Brasília (AAAA-MM-DD). */
export function hoje(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

/**
 * Os índices de busca são montados por MÊS de vigência (primeiro dia do mês), para não remontar
 * um índice de NCM (milhares de consultas) a cada data diferente. A busca é só uma ajuda para
 * achar o código: o cálculo valida o código na data exata da operação.
 */
export function mesDeVigencia(data: string): string {
  return `${data.slice(0, 7)}-01`;
}

export function criarServicos(config: ConfigMotores, fetchImpl?: typeof fetch) {
  const regimeRegular = criarClienteRegimeRegular(config, fetchImpl);
  const simplesNacional = criarClienteSimplesNacional(config, fetchImpl);

  const cacheUfs = criarCache<Uf[]>({ ttlMs: TTL.referencia, maxEntradas: 1 });
  const cacheMunicipios = criarCache<Municipio[]>({ ttlMs: TTL.referencia, maxEntradas: 27 });
  const cacheAtividades = criarCache<AtividadeSimples[]>({ ttlMs: TTL.referencia, maxEntradas: 12 });
  const cacheNbs = criarCache<IndiceNbs>({ ttlMs: TTL.referencia, maxEntradas: 3 });
  const cacheNcm = criarCache<IndiceNcm>({ ttlMs: TTL.referencia, maxEntradas: 3 });
  const cacheNcmConsulta = criarCache<NcmConsulta>({ ttlMs: TTL.referencia, maxEntradas: 2000 });
  let ultimoIndiceNcm: { mes: string; indice: IndiceNcm } | undefined;

  function indiceNbs(mes: string): Promise<IndiceNbs> {
    return cacheNbs.obter(mes, async () => new IndiceNbs(await regimeRegular.nbsVigentes(mes)));
  }

  async function indiceNcm(mes: string): Promise<IndiceNcm> {
    const indice = await cacheNcm.obter(mes, async () => {
      const novo = new IndiceNcm(regimeRegular, mes, {
        aoTerminar: (s) =>
          console.info(`[busca] Índice de NCM de ${mes} completo (${s.falhas} grupo(s) sem hierarquia).`),
      });
      await novo.iniciar();
      return novo;
    });
    ultimoIndiceNcm = { mes, indice };
    return indice;
  }

  return {
    async status(): Promise<Status> {
      const verificar = async (
        motor: NomeMotor,
        versao: () => Promise<{ versaoApp: string; versaoDb: string; dataVersaoDb: string }>,
      ): Promise<StatusMotor> => {
        try {
          const { versaoApp, versaoDb, dataVersaoDb } = await versao();
          return { motor, disponivel: true, versaoApp, versaoDb, dataVersaoDb };
        } catch (erro) {
          return { motor, disponivel: false, erro: erro instanceof Error ? erro.message : String(erro) };
        }
      };
      const motores = await Promise.all([
        verificar("regime-regular", regimeRegular.versao),
        verificar("simples-nacional", simplesNacional.versao),
      ]);
      const indice = ultimoIndiceNcm ? { mes: ultimoIndiceNcm.mes, ...ultimoIndiceNcm.indice.estado } : null;
      return { motores, indiceNcm: indice };
    },

    ufs: () => cacheUfs.obter("ufs", regimeRegular.ufs),

    consultarNcm: (ncm: string, data: string) => cacheNcmConsulta.obter(`${ncm}:${data}`, () => regimeRegular.consultarNcm(ncm, data)),

    municipios: (siglaUf: string) => cacheMunicipios.obter(siglaUf, () => regimeRegular.municipios(siglaUf)),

    atividades: (data: string) => cacheAtividades.obter(data, () => simplesNacional.atividades(data)),

    async buscarNcm(consulta: string, data: string, limite: number): Promise<ResultadoBusca<ResultadoNcm>> {
      const mes = mesDeVigencia(data);
      const indice = await indiceNcm(mes);
      return { resultados: indice.buscar(consulta, limite), mes, indice: indice.estado };
    },

    async buscarNbs(consulta: string, data: string, limite: number): Promise<ResultadoBusca<ResultadoNbs>> {
      const mes = mesDeVigencia(data);
      return { resultados: (await indiceNbs(mes)).buscar(consulta, limite), mes };
    },

    /** Simula uma venda nos três cenários (ver simulacao/simular.ts). */
    simular(entrada: unknown): Promise<ResultadoSimulacao> {
      return simular(entrada, {
        regimeRegular,
        simplesNacional,
        atividades: (data) => cacheAtividades.obter(data, () => simplesNacional.atividades(data)),
        descreverServico: async (nbs, data) =>
          (await indiceNbs(mesDeVigencia(data))).buscar(nbs, 1).find((r) => r.codigo === nbs)?.descricao,
      });
    },

    /**
     * Prepara o índice de NCM do mês atual em segundo plano, tentando de novo enquanto o motor
     * ainda não subiu. Chamado uma vez na inicialização do servidor (instrumentation.ts).
     */
    async aquecer(tentativas = 10, esperaMs = 5_000): Promise<void> {
      const mes = mesDeVigencia(hoje());
      for (let tentativa = 1; tentativa <= tentativas; tentativa++) {
        try {
          await indiceNcm(mes);
          console.info(`[busca] Índice básico de NCM de ${mes} pronto; hierarquia completa em segundo plano.`);
          return;
        } catch (erro) {
          const motivo = ehErroMotor(erro) ? erro.message : String(erro);
          console.warn(`[busca] Tentativa ${tentativa}/${tentativas} de preparar o índice de NCM falhou: ${motivo}`);
          await new Promise((resolve) => setTimeout(resolve, esperaMs * Math.min(tentativa, 6)));
        }
      }
    },
  };
}

export type Servicos = ReturnType<typeof criarServicos>;

/** Serviços do processo, com a configuração das variáveis de ambiente. */
export function servicos(): Servicos {
  return singleton("servicos", () => criarServicos(lerConfigMotores()));
}
