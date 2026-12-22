import json,math,sys,numpy as np
sys.path.insert(0,'.');from fr import *
RD=json.load(open('roads.json'));V=json.load(open('vec.json'))
SEG=[]
for r in RD:
    P=r['p']
    for i in range(len(P)-1): SEG.append((P[i][0],P[i][1],P[i+1][0],P[i+1][1],r['w'],r['m']))
SEG=np.array(SEG,float)
def dseg(x,z):
    a=SEG[:,:2];b=SEG[:,2:4];d=b-a;t=np.clip(((x-a[:,0])*d[:,0]+(z-a[:,1])*d[:,1])/np.maximum((d**2).sum(1),1e-9),0,1)
    px=a[:,0]+d[:,0]*t;pz=a[:,1]+d[:,1]*t;dd=np.hypot(px-x,pz-z);i=int(np.argmin(dd));return dd[i]-SEG[i,4]/2,(px[i],pz[i]),i
BB=[(min(p[0] for p in b['p']),min(p[1] for p in b['p']),max(p[0] for p in b['p']),max(p[1] for p in b['p']),b['a']) for b in V['blds']]
def overlap(x0,z0,x1,z1):
    s=0
    for bx0,bz0,bx1,bz1,a in BB:
        ix=max(0,min(x1,bx1)-max(x0,bx0));iz=max(0,min(z1,bz1)-max(z0,bz0));s+=ix*iz
    return s
def road_inside(x0,z0,x1,z1):
    for zz in np.arange(z0,z1+.1,3):
        for xx in np.arange(x0,x1+.1,3):
            if dseg(xx,zz)[0]<0.5: return True
    return False
def search(tx,tz,W,D,R=110,step=6):
    best=None
    for cx in np.arange(tx-R,tx+R+.1,step):
        for cz in np.arange(tz-R,tz+R+.1,step):
            x0,x1,z0,z1=cx-W/2-1,cx+W/2+1,cz-D/2-3,cz+D/2+1
            for door in('N','S'):
                dz=z0-1 if door=='N' else z1+1
                dd,pt,_=dseg(cx,dz)
                if dd>22 or dd<1.5: continue
                if road_inside(x0,z0-(0 if door=='S' else 0),x1,z1): continue
                cost=overlap(x0,z0,x1,z1)*0.03+dd*1.0+math.hypot(cx-tx,cz-tz)*0.15
                if best is None or cost<best[0]: best=(cost,float(cx),float(cz),door,float(dd),[float(pt[0]),float(pt[1])])
    return best
if __name__=='__main__':
    for n,t,W,D in [('hub',(260,158),28,25),('ws',shot2w('s21',790,445),28,23),('shop',shot2w('s21',950,330),32,26)]:
        print(n,[round(v) for v in t],search(t[0],t[1],W,D))
