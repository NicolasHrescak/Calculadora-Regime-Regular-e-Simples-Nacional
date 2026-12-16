# Extração das tabelas do Simples Nacional da LC 214/2025

Gera `apps/web/src/server/regras/simples/tabelas-lc214.ts` a partir do texto oficial compilado
(com as alterações da LC 227/2026). Repita quando a lei mudar e rode os testes do app.

```bash
mkdir -p /tmp/lei
curl -sS --http1.1 -A 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0' -L \
  -o /tmp/lei/lcp214.htm https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm
python3 -I scripts/lei/extrair_texto.py /tmp/lei/lcp214.htm /tmp/lei/lcp214.txt
a=$(grep -n -E '^ ?ANEXO XVIII' /tmp/lei/lcp214.txt | cut -d: -f1)
b=$(grep -n -E '^ ?ANEXO XXIII' /tmp/lei/lcp214.txt | cut -d: -f1)
sed -n "${a},${b}p" /tmp/lei/lcp214.txt > /tmp/lei/anexos-simples.txt
python3 -I scripts/lei/extrair_tabelas_simples.py /tmp/lei/anexos-simples.txt /tmp/lei/tabelas.json
python3 -I scripts/lei/gerar_ts.py /tmp/lei/tabelas.json apps/web/src/server/regras/simples/tabelas-lc214.ts "$(date +%d/%m/%Y)"
```

O Planalto recusa clientes sem identificação de navegador; por isso o `-A` e o `--http1.1`.
`extrair_texto.py` ignora o texto riscado (redação revogada). `extrair_tabelas_simples.py`
confere se cada faixa soma 100% e imprime o resumo; `gerar_ts.py` para com erro se a fórmula do
teto do ISS não tiver o formato esperado.
