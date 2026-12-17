/**
 * Formatação para a tela (pt-BR), a partir dos decimais em texto que o BFF devolve ("1234.50").
 * Trabalha no texto para não passar por number e perder precisão.
 */

function separarMilhares(inteiro: string): string {
  return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** "1234.5" → "1.234,50". */
export function formatarDecimal(valor: string, casas = 2): string {
  const negativo = valor.trim().startsWith("-");
  const [inteiro, fracao = ""] = valor.trim().replace(/^-/, "").split(".");
  const fracaoAjustada = (fracao + "0".repeat(casas)).slice(0, casas);
  return `${negativo ? "-" : ""}${separarMilhares(inteiro || "0")}${casas > 0 ? `,${fracaoAjustada}` : ""}`;
}

/** "1234.5" → "R$ 1.234,50". */
export function formatarReais(valor: string): string {
  return `R$ ${formatarDecimal(valor, 2)}`;
}

/** "10.5" → "10,50%". */
export function formatarPercentual(valor: string, casas = 2): string {
  return `${formatarDecimal(valor, casas)}%`;
}

/** "2027-03-15" → "15/03/2027". */
export function formatarData(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

/** Texto digitado pelo usuário ("1.000,50" ou "1000.50") → "1000.50"; undefined se inválido. */
export function lerDinheiro(texto: string): string | undefined {
  const limpo = texto.trim().replace(/^R\$\s*/, "");
  if (!limpo) return undefined;
  const normalizado = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  return /^\d{1,13}(\.\d{1,2})?$/.test(normalizado) ? normalizado : undefined;
}

/** Percentual digitado ("1,1612" ou "1.1612") → "1.1612"; undefined se inválido. */
export function lerPercentual(texto: string): string | undefined {
  const normalizado = texto.trim().replace("%", "").replace(",", ".");
  return /^\d{1,3}(\.\d{1,10})?$/.test(normalizado) ? normalizado : undefined;
}
