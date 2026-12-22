# Odstraní falešnou vodu z mapy (modré štítky silnic 302/303, ikony, obrysy): voda jen tam, kde je barva vodní plochy z Mapy.com
import numpy as np,cv2,json
C=np.load('C.npy');wm=np.load('wm.npy');riv=np.load('riv.npy');m=cv2.imread('mos.png').astype(np.float32)
REF=np.array([155,191,218],np.float32)  # RGB
def realcol(pix):
    if len(pix)<4: return False
    mu=pix.mean(0)[::-1];sd=pix.std(0).mean()
    return abs(mu[0]-REF[0])<=12 and abs(mu[1]-REF[1])<=10 and abs(mu[2]-REF[2])<=10 and sd<=10
w=(C==3)|(wm>0)
n,lb,st,_=cv2.connectedComponentsWithStats(w.astype(np.uint8),8)
keep=np.zeros(n,bool);rv=riv>0
for i in range(1,n):
    x,y,ww,hh,a=st[i];sl=(slice(y,y+hh),slice(x,x+ww));mk=lb[sl]==i
    if (rv[sl]&mk).sum()>0.3*a: keep[i]=True;continue
    er=cv2.erode(mk.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)
    pix=m[sl][er if er.sum()>=4 else mk]
    keep[i]=a>=12 and realcol(pix)
good=keep[lb]&w;bad=w&~good
# špatnou vodu přebarvit nejčastější sousední třídou
C2=C.copy();C2[bad]=0
for it in range(12):
    if not (C2[bad]==0).any(): break
    cur=(C2==0)&bad;dil=cv2.dilate(np.where(cur,0,C2).astype(np.uint8),np.ones((3,3),np.uint8))
    C2[cur]=dil[cur]
C2[bad&(C2==3)]=1;C2[good]=3
np.save('C2.npy',C2);np.save('wm2.npy',(good&~rv).astype(np.uint8))
print('komponent',n-1,'ponechat',int(keep.sum()),'px dobré',int(good.sum()),'špatné',int(bad.sum()))
