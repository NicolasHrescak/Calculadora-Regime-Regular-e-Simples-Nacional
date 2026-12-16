import type { ClienteRegimeRegular, NcmConsulta, NcmVigente } from "../motores/regime-regular";
import { comSinonimosNcm } from "./sinonimos";
import { buscar, criarDocumento, semHtml, semTracosIniciais, type Documento } from "./texto";

/**
 * Índice de busca de NCM por descrição.
 *
 * A lista oficial de NCM vigentes só traz o último nível da descrição ("-- Outros", "De algodão").
 * Para "camiseta" encontrar 6109.10.00, o índice completo busca a hierarquia de cada grupo de NCM
 * (capítulo, posição, subposição, item) na consulta oficial: uma chamada por grupo de 7 dígitos,
 * cerca de 8.500 chamadas, feitas em segundo plano. Enquanto isso, a busca usa o índice básico
 * (só o último nível), e a resposta avisa que o índice está incompleto.
 */

export interface ResultadoNcm {
  codigo: string;
  /** Ex.: 6109.10.00 */
  codigoFormatado: string;
  /** Último nível da descrição, sem traços e sem HTML. */
  descricao: string;
  /** Níveis acima, do mais geral ao mais específico (capítulo, posição, subposição, item). */
  contexto: string[];
  /** Sujeito ao Imposto Seletivo? Indefinido enquanto o índice completo não chega a este NCM. */
  impostoSeletivo?: boolean;
}

export type EstadoIndice = "carregando" | "basico" | "completo" | "erro";

export interface SituacaoIndice {
  estado: EstadoIndice;
  /** De 0 a 1: parte dos grupos de NCM com hierarquia completa. */
  progresso: number;
  /** Grupos cuja consulta falhou (ficam só com o último nível). */
  falhas: number;
  erro?: string;
}

export function formatarNcm(codigo: string): string {
  return `${codigo.slice(0, 4)}.${codigo.slice(4, 6)}.${codigo.slice(6, 8)}`;
}

const PESO = { descricao: 6, item: 5, subposicao: 4, posicao: 3, capitulo: 1 } as const;

function documento(vigente: NcmVigente, hierarquia?: Partial<NcmConsulta>): Documento<ResultadoNcm> {
  const descricao = semTracosIniciais(semHtml(vigente.descricao));
  const contexto = hierarquia
    ? [hierarquia.capitulo, hierarquia.posicao, hierarquia.subposicao, hierarquia.item]
        .filter((t): t is string => Boolean(t))
        .map(semHtml)
    : [];
  const item: ResultadoNcm = {
    codigo: vigente.ncm,
    codigoFormatado: formatarNcm(vigente.ncm),
    descricao,
    contexto,
    impostoSeletivo: hierarquia?.tributadoPeloImpostoSeletivo,
  };
  return criarDocumento(item, vigente.ncm, [
    { peso: PESO.descricao, texto: descricao },
    { peso: PESO.item, texto: hierarquia?.item },
    { peso: PESO.subposicao, texto: hierarquia?.subposicao },
    { peso: PESO.posicao, texto: hierarquia?.posicao },
    { peso: PESO.capitulo, texto: hierarquia?.capitulo },
  ]);
}

export interface OpcoesIndiceNcm {
  /** Consultas simultâneas ao motor durante a montagem do índice completo. */
  concorrencia?: number;
  /** A cada quantos grupos o índice parcial é republicado para a busca. */
  publicarACada?: number;
  aoTerminar?: (situacao: SituacaoIndice) => void;
}

/** Índice de NCM de uma data. Comece com {@link IndiceNcm.iniciar}; busque a qualquer momento. */
export class IndiceNcm {
  private documentos: Documento<ResultadoNcm>[] = [];
  private situacao: SituacaoIndice = { estado: "carregando", progresso: 0, falhas: 0 };
  private basicoPronto: Promise<void> | undefined;

  constructor(
    private readonly cliente: Pick<ClienteRegimeRegular, "ncmVigentes" | "consultarNcm">,
    private readonly data: string,
    private readonly opcoes: OpcoesIndiceNcm = {},
  ) {}

  /** Carrega o índice básico (aguardável) e dispara o completo em segundo plano. */
  iniciar(): Promise<void> {
    this.basicoPronto ??= this.carregar();
    return this.basicoPronto;
  }

  get estado(): SituacaoIndice {
    return { ...this.situacao };
  }

  /** Com palavra popular na consulta (ver sinonimos.ts), os resultados pelos termos oficiais vêm primeiro. */
  buscar(consulta: string, limite: number): ResultadoNcm[] {
    const alternativa = comSinonimosNcm(consulta);
    const oficiais = alternativa === consulta ? [] : buscar(this.documentos, alternativa, limite);
    const literais = buscar(this.documentos, consulta, limite);
    const vistos = new Set(oficiais.map((r) => r.codigo));
    return [...oficiais, ...literais.filter((r) => !vistos.has(r.codigo))].slice(0, limite);
  }

  private async carregar(): Promise<void> {
    let vigentes: NcmVigente[];
    try {
      vigentes = await this.cliente.ncmVigentes(this.data);
    } catch (erro) {
      this.situacao = { estado: "erro", progresso: 0, falhas: 0, erro: mensagem(erro) };
      this.basicoPronto = undefined; // permite nova tentativa
      throw erro;
    }
    this.documentos = vigentes.map((v) => documento(v));
    this.situacao = { estado: "basico", progresso: 0, falhas: 0 };
    void this.completar(vigentes);
  }

  private async completar(vigentes: NcmVigente[]): Promise<void> {
    const { concorrencia = 8, publicarACada = 500 } = this.opcoes;

    // Agrupa pelos 7 primeiros dígitos: o grupo compartilha capítulo, posição, subposição e item.
    const grupos = new Map<string, NcmVigente[]>();
    for (const v of vigentes) {
      const chave = v.ncm.slice(0, 7);
      grupos.set(chave, [...(grupos.get(chave) ?? []), v]);
    }
    const filas = [...grupos.values()];
    const hierarquias = new Map<string, Partial<NcmConsulta>>();
    let feitos = 0;
    let falhas = 0;
    let proximo = 0;

    const publicar = () => {
      this.documentos = vigentes.map((v) => documento(v, hierarquias.get(v.ncm)));
    };

    const trabalhador = async () => {
      while (proximo < filas.length) {
        const grupo = filas[proximo++];
        try {
          const hierarquia = await this.cliente.consultarNcm(grupo[0].ncm, this.data);
          hierarquias.set(grupo[0].ncm, hierarquia);
          // O resto do grupo herda capítulo, posição, subposição e item. A sujeição ao Imposto
          // Seletivo é por NCM: fica indefinida para os demais (a simulação consulta o NCM escolhido).
          const { capitulo, posicao, subposicao, item } = hierarquia;
          for (const v of grupo.slice(1)) hierarquias.set(v.ncm, { capitulo, posicao, subposicao, item });
        } catch {
          falhas++;
        }
        feitos++;
        this.situacao = { estado: "basico", progresso: feitos / filas.length, falhas };
        if (feitos % publicarACada === 0) publicar();
      }
    };

    await Promise.all(Array.from({ length: Math.min(concorrencia, filas.length || 1) }, trabalhador));
    publicar();
    this.situacao = { estado: "completo", progresso: 1, falhas };
    this.opcoes.aoTerminar?.(this.estado);
  }
}

function mensagem(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}
