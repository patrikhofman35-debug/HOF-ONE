# cesty Klášterní zahrady a Schrollova parku z mapy (světlé pěšiny v zeleni) -> polyline v metrech
import numpy as np,cv2,json,math,sys
sys.path.insert(0,'/home/claude/bro2');from fr import *
from skimage.morphology import skeletonize
m=cv2.imread('mos.png');S=json.load(open('mos.json'))
X0,X1,Z0,Z1=-600,-250,-580,-320
a=w2mos(X0,Z0);b=w2mos(X1,Z1);ia,ja=int(a[0]),int(a[1]);ib,jb=int(b[0]),int(b[1])
sub=m[ja:jb,ia:ib].astype(int);B,G,R=sub[...,0],sub[...,1],sub[...,2]
green=(G>R+12)&(G>B+25)
path=(R>165)&(B>R+8)&(B>G+5)&(B-R<40)
gz=cv2.dilate(green.astype(np.uint8),np.ones((7,7),np.uint8)).astype(bool)
path=path&gz;path=cv2.morphologyEx(path.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
n,lb,st,_=cv2.connectedComponentsWithStats(path,8)
keep=np.zeros_like(path)
for i in range(1,n):
    if st[i,4]>=40: keep[lb==i]=1
sk=skeletonize(keep.astype(bool));H,W=sk.shape
D8=[(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
nb=sum(np.roll(np.roll(sk,dy,0),dx,1) for dy,dx in D8)*sk;node=sk&(nb!=2)
vis=np.zeros_like(sk);edges=[]
def nbrs(y,x):
    for dy,dx in D8:
        yy,xx=y+dy,x+dx
        if 0<=yy<H and 0<=xx<W and sk[yy,xx]: yield yy,xx
for y0,x0 in zip(*np.nonzero(node)):
    for y1,x1 in nbrs(y0,x0):
        if vis[y1,x1] and not node[y1,x1]: continue
        p=[(x0,y0)];py,px=y0,x0;cy,cx=y1,x1
        while True:
            p.append((cx,cy))
            if node[cy,cx]: break
            vis[cy,cx]=True;nx=None
            for yy,xx in nbrs(cy,cx):
                if (yy,xx)!=(py,px) and not(vis[yy,xx] and not node[yy,xx]): nx=(yy,xx);break
            if nx is None: break
            py,px=cy,cx;cy,cx=nx
        if len(p)>=4: edges.append(p)
out=[];seen=set()
for p in edges:
    k=tuple(sorted([p[0],p[-1]]))+(len(p),)
    if k in seen: continue
    seen.add(k);s=cv2.approxPolyDP(np.array(p,np.float32).reshape(-1,1,2),1.0,False).reshape(-1,2)
    L=sum(math.hypot(*(np.array(p[i+1])-p[i])) for i in range(len(p)-1))
    if L<6: continue
    out.append([round(float(v),1) for q in s for v in mos2w(q[0]+ia+.5,q[1]+ja+.5)])
json.dump(out,open('garden.json','w'));print(len(out),'cest',sum(len(o)//2 for o in out),'bodů')
