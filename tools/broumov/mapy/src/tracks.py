# polní cesty z Mapy.cz: přerušované olivově šedé čáry → osy (podklad) → herní souřadnice
import cv2,json,numpy as np,math,networkx as nx,tf
from skimage.morphology import skeletonize
C=json.load(open('work/comp.json'));MPP=C['MPP'];c=cv2.imread('work/comp.png');cov=cv2.imread('work/cov.png',0)>0
B,G,R=[c[:,:,i].astype(np.int16) for i in range(3)]
s=R+G+B
m=(s<540)&(R-B>=10)&(R-B<=48)&(G-B>=6)&(G-B<=42)&(R-G>=-6)&(R-G<=14)&cov
wh=((R>=246)&(G>=246)&(B>=246))|((R>=244)&(G>=228)&(B<=170)&(B>=100))
wh=cv2.dilate(wh.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))>0
bl=(abs(R-220)<=8)&(abs(G-212)<=8)&(abs(B-188)<=10)   # budovy
bl=cv2.dilate(bl.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)))>0
m=m&~wh&~bl
m=m.astype(np.uint8)
print('pixely',int(m.sum()))
# spojit čárky: uzavření podél směru – dilatace 5 px, pak odstranit malé shluky
k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))
mc=cv2.dilate(m,k)
n,l,st,_=cv2.connectedComponentsWithStats(mc,8)
keep=np.zeros(n,bool)
for q in range(1,n):
    x,y,w,h,a=st[q]
    if max(w,h)>=90:
        sub=(l[y:y+h,x:x+w]==q).astype(np.uint8);ring=cv2.dilate(sub,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)))>0
        ring&=~(sub>0);cc=c[y:y+h,x:x+w].astype(np.int16)
        op=((abs(cc[:,:,2]-240)<=4)&(abs(cc[:,:,1]-240)<=4)&(abs(cc[:,:,0]-230)<=5))|((abs(cc[:,:,2]-208)<=10)&(abs(cc[:,:,1]-228)<=10)&(abs(cc[:,:,0]-180)<=12))
        if op[ring].mean()>.6: keep[q]=True
mc=(keep[l]).astype(np.uint8)
cv2.imwrite('work/trk_mask.png',mc*255)
sk=skeletonize(mc>0)
ys,xs=np.nonzero(sk);print('skelet',len(xs))
# graf skeletu
Gs=nx.Graph();S=set(zip(ys,xs))
for y,x in S:
    for dy in (-1,0,1):
        for dx in (-1,0,1):
            if (dy or dx) and (y+dy,x+dx) in S: Gs.add_edge((y,x),(y+dy,x+dx),w=math.hypot(dx,dy))
# rozdělit na hrany mezi uzly stupně !=2
deg=dict(Gs.degree());nodes=[v for v,d in deg.items() if d!=2]
seen=set();edges=[]
for a in nodes:
    for b in Gs.neighbors(a):
        if (a,b) in seen: continue
        path=[a,b];seen.add((a,b));seen.add((b,a));prev,cur=a,b
        while deg[cur]==2:
            nb=[v for v in Gs.neighbors(cur) if v!=prev][0];seen.add((cur,nb));seen.add((nb,cur));path.append(nb);prev,cur=cur,nb
        edges.append(path)
W=lambda p:[C['X0']+p[1]*MPP,C['Z0']+p[0]*MPP]
L=lambda P:sum(math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]) for i in range(len(P)-1))
E=[[W(p) for p in e] for e in edges]
# výběžky < 15 m pryč (opakovaně), pak spojit řetězy
def build(E):
    g=nx.MultiGraph()
    for i,P in enumerate(E): g.add_edge(tuple(np.round(P[0],1)),tuple(np.round(P[-1],1)),i=i)
    return g
for it in range(3):
    g=build(E);d=dict(g.degree())
    E=[P for P in E if not ((d[tuple(np.round(P[0],1))]==1 or d[tuple(np.round(P[-1],1))]==1) and L(P)<15 and not (d[tuple(np.round(P[0],1))]==1 and d[tuple(np.round(P[-1],1))]==1))]
def dp(p,eps):
    if len(p)<3: return p
    a=np.array(p[0]);b=np.array(p[-1]);ab=b-a;Ln=np.hypot(*ab) or 1e-9
    dd=[abs(ab[0]*(q[1]-a[1])-ab[1]*(q[0]-a[0]))/Ln for q in p[1:-1]];i=int(np.argmax(dd))
    if dd[i]>eps: return dp(p[:i+2],eps)[:-1]+dp(p[i+1:],eps)
    return [p[0],p[-1]]
out=[]
for P in E:
    if L(P)<20: continue
    Q=dp(P,1.2);out.append([[round(v,1) for v in tf.m2g(*q)] for q in Q])
print('úseků',len(out),'km',round(sum(L(P) for P in out)/1000,1))
json.dump(out,open('work/tracks_raw.json','w'))
