# Šířky silnic podle domů: silnice nikdy nevjede do domu, chodník jen tam, kde je místo. Body silnic uvnitř domu -> dům je chyba mapy (průjezd) -> řez domu
import json,math,numpy as np,cv2
RES=0.5;X0,Z0,W,H=-1750,-1300,3500,2600
def build_dist(D):
    m=np.zeros((int(H/RES),int(W/RES)),np.uint8)
    for b in D['b']:
        for ring,val in [(b[9],1)]+[(h,0) for h in (b[10] or [])]:
            pts=np.array([[(ring[i]-X0)/RES,(ring[i+1]-Z0)/RES] for i in range(0,len(ring),2)],np.int32)
            cv2.fillPoly(m,[pts],val)
    dist=cv2.distanceTransform((1-m).astype(np.uint8),cv2.DIST_L2,5)*RES
    return m,dist
def samp(A,x,z):
    i=int((x-X0)/RES);j=int((z-Z0)/RES)
    if i<0 or j<0 or i>=A.shape[1] or j>=A.shape[0]: return 99.0
    return float(A[j,i])
def fit(D):
    m,dist=build_dist(D);stats=dict(pts=0,narrowed=0,inside=0)
    for r in D['roads']:
        w=r[0];p=r[3];hw=[];sw=[]
        for i in range(0,len(p),3):
            d=samp(dist,p[i],p[i+1]);stats['pts']+=1
            if d<=0.01: stats['inside']+=1
            h=min(w/2,max(1.7,d-0.35))
            if h<w/2-0.05: stats['narrowed']+=1
            hw.append(round(h,2));sw.append(round(max(0.0,min(2.0,d-h-0.25)),2) if r[2] else 0.0)
        r.append(hw);r.append(sw)
    return stats,m
if __name__=='__main__':
    D=json.load(open('/home/claude/hof-one/maps/broumov.json'));s,_=fit(D);print(s)
def clip_buildings(D,minA=15.0):
    """Části domů, kterými prochází silnice (chyba mapy – průjezd nebo slité domy přes ulici), se odříznou koridorem vozovky."""
    lab=np.zeros((int(H/RES),int(W/RES)),np.int32)
    for bi,b in enumerate(D['b']):
        pts=np.array([[(b[9][i]-X0)/RES,(b[9][i+1]-Z0)/RES] for i in range(0,len(b[9]),2)],np.int32);cv2.fillPoly(lab,[pts],bi+1)
    hit={}
    for ri,r in enumerate(D['roads']):
        p=r[3]
        for i in range(0,len(p),3):
            v=int(samp(lab,p[i],p[i+1]))
            if v>0: hit.setdefault(v-1,set()).add(ri)
    out=[];n_new=0
    for bi,b in enumerate(D['b']):
        if bi not in hit: out.append(b);continue
        P=b[9];xs=P[0::2];zs=P[1::2];ax,az,bx,bz=min(xs)-4,min(zs)-4,max(xs)+4,max(zs)+4
        wpx=int((bx-ax)/RES)+1;hpx=int((bz-az)/RES)+1;mk=np.zeros((hpx,wpx),np.uint8)
        tp=lambda x,z:[(x-ax)/RES,(z-az)/RES]
        cv2.fillPoly(mk,[np.array([tp(P[i],P[i+1]) for i in range(0,len(P),2)],np.int32)],1)
        for h in (b[10] or []): cv2.fillPoly(mk,[np.array([tp(h[i],h[i+1]) for i in range(0,len(h),2)],np.int32)],0)
        for ri in hit[bi]:
            r=D['roads'][ri];p=r[3];pl=np.array([tp(p[i],p[i+1]) for i in range(0,len(p),3)],np.int32)
            cv2.polylines(mk,[pl],False,0,thickness=max(3,int((r[0]+0.8)/RES)))
        cs,hier=cv2.findContours(mk,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
        if hier is None: continue
        hier=hier[0]
        for ci,c in enumerate(cs):
            if hier[ci][3]!=-1: continue
            A=cv2.contourArea(c)*RES*RES
            if A<minA: continue
            ap=cv2.approxPolyDP(c,0.6/RES,True).reshape(-1,2)
            if len(ap)<3: continue
            wp=[v for q in ap for v in (round(float(q[0]*RES+ax),1),round(float(q[1]*RES+az),1))]
            holes=[]
            ch=hier[ci][2]
            while ch!=-1:
                if cv2.contourArea(cs[ch])*RES*RES>=35:
                    hp=cv2.approxPolyDP(cs[ch],0.6/RES,True).reshape(-1,2);holes.append([v for q in hp for v in (round(float(q[0]*RES+ax),1),round(float(q[1]*RES+az),1))])
                ch=hier[ch][0]
            (cx,cz),(rw,rh_),ang=cv2.minAreaRect(np.array([[wp[i],wp[i+1]] for i in range(0,len(wp),2)],np.float32))
            box=cv2.boxPoints(((cx,cz),(rw,rh_),ang)).reshape(-1)
            nb=list(b);nb[9]=wp;nb[10]=holes;nb[8]=[round(float(v),1) for v in box]
            if nb[1]==1 and (A/(rw*rh_+1e-6)<0.85 or holes): nb[1]=2
            out.append(nb);n_new+=1
    D['b']=out;return len(hit),n_new
