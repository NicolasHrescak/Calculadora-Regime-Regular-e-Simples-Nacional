import Link from "next/link";

export default function Inicio() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold">Simulador da Reforma Tributária</h1>
      <p className="text-lg text-slate-700">
        Descubra quanto de CBS, IBS e Imposto Seletivo uma venda gera no Simples Nacional e no
        Regime Regular, com os cálculos oficiais da Receita Federal.
      </p>
      <p className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
        Em construção. O simulador ainda não está disponível.
      </p>
      <Link href="/status" className="text-blue-700 underline underline-offset-4">
        Ver status técnico dos motores de cálculo
      </Link>
    </main>
  );
}
