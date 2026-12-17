"use client";

import { useEffect, useRef, useState } from "react";
import type { ResultadoSimulacao } from "@/server/simulacao/simular";
import { Aviso, BotaoPrimario, BotaoSecundario } from "./campos";
import { dadosIniciais, errosDoPasso, montarEntrada, type Atividade, type Dados, type Erros } from "./dados";
import { PassoEmpresa } from "./passo-empresa";
import { PassoLocal } from "./passo-local";
import { PassoVenda } from "./passo-venda";
import { Resultado } from "./resultado";

type Passo = 1 | 2 | 3 | 4;

const TITULOS: Record<Passo, string> = {
  1: "Sua empresa",
  2: "A venda",
  3: "Onde e quando",
  4: "Resultado",
};

interface ErroApi {
  mensagem: string;
  detalhes?: { campo: string; mensagem: string }[];
}

/** Formulário em 3 passos (empresa → venda → local e data) e o resultado da simulação. */
export function Simulador({ hoje }: { hoje: string }) {
  const [passo, setPasso] = useState<Passo>(1);
  const [dados, setDados] = useState<Dados>(() => dadosIniciais(hoje));
  const [erros, setErros] = useState<Erros>({});
  const [atividades, setAtividades] = useState<Atividade[]>();
  const [erroAtividades, setErroAtividades] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [erroApi, setErroApi] = useState<ErroApi>();
  const [resultado, setResultado] = useState<ResultadoSimulacao>();
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeiraRenderizacao = useRef(true);

  useEffect(() => {
    const controle = new AbortController();
    fetch(`/api/atividades?${new URLSearchParams({ data: dados.data })}`, { signal: controle.signal })
      .then(async (r) => {
        const corpo = await r.json();
        if (!r.ok) throw new Error(corpo?.erro?.mensagem);
        setAtividades(corpo.atividades);
      })
      .catch((e: unknown) => {
        if (!controle.signal.aborted) {
          setErroAtividades(e instanceof Error && e.message ? e.message : "Não foi possível carregar as atividades agora.");
        }
      });
    return () => controle.abort();
    // As atividades mudam raramente: carrega uma vez, com a data inicial.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leva o foco ao título a cada troca de passo (leitores de tela anunciam a nova etapa).
  useEffect(() => {
    if (primeiraRenderizacao.current) {
      primeiraRenderizacao.current = false;
      return;
    }
    titulo.current?.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [passo]);

  const atividade = atividades?.find((a) => a.codigo === dados.atividade);

  function alterar(mudancas: Partial<Dados>) {
    setDados((atual) => ({ ...atual, ...mudancas }));
    setErros((atual) => {
      const restantes = { ...atual };
      for (const campo of Object.keys(mudancas) as (keyof Dados)[]) delete restantes[campo];
      return restantes;
    });
  }

  function avancar() {
    if (passo === 4) return;
    const encontrados = errosDoPasso(passo, dados, atividade);
    setErros(encontrados);
    if (Object.keys(encontrados).length > 0) return;
    if (passo === 3) {
      void simular();
      return;
    }
    setPasso((passo + 1) as Passo);
  }

  async function simular() {
    setEnviando(true);
    setErroApi(undefined);
    try {
      const resposta = await fetch("/api/simular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(montarEntrada(dados, atividade!)),
      });
      const corpo = await resposta.json();
      if (!resposta.ok) {
        setErroApi(corpo?.erro ?? { mensagem: "Não foi possível simular agora." });
        return;
      }
      setResultado(corpo);
      setPasso(4);
    } catch {
      setErroApi({ mensagem: "Não foi possível falar com o servidor. Verifique a conexão e tente de novo." });
    } finally {
      setEnviando(false);
    }
  }

  function recomecar() {
    setDados(dadosIniciais(hoje));
    setResultado(undefined);
    setErros({});
    setErroApi(undefined);
    setPasso(1);
  }

  return (
    <div className="flex flex-col gap-6">
      {passo < 4 && (
        <ol className="flex gap-2 text-sm" aria-label="Etapas">
          {([1, 2, 3] as const).map((p) => (
            <li
              key={p}
              aria-current={p === passo ? "step" : undefined}
              className={`flex-1 border-t-4 pt-2 ${p <= passo ? "border-blue-700 text-slate-900" : "border-slate-200 text-slate-500"}`}
            >
              <span className="block text-xs">Passo {p} de 3</span>
              <span className="font-medium">{TITULOS[p]}</span>
            </li>
          ))}
        </ol>
      )}

      <h1 ref={titulo} tabIndex={-1} className="text-2xl font-semibold text-slate-900 outline-none">
        {passo === 4 ? "Resultado da simulação" : TITULOS[passo]}
      </h1>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          avancar();
        }}
        className="flex flex-col gap-8"
      >
        {passo === 1 && (
          <PassoEmpresa dados={dados} alterar={alterar} erros={erros} atividades={atividades} erroAtividades={erroAtividades} />
        )}
        {passo === 2 && <PassoVenda dados={dados} alterar={alterar} erros={erros} />}
        {passo === 3 && <PassoLocal dados={dados} alterar={alterar} erros={erros} />}
        {passo === 4 && resultado && (
          <Resultado
            resultado={resultado}
            nomeMunicipio={dados.nomeMunicipio}
            aoAlterar={() => setPasso(1)}
            aoRecomecar={recomecar}
          />
        )}

        {Object.keys(erros).length > 0 && (
          <Aviso tipo="erro">Confira os campos destacados antes de continuar.</Aviso>
        )}
        {erroApi && (
          <Aviso tipo="erro">
            <p>{erroApi.mensagem}</p>
            {erroApi.detalhes && erroApi.detalhes.length > 1 && (
              <ul className="mt-1 list-disc pl-5">
                {erroApi.detalhes.map((d) => (
                  <li key={`${d.campo}-${d.mensagem}`}>{d.mensagem}</li>
                ))}
              </ul>
            )}
          </Aviso>
        )}

        {passo < 4 && (
          <div className="flex flex-wrap gap-3">
            {passo > 1 && (
              <BotaoSecundario type="button" onClick={() => setPasso((passo - 1) as Passo)}>
                Voltar
              </BotaoSecundario>
            )}
            <BotaoPrimario type="submit" disabled={enviando}>
              {passo === 3 ? (enviando ? "Calculando…" : "Ver resultado") : "Continuar"}
            </BotaoPrimario>
          </div>
        )}
      </form>
    </div>
  );
}
