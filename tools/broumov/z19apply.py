# Centrum podle Mapy.com z19 (25 cm/px): jednotlivé domy místo bloků z z17 a šířky + osy ulic podle skutečného uličního prostoru
import json,math,numpy as np,cv2
Z='/home/claude/bro2/z19/';J=json.load(open(Z+'mos19.json'));RES=J['R'];MX0=J['X0'];MZ0=J['Z0'];MW=J['W'];MH=J['H']
IN=(-680,104,-540,320)
def inrect(x,z,r=IN): return r[0]<x<r[1] and r[2]<z<r[3]
def cent(P): xs=P[0::2];zs=P[1::2];return sum(xs)/len(xs),sum(zs)/len(zs)
def pip(x,z,P):
    c=False;n=len(P)//2;j=n-1
    for i in range(n):
        xi,zi,xj,zj=P[2*i],P[2*i+1],P[2*j],P[2*j+1]
        if (zi>z)!=(zj>z) and x<(xj-xi)*(z-zi)/(zj-zi+1e-12)+xi: c=not c
        j=i
    return c
PAL_OLD=[0xf0d58c,0xf2c6b4,0xf4efe2,0xc9d9e3,0xe6c27a,0xe9b08c,0xd5dcc4,0xf6dfb5,0xe2c3d2,0xcfe0bf,0xf3e4c8,0xd9b48f]
PAL=[0xece4d4,0xe8dcc6,0xf1ece2,0xdcd3c4,0xe9d9bd]
ROOF=[0xa4442e,0x9a3f2a,0xb5553f,0x8f3b2a,0x6e4a3a,0x5d5a58]
def apply(D,hs,mirq=None):
    H=json.load(open(Z+'houses19.json'));mir=D.get('mir',[-459,-118])
    old=[b for b in D['b'] if inrect(*cent(b[9]))];keep=[b for b in D['b'] if not inrect(*cent(b[9]))]
    rng=np.random.default_rng(19);new=[];_road=np.load(Z+'road19.npy')
    import gsites;_EX=gsites.excl()
    for h in H:
        P=h['p'];cx,cz=cent(P)
        if not inrect(cx,cz): continue
        xs=P[0::2];zs=P[1::2]
        if min(xs)<MX0+1 or max(xs)>MX0+MW*RES-1 or min(zs)<MZ0+1 or max(zs)>MZ0+MH*RES-1: continue
        if mirq and pip(cx,cz,mirq): continue
        if any(min(xs)<e[2] and max(xs)>e[0] and min(zs)<e[3] and max(zs)>e[1] for e in _EX): continue
        q0=np.array(P,np.float32).reshape(-1,2);(_,_),(w0,h0),_=cv2.minAreaRect(q0)
        if min(w0,h0)<2.4: continue
        if _road[int(np.clip((cz-MZ0)/RES,0,MH-1)),int(np.clip((cx-MX0)/RES,0,MW-1))]: continue
        oh=None
        for b in old:
            if pip(cx,cz,b[9]): oh=b[3]-b[2];break
        A=h['a'];civ=h['civ']>0.5;d=math.hypot(cx-mir[0],cz-mir[1]);oldtown=d<250
        # nejmenší rozměr domu (2x max. vzdálenost od okraje)
        q=np.array(P,np.float32).reshape(-1,2);(rcx,rcz),(rw,rh_),ang=cv2.minAreaRect(q);short=max(2.0,min(rw,rh_)*0.95)
        kl=next((p[1] for p in D['poi'] if p[0]=='Benediktinský klášter'),[-400,-330])
        if civ: ht=17.0 if math.hypot(cx-kl[0],cz-kl[1])<110 else 11.0
        elif A<30: ht=3.0
        elif A<70: ht=4.2 if not oldtown else 6.8
        elif oldtown: ht=[6.8,10.2,10.2,10.2,13.6][int(rng.integers(0,5))]+0.6
        else: ht=oh if oh and 5<oh<26 else (7.0 if A<180 else 10.2)
        ys=[hs(x,z) for x,z in zip(xs,zs)];yb=min(ys);gm=sum(ys)/len(ys)
        rhh=float(np.clip(short*0.38,1.6,6.0)) if A>=30 else 1.2;ins=float(np.clip(short*0.45,0.6,4.2))
        wc=int(PAL_OLD[int(rng.integers(0,len(PAL_OLD)))] if oldtown and not civ else (0xf1ece2 if civ else PAL[int(rng.integers(0,len(PAL)))]))
        rc=int(ROOF[int(rng.integers(0,4))] if oldtown else ROOF[int(rng.integers(0,len(ROOF)))])
        box=[round(float(v),1) for c in cv2.boxPoints(((rcx,rcz),(rw,rh_),ang)) for v in c]
        t=6 if civ else 5
        new.append([t,2,round(yb,1),round(gm+ht,1),round(rhh,1),wc,rc,round(ins,2),box,P,h['h']])
    D['b']=keep+new
    print('z19: domy staré',len(old),'-> nové',len(new))
    # ---- ulice v centru: nové osy ze z19 (skelet uličního prostoru), staré silnice uvnitř oříznuté ----
    import roads19
    mq=(lambda x,z: pip(x,z,mirq)) if mirq else (lambda x,z: False)
    NEW=roads19.build(IN,hs,None,mq)
    IN2=(IN[0]+1.5,IN[1]-1.5,IN[2]+1.5,IN[3]-1.5)
    KEEP=[]
    for r in D['roads']:
        p=r[3];n=len(p)//3;run=[];hw=[];sw=[]
        def flush():
            if len(run)>=6: KEEP.append([r[0],r[1],r[2],list(run),0,list(hw),list(sw)])
        for i in range(n):
            if inrect(p[3*i],p[3*i+1],IN2):
                # ponech jeden bod dovnitř, ať navazují na nové osy
                if run: run+=p[3*i:3*i+3];hw.append(r[5][i]);sw.append(r[6][i])
                flush();run=[];hw=[];sw=[]
            else:
                if not run and i>0 and inrect(p[3*i-3],p[3*i-2],IN2): run+=p[3*i-3:3*i];hw.append(r[5][i-1]);sw.append(r[6][i-1])
                run+=p[3*i:3*i+3];hw.append(r[5][i]);sw.append(r[6][i])
        flush()
    print('z19: silnice mimo centrum',len(KEEP),'+ nové osy v centru',len(NEW))
    D['roads']=KEEP+NEW
    # mosty pro nové osy přes Stěnavu (staré mosty v centru pryč)
    RV=json.load(open('/home/claude/bro2/river.json'));RP=np.array(RV['pts']);RW=np.array(RV['hw']);RL=np.array(RV['lv'])
    from scipy.spatial import cKDTree
    KT=cKDTree(RP);NB=[]
    for r in NEW:
        p=r[3];n=len(p)//3;X=np.array(p[0::3]);Zz=np.array(p[1::3]);d,ii=KT.query(np.c_[X,Zz]);wet=d<RW[ii]+1.5
        i=0
        while i<n:
            if wet[i]:
                j=i
                while j+1<n and wet[j+1]: j+=1
                a_=max(0,i-1);c_=min(n-1,j+1)
                if d[i:j+1].min()<RW[ii[i:j+1]].min()+1.0 and math.hypot(X[c_]-X[a_],Zz[c_]-Zz[a_])>4:
                    k=ii[(i+j)//2];NB.append([round(float(X[a_]),1),round(float(Zz[a_]),1),round(hs(X[a_],Zz[a_]),2),round(float(X[c_]),1),round(float(Zz[c_]),1),round(hs(X[c_],Zz[c_]),2),round(2*max(r[5][a_],r[5][c_]),1),r[1],round(float(RL[k]),2)])
                i=j+1
            else: i+=1
    oldB=[b for b in D['bridges'] if not inrect((b[0]+b[3])/2,(b[1]+b[4])/2,IN2)]
    print('z19: mosty',len(D['bridges']),'->',len(oldB),'+',len(NB));D['bridges']=oldB+NB
    return D
