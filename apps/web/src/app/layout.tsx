import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Simulador da Reforma Tributária",
  description:
    "Compare CBS, IBS e Imposto Seletivo entre o Simples Nacional e o Regime Regular, com os motores oficiais da Receita Federal.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-screen flex-col bg-white text-slate-900 antialiased">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-slate-200">
          <div className="mx-auto flex max-w-4xl flex-col gap-2 px-4 py-6 text-sm text-slate-600 sm:px-6">
            <p>
              Simulação informativa com os motores oficiais da Receita Federal e as tabelas da Lei Complementar
              214/2025. Não substitui a orientação de um contador.
            </p>
            <nav aria-label="Rodapé" className="flex flex-wrap gap-x-4 gap-y-1">
              <Link href="/termos" className="underline underline-offset-4">
                Termos de uso
              </Link>
              <Link href="/privacidade" className="underline underline-offset-4">
                Privacidade
              </Link>
              <Link href="/status" className="underline underline-offset-4">
                Status técnico
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
