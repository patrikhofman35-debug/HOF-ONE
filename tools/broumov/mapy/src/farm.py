# polňačky ('p'): vyhnout se zástavbě a silnicím – části v obytném území (podle podkladu), u silnic a domů pryč, zbytky ≥ 50 m zůstanou
import json,math,numpy as np,cv2,tf
from match_util import dens
from scipy.spatial import cKDTree
D=json.load(open('/tmp/bro_new.json'));D0=json.load(open('/tmp/broumov_before.json'));D['farm']=D0['farm'];C=json.load(open('work/comp.json'));MPP=C['MPP'];comp=cv2.imread('work/comp.png')
B,G,R=[comp[:,:,i].astype(np.int16) for i in range(3)]
def near(c,t=(7,7,9)): return (abs(R-c[0])<=t[0])&(abs(G-c[1])<=t[1])&(abs(B-c[2])<=t[2])
built=near((236,228,212))|near((220,212,188))|near((204,196,180))|near((228,224,216))|near((208,208,200))
built=cv2.dilate(built.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(31,31)))>0   # ±10 m
cov=cv2.imread('work/cov.png',0)>0
def incov(x,z):
    m=tf.g2m(x,z);i=int((m[0]-C['X0'])/MPP);j=int((m[1]-C['Z0'])/MPP)
    return 0<=i<cov.shape[1] and 0<=j<cov.shape[0] and bool(cov[j,i])
def isbuilt(x,z):
    m=tf.g2m(x,z);i=int((m[0]-C['X0'])/MPP);j=int((m[1]-C['Z0'])/MPP)
    return 0<=i<built.shape[1] and 0<=j<built.shape[0] and bool(built[j,i])
RP=[];[RP.extend([[r[3][i],r[3][i+1]] for i in range(0,len(r[3]),3)]) for r in D['roads']];RT=cKDTree(RP)
HP=[];[HP.extend([[h[9][i],h[9][i+1]] for i in range(0,len(h[9]),2)]) for h in D['b']];HT=cKDTree(HP)
L=lambda p:sum(math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]) for i in range(len(p)-1))
out=[];kept=0;tot=0
for fi,f in enumerate(D['farm']):
    t=f[1];P=[[t[i],t[i+1]] for i in range(0,len(t),3)]
    if f[0]!='p': out.append({'t':f[0],'k':fi});continue
    Q=dens(P,2.0);dr,_=RT.query(Q);dh,_=HT.query(Q)
    ok=[(a>14 and b>20 and not isbuilt(*q) and not incov(*q)) for q,a,b in zip(Q,dr,dh)]
    tot+=L(Q);i=0;n=len(Q)
    while i<n:
        if not ok[i]: i+=1;continue
        j=i
        while j<n and ok[j]: j+=1
        run=Q[i:j]
        if L(run)>=80:
            run=run[::5]+([run[-1]] if (len(run)-1)%5 else []);out.append({'t':'p','P':[[round(a,1),round(b,1)] for a,b in run]});kept+=L(run)
        i=j
ED=json.load(open('edits.json'))
TR=json.load(open('work/tracks_raw.json'));nt=0;lt=0
def inz(g):
    m=tf.g2m(*g);return any(Z[0]<=m[0]<=Z[2] and Z[1]<=m[1]<=Z[3] for Z in ED.get('notrack',[]))
for P in TR:
    Q=dens(P,2.0);dr,_=RT.query(Q);dh,_=HT.query(Q)
    ok=[(a>7 and b>12 and not inz(q)) for q,a,b in zip(Q,dr,dh)];i=0;n=len(Q)
    while i<n:
        if not ok[i]: i+=1;continue
        j=i
        while j<n and ok[j]: j+=1
        run=Q[i:j]
        if L(run)>=40:
            run=run[::4]+([run[-1]] if (len(run)-1)%4 else []);out.append({'t':'p','P':[[round(a,1),round(b,1)] for a,b in run]});nt+=1;lt+=L(run)
        i=j
print('polní cesty z Mapy.cz',nt,'kusů',round(lt),'m')
print('polňačky: délka před',round(tot),'m, po',round(kept),'m, kusů',sum(1 for o in out if o['t']=='p'))
json.dump(out,open('work/farm_clip.json','w'))
