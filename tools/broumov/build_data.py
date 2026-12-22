import json,math,base64,sys,os,numpy as np
GAME=os.environ.get('GAME')=='1'
sys.path.insert(0,'/home/claude/bro2');from fr import *
V=json.load(open('vec.json'));HG=json.load(open('hgrid.json'));SI=json.load(open('sites.json'))
Hc=np.load('Hc.npy')
def hs(x,z):
    fx=(x-HG['x0'])/HG['cell'];fz=(z-HG['z0'])/HG['cell']
    fx=min(max(fx,0),HG['nx']-1.001);fz=min(max(fz,0),HG['nz']-1.001);ix=int(fx);iz=int(fz);tx=fx-ix;tz=fz-iz
    return (Hc[iz,ix]*(1-tx)+Hc[iz,ix+1]*tx)*(1-tz)+(Hc[iz+1,ix]*(1-tx)+Hc[iz+1,ix+1]*tx)*tz
H=SI['home'];A=SI['air']
TJ=json.load(open('tracks.json'))
def rectsite(cx,cz,ux,uz,L,W):
    n=(-uz,ux)
    if n[1]<0: n=(-n[0],-n[1])
    return {'cx':cx,'cz':cz,'ux':ux,'uz':uz,'nx':n[0],'nz':n[1],'L':L,'W':W}
HUB=rectsite(259.6,157.8,0.962,-0.274,50,40)
PRK=rectsite(-114.0,198.0,0.975,0.223,38,28)
import gsites
EXCL=gsites.excl() if GAME else []
def inexcl(b):
    xs=[p[0] for p in b['p']];zs=[p[1] for p in b['p']]
    return any(min(xs)<r[2] and max(xs)>r[0] and min(zs)<r[3] and max(zs)>r[1] for r in EXCL)
def insite(S,x,z,m=3):
    if GAME: return False
    dx=x-S['cx'];dz=z-S['cz'];return abs(dx*S['ux']+dz*S['uz'])<S['L']/2+m and abs(dx*S['nx']+dz*S['nz'])<S['W']/2+m
for S in(HUB,PRK):
    ys=[];import itertools
    for a,b in itertools.product((-1,0,1),(-1,0,1)):
        x=S['cx']+S['ux']*a*S['L']/2+S['nx']*b*S['W']/2;z=S['cz']+S['uz']*a*S['L']/2+S['nz']*b*S['W']/2;ys.append(0)

def inhome(x,z):
    u=(x-H['ox'])*H['dx']+(z-H['oz'])*H['dz'];v=(x-H['ox'])*H['nx']+(z-H['oz'])*H['nz'];return abs(u)<31 and -3<v<51
def hsh(*a):
    h=0
    for v in a: h=(h*1000003+int(v*10))&0xffffffff
    return h
MON=shot2w('s00',868,500)
out=[]
WALL_OLD=[0xe9c98a,0xd9a49b,0xa9c3d6,0xe8dcc4,0xc7d6a6,0xf0bd8e,0xe6e0d2,0xd6c3df,0xf2e3b5]
WALL=[0xefeae0,0xe7d9b8,0xdcdfe2,0xecd6c8,0xd8e2cc,0xf3e9cb,0xe2e2dc,0xcfd5da]
ROOF=[0x9c4632,0xa8533a,0x8a3d2c,0x6e4a3c,0x5a5e63,0x7b3a2d]
for b in V['blds']:
    cx,cz=b['c']
    if inhome(cx,cz) or insite(HUB,cx,cz) or insite(PRK,cx,cz) or (GAME and inexcl(b)): continue
    if abs(cx-A['x'])<360 and abs(cz-A['z'])<650: continue
    hh=hsh(cx,cz);r=(hh%1000)/1000
    a=b['a'];t=b['t'];old=b['old']<300
    ys=[hs(x,z) for x,z in b['p']];g0=min(ys);g1=max(ys);gm=sum(ys)/len(ys)
    mon=math.hypot(cx-MON[0],cz-MON[1])<75
    if t==7:   # šedá – průmysl/garáže
        h=3.0 if a<110 else 7+3*r; rt=0; rh=0; wc=[0xc9c8c3,0xbfc3c6,0xd4cdbf,0xb8bcbf][hh%4]; rc=0x7d8389
    elif t==6: # veřejné
        h=(19 if mon else 11+4*r); rt=2; rh=min(6.0,2+0.5*b['mdt']); wc=[0xefe6d1,0xe9dfc8,0xf2ece0][hh%3]; rc=[0x8a3d2c,0x5a5e63,0x6e4a3c][hh%3]
    else:
        if old: h=9+4*r; wc=WALL_OLD[hh%len(WALL_OLD)]; rc=ROOF[hh%3]
        elif a<170: h=5+2*r; wc=WALL[hh%len(WALL)]; rc=ROOF[hh%len(ROOF)]
        elif a<750: h=7.5+3.5*r; wc=WALL[hh%len(WALL)]; rc=ROOF[hh%len(ROOF)]
        else: h=13+4*r; wc=WALL[hh%len(WALL)]; rc=0x7d8389
        if a>=750 and not old: rt=0; rh=0
        elif b['rq']>0.8 and a<900 and not b['h']: rt=1; rh=min(4.5,0.45*min(b['rect'][2],b['rect'][3]))
        else: rt=2; rh=min(4.0,1.2+0.4*b['mdt'])
    yb=g0-1.5; yt=gm+h
    cx_,cz_,w_,h_,an_=b['rect'];th=math.radians(an_);bb=math.cos(th)*.5;aa=math.sin(th)*.5
    p0=(cx_-aa*h_-bb*w_,cz_+bb*h_-aa*w_);p1=(cx_+aa*h_-bb*w_,cz_-bb*h_-aa*w_);p2=(2*cx_-p0[0],2*cz_-p0[1]);p3=(2*cx_-p1[0],2*cz_-p1[1])
    rc_=[round(v,1) for q in (p0,p1,p2,p3) for v in q]
    pts=[round(v,1) for q in b['p'] for v in q]
    out.append([t,rt,round(yb,1),round(yt,1),round(rh,1),wc,rc,round(min(1.6,0.3*b['mdt']),2),rc_,pts,[[round(v,1) for q in hh_ for v in q] for hh_ in b['h']]])
# voda s hladinou
from scipy.ndimage import gaussian_filter
wat=[]
for w in V['water']:
    p=w['p']
    if len(p)<3: continue
    ys=[hs(x,z) for x,z in p]
    if w['river']: lv=[y+1.0 for y in ys]
    else: lv=[min(ys)+1.0]*len(ys)
    wat.append([1 if w['river'] else 0,[round(v,1) for q in p for v in q],[round(v,2) for v in lv]])
trees=[[round(x,1),round(z,1)] for x,z in V['trees'] if not inhome(x,z)]
def P(s,ix,iy): x,z=shot2w(s,ix,iy);return [round(x,1),round(z,1)]
poi=[['Benediktinský klášter',P('s00',868,489),'Barokní klášter benediktinů (přestavba K. I. Dientzenhofer, 1726–48) na nejvyšším místě skalního ostrohu nad Stěnavou.'],
 ['Kostel sv. Vojtěcha',P('s00',870,536),'Klášterní kostel, barokní jednolodní stavba s bohatými freskami; uvnitř kopie Turínského plátna.'],
 ['Muzeum Broumovska',P('s00',800,540),''],
 ['Mírové náměstí',P('s11',368,268),'Hlavní náměstí s barokním Mariánským sloupem od J. Brokoffa (1706). Návrh: start lobby a cíl městských závodů.'],
 ['Kostel sv. Petra a Pavla',P('s11',238,256),'Kostel na Kostelním náměstí.'],
 ['Malé náměstí',P('s11',493,440),''],
 ['Kostel sv. Václava',P('s11',516,512),''],
 ['Penny Market',P('s11',427,500),'Supermarket U Dolní brány.'],
 ['Schrollův park',P('s00',697,322),''],['Klášterní zahrada',P('s00',810,312),''],['Sokolovna',P('s00',583,455),''],['Městský úřad',P('s00',598,352),''],
 ['Barvířské náměstí',P('s01',670,570),''],['Kostel sv. Ducha',P('s11',484,650),''],['Nemocnice',P('s20',875,400),''],
 ['Dřevěný kostel Panny Marie',P('s20',802,578),'Dřevěný hřbitovní kostel – jeden z nejstarších dřevěných kostelů ve střední Evropě.'],
 ['Nádraží Broumov',P('s21',888,440),''],['Autobusové nádraží',P('s21',860,328),''],['Park Alejka',P('s11',218,380),''],['Fotbalové hřiště',P('s20',145,198),''],['Masarykova ZŠ',P('s00',645,160),'']]
st=[['třída Masarykova','s00',410,215],['Pivovarská','s00',655,430],['U Horní brány','s00',650,462],['Klášterní','s00',765,445],['Generála Svobody','s00',740,510],['Stanislava Opočenského','s00',672,555],['Lipová','s00',703,553],['Střelnická','s00',560,620],['Nad Potokem','s00',430,480],['Pod Strání','s00',370,470],['Komenského','s00',680,170],['K Ráji','s00',575,140],['Kasárenská','s00',838,625],['Růžová','s00',860,605],['Na Příkopech','s00',958,600],['Sladovnická','s00',1003,637],['třída Soukenická','s00',980,135],['Prokopa Holého','s00',1045,415],['Husova','s01',840,467],['Havlíčkova','s01',800,195],
 ['Branka','s11',490,297],['Krátká','s11',508,355],['Obránců míru','s11',465,350],['Protifašistických bojovníků','s11',400,385],['Máchova','s11',330,370],['Na Hradbách','s11',548,400],['Dělnické domy','s11',618,487],['Kostelní','s11',505,500],['U Dolní brány','s11',495,598],['Přadlácká','s11',700,625],['Lidická','s11',925,637],['třída Osvobození','s11',1020,450],['Vančurova','s11',210,590],['Tyršova','s11',680,440],['Žižkova','s11',595,612],
 ['Jiráskova','s20',435,168],['U Jeslí','s20',377,240],['Provaznická','s20',470,260],['Zahradní','s20',620,315],['Na Kamenici','s20',680,305],['Nad Úvozem','s20',720,340],['Sadová','s20',700,445],['Smetanova','s20',812,340],['U Vodojemu','s20',400,380],['Hesselova','s20',145,370],['Větrná','s20',490,488],['Hvězdecká','s20',100,140],['Rybářská','s20',170,262],['Šaldova','s20',300,140],
 ['Dvořákova','s21',680,350],['Nádražní','s21',850,300],['Kladská','s21',1030,410],['Odborářská','s31',660,470],['Solidarity','s31',610,572],['Na Výsluní','s31',718,440],['Polákovy domy','s31',850,240]]
streets=[[n,P(s,ix,iy)] for n,s,ix,iy in st]
game=[['Race Hub',[259.6,157.8],'Výběr závodů kariéry – hala u Lidické (vedle třídy Osvobození).'],
 ['Dílna',P('s21',790,445),'Dílna jak v GTA v areálu u Nádražní.'],
 ['Autosalon',P('s31',380,505),'Autosalon se 3 auty na točnách u Lidické / Kladské.'],
 ['Parkovací dům · sraz',[-114.0,198.0],'Parkovací dům (4 patra + střecha) se srazem na střeše, u Přadlácké vedle Stěnavy.'],
 ['Brod – Liščí potok',P('s11',290,478),'Brod přes Liščí potok v parku Alejka.'],
 ['Čtvrtka (402 m)',P('s11',1018,330),'Rovná třída Osvobození – start na severu, cíl po 402 m.']]
lm={'tower_vojtech':[*P('s00',838,540)],'church_vojtech_e':[*P('s00',905,540)],'col':[*P('s11',372,262)],'fountain':[*P('s11',384,282)],
 'petr':[*P('s11',224,258)],'vaclav':[*P('s11',516,505)],'duch':[*P('s11',484,642)],'wood':[*P('s20',802,568)],'immac':[*P('s01',660,312)],
 'drag0':P('s11',1030,135),'drag1':P('s11',1004,610)}
for k,v in lm.items():
    if len(v)==2: lm[k]=[v[0],v[1],round(hs(*v),1)]
for S in(HUB,PRK):
    pts=[(S['cx']+S['ux']*a*S['L']/2+S['nx']*b*S['W']/2,S['cz']+S['uz']*a*S['L']/2+S['nz']*b*S['W']/2) for a in(-1,0,1) for b in(-1,0,1)]
    hh=[hs(x,z) for x,z in pts];S['y']=round(float(np.mean(hh)),2);S['y0']=round(float(min(hh)),2)
# silnice: zhustit, výšky, mosty
riv=np.load('riv.npy');wm=np.load('wm.npy')
def onwater(x,z):
    mx,my=w2mos(x,z);mx=int(mx);my=int(my)
    return 0<=my<wm.shape[0] and 0<=mx<wm.shape[1] and wm[max(0,my-1):my+2,max(0,mx-1):mx+2].any()
RV=json.load(open('river.json'));RVP=np.array(RV['pts']);RVW=np.array(RV['hw']);RVL=np.array(RV['lv'])
from scipy.spatial import cKDTree
KRV=cKDTree(RVP)
def rivd(x,z):
    d,i=KRV.query((x,z));return d,i
RD=json.load(open('roads.json'));roads=[];bridges=[]
# příjezd k parkovacímu domu z Přadlácké
fc=(PRK['cx']+PRK['nx']*(PRK['W']/2-1),PRK['cz']+PRK['nz']*(PRK['W']/2-1))
best=None
for r in RD:
    if not r['m']: continue
    for q in r['p']:
        d=math.hypot(q[0]-fc[0],q[1]-fc[1])
        if best is None or d<best[0]: best=(d,q)
rp_=best[1]
if not GAME: RD.append({'p':[list(fc),[fc[0]+(rp_[0]-fc[0])*.5+PRK['nx']*2,fc[1]+(rp_[1]-fc[1])*.5+PRK['nz']*2],list(rp_)],'w':7.0,'m':False,'b':True})
else:
    G_=gsites.GA;ex=G_['x']+G_['L'];ez=G_['z']+17
    bb=None
    for r in RD:
        if not r['m']: continue
        for q in r['p']:
            if q[1]>ez+10 and abs(q[0]-(ex+9))<25:
                d=abs(q[0]-(ex+9))+abs(q[1]-ez)*0.1
                if bb is None or d<bb[0]: bb=(d,q)
    gq=bb[1];gsites.GA_ROAD=gq
    RD.append({'p':[[ex+1,ez],[ex+9,ez],[ex+9,ez+(gq[1]-ez)*.5],[gq[0],gq[1]]],'w':7.0,'m':False,'b':True,'dw':1})
    for b_ in gsites.DRV:
        L=b_['lot'];dz=L['z1'] if b_['flip'] else L['z0'];rx,rz=b_['road']
        RD.append({'p':[[b_['cx'],dz-(1.2 if b_['flip'] else -1.2)],[(b_['cx']+rx)/2,(dz+rz)/2],[rx,rz]],'w':8.0,'m':False,'b':False,'dw':1})
DRIVE=[fc,rp_]
# přístupová silnice na letiště (od konce Lidické)
tgt=shot2w('s31',1190,95);bestE=None
for r in RD:
    for q in (r['p'][0],r['p'][-1]):
        d=math.hypot(q[0]-tgt[0],q[1]-tgt[1])
        if bestE is None or d<bestE[0]: bestE=(d,q)
e0=bestE[1];ap=(A['x']-250,A['z']+60)
mid=((e0[0]+ap[0])/2,(e0[1]+ap[1])/2+40)
pp=[];
for t in np.linspace(0,1,40):
    x=(1-t)**2*e0[0]+2*(1-t)*t*mid[0]+t*t*ap[0];z=(1-t)**2*e0[1]+2*(1-t)*t*mid[1]+t*t*ap[1];pp.append([x,z])
RD.append({'p':pp,'w':7.5,'m':False,'b':False})
for r in RD:
    P=np.array(r['p']);d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
    if d[-1]<2: continue
    n=max(2,int(d[-1]/4)+1);ss=np.linspace(0,d[-1],n);X=np.interp(ss,d,P[:,0]);Z=np.interp(ss,d,P[:,1])
    Y=np.array([hs(x,z) for x,z in zip(X,Z)]);B=np.array([onwater(x,z) or (lambda q:q[0]<RVW[q[1]]+1.5)(rivd(x,z)) for x,z in zip(X,Z)])
    if B.any() and not B.all():
        idx=np.arange(n);good=~B;Y=np.where(B,np.interp(idx,idx[good],Y[good]),Y)+np.where(B,0.6,0)
    elif B.all(): continue
    if B.any():
        # mosty: souvislé úseky nad vodou, které opravdu kříží osu řeky
        i=0
        while i<n:
            if B[i]:
                j=i
                while j+1<n and B[j+1]: j+=1
                a=max(0,i-1);c=min(n-1,j+1);dmin=min(rivd(X[k],Z[k])[0] for k in range(a,c+1));ri=rivd((X[a]+X[c])/2,(Z[a]+Z[c])/2)[1]
                if dmin<RVW[ri]+1.0 and math.hypot(X[c]-X[a],Z[c]-Z[a])>4:
                    bridges.append([round(X[a],1),round(Z[a],1),round(Y[a],2),round(X[c],1),round(Z[c],1),round(Y[c],2),round(r['w'],1),1 if r['m'] else 0,round(float(RVL[ri]),2)])
                i=j+1
            else: i+=1
    roads.append([round(r['w'],1),1 if r['m'] else 0,1 if r['b'] else 0,[round(v,1) for q in zip(X,Z,Y) for v in q],[int(b) for b in B] if B.any() else 0])
from scipy.spatial import cKDTree
import tracks as TRK
trk=np.array([p[:2] for p in TJ['trial']]+[p[:2] for p in TJ['rally']]+[p[:2] for p in TJ['mud']]);KT=cKDTree(trk)
FOR=json.load(open('forest.json'));rg=np.random.default_rng(21);mt=[]
for i in range(30000):
    a=rg.random()*6.283;r=np.sqrt(rg.random())*TRK.MT['R']*0.95;x=TRK.MT['x']+np.cos(a)*r;z=TRK.MT['z']+np.sin(a)*r
    if r<TRK.MT['R']*0.24 or x<-1745 or z>1295: continue
    mx,my=w2mos(x,z)
    if 0<=mx<wm.shape[1] and 0<=my<wm.shape[0]: continue
    mt.append([round(x,1),round(z,1)])
    if len(mt)>=2600: break
FOR=[p for p in FOR+mt if KT.query(p)[0]>9]
FJ=json.load(open('farm.json'));farm=[]
for t,P in FJ['tracks']:
    farm.append([t,[round(v,1) for x,z in P for v in (x,z,hs(x,z))]])
wat=[w for w in wat if (lambda p:rivd(sum(p[0::2])/len(p[0::2]),sum(p[1::2])/len(p[1::2]))[0]>12)(w[1])]
import cv2 as _cv
_m=_cv.imread('mos.png').astype(np.float32);_REF=np.array([155,191,218],np.float32)
def _realwater(P):
    pts=np.array([w2mos(P[i],P[i+1]) for i in range(0,len(P),2)],np.float32);x0,y0=np.floor(pts.min(0)).astype(int)-2;x1,y1=np.ceil(pts.max(0)).astype(int)+2
    x0=max(x0,0);y0=max(y0,0);sub=_m[y0:y1,x0:x1];mk=np.zeros(sub.shape[:2],np.uint8);_cv.fillPoly(mk,[(pts-[x0,y0]).astype(np.int32)],1)
    er=_cv.erode(mk,np.ones((3,3),np.uint8));mk=er if er.sum()>=4 else mk;pix=sub[mk>0]
    if len(pix)<4: return False
    mu=pix.mean(0)[::-1];sd=pix.std(0).mean();return abs(mu[0]-_REF[0])<=12 and abs(mu[1]-_REF[1])<=10 and abs(mu[2]-_REF[2])<=10 and sd<=10
wat=[w for w in wat if w[0] or _realwater(w[1])]
print('vodní plochy po čištění',len(wat))
D={'river':{'p':RVP.round(1).flatten().tolist(),'hw':RVW.round(1).tolist(),'lv':RVL.round(2).tolist()},'bridges':bridges,'farm':farm,'roads':roads,'hub':HUB,'prk':PRK,'tracks':{'rally':TJ['rally'][::6],'mud':TJ['mud'][::4],'trial':TJ['trial'],'peak':TJ['peak']},'f':FOR,'hg':HG,'b':out,'w':wat,'t':trees,'poi':poi,'st':streets,'game':game,'lm':lm,'home':H,'air':A,'tex':{'x0':-1750,'x1':1750,'z0':-1300,'z1':1300}}
if GAME:
    D['ga']=gsites.GA;D['drv']=gsites.DRV;D['gaRoad']=gsites.GA_ROAD
    json.dump(D,open('game_data.json','w'),separators=(',',':'));print('GAME',len(out),'budov',len(roads),'silnic',len(bridges),'mostů');raise SystemExit
js='const DATA='+json.dumps(D,separators=(',',':'))+';\nconst HGB64="'+open('hgrid.b64').read()+'";\nconst TEXB64="data:image/jpeg;base64,'+base64.b64encode(open('ground.jpg','rb').read()).decode()+'";\n'
open('data.js','w').write(js);print(len(out),'budov',len(wat),'vod',len(trees),'stromů',len(js)//1024,'KB')
