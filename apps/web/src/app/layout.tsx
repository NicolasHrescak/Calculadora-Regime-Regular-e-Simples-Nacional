import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Simulador da Reforma Tributária",
  description:
    "Compare CBS, IBS e Imposto Seletivo entre o Simples Nacional e o Regime Regular, com os motores oficiais da Receita Federal.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
