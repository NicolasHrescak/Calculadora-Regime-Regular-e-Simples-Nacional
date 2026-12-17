"use client";

import { Aviso, Avancado, Campo, CampoDinheiro, estiloEntrada, Opcoes } from "./campos";
import { anexoDaAtividade, atividadesDoTipo, type Atividade, type Dados, type Erros } from "./dados";

export function PassoEmpresa({
  dados,
  alterar,
  erros,
  atividades,
  erroAtividades,
}: {
  dados: Dados;
  alterar: (mudancas: Partial<Dados>) => void;
  erros: Erros;
  atividades: Atividade[] | undefined;
  erroAtividades?: string;
}) {
  const opcoes = atividadesDoTipo(atividades ?? [], dados.tipo);
  const atividade = opcoes.find((a) => a.codigo === dados.atividade);

  return (
    <div className="flex flex-col gap-6">
      <Opcoes
        legenda="Em que regime a empresa está hoje?"
        valor={dados.regimeAtual}
        aoMudar={(regimeAtual) => alterar({ regimeAtual })}
        opcoes={[
          { valor: "simples", rotulo: "Simples Nacional", descricao: "Paga os tributos numa guia única, o DAS." },
          { valor: "regular", rotulo: "Lucro Presumido ou Real", descricao: "O regime regular, fora do Simples." },
        ]}
        ajuda={erros.regimeAtual && <span className="text-red-700">{erros.regimeAtual}</span>}
      />

      <Opcoes
        legenda="O que a empresa vende?"
        valor={dados.tipo}
        aoMudar={(tipo) => alterar({ tipo, atividade: "", codigo: "", codigoFormatado: "", descricaoCodigo: "", impostoSeletivo: undefined })}
        opcoes={[
          { valor: "produto", rotulo: "Produtos", descricao: "Mercadorias: comércio ou indústria." },
          { valor: "servico", rotulo: "Serviços", descricao: "Prestação de serviços." },
        ]}
        ajuda={erros.tipo && <span className="text-red-700">{erros.tipo}</span>}
      />

      {dados.tipo && (
        <Campo
          rotulo="Atividade da empresa no Simples Nacional"
          ajuda={
            atividade
              ? `${atividade.descricao}. ${
                  atividade.sujeitaFatorR
                    ? "Anexo III ou V, conforme o Fator R."
                    : `Anexo ${atividade.anexoSemFatorR ?? atividade.anexoComFatorR ?? "—"} do Simples.`
                }`
              : "Lista oficial da Receita Federal. Ela define o anexo (a tabela de alíquotas) do Simples."
          }
          erro={erros.atividade}
        >
          {(props) => (
            <select
              {...props}
              value={dados.atividade}
              onChange={(e) => alterar({ atividade: e.target.value })}
              className={estiloEntrada}
              disabled={!atividades}
            >
              <option value="">{atividades ? "Escolha a atividade" : "Carregando atividades…"}</option>
              {opcoes.map((a) => (
                <option key={a.codigo} value={a.codigo}>
                  {a.descricao}
                </option>
              ))}
            </select>
          )}
        </Campo>
      )}
      {erroAtividades && <Aviso tipo="erro">{erroAtividades}</Aviso>}

      <Opcoes
        legenda="Alíquotas do Simples Nacional"
        valor={dados.modoAliquota}
        aoMudar={(modoAliquota) => alterar({ modoAliquota })}
        opcoes={[
          { valor: "automatico", rotulo: "Calcular pela receita", descricao: "O simulador aplica as tabelas da lei." },
          { valor: "informado", rotulo: "Tenho o extrato do PGDAS-D", descricao: "Para contadores: digite as alíquotas do extrato." },
        ]}
      />

      {dados.modoAliquota === "automatico" ? (
        <>
          <CampoDinheiro
            rotulo="Receita bruta dos últimos 12 meses"
            valor={dados.rbt12}
            aoMudar={(rbt12) => alterar({ rbt12 })}
            exemplo="720.000,00"
            ajuda="Soma do faturamento dos 12 meses anteriores à venda (o RBT12). Define a faixa do Simples."
            erro={erros.rbt12}
          />
          {atividade?.sujeitaFatorR && (
            <CampoDinheiro
              rotulo="Folha de salários dos últimos 12 meses"
              valor={dados.folha12}
              aoMudar={(folha12) => alterar({ folha12 })}
              exemplo="250.000,00"
              ajuda="Salários, pró-labore e encargos (FGTS, INSS). Se a folha for de 28% da receita ou mais (o Fator R), a empresa fica no Anexo III, com alíquotas menores; senão, no Anexo V."
              erro={erros.folha12}
            />
          )}
        </>
      ) : (
        <div className="flex flex-col gap-4 rounded-lg border border-slate-200 p-4">
          {atividade?.sujeitaFatorR && (
            <Opcoes
              legenda="Anexo do extrato"
              valor={dados.anexoInformado}
              aoMudar={(anexoInformado) => alterar({ anexoInformado })}
              opcoes={[
                { valor: "III", rotulo: "Anexo III", descricao: "Fator R de 28% ou mais." },
                { valor: "V", rotulo: "Anexo V", descricao: "Fator R abaixo de 28%." },
              ]}
            />
          )}
          <p className="text-sm text-slate-700">
            {atividade
              ? `Digite as alíquotas efetivas de CBS e IBS do Anexo ${anexoDaAtividade(atividade, dados)}, como aparecem no extrato.`
              : "Escolha a atividade para saber de qual anexo digitar as alíquotas."}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoPercentual rotulo="CBS (%)" valor={dados.pCBSSN} aoMudar={(pCBSSN) => alterar({ pCBSSN })} erro={erros.pCBSSN} exemplo="1,1612" />
            <CampoPercentual rotulo="IBS (%)" valor={dados.pIBSSN} aoMudar={(pIBSSN) => alterar({ pIBSSN })} erro={erros.pIBSSN} exemplo="0,0129" />
          </div>
        </div>
      )}

      <Avancado titulo="Como o simulador calcula a alíquota do Simples?">
        <p className="text-sm text-slate-700">
          Com a receita dos últimos 12 meses, ele encontra a faixa do anexo da sua atividade e calcula a alíquota
          efetiva, como o PGDAS-D. Depois separa a parte da CBS e do IBS com as tabelas da Lei Complementar 214/2025,
          ano a ano, até 2033.
        </p>
      </Avancado>
    </div>
  );
}

export function CampoPercentual({
  rotulo,
  valor,
  aoMudar,
  erro,
  ajuda,
  exemplo,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  erro?: string;
  ajuda?: string;
  exemplo?: string;
}) {
  return (
    <Campo rotulo={rotulo} erro={erro} ajuda={ajuda}>
      {(props) => (
        <input
          {...props}
          inputMode="decimal"
          autoComplete="off"
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          placeholder={exemplo}
          className={estiloEntrada}
        />
      )}
    </Campo>
  );
}
