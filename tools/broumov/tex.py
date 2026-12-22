import numpy as np,cv2,json,math,base64,sys
sys.path.insert(0,'/home/claude/bro2');from fr import *
rng=np.random.default_rng(3)
C=np.load('C2.npy');road=np.load('road.npy');main=np.load('main.npy');wm=np.load('wm2.npy');riv=np.load('riv.npy')
H0,W0=C.shape;k=0.9535
dem=np.load('dem.npy');NX,NZ,X0,X1,Z0,Z1=F['grid']
# ---- výška: bikubická interpolace DEM (Catmull-Rom)
def cr(p0,p1,p2,p3,t): return 0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3)
def demh(x,z):
    fx=(x-X0)/(X1-X0)*(NX-1);fz=(z-Z0)/(Z1-Z0)*(NZ-1)
    ix=np.clip(np.floor(fx).astype(int),0,NX-2);iz=np.clip(np.floor(fz).astype(int),0,NZ-2);tx=np.clip(fx-ix,0,1);tz=np.clip(fz-iz,0,1)
    def g(i,j): return dem[np.clip(j,0,NZ-1),np.clip(i,0,NX-1)]
    rows=[cr(g(ix-1,iz+d),g(ix,iz+d),g(ix+1,iz+d),g(ix+2,iz+d),tx) for d in(-1,0,1,2)]
    return cr(*rows,tz)
# ---- výšková mřížka sítě
CELL=6.0
gx=np.arange(X0,X1+0.01,CELL);gz=np.arange(Z0,Z1+0.01,CELL)
XX,ZZ=np.meshgrid(gx,gz)
Hh=demh(XX,ZZ)
import tracks as TR
HPK=float(demh(np.array([TR.MT['x']]),np.array([TR.MT['z']]))[0])
Hh=Hh+TR.mountain_add(XX,ZZ,HPK)
# údolní minimum pro hladinu řeky (min 3x3 v DEM, pak interpolace)
from scipy.ndimage import minimum_filter,gaussian_filter,distance_transform_edt
vmin=minimum_filter(dem,size=3,mode='nearest')
def interp_grid(g,x,z):
    fx=np.clip((x-X0)/(X1-X0)*(NX-1),0,NX-1.001);fz=np.clip((z-Z0)/(Z1-Z0)*(NZ-1),0,NZ-1.001)
    ix=fx.astype(int);iz=fz.astype(int);tx=fx-ix;tz=fz-iz
    return (g[iz,ix]*(1-tx)+g[iz,ix+1]*tx)*(1-tz)+(g[iz+1,ix]*(1-tx)+g[iz+1,ix+1]*tx)*tz
VMIN=interp_grid(gaussian_filter(vmin,0.8),XX,ZZ)
# vodní maska do mřížky (vzorkováním mozaiky)
MX,MY=w2mos(XX,ZZ)
inm=(MX>=0)&(MY>=0)&(MX<W0-1)&(MY<H0-1)
def samp(a):
    out=np.zeros(XX.shape,np.float32);out[inm]=cv2.remap(a.astype(np.float32),MX.astype(np.float32),MY.astype(np.float32),cv2.INTER_LINEAR)[inm];return out
Wg=samp(wm);Rg=samp(riv)
# hladina: řeka = údolní min + 1.2, ostatní = terén - 1
# ---- řeka Stěnava: osa z mapy + prodloužení údolím DEM k okrajům modelu
RR=json.load(open('river_raw.json'));rp=np.array(RR['pts']);rhw=np.array(RR['hw'])
def trace(p,dz,zend):
    out=[];x,z=float(p[0]),float(p[1])
    while (z>zend if dz<0 else z<zend):
        z+=dz*20;xs=np.linspace(x-45,x+45,37);hh_=demh(xs,np.full_like(xs,z));x=0.75*x+0.25*float(xs[np.argmin(hh_)]);out.append([x,z])
    return out
N=trace(rp[0],-1,Z0-15)[::-1];Sx=trace(rp[-1],1,Z1+15)
P=np.vstack([N,rp,Sx]);HW=np.r_[np.full(len(N),7.0),np.clip(rhw,4.5,11),np.full(len(Sx),7.0)]
from scipy.ndimage import uniform_filter1d
HW=uniform_filter1d(HW,9,mode='nearest')
for _ in range(2):
    Q=[P[0]];QW=[HW[0]]
    for i in range(len(P)-1):Q+=[.75*P[i]+.25*P[i+1],.25*P[i]+.75*P[i+1]];QW+=[.75*HW[i]+.25*HW[i+1],.25*HW[i]+.75*HW[i+1]]
    Q.append(P[-1]);QW.append(HW[-1]);P=np.array(Q);HW=np.array(QW)
d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];ns=int(d[-1]/5);ss=np.linspace(0,d[-1],ns)
P=np.stack([np.interp(ss,d,P[:,0]),np.interp(ss,d,P[:,1])],1);HW=np.interp(ss,d,HW)
tg=np.gradient(P,axis=0);tg/=np.linalg.norm(tg,axis=1)[:,None];nm=np.stack([-tg[:,1],tg[:,0]],1)
bank=np.minimum(demh(P[:,0]+nm[:,0]*(HW+7),P[:,1]+nm[:,1]*(HW+7)),demh(P[:,0]-nm[:,0]*(HW+7),P[:,1]-nm[:,1]*(HW+7)))
vm=interp_grid(gaussian_filter(vmin,0.8),P[:,0],P[:,1])
LV=np.minimum(bank-1.3,vm+1.5);LV=np.minimum.accumulate(LV);LV=uniform_filter1d(LV,15,mode='nearest');LV=np.minimum.accumulate(LV)
json.dump({'pts':P.round(2).tolist(),'hw':HW.round(2).tolist(),'lv':LV.round(2).tolist()},open('river.json','w'))
from scipy.spatial import cKDTree
KR=cKDTree(P);dd,ii=KR.query(np.stack([XX.ravel(),ZZ.ravel()],1),distance_upper_bound=60);dd=dd.reshape(XX.shape);ii=np.minimum(ii,len(P)-1).reshape(XX.shape)
hwg=HW[ii];lvg=LV[ii];Hc=Hh.copy()
inb=dd<hwg;Hc[inb]=np.minimum(Hh[inb],lvg[inb]-1.4-0.8*(1-dd[inb]/hwg[inb]))
Rdg=samp(np.load('road.npy'));bz=(dd>=hwg)&(dd<hwg+7)&(Rdg<0.3);t_=np.clip((dd-hwg)/7,0,1);t_=t_*t_*(3-2*t_)
Hc[bz]=np.minimum(Hh[bz],(lvg+(Hh-lvg)*t_)[bz]+0.0)
Hc=np.where(bz&(Hc<lvg+0.25),lvg+0.25,Hc)
# rybníky a potoky (voda z mapy mimo řeku)
pond=(Wg>0.35)&~(dd<hwg+5)
Hc=np.where(pond,np.minimum(Hc,Hh-1.6),Hc)
# ---- letiště (návrh): dráha S–J
AIR={'x':1400.0,'z':-100.0,'L':1100.0,'W':30.0}
ax0,ax1,az0,az1=AIR['x']-330,AIR['x']+80,AIR['z']-AIR['L']/2-70,AIR['z']+AIR['L']/2+70
sel=(XX>ax0)&(XX<ax1)&(ZZ>az0)&(ZZ<az1)
AY=float(np.median(Hh[sel]));AIR['y']=AY
e=np.minimum.reduce([XX-ax0,ax1-XX,ZZ-az0,az1-ZZ]);b=np.clip(e/90+.0,0,1);b=b*b*(3-2*b)
Hc=np.where(e>-90,Hc*(1-np.clip((e+90)/90,0,1)**1)+AY*np.clip((e+90)/90,0,1),Hc)
# ---- Dům tvůrce: Solidarity 312 (konec ulice u Na Výsluní)
pA=np.array(shot2w('s31',545,598));pB=np.array(shot2w('s31',750,515));d=(pB-pA)/np.linalg.norm(pB-pA);nrm=np.array([-d[1],d[0]])
if nrm[1]<0: nrm=-nrm   # jižní strana
lab312=np.array(shot2w('s31',728,540))
t=np.dot(lab312-pA,d);road_pt=pA+d*min(t,np.linalg.norm(pB-pA)-18)
O=road_pt+nrm*5.5
HOME={'ox':float(O[0]),'oz':float(O[1]),'dx':float(d[0]),'dz':float(d[1]),'nx':float(nrm[0]),'nz':float(nrm[1])}
cxh=O+nrm*23
uu=(XX-O[0])*d[0]+(ZZ-O[1])*d[1];vv=(XX-O[0])*nrm[0]+(ZZ-O[1])*nrm[1]
inP=(np.abs(uu)<30)&(vv>-2)&(vv<50)
HY=float(np.max(Hh[(np.abs(uu)<27)&(vv>0)&(vv<47)]))+0.1;HOME['y']=HY
ee=np.minimum.reduce([30-np.abs(uu),vv+2,50-vv]);bb=np.clip((ee+14)/14,0,1)
Hc=np.where(ee>-14,Hc*(1-bb)+HY*bb,Hc)
def hfun(x,z):
    fx=(x-X0)/CELL;fz=(z-Z0)/CELL;ix=int(min(max(fx,0),Hc.shape[1]-2));iz=int(min(max(fz,0),Hc.shape[0]-2));tx=min(max(fx-ix,0),1);tz=min(max(fz-iz,0),1)
    return (Hc[iz,ix]*(1-tx)+Hc[iz,ix+1]*tx)*(1-tz)+(Hc[iz+1,ix]*(1-tx)+Hc[iz+1,ix+1]*tx)*tz
RLp=TR.resample(TR.loop(TR.RAL['cx'],TR.RAL['cz'],TR.RAL['rx'],TR.RAL['rz'],35),4,True);RLy=TR.profile(RLp,hfun,15,True)
TR.carve(Hc,XX,ZZ,RLp,RLy,4.0,10,CELL)
MDp=TR.resample(TR.loop(TR.MUD['cx'],TR.MUD['cz'],TR.MUD['rx'],TR.MUD['rz'],12),4,True);MDy=TR.profile(MDp,hfun,25,True)-0.4
TR.carve(Hc,XX,ZZ,MDp,MDy,5.0,8,CELL)
TPp=TR.trial_path(hfun,0);TPy=TR.profile(TPp,hfun,7,False)
TR.carve(Hc,XX,ZZ,TPp,TPy,3.0,9,CELL)
PK=[TR.MT['x'],TR.MT['z']];PKy=float(hfun(*PK))
# vyhlídka – plošina na vrcholu
dd=np.hypot(XX-PK[0],ZZ-PK[1]);wpk=np.clip(1-(dd-16)/14,0,1);Hc=np.where(dd<30,Hc*(1-wpk)+PKy*wpk,Hc)
print('peak',PKy,'trial len',len(TPp)*4)
json.dump({'rally':np.c_[RLp,RLy].round(1).tolist(),'mud':np.c_[MDp,MDy].round(1).tolist(),'trial':np.c_[TPp,TPy].round(1).tolist(),'peak':[PK[0],PK[1],PKy]},open('tracks.json','w'))
# ---- polňačky a offroad cesty
from scipy.spatial import cKDTree as _KD
Cm=np.load('C.npy');townm=(Cm!=255)&(Cm!=11);townm=cv2.dilate(townm.astype(np.uint8),np.ones((31,31),np.uint8))>0
KRv=_KD(np.array(json.load(open('river.json'))['pts']))
KTr=_KD(np.r_[RLp,MDp,TPp])
def okfarm(x,z):
    mx,my=w2mos(x,z);mx=int(mx);my=int(my)
    if 0<=my<townm.shape[0] and 0<=mx<townm.shape[1] and townm[my,mx]: return False
    if KRv.query((x,z))[0]<28: return False
    if math.hypot(x-TR.MT['x'],z-TR.MT['z'])<TR.MT['R']*0.92: return False
    if AIR['x']-360<x<AIR['x']+110 and AIR['z']-AIR['L']/2-100<z<AIR['z']+AIR['L']/2+100: return False
    if KTr.query((x,z))[0]<10: return False
    return True
rg2=np.random.default_rng(17)
FT=TR.farm_tracks(okfarm,X0,X1,Z0,Z1,rg2)
# offroad trasy: pod Broumovkou, lesy na severozápadě, východní svahy
mtR=TR.MT['R']*1.02;arc=[(TR.MT['x']+math.cos(a)*mtR*(1+.05*math.sin(a*7)),TR.MT['z']+math.sin(a)*mtR*(1+.05*math.sin(a*7))) for a in np.linspace(math.radians(-60),math.radians(95),120)]
arc=[p for p in arc if X0+10<p[0]<X1-10 and Z0+10<p[1]<Z1-10]
OFF=[('o',arc),('o',TR.wiggle((-1300,-1040),(-650,-1230),45,2.2,rg2)),('o',TR.wiggle((-650,-1230),(-120,-1180),35,1.6,rg2)),
     ('o',TR.wiggle((AIR['x']+40,AIR['z']+AIR['L']/2+90),(1690,1150),55,2.0,rg2)),('o',TR.wiggle((1690,-1150),(AIR['x']+90,AIR['z']-AIR['L']/2-90),40,1.5,rg2))]
json.dump({'tracks':[[t,[[round(float(x),1),round(float(z),1)] for x,z in p]] for t,p in FT+OFF]},open('farm.json','w'))
print('polňaček',len(FT),'offroad',len(OFF))
print('air y',AY,'home',HOME)
hmin=float(Hc.min());Q=np.round((Hc-hmin)*10).astype(np.uint16)
json.dump({'hmin':hmin,'nx':len(gx),'nz':len(gz),'cell':CELL,'x0':X0,'z0':Z0},open('hgrid.json','w'))
open('hgrid.b64','w').write(base64.b64encode(Q.tobytes()).decode())
np.save('Hc.npy',Hc)
json.dump({'air':AIR,'home':HOME},open('sites.json','w'))
# ---- textura terénu 4096 x ...
TW=4096;TH=int(round(TW*(Z1-Z0)/(X1-X0)));tpm=TW/(X1-X0)
u=np.arange(TW);v=np.arange(TH)
UX=X0+(u+.5)/tpm;VZ=Z0+(v+.5)/tpm
UU,VV=np.meshgrid(UX,VZ)
TX,TY=w2mos(UU,VV);TX=TX.astype(np.float32);TY=TY.astype(np.float32)
# barvy tříd v mozaice
pal={1:(96,98,102),2:(84,86,90),3:(66,118,150),4:(108,150,80),5:(150,150,148),6:(150,150,148),7:(150,150,148),8:(198,188,172),9:(178,176,170),10:(168,186,124),11:(0,0,0)}
col=np.zeros((H0,W0,3),np.float32)
for kk,c in pal.items(): col[C==kk]=c
# chodníky v zástavbě
built=np.isin(C,[5,6,7,8,9,10]).astype(np.uint8)
side=(cv2.dilate(road,np.ones((5,5),np.uint8))>0)&(road==0)&(cv2.dilate(built,np.ones((9,9),np.uint8))>0)&~np.isin(C,[3])
col[side]=(186,184,178)
col[road>0]=(96,98,102);col[main>0]=(84,86,90)
fieldmask=((C==11)|(C==255)).astype(np.float32)
colT=cv2.remap(col,TX,TY,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=(0,0,0))
fmT=cv2.remap(fieldmask,TX,TY,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=1)
# pole – políčka (otočená mřížka) + lesy
ang=math.radians(14);ru=UU*math.cos(ang)+VV*math.sin(ang);rv=-UU*math.sin(ang)+VV*math.cos(ang)
fi=np.floor(ru/170).astype(np.int64);fj=np.floor(rv/(95+0*ru)).astype(np.int64)
hsh=((fi*73856093)^(fj*19349663))&0xffff
FP=np.array([(150,172,92),(168,180,102),(186,178,112),(138,160,82),(176,166,106),(124,150,76),(160,176,96),(194,186,126)],np.float32)
fields=FP[hsh%8]
# lesy: nízkofrekvenční šum mimo město
nz=cv2.resize(rng.random((26,36)).astype(np.float32),(TW,TH),interpolation=cv2.INTER_CUBIC)
distc=np.hypot(UU/1150,VV/760)
forest=(nz>0.7)&(distc>1.12)
fields[forest]=(72,104,58)
fields*= (0.93+0.14*cv2.resize(rng.random((TH//8,TW//8)).astype(np.float32),(TW,TH),interpolation=cv2.INTER_LINEAR))[...,None]
tex=colT*(1-fmT[...,None])+fields*fmT[...,None]
# hora: les na svazích, skály nahoře, louka na vrcholu
rm=np.hypot(UU-TR.MT['x'],VV-TR.MT['z'])/TR.MT['R']
nz2=cv2.resize(np.random.default_rng(5).random((60,80)).astype(np.float32),(TW,TH),interpolation=cv2.INTER_CUBIC)
mz=(rm<0.97)&(fmT>0.5)
tex[mz&(rm>0.22)]=tex[mz&(rm>0.22)]*0.2+np.array([60,90,50],np.float32)*0.8
rock=(rm<0.30)&(rm>0.06)&((nz2>0.52)|(rm<0.16));tex[rock]=np.array([132,127,118],np.float32)*(0.82+0.3*rng.random(rock.sum()))[:,None]
mead=(rm<0.22)&~rock&(fmT>0.5);tex[mead]=np.array([122,146,82],np.float32)*(0.9+0.2*rng.random(mead.sum()))[:,None]
tex[rm<=0.06]=(126,150,84)
TJ=json.load(open('tracks.json'))
def paintpath(P,half,col,var=0.1):
    P=np.array(P)[:,:2];pts=((P-[X0,Z0])*tpm).astype(np.int32)
    img=np.zeros((TH,TW),np.uint8);cv2.polylines(img,[pts.reshape(-1,1,2)],False,255,max(1,int(half*2*tpm)),cv2.LINE_AA)
    a=(img.astype(np.float32)/255)[...,None];c=np.array(col,np.float32)*(1-var/2+var*rng.random((TH,TW)).astype(np.float32))[...,None] if False else np.array(col,np.float32)
    return a,c
for P,half,col in [(TJ['rally'],3.6,(176,156,118)),(TJ['trial'],2.6,(132,112,88))]:
    a,c=paintpath(P+[P[0]] if P is TJ['rally'] else P,half,col);tex[:]=tex*(1-a)+c*a
# bahenní trasa: tmavé bahno, koleje, louže
a,c=paintpath(TJ['mud']+[TJ['mud'][0]],4.8,(92,72,52));tex[:]=tex*(1-a)+c*a
for i in range(0,len(TJ['mud']),9):
    x,z,_=TJ['mud'][i];cx_=int((x-X0)*tpm);cz_=int((z-Z0)*tpm)
    if rng.random()<0.55: cv2.ellipse(tex,(cx_,cz_),(int(2+rng.random()*4),int(2+rng.random()*3)),float(rng.random()*180),0,360,(96,118,128),-1,cv2.LINE_AA)
# řeka: koryto po celé délce (tmavá voda, štěrkové břehy)
RVJ=json.load(open('river.json'));RP=np.array(RVJ['pts']);RW=np.array(RVJ['hw'])
for i in range(len(RP)-1):
    a_=((RP[i]-[X0,Z0])*tpm).astype(int);b_=((RP[i+1]-[X0,Z0])*tpm).astype(int)
    cv2.line(tex,tuple(a_),tuple(b_),(150,140,118),int((RW[i]*2+5)*tpm),cv2.LINE_AA)
for i in range(len(RP)-1):
    a_=((RP[i]-[X0,Z0])*tpm).astype(int);b_=((RP[i+1]-[X0,Z0])*tpm).astype(int)
    cv2.line(tex,tuple(a_),tuple(b_),(58,92,104),int(RW[i]*2*tpm),cv2.LINE_AA)
FJ=json.load(open('farm.json'))
for t,P in FJ['tracks']:
    pts=((np.array(P)-[X0,Z0])*tpm).astype(np.int32).reshape(-1,1,2)
    if t=='p':
        cv2.polylines(tex,[pts],False,(170,150,112),int(4.2*tpm),cv2.LINE_AA);cv2.polylines(tex,[pts],False,(126,146,84),max(1,int(1.1*tpm)),cv2.LINE_AA)
    else:
        cv2.polylines(tex,[pts],False,(108,88,64),int(4.6*tpm),cv2.LINE_AA)
        for q in P[::7]:
            if rng.random()<.4: cv2.ellipse(tex,(int((q[0]-X0)*tpm),int((q[1]-Z0)*tpm)),(int(2+rng.random()*3),int(1+rng.random()*2)),float(rng.random()*180),0,360,(92,110,116),-1,cv2.LINE_AA)
# letiště do textury
def rect(x0,x1,z0,z1,c):
    i0=int((x0-X0)*tpm);i1=int((x1-X0)*tpm);j0=int((z0-Z0)*tpm);j1=int((z1-Z0)*tpm);tex[j0:j1,i0:i1]=c
A=AIR;rect(A['x']-330,A['x']+80,A['z']-A['L']/2-60,A['z']+A['L']/2+60,(150,174,100))
rect(A['x']-A['W']/2,A['x']+A['W']/2,A['z']-A['L']/2,A['z']+A['L']/2,(70,72,76))
for zz in np.arange(A['z']-A['L']/2+40,A['z']+A['L']/2-40,36): rect(A['x']-.6,A['x']+.6,zz,zz+18,(235,235,235))
for e2 in(-1,1): 
    for s2 in range(-6,7,2): rect(A['x']+s2*2-0.8,A['x']+s2*2+0.8,A['z']+e2*(A['L']/2-8)-14*(e2>0),A['z']+e2*(A['L']/2-8)+14*(e2<0),(235,235,235))
rect(A['x']-104,A['x']-86,A['z']-A['L']/2+60,A['z']+A['L']/2-60,(84,86,90))
for kz in(-420,-140,140,420): rect(A['x']-95,A['x']-15,A['z']+kz-7,A['z']+kz+7,(84,86,90))
rect(A['x']-250,A['x']-100,A['z']-130,A['z']+170,(104,106,110))
# jemný šum
tex*= (0.96+0.08*rng.random((TH,TW)).astype(np.float32))[...,None]
tex=np.clip(tex,0,255).astype(np.uint8)
cv2.imwrite("ground.jpg",tex[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,82])
cv2.imwrite("ground_small.jpg",cv2.resize(tex[...,::-1],None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA))
print(TW,TH)
