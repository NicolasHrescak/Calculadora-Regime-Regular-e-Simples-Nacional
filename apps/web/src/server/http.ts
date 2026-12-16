import { z } from "zod";

export type NomeMotor = "regime-regular" | "simples-nacional";

/**
 * - `indisponivel`: o motor não respondeu (fora do ar, rede, tempo esgotado).
 * - `http`: o motor respondeu com erro (4xx/5xx); `problema` traz o detalhe oficial, se houver.
 * - `resposta-invalida`: o motor respondeu 2xx, mas fora do contrato esperado. Sinal de que a
 *   Receita mudou a API: o simulador para em vez de mostrar um valor errado.
 */
export type TipoErroMotor = "indisponivel" | "http" | "resposta-invalida";

const problemaSchema = z
  .object({
    title: z.string().optional(),
    detail: z.string().optional(),
    status: z.number().optional(),
    errors: z
      .array(
        z
          .object({
            code: z.string().optional(),
            title: z.string().optional(),
            detail: z.string().optional(),
            pointer: z.string().optional(),
          })
          .loose(),
      )
      .optional(),
  })
  .loose();

/** Corpo de erro no padrão "problem details" (RFC 9457) usado pelas APIs oficiais. */
export type ProblemaMotor = z.infer<typeof problemaSchema>;

/**
 * Marca compartilhada entre cópias do módulo. O Next.js pode carregar este arquivo mais de uma vez
 * (instrumentation e rotas), e aí `instanceof ErroMotor` falha para um erro criado pela outra cópia.
 * Use {@link ehErroMotor} para reconhecer o erro.
 */
const MARCA = Symbol.for("simulador-rtc.ErroMotor");

export class ErroMotor extends Error {
  readonly [MARCA] = true;

  constructor(
    readonly motor: NomeMotor,
    readonly tipo: TipoErroMotor,
    mensagem: string,
    readonly status?: number,
    readonly problema?: ProblemaMotor,
  ) {
    super(mensagem);
    this.name = "ErroMotor";
  }
}

/** Reconhece um {@link ErroMotor}, mesmo criado por outra cópia do módulo. */
export function ehErroMotor(erro: unknown): erro is ErroMotor {
  return typeof erro === "object" && erro !== null && (erro as Record<symbol, unknown>)[MARCA] === true;
}

export interface ChamadaMotor<T> {
  motor: NomeMotor;
  url: string;
  schema: z.ZodType<T>;
  /** Quando informado, a chamada é um POST com este corpo em JSON; senão, GET. */
  corpo?: unknown;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

/** Chama um motor e valida a resposta com o schema. Lança {@link ErroMotor} em qualquer falha. */
export async function chamarMotor<T>({
  motor,
  url,
  schema,
  corpo,
  timeoutMs,
  fetchImpl = fetch,
}: ChamadaMotor<T>): Promise<T> {
  const post = corpo !== undefined;
  let resposta: Response;
  try {
    resposta = await fetchImpl(url, {
      method: post ? "POST" : "GET",
      headers: post
        ? { Accept: "application/json", "Content-Type": "application/json" }
        : { Accept: "application/json" },
      body: post ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (erro) {
    throw new ErroMotor(motor, "indisponivel", `Motor ${motor} indisponível: ${descrever(erro)}`);
  }

  const texto = await resposta.text();
  const json = lerJson(texto);

  if (!resposta.ok) {
    const problema = problemaSchema.safeParse(json);
    const detalhe = problema.success ? (problema.data.detail ?? problema.data.title) : undefined;
    throw new ErroMotor(
      motor,
      "http",
      detalhe ?? `Motor ${motor} respondeu HTTP ${resposta.status}`,
      resposta.status,
      problema.success ? problema.data : undefined,
    );
  }

  const resultado = schema.safeParse(json);
  if (!resultado.success) {
    throw new ErroMotor(
      motor,
      "resposta-invalida",
      `Resposta fora do contrato esperado do motor ${motor}:\n${z.prettifyError(resultado.error)}`,
      resposta.status,
    );
  }
  return resultado.data;
}

function lerJson(texto: string): unknown {
  if (!texto) return undefined;
  try {
    return JSON.parse(texto);
  } catch {
    return undefined;
  }
}

function descrever(erro: unknown): string {
  if (erro instanceof Error) {
    if (erro.name === "TimeoutError") return "tempo esgotado";
    const causa = (erro as Error & { cause?: unknown }).cause;
    return causa instanceof Error ? `${erro.message} (${causa.message})` : erro.message;
  }
  return String(erro);
}
