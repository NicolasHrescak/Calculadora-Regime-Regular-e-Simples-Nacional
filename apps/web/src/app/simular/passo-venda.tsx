"use client";

import { useState } from "react";
import { resumoDoContexto, useBuscaCodigo, type CodigoEncontrado } from "@/components/use-busca-codigo";
import { Aviso, Avancado, Campo, CampoDinheiro, estiloEntrada } from "./campos";
import type { Dados, Erros } from "./dados";
import { CampoPercentual } from "./passo-empresa";

export function PassoVenda({
  dados,
  alterar,
  erros,
}: {
  dados: Dados;
  alterar: (mudancas: Partial<Dados>) => void;
  erros: Erros;
}) {
  const servico = dados.tipo === "servico";
  const [erroEscolha, setErroEscolha] = useState<string>();

  async function escolher(r: CodigoEncontrado) {
    setErroEscolha(undefined);
    alterar({ codigo: r.codigo, codigoFormatado: r.codigoFormatado, descricaoCodigo: r.descricao, impostoSeletivo: undefined });
    if (servico) {
      alterar({ impostoSeletivo: false });
      return;
    }
    // A sujeição ao Imposto Seletivo vem da consulta oficial do NCM escolhido.
    try {
      const resposta = await fetch(`/api/ncm/${r.codigo}?${new URLSearchParams({ data: dados.data })}`);
      const corpo = await resposta.json();
      if (!resposta.ok) throw new Error(corpo?.erro?.mensagem);
      alterar({ impostoSeletivo: Boolean(corpo.impostoSeletivo) });
    } catch (erro) {
      setErroEscolha(erro instanceof Error && erro.message ? erro.message : "Não foi possível consultar o produto agora.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {dados.codigo ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-slate-900">{servico ? "Serviço" : "Produto"}</span>
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
            <div className="flex flex-col">
              <span className="font-mono text-sm font-semibold text-slate-900">{dados.codigoFormatado}</span>
              <span className="text-slate-900">{dados.descricaoCodigo}</span>
            </div>
            <button
              type="button"
              onClick={() => alterar({ codigo: "", codigoFormatado: "", descricaoCodigo: "", impostoSeletivo: undefined, aliquotaIs: "" })}
              className="text-sm text-blue-700 underline underline-offset-4"
            >
              Trocar
            </button>
          </div>
        </div>
      ) : (
        <SeletorCodigo tipo={servico ? "nbs" : "ncm"} aoEscolher={escolher} erro={erros.codigo} />
      )}
      {erroEscolha && <Aviso tipo="erro">{erroEscolha}</Aviso>}

      {dados.impostoSeletivo && (
        <div className="flex flex-col gap-3">
          <Aviso>
            Este produto está sujeito ao <strong>Imposto Seletivo</strong>, cobrado sobre produtos prejudiciais à saúde
            ou ao meio ambiente. A lei ainda não definiu a alíquota: sem ela, o simulador calcula a CBS e o IBS e deixa o
            Imposto Seletivo de fora.
          </Aviso>
          <CampoPercentual
            rotulo="Alíquota do Imposto Seletivo (%), se você souber"
            valor={dados.aliquotaIs}
            aoMudar={(aliquotaIs) => alterar({ aliquotaIs })}
            erro={erros.aliquotaIs}
            exemplo="10"
          />
        </div>
      )}

      <CampoDinheiro
        rotulo={servico ? "Valor do serviço" : "Valor da venda"}
        valor={dados.valor}
        aoMudar={(valor) => alterar({ valor })}
        exemplo="1.000,00"
        ajuda="Valor da operação, com frete e seguro e sem descontos."
        erro={erros.valor}
      />

      <Avancado titulo="Avançado: classificação tributária">
        <Campo
          rotulo="Classificação tributária do IBS e da CBS (cClassTrib)"
          ajuda="Deixe em branco para tributação integral (000001), o caso mais comum. Use outro código para reduções e regimes específicos."
          erro={erros.cClassTrib}
        >
          {(props) => (
            <input
              {...props}
              inputMode="numeric"
              maxLength={6}
              value={dados.cClassTrib}
              onChange={(e) => alterar({ cClassTrib: e.target.value.replace(/\D/g, "") })}
              placeholder="000001"
              className={estiloEntrada}
            />
          )}
        </Campo>
      </Avancado>
    </div>
  );
}

/**
 * Busca no índice do mês atual (pronto desde a subida do servidor): é só uma ajuda para achar o
 * código. O cálculo confere o código escolhido na data exata da venda.
 */
function SeletorCodigo({
  tipo,
  aoEscolher,
  erro,
}: {
  tipo: "ncm" | "nbs";
  aoEscolher: (r: CodigoEncontrado) => void;
  erro?: string;
}) {
  const [consulta, setConsulta] = useState("");
  const { atual, buscando } = useBuscaCodigo(tipo, consulta, { limite: 10 });
  const servico = tipo === "nbs";

  return (
    <div className="flex flex-col gap-3">
      <Campo
        rotulo={servico ? "Qual serviço você presta?" : "Qual produto você vende?"}
        ajuda={`Digite o nome ou o código ${servico ? "NBS" : "NCM"} e escolha na lista.`}
        erro={erro}
      >
        {(props) => (
          <input
            {...props}
            type="search"
            autoComplete="off"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            placeholder={servico ? "Ex.: contabilidade" : "Ex.: camiseta de algodão"}
            className={estiloEntrada}
          />
        )}
      </Campo>
      <div aria-live="polite" className="flex flex-col gap-2">
        {buscando && <p className="text-sm text-slate-600">Buscando…</p>}
        {atual?.erro && <p className="text-sm text-red-700">{atual.erro}</p>}
        {atual?.aviso && <p className="text-sm text-amber-900">{atual.aviso}</p>}
        {atual && !atual.erro && atual.resultados.length === 0 && (
          <p className="text-sm text-slate-600">Nenhum código encontrado. Tente outras palavras ou o código.</p>
        )}
        {atual && atual.resultados.length > 0 && (
          <ul className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-200">
            {atual.resultados.map((r) => (
              <li key={r.codigo}>
                <button
                  type="button"
                  onClick={() => aoEscolher(r)}
                  className="flex w-full flex-col items-start gap-0.5 px-4 py-3 text-left hover:bg-slate-50 focus-visible:bg-blue-50 focus-visible:outline-none"
                >
                  <span className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-mono text-sm font-semibold text-slate-900">{r.codigoFormatado}</span>
                    <span className="text-slate-900">{r.descricao}</span>
                  </span>
                  {r.contexto && r.contexto.length > 0 && (
                    <span className="line-clamp-2 text-sm text-slate-600">{resumoDoContexto(r.contexto)}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
