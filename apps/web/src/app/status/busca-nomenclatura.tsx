"use client";

import { useEffect, useId, useState } from "react";

type Tipo = "ncm" | "nbs";

interface Resultado {
  codigo: string;
  codigoFormatado: string;
  descricao: string;
  contexto?: string[];
  impostoSeletivo?: boolean;
}

interface Estado {
  /** Consulta a que estes resultados respondem. */
  chave: string;
  resultados: Resultado[];
  erro?: string;
  aviso?: string;
}

const TIPOS: { valor: Tipo; rotulo: string; exemplo: string }[] = [
  { valor: "ncm", rotulo: "Produto (NCM)", exemplo: "camiseta de algodão" },
  { valor: "nbs", rotulo: "Serviço (NBS)", exemplo: "consultoria financeira" },
];

/** Busca de códigos por descrição, com espera curta entre teclas para não sobrecarregar o servidor. */
export function BuscaNomenclatura() {
  const idCampo = useId();
  const [tipo, setTipo] = useState<Tipo>("ncm");
  const [consulta, setConsulta] = useState("");
  const [estado, setEstado] = useState<Estado | null>(null);

  const termo = consulta.trim();
  const chave = `${tipo}:${termo}`;

  useEffect(() => {
    if (termo.length < 2) return;
    const controle = new AbortController();
    const espera = setTimeout(async () => {
      try {
        const resposta = await fetch(`/api/${tipo}?${new URLSearchParams({ q: termo, limite: "15" })}`, {
          signal: controle.signal,
        });
        const corpo = await resposta.json();
        if (!resposta.ok) {
          setEstado({ chave, resultados: [], erro: corpo?.erro?.mensagem ?? "Não foi possível buscar agora." });
          return;
        }
        const indice = corpo.indice as { estado: string; progresso: number } | undefined;
        const aviso =
          indice && indice.estado !== "completo"
            ? `A busca completa ainda está sendo preparada (${Math.round(indice.progresso * 100)}%). Por enquanto, ela usa só a descrição curta de cada código.`
            : undefined;
        setEstado({ chave, resultados: corpo.resultados, aviso });
      } catch {
        if (!controle.signal.aborted) setEstado({ chave, resultados: [], erro: "Não foi possível buscar agora." });
      }
    }, 300);
    return () => {
      clearTimeout(espera);
      controle.abort();
    };
  }, [chave, termo, tipo]);

  const atual = termo.length >= 2 && estado?.chave === chave ? estado : null;
  const buscando = termo.length >= 2 && !atual;
  const exemplo = TIPOS.find((t) => t.valor === tipo)?.exemplo;

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex gap-2">
        <legend className="sr-only">O que você vende?</legend>
        {TIPOS.map((t) => (
          <label
            key={t.valor}
            className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm ${
              tipo === t.valor ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 text-slate-700"
            }`}
          >
            <input
              type="radio"
              name="tipo"
              value={t.valor}
              checked={tipo === t.valor}
              onChange={() => setTipo(t.valor)}
              className="sr-only"
            />
            {t.rotulo}
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor={idCampo} className="text-sm font-medium">
          Descrição ou código
        </label>
        <input
          id={idCampo}
          type="search"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          placeholder={`Ex.: ${exemplo}`}
          autoComplete="off"
          className="rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200"
        />
      </div>

      <div aria-live="polite" className="flex flex-col gap-3">
        {buscando && <p className="text-sm text-slate-600">Buscando…</p>}
        {atual?.erro && <p className="text-sm text-red-700">{atual.erro}</p>}
        {atual?.aviso && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{atual.aviso}</p>
        )}
        {atual && !atual.erro && (
          <p className="text-sm text-slate-600">
            {atual.resultados.length === 0
              ? "Nenhum código encontrado. Tente outras palavras."
              : `${atual.resultados.length} código(s) encontrado(s).`}
          </p>
        )}
        {atual && atual.resultados.length > 0 && (
          <ul className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-200">
            {atual.resultados.map((r) => (
              <li key={r.codigo} className="flex flex-col gap-0.5 px-4 py-3">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-mono text-sm font-semibold">{r.codigoFormatado}</span>
                  <span>{r.descricao}</span>
                  {r.impostoSeletivo && (
                    <span className="rounded bg-purple-100 px-1.5 py-0.5 text-xs text-purple-800">
                      Imposto Seletivo
                    </span>
                  )}
                </div>
                {r.contexto && r.contexto.length > 0 && (
                  <span className="line-clamp-2 text-sm text-slate-600" title={r.contexto.join(" › ")}>
                    {resumoDoContexto(r.contexto)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * Os dois níveis mais específicos, do mais específico ao mais geral. O capítulo (muito genérico,
 * ex.: "Reatores nucleares, caldeiras, máquinas...") só aparece quando é o único nível.
 */
function resumoDoContexto(contexto: string[]): string {
  const niveis = contexto.length > 1 ? contexto.slice(1) : contexto;
  return niveis.slice(-2).reverse().join(" · ");
}
