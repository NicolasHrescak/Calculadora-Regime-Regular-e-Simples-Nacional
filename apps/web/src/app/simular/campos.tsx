"use client";

import { useId, type ReactNode } from "react";

/** Peças de formulário do simulador: rótulo, ajuda e erro ligados ao campo (acessibilidade). */

export function Campo({
  rotulo,
  ajuda,
  erro,
  children,
}: {
  rotulo: string;
  ajuda?: ReactNode;
  erro?: string;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode;
}) {
  const id = useId();
  const idAjuda = `${id}-ajuda`;
  const idErro = `${id}-erro`;
  const descritores = [ajuda ? idAjuda : null, erro ? idErro : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-900">
        {rotulo}
      </label>
      {children({ id, "aria-describedby": descritores, "aria-invalid": erro ? true : undefined })}
      {ajuda && (
        <p id={idAjuda} className="text-sm text-slate-600">
          {ajuda}
        </p>
      )}
      {erro && (
        <p id={idErro} className="text-sm text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}

export const estiloEntrada =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-200 aria-[invalid=true]:border-red-600";

export function CampoDinheiro({
  rotulo,
  valor,
  aoMudar,
  ajuda,
  erro,
  exemplo = "0,00",
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  ajuda?: ReactNode;
  erro?: string;
  exemplo?: string;
}) {
  return (
    <Campo rotulo={rotulo} ajuda={ajuda} erro={erro}>
      {(props) => (
        <div className="relative">
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-500">
            R$
          </span>
          <input
            {...props}
            inputMode="decimal"
            autoComplete="off"
            value={valor}
            onChange={(e) => aoMudar(e.target.value)}
            placeholder={exemplo}
            className={`${estiloEntrada} pl-10`}
          />
        </div>
      )}
    </Campo>
  );
}

export function Opcoes<T extends string>({
  legenda,
  valor,
  aoMudar,
  opcoes,
  ajuda,
}: {
  legenda: string;
  valor: T | undefined;
  aoMudar: (v: T) => void;
  opcoes: { valor: T; rotulo: string; descricao?: string }[];
  ajuda?: ReactNode;
}) {
  const nome = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-slate-900">{legenda}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {opcoes.map((o) => (
          <label
            key={o.valor}
            className={`flex cursor-pointer flex-col rounded-lg border px-4 py-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-300 ${
              valor === o.valor ? "border-blue-700 bg-blue-50" : "border-slate-300 bg-white hover:border-slate-400"
            }`}
          >
            <span className="flex items-center gap-2">
              <input
                type="radio"
                name={nome}
                value={o.valor}
                checked={valor === o.valor}
                onChange={() => aoMudar(o.valor)}
                className="size-4 accent-blue-700"
              />
              <span className="font-medium text-slate-900">{o.rotulo}</span>
            </span>
            {o.descricao && <span className="mt-1 pl-6 text-sm text-slate-600">{o.descricao}</span>}
          </label>
        ))}
      </div>
      {ajuda && <p className="text-sm text-slate-600">{ajuda}</p>}
    </fieldset>
  );
}

export function Aviso({ tipo = "atencao", children }: { tipo?: "atencao" | "erro" | "info"; children: ReactNode }) {
  const estilos = {
    atencao: "border-amber-300 bg-amber-50 text-amber-950",
    erro: "border-red-300 bg-red-50 text-red-900",
    info: "border-blue-200 bg-blue-50 text-blue-950",
  }[tipo];
  return (
    <div role={tipo === "erro" ? "alert" : undefined} className={`rounded-md border px-4 py-3 text-sm ${estilos}`}>
      {children}
    </div>
  );
}

export function Avancado({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="group rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
      <summary className="cursor-pointer text-sm font-medium text-slate-800 marker:text-slate-500">{titulo}</summary>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </details>
  );
}

export function BotaoPrimario({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="rounded-md bg-blue-700 px-5 py-2.5 font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
    >
      {children}
    </button>
  );
}

export function BotaoSecundario({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="rounded-md border border-slate-300 bg-white px-5 py-2.5 font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
    >
      {children}
    </button>
  );
}
