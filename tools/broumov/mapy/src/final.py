# napojení nových úseků na zachovanou starou síť, třídy, chodníky → work/roads_final.json (herní souřadnice)
import json,math,numpy as np,cv2,tf
from match_util import dens
H=json.load(open('work/hybrid.json'));ED=json.load(open('edits.json'))
C=json.load(open('work/comp.json'));MPP=C['MPP'];comp=cv2.imread('work/comp.png')
HW={1:3.75,2:3.0,3:2.0}
O=H['old'];N=H['new']
def segproj(p,S):
    best=(1e9,None,-1)
    for i in range(len(S)-1):
        a,b=S[i],S[i+1];vx,vz=b[0]-a[0],b[1]-a[1];L2=vx*vx+vz*vz or 1e-9;t=max(0,min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vz)/L2))
        q=(a[0]+vx*t,a[1]+vz*t);d=math.hypot(q[0]-p[0],q[1]-p[1])
        if d<best[0]: best=(d,q,i)
    return best
def nearest_old(p,R=10):
    best=(1e9,None,-1,-1)
    for j,o in enumerate(O):
        S=o['S']
        if min(abs(q[0]-p[0]) for q in S)>R+200: continue
        d,q,i=segproj(p,S)
        if d<best[0]: best=(d,q,i,j)
    return best
att=0;cont=0
for r in N:
    for end in (0,1):
        S=r['S'] if end==0 else r['S'][::-1]
        d,q,i,j=nearest_old(S[0])
        if d>10: 
            if end==0: r['S']=S
            else: r['S']=S[::-1]
            continue
        o=O[j];hw=HW[o['cls']]+1.0
        k=0
        while k<len(S)-2 and segproj(S[k],o['S'])[0]<hw: k+=1
        rest=S[k:]
        d2,q2,i2=segproj(rest[0],o['S'])
        if d2>14: rest=S;d2,q2,i2=segproj(rest[0],o['S'])
        # volný konec staré silnice blízko → pokračování
        for e0 in (o['S'][0],o['S'][-1]):
            if math.hypot(e0[0]-q2[0],e0[1]-q2[1])<7: q2=tuple(e0);cont+=1;break
        S2=[list(q2)]+[list(p) for p in rest];att+=1
        r['S']=S2 if end==0 else S2[::-1]
print('napojené konce',att,'z toho pokračování',cont)
def inrect(p,Z): return Z[0]<=p[0]<=Z[2] and Z[1]<=p[1]<=Z[3]
BG={'res':(236,228,212),'bld':(220,212,188),'cas':(204,196,180),'ind':(228,224,216)}
def resid(Sm):
    hit=0;tot=0
    for q in dens(Sm,6.0):
        for dx in (-14,0,14):
            for dz in (-14,0,14):
                i=int((q[0]+dx-C['X0'])/MPP);j=int((q[1]+dz-C['Z0'])/MPP)
                if 0<=i<comp.shape[1] and 0<=j<comp.shape[0]:
                    b,g,rr=comp[j,i].astype(int);tot+=1
                    if any(abs(rr-c[0])<=7 and abs(g-c[1])<=7 and abs(b-c[2])<=9 for c in BG.values()): hit+=1
    return hit/max(1,tot)
out=[]
for o in O:
    if o['src']=='old': out.append({'k':o['k']})
    else: out.append({'k':o['k'],'S':[[round(x,2),round(z,2)] for x,z in o['S']]})
nw=[]
for r in N:
    Sm=[tf.g2m(*q) for q in r['S']];cls=r['cls']
    mid=Sm[len(Sm)//2]
    for Z in ED.get('cls1',[]):
        if inrect(mid,Z): cls=1
    for Z in ED.get('cls2',[]):
        if inrect(mid,Z): cls=2
    sw=cls==1 or (cls==2 and resid(Sm)>.35)
    S=[[round(x,2),round(z,2)] for x,z in r['S']]
    # jen uvnitř terénu (x ±1712, z ±1262): oříznout
    BX=(-1712,-1262,1712,1262);ins=[BX[0]<=p[0]<=BX[2] and BX[1]<=p[1]<=BX[3] for p in S]
    if not all(ins):
        best=[];cur=[]
        for p,f in zip(S,ins):
            if f: cur.append(p)
            else:
                if len(cur)>len(best): best=cur
                cur=[]
        if len(cur)>len(best): best=cur
        S=best
    S=[p for i,p in enumerate(S) if i==0 or math.hypot(p[0]-S[i-1][0],p[1]-S[i-1][1])>.05]
    if len(S)>=2: nw.append({'S':S,'cls':cls,'sw':bool(sw),'src':'new'})
for c in ED.get('conn',[]):
    nw.append({'S':[[round(v,2) for v in tf.m2g(*p)] for p in c['p']],'cls':c['cls'],'sw':False,'src':'new'})
out+=nw
# spojky: dva volné konce proti sobě do 30 m (pod štítky čísel silnic, ikonami) – nová krátká silnice
def allS():
    L=[]
    for o in O: L.append((o['S'],o['cls']))
    for r in nw: L.append((r['S'],r['cls']))
    return L
AS=allS()
def segd(p,S):
    return segproj(p,S)[0]
def endinfo(S,e):
    P=S if e==0 else S[::-1];p=P[0];acc=0;q=P[-1]
    for i in range(1,len(P)):
        acc+=math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])
        if acc>6: q=P[i];break
    dx,dz=p[0]-q[0],p[1]-q[1];l=math.hypot(dx,dz) or 1
    return p,(dx/l,dz/l)
free=[]
for a,(S,c) in enumerate(AS):
    for e in (0,1):
        p,u=endinfo(S,e)
        d=min((segd(p,T) for b,(T,cc) in enumerate(AS) if b!=a and min(abs(t[0]-p[0])+abs(t[1]-p[1]) for t in T)<200),default=1e9)
        if d>HW[c]+1.5: free.append((a,p,u,c))
used=set();ncon=0
cand=[]
for i in range(len(free)):
    for j in range(i+1,len(free)):
        a,p,u,c=free[i];b,q,v,cc=free[j]
        if a==b: continue
        dx,dz=q[0]-p[0],q[1]-p[1];D=math.hypot(dx,dz)
        if D<1 or D>36: continue
        c1=(dx*u[0]+dz*u[1])/D;c2=-(dx*v[0]+dz*v[1])/D
        if c1>.8 and c2>.8: cand.append((D,i,j))
for D,i,j in sorted(cand):
    if i in used or j in used: continue
    used|={i,j};a,p,u,c=free[i];b,q,v,cc=free[j]
    out.append({'S':[[round(p[0],2),round(p[1],2)],[round(q[0],2),round(q[1],2)]],'cls':min(c,cc),'sw':False,'src':'new'});ncon+=1
print('spojky přes mezery',ncon)
# názvy ulic (podklad → hra)
st=[]
for n,p in ED.get('st',[]):
    g=tf.m2g(*p);best=(50,None)
    for r in nw:
        d,q,i=segproj(g,r['S'])
        if d<best[0]: best=(d,q)
    q=best[1] or g;st.append([n,[round(q[0],1),round(q[1],1)]])
json.dump({'roads':out,'st':st},open('work/roads_final.json','w'))
print('silnic',len(out),'nových',len(nw),'s chodníkem',sum(1 for r in nw if r['sw']))
