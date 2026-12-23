# vzájemné napasování snímků (stejný vzhled → přesné SIFT shody), ukotvení k mozaice váženými nejmenšími čtverci
import json,numpy as np,cv2,itertools
R=json.load(open('work/reg.json'));MPP=100/151.0
sift=cv2.SIFT_create(nfeatures=20000)
KD={}
for i in range(1,8):
    s=cv2.imread('in/s%d.png'%i,0);H,W=s.shape;mask=np.ones((H,W),np.uint8)*255;mask[:470,:]=0;mask[1880:,:220]=0;mask[1400:1580,1090:]=0;mask[:200,:]=0;mask[2480:,:]=0;mask[:,1150:]=0
    KD[i]=sift.detectAndCompute(s,mask)
pairs={}
for a,b in itertools.combinations(range(1,8),2):
    ka,da=KD[a];kb,db=KD[b];mt=cv2.BFMatcher().knnMatch(da,db,k=2);good=[p for p,q in mt if p.distance<.75*q.distance]
    if len(good)<10: continue
    off=np.array([[kb[g.trainIdx].pt[0]-ka[g.queryIdx].pt[0],kb[g.trainIdx].pt[1]-ka[g.queryIdx].pt[1]] for g in good])
    best=max(((np.sum(np.hypot(*(off-o).T)<2),tuple(o)) for o in off));n=best[0]
    if n<90: continue
    inl=off[np.hypot(*(off-np.array(best[1])).T)<2];o=inl.mean(0)
    pairs[(a,b)]=(o,n);print('pár',a,b,'shod',len(good),'inliers',n,'posun px',o.round(1))
# neznámé: roh snímku i (x,z) v metrech; rovnice: pos_b - pos_a = -o*MPP (bod v a na (u,v) je v b na (u+ox, v+oy) → roh_b = roh_a - o*MPP)
A=[];bv=[];w=[]
idx={i:k for k,i in enumerate(range(1,8))}
for (a,b),(o,n) in pairs.items():
    for d in range(2):
        row=np.zeros(15);row[idx[b]*2+d]=1;row[idx[a]*2+d]=-1;row[14]=o[d]*MPP;A.append(row);bv.append(0);w.append(min(n,200)*4)
for i in range(1,8):
    n=R[str(i)]['inl'];wt=n if n>=15 else 0
    for d,key in enumerate(['x0','z0']):
        row=np.zeros(15);row[idx[i]*2+d]=1;A.append(row);bv.append(R[str(i)][key]);w.append(wt)
A=np.array(A);bv=np.array(bv);w=np.sqrt(np.array(w,float))
sol=np.linalg.lstsq(A*w[:,None],bv*w,rcond=None)[0]
out={}
for i in range(1,8):
    x,z=sol[idx[i]*2],sol[idx[i]*2+1];out[i]={'x0':float(x),'z0':float(z),'mpp':MPP*float(sol[14])}
    print(i,'roh (%.1f, %.1f)  mozaika SIFT (%.1f, %.1f)  rozdíl %.1f m'%(x,z,R[str(i)]['x0'],R[str(i)]['z0'],np.hypot(x-R[str(i)]['x0'],z-R[str(i)]['z0'])))
print('měřítko f',sol[14],'mpp',MPP*sol[14]);res=A@sol-bv;print('max residuum párů %.2f m'%np.abs(res[:len(pairs)*2]).max());print('residua kotev',np.round(res[len(pairs)*2:],1))
json.dump(out,open('work/reg_final.json','w'),indent=1)
