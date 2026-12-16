import sys, re
from html.parser import HTMLParser
RISCADO = re.compile(r'line-through', re.I)
class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.out=[]; s.strike=0; s.pilha={}
    def handle_starttag(s,t,a):
        estilo = dict(a).get('style') or ''
        riscado = t in ('strike','s','del') or bool(RISCADO.search(estilo))
        if t in ('strike','s','del','span','font','p','td'):
            s.pilha.setdefault(t, []).append(riscado)
            if riscado: s.strike += 1
        if t in ('p','br','tr','div','h1','h2','h3','h4','li','table'): s.out.append('\n')
        if t in ('td','th'): s.out.append(' | ')
    def handle_endtag(s,t):
        pilha = s.pilha.get(t)
        if pilha:
            if pilha.pop(): s.strike -= 1
    def handle_data(s,d):
        if s.strike<=0: s.out.append(d)
raw=open(sys.argv[1],'rb').read()
for enc in ('utf-8','windows-1252'):
    try: txt=raw.decode(enc); break
    except UnicodeDecodeError: pass
p=P(); p.feed(txt)
t=''.join(p.out)
t=re.sub(r'[ \t\xa0]+',' ',t); t=re.sub(r'\n\s*\n+','\n',t)
open(sys.argv[2],'w',encoding='utf-8').write(t)
print(len(t))
