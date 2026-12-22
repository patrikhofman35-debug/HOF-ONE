import json,numpy as np,cv2
SH=json.load(open('shots.json'));R=0.25;X0,X1,Z0,Z1=-700,124,-560,340
W=int((X1-X0)/R);H=int((Z1-Z0)/R);MPX=0.758330/4/(1527/1920)
out=np.zeros((H,W,3),np.uint8);best=np.full((H,W),1e9,np.float32)
xs=X0+(np.arange(W)+.5)*R;zs=Z0+(np.arange(H)+.5)*R;XX,ZZ=np.meshgrid(xs,zs)
for s in SH:
    im=cv2.imread(s['id']+'.png');u=(604.4+(XX-s['x'])/MPX).astype(np.float32);v=(394.5+(ZZ-s['z'])/MPX).astype(np.float32)
    ok=(u>=2)&(u<1178)&(v>=42)&(v<670);d=np.hypot(u-604,v-356)
    take=ok&(d<best);px=cv2.remap(im,u,v,cv2.INTER_LINEAR)
    out[take]=px[take];best[take]=d[take]
cv2.imwrite('mos19.png',out);json.dump({'X0':X0,'Z0':Z0,'R':R,'W':W,'H':H},open('mos19.json','w'))
print(W,H,'chybí',int((best>1e8).sum()))
