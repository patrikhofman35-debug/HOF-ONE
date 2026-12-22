import cv2,numpy as np,json
m=cv2.imread('mos19.png').astype(np.int16);B,G,R=m[...,0],m[...,1],m[...,2]
tan=(R>=208)&(R<=232)&(G>=196)&(G<=218)&(B>=170)&(B<=196)&(R-B>=26)&(R-B<=50)
edge=(R>=188)&(R<=210)&(G>=178)&(G<=200)&(B>=160)&(B<=184)&(R-B>=18)&(R-B<=40)
gray=(R>=196)&(R<=216)&(abs(R-G)<=6)&(R-B>=0)&(R-B<=14)&(G>=196)
dgray=(R>=150)&(R<=190)&(abs(R-G)<=8)&(R-B>=-2)&(R-B<=16)
bm=(tan|edge|gray|dgray).astype(np.uint8)
bm=cv2.morphologyEx(bm,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8));bm=cv2.morphologyEx(bm,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
# odstranit text/ikony: malé díry vyplnit
cs,h=cv2.findContours(bm,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
for i,c in enumerate(cs):
    if h[0][i][3]>=0 and cv2.contourArea(c)<400: cv2.drawContours(bm,[c],-1,1,-1)
np.save('bm19.npy',bm)
cls=np.zeros(bm.shape,np.uint8);cls[tan]=1;cls[gray]=2;cls[dgray]=3;cls[edge]=4
np.save('cls19.npy',cls)
white=((R>=246)&(G>=246)&(B>=246)).astype(np.uint8);yellow=((R>=240)&(G>=225)&(B<=150)).astype(np.uint8)
np.save('road19.npy',cv2.morphologyEx(white|yellow,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8)))
print('budovy %',round(bm.mean()*100,1))
v=np.zeros((*bm.shape,3),np.uint8);v[bm>0]=(80,120,200);v[edge]=(0,0,0);v[white>0]=(255,255,255)
J=json.load(open('mos19.json'));P=lambda x,z:(int((x-J['X0'])/J['R']),int((z-J['Z0'])/J['R']))
x0,z0=P(-560,-230);x1,z1=P(-360,-20);cv2.imwrite('/tmp/ct/seg19.png',cv2.resize(v[z0:z1,x0:x1],None,fx=.75,fy=.75,interpolation=cv2.INTER_NEAREST))
