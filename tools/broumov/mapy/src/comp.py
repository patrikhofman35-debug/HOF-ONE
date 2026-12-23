# složení snímků do jedné mapy v souřadnicích hry (0,659 m/px), masky ovládacích prvků aplikace
import json,numpy as np,cv2
R=json.load(open('work/reg_final.json'));MPP=R['1']['mpp']
def uimask(H,W):
    m=np.ones((H,W),bool)
    m[:160,:]=0;m[195:350,40:1165]=0;m[380:478,40:450]=0;m[365:445,800:1179]=0
    m[1915:2420,35:205]=0;m[1400:1570,1095:]=0;m[1250:1410,:150]=0;m[:,1170:]=0
    return m
X0=min(R[k]['x0'] for k in R);Z0=min(R[k]['z0'] for k in R)
X1=max(R[k]['x0']+1179*MPP for k in R);Z1=max(R[k]['z0']+2556*MPP for k in R)
Wc=int((X1-X0)/MPP)+2;Hc=int((Z1-Z0)/MPP)+2;print('kompozit',Wc,Hc,'x',X0,X1,'z',Z0,Z1)
comp=np.zeros((Hc,Wc,3),np.uint8);cnt=np.zeros((Hc,Wc),np.uint8);src=np.full((Hc,Wc),-1,np.int8)
for k in sorted(R,key=int):
    s=cv2.imread('in/s%s.png'%k);H,W=s.shape[:2];m=uimask(H,W)
    ox=(R[k]['x0']-X0)/MPP;oz=(R[k]['z0']-Z0)/MPP
    M=np.float32([[1,0,ox],[0,1,oz]]);w=cv2.warpAffine(s,M,(Wc,Hc),flags=cv2.INTER_LINEAR,borderValue=0)
    mw=cv2.warpAffine(m.astype(np.uint8)*255,M,(Wc,Hc),flags=cv2.INTER_NEAREST)>127
    new=mw&(cnt==0);comp[new]=w[new];src[new]=int(k);cnt[mw]+=1
cv2.imwrite('work/comp.png',comp);np.save('work/comp_src.npy',src)
json.dump({'X0':X0,'Z0':Z0,'MPP':MPP,'W':Wc,'H':Hc},open('work/comp.json','w'))
