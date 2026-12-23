# z vyčištěného grafu: světové souřadnice, ruční zóny/úpravy, mosty přes mezery, bubliny, zjednodušení, třídy → work/roads_new.json
import json,numpy as np,cv2,math,sys
C=json.load(open('work/comp.json'));MPP=C['MPP'];X0,Z0=C['X0'],C['Z0']
G=json.load(open('work/graph_clean.json'));dt=np.load('work/dt.npy');yel=cv2.imread('work/yel_raw.png',0)>0
ED=json.load(open('edits.json')) if len(sys.argv)<2 else json.load(open(sys.argv[1]))
W=lambda p:[X0+p[0]*MPP,Z0+p[1]*MPP]
nodes={int(k):W(v) for k,v in G['nodes'].items()}
E={}
for k,(a,b,p) in G['edges'].items():
    pp=[W(q) for q in p];pp[0]=list(nodes[a]);pp[-1]=list(nodes[b]);y=float(np.mean([yel[q[1],q[0]] for q in p]));w=float(2*np.median([dt[q[1],q[0]] for q in p])*MPP)
    E[int(k)]={'a':a,'b':b,'p':pp,'y':y,'w':w}
def inz(x,z,Z): return Z[0]<=x<=Z[2] and Z[1]<=z<=Z[3]
nid=max(nodes)+1;eid=[3*10**6]
def newnode(p):
    global nid
    nodes[nid]=list(p);nid+=1;return nid-1
def clip(test,center=None):
    """odstraní části hran uvnitř oblasti; center → paprsky z místa řezu do středu (sjednocená křižovatka)"""
    cut=[]
    for k in list(E):
        e=E[k];p=e['p'];ins=[test(x,z) for x,z in p]
        if not any(ins): continue
        del E[k];i=0;n=len(p)
        while i<n:
            if ins[i]: i+=1;continue
            j=i
            while j<n and not ins[j]: j+=1
            run=p[i:j]
            if len(run)>=2:
                a=e['a'] if i==0 else newnode(run[0]);b=e['b'] if j==n else newnode(run[-1])
                eid[0]+=1;E[eid[0]]=dict(e,a=a,b=b,p=run)
                if i>0: cut.append((a,run[0],e))
                if j<n: cut.append((b,run[-1],e))
            i=j
    if center is not None and cut:
        c=newnode(center)
        for nd,q,e in cut:
            eid[0]+=1;E[eid[0]]=dict(e,a=nd,b=c,p=[q,list(center)])
for Zn in ED.get('drop',[]): clip(lambda x,z,Z=Zn: inz(x,z,Z))
for J in ED.get('jn',[]): clip(lambda x,z,J=J: (x-J[0])**2+(z-J[1])**2<J[2]**2, center=(J[0],J[1]))
def Lp(p): return sum(math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]) for i in range(len(p)-1))
def degs():
    d={}
    for e in E.values(): d[e['a']]=d.get(e['a'],0)+1;d[e['b']]=d.get(e['b'],0)+1
    return d
def prune(maxlen):
    ch=True
    while ch:
        ch=False;d=degs()
        for k,e in list(E.items()):
            if (d[e['a']]==1)!=(d[e['b']]==1) and Lp(e['p'])<maxlen: del E[k];ch=True
def merge2():
    ch=True
    while ch:
        ch=False;d=degs();inc={}
        for k,e in E.items(): inc.setdefault(e['a'],[]).append(k);inc.setdefault(e['b'],[]).append(k)
        for n,ks in inc.items():
            if d.get(n)!=2 or len(ks)!=2 or ks[0]==ks[1]: continue
            e1,e2=E[ks[0]],E[ks[1]];p1,p2=e1['p'],e2['p'];a1,b1,a2,b2=e1['a'],e1['b'],e2['a'],e2['b']
            if b1!=n: a1,b1,p1=b1,a1,p1[::-1]
            if a2!=n: a2,b2,p2=b2,a2,p2[::-1]
            l1,l2=Lp(p1),Lp(p2);E[ks[0]]={'a':a1,'b':b2,'p':p1+p2[1:],'y':(e1['y']*l1+e2['y']*l2)/(l1+l2+1e-6),'w':(e1['w']*l1+e2['w']*l2)/(l1+l2+1e-6)};del E[ks[1]];ch=True;break
# 2) bubliny: dvě hrany mezi stejnými uzly / krátké smyčky → kratší zůstane
def bubbles():
    pair={}
    for k,e in list(E.items()):
        if e['a']==e['b']:
            if Lp(e['p'])<60: del E[k]
            continue
        key=tuple(sorted((e['a'],e['b'])));pair.setdefault(key,[]).append(k)
    for key,ks in pair.items():
        if len(ks)>1:
            ks.sort(key=lambda k:Lp(E[k]['p']))
            for k in ks[1:]:
                if Lp(E[k]['p'])<1.6*Lp(E[ks[0]]['p'])+20: del E[k]
for it in range(3): bubbles();prune(14);merge2()
def snapnode(p):
    used={e['a'] for e in E.values()}|{e['b'] for e in E.values()}
    best=None
    for n in used:
        q=nodes[n];d=math.hypot(q[0]-p[0],q[1]-p[1])
        if d<2.5 and (best is None or d<best[0]): best=(d,n)
    return best[1] if best else newnode(p)
for add in ED.get('add',[]):
    eid[0]+=1;E[eid[0]]={'a':snapnode(add['p'][0]),'b':snapnode(add['p'][-1]),'p':[list(q) for q in add['p']],'y':1.0 if add.get('cls')==1 else 0,'w':6.5 if add.get('cls',3)<=2 else 4,'cls':add.get('cls')}
# 3) mosty přes mezery: protilehlé slepé konce do 45 m ve směru, slepý konec k hraně do 12 m
def endinfo(n):
    for e in E.values():
        if e['a']==n: p=e['p']
        elif e['b']==n: p=e['p'][::-1]
        else: continue
        q=p[0];r=None;acc=0
        for i in range(1,len(p)):
            acc+=math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])
            if acc>8: r=p[i];break
        r=r or p[-1];dx,dz=q[0]-r[0],q[1]-r[1];l=math.hypot(dx,dz) or 1
        return q,(dx/l,dz/l),e
added=0
for _ in range(2):
    d=degs();ends=[n for n,v in d.items() if v==1];info={n:endinfo(n) for n in ends};used=set()
    for n in ends:
        if n in used: continue
        q,u,e=info[n];best=None
        for m in ends:
            if m==n or m in used: continue
            q2,u2,e2=info[m];dx,dz=q2[0]-q[0],q2[1]-q[1];D=math.hypot(dx,dz)
            if D<1 or D>45: continue
            c1=(dx*u[0]+dz*u[1])/D;c2=-(dx*u2[0]+dz*u2[1])/D
            if c1>.9 and c2>.9 and (best is None or D<best[0]): best=(D,m)
        if best:
            m=best[1];q2=info[m][0];E[10**6+added]=dict(e,a=n,b=m,p=[q,q2],y=(e['y']+info[m][2]['y'])/2,w=(e['w']+info[m][2]['w'])/2);used|={n,m};added+=1
    # T-napojení na hranu
    d=degs()
    for n in [n for n,v in d.items() if v==1]:
        if n in used: continue
        q,u,e=endinfo(n);best=None
        for k,f in E.items():
            if f is e: continue
            p=f['p']
            for i in range(len(p)-1):
                ax,az=p[i];bx,bz=p[i+1];vx,vz=bx-ax,bz-az;L2=vx*vx+vz*vz or 1e-9;t=max(0,min(1,((q[0]-ax)*vx+(q[1]-az)*vz)/L2));px,pz=ax+vx*t,az+vz*t
                D=math.hypot(px-q[0],pz-q[1])
                if D<1e-6 or D>12: continue
                c=((px-q[0])*u[0]+(pz-q[1])*u[1])/D
                if c>.5 and (best is None or D<best[0]): best=(D,k,i,(px,pz))
        if best:
            D,k,i,pt=best;f=E[k];nodes[nid]=list(pt)
            E[k]=dict(f,a=f['a'],b=nid,p=f['p'][:i+1]+[list(pt)])
            E[10**6+added]=dict(f,a=nid,b=f['b'],p=[list(pt)]+f['p'][i+1:]);added+=1
            E[10**6+added]=dict(e,a=n,b=nid,p=[q,list(pt)]);added+=1;nid+=1
    merge2()
print('mostů přes mezery',added)
prune(14);merge2()
# 5) zjednodušení a třídy
def dp(p,eps):
    if len(p)<3: return p
    a=np.array(p[0]);b=np.array(p[-1]);ab=b-a;L=np.hypot(*ab) or 1e-9
    d=[abs(ab[0]*(q[1]-a[1])-ab[1]*(q[0]-a[0]))/L for q in p[1:-1]];i=int(np.argmax(d))
    if d[i]>eps: return dp(p[:i+2],eps)[:-1]+dp(p[i+1:],eps)
    return [p[0],p[-1]]
out=[]
for k,e in E.items():
    p=dp(e['p'],.9);L=Lp(p)
    if L<6: continue
    cls=e.get('cls') or (1 if e['y']>.35 else 2 if e['w']>=6.2 else 3)
    out.append({'cls':cls,'p':[[round(x,1),round(z,1)] for x,z in p],'w':round(e['w'],1),'y':round(e['y'],2)})
json.dump(out,open('work/roads_new.json','w'))
print('silnic',len(out),'třídy',{c:sum(1 for r in out if r['cls']==c) for c in (1,2,3)},'délka km',round(sum(Lp(r['p']) for r in out)/1000,1))
# náhled s mřížkou
c=cv2.imread('work/comp.png');o=(c*0.5+255*0.5).astype(np.uint8)
P=lambda x,z:(int((x-X0)/MPP),int((z-Z0)/MPP))
for r in out:
    col={1:(0,0,230),2:(230,120,0),3:(0,150,0)}[r['cls']];cv2.polylines(o,[np.array([P(*q) for q in r['p']],np.int32)],False,col,3)
d={}
for r in out:
    for q in (r['p'][0],r['p'][-1]): d[tuple(q)]=d.get(tuple(q),0)+1
cv2.imwrite('work/fin_ovl.png',o)
