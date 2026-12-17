import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { ehErroMotor, type NomeMotor } from "./http";
import { verificarLimite, type TipoLimite } from "./limite";
import { dataIso } from "./motores/comum";

/**
 * Utilitários das rotas da API (BFF). Todas as respostas de erro têm o mesmo formato:
 *   { "erro": { "codigo": "...", "mensagem": "...", ... } }
 * com mensagens em português, prontas para a tela.
 */

export interface CorpoErro {
  erro: {
    codigo: string;
    mensagem: string;
    motor?: NomeMotor;
    detalhes?: { campo: string; mensagem: string }[];
  };
}

const NOME_MOTOR: Record<NomeMotor, string> = {
  "regime-regular": "Regime Regular",
  "simples-nacional": "Simples Nacional",
};

/** Reconhece erro de validação do Zod, mesmo vindo de outra cópia do módulo (ver ehErroMotor). */
function ehErroDeValidacao(erro: unknown): erro is z.ZodError {
  return (
    erro instanceof z.ZodError ||
    (erro instanceof Error && erro.name === "ZodError" && Array.isArray((erro as z.ZodError).issues))
  );
}

/** Regra de negócio violada (ex.: receita acima do limite do Simples). Ver regras/simples. */
function ehErroDeRegra(erro: unknown): erro is Error {
  return erro instanceof Error && (erro as Error & { ehErroRegra?: boolean }).ehErroRegra === true;
}

export function respostaDeErro(erro: unknown): Response {
  if (ehErroDeRegra(erro) || erro instanceof RangeError) {
    return Response.json(
      { erro: { codigo: "regra-de-negocio", mensagem: erro.message } } satisfies CorpoErro,
      { status: 422 },
    );
  }

  if (ehErroDeValidacao(erro)) {
    return Response.json(
      {
        erro: {
          codigo: "parametros-invalidos",
          mensagem: erro.issues[0]?.message ?? "Parâmetros inválidos.",
          detalhes: erro.issues.map((i) => ({ campo: i.path.join("."), mensagem: i.message })),
        },
      } satisfies CorpoErro,
      { status: 400 },
    );
  }

  if (ehErroMotor(erro)) {
    const nome = NOME_MOTOR[erro.motor];
    if (erro.tipo === "resposta-invalida") {
      // Contrato da Receita mudou: precisa de atenção de quem mantém o simulador.
      console.error(`[motor] ${erro.message}`);
    }
    const [status, mensagem] =
      erro.tipo === "indisponivel"
        ? [503, `O motor de cálculo da Receita (${nome}) não respondeu. Tente de novo em instantes.`]
        : erro.tipo === "resposta-invalida"
          ? [502, `O motor de cálculo da Receita (${nome}) respondeu num formato inesperado.`]
          : [erro.status === 404 ? 404 : 502, erro.message];
    return Response.json(
      { erro: { codigo: `motor-${erro.tipo}`, mensagem, motor: erro.motor } } satisfies CorpoErro,
      { status },
    );
  }

  console.error("[api] Erro inesperado:", erro);
  return Response.json(
    { erro: { codigo: "interno", mensagem: "Erro interno. Tente de novo em instantes." } } satisfies CorpoErro,
    { status: 500 },
  );
}

/** Lê e valida os parâmetros da URL (query string). Lança ZodError se inválidos. */
export function lerParametros<T>(request: Request, schema: z.ZodType<T>): T {
  return schema.parse(Object.fromEntries(new URL(request.url).searchParams));
}

/**
 * Executa a rota e converte qualquer erro na resposta padrão. Os erros internos do Next.js
 * (por exemplo, a interrupção do pré-render quando a rota lê request.url) são devolvidos a ele.
 * Com `limite`, recusa com 429 quem passou do limite de uso por IP (ver limite.ts).
 */
export async function tratar(
  rota: () => Promise<unknown>,
  limite?: { request: Request; tipo: TipoLimite },
): Promise<Response> {
  if (limite) {
    const resultado = verificarLimite(limite.request, limite.tipo);
    if (resultado && !resultado.permitido) {
      const segundos = Math.max(1, Math.ceil(resultado.esperarMs / 1000));
      return Response.json(
        {
          erro: {
            codigo: "limite-de-uso",
            mensagem: `Muitas consultas seguidas. Tente de novo em ${segundos} segundo${segundos > 1 ? "s" : ""}.`,
          },
        } satisfies CorpoErro,
        { status: 429, headers: { "Retry-After": String(segundos), "RateLimit-Limit": String(resultado.limite) } },
      );
    }
  }
  try {
    const dados = await rota();
    return dados instanceof Response ? dados : Response.json(dados);
  } catch (erro) {
    unstable_rethrow(erro);
    return respostaDeErro(erro);
  }
}

export const parametrosBusca = z.object({
  q: z
    .string({ error: "Informe o que buscar." })
    .trim()
    .min(2, "Digite ao menos 2 caracteres.")
    .max(100, "Busca longa demais."),
  data: dataIso.optional(),
  limite: z.coerce.number().int().min(1).max(50).default(20),
});

export const parametrosData = z.object({ data: dataIso.optional() });

export const siglaUf = z
  .string()
  .regex(/^[A-Za-z]{2}$/, "UF deve ter 2 letras.")
  .transform((uf) => uf.toUpperCase());

/** Valor em reais vindo da URL: aceita "720000", "720000.50" e "720.000,50". */
export const valorEmReais = z
  .string()
  .trim()
  .transform((v) => (v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v))
  .pipe(z.string().regex(/^\d{1,13}(\.\d{1,2})?$/, "Valor inválido: use números, como 720000 ou 720000,50."));

export const anoSimulacao = z.coerce
  .number({ error: "Ano inválido." })
  .int("Ano inválido.")
  .min(2026, "A simulação começa em 2026.")
  .max(2040, "A simulação vai até 2040.");
