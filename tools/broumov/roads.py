import numpy as np,cv2,json,math,sys
sys.path.insert(0,'/home/claude/bro2');from fr import *
from skimage.morphology import skeletonize
road=np.load('road.npy').astype(bool);main=np.load('main.npy').astype(bool);C=np.load('C.npy')
road=cv2.morphologyEx(road.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)).astype(bool)
dist=cv2.distanceTransform(road.astype(np.uint8),cv2.DIST_L2,5)
sk=skeletonize(road);H,W=sk.shape
nb=np.zeros(sk.shape,int)
for dy in(-1,0,1):
  for dx in(-1,0,1):
    if dy or dx: nb+=np.roll(np.roll(sk,dy,0),dx,1)
nb=nb*sk;node=sk&(nb!=2)
visited=np.zeros_like(sk);D=[(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
def nbrs(y,x):
  for dy,dx in D:
    yy,xx=y+dy,x+dx
    if 0<=yy<H and 0<=xx<W and sk[yy,xx]: yield yy,xx
edges=[];ys,xs=np.nonzero(node)
for y0,x0 in zip(ys,xs):
  for y1,x1 in nbrs(y0,x0):
    if visited[y1,x1] and not node[y1,x1]: continue
    path=[(x0,y0)];py,px=y0,x0;cy,cx=y1,x1
    while True:
      path.append((cx,cy))
      if node[cy,cx]: break
      visited[cy,cx]=True;nxt=None
      for yy,xx in nbrs(cy,cx):
        if (yy,xx)!=(py,px) and not (visited[yy,xx] and not node[yy,xx]): nxt=(yy,xx);break
      if nxt is None: break
      py,px=cy,cx;cy,cx=nxt
    if len(path)>=3: edges.append(path)
seen=set();out=[];k=0.9535
built=np.isin(C,[5,6,7,8,9,10]).astype(np.uint8);builtD=cv2.dilate(built,np.ones((15,15),np.uint8))
for p in edges:
  key=tuple(sorted([p[0],p[-1]]))+(len(p),)
  if key in seen: continue
  seen.add(key)
  a=np.array(p,np.float32).reshape(-1,1,2);s=cv2.approxPolyDP(a,1.0,False).reshape(-1,2)
  ws=[dist[y,x] for x,y in p];w=2*float(np.median(ws))*k
  L=sum(math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]) for i in range(len(p)-1))*k
  if L<6 and w<6: continue
  if w>16: continue   # plochy (parkoviště, náměstí)
  mn=np.mean([main[y,x] for x,y in p])>0.5
  bf=np.mean([builtD[y,x] for x,y in p])>0.5
  out.append({'p':[[float(v) for v in mos2w(float(x)+.5,float(y)+.5)] for x,y in s],'w':max(4.0,min(11.0,w)),'m':bool(mn),'b':bool(bf)})
json.dump(out,open('roads.json','w'));print(len(out),'cest',sum(len(o['p']) for o in out),'bodů')
