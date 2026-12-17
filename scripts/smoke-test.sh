#!/usr/bin/env bash
# Smoke test dos motores oficiais da Receita Federal.
#
# Pré-requisito: a stack de desenvolvimento no ar, com as portas publicadas em 127.0.0.1:
#   docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
#
# Testa os dois motores oficiais (diretamente) e a aplicação web (BFF), que conversa com eles.
#
# Uso:  ./scripts/smoke-test.sh
#
# Os valores esperados (R$ 88,00, R$ 11,74 ...) vêm dos exemplos em scripts/exemplos/.
# Se uma atualização dos motores mudar algum resultado, este teste falha DE PROPÓSITO:
# confira a mudança no CHANGELOG oficial antes de aceitar a nova versão.

set -uo pipefail

RR_URL="${RR_URL:-http://127.0.0.1:8080/api/calculadora}"
SN_URL="${SN_URL:-http://127.0.0.1:8082/api}"
WEB_URL="${WEB_URL:-http://127.0.0.1:3000}"
EXEMPLOS="$(cd "$(dirname "$0")" && pwd)/exemplos"
DATA="2027-03-15"
ANO="2027"

falhas=0

# checar <descrição> <texto esperado na resposta> <argumentos do curl...>
checar() {
    local descricao="$1" esperado="$2"
    shift 2
    local resposta codigo corpo
    resposta="$(curl -sS --max-time 30 -w $'\n%{http_code}' "$@" 2>&1)"
    codigo="${resposta##*$'\n'}"
    corpo="${resposta%$'\n'*}"
    if [[ "$codigo" == "200" && "$corpo" == *"$esperado"* ]]; then
        echo "  OK    $descricao"
    else
        echo "  FALHA $descricao (HTTP $codigo)"
        echo "        esperado na resposta: $esperado"
        echo "        resposta: ${corpo:0:300}"
        falhas=$((falhas + 1))
    fi
}

# checar_post <descrição> <texto esperado> <arquivo em scripts/exemplos> <url>
checar_post() {
    checar "$1" "$2" -H "Content-Type: application/json" --data-binary "@$EXEMPLOS/$3" "$4"
}

echo "API Regime Regular ($RR_URL)"
checar "versão do motor e do banco" '"versaoDb"' "$RR_URL/dados-abertos/versao"
checar "lista de UFs" '"sigla":"SP"' "$RR_URL/dados-abertos/ufs"
checar "municípios de SP" '"codigo":3550308' "$RR_URL/dados-abertos/ufs/municipios?siglaUf=SP"
checar "consulta de NCM (cerveja, com Imposto Seletivo)" '"tributadoPeloImpostoSeletivo":true' \
    "$RR_URL/dados-abertos/ncm?ncm=22030000&data=$DATA"
checar_post "cálculo: venda de R\$ 1.000 (CBS R\$ 88,00)" '"vCBS":"88.00"' \
    regime-regular.json "$RR_URL/observabilidade/regime-geral"

echo
echo "API Simples Nacional ($SN_URL)"
checar "versão do motor e do banco" '"versaoDb"' "$SN_URL/versao"
checar "atividades do Simples" '"codigo":"01"' "$SN_URL/calculadora/simples-nacional/atividades?data=$DATA"
checar_post "cálculo dentro do DAS (total R\$ 11,74)" '"totalTributos":"11.74"' \
    simples-nacional.json "$SN_URL/calculadora/observabilidade/simples-nacional/nao-assistido"
checar_post "optante pelo regime regular: API não calcula (SOMENTE_RECEITA)" '"REGIME_SOMENTE_RECEITA"' \
    simples-optante-regime-regular.json "$SN_URL/calculadora/observabilidade/simples-nacional/nao-assistido"

echo
echo "Aplicação web ($WEB_URL)"
checar "servidor no ar" '"ok":true' "$WEB_URL/api/saude"
checar "enxerga o motor do Regime Regular" '"motor":"regime-regular","disponivel":true' "$WEB_URL/api/status"
checar "enxerga o motor do Simples Nacional" '"motor":"simples-nacional","disponivel":true' "$WEB_URL/api/status"
checar "municípios de SP" '"codigo":3550308' "$WEB_URL/api/ufs/SP/municipios"
checar "atividades do Simples" '"codigo":"01"' "$WEB_URL/api/atividades?data=$DATA"
checar "busca de NCM por código" '"codigo":"61091000"' "$WEB_URL/api/ncm?q=6109.10"
checar "busca de NBS por descrição" '"codigo":"113022100"' "$WEB_URL/api/nbs?q=contabilidade"
checar "página de status" 'Status técnico' "$WEB_URL/status"
checar "alíquota efetiva do Simples (RBT12 R\$ 720 mil, 2027: Anexo I CBS 1,1612%)" '"pCBSSN":"1.1612"' \
    "$WEB_URL/api/simples/aliquotas?rbt12=720000&ano=$ANO"
checar "alíquotas de referência de 2027 (CBS 10,4%)" '"cbs":"10.40"' "$WEB_URL/api/aliquotas-referencia?ano=$ANO"
checar_post "simulação: venda de R\$ 1.000 (Simples no DAS R\$ 11,74)" '"total":"11.74"' \
    simulacao.json "$WEB_URL/api/simular"
checar_post "simulação: IBS/CBS por fora R\$ 105,00 e diferença R\$ 93,26" '"diferencaSairDoDas":"93.26"' \
    simulacao.json "$WEB_URL/api/simular"
checar "página do simulador" 'Simular uma venda' "$WEB_URL/simular"

# A busca de NCM por descrição completa depende do índice montado em segundo plano (~30 s).
echo "  ...   aguardando o índice completo de NCM (até 3 min)"
for _ in $(seq 1 36); do
    curl -sS --max-time 10 "$WEB_URL/api/status" 2>/dev/null | grep -q '"estado":"completo"' && break
    sleep 5
done
checar "busca de NCM por descrição (camiseta → 6109.10.00)" '"codigo":"61091000"' "$WEB_URL/api/ncm?q=camiseta&limite=3"
checar "busca com palavra popular (geladeira → 8418)" '"codigo":"8418' "$WEB_URL/api/ncm?q=geladeira&limite=3"

echo
if [[ $falhas -eq 0 ]]; then
    echo "Tudo certo: motores e aplicação web respondendo como esperado."
else
    echo "$falhas verificação(ões) falharam."
    exit 1
fi
