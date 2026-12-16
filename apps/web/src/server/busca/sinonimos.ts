import { palavras } from "./texto";

/**
 * Palavras do dia a dia que não aparecem (ou aparecem com outro sentido) na tabela oficial do NCM,
 * com os termos oficiais do produto. Quando a consulta tem uma delas, os resultados pelos termos
 * oficiais vêm primeiro, seguidos dos da busca literal. Lista curta de propósito: amplie conforme
 * as buscas reais sem bom resultado.
 */
const SINONIMOS_NCM: Record<string, string> = {
  geladeira: "refrigeradores",
  freezer: "congeladores",
  notebook: "processamento dados portateis",
  laptop: "processamento dados portateis",
  computador: "processamento dados",
  celular: "telefones",
  televisor: "monitores receptores televisao",
  tv: "monitores receptores televisao",
  carro: "automoveis passageiros",
  sapato: "calcado",
  remedio: "medicamentos",
  sofa: "assentos estofados",
  refrigerante: "aguas gaseificadas adicionadas acucar",
  roupa: "vestuario",
  shampoo: "xampus",
  maquiagem: "maquilagem",
};

const POR_PALAVRA = new Map(Object.entries(SINONIMOS_NCM).map(([popular, oficial]) => [palavras(popular)[0], oficial]));

/** Troca as palavras populares da consulta pelos termos oficiais. Devolve a própria consulta se nada mudar. */
export function comSinonimosNcm(consulta: string): string {
  const termos = palavras(consulta);
  if (!termos.some((t) => POR_PALAVRA.has(t))) return consulta;
  return termos.map((t) => POR_PALAVRA.get(t) ?? t).join(" ");
}
