#!/usr/bin/env python3
# Vytáhne z index.html všechny věty vysílačky (volání say(...) v modulu HELI a banku hlášek MED) -> voice/lines.json
# Server (voice.js) je při startu nechá předgenerovat u ElevenLabs. Spouštět po každé změně hlášek:  python3 tools/voice_lines.py
import re,json,os,sys
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src=open(os.path.join(root,'index.html'),encoding='utf-8').read()
H0=src.index('var HELI=(function(){')
lit=re.compile(r"'((?:[^'\\\n]|\\.)*)'")
def spk(w): return 'MEDVED' if 'MEDV' in w else 'STRELEC' if ('STŘEL' in w or 'STREL' in w or 'TECHNIK' in w) else 'VELITEL'
def ok(t): return len(t)>=4 and (' ' in t or t[-1:] in '!.?…') and not re.search(r"[<>{}]",t)
out=[];seen=set()
def add(w,t):
  if not ok(t) or '\\' in t: return
  k=(w,t)
  if k not in seen: seen.add(k);out.append({'w':w,'t':t})
# banka Medvěda
a=src.index('  const MED={',H0);b=src.index('};',a)
for t in lit.findall(src[a:b]):
  if t not in('MEDVĚD · JEEP',): add('MEDVED',t)
# volání say( ... ,{who:'X' ...
for m in re.finditer(r"say\((.*?),\{who:'([^']+)'",src[H0:]):
  w=spk(m.group(2))
  for t in lit.findall(m.group(1)): add(w,t)
os.makedirs(os.path.join(root,'voice'),exist_ok=True)
json.dump(out,open(os.path.join(root,'voice','lines.json'),'w',encoding='utf-8'),ensure_ascii=False,indent=0)
n={};c=0
for l in out: n[l['w']]=n.get(l['w'],0)+1;c+=len(l['t'])
print(len(out),'vět',n,'znaků',c)
