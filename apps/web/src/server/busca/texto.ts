/**
 * Busca por texto em português, simples e sem dependências: sem acento, sem maiúsculas,
 * casando o começo das palavras ("camis" encontra "Camisetas").
 */

const PALAVRAS_VAZIAS = new Set(["a", "o", "as", "os", "de", "da", "do", "das", "dos", "e", "em", "para", "por", "com", "um", "uma", "ou"]);

/** Remove marcação HTML que vem nas descrições oficiais (ex.: <i>T-shirts</i>, cm<sup>2</sup>). */
export function semHtml(texto: string): string {
  return texto.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

/** Remove os traços de nível do início das descrições do NCM ("-- Outros" → "Outros"). */
export function semTracosIniciais(texto: string): string {
  return texto.replace(/^[\s\-–—]+/, "").trim();
}

/** Palavras normalizadas: sem acento, minúsculas, sem plural simples em "s". */
export function palavras(texto: string): string[] {
  return semHtml(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length > 0)
    .map(singular);
}

/**
 * Singular aproximado, aplicado igualmente ao índice e à consulta (o que importa é os dois lados
 * coincidirem): automóveis → automovel, animais → animal, colchões → colchao, motores → motor,
 * bens → bem, camisetas → camiseta.
 */
const PLURAIS: [RegExp, string][] = [
  [/oes$/, "ao"],
  [/aes$/, "ao"],
  [/eis$/, "el"],
  [/ais$/, "al"],
  [/ois$/, "ol"],
  [/(r|z)es$/, "$1"],
  [/ns$/, "m"],
  [/s$/, ""],
];

export function singular(palavra: string): string {
  if (palavra.length <= 3 || /\d/.test(palavra) || !palavra.endsWith("s")) return palavra;
  for (const [plural, troca] of PLURAIS) {
    if (plural.test(palavra)) return palavra.replace(plural, troca);
  }
  return palavra;
}

/** Termos da consulta, sem palavras vazias (a menos que só haja palavras vazias). */
export function termosDaConsulta(consulta: string): string[] {
  const todas = palavras(consulta);
  const uteis = todas.filter((p) => !PALAVRAS_VAZIAS.has(p));
  return uteis.length > 0 ? uteis : todas;
}

/** Só dígitos, se a consulta for um código (aceita pontos e espaços: "6109.10"). */
export function codigoDaConsulta(consulta: string): string | undefined {
  const limpa = consulta.replace(/[\s.\-/]/g, "");
  return /^\d{2,9}$/.test(limpa) ? limpa : undefined;
}

export interface CampoIndexado {
  /** Quanto vale encontrar um termo aqui. Campos mais específicos valem mais. */
  peso: number;
  palavras: string[];
  /** Primeira palavra com conteúdo: em "Calçado com sola..." é o próprio produto. */
  inicio?: string;
}

/**
 * Bônus (uma vez por item) quando algum termo abre um nível da descrição. Distingue o produto
 * ("Automóveis de passageiros") de peças e acessórios dele ("Do tipo utilizado em automóveis"):
 * precisa ser maior que a diferença de peso entre os níveis.
 */
const BONUS_INICIO = 8;

export interface Documento<T> {
  item: T;
  codigo: string;
  campos: CampoIndexado[];
}

export function criarDocumento<T>(item: T, codigo: string, campos: { peso: number; texto?: string }[]): Documento<T> {
  return {
    item,
    codigo,
    campos: campos
      .filter((c): c is { peso: number; texto: string } => Boolean(c.texto))
      .map((c) => {
        const lista = palavras(c.texto);
        return { peso: c.peso, palavras: lista, inicio: lista.find((p) => !PALAVRAS_VAZIAS.has(p)) };
      }),
  };
}

/**
 * Todos os termos precisam aparecer em algum campo. A pontuação soma, por termo, o peso do campo
 * mais específico em que ele aparece (palavra inteira vale um pouco mais que só o começo, e abrir
 * o nível da descrição vale bem mais).
 * Consulta numérica busca pelo início do código.
 */
export function buscar<T>(documentos: Documento<T>[], consulta: string, limite: number): T[] {
  const codigo = codigoDaConsulta(consulta);
  if (codigo) {
    return documentos
      .filter((d) => d.codigo.startsWith(codigo))
      .sort((a, b) => a.codigo.localeCompare(b.codigo))
      .slice(0, limite)
      .map((d) => d.item);
  }

  const termos = termosDaConsulta(consulta);
  if (termos.length === 0) return [];

  const encontrados: { doc: Documento<T>; pontos: number }[] = [];
  for (const doc of documentos) {
    let pontos = 0;
    let todos = true;
    let abreNivel = false;
    for (const termo of termos) {
      let melhor = 0;
      for (const campo of doc.campos) {
        if (campo.inicio?.startsWith(termo)) abreNivel = true;
        for (const palavra of campo.palavras) {
          if (palavra === termo) melhor = Math.max(melhor, campo.peso + 0.5);
          else if (palavra.startsWith(termo)) melhor = Math.max(melhor, campo.peso);
        }
      }
      if (melhor === 0) {
        todos = false;
        break;
      }
      pontos += melhor;
    }
    if (todos) encontrados.push({ doc, pontos: pontos + (abreNivel ? BONUS_INICIO : 0) });
  }

  return encontrados
    .sort((a, b) => b.pontos - a.pontos || a.doc.codigo.localeCompare(b.doc.codigo))
    .slice(0, limite)
    .map((e) => e.doc.item);
}
