/**
 * Decimal exato com BigInt (escala fixa de 20 casas), para os cálculos tributários.
 *
 * O `number` do JavaScript não representa decimais exatamente: 18,125 × 0,2 ÷ 100 dá
 * 0,036249999… e arredonda para 0,0362 em vez de 0,0363. Aqui, valores vêm de texto
 * ("9.50", "15.33") e só são arredondados no fim, com regra explícita (meio para cima).
 */

const CASAS = 20n;
const ESCALA = 10n ** CASAS;

export class Decimal {
  private constructor(private readonly bruto: bigint) {}

  static de(valor: string | number | bigint | Decimal): Decimal {
    if (valor instanceof Decimal) return valor;
    if (typeof valor === "bigint") return new Decimal(valor * ESCALA);
    const texto = typeof valor === "number" ? numeroParaTexto(valor) : valor.trim();
    const m = /^(-)?(\d+)(?:\.(\d+))?$/.exec(texto);
    if (!m) throw new Error(`Decimal inválido: "${texto}"`);
    const [, sinal, inteiro, fracao = ""] = m;
    if (BigInt(fracao.length) > CASAS) throw new Error(`Casas demais em "${texto}"`);
    const bruto = BigInt(inteiro) * ESCALA + BigInt(fracao.padEnd(Number(CASAS), "0"));
    return new Decimal(sinal ? -bruto : bruto);
  }

  static readonly ZERO = new Decimal(0n);

  mais(outro: Decimal | string | number): Decimal {
    return new Decimal(this.bruto + Decimal.de(outro).bruto);
  }

  menos(outro: Decimal | string | number): Decimal {
    return new Decimal(this.bruto - Decimal.de(outro).bruto);
  }

  vezes(outro: Decimal | string | number): Decimal {
    return new Decimal(dividirArredondando(this.bruto * Decimal.de(outro).bruto, ESCALA));
  }

  dividido(outro: Decimal | string | number): Decimal {
    const divisor = Decimal.de(outro).bruto;
    if (divisor === 0n) throw new Error("Divisão por zero");
    return new Decimal(dividirArredondando(this.bruto * ESCALA, divisor));
  }

  /** Arredonda para `casas` decimais, meio para cima (0,5 → 1; -0,5 → -1). */
  arredondado(casas: number): Decimal {
    const fator = 10n ** (CASAS - BigInt(casas));
    return new Decimal(dividirArredondando(this.bruto, fator) * fator);
  }

  comparar(outro: Decimal | string | number): -1 | 0 | 1 {
    const b = Decimal.de(outro).bruto;
    return this.bruto < b ? -1 : this.bruto > b ? 1 : 0;
  }

  maiorQue(outro: Decimal | string | number): boolean {
    return this.comparar(outro) > 0;
  }

  menorOuIgual(outro: Decimal | string | number): boolean {
    return this.comparar(outro) <= 0;
  }

  ehZero(): boolean {
    return this.bruto === 0n;
  }

  /** Texto com exatamente `casas` decimais, arredondado meio para cima. Ex.: "1.1612". */
  fixo(casas: number): string {
    const arredondado = this.arredondado(casas).bruto;
    const negativo = arredondado < 0n;
    const absoluto = negativo ? -arredondado : arredondado;
    const inteiro = absoluto / ESCALA;
    const fracao = (absoluto % ESCALA).toString().padStart(Number(CASAS), "0").slice(0, casas);
    return `${negativo ? "-" : ""}${inteiro}${casas > 0 ? `.${fracao}` : ""}`;
  }

  /** Para exibição e gráficos. Não use o resultado em novos cálculos. */
  numero(): number {
    return Number(this.fixo(Number(CASAS)));
  }

  toString(): string {
    return this.fixo(Number(CASAS)).replace(/\.?0+$/, "");
  }
}

/** Divisão inteira arredondando meio para longe do zero. */
function dividirArredondando(dividendo: bigint, divisor: bigint): bigint {
  const negativo = dividendo < 0n !== divisor < 0n;
  const a = dividendo < 0n ? -dividendo : dividendo;
  const b = divisor < 0n ? -divisor : divisor;
  const q = (a + b / 2n) / b;
  return negativo ? -q : q;
}

function numeroParaTexto(valor: number): string {
  if (!Number.isFinite(valor)) throw new Error(`Número inválido: ${valor}`);
  // toFixed(10) evita a notação científica (1e-7) e é exato o bastante para entradas digitadas.
  return valor.toFixed(10);
}

export function dec(valor: string | number | bigint | Decimal): Decimal {
  return Decimal.de(valor);
}
