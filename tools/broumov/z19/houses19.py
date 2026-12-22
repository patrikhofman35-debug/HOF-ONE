# bloky domů z mapy z19 -> jednotlivé domy (rozdělení podle čísel popisných = semínka), polygony v metrech
import cv2,numpy as np,json
m=cv2.imread('mos19.png').astype(np.int16);B,G,R=m[...,0],m[...,1],m[...,2]
J=json.load(open('mos19.json'));RES=J['R'];X0=J['X0'];Z0=J['Z0']
bm=np.load('bm19.npy');cls=np.load('cls19.npy')
dark=((R<175)&(G<170)&(abs(R-B)<45)).astype(np.uint8)&bm
lab=cv2.dilate(dark,np.ones((3,7),np.uint8))
n,lb,st,cen=cv2.connectedComponentsWithStats(lab,8)
seeds=[]
for i in range(1,n):
    x,y,w,h,a=st[i]
    if 6<=w<=40 and 4<=h<=16 and a<=420 and dark[y:y+h,x:x+w].sum()>=6: seeds.append(cen[i])
seeds=np.array(seeds);print('čísel',len(seeds))
nb,blk,bst,_=cv2.connectedComponentsWithStats(bm,8)
out=[]
for bi in range(1,nb):
    x,y,w,h,a=bst[bi]
    if a*RES*RES<12: continue
    sub=(blk[y:y+h,x:x+w]==bi).astype(np.uint8)
    S=[s for s in seeds if x<=s[0]<x+w and y<=s[1]<y+h and sub[int(s[1])-y,int(s[0])-x]]
    gr=(cls[y:y+h,x:x+w][sub>0]>=2).mean()  # podíl šedé (veřejné budovy)
    parts=[]
    if len(S)<=1 or a*RES*RES<60: parts=[sub]
    else:
        mk=np.zeros((h,w),np.int32)
        for k,s in enumerate(S): cv2.circle(mk,(int(s[0])-x,int(s[1])-y),2,k+1,-1)
        mk[sub==0]=0
        # nejbližší semínko uvnitř bloku (geodeticky přes watershed na vzdálenosti)
        img=np.dstack([sub*120]*3).astype(np.uint8);mk2=mk.copy();mk2[(sub==0)]=len(S)+1
        cv2.watershed(img,mk2)
        for k in range(1,len(S)+1): parts.append(((mk2==k)&(sub>0)).astype(np.uint8))
    for pm in parts:
        pm=cv2.morphologyEx(pm,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
        cs,hi=cv2.findContours(pm,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
        if hi is None: continue
        for ci,c in enumerate(cs):
            if hi[0][ci][3]!=-1: continue
            A=cv2.contourArea(c)*RES*RES
            if A<10: continue
            ap=cv2.approxPolyDP(c,1.6,True).reshape(-1,2).astype(np.float32)
            if len(ap)<3: continue
            P=[round(float(v),2) for q in ap for v in (X0+(q[0]+x+.5)*RES,Z0+(q[1]+y+.5)*RES)]
            holes=[]
            ch=hi[0][ci][2]
            while ch!=-1:
                if cv2.contourArea(cs[ch])*RES*RES>=25:
                    hp=cv2.approxPolyDP(cs[ch],1.6,True).reshape(-1,2).astype(np.float32);holes.append([round(float(v),2) for q in hp for v in (X0+(q[0]+x+.5)*RES,Z0+(q[1]+y+.5)*RES)])
                ch=hi[0][ch][0]
            out.append({'p':P,'h':holes,'a':round(A,1),'civ':round(float(gr),2),'blk':int(bi),'n':len(S)})
json.dump(out,open('houses19.json','w'));print('domů',len(out),'bloků',nb-1)
v=np.zeros((*bm.shape,3),np.uint8);rng=np.random.default_rng(1)
for o in out:
    p=np.array(o['p']).reshape(-1,2);pts=np.array([((q[0]-X0)/RES,(q[1]-Z0)/RES) for q in p],np.int32);cv2.fillPoly(v,[pts],tuple(int(c) for c in rng.integers(60,255,3)))
for s in seeds: cv2.circle(v,(int(s[0]),int(s[1])),3,(0,0,0),-1)
P=lambda x,z:(int((x-X0)/RES),int((z-Z0)/RES));x0,z0=P(-560,-230);x1,z1=P(-360,-20);cv2.imwrite('/tmp/ct/h19.png',cv2.resize(v[z0:z1,x0:x1],None,fx=.75,fy=.75,interpolation=cv2.INTER_NEAREST))
