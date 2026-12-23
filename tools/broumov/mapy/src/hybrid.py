# sloučení: staré silnice, které sedí s mapy.cz (nebo jsou mimo pokrytí ve starém výřezu), + nové úseky z mapy.cz, které chybí
import json,numpy as np,cv2,math,tf,sys
from scipy.spatial import cKDTree
from match_util import dens
C=json.load(open('work/comp.json'));MPP=C['MPP'];cov=cv2.imread('work/cov.png',0)>0
ED=json.load(open('edits.json'))
RM=cv2.imread('work/road_raw.png',0)>0
RM=cv2.dilate(RM.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))>0
def onroad(x,z):
    i=int((x-C['X0'])/MPP);j=int((z-C['Z0'])/MPP)
    return 0<=i<RM.shape[1] and 0<=j<RM.shape[0] and bool(RM[j,i])
def incov(x,z):
    i=int((x-C['X0'])/MPP);j=int((z-C['Z0'])/MPP)
    return 0<=i<cov.shape[1] and 0<=j<cov.shape[0] and bool(cov[j,i])
OLDR=(-1178,-700,1150,692)   # starý výřez dat (herní souřadnice)
inold3=lambda x,z:OLDR[0]-3<=x<=OLDR[2]+3 and OLDR[1]-3<=z<=OLDR[3]+3
inold=lambda x,z:OLDR[0]<=x<=OLDR[2] and OLDR[1]<=z<=OLDR[3]
L=lambda p:sum(math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]) for i in range(len(p)-1))
old=json.load(open('work/old_roads.json'));new=json.load(open('work/roads_new.json'))
NP=[];NC=[]
for r in new:
    for q in dens(r['p'],1.5): NP.append(q);NC.append(r['cls'])
NT=cKDTree(NP)
near=lambda p,R:(math.hypot(p[0]-R[0],p[1]-R[1]))
keepO=[];st={'air':0,'whole':0,'part':0,'drop':0}
for k,r in enumerate(old):
    S=r['S']
    air=r['bv'] or all(q[0]>850 for q in S) or any(near(q,(629,15))<20 for q in (S[0],S[-1])) and any(q[0]>840 for q in S)
    if air: keepO.append({'S':S,'cls':r['cls'],'sw':r['sw'],'bv':r['bv'],'src':'old','k':k});st['air']+=1;continue
    D=dens(S,2.0);Dm=[tf.g2m(*q) for q in D]
    if any(sum(Z[0]<=q[0]<=Z[2] and Z[1]<=q[1]<=Z[3] for q in Dm)>.5*len(Dm) for Z in ED.get('rmold',[])): st['drop']+=1;continue
    d,_=NT.query(Dm)
    thr=7.5 if r['cls']==1 else 6.5
    ok=[inold3(*q) and ((dd<thr) or onroad(*qm) or not incov(*qm)) for dd,q,qm in zip(d,D,Dm)]
    # krátké neshodné mezery mezi shodnými úseky ponechat
    n=len(ok);i=0
    while i<n:
        if ok[i]: i+=1;continue
        j=i
        while j<n and not ok[j]: j+=1
        if (i>0 and j<n and (j-i)*2<25) or (j-i)*2<40:
            for t in range(i,j): ok[t]=True
        i=j
    if all(ok): keepO.append({'S':S,'cls':r['cls'],'sw':r['sw'],'src':'old','k':k});st['whole']+=1;continue
    i=0;got=False
    while i<n:
        if not ok[i]: i+=1;continue
        j=i
        while j<n and ok[j]: j+=1
        run=D[i:j]
        if L(run)>=10: keepO.append({'S':run,'cls':r['cls'],'sw':r['sw'],'src':'oldpart','k':k});got=True
        i=j
    st['part' if got else 'drop']+=1
print('staré silnice',st,'kusů',len(keepO))
# nové úseky tam, kde stará síť chybí
KP=[];[KP.extend([tf.g2m(*q) for q in dens(o['S'],1.5)]) for o in keepO];KT=cKDTree(KP)
def inzone(x,z):
    for Z in ED.get('nodrop',[]):
        if Z[0]<=x<=Z[2] and Z[1]<=z<=Z[3]: return True
    return False
addN=[]
for r in new:
    D=dens(r['p'],1.5);d,_=KT.query(D);n=len(D)
    fr=[dd>6.0 and not inzone(*q) for dd,q in zip(d,D)]
    i=0
    while i<n:
        if not fr[i]: i+=1;continue
        j=i
        while j<n and fr[j]: j+=1
        a=max(0,i-3);b=min(n,j+3)   # přesah do staré sítě kvůli napojení
        run=D[a:b];g=[tf.m2g(*q) for q in run];Lr=L(run)
        cen=g[len(g)//2];minL=(30 if cen[0]>380 else 1e9) if inold(*cen) else 12
        if Lr>=minL: addN.append({'S':g,'cls':r['cls'],'src':'new','m':run})
        i=j
print('nové úseky',len(addN),'km',round(sum(L(a['S']) for a in addN)/1000,1))
json.dump({'old':keepO,'new':addN},open('work/hybrid.json','w'))
