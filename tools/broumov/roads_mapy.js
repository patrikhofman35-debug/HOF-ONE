// Broumov: silniční síť podle Mapy.cz – staré silnice, které sedí se skutečností, zůstávají; chybějící a špatné úseky nahrazené
// osami vytaženými ze snímků Mapy.cz (tools/broumov/mapy/roads_final.json, převedené do herních souřadnic podle domů ve hře).
// node tools/broumov/roads_mapy.js [vstup.json] [výstup.json]   (výchozí obojí maps/broumov.json)
const MB=require('../../mapbuild.js'),fs=require('fs'),path=require('path');
const IN=process.argv[2]||path.join(__dirname,'../../maps/broumov.json'),OUT=process.argv[3]||IN;
const D=JSON.parse(fs.readFileSync(IN,'utf8'));if(D.mapy)throw new Error('mapa už je přestavěná podle Mapy.cz – spusť nad mapou 1.19.0 (git show 8c7feb0:maps/broumov.json)');const E=MB.toEdit(D);
const F=JSON.parse(fs.readFileSync(path.join(__dirname,'mapy/roads_final.json'),'utf8'));
const segD=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1e-9;let t=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));return[Math.hypot(a[0]+dx*t-p[0],a[1]+dz*t-p[1]),a[0]+dx*t,a[1]+dz*t]};
const HWc=c=>MB.CLS[c].hw;
function nearest(p,skip,roads){let best=[1e9,null,-1];roads.forEach((r,j)=>{if(j===skip||!r)return;const S=r.S;for(let k=0;k<S.length-1;k++){const q=segD(p,S[k],S[k+1]);if(q[0]<best[0])best=[q[0],[q[1],q[2]],j]}});return best}
// 0) nová sada silnic: zachované staré (celé nebo jejich shodné části) + nové z Mapy.cz
{const E0=E.roads;let nO=0,nP=0,nN=0;
 E.roads=F.roads.map(r=>{if(r.k!=null){const o=E0[r.k];if(!r.S){nO++;return o}nP++;return{cls:o.cls,sw:o.sw,z19:false,S:r.S,part:1}}nN++;return{cls:r.cls,sw:!!r.sw,z19:false,S:r.S,nw:1}});
 console.log('silnice: staré celé',nO,'staré části',nP,'nové',nN);
 if(F.st&&F.st.length){for(const s of F.st)if(!D.st.some(q=>q[0]===s[0]&&Math.hypot(q[1][0]-s[1][0],q[1][1]-s[1][1])<200))D.st.push(s);console.log('názvy ulic',D.st.length)}}
// polňačky mimo zástavbu a silnice (tools/broumov/mapy/farm_clip.json; 'o' = offroad trasy beze změny)
{const fp=path.join(__dirname,'mapy/farm_clip.json');if(fs.existsSync(fp)){const FC=JSON.parse(fs.readFileSync(fp,'utf8')),F0=D.farm;
  D.farm=FC.map(o=>o.k!=null?F0[o.k]:[o.t,o.P.flatMap(p=>[p[0],p[1],0])]).filter(Boolean);console.log('polňačky',F0.length,'→',D.farm.length)}}
// domy v nových částech města (Spořilov, Kolonie 5. května, …) z půdorysů budov na Mapy.cz (tools/broumov/mapy/houses_new.json)
{const fp=path.join(__dirname,'mapy/houses_new.json');if(fs.existsSync(fp)){const HN=JSON.parse(fs.readFileSync(fp,'utf8')),hs=MB.terrain(D);let n=0;
  const hh=(P,k)=>{let h=2166136261;for(const v of P){h^=Math.round(v*10);h=Math.imul(h,16777619)>>>0}return(h>>>(k*3))%997};
  for(const q of HN){const P=q.P,el=q.L/Math.max(1,q.W);let o;
    if(el>3.2&&q.L>22)o=q.W<8?{t:7,rt:0,floors:1}:{t:6,rt:0,floors:4+(hh(P,1)%2)};
    else if(q.A>600)o={t:7,rt:0,floors:1+(hh(P,1)%2)};
    else if(q.A>220)o={t:5,rt:2,floors:2+(hh(P,1)%2)};
    else o={t:5,rt:hh(P,2)%3===0?1:2,floors:q.A<45?1:1+(hh(P,1)%2)};
    o.wc=MB.WALLC[hh(P,3)%MB.WALLC.length];o.rc=o.rt===0?0x5b5f63:MB.ROOFC[hh(P,4)%3===0?hh(P,5)%MB.ROOFC.length:hh(P,6)%2];
    E.houses.push(MB.house(hs,P,o));n++}
  console.log('nové domy z Mapy.cz',n)}}
// příjezd k parkovacímu domu (když chybí)
if(D.ga){const g=D.ga,ex=g.x+g.L,ez=g.z+17,a=[ex+4,ez];if(!E.roads.some(r=>Math.hypot(r.S[0][0]-a[0],r.S[0][1]-a[1])<2||Math.hypot(r.S[r.S.length-1][0]-a[0],r.S[r.S.length-1][1]-a[1])<2)){E.roads.push({cls:2,sw:false,z19:false,S:[[ex+4,ez],[ex+12,ez+2],[ex+13.5,ez+15],[ex+13.5,ez+50],[ex+12.6,ez+64]]});console.log('příjezd k parkovacímu domu přidán')}}
// 1) krátké slepé uličky (třída 3 < 25 m), klikaté výběžky třídy 3, opakovaně
let removed=0;for(let pass=0;pass<2;pass++){E.roads.forEach((r,i)=>{if(!r||!r.nw)return;const L=MB.len(r.S);if(r.cls!==3)return;
  const d0=nearest(r.S[0],i,E.roads)[0],d1=nearest(r.S[r.S.length-1],i,E.roads)[0],dead=(d0>4)||(d1>4);
  if(dead&&L<20){E.roads[i]=null;removed++}})}
E.roads=E.roads.filter(Boolean);console.log('odstraněno výběžků a smyček',removed,'zbývá',E.roads.length);
// 2-) přerušená silnice: dva volné konce proti sobě do 14 m (a ve směru obou) spojit
{let jn=0;const dirEnd=(S,e)=>{const p=e?S[S.length-1]:S[0];let k=e?S.length-2:1,back=S[k];for(let acc=0;;){const nk=e?k-1:k+1;if(nk<0||nk>=S.length)break;acc+=Math.hypot(S[k][0]-S[nk][0],S[k][1]-S[nk][1]);if(acc>4)break;k=nk;back=S[k]}let ux=p[0]-back[0],uz=p[1]-back[1];const l=Math.hypot(ux,uz)||1;return[ux/l,uz/l]};
 const free=[];E.roads.forEach((r,i)=>{for(const e of[0,1]){const p=e?r.S[r.S.length-1]:r.S[0],nb=nearest(p,i,E.roads);const hwB=nb[2]>=0?HWc(E.roads[nb[2]].cls):3;if(nb[0]>hwB+1)free.push({i,e,p,u:dirEnd(r.S,e)})}});
 const used=new Set();const cand=[];for(let a=0;a<free.length;a++)for(let b=a+1;b<free.length;b++){const A=free[a],B=free[b];if(A.i===B.i)continue;const dx=B.p[0]-A.p[0],dz=B.p[1]-A.p[1],d=Math.hypot(dx,dz);if(d>14||d<.3)continue;
   const ca=(A.u[0]*dx+A.u[1]*dz)/d,cb=-(B.u[0]*dx+B.u[1]*dz)/d;if(ca>.4&&cb>.4)cand.push([d*(2-ca-cb),a,b])}
 cand.sort((x,y)=>x[0]-y[0]);for(const [,a,b] of cand){if(used.has(a)||used.has(b))continue;used.add(a);used.add(b);const A=free[a],B=free[b],S=E.roads[A.i].S;if(A.e)S.push(B.p.slice());else S.unshift(B.p.slice());jn++}
 console.log('spojené přerušené silnice',jn)}
// 2) konce, které končí kousek před jinou silnicí: dotáhnout (paprsek ve směru konce do 14 m, jinak nejbližší bod do 6 m)
let ext=0;const orig=E.roads.map(r=>({S:r.S.map(p=>p.slice()),cls:r.cls}));
E.roads.forEach((r,i)=>{for(const e of[0,1]){const S=r.S,p=e?S[S.length-1]:S[0];const nb=nearest(p,i,orig);const hwB=nb[2]>=0?HWc(orig[nb[2]].cls):3;if(nb[0]<=hwB+1)continue;
  // směr konce z bodu ~4 m zpět
  let k=e?S.length-2:1,back=S[k];for(let acc=0;;){const nk=e?k-1:k+1;if(nk<0||nk>=S.length)break;acc+=Math.hypot(S[k][0]-S[nk][0],S[k][1]-S[nk][1]);if(acc>4)break;k=nk;back=S[k]}
  let ux=p[0]-back[0],uz=p[1]-back[1];const ul=Math.hypot(ux,uz)||1;ux/=ul;uz/=ul;
  let hit=null;orig.forEach((q,j)=>{if(j===i)return;const Q=q.S;for(let m=0;m<Q.length-1;m++){const a=Q[m],b=Q[m+1],ex=b[0]-a[0],ez=b[1]-a[1],den=ux*ez-uz*ex;if(Math.abs(den)<1e-6)continue;const t=((a[0]-p[0])*ez-(a[1]-p[1])*ex)/den,u=((a[0]-p[0])*uz-(a[1]-p[1])*ux)/den;if(t>0&&t<=14&&u>=0&&u<=1&&(!hit||t<hit[0]))hit=[t,[p[0]+ux*t,p[1]+uz*t]]}});
  let tgt=null;if(hit)tgt=hit[1];else if(nb[0]<8.5){const dx=nb[1][0]-p[0],dz=nb[1][1]-p[1];if((dx*ux+dz*uz)/Math.hypot(dx,dz)>.2)tgt=nb[1]}
  if(tgt){if(e)S.push(tgt);else S.unshift(tgt);ext++}}});
console.log('dotažené konce',ext);
{let rm=0;for(let pass=0;pass<2;pass++)E.roads.forEach((r,i)=>{if(!r||r.bv)return;const L=MB.len(r.S),hw=HWc(r.cls)+1.5;const f0=nearest(r.S[0],i,E.roads)[0]>hw,f1=nearest(r.S[r.S.length-1],i,E.roads)[0]>hw;
  if((f0&&f1&&L<40)||((r.nw||r.part)&&(f0||f1)&&L<12&&r.cls>=2)){E.roads[i]=null;rm++}});E.roads=E.roads.filter(Boolean);console.log('osamocené kousky a krátké výběžky pryč',rm)}
// 2a) řetězy silnic stejné třídy napojené konec na konec (a nic dalšího v tom místě) spojit do jedné osy
{let mg=0;for(let it=0;it<8;it++){const ends=new Map(),k=p=>Math.round(p[0]/1.5)+':'+Math.round(p[1]/1.5),put=(p,v)=>{for(const dx of[-1,0,1])for(const dz of[-1,0,1]){const kk=(Math.round(p[0]/1.5)+dx)+':'+(Math.round(p[1]/1.5)+dz);let l=ends.get(kk);if(!l)ends.set(kk,l=[]);l.push(v)}};
  E.roads.forEach((r,i)=>{if(!r)return;put(r.S[0],[i,0]);put(r.S[r.S.length-1],[i,1])});
  const nearOther=(p,skip)=>{let c=0;E.roads.forEach((r,j)=>{if(!r||skip.includes(j))return;for(let q=0;q<r.S.length-1;q++){if(segD(p,r.S[q],r.S[q+1])[0]<2.5){c++;break}}});return c};
  let ch=0;for(let i=0;i<E.roads.length;i++){const r=E.roads[i];if(!r)continue;for(const e of[0,1]){const p=e?r.S[r.S.length-1]:r.S[0];const cand=(ends.get(k(p))||[]).filter(([j,ej])=>j!==i&&E.roads[j]&&Math.hypot((ej?E.roads[j].S[E.roads[j].S.length-1]:E.roads[j].S[0])[0]-p[0],(ej?E.roads[j].S[E.roads[j].S.length-1]:E.roads[j].S[0])[1]-p[1])<1.5);
    const uniq=[...new Map(cand.map(c=>[c[0]+':'+c[1],c])).values()];if(uniq.length!==1)continue;const [j,ej]=uniq[0],q=E.roads[j];if(q.cls!==r.cls||q.sw!==r.sw)continue;if(nearOther(p,[i,j]))continue;
    const A=e?r.S:r.S.slice().reverse(),B=ej?q.S.slice().reverse():q.S;r.S=A.concat(B.slice(1));E.roads[j]=null;ch++;mg++;break}}
  E.roads=E.roads.filter(Boolean);if(!ch)break}
 console.log('spojené řetězy',mg,'silnic',E.roads.length)}
// 2c) silnice, které končí na okraji výřezu mapy (uprostřed pole): hlavní a delší vedlejší pokračovat ven až na okraj terénu (k sousedním obcím), krátké výběžky u okraje pryč
{const H=D.hgrid,XA=-1175,XB=903,ZA=-1230,ZB=1232,TX0=(H&&H.x0!=null?H.x0:-1750)+40,TX1=(H&&H.x0!=null?H.x0+H.nx*H.cell:1750)-40,TZ0=(H&&H.z0!=null?H.z0:-1300)+40,TZ1=(H&&H.z0!=null?H.z0+H.nz*H.cell:1300)-40;
 const WI=MB.wallIndex(D.b),done=[];let ext=0,cut=0;
 const ends=[];E.roads.forEach((r,i)=>{for(const e of[0,1]){const S=r.S,p=e?S[S.length-1]:S[0],de=Math.min(p[0]-XA,XB-p[0],p[1]-ZA,ZB-p[1]);if(de>40)continue;const nb=nearest(p,i,E.roads);if(nb[0]<HWc(E.roads[nb[2]]?E.roads[nb[2]].cls:2)+1.5)continue;ends.push({i,e,p,L:MB.len(S),cls:r.cls})}});
 ends.sort((a,b)=>a.cls-b.cls||b.L-a.L);
 for(const q of ends){const r=E.roads[q.i];if(!r)continue;const S=r.S;if(q.p[0]>840)continue;
   if(q.cls===3||(q.cls===2&&q.L<30))continue;
   // směr konce, plynule natočit ven (kolmice okraje) nebo k už prodloužené silnici do 350 m (sbíhají se jako cesty k vesnici), body po 20 m až na okraj terénu
   let k=q.e?S.length-2:1,back=S[k];for(let acc=0;;){const nk=q.e?k-1:k+1;if(nk<0||nk>=S.length)break;acc+=Math.hypot(S[k][0]-S[nk][0],S[k][1]-S[nk][1]);if(acc>25)break;k=nk;back=S[k]}
   let ux=q.p[0]-back[0],uz=q.p[1]-back[1];{const l=Math.hypot(ux,uz)||1;ux/=l;uz/=l}
   const dE=[q.p[0]-XA,XB-q.p[0],q.p[1]-ZA,ZB-q.p[1]],mi=dE.indexOf(Math.min(...dE)),nrm=[[-1,0],[1,0],[0,-1],[0,1]][mi];
   let tg=null;for(const o of done)for(let m=0;m<o.length;m++){const d=Math.hypot(o[m][0]-q.p[0],o[m][1]-q.p[1]);if(d<350&&(!tg||d<tg.d))tg={o,m,d}}
   const pts=[];let x=q.p[0],z=q.p[1],hit=null;
   for(let st=0;st<120;st++){let dx,dz,w;if(tg){const a=tg.o[Math.min(tg.o.length-1,tg.m+6)];dx=a[0]-x;dz=a[1]-z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;w=Math.min(1,(st+1)/5)*.55}else{dx=nrm[0];dz=nrm[1];w=Math.min(1,st/8)*.35}
     let vx=ux*(1-w)+dx*w,vz=uz*(1-w)+dz*w;const l=Math.hypot(vx,vz)||1;ux=vx/l;uz=vz/l;x+=ux*20;z+=uz*20;
     if(x<TX0||x>TX1||z<TZ0||z>TZ1)break;
     for(const o of done){for(const p of o)if(Math.hypot(p[0]-x,p[1]-z)<26){hit=p;break}if(hit)break}
     if(hit){pts.push(hit.slice());break}pts.push([x,z])}
   if(pts.length<2)continue;if(q.e)S.push(...pts);else S.unshift(...pts.reverse());done.push(q.e?pts:pts.slice().reverse());ext++}
 E.roads=E.roads.filter(Boolean);console.log('silnice prodloužené ven z výřezu',ext,'krátké výběžky u okraje pryč',cut)}
// 2b) vyrovnání os: klikaté osy (vlnky a esíčka z mapy do ~2,5 m) vyhladit, konce a místa napojení jiných silnic drží, do domů se osa neposune
{const WI=MB.wallIndex(D.b),fixPts=[];E.roads.forEach(r=>{fixPts.push(r.S[0],r.S[r.S.length-1])});
 const FG=new Map(),fk=(x,z)=>Math.floor(x/12)*100000+Math.floor(z/12);for(const p of fixPts){const k=fk(p[0],p[1]);let l=FG.get(k);if(!l)FG.set(k,l=[]);l.push(p)}
 const nearFix=(x,z,R)=>{const a=Math.floor(x/12),b=Math.floor(z/12);for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++){const l=FG.get(u*100000+v);if(l)for(const p of l)if(Math.hypot(p[0]-x,p[1]-z)<R)return true}return false};
 let moved=0,maxd=0;
 for(const r of E.roads){if(!r.nw)continue;const C=MB.CLS[r.cls],clr=C.hw+(r.sw?C.sw:0)*.5+.3,DM=r.cls===3?1.5:2.5;let P=MB.densify(r.S,2);const n=P.length;if(n<5)continue;
  const O=P.map(p=>p.slice()),lock=P.map((p,i)=>i===0||i===n-1||nearFix(p[0],p[1],9));
  for(let it=0;it<80;it++){for(let i=1;i<n-1;i++){if(lock[i])continue;const tx=(P[i-1][0]+P[i+1][0])/2,tz=(P[i-1][1]+P[i+1][1])/2;let nx=P[i][0]+(tx-P[i][0])*.5,nz=P[i][1]+(tz-P[i][1])*.5;
    const dx=nx-O[i][0],dz=nz-O[i][1],d=Math.hypot(dx,dz);if(d>DM){nx=O[i][0]+dx/d*DM;nz=O[i][1]+dz/d*DM}
    const w0=WI.dist(P[i][0],P[i][1],clr+2),w1=WI.dist(nx,nz,clr+2);if(w1<clr&&w1<w0)continue;P[i]=[nx,nz]}}
  for(let i=0;i<n;i++){const d=Math.hypot(P[i][0]-O[i][0],P[i][1]-O[i][1]);if(d>maxd)maxd=d;if(d>.3)moved++}
  r.S=MB.dp(P,.35)}
 console.log('vyrovnané body os',moved,'max posun',maxd.toFixed(2))}
// 3) malé smyčky a zdvojené spojky (dvě cesty mezi stejnými křižovatkami, otočky): nechat důležitější / kratší
{const RN=require('../../roadnet.js');let rm=0;
 for(let pass=0;pass<3;pass++){const R=E.roads.map((r,i)=>{const P=MB.densify(r.S,2),C=MB.CLS[r.cls];return{P,Y:P.map(()=>0),HW:P.map(()=>C.hw),SW:P.map(()=>0),cls:r.cls,main:r.cls===1,src:i,srcL:MB.len(r.S)}});
  const NET=RN.prep(R),kill=new Set(),pair=new Map();
  for(const p of NET.roads){p.srcL=R[p.src].srcL;const whole=Math.abs(p.L-p.srcL)<6;
    if(p.n0===p.n1&&(p.cls>=2?p.L<110:p.L<40)&&whole){kill.add(p.src);continue}
    const k=Math.min(p.n0,p.n1)+':'+Math.max(p.n0,p.n1);let l=pair.get(k);if(!l)pair.set(k,l=[]);l.push(p)}
  for(const l of pair.values()){if(l.length<2)continue;l.sort((a,b)=>a.cls-b.cls||a.L-b.L);for(const p of l.slice(1))if((p.cls>=2?p.L<110:p.L<40)&&Math.abs(p.L-p.srcL)<6)kill.add(p.src)}
  if(!kill.size)break;rm+=kill.size;E.roads=E.roads.filter((r,i)=>!kill.has(i))}
 console.log('odstraněné smyčky a zdvojené spojky',rm)}
const res=MB.build(D,E,(...a)=>console.log(' ',...a));
console.log('výsledek',JSON.stringify({roads:res.roads,bridges:res.bridges,conflicts:res.conflicts.length,it:res.it}));
// 4) domy, které by stály ve vozovce (křižovatky, úzká místa): rastr vozovky z roadnet.js, dům s překryvem > 5 m² (a do 800 m²) pryč
{const RN=require('../../roadnet.js');const R=D.roads.map(r=>{const P=[],Y=[];for(let i=0;i<r[3].length;i+=3){P.push([r[3][i],r[3][i+1]]);Y.push(0)}return{P,Y,HW:r[5],SW:r[6],cls:r[7],main:!!r[1]}});
 const G=RN.geom(RN.prep(R),{alt:()=>0});const X0=-1300,Z0=-800,RS=.5,NX=5200,NZ=3200,M=new Uint8Array(NX*NZ),A=G.a.p;
 const fillT=(ax,az,bx,bz,cx,cz)=>{const x0=Math.max(0,Math.floor((Math.min(ax,bx,cx)-X0)/RS)),x1=Math.min(NX-1,Math.ceil((Math.max(ax,bx,cx)-X0)/RS)),z0=Math.max(0,Math.floor((Math.min(az,bz,cz)-Z0)/RS)),z1=Math.min(NZ-1,Math.ceil((Math.max(az,bz,cz)-Z0)/RS));
   const s=(px,pz,qx,qz,rx,rz)=>(qx-px)*(rz-pz)-(qz-pz)*(rx-px),ar=s(ax,az,bx,bz,cx,cz);if(Math.abs(ar)<1e-9)return;
   for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){const x=X0+(i+.5)*RS,z=Z0+(j+.5)*RS,w0=s(bx,bz,cx,cz,x,z)/ar,w1=s(cx,cz,ax,az,x,z)/ar,w2=s(ax,az,bx,bz,x,z)/ar;if(w0>=-1e-6&&w1>=-1e-6&&w2>=-1e-6)M[j*NX+i]=1}};
 for(let i=0;i<A.length;i+=9)fillT(A[i],A[i+2],A[i+3],A[i+5],A[i+6],A[i+8]);
 const kill=[];D.b.forEach((b,bi)=>{const P=b[9];let xa=1e9,xb=-1e9,za=1e9,zb=-1e9;for(let i=0;i<P.length;i+=2){xa=Math.min(xa,P[i]);xb=Math.max(xb,P[i]);za=Math.min(za,P[i+1]);zb=Math.max(zb,P[i+1])}
   let ov=0;for(let z=za+.25;z<zb;z+=.5)for(let x=xa+.25;x<xb;x+=.5){if(!MB.inPoly(x,z,P))continue;const i=Math.floor((x-X0)/RS),j=Math.floor((z-Z0)/RS);if(i>=0&&j>=0&&i<NX&&j<NZ&&M[j*NX+i])ov+=.25}
   const ar=Math.abs(MB.area(P));if(ov>5&&ar<800)kill.push([bi,Math.round(ov),Math.round(ar),Math.round(xa),Math.round(za)])});
 console.log('domy ve vozovce (odstraněné)',kill.length,JSON.stringify(kill.slice(0,20)));const ks=new Set(kill.map(k=>k[0]));D.b=D.b.filter((b,i)=>!ks.has(i))}
delete D.edAt;D.ed=0;D.mapy=1;
fs.writeFileSync(process.argv[3]||require('path').join(__dirname,'../../maps/broumov.json'),JSON.stringify(D));
