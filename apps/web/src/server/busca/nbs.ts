import type { Nbs } from "../motores/regime-regular";
import { buscar, criarDocumento, semHtml, type Documento } from "./texto";

/** Índice de busca de NBS (serviços). A lista oficial já traz a descrição completa de cada código. */

export interface ResultadoNbs {
  codigo: string;
  /** Ex.: 1.0905.50.00 */
  codigoFormatado: string;
  descricao: string;
}

export function formatarNbs(codigo: string): string {
  return `${codigo.slice(0, 1)}.${codigo.slice(1, 5)}.${codigo.slice(5, 7)}.${codigo.slice(7, 9)}`;
}

export class IndiceNbs {
  private readonly documentos: Documento<ResultadoNbs>[];

  constructor(lista: Nbs[]) {
    this.documentos = lista.map((n) => {
      const descricao = semHtml(n.descricao);
      return criarDocumento({ codigo: n.codigo, codigoFormatado: formatarNbs(n.codigo), descricao }, n.codigo, [
        { peso: 6, texto: descricao },
      ]);
    });
  }

  buscar(consulta: string, limite: number): ResultadoNbs[] {
    return buscar(this.documentos, consulta, limite);
  }
}
