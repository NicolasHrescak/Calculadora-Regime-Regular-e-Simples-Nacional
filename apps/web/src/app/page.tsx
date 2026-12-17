import Link from "next/link";

const PASSOS = [
  { titulo: "Sua empresa", texto: "Regime, atividade e faturamento dos últimos 12 meses." },
  { titulo: "A venda", texto: "O produto ou serviço e o valor." },
  { titulo: "Onde e quando", texto: "O município do cliente e a data, de 2027 a 2033." },
];

export default function Inicio() {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-12 px-4 py-12 sm:px-6 sm:py-16">
      <section className="flex flex-col gap-5">
        <p className="text-sm font-medium text-blue-800">Reforma Tributária do Consumo · LC 214/2025</p>
        <h1 className="text-3xl font-semibold text-slate-900 sm:text-4xl">
          Quanto a reforma muda nas suas vendas?
        </h1>
        <p className="max-w-2xl text-lg text-slate-700">
          A partir de 2027, PIS e Cofins dão lugar à CBS, e ICMS e ISS vão sendo trocados pelo IBS até 2033. Simule uma
          venda e compare, lado a lado, quanto ela gera desses tributos no Simples Nacional e no Regime Regular, com os
          cálculos oficiais da Receita Federal.
        </p>
        <div>
          <Link
            href="/simular"
            className="inline-block rounded-md bg-blue-700 px-6 py-3 font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Simular uma venda
          </Link>
        </div>
      </section>

      <section aria-labelledby="como-funciona" className="flex flex-col gap-4">
        <h2 id="como-funciona" className="text-xl font-semibold text-slate-900">
          Como funciona
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {PASSOS.map((p, i) => (
            <li key={p.titulo} className="rounded-xl border border-slate-200 p-5">
              <span className="text-sm text-slate-500">Passo {i + 1}</span>
              <h3 className="font-semibold text-slate-900">{p.titulo}</h3>
              <p className="text-sm text-slate-700">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="o-que-ve" className="flex flex-col gap-4">
        <h2 id="o-que-ve" className="text-xl font-semibold text-slate-900">
          O que você vê no resultado
        </h2>
        <ul className="flex flex-col gap-3 text-slate-700">
          <li>
            <strong className="text-slate-900">Simples Nacional, tudo no DAS:</strong> CBS e IBS dentro da guia única,
            com as alíquotas do Simples.
          </li>
          <li>
            <strong className="text-slate-900">Simples Nacional, IBS e CBS por fora:</strong> a opção nova que a reforma
            cria. Custa mais, mas o seu cliente empresa ganha o crédito desses tributos.
          </li>
          <li>
            <strong className="text-slate-900">Regime Regular:</strong> Lucro Presumido ou Real, como referência.
          </li>
        </ul>
        <p className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950">
          O simulador compara só os tributos sobre o consumo (CBS, IBS e Imposto Seletivo). IRPJ, CSLL e INSS ficam de
          fora: o resultado não diz sozinho qual regime é melhor para a sua empresa.
        </p>
      </section>

      <footer className="border-t border-slate-200 pt-6 text-sm text-slate-600">
        Cálculos com os motores oficiais da Receita Federal e as tabelas da Lei Complementar 214/2025.{" "}
        <Link href="/status" className="text-blue-700 underline underline-offset-4">
          Status técnico
        </Link>
      </footer>
    </main>
  );
}
