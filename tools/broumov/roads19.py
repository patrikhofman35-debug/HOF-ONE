# Osy ulic v centru ze z19 (skelet uličního prostoru), šířky podle prostoru mezi domy
import json,math,numpy as np,cv2
from skimage.morphology import skeletonize
Z='/home/claude/bro2/z19/';J=json.load(open(Z+'mos19.json'));RES=J['R'];MX0=J['X0'];MZ0=J['Z0'];MW=J['W'];MH=J['H']
def build(IN,hs,river,mirq_in):
    m=cv2.imread(Z+'mos19.png').astype(np.int16);B,G,R=m[...,0],m[...,1],m[...,2]
    road=np.load(Z+'road19.npy').astype(np.uint8)
    yel=((R>=238)&(G>=222)&(B<=160)).astype(np.uint8)
    # vyhodit drobné bílé plochy (popisky apod.) a vyhladit okraje
    road=cv2.morphologyEx(road,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
    n,lb,st,_=cv2.connectedComponentsWithStats(road,8)
    keep=np.zeros(n,bool);keep[1:]=st[1:,4]*RES*RES>=150;road=keep[lb].astype(np.uint8)
    DT=cv2.distanceTransform(road,cv2.DIST_L2,5)*RES
    sk=skeletonize(cv2.GaussianBlur(road*255,(9,9),0)>127)
    sk&=DT>1.3
    H,W=sk.shape;D8=[(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
    def nb(y,x):
        for dy,dx in D8:
            yy,xx=y+dy,x+dx
            if 0<=yy<H and 0<=xx<W and sk[yy,xx]: yield yy,xx
    deg=np.zeros_like(sk,np.uint8)
    ys,xs=np.nonzero(sk)
    for y,x in zip(ys,xs): deg[y,x]=sum(1 for _ in nb(y,x))
    node=sk&(deg!=2);vis=np.zeros_like(sk);edges=[]
    for y0,x0 in zip(*np.nonzero(node)):
        for y1,x1 in nb(y0,x0):
            if vis[y1,x1]: continue
            p=[(x0,y0)];py,px=y0,x0;cy,cx=y1,x1
            while True:
                p.append((cx,cy))
                if node[cy,cx]: break
                vis[cy,cx]=True;nx=None
                for yy,xx in nb(cy,cx):
                    if (yy,xx)!=(py,px) and not vis[yy,xx]: nx=(yy,xx);break
                    if (yy,xx)!=(py,px) and node[yy,xx]: nx=(yy,xx)
                if nx is None: break
                py,px=cy,cx;cy,cx=nx
            edges.append(p)
    # krátké výběžky (konce do slepých výklenků) pryč
    out=[]
    for p in edges:
        L=len(p)*RES
        a=p[0];b=p[-1];endA=deg[a[1],a[0]]==1;endB=deg[b[1],b[0]]==1
        if (endA or endB) and L<8: continue
        if L<2.5: continue
        q=cv2.approxPolyDP(np.array(p,np.float32).reshape(-1,1,2),2.0,False).reshape(-1,2)
        # Chaikin + převzorkování 3 m
        P=[(MX0+(x+.5)*RES,MZ0+(y+.5)*RES) for x,y in q]
        for _ in range(2):
            if len(P)<3: break
            Q=[P[0]]
            for i in range(len(P)-1):
                (x0,z0),(x1,z1)=P[i],P[i+1];Q+=[(x0*.75+x1*.25,z0*.75+z1*.25),(x0*.25+x1*.75,z0*.25+z1*.75)]
            Q.append(P[-1]);P=Q
        s=np.r_[0,np.cumsum([math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]) for i in range(len(P)-1)])];L=s[-1]
        if L<2.5: continue
        nn=max(2,int(math.ceil(L/3))+1);ss=np.linspace(0,L,nn);X=np.interp(ss,s,[v[0] for v in P]);Zz=np.interp(ss,s,[v[1] for v in P])
        if not any(IN[0]<x<IN[1] and IN[2]<z<IN[3] for x,z in zip(X,Zz)): continue
        if all(mirq_in(x,z) for x,z in zip(X,Zz)): continue
        def dt(x,z):
            i=int((x-MX0)/RES);j=int((z-MZ0)/RES);return float(DT[j,i]) if 0<=i<W and 0<=j<H else 0.
        def isy(x,z):
            i=int((x-MX0)/RES);j=int((z-MZ0)/RES);return 0<=i<W and 0<=j<H and yel[max(0,j-6):j+7,max(0,i-6):i+7].mean()>0.25
        tot=np.array([dt(x,z) for x,z in zip(X,Zz)])-0.15;tot=np.convolve(np.pad(tot,2,mode='edge'),np.ones(5)/5,'valid')
        main=sum(isy(x,z) for x,z in zip(X,Zz))>0.5*len(X)
        HW=[];SW=[]
        for t in tot:
            sw=1.9 if t>=5.4 and not main else (1.6 if t>=5.8 else (1.2 if t>=4.2 else 0.))
            HW.append(round(float(np.clip(t-sw,1.7,7.5)),2));SW.append(round(sw,2))
        w=round(2*float(np.median(HW)),1)
        out.append([w,1 if main else 0,1 if any(v>0 for v in SW) else 0,[round(float(v),2) for q in zip(X,Zz,[hs(x,z) for x,z in zip(X,Zz)]) for v in q],2,HW,SW])
    return out
