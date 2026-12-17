"use client";

import { useEffect, useState } from "react";
import { formatarPercentual } from "@/lib/formato";
import { Aviso, Avancado, Campo, estiloEntrada } from "./campos";
import { PRIMEIRA_DATA, ULTIMA_DATA, type Dados, type Erros } from "./dados";
import { CampoPercentual } from "./passo-empresa";

interface Uf {
  codigo: number;
  nome: string;
  sigla: string;
}
interface Municipio {
  codigo: number;
  nome: string;
}
interface AliquotasAno {
  ano: number;
  cbs: string;
  ibsEstadual: string;
  ibsMunicipal: string;
  situacao: "oficial" | "publicada" | "estimativa";
}

const SITUACAO: Record<AliquotasAno["situacao"], string> = {
  oficial: "oficial",
  publicada: "fixada em norma publicada",
  estimativa: "estimativa do simulador",
};

export function PassoLocal({
  dados,
  alterar,
  erros,
}: {
  dados: Dados;
  alterar: (mudancas: Partial<Dados>) => void;
  erros: Erros;
}) {
  const [ufs, setUfs] = useState<Uf[]>();
  const [municipios, setMunicipios] = useState<{ uf: string; lista: Municipio[] }>();
  const [referencia, setReferencia] = useState<AliquotasAno>();
  const [erroCarga, setErroCarga] = useState<string>();
  const ano = dados.data.slice(0, 4);

  useEffect(() => {
    const controle = new AbortController();
    fetch("/api/ufs", { signal: controle.signal })
      .then((r) => r.json())
      .then((corpo) => setUfs([...corpo.ufs].sort((a: Uf, b: Uf) => a.nome.localeCompare(b.nome, "pt-BR"))))
      .catch(() => !controle.signal.aborted && setErroCarga("Não foi possível carregar as UFs agora."));
    return () => controle.abort();
  }, []);

  useEffect(() => {
    if (!dados.uf) return;
    const controle = new AbortController();
    fetch(`/api/ufs/${dados.uf}/municipios`, { signal: controle.signal })
      .then((r) => r.json())
      .then((corpo) =>
        setMunicipios({
          uf: dados.uf,
          lista: [...corpo.municipios].sort((a: Municipio, b: Municipio) => a.nome.localeCompare(b.nome, "pt-BR")),
        }),
      )
      .catch(() => !controle.signal.aborted && setErroCarga("Não foi possível carregar os municípios agora."));
    return () => controle.abort();
  }, [dados.uf]);

  useEffect(() => {
    if (!/^\d{4}$/.test(ano)) return;
    const controle = new AbortController();
    fetch(`/api/aliquotas-referencia?ano=${ano}`, { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : undefined))
      .then((corpo) => corpo && setReferencia(corpo.aliquotas[0]))
      .catch(() => undefined);
    return () => controle.abort();
  }, [ano]);

  const listaMunicipios = municipios?.uf === dados.uf ? municipios.lista : undefined;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-slate-700">
        O IBS é devido no local de destino: informe onde está o cliente ou onde o serviço é prestado.
      </p>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
        <Campo rotulo="UF" erro={erros.uf}>
          {(props) => (
            <select
              {...props}
              value={dados.uf}
              onChange={(e) => alterar({ uf: e.target.value, municipio: "", nomeMunicipio: "" })}
              className={estiloEntrada}
              disabled={!ufs}
            >
              <option value="">{ufs ? "Escolha" : "Carregando…"}</option>
              {ufs?.map((u) => (
                <option key={u.sigla} value={u.sigla}>
                  {u.sigla} – {nomeProprio(u.nome)}
                </option>
              ))}
            </select>
          )}
        </Campo>
        <Campo rotulo="Município" erro={erros.municipio}>
          {(props) => (
            <select
              {...props}
              value={dados.municipio}
              onChange={(e) =>
                alterar({ municipio: e.target.value, nomeMunicipio: e.target.selectedOptions[0]?.text ?? "" })
              }
              className={estiloEntrada}
              disabled={!dados.uf || !listaMunicipios}
            >
              <option value="">{!dados.uf ? "Escolha a UF primeiro" : listaMunicipios ? "Escolha" : "Carregando…"}</option>
              {listaMunicipios?.map((m) => (
                <option key={m.codigo} value={String(m.codigo)}>
                  {m.nome}
                </option>
              ))}
            </select>
          )}
        </Campo>
      </div>
      {erroCarga && <Aviso tipo="erro">{erroCarga}</Aviso>}

      <Campo
        rotulo="Data da venda"
        ajuda="A reforma muda as alíquotas ano a ano até 2033. Escolha uma data de 2027 a 2033."
        erro={erros.data}
      >
        {(props) => (
          <input
            {...props}
            type="date"
            min={PRIMEIRA_DATA}
            max={ULTIMA_DATA}
            value={dados.data}
            onChange={(e) => alterar({ data: e.target.value })}
            className={`${estiloEntrada} sm:max-w-56`}
          />
        )}
      </Campo>

      <Avancado titulo="Avançado: alíquotas do Regime Regular">
        {referencia && (
          <p className="text-sm text-slate-700">
            Para {referencia.ano}, o simulador usa CBS {formatarPercentual(referencia.cbs)}, IBS estadual{" "}
            {formatarPercentual(referencia.ibsEstadual)} e IBS municipal {formatarPercentual(referencia.ibsMunicipal)} (
            {SITUACAO[referencia.situacao]}).
          </p>
        )}
        <label className="flex items-center gap-2 text-sm text-slate-900">
          <input
            type="checkbox"
            checked={dados.usarAliquotasRR}
            onChange={(e) => alterar({ usarAliquotasRR: e.target.checked })}
            className="size-4 accent-blue-700"
          />
          Usar outras alíquotas
        </label>
        {dados.usarAliquotasRR && (
          <div className="grid gap-4 sm:grid-cols-3">
            <CampoPercentual rotulo="CBS (%)" valor={dados.cbs} aoMudar={(cbs) => alterar({ cbs })} erro={erros.cbs} exemplo="10,4" />
            <CampoPercentual
              rotulo="IBS estadual (%)"
              valor={dados.ibsEstadual}
              aoMudar={(ibsEstadual) => alterar({ ibsEstadual })}
              erro={erros.ibsEstadual}
              exemplo="0,05"
            />
            <CampoPercentual
              rotulo="IBS municipal (%)"
              valor={dados.ibsMunicipal}
              aoMudar={(ibsMunicipal) => alterar({ ibsMunicipal })}
              erro={erros.ibsMunicipal}
              exemplo="0,05"
            />
          </div>
        )}
      </Avancado>
    </div>
  );
}

/** "SÃO PAULO" → "São Paulo" (as UFs vêm em maiúsculas do motor oficial). */
function nomeProprio(nome: string): string {
  const minusculas = new Set(["de", "do", "da", "dos", "das", "e"]);
  return nome
    .toLowerCase()
    .split(" ")
    .map((p, i) => (i > 0 && minusculas.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
}
