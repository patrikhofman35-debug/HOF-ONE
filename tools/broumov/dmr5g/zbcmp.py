import numpy as np,json,gzip
X0,Y0,k=1818822.9815,6548083.7996,0.6349425561
Z=json.load(open('zb_stenava.json'))
def tog(path,sh=(2,2.5)):
    a=np.array(path,float);return np.c_[(a[:,0]-X0)*k+sh[0],(Y0-a[:,1])*k+sh[1]]
S=np.vstack([tog(p) for p in Z['stenava']])
# dedupe consecutive
S=S[np.r_[True,np.any(np.diff(S,axis=0)!=0,axis=1)]]
# densify 3m
def dens(P,d=3):
    out=[P[0]]
    for a,b in zip(P[:-1],P[1:]):
        L=np.hypot(*(b-a));n=max(1,int(L/d))
        for t in range(1,n+1): out.append(a+(b-a)*t/n)
    return np.array(out)
Sd=dens(S)
raw=open('/home/claude/hof-one/maps/broumov.json','rb').read()
try: D=json.loads(gzip.decompress(raw))
except Exception: D=json.loads(raw)
P=np.array(D['river']['p']).reshape(-1,2);Pd=dens(P)
print('zb z range',Sd[:,1].min(),Sd[:,1].max(),'old',P[:,1].min(),P[:,1].max(), 'npts old',len(P))
from scipy.spatial import cKDTree
t=cKDTree(Sd);d,_=t.query(Pd)
for z0 in range(-1300,1300,100):
    m=(Pd[:,1]>=z0)&(Pd[:,1]<z0+100)
    if m.any(): print(z0, 'old->zb median %.1f max %.1f'%(np.median(d[m]),d[m].max()))
# DEM check: sample dem3g along zb axis vs perpendicular offsets
H=np.load('dem3g.npy');x0,z0=-1750,-1300
def hs(x,z):
    i=(x-x0)/3;j=(z-z0)/3
    i0=np.clip(np.floor(i).astype(int),0,H.shape[1]-2);j0=np.clip(np.floor(j).astype(int),0,H.shape[0]-2)
    fi=i-i0;fj=j-j0
    return H[j0,i0]*(1-fi)*(1-fj)+H[j0,i0+1]*fi*(1-fj)+H[j0+1,i0]*(1-fi)*fj+H[j0+1,i0+1]*fi*fj
inb=(Sd[:,0]>-1745)&(Sd[:,0]<1745)&(Sd[:,1]>-1295)&(Sd[:,1]<1295)
Q=Sd[inb];tg=np.gradient(Q,axis=0);tg/=np.linalg.norm(tg,axis=1)[:,None];nr=np.c_[-tg[:,1],tg[:,0]]
offs=np.arange(-30,31,1.5)
prof=np.array([hs(Q[:,0]+nr[:,0]*o,Q[:,1]+nr[:,1]*o) for o in offs]).T
am=offs[np.argmin(prof,axis=1)]
for z0_ in range(-1300,1300,200):
    m=(Q[:,1]>=z0_)&(Q[:,1]<z0_+200)
    if m.any(): print('zb z',z0_,'argmin offset median %.1f  |abs| med %.1f'%(np.median(am[m]),np.median(np.abs(am[m]))))
json.dump({'p':np.round(Sd[::1],2).ravel().tolist()},open('zb_game.json','w'))
