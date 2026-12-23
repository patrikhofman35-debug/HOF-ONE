# budovy z Mapy.cz mimo starý výřez dat → půdorysy v herních souřadnicích (work/houses_new.json)
import cv2,json,numpy as np,math,tf
C=json.load(open('work/comp.json'));MPP=C['MPP'];c=cv2.imread('work/comp.png');cov=cv2.imread('work/cov.png',0)>0
B,G,R=[c[:,:,i].astype(np.int16) for i in range(3)]
fill=(abs(R-220)<=7)&(abs(G-212)<=7)&(abs(B-188)<=9)
# kresba budov: výplň + obrys (204,196,180) a přechodové pixely mezi nimi
edge=(abs(R-206)<=12)&(abs(G-198)<=12)&(abs(B-182)<=12)
m=(fill|(edge&(cv2.dilate(fill.astype(np.uint8),np.ones((3,3),np.uint8))>0)))&cov
m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
n,l,st,cen=cv2.connectedComponentsWithStats(m,4)
print('komponent',n)
OLDR=(-1178,-700,1150,692)
H0=json.load(open('work/houses.json'))  # staré domy (herní)
from scipy.spatial import cKDTree
HV=[];[HV.extend([[h[i],h[i+1]] for i in range(0,len(h),2)]) for h in H0];HT=cKDTree(HV)
EX=json.load(open('work/excl.json'))
out=[];skip={'small':0,'old':0,'big':0}
for q in range(1,n):
    x,y,w,h,a=st[q]
    A=a*MPP*MPP
    if A<22: skip['small']+=1;continue
    if A>6000: skip['big']+=1;continue
    sub=(l[y:y+h,x:x+w]==q).astype(np.uint8)
    cs,_=cv2.findContours(sub,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    if not cs: continue
    cnt=max(cs,key=cv2.contourArea)
    ap=cv2.approxPolyDP(cnt,1.3,True).reshape(-1,2)
    # téměř obdélník → obdélník
    rect=cv2.minAreaRect(cnt.astype(np.float32));rw,rh=rect[1]
    if rw*rh>0 and cv2.contourArea(cnt)/(rw*rh)>.82 or len(ap)<4:
        ap=cv2.boxPoints(rect)
    pts=[tf.m2g(C['X0']+(x+px+.5)*MPP,C['Z0']+(y+py+.5)*MPP) for px,py in ap]
    cx=sum(p[0] for p in pts)/len(pts);cz=sum(p[1] for p in pts)/len(pts)
    if OLDR[0]-15<=cx<=OLDR[2]+15 and OLDR[1]-15<=cz<=OLDR[3]+15:
        # ve starém výřezu jen tam, kde žádný starý dům není blízko
        if HT.query([cx,cz])[0]<25: skip['old']+=1;continue
        if any(math.hypot(cx-e[1],cz-e[2])<e[3] for e in EX): skip['old']+=1;continue
    if not (-1700<cx<1700 and -1250<cz<1250): continue
    out.append({'P':[round(v,2) for p in pts for v in p],'A':round(A,1),'L':round(max(rw,rh)*MPP,1),'W':round(min(rw,rh)*MPP,1)})
print('domů',len(out),skip)
json.dump(out,open('work/houses_new.json','w'))
