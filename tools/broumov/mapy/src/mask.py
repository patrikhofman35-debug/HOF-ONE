# maska silnic ze snímků Mapy.cz: bílá výplň ulic + žlutá hlavních silnic; UI pryč; sloučeno do kompozitu
import json,numpy as np,cv2
R=json.load(open('work/reg_final.json'));C=json.load(open('work/comp.json'));MPP=C['MPP']
from comp import uimask
Wc,Hc,X0,Z0=C['W'],C['H'],C['X0'],C['Z0']
road=np.zeros((Hc,Wc),np.uint8);yel=np.zeros((Hc,Wc),np.uint8);cov=np.zeros((Hc,Wc),np.uint8)
for k in sorted(R,key=int):
    s=cv2.imread('in/s%s.png'%k).astype(np.int16);B,G,Rr=s[...,0],s[...,1],s[...,2];H,W=B.shape
    white=(np.minimum(np.minimum(B,G),Rr)>=246)&(np.abs(Rr-B)<=10)
    yellow=(Rr>=236)&(G>=214)&(B<=185)&(Rr-B>=55)
    m=uimask(H,W)
    # velké popisky míst (POŘÍČÍ, BROUMOV, VELKÁ VES, KOLONIE …): písmena z čistě černých pixelů vyšší než 38 px → okolí slov pryč
    blk=(np.maximum(np.maximum(B,G),Rr)<60).astype(np.uint8);n2,l2,st2,_=cv2.connectedComponentsWithStats(blk,8);big=np.zeros(n2,bool)
    for q in range(1,n2):
        x,y,w,h,a=st2[q];big[q]=(38<=h<=95 and w<=90 and a>=60)
    lab=cv2.dilate((big[l2]).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41)))>0
    # barevné a šedé popisky (parky zeleně, voda modře, čtvrti a nádraží šedě) nikdy neleží na silnici → jejich okolí pryč
    mx=np.maximum(np.maximum(B,G),Rr);mn=np.minimum(np.minimum(B,G),Rr)
    green=(G-Rr>25)&(G-B>15)&(mx<175);blue=(B-Rr>45)&(mx<205)&(G<190);gray=(mx-mn<14)&(mx<112)&(mx>40)
    ct=(green|blue|gray).astype(np.uint8);ct=cv2.morphologyEx(ct,cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
    lab|=cv2.dilate(ct,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17)))>0
    m=m&~lab
    ox=(R[k]['x0']-X0)/MPP;oz=(R[k]['z0']-Z0)/MPP;sc=R[k]['mpp']/MPP
    M=np.float32([[sc,0,ox],[0,sc,oz]])
    # černý text popisků ulic leží na silnici s bílým lemem → patří k silnici (jinak by po něm zůstaly díry a smyčky)
    txt=(np.maximum(np.maximum(B,G),Rr)<90)&(cv2.dilate(white.astype(np.uint8),np.ones((7,7),np.uint8))>0)
    for arr,dst in [((white|yellow|txt)&m,road),(yellow&m,yel),(m,cov)]:
        w=cv2.warpAffine(arr.astype(np.uint8)*255,M,(Wc,Hc),flags=cv2.INTER_NEAREST);np.maximum(dst,w,out=dst)
cv2.imwrite('work/road_raw.png',road);cv2.imwrite('work/yel_raw.png',yel);cv2.imwrite('work/cov.png',cov)
# morfologie: zavřít díry po písmenech, otevřít (pryč tenké obrysy popisků), malé kousky pryč
k5=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5));k7=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))
r=cv2.morphologyEx(road,cv2.MORPH_CLOSE,k5);r=cv2.morphologyEx(r,cv2.MORPH_OPEN,k5)
n,lab,st,_=cv2.connectedComponentsWithStats(r,8);keep=np.zeros(n,bool);keep[1:]=st[1:,cv2.CC_STAT_AREA]>=600
r=(keep[lab]*255).astype(np.uint8);cv2.imwrite('work/road.png',r)
print('hotovo',r.mean()/255)
