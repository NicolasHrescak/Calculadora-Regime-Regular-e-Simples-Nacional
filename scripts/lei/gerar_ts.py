"""Gera apps/web/src/server/regras/simples/tabelas-lc214.ts a partir do JSON de extrair_tabelas_simples.py."""
import json, re, sys

entrada, saida, data_download = sys.argv[1], sys.argv[2], sys.argv[3]
t = json.load(open(entrada, encoding='utf-8'))
NOMES = {'irpj', 'csll', 'cbs', 'cpp', 'icms', 'ibs', 'ipi', 'iss'}

def multiplicadores(formula):
    texto = ' '.join(formula)
    partes = re.findall(r'\(Alíquota efetiva - [\d,]+%\)\s*x\s*([\d,]+)%|Percentual de ISS fixo\s+em\s+([\d,]+)%', texto)
    return [(a or b).replace(',', '.') for a, b in partes]

linhas = []
for anexo, periodos in t.items():
    faixas_2027 = periodos[0]['faixas']
    faixas_2029 = next(p['faixas'] for p in periodos if p['inicio'] == 2029 and 'faixas' in p)
    saida_periodos = []
    for p in periodos:
        if 'reparticao' not in p:
            continue
        faixas = faixas_2027 if p['inicio'] == 2027 else faixas_2029
        item = {
            'de': p['inicio'],
            'ate': p['fim'],
            'faixas': [{'aliquota': f['aliquota'], 'deduzir': f['deduzir']} for f in faixas],
            'reparticao': p['reparticao'],
        }
        if 'notaIss' in p:
            nota = p['notaIss']
            # Ordem das colunas da fórmula = ordem da tabela de repartição (5ª faixa).
            colunas = list(p['reparticao'][4].keys())
            valores = multiplicadores(nota['formula'])
            if len(valores) != len(colunas):
                raise SystemExit(f'Fórmula do teto do ISS inesperada: anexo {anexo}, {p["inicio"]}')
            mult = dict(zip(colunas, valores))
            teto = mult.pop('iss')
            if teto != nota['teto']:
                raise SystemExit(f'Teto do ISS divergente: anexo {anexo}, {p["inicio"]}')
            item['tetoIss'] = {'teto': teto, 'multiplicadores': mult}
        saida_periodos.append(item)
    linhas.append(f'  {anexo}: {json.dumps(saida_periodos, ensure_ascii=False)},')

cabecalho = f'''/**
 * GERADO AUTOMATICAMENTE por scripts/lei/gerar_ts.py — não edite à mão.
 *
 * Anexos XVIII a XXII da Lei Complementar 214/2025 (novos Anexos I a V da LC 123/2006), com as
 * alterações da LC 227/2026, extraídos do texto compilado do Planalto
 * (https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm), baixado em {data_download}.
 * Texto riscado (redação revogada) é ignorado.
 *
 * Para cada anexo e período: faixas (alíquota nominal e parcela a deduzir), repartição dos
 * tributos por faixa (em % do DAS) e, nos Anexos III e IV, a regra do teto do ISS na 5ª faixa:
 * acima do teto, ISS = teto e cada tributo = (alíquota efetiva − teto) × multiplicador.
 */
import type {{ Tributo }} from "./anexos";

export interface PeriodoLc214 {{
  /** Primeiro ano de vigência. */
  de: number;
  /** Último ano de vigência (null = em diante). */
  ate: number | null;
  faixas: {{ aliquota: string; deduzir: string }}[];
  reparticao: Partial<Record<Tributo, string>>[];
  tetoIss?: {{ teto: string; multiplicadores: Partial<Record<Tributo, string>> }};
}}

export const TABELAS_LC214: Record<"I" | "II" | "III" | "IV" | "V", PeriodoLc214[]> = {{
'''
open(saida, 'w', encoding='utf-8').write(cabecalho + '\n'.join(linhas) + '\n};\n')
print('gerado', saida)
