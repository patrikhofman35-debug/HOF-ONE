# napasování snímků: SIFT shody snímek ↔ mozaika (stejné měřítko), posun = nejhustší shluk rozdílů (bez rotace)
import sys,json,numpy as np,cv2
sys.path.insert(0,'/home/claude/bro2')
from fr import *
MPP_S=100/151.0;MPP_M=mpp/M['S'];k=MPP_S/MPP_M          # snímek → měřítko mozaiky
mos=cv2.imread('/home/claude/bro2/mos.png',0);x0w,z0w=mos2w(0,0)
sift=cv2.SIFT_create(nfeatures=40000,contrastThreshold=.02)
km,dm=sift.detectAndCompute(mos,None);print('mozaika',len(km))
res={}
for i in range(1,8):
    s=cv2.imread('in/s%d.png'%i,0);H,W=s.shape
    mask=np.ones((H,W),np.uint8)*255;mask[:470,:]=0;mask[1880:,:220]=0;mask[1400:1580,1090:]=0;mask[:,1150:]=0;mask[2480:,:]=0;mask[:200,:]=0
    sr=cv2.resize(s,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);mr=cv2.resize(mask,None,fx=k,fy=k,interpolation=cv2.INTER_NEAREST)
    ks,ds=sift.detectAndCompute(sr,mr)
    bf=cv2.BFMatcher();mt=bf.knnMatch(ds,dm,k=2);good=[a for a,b in mt if a.distance<.8*b.distance]
    off=np.array([[km[g.trainIdx].pt[0]-ks[g.queryIdx].pt[0],km[g.trainIdx].pt[1]-ks[g.queryIdx].pt[1]] for g in good])
    # shluk: pro každý posun spočítej sousedy do 3 px
    best=None
    for o in off:
        n=np.sum(np.hypot(*(off-o).T)<3)
        if best is None or n>best[0]: best=(n,o)
    n,o=best;inl=off[np.hypot(*(off-o).T)<3];o=inl.mean(0)
    wx=x0w+o[0]*MPP_M;wz=z0w+o[1]*MPP_M
    res[i]={'x0':wx,'z0':wz,'mpp':MPP_S,'inl':int(n),'good':len(good)}
    print(i,'keypoints',len(ks),'good',len(good),'inliers',n,'roh (%.1f, %.1f)'%(wx,wz),'střed (%.0f, %.0f)'%(wx+W/2*MPP_S,wz+H/2*MPP_S))
json.dump(res,open('work/reg.json','w'),indent=1)
