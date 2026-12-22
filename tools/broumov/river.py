import numpy as np,cv2,json,math,sys
sys.path.insert(0,'/home/claude/bro2');from fr import *
from skimage.morphology import skeletonize
riv=np.load('riv.npy').astype(np.uint8);wm=np.load('wm.npy').astype(np.uint8)
r2=cv2.morphologyEx(wm,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)))
n,lb,st,_=cv2.connectedComponentsWithStats(r2,8);i=1+int(np.argmax(st[1:,3]));r2=(lb==i).astype(np.uint8)
print('komponenta výška px',st[i,3])
sk=skeletonize(r2>0);dt=cv2.distanceTransform(r2,cv2.DIST_L2,5)
ys,xs=np.nonzero(sk)
# nejdelší cesta ve skeletonu (BFS dvakrát)
from collections import deque
S=set(zip(ys,xs));nbr=lambda p:[(p[0]+a,p[1]+b) for a in(-1,0,1) for b in(-1,0,1) if (a or b) and (p[0]+a,p[1]+b) in S]
def bfs(s):
    D={s:0};P={s:None};q=deque([s])
    while q:
        u=q.popleft()
        for v in nbr(u):
            if v not in D:D[v]=D[u]+1;P[v]=u;q.append(v)
    far=max(D,key=D.get);return far,P
a,_=bfs(next(iter(S)));b,P=bfs(a)
path=[];u=b
while u is not None: path.append(u);u=P[u]
path=np.array(path)  # (y,x)
k=0.9535
pts=np.array([mos2w(x+.5,y+.5) for y,x in path]);hw=np.array([dt[y,x]*k for y,x in path])
if pts[0][1]>pts[-1][1]: pts=pts[::-1];hw=hw[::-1]   # sever -> jih
# zjednodušit
step=max(1,len(pts)//400);pts=pts[::step];hw=hw[::step]
print('skeleton body',len(pts),'z',pts[0][1],pts[-1][1],'hw med',np.median(hw))
json.dump({'pts':pts.round(2).tolist(),'hw':hw.round(2).tolist()},open('river_raw.json','w'))
