"use client";

import { useId, useState } from "react";
import { formatarData, formatarPercentual, formatarReais } from "@/lib/formato";
import type { Cenario, ResultadoSimulacao } from "@/server/simulacao/simular";
import { Aviso, BotaoPrimario, BotaoSecundario } from "./campos";

const SITUACAO: Record<string, string> = {
  oficial: "oficial",
  publicada: "fixada em norma publicada",
  estimativa: "estimativa do simulador",
  informada: "informada por você",
};

export function Resultado({
  resultado,
  nomeMunicipio,
  aoAlterar,
  aoRecomecar,
}: {
  resultado: ResultadoSimulacao;
  nomeMunicipio: string;
  aoAlterar: () => void;
  aoRecomecar: () => void;
}) {
  const { entrada, cenarios, aliquotas } = resultado;
  const [das, porFora] = cenarios;
  const diferenca = Number(resultado.diferencaSairDoDas);
  const produto = entrada.tipo === "produto" ? "Venda" : "Serviço";

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="text-slate-700">
          {produto} de <strong>{formatarReais(entrada.valor)}</strong> · {entrada.descricao ?? entrada.codigo} ·{" "}
          {nomeMunicipio}/{entrada.uf} · {formatarData(entrada.data)}
        </p>
        {entrada.regimeAtual === "regular" && (
          <p className="text-sm text-slate-600">
            Sua empresa hoje está no regime regular: os cenários do Simples mostram como seria se ela migrasse.
          </p>
        )}
      </header>

      {/* Destaque: a decisão que a reforma cria para quem está no Simples. */}
      <section aria-labelledby="titulo-destaque" className="rounded-xl border border-blue-200 bg-blue-50 p-5">
        <h2 id="titulo-destaque" className="text-lg font-semibold text-slate-900">
          CBS e IBS: dentro ou fora do DAS?
        </h2>
        {diferenca > 0 ? (
          <p className="mt-2 text-slate-800">
            Recolher a CBS e o IBS por fora do DAS custa <strong>{formatarReais(resultado.diferencaSairDoDas)}</strong> a
            mais nesta venda, e esse mesmo valor vira <strong>crédito para o seu cliente</strong>, se ele for uma empresa
            do regime regular. Para quem vende a consumidores, o crédito não faz diferença; para quem vende a outras
            empresas, ele pode tornar o preço mais competitivo.
          </p>
        ) : (
          <p className="mt-2 text-slate-800">Nesta venda, os dois caminhos resultam no mesmo valor de CBS e IBS.</p>
        )}
      </section>

      <section aria-labelledby="titulo-cenarios" className="flex flex-col gap-4">
        <h2 id="titulo-cenarios" className="text-xl font-semibold text-slate-900">
          Tributos sobre esta venda
        </h2>
        <ul className="grid gap-4 md:grid-cols-3 md:grid-rows-[auto_auto_auto_1fr] md:gap-y-0">
          {cenarios.map((c) => (
            <CartaoCenario key={c.id} cenario={c} />
          ))}
        </ul>
        <BarrasCenarios cenarios={cenarios} />
      </section>

      {resultado.avisos.length > 0 && (
        <section aria-labelledby="titulo-avisos" className="flex flex-col gap-2">
          <h2 id="titulo-avisos" className="text-base font-semibold text-slate-900">
            Atenção
          </h2>
          <ul className="flex flex-col gap-2">
            {resultado.avisos.map((a) => (
              <li key={a}>
                <Aviso>{a}</Aviso>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Aviso tipo="info">
        Esta simulação compara só os tributos sobre o consumo desta venda: CBS, IBS e Imposto Seletivo. Ela{" "}
        <strong>não inclui IRPJ, CSLL, INSS</strong> e outros tributos que também mudam entre os regimes, por isso não
        diz sozinha qual regime é melhor para a sua empresa. Converse com o seu contador.
      </Aviso>

      <details className="rounded-lg border border-slate-200 px-4 py-3">
        <summary className="cursor-pointer font-medium text-slate-900">Detalhes técnicos</summary>
        <div className="mt-4 flex flex-col gap-6 text-sm text-slate-800">
          <TabelaCenarios cenarios={cenarios} />

          <div className="flex flex-col gap-1">
            <h3 className="font-semibold text-slate-900">Alíquotas do Simples Nacional</h3>
            {aliquotas.simples.modo === "automatico" ? (
              <p>
                Calculadas pela receita: Anexo {aliquotas.simples.anexo}, {aliquotas.simples.faixa}ª faixa, alíquota
                efetiva total de {formatarPercentual(aliquotas.simples.aliquotaEfetivaTotal ?? "0", 4)}.
              </p>
            ) : (
              <p>Informadas por você (extrato do PGDAS-D), Anexo {aliquotas.simples.anexo}.</p>
            )}
            <p>
              CBS {formatarPercentual(aliquotas.simples.pCBSSN ?? "0", 4)}
              {aliquotas.simples.pIBSSN ? ` · IBS ${formatarPercentual(aliquotas.simples.pIBSSN, 4)}` : " · IBS fora do DAS (sublimite)"}
            </p>
            <p className="text-slate-600">Fonte: {aliquotas.simples.fonte}.</p>
          </div>

          <div className="flex flex-col gap-1">
            <h3 className="font-semibold text-slate-900">Alíquotas do Regime Regular em {entrada.ano}</h3>
            <p>
              CBS {formatarPercentual(aliquotas.regimeRegular.cbs)} · IBS estadual{" "}
              {formatarPercentual(aliquotas.regimeRegular.ibsEstadual)} · IBS municipal{" "}
              {formatarPercentual(aliquotas.regimeRegular.ibsMunicipal)} ({SITUACAO[aliquotas.regimeRegular.situacao]})
            </p>
            <p className="text-slate-600">Fonte: {aliquotas.regimeRegular.fonte}</p>
          </div>

          <MemoriaCalculo titulo="Memória de cálculo do motor do Simples Nacional" itens={resultado.memoriaCalculo.simples} />
          <MemoriaCalculo titulo="Memória de cálculo do motor do Regime Regular" itens={resultado.memoriaCalculo.regimeRegular} />
          <p className="text-slate-600">
            Cálculos feitos pelos motores oficiais da Receita Federal (calculadoras da Reforma Tributária do Consumo).
          </p>
        </div>
      </details>

      <Glossario />

      <div className="flex flex-wrap gap-3">
        <BotaoPrimario type="button" onClick={aoAlterar}>
          Alterar dados
        </BotaoPrimario>
        <BotaoSecundario type="button" onClick={aoRecomecar}>
          Nova simulação
        </BotaoSecundario>
      </div>
      <p className="sr-only" aria-live="polite">
        Resultado: no Simples com tudo no DAS, {formatarReais(das.total)}; com IBS e CBS por fora,{" "}
        {formatarReais(porFora.total)}.
      </p>
    </div>
  );
}

const DESCRICAO: Record<Cenario["id"], string> = {
  "simples-das": "CBS e IBS pagos dentro do DAS, com as alíquotas do Simples.",
  "simples-por-fora": "A empresa fica no Simples, mas paga CBS e IBS como no regime regular.",
  "regime-regular": "Lucro Presumido ou Real. Nesta venda, mesmo valor do cenário anterior: a diferença está no IRPJ, CSLL e INSS.",
};

function CartaoCenario({ cenario: c }: { cenario: Cenario }) {
  return (
    // Em telas largas, as 4 partes do cartão usam as linhas da grade (subgrid): os totais ficam alinhados.
    <li className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:row-span-4 md:grid md:grid-rows-subgrid">
      <div className="flex flex-col gap-1">
        <span
          className={`w-fit rounded-full px-2 py-0.5 text-xs font-medium ${
            c.papel === "decisao" ? "bg-blue-100 text-blue-900" : "bg-slate-100 text-slate-700"
          }`}
        >
          {c.papel === "decisao" ? "Opção no Simples" : "Referência"}
        </span>
        <h3 className="font-semibold text-slate-900">{c.titulo}</h3>
        <p className="text-sm text-slate-600">{DESCRICAO[c.id]}</p>
      </div>
      <div>
        <p className="text-3xl font-semibold text-slate-900">{formatarReais(c.total)}</p>
        <p className="text-sm text-slate-600">{formatarPercentual(c.percentualDaVenda)} do valor da venda</p>
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-600">CBS</dt>
        <dd className="text-right tabular-nums text-slate-900">{formatarReais(c.cbs)}</dd>
        <dt className="text-slate-600">IBS</dt>
        <dd className="text-right tabular-nums text-slate-900">{formatarReais(c.ibs)}</dd>
        {Number(c.impostoSeletivo) > 0 && (
          <>
            <dt className="text-slate-600">Imposto Seletivo</dt>
            <dd className="text-right tabular-nums text-slate-900">{formatarReais(c.impostoSeletivo)}</dd>
          </>
        )}
      </dl>
      <p className="self-end rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-800">
        Crédito para o seu cliente: <strong className="whitespace-nowrap">{formatarReais(c.creditoCliente)}</strong>
      </p>
    </li>
  );
}

/**
 * Lista de barras: total de cada cenário em % da venda, numa só cor (azul #257de0, validado
 * contra o fundo branco), na mesma escala. Os valores aparecem ao lado; o detalhe por tributo
 * aparece ao passar o mouse ou focar a linha pelo teclado.
 */
function BarrasCenarios({ cenarios }: { cenarios: Cenario[] }) {
  const idTitulo = useId();
  const [ativo, setAtivo] = useState<Cenario["id"]>();
  const maior = Math.max(...cenarios.map((c) => Number(c.percentualDaVenda)), 0.01);

  return (
    <figure aria-labelledby={idTitulo} className="rounded-xl border border-slate-200 bg-white p-5">
      <figcaption id={idTitulo} className="mb-4 text-sm font-medium text-[#666666]">
        CBS + IBS + Imposto Seletivo, em % do valor da venda
      </figcaption>
      <ul className="flex flex-col gap-4">
        {cenarios.map((c) => {
          const largura = (Number(c.percentualDaVenda) / maior) * 100;
          const idDica = `${idTitulo}-${c.id}`;
          const selecionado = ativo === c.id;
          return (
            <li
              key={c.id}
              tabIndex={0}
              aria-describedby={idDica}
              onMouseEnter={() => setAtivo(c.id)}
              onMouseLeave={() => setAtivo(undefined)}
              onFocus={() => setAtivo(c.id)}
              onBlur={() => setAtivo(undefined)}
              className="relative grid grid-cols-[1fr_4.5rem] items-center gap-x-3 gap-y-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-blue-300 sm:grid-cols-[14rem_1fr_5rem] sm:gap-x-4"
            >
              <span className="col-span-2 text-sm text-[#191919] sm:col-span-1">{c.titulo}</span>
              {/* Linha de base à esquerda; a barra parte dela, com a ponta arredondada. */}
              <span className="flex h-6 items-center border-l border-[#c2c2c2]" aria-hidden>
                <span
                  className="h-3 rounded-r-[4px] transition-colors"
                  style={{ width: `max(${largura}%, 4px)`, background: selecionado ? "#338ced" : "#257de0" }}
                />
              </span>
              <span className="text-right text-sm font-medium text-[#191919]">
                {formatarPercentual(c.percentualDaVenda)}
              </span>
              <span
                id={idDica}
                role="tooltip"
                className={`pointer-events-none absolute top-full left-0 z-10 mt-1 w-max max-w-xs rounded-md bg-[#191919] px-3 py-2 text-xs text-white shadow-lg ${
                  selecionado ? "" : "sr-only"
                }`}
              >
                <strong>{formatarReais(c.total)}</strong> · CBS {formatarReais(c.cbs)} · IBS {formatarReais(c.ibs)}
                {Number(c.impostoSeletivo) > 0 ? ` · IS ${formatarReais(c.impostoSeletivo)}` : ""}
              </span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

function TabelaCenarios({ cenarios }: { cenarios: Cenario[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] border-collapse text-left">
        <caption className="mb-2 text-left font-semibold text-slate-900">Valores por cenário</caption>
        <thead>
          <tr className="border-b border-slate-200 text-slate-600">
            <th scope="col" className="py-2 pr-4 font-medium">Cenário</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">CBS</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">IBS</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">Imposto Seletivo</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">Total</th>
            <th scope="col" className="py-2 text-right font-medium">Crédito do cliente</th>
          </tr>
        </thead>
        <tbody className="tabular-nums [&_td]:whitespace-nowrap">
          {cenarios.map((c) => (
            <tr key={c.id} className="border-b border-slate-100">
              <th scope="row" className="py-2 pr-4 font-normal">{c.titulo}</th>
              <td className="py-2 pr-4 text-right">{formatarReais(c.cbs)}</td>
              <td className="py-2 pr-4 text-right">{formatarReais(c.ibs)}</td>
              <td className="py-2 pr-4 text-right">{formatarReais(c.impostoSeletivo)}</td>
              <td className="py-2 pr-4 text-right">{formatarReais(c.total)}</td>
              <td className="py-2 text-right">{formatarReais(c.creditoCliente)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const NOMES_MEMORIA: Record<string, string> = {
  cbs: "CBS",
  ibs: "IBS",
  ibsUF: "IBS estadual",
  ibsMun: "IBS municipal",
  impostoSeletivo: "Imposto Seletivo",
};

function MemoriaCalculo({ titulo, itens }: { titulo: string; itens: Record<string, string> }) {
  const entradas = Object.entries(itens);
  if (entradas.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="font-semibold text-slate-900">{titulo}</h3>
      <dl className="flex flex-col gap-2">
        {entradas.map(([chave, texto]) => (
          <div key={chave}>
            <dt className="font-medium">{NOMES_MEMORIA[chave] ?? chave}</dt>
            <dd className="text-slate-700">{texto}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const TERMOS: [string, string][] = [
  ["CBS", "Contribuição sobre Bens e Serviços, federal. Substitui PIS e Cofins a partir de 2027."],
  ["IBS", "Imposto sobre Bens e Serviços, de estados e municípios. Substitui ICMS e ISS aos poucos, de 2029 a 2033."],
  ["Imposto Seletivo", "Imposto federal sobre produtos prejudiciais à saúde ou ao meio ambiente, como bebidas e cigarros."],
  ["DAS", "Guia única do Simples Nacional, que reúne vários tributos."],
  ["Crédito", "Valor de CBS e IBS pago na compra que uma empresa do regime regular desconta do que deve na venda. Quem compra de quem paga mais CBS/IBS tem mais crédito."],
  ["Regime regular", "Lucro Presumido ou Lucro Real: a empresa paga CBS e IBS fora do DAS e aproveita créditos das compras."],
  ["RBT12", "Receita bruta dos últimos 12 meses. Define a faixa e a alíquota do Simples."],
  ["Fator R", "Folha de salários ÷ receita. Com 28% ou mais, alguns serviços ficam no Anexo III, com alíquotas menores."],
  ["NCM e NBS", "Códigos oficiais de produtos (NCM) e de serviços (NBS)."],
];

function Glossario() {
  return (
    <details className="rounded-lg border border-slate-200 px-4 py-3">
      <summary className="cursor-pointer font-medium text-slate-900">O que significa cada termo?</summary>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        {TERMOS.map(([termo, explicacao]) => (
          <div key={termo}>
            <dt className="font-semibold text-slate-900">{termo}</dt>
            <dd className="text-slate-700">{explicacao}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
