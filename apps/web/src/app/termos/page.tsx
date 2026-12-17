import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PaginaTexto } from "@/components/pagina-texto";
import { Responsavel } from "@/components/responsavel";

export const metadata: Metadata = { title: "Termos de uso | Simulador da Reforma Tributária" };

export default function Termos() {
  return (
    <PaginaTexto titulo="Termos de uso" atualizadaEm="17/12/2026">
      <section>
        <h2>O que é o simulador</h2>
        <p>
          Uma ferramenta gratuita que estima a CBS, o IBS e o Imposto Seletivo de uma venda nos cenários do Simples
          Nacional e do Regime Regular, com os motores de cálculo publicados em código aberto pela Receita Federal e as
          tabelas da Lei Complementar 214/2025. É mantida por{" "}
          <Suspense fallback="…">
            <Responsavel campo="nome" />
          </Suspense>
          , sem vínculo com a Receita Federal.
        </p>
      </section>

      <section>
        <h2>Simulação, não consultoria</h2>
        <ul>
          <li>Os resultados são estimativas para fins informativos e não substituem a orientação de um contador.</li>
          <li>
            O simulador trata só dos tributos sobre o consumo da operação. Ele não inclui IRPJ, CSLL, INSS e outros
            tributos e, por isso, não indica sozinho qual regime é o mais vantajoso.
          </li>
          <li>
            Parte das alíquotas ainda não foi fixada oficialmente; nesses casos o simulador usa estimativas e avisa no
            resultado. As fontes de cada valor estão descritas no próprio resultado.
          </li>
          <li>
            A legislação muda. O simulador é atualizado com esforço razoável, mas pode não refletir a norma mais recente.
          </li>
        </ul>
      </section>

      <section>
        <h2>Responsabilidade</h2>
        <p>
          O simulador é oferecido como está, sem garantia de exatidão, de disponibilidade ou de adequação a um uso
          específico. Decisões tomadas com base nos resultados são de responsabilidade de quem as toma.
        </p>
      </section>

      <section>
        <h2>Uso adequado</h2>
        <ul>
          <li>Há um limite de consultas por minuto para manter o serviço disponível para todos.</li>
          <li>Não é permitido tentar burlar esse limite, sobrecarregar o serviço ou usá-lo para fins ilícitos.</li>
        </ul>
      </section>

      <section>
        <h2>Privacidade</h2>
        <p>
          Os dados digitados servem só para fazer o cálculo e não são guardados. Veja a{" "}
          <Link href="/privacidade" className="text-blue-700 underline underline-offset-4">
            política de privacidade
          </Link>
          .
        </p>
      </section>

      <section>
        <h2>Alterações e contato</h2>
        <p>
          Estes termos podem mudar; a data no topo indica a versão em vigor. Dúvidas:{" "}
          <Suspense fallback="…">
            <Responsavel campo="contato" />
          </Suspense>
          . Aplica-se a legislação brasileira.
        </p>
      </section>
    </PaginaTexto>
  );
}
