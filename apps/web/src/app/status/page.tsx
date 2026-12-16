import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { servicos, type StatusMotor } from "@/server/servicos";
import { BuscaNomenclatura } from "./busca-nomenclatura";

export const metadata: Metadata = {
  title: "Status técnico | Simulador da Reforma Tributária",
};

const NOME: Record<StatusMotor["motor"], string> = {
  "regime-regular": "Regime Regular (CBS, IBS e Imposto Seletivo)",
  "simples-nacional": "Simples Nacional (CBS e IBS no DAS)",
};

export default function PaginaStatus() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-blue-700 underline underline-offset-4">
          ← Início
        </Link>
        <h1 className="text-3xl font-semibold">Status técnico</h1>
        <p className="text-slate-700">
          Confira se os motores oficiais da Receita Federal estão no ar e teste a busca de códigos de produtos e
          serviços.
        </p>
      </header>

      <section className="flex flex-col gap-4" aria-labelledby="titulo-motores">
        <h2 id="titulo-motores" className="text-xl font-semibold">
          Motores de cálculo
        </h2>
        <Suspense fallback={<p className="text-slate-600">Consultando os motores…</p>}>
          <StatusMotores />
        </Suspense>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="titulo-busca">
        <h2 id="titulo-busca" className="text-xl font-semibold">
          Busca de produtos e serviços
        </h2>
        <BuscaNomenclatura />
      </section>
    </main>
  );
}

async function StatusMotores() {
  await connection();
  const { motores, indiceNcm } = await servicos().status();

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {motores.map((m) => (
          <li key={m.motor} className="rounded-lg border border-slate-200 p-4">
            <div className="flex items-start gap-2">
              <span
                aria-hidden
                className={`mt-2 inline-block size-2.5 shrink-0 rounded-full ${m.disponivel ? "bg-emerald-500" : "bg-red-500"}`}
              />
              <span className="font-medium">{NOME[m.motor]}</span>
              <span
                className={`ml-auto shrink-0 whitespace-nowrap text-sm ${m.disponivel ? "text-emerald-700" : "text-red-700"}`}
              >
                {m.disponivel ? "No ar" : "Fora do ar"}
              </span>
            </div>
            {m.disponivel ? (
              <p className="mt-1 text-sm text-slate-600">
                Versão {m.versaoApp} · banco {m.versaoDb} de {formatarData(m.dataVersaoDb)}
              </p>
            ) : (
              <p className="mt-1 text-sm text-red-700">{m.erro}</p>
            )}
          </li>
        ))}
      </ul>
      <p className="text-sm text-slate-600">
        {indiceNcm === null
          ? "Índice de busca de NCM ainda não iniciado."
          : indiceNcm.estado === "completo"
            ? `Índice de busca de NCM completo (vigência ${formatarData(indiceNcm.mes)}).`
            : indiceNcm.estado === "erro"
              ? `Índice de busca de NCM com erro: ${indiceNcm.erro}`
              : `Índice de busca de NCM em preparo: ${Math.round(indiceNcm.progresso * 100)}%.`}
      </p>
    </div>
  );
}

function formatarData(data?: string): string {
  if (!data) return "";
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}
