import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { hoje } from "@/server/servicos";
import { Simulador } from "./simulador";

export const metadata: Metadata = {
  title: "Simular uma venda | Simulador da Reforma Tributária",
  description: "Compare CBS, IBS e Imposto Seletivo de uma venda no Simples Nacional e no Regime Regular.",
};

export default function PaginaSimular() {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/" className="w-fit text-sm text-blue-700 underline underline-offset-4">
        ← Início
      </Link>
      <Suspense fallback={<p className="text-slate-600">Carregando o simulador…</p>}>
        <SimuladorComData />
      </Suspense>
    </main>
  );
}

/** A data de hoje (Brasília) vem do servidor, na hora do pedido. */
async function SimuladorComData() {
  await connection();
  return <Simulador hoje={hoje()} />;
}
