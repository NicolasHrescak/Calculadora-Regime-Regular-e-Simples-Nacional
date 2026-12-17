import Link from "next/link";
import type { ReactNode } from "react";

/** Moldura das páginas de texto (termos, privacidade). */
export function PaginaTexto({ titulo, atualizadaEm, children }: { titulo: string; atualizadaEm: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6 sm:py-14">
      <Link href="/" className="w-fit text-sm text-blue-700 underline underline-offset-4">
        ← Início
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-slate-900">{titulo}</h1>
        <p className="text-sm text-slate-600">Atualizada em {atualizadaEm}.</p>
      </header>
      <div className="flex flex-col gap-6 text-slate-800 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 [&_li]:ml-5 [&_li]:list-disc [&_section]:flex [&_section]:flex-col [&_section]:gap-2">
        {children}
      </div>
    </main>
  );
}
