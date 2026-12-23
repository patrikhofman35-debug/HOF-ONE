# skeleton masky silnic → graf → čištění (výběžky, drobné kusy, mosty přes mezery) → osy silnic v souřadnicích hry
import json,numpy as np,cv2,math
from skimage.morphology import skeletonize
from scipy import ndimage as ndi
C=json.load(open('work/comp.json'));MPP=C['MPP'];X0,Z0=C['X0'],C['Z0']
road=cv2.imread('work/road.png',0)>0;yel=cv2.imread('work/yel_raw.png',0)>0
road=cv2.medianBlur(road.astype(np.uint8)*255,5)>0
dt=ndi.distance_transform_edt(road)
sk=skeletonize(road)
H,W=sk.shape;ys,xs=np.nonzero(sk);idx=-np.ones((H,W),np.int64);idx[ys,xs]=np.arange(len(xs))
NB=[(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
def nbrs(i):
    y,x=ys[i],xs[i];o=[]
    for dy,dx in NB:
        yy,xx=y+dy,x+dx
        if 0<=yy<H and 0<=xx<W and idx[yy,xx]>=0: o.append(idx[yy,xx])
    return o
deg=np.array([len(nbrs(i)) for i in range(len(xs))])
isnode=deg!=2
# shluky uzlových pixelů → uzly
nid=-np.ones(len(xs),np.int64);nodes=[]
for i in np.nonzero(isnode)[0]:
    if nid[i]>=0: continue
    st=[i];nid[i]=len(nodes);mem=[]
    while st:
        j=st.pop();mem.append(j)
        for k in nbrs(j):
            if isnode[k] and nid[k]<0: nid[k]=len(nodes);st.append(k)
    nodes.append(mem)
npos=[(np.mean(xs[m]),np.mean(ys[m])) for m in nodes]
# hrany: z každého uzlového pixelu po nezauzlových pixelech
seen=np.zeros(len(xs),bool);edges=[]
for n,mem in enumerate(nodes):
    for j in mem:
        for k in nbrs(j):
            if isnode[k] or seen[k]: continue
            path=[j,k];seen[k]=True;prev,cur=j,k
            while True:
                nx=[q for q in nbrs(cur) if q!=prev and not (q in path[-3:])]
                nn=[q for q in nx if isnode[q]]
                if nn: path.append(nn[0]);break
                nx=[q for q in nx if not seen[q]]
                if not nx: break
                prev,cur=cur,nx[0];seen[cur]=True;path.append(cur)
            a=n;b=nid[path[-1]] if isnode[path[-1]] else -1
            edges.append([a,b,[(xs[q],ys[q]) for q in path]])
# osamělé smyčky bez uzlů ignorujeme
print('uzly',len(nodes),'hrany',len(edges))
json.dump({'nodes':[list(map(float,p)) for p in npos],'edges':[[int(a),int(b),[[int(x),int(y)] for x,y in p]] for a,b,p in edges]},open('work/graph_raw.json','w'))
np.save('work/dt.npy',dt.astype(np.float32))
