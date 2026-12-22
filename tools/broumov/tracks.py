import numpy as np,math
from scipy.ndimage import uniform_filter1d
MT={'x':-1500.0,'z':1050.0,'R':540.0,'top':794.0}
RAL={'cx':-1430.0,'cz':-200.0,'rx':230.0,'rz':480.0}
MUD={'cx':-1430.0,'cz':-960.0,'rx':150.0,'rz':78.0}
def mountain_add(XX,ZZ,Hbase_at_peak):
    r=np.hypot(XX-MT['x'],ZZ-MT['z'])/MT['R'];A=MT['top']-Hbase_at_peak
    f=np.where(r<1,np.cos(np.clip(r,0,1)*math.pi/2)**2,0)
    # nerovnosti svahu
    f=f*(1+0.05*np.sin(XX*0.013+1.3)*np.cos(ZZ*0.011))
    return A*f
def loop(cx,cz,rx,rz,wob=0,n=400):
    t=np.linspace(0,2*math.pi,n,endpoint=False);return np.stack([cx+np.cos(t)*rx+np.cos(3*t)*wob,cz+np.sin(t)*rz],1)
def resample(P,step=4.0,closed=False):
    if closed: P=np.vstack([P,P[:1]])
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];n=max(2,int(d[-1]/step));s=np.linspace(0,d[-1],n)
    return np.stack([np.interp(s,d,P[:,0]),np.interp(s,d,P[:,1])],1)
def chaikin(P,it=2):
    for _ in range(it):
        Q=[P[0]]
        for i in range(len(P)-1):Q+= [0.75*P[i]+0.25*P[i+1],0.25*P[i]+0.75*P[i+1]]
        Q.append(P[-1]);P=np.array(Q)
    return P
def trial_path(hfun,dH):
    # serpentiny po severní straně hory, sklon ~18 %
    g=0.18;cx,cz=MT['x'],MT['z'];A0,A1=math.radians(-118),math.radians(-8)
    th=math.radians(-70);r=500.0;P=[]
    start=np.array([-1290.0,330.0])
    foot=np.array([cx+math.cos(th)*r,cz+math.sin(th)*r]);seg=resample(np.array([start,foot]),6)
    P+=list(seg);dirn=-1;ds=4.0
    while r>28:
        x=cx+math.cos(th)*r;z=cz+math.sin(th)*r
        # radiální sklon terénu
        hr=(hfun(cx+math.cos(th)*(r-2),cz+math.sin(th)*(r-2))-hfun(cx+math.cos(th)*(r+2),cz+math.sin(th)*(r+2)))/4
        if hr<=g*1.05: r-=ds; P.append([cx+math.cos(th)*r,cz+math.sin(th)*r]);continue
        dr=g*ds/math.sqrt(hr*hr-g*g);dth=math.sqrt(max(ds*ds-dr*dr,0.01))/r
        th+=dirn*dth;r-=dr
        if th<A0 or th>A1:
            th=max(A0,min(A1,th))
            # serpentina: krátký oblouk dovnitř
            for k in range(5):
                r-=1.6;P.append([cx+math.cos(th)*r,cz+math.sin(th)*r])
            dirn=-dirn
        P.append([cx+math.cos(th)*r,cz+math.sin(th)*r])
    P.append([cx,cz])
    P=chaikin(np.array(P),2);return resample(P,4.0)
def carve(Hc,XX,ZZ,P,yprof,half,blend,cell):
    # pro body sítě v okolí trasy nastav výšku trasy (s přechodem)
    from scipy.spatial import cKDTree
    T=cKDTree(P);x0=XX[0,0];z0=ZZ[0,0]
    mx0,mx1=P[:,0].min()-half-blend,P[:,0].max()+half+blend;mz0,mz1=P[:,1].min()-half-blend,P[:,1].max()+half+blend
    i0=max(0,int((mx0-x0)/cell));i1=min(XX.shape[1],int((mx1-x0)/cell)+2);j0=max(0,int((mz0-z0)/cell));j1=min(XX.shape[0],int((mz1-z0)/cell)+2)
    sx=XX[j0:j1,i0:i1];sz=ZZ[j0:j1,i0:i1];d,ix=T.query(np.stack([sx.ravel(),sz.ravel()],1))
    d=d.reshape(sx.shape);yp=yprof[ix].reshape(sx.shape)
    w=np.clip(1-(d-half)/blend,0,1);w=w*w*(3-2*w);w[d<=half]=1
    sub=Hc[j0:j1,i0:i1];Hc[j0:j1,i0:i1]=sub*(1-w)+yp*w
def profile(P,hfun,smooth=9,closed=False):
    y=np.array([hfun(x,z) for x,z in P])
    if closed: y=uniform_filter1d(y,smooth,mode='wrap')
    else: y=uniform_filter1d(y,smooth,mode='nearest')
    return y

def farm_tracks(okfun,X0,X1,Z0,Z1,rng):
    c=math.cos(math.radians(14));s=math.sin(math.radians(14));out=[]
    def runs(pts):
        cur=[];res=[]
        for p in pts:
            if okfun(*p): cur.append(p)
            else:
                if len(cur)>1:res.append(cur)
                cur=[]
        if len(cur)>1:res.append(cur)
        return res
    for k in range(-16,17,2):
        ru=k*170.0;pts=[(ru*c-rv*s,ru*s+rv*c) for rv in np.arange(-2600,2600,6.0)]
        pts=[p for p in pts if X0+8<p[0]<X1-8 and Z0+8<p[1]<Z1-8]
        for r in runs(pts):
            if len(r)*6>140 and rng.random()<0.65: out.append(('p',r))
    for m in range(-30,31,3):
        rv=m*95.0;pts=[(ru*c-rv*s,ru*s+rv*c) for ru in np.arange(-2600,2600,6.0)]
        pts=[p for p in pts if X0+8<p[0]<X1-8 and Z0+8<p[1]<Z1-8]
        for r in runs(pts):
            if len(r)*6>140 and rng.random()<0.6: out.append(('p',r))
    return out
def wiggle(a,b,amp,freq,rng,step=6.0):
    a=np.array(a,float);b=np.array(b,float);L=np.linalg.norm(b-a);n=max(2,int(L/step));t=np.linspace(0,1,n)
    d=(b-a)/L;nrm=np.array([-d[1],d[0]]);ph=rng.random()*6.28
    off=amp*np.sin(t*freq*6.283+ph)*np.sin(t*math.pi)+amp*0.4*np.sin(t*freq*2.7*6.283+ph*2)*np.sin(t*math.pi)
    return [tuple(a+(b-a)*tt+nrm*o) for tt,o in zip(t,off)]
