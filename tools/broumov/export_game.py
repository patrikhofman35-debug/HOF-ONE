import json,math,base64,numpy as np,cv2,gsites
D=json.load(open('game_data.json'));HG=json.load(open('hgrid.json'));Hc=np.load('Hc.npy').copy()
x0,z0,cell=HG['x0'],HG['z0'],HG['cell'];nz,nx=Hc.shape
XX,ZZ=np.meshgrid(x0+np.arange(nx)*cell,z0+np.arange(nz)*cell)
def hs(x,z):
    fx=min(max((x-x0)/cell,0),nx-1.001);fz=min(max((z-z0)/cell,0),nz-1.001);ix=int(fx);iz=int(fz);tx=fx-ix;tz=fz-iz
    return (Hc[iz,ix]*(1-tx)+Hc[iz,ix+1]*tx)*(1-tz)+(Hc[iz+1,ix]*(1-tx)+Hc[iz+1,ix+1]*tx)*tz
def flatten(a0,b0,a1,b1,y,blend=12):
    e=np.minimum.reduce([XX-a0,a1-XX,ZZ-b0,b1-ZZ]);w=np.clip((e+blend)/blend,0,1);w=w*w*(3-2*w)
    global Hc;Hc=Hc*(1-w)+y*w
G=gsites.GA
sites=[(G['x']-3,G['z']-3,G['x']+G['L']+10,G['z']+G['W']+3)]+[(b['lot']['x0'],b['lot']['z0'],b['lot']['x1'],b['lot']['z1']) for b in gsites.DRV]
ys={}
for i,(a0,b0,a1,b1) in enumerate(sites):
    y=float(np.mean([hs(a,b) for a in np.linspace(a0,a1,6) for b in np.linspace(b0,b1,6)]));ys[i]=y;flatten(a0-6,b0-6,a1+6,b1+6,y)
A=D['air'];flatten(A['x']-300,A['z']-200,A['x']-92,A['z']+190,A['y'],blend=14);flatten(A['x']-110,A['z']-A['L']/2,A['x']-88,A['z']+A['L']/2,A['y'],blend=8)
G['y']=round(ys[0],2)
for i,b in enumerate(gsites.DRV): b['y']=round(ys[i+1],2)
hmin=float(Hc.min());Q=np.round((Hc-hmin)*10).astype(np.uint16)
img=cv2.imread('ground.jpg');Hh,Ww=img.shape[:2]
# odstraněné budovy (místa pro herní stavby): trávník místo šedi z mapy
rng=np.random.default_rng(3)
for (a0,b0,a1,b1) in gsites.excl():
    i0=int((a0+1750)/3500*Ww);i1=int((a1+1750)/3500*Ww);j0=int((b0+1300)/2600*Hh);j1=int((b1+1300)/2600*Hh)
    blk=np.zeros((j1-j0,i1-i0,3),np.float32);blk[...]=(70,132,96);blk+=rng.normal(0,7,blk.shape);img[j0:j1,i0:i1]=np.clip(blk,0,255).astype(np.uint8)
img=cv2.resize(img,(1750,1300),interpolation=cv2.INTER_AREA)
# centrum: barvy terénu podle mapy z19 (ulice, dvory, parky, náměstí) – odstíny převzaté z okolní mapy, okraj plynule prolnutý (žádný obdélník)
_m19=cv2.imread('z19/mos19.png');_J19=json.load(open('z19/mos19.json'))
img0=img.copy();CL=np.full((1300,1750),-1,np.int8);WF=np.zeros((1300,1750),np.float32)
RX0,RX1=_J19['X0']+2,_J19['X0']+_J19['W']*_J19['R']-2;RZ0,RZ1=_J19['Z0']+2,_J19['Z0']+_J19['H']*_J19['R']-2
for jj in range(1300):
    z=-1300+(jj+.5)*2
    if not(RZ0<z<RZ1): continue
    for ii in range(1750):
        x=-1750+(ii+.5)*2
        if not(RX0<x<RX1): continue
        u=int((x-_J19['X0'])/_J19['R']);v=int((z-_J19['Z0'])/_J19['R']);c=_m19[v-3:v+4,u-3:u+4].reshape(-1,3).astype(int)
        b,g,r=np.median(c,0)
        if b==0 and g==0: continue
        if r>=244 and g>=244 and b>=244 or (r>=238 and g>=222 and b<=160): k=0
        elif g>r+10 and g>b+20: k=1
        elif b>r+8: k=2
        elif abs(r-g)<10 and abs(g-b)<14 and r<235: k=3
        elif r-b>20 and r<232: k=4
        else: k=5
        CL[jj,ii]=k;e=min(x-RX0,RX1-x,z-RZ0,RZ1-z);t=min(1.0,max(0.0,e/36.0));WF[jj,ii]=t*t*(3-2*t)
PAL={}
for k in range(6):
    m=CL==k
    if m.sum()>50: PAL[k]=np.median(img0[m].reshape(-1,3),0)
REC=img0.astype(np.float32).copy()
for k,c in PAL.items(): REC[CL==k]=c
img=np.clip(img0*(1-WF[...,None])+REC*WF[...,None],0,255).astype(np.uint8)
print('z19 paleta',{k:[int(v) for v in c] for k,c in PAL.items()})
import deroad;img=deroad.deroad(img)   # silnice z podkladu pryč – ve hře je kreslí síť silnic (roadnet.js)
cv2.imwrite('/home/claude/hof-one/maps/broumov-ground.jpg',img,[cv2.IMWRITE_JPEG_QUALITY,82])
D['ga']=G;D['drv']=gsites.DRV
D['hgrid']={'x0':x0,'z0':z0,'cell':cell,'nx':int(nx),'nz':int(nz),'hmin':round(hmin,2),'b64':base64.b64encode(Q.tobytes()).decode()}
D['tex']={'x0':-1750,'x1':1750,'z0':-1300,'z1':1300}
D.pop('hg',None)
PZ=json.load(open('plazas.json'));POI={p[0]:p[1] for p in D['poi']}
cen=[(POI['Mírové náměstí'],120),(POI['Malé náměstí'],70),(POI['Barvířské náměstí'],55)]
def keepP(P):
    xs=P[0::2];zs=P[1::2];cx=sum(xs)/len(xs);cz=sum(zs)/len(zs)
    return any(math.hypot(cx-c[0],cz-c[1])<r for c,r in cen)
SQJ=json.load(open('square.json'));MQ=SQJ['mir'];D['mirq']=MQ;D['malq']=SQJ['mal']
def inq(x,z,Q,m=0.0):
    n=len(Q)//2;s=None
    for i in range(n):
        ax,az,bx,bz=Q[2*i],Q[2*i+1],Q[2*((i+1)%n)],Q[2*((i+1)%n)+1];c=(bx-ax)*(z-az)-(bz-az)*(x-ax)
        L=math.hypot(bx-ax,bz-az);d=c/L
        if s is None: s=1 if d>0 else -1
        if d*s< m: return False
    return True
PZ=[P for P in PZ if not inq(sum(P[0::2])/len(P[0::2]),sum(P[1::2])/len(P[1::2]),MQ)]
# silnice přes vyvýšenou pěší plochu Mírového náměstí rozdělit (uvnitř se nejezdí)
NR=[]
for r in D['roads']:
    p=r[3];run=[]
    for i in range(0,len(p),3):
        if inq(p[i],p[i+1],MQ,-1.0) or inq(p[i],p[i+1],SQJ['mal'],-0.5):
            if len(run)>=6: NR.append(r[:3]+[run]+r[4:])
            run=[]
        else: run+=p[i:i+3]
    if len(run)>=6: NR.append(r[:3]+[run]+r[4:])
print('silnice',len(D['roads']),'->',len(NR));D['roads']=NR
D['plaza']=[P for P in PZ if keepP(P)];
import roadfit
for r in D['roads']:
    p=r[3];o=[]
    for i in range(0,len(p)-3,3):
        x0_,z0_,y0_,x1_,z1_,y1_=p[i:i+6];n=max(1,int(math.ceil(math.hypot(x1_-x0_,z1_-z0_)/3.0)))
        for k in range(n): t=k/n;o+=[round(x0_+(x1_-x0_)*t,1),round(z0_+(z1_-z0_)*t,1),round(y0_+(y1_-y0_)*t,2)]
    o+=p[-3:];r[3]=o
nb,nn=roadfit.clip_buildings(D);st,_=roadfit.fit(D);print('domy oříznuté',nb,'->',nn,'kusů;',st)
D['mir']=POI['Mírové náměstí'];import z19apply;D=z19apply.apply(D,hs,D.get('mirq'))
D['garden']=json.load(open('garden.json'))
TJ=json.load(open('tracks.json'));D['tracks']={'rally':TJ['rally'],'mud':TJ['mud'],'trial':TJ['trial'],'peak':TJ['peak']}
import sys;sys.path.insert(0,'.');from fr import shot2w
D['mal']=POI['Malé náměstí'];D['mir']=POI['Mírové náměstí']
json.dump(D,open('/home/claude/bro2/broumov_base.json','w'),separators=(',',':'))
import postfix;print('postfix',postfix.run(D))
json.dump(D,open('/home/claude/hof-one/maps/broumov.json','w'),separators=(',',':'))
print('GA y',G['y'],[b['y'] for b in gsites.DRV])
