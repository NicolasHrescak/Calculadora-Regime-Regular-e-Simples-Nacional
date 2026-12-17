"use client";

import { useEffect, useState } from "react";

export type TipoCodigo = "ncm" | "nbs";

export interface CodigoEncontrado {
  codigo: string;
  codigoFormatado: string;
  descricao: string;
  contexto?: string[];
  impostoSeletivo?: boolean;
}

interface Estado {
  chave: string;
  resultados: CodigoEncontrado[];
  erro?: string;
  aviso?: string;
}

const REPETIR_APOS_MS = 3000;

/**
 * Busca de NCM/NBS no BFF enquanto o usuário digita, com espera de 300 ms entre teclas e
 * cancelamento da busca anterior. Devolve `buscando` até a resposta da consulta atual chegar.
 * Se o índice de busca ainda estiver sendo montado, refaz a busca a cada 3 s até ficar completo.
 */
export function useBuscaCodigo(tipo: TipoCodigo, consulta: string, opcoes: { data?: string; limite?: number } = {}) {
  const termo = consulta.trim();
  const { data, limite = 15 } = opcoes;
  const chave = `${tipo}:${termo}:${data ?? ""}`;
  const [estado, setEstado] = useState<Estado | null>(null);

  useEffect(() => {
    if (termo.length < 2) return;
    const controle = new AbortController();
    let temporizador: ReturnType<typeof setTimeout>;

    const buscar = async () => {
      try {
        const parametros = new URLSearchParams({ q: termo, limite: String(limite), ...(data ? { data } : {}) });
        const resposta = await fetch(`/api/${tipo}?${parametros}`, { signal: controle.signal });
        const corpo = await resposta.json();
        if (!resposta.ok) {
          setEstado({ chave, resultados: [], erro: corpo?.erro?.mensagem ?? "Não foi possível buscar agora." });
          return;
        }
        const indice = corpo.indice as { estado: string; progresso: number } | undefined;
        const incompleto = Boolean(indice && indice.estado !== "completo");
        const aviso = incompleto
          ? `A busca completa ainda está sendo preparada (${Math.round(indice!.progresso * 100)}%). Por enquanto, ela usa só a descrição curta de cada código.`
          : undefined;
        setEstado({ chave, resultados: corpo.resultados, aviso });
        // Índice ainda sendo montado: refaz a mesma busca até ficar completo.
        if (incompleto && !controle.signal.aborted) temporizador = setTimeout(buscar, REPETIR_APOS_MS);
      } catch {
        if (!controle.signal.aborted) setEstado({ chave, resultados: [], erro: "Não foi possível buscar agora." });
      }
    };

    temporizador = setTimeout(buscar, 300);
    return () => {
      clearTimeout(temporizador);
      controle.abort();
    };
  }, [chave, termo, tipo, data, limite]);

  const ativa = termo.length >= 2;
  const atual = ativa && estado?.chave === chave ? estado : null;
  return { atual, buscando: ativa && !atual };
}

/**
 * Os dois níveis mais específicos do NCM, do mais específico ao mais geral. O capítulo (muito
 * genérico, ex.: "Reatores nucleares, caldeiras, máquinas...") só aparece quando é o único nível.
 */
export function resumoDoContexto(contexto: string[] = []): string {
  const niveis = contexto.length > 1 ? contexto.slice(1) : contexto;
  return niveis.slice(-2).reverse().join(" · ");
}
