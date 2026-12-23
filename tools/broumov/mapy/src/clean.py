import json,numpy as np,cv2,math
C=json.load(open('work/comp.json'));MPP=C['MPP'];X0,Z0=C['X0'],C['Z0']
G=json.load(open('work/graph_raw.json'));dt=np.load('work/dt.npy');yel=cv2.imread('work/yel_raw.png',0)>0
nodes={i:p for i,p in enumerate(G['nodes'])}
E={}
for k,(a,b,p) in enumerate(G['edges']):
    if b<0 or len(p)<2: continue
    if a==b and len(p)<30: continue
    E[k]=[a,b,[tuple(q) for q in p]]
def L(p): return sum(math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]) for i in range(len(p)-1))*MPP
def degs():
    d={}
    for a,b,p in E.values(): d[a]=d.get(a,0)+1; d[b]=d.get(b,0)+1
    return d
def prune(maxlen):
    ch=True
    while ch:
        ch=False;d=degs()
        for k,(a,b,p) in list(E.items()):
            if (d.get(a,0)==1 or d.get(b,0)==1) and L(p)<maxlen and not (d.get(a,0)==1 and d.get(b,0)==1 and L(p)>25):
                del E[k];ch=True
        # drop zero-length dup loops
def merge2():
    ch=True
    while ch:
        ch=False;d=degs();inc={}
        for k,(a,b,p) in E.items(): inc.setdefault(a,[]).append(k);inc.setdefault(b,[]).append(k)
        for n,ks in inc.items():
            if d.get(n)!=2 or len(ks)!=2 or ks[0]==ks[1]: continue
            k1,k2=ks;a1,b1,p1=E[k1];a2,b2,p2=E[k2]
            if b1!=n: a1,b1,p1=b1,a1,p1[::-1]
            if a2!=n: a2,b2,p2=b2,a2,p2[::-1]
            E[k1]=[a1,b2,p1+p2[1:]];del E[k2];ch=True;break
prune(9);merge2();prune(16);merge2();prune(16);merge2()
# komponenty
def comps():
    adj={}
    for k,(a,b,p) in E.items(): adj.setdefault(a,set()).add(b);adj.setdefault(b,set()).add(a)
    seen=set();out=[]
    for n in adj:
        if n in seen: continue
        st=[n];cs=set()
        while st:
            x=st.pop()
            if x in cs: continue
            cs.add(x);st.extend(adj[x])
        seen|=cs;out.append(cs)
    return out
for cs in comps():
    ks=[k for k,(a,b,p) in E.items() if a in cs];tot=sum(L(E[k][2]) for k in ks)
    if tot<45:
        for k in ks: del E[k]
print('hrany po čištění',len(E))
json.dump({'nodes':{str(k):v for k,v in nodes.items()},'edges':{str(k):[a,b,[list(q) for q in p]] for k,(a,b,p) in E.items()}},open('work/graph_clean.json','w'))
# náhled
c=cv2.imread('work/comp.png');o=(c*0.55+255*0.45).astype(np.uint8)
for k,(a,b,p) in E.items():
    pts=np.array(p,np.int32);y=np.mean([yel[q[1],q[0]] for q in p]);w=2*np.median([dt[q[1],q[0]] for q in p])*MPP
    col=(0,0,230) if y>.4 else (230,120,0) if w>=5.6 else (0,160,0)
    cv2.polylines(o,[pts],False,col,3)
d=degs()
for n,v in d.items():
    if v==1: cv2.circle(o,tuple(int(t) for t in nodes[n]),6,(255,0,255),2)
cv2.imwrite('work/graph_ovl.png',o)
