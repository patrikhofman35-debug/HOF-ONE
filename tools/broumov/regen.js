// přegenerování statické mapy Broumova: silnice ve 3 třídách (jednotné šířky), bez krátkých slepých výběžků a smyček, dotažené konce k sousední silnici
const MB=require('../../mapbuild.js'),fs=require('fs');
const D=JSON.parse(fs.readFileSync(process.argv[2]||'/tmp/au/broumov_1160.json','utf8'));const E=MB.toEdit(D);
const segD=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz||1e-9;let t=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/L2;t=Math.max(0,Math.min(1,t));return[Math.hypot(a[0]+dx*t-p[0],a[1]+dz*t-p[1]),a[0]+dx*t,a[1]+dz*t]};
const HWc=c=>MB.CLS[c].hw;
function nearest(p,skip,roads){let best=[1e9,null,-1];roads.forEach((r,j)=>{if(j===skip||!r)return;const S=r.S;for(let k=0;k<S.length-1;k++){const q=segD(p,S[k],S[k+1]);if(q[0]<best[0])best=[q[0],[q[1],q[2]],j]}});return best}
// 1) krátké slepé uličky (třída 3 < 25 m), klikaté výběžky třídy 3, opakovaně
let removed=0;for(let pass=0;pass<3;pass++){E.roads.forEach((r,i)=>{if(!r)return;const L=MB.len(r.S);if(r.cls!==3)return;
  const d0=nearest(r.S[0],i,E.roads)[0],d1=nearest(r.S[r.S.length-1],i,E.roads)[0],dead=(d0>4)||(d1>4);
  const c=Math.hypot(r.S[r.S.length-1][0]-r.S[0][0],r.S[r.S.length-1][1]-r.S[0][1]);
  if((dead&&L<25)||(L<120&&c/L<.55&&L>10)){E.roads[i]=null;removed++}})}
E.roads=E.roads.filter(Boolean);console.log('odstraněno výběžků a smyček',removed,'zbývá',E.roads.length);
// 2) konce, které končí kousek před jinou silnicí: dotáhnout (paprsek ve směru konce do 14 m, jinak nejbližší bod do 6 m)
let ext=0;const orig=E.roads.map(r=>({S:r.S.map(p=>p.slice()),cls:r.cls}));
E.roads.forEach((r,i)=>{for(const e of[0,1]){const S=r.S,p=e?S[S.length-1]:S[0];const nb=nearest(p,i,orig);const hwB=nb[2]>=0?HWc(orig[nb[2]].cls):3;if(nb[0]<=hwB+1)continue;
  // směr konce z bodu ~4 m zpět
  let k=e?S.length-2:1,back=S[k];for(let acc=0;;){const nk=e?k-1:k+1;if(nk<0||nk>=S.length)break;acc+=Math.hypot(S[k][0]-S[nk][0],S[k][1]-S[nk][1]);if(acc>4)break;k=nk;back=S[k]}
  let ux=p[0]-back[0],uz=p[1]-back[1];const ul=Math.hypot(ux,uz)||1;ux/=ul;uz/=ul;
  let hit=null;orig.forEach((q,j)=>{if(j===i)return;const Q=q.S;for(let m=0;m<Q.length-1;m++){const a=Q[m],b=Q[m+1],ex=b[0]-a[0],ez=b[1]-a[1],den=ux*ez-uz*ex;if(Math.abs(den)<1e-6)continue;const t=((a[0]-p[0])*ez-(a[1]-p[1])*ex)/den,u=((a[0]-p[0])*uz-(a[1]-p[1])*ux)/den;if(t>0&&t<=14&&u>=0&&u<=1&&(!hit||t<hit[0]))hit=[t,[p[0]+ux*t,p[1]+uz*t]]}});
  let tgt=null;if(hit)tgt=hit[1];else if(nb[0]<6){const dx=nb[1][0]-p[0],dz=nb[1][1]-p[1];if((dx*ux+dz*uz)/Math.hypot(dx,dz)>.25)tgt=nb[1]}
  if(tgt){if(e)S.push(tgt);else S.unshift(tgt);ext++}}});
console.log('dotažené konce',ext);
const res=MB.build(D,E,(...a)=>console.log(' ',...a));
console.log('výsledek',JSON.stringify({roads:res.roads,bridges:res.bridges,conflicts:res.conflicts.length,it:res.it}));
delete D.edAt;D.ed=0;
fs.writeFileSync(process.argv[3]||'/home/claude/hof-one/maps/broumov.json',JSON.stringify(D));
