import sys, re, json
texto = open(sys.argv[1], encoding='utf-8').read()
ANEXOS = [('XVIII','I'),('XIX','II'),('XX','III'),('XXI','IV'),('XXII','V')]
TRIB = {'IRPJ':'irpj','CSLL':'csll','CBS':'cbs','CPP':'cpp','ICMS':'icms','IBS':'ibs','IPI':'ipi','ISS':'iss','COFINS':'cofins','PIS/PASEP':'pis'}

def limpa(c): return re.sub(r'\s+', ' ', c).strip()
def pct(c):
    m = re.match(r'^(\d+),(\d+)\s*%', c)
    return f"{m.group(1)}.{m.group(2)}" if m else None
def reais(c):
    m = re.match(r'^\s*([\d.]+,\d{2})', c)
    return m.group(1).replace('.', '').replace(',', '.') if m else '0'

# Fatia o texto por anexo
pos = [texto.find(f'ANEXO {r}') for r, _ in ANEXOS] + [texto.find('ANEXO XXIII')]
resultado = {}
for i, (romano, anexo) in enumerate(ANEXOS):
    trecho = texto[pos[i]:pos[i+1]]
    # Períodos
    partes = re.split(r'\(Vig[êe]ncia:\s*([^)]*)\)', trecho)
    periodos = []
    for j in range(1, len(partes), 2):
        vig = limpa(partes[j]); corpo = partes[j+1]
        anos = [int(a) for a in re.findall(r'(20\d\d)', vig)]
        ini = anos[0]; fim = anos[1] if len(anos) > 1 else None
        celulas = [limpa(c) for c in corpo.split('|')]
        per = {'vigencia': vig, 'inicio': ini, 'fim': fim}
        # Tabela de faixas
        if any('Valor a Deduzir' in c for c in celulas):
            k = next(n for n, c in enumerate(celulas) if 'Valor a Deduzir' in c) + 1
            faixas = []
            while len(faixas) < 6 and k < len(celulas):
                if re.match(r'^\d[ªa] Faixa$', celulas[k]):
                    faixas.append({'numero': int(celulas[k][0]), 'aliquota': pct(celulas[k+2]), 'deduzir': reais(celulas[k+3])})
                    k += 4
                else: k += 1
            per['faixas'] = faixas
        # Tabela(s) de repartição: pega a ÚLTIMA (redação em vigor) se houver mais de uma
        idx = [n for n, c in enumerate(celulas) if c.startswith('Percentual de Repartição')]
        if idx:
            k = idx[-1] + 1
            cab = []
            while not re.match(r'^\d[ªa] Faixa$', celulas[k]):
                nome = celulas[k].replace('(*)', '').strip().upper()
                if nome in TRIB: cab.append(TRIB[nome])
                k += 1
            linhas = []
            while len(linhas) < 6:
                if re.match(r'^\d[ªa] Faixa$', celulas[k]):
                    vals = celulas[k+1:k+1+len(cab)]
                    linhas.append({t: pct(v) for t, v in zip(cab, vals) if pct(v)})
                    k += 1 + len(cab)
                else: k += 1
            per['reparticao'] = linhas
            # Nota do teto do ISS (após a tabela)
            resto = ' '.join(celulas[k:])
            m = re.search(r'máximo devido ao ISS será de (\d+(?:,\d+)?)%[^.]*?aos tributos federais( e (?:ao )?IBS)?', resto)
            if m:
                nota = {'teto': m.group(1).replace(',', '.'), 'incluiIbs': bool(m.group(2))}
                f = re.search(r'5ª Faixa,? com alíquota\s+efetiva superior a ([\d,]+)%(.*)', resto)
                if f:
                    nota['acimaDe'] = f.group(1).replace(',', '.')
                    seg = f.group(2)
                    nota['formula'] = [limpa(x) for x in seg.split('|') if limpa(x)][:8]
                per['notaIss'] = nota
        periodos.append(per)
    resultado[anexo] = periodos
json.dump(resultado, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for anexo, pers in resultado.items():
    for p in pers:
        rep = p.get('reparticao')
        somas = [round(sum(float(v) for v in l.values()), 2) for l in rep] if rep else None
        print(anexo, p['inicio'], p['fim'], 'faixas' if 'faixas' in p else '', 'somas=' + str(somas) if somas else '', p.get('notaIss', {}).get('teto', ''))
