import numpy as np,json,gzip
from matplotlib.path import Path
H=np.load('/tmp/wt/dem3.npy');S=np.load('/tmp/wt/dsm3.npy');N=S-H;x0,z0=-1750,-1300;SX,SZ=-2.0,-2.5
raw=open('/home/claude/hof-one/maps/broumov.json','rb').read()
try: D=json.loads(gzip.decompress(raw))
except Exception: D=json.loads(raw)
def samp(A,x,z):
    fx=(x+SX-x0)/3;fz=(z+SZ-z0)/3;i=np.clip(np.floor(fx).astype(int),0,A.shape[1]-2);j=np.clip(np.floor(fz).astype(int),0,A.shape[0]-2);tx=fx-i;tz=fz-j
    return (A[j,i]*(1-tx)+A[j,i+1]*tx)*(1-tz)+(A[j+1,i]*(1-tx)+A[j+1,i+1]*tx)*tz
def segd(G,P):
    d=np.full(len(G),1e9)
    for a,b in zip(P,np.roll(P,-1,0)):
        ab=b-a;L2=(ab**2).sum() or 1e-9;t=np.clip(((G-a)@ab)/L2,0,1);q=a+t[:,None]*ab;d=np.minimum(d,np.hypot(*(G-q).T))
    return d
out=[];stat={'ok':0,'low':0,'few':0}
for k,b in enumerate(D['b']):
    P=np.array(b[9]).reshape(-1,2);mn=P.min(0);mx=P.max(0)
    xs=np.arange(mn[0]+.5,mx[0],1.0);zs=np.arange(mn[1]+.5,mx[1],1.0)
    if len(xs)==0 or len(zs)==0: out.append(None);stat['few']+=1;continue
    G=np.array(np.meshgrid(xs,zs)).reshape(2,-1).T;G=G[Path(P).contains_points(G)]
    if len(G)<3: out.append(None);stat['few']+=1;continue
    e=segd(G,P);Gi=G[e>1.6]
    if len(Gi)<4: Gi=G[e>0.8]
    if len(Gi)<3: Gi=G
    v=samp(N,Gi[:,0],Gi[:,1])
    top=float(np.percentile(v,90));low=float(np.percentile(v,15));med=float(np.median(v))
    if top<2.3: out.append({'k':k,'top':top,'low':low,'med':med,'n':len(Gi),'bad':1});stat['low']+=1;continue
    out.append({'k':k,'top':round(top,2),'low':round(low,2),'med':round(med,2),'n':len(Gi)});stat['ok']+=1
json.dump(out,open('/tmp/wt/hh.json','w'));print(stat)
# porovnání se současnými výškami
hs=None
