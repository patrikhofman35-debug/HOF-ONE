import numpy as np,cv2,json,math,base64,sys
sys.path.insert(0,'/home/claude/bro2');from fr import *
from skimage.morphology import skeletonize
rng=np.random.default_rng(7)
m=cv2.imread('mos.png');f=m.astype(np.int16);B,G,R=f[...,0],f[...,1],f[...,2]
L=(R+G+B)//3;D=R-B;H0,W0=L.shape
valid=(R+G+B)>30
yel=(R>225)&(G>200)&(B<170)&(R-B>70)
white=(R>243)&(G>243)&(B>243)
water=(B>R+35)&(B>185)&(G>R+10)
green=(G>R+6)&(G>B+22)&~water
tan=(L>=196)&(L<217)&(D>=30)&(D<50)&(R-G>=3)
civ=(L>=178)&(L<201)&(D>=17)&(D<32)&(G>B+8)&(R-G>=3)
gry=(L>=192)&(L<214)&(D>=0)&(D<20)&(np.abs(G-B)<14)&(R-G>=2)
plaza=(B>=R+4)&(B<R+32)&(L>214)&~water
indus=(L>=214)&(L<227)&(D>=6)&(D<17)&~plaza
resid=(L>=219)&(L<234)&(D>=17)&(D<31)
plain=(L>=233)&(D<16)&~white
icon=((np.abs(R-G)>40)|(np.abs(G-B)>45)|(np.abs(R-B)>80))&~yel&~water&~green
dark=L<172
# třídy: 0 neznámé,1 silnice,2 hlavní,3 voda,4 zeleň,5 budova tan,6 civ,7 šedá,8 plaza,9 průmysl,10 bydlení,11 volné
C=np.zeros((H0,W0),np.uint8)
for k,mk in [(11,plain),(10,resid),(9,indus),(8,plaza),(4,green),(7,gry),(6,civ),(5,tan),(3,water),(1,white),(2,yel)]:C[mk]=k
C[icon|dark]=0;C[~valid]=255
# doplnit neznámé podle nejbližší známé třídy
unk=(C==0).astype(np.uint8)
_,lab=cv2.distanceTransformWithLabels(unk,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
ys,xs=np.nonzero(unk==0);vals=C[ys,xs];idx=np.zeros(lab.max()+1,np.int64)
idx[lab[ys,xs]]=np.arange(len(ys));C=np.where(unk>0,vals[idx[lab]],C).astype(np.uint8)
np.save('C.npy',C)
# --- silnice: vyplnit díry po textech jen uvnitř silnic
road=((C==1)|(C==2)).astype(np.uint8)
road=cv2.morphologyEx(road,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
n,lb,st,_=cv2.connectedComponentsWithStats(road,8);keep=(st[:,4]>=150);keep[0]=False;road=keep[lb].astype(np.uint8)
main=(C==2).astype(np.uint8);main=cv2.morphologyEx(main,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))&cv2.dilate(road,np.ones((3,3),np.uint8))
np.save('road.npy',road);np.save('main.npy',main)
# --- budovy
bm=np.isin(C,[5,6,7]).astype(np.uint8)
bm=cv2.morphologyEx(bm,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
bm=cv2.morphologyEx(bm,cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
k=0.9535  # m / px mozaiky
OLD=shot2w('s11',368,255)  # Mírové náměstí
cnts,hier=cv2.findContours(bm,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
dt=cv2.distanceTransform(bm,cv2.DIST_L2,5)
blds=[]
for i,c in enumerate(cnts):
    if hier[0][i][3]!=-1: continue
    a=cv2.contourArea(c)*k*k
    if a<22: continue
    msk=np.zeros_like(bm);cv2.drawContours(msk,[c],-1,1,-1)
    x,y,w,h=cv2.boundingRect(c)
    sub=msk[y:y+h,x:x+w]>0
    cl=C[y:y+h,x:x+w][sub];cnt=np.bincount(cl,minlength=12);typ=int(np.argmax(cnt[5:8])+5)
    mdt=float(dt[y:y+h,x:x+w][sub].max())*k
    eps=0.9 if a<400 else 1.2
    p=cv2.approxPolyDP(c,eps,True).reshape(-1,2)
    if len(p)<3: continue
    rect=cv2.minAreaRect(c);rw,rh=rect[1];ra=rw*rh*k*k+1e-6
    pw=[mos2w(px+.5,py+.5) for px,py in p]
    cx=sum(q[0] for q in pw)/len(pw);cz=sum(q[1] for q in pw)/len(pw)
    rc=mos2w(rect[0][0]+.5,rect[0][1]+.5)
    holes=[]
    j=hier[0][i][2]
    while j!=-1:
        ha=cv2.contourArea(cnts[j])*k*k
        if ha>=35:
            hp=cv2.approxPolyDP(cnts[j],1.0,True).reshape(-1,2)
            if len(hp)>=3: holes.append([mos2w(px+.5,py+.5) for px,py in hp])
        j=hier[0][j][0]
    blds.append({'h':holes,'t':typ,'a':a,'p':pw,'mdt':mdt,'rect':(rc[0],rc[1],rw*k,rh*k,rect[2]),'rq':a/ra,'c':(cx,cz),'old':math.hypot(cx-OLD[0],cz-OLD[1])})
print('budov',len(blds))
# --- voda: polygony + mřížka
wm=(C==3).astype(np.uint8);wm=cv2.morphologyEx(wm,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
n,lb,st,_=cv2.connectedComponentsWithStats(wm,8)
water_polys=[]
riv=np.zeros_like(wm)
for i in range(1,n):
    if st[i,4]<25: continue
    msk=(lb==i).astype(np.uint8)
    big=st[i,4]>3000 or max(st[i,2],st[i,3])>400
    if big: riv|=msk
    cs,_=cv2.findContours(msk,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    for c in cs:
        p=cv2.approxPolyDP(c,0.8,True).reshape(-1,2)
        if len(p)>=3: water_polys.append({'river':bool(big),'p':[mos2w(px+.5,py+.5) for px,py in p]})
print('voda',len(water_polys),'řeka px',riv.sum())
np.save('wm.npy',wm);np.save('riv.npy',riv)
# --- stromy
trees=[]
ys,xs=np.nonzero((C==4)|(C==10))
sel=rng.random(len(ys))<np.where(C[ys,xs]==4,1/90,1/900)
for y,x in zip(ys[sel],xs[sel]):
    if road[max(0,y-3):y+4,max(0,x-3):x+4].any() or bm[max(0,y-4):y+5,max(0,x-4):x+5].any(): continue
    trees.append(mos2w(x+rng.random(),y+rng.random()))
print('stromy',len(trees))
json.dump({'blds':blds,'water':water_polys,'trees':trees},open('vec.json','w'))
