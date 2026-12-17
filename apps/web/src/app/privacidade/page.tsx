import type { Metadata } from "next";
import { Suspense } from "react";
import { PaginaTexto } from "@/components/pagina-texto";
import { Responsavel } from "@/components/responsavel";

export const metadata: Metadata = { title: "Privacidade | Simulador da Reforma Tributária" };

export default function Privacidade() {
  return (
    <PaginaTexto titulo="Política de privacidade" atualizadaEm="17/12/2026">
      <section>
        <h2>Resumo</h2>
        <p>
          O simulador não pede cadastro, não usa cookies e não guarda as simulações. Os dados que você digita servem só
          para fazer o cálculo e são descartados em seguida.
        </p>
      </section>

      <section>
        <h2>Quais dados passam pelo simulador</h2>
        <ul>
          <li>
            <strong>Dados da simulação:</strong> regime e atividade da empresa, faturamento e folha de salários dos
            últimos 12 meses, produto ou serviço, valor, município e data da venda. Não pedimos nome, CNPJ, CPF ou
            e-mail.
          </li>
          <li>
            <strong>Endereço IP:</strong> usado só para limitar o número de consultas por minuto. Fica na memória do
            servidor por pouco tempo, sem ligação com os dados da simulação, e não é gravado.
          </li>
        </ul>
      </section>

      <section>
        <h2>Para que são usados</h2>
        <p>
          Exclusivamente para calcular o resultado que você pediu (execução do serviço solicitado, art. 7º, V, da Lei
          13.709/2018 — LGPD) e para proteger o serviço contra abuso (legítimo interesse, art. 7º, IX).
        </p>
      </section>

      <section>
        <h2>Com quem são compartilhados</h2>
        <p>
          Com ninguém. Os motores de cálculo da Receita Federal rodam no próprio servidor do simulador: nenhum dado é
          enviado à Receita ou a terceiros. O site não usa ferramentas de análise, publicidade, fontes ou scripts de
          outros sites.
        </p>
      </section>

      <section>
        <h2>Registros técnicos</h2>
        <p>
          O servidor registra erros técnicos para manutenção, sem os dados digitados nas simulações. Esses registros são
          apagados automaticamente pela rotação de arquivos.
        </p>
      </section>

      <section>
        <h2>Seus direitos e contato</h2>
        <p>
          Responsável pelo tratamento:{" "}
          <Suspense fallback="…">
            <Responsavel campo="nome" />
          </Suspense>
          . Para exercer os direitos previstos na LGPD (art. 18) ou tirar dúvidas, fale com{" "}
          <Suspense fallback="…">
            <Responsavel campo="contato" />
          </Suspense>
          . Como não guardamos dados das simulações, em regra não há dados pessoais seus armazenados para consultar ou
          apagar.
        </p>
      </section>
    </PaginaTexto>
  );
}
