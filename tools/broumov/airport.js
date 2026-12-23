// Broumov: majestátní příjezd k letišti – bulvár se středním zeleným pásem (osa z = −140, na střed terminálu),
// kruhový objezd před terminálem, odbočka k bráně na plochu letiště, plynulé napojení silnice od města.
// node tools/broumov/airport.js [vstup.json] [výstup.json]   (výchozí obojí maps/broumov.json; jde spustit opakovaně)
const MB = require('../../mapbuild.js'), fs = require('fs'), path = require('path');
const IN = process.argv[2] || path.join(__dirname, '../../maps/broumov.json'), OUT = process.argv[3] || IN;
const D = JSON.parse(fs.readFileSync(IN, 'utf8')), E = MB.toEdit(D);
const near = (p, q, r) => Math.hypot(p[0] - q[0], p[1] - q[1]) < r, ends = r => [r.S[0], r.S[r.S.length - 1]];
const A = D.air, AX = A.x, AZ = A.z;
// geometrie (x = východ, z = jih)
const ZB = AZ - 40;                               // osa bulváru = střed terminálu
const C = [AX - 338, ZB], RR = 20;                // kruhový objezd: střed, poloměr osy okruhu
const J = [860, ZB];                              // začátek bulváru (napojení silnice od města)
const WN = [C[0] - RR, ZB];                       // západní uzel objezdu
const ang = a => [C[0] + RR * Math.cos(a * Math.PI / 180), C[1] + RR * Math.sin(a * Math.PI / 180)];
// 1) staré kusy pryč: dosavadní příjezd (konec u stojánky) a dřív vložené silnice bulváru / objezdu
let rm = 0;
E.roads = E.roads.filter(r => { const [a, b] = ends(r);
  const old = (near(a, [850, -142], 25) && near(b, [1150, -40], 25)) || (near(b, [850, -142], 25) && near(a, [1150, -40], 25));
  const gate = (near(a, ang(45), 3) && near(b, [AX - 249, AZ + 46], 6)) || (near(b, ang(45), 3) && near(a, [AX - 249, AZ + 46], 6));
  if (old || r.bv || gate) { rm++; return false } return true });
// 2) silnice od města: konec přestavět na plynulý oblouk, který končí ve směru bulváru (na východ) v bodě J
const town = E.roads.find(r => { const [a, b] = ends(r); return (near(a, [629, 15], 20) || near(b, [629, 15], 20)) && (near(a, [850, -142], 30) || near(b, [850, -142], 30) || near(a, J, 3) || near(b, J, 3)) });
if (!town) throw new Error('silnice od města (629, 15) → (850, −142) nenalezena');
if (!near(town.S[0], [629, 15], 20)) town.S.reverse();
{ let k = town.S.findIndex(p => p[0] > 640); if (k < 1) k = 1; const P0 = town.S[k], Pp = town.S[k - 1];
  let tx = P0[0] - Pp[0], tz = P0[1] - Pp[1]; const tl = Math.hypot(tx, tz); tx /= tl; tz /= tl;
  const P1 = [P0[0] + tx * 80, P0[1] + tz * 80], P2 = [J[0] - 80, J[1]], S = town.S.slice(0, k + 1);
  for (let i = 1; i <= 16; i++) { const t = i / 16, u = 1 - t; S.push([u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * J[0], u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * J[1]].map(v => Math.round(v * 10) / 10)) }
  town.S = S }
// 3) bulvár J → objezd: 2 × 7 m vozovka, střední pás 5 m, chodníky 3 m; na začátku náběh z 6 m + 1,5 m chodníky
const S = []; for (let x = J[0]; x <= WN[0] + .01; x += (WN[0] - J[0]) / 6) S.push([Math.round(x * 10) / 10, ZB]);
E.roads.push({ cls: 1, sw: true, z19: false, S, bv: { hw: 9.5, sw: 3, med: 2.5, he: 3, se: 1.5, t0: 48, t1: 0, r: 8 } });
// 4) kruhový objezd: dva oblouky mezi západním uzlem a odbočkou k bráně (45°); vozovka 9 m, chodníky / pojížděný prstenec 2,5 m
const arc = (a0, a1) => { const P = []; const n = Math.max(2, Math.round(Math.abs(a1 - a0) / 15)); for (let i = 0; i <= n; i++)P.push(ang(a0 + (a1 - a0) * i / n).map(v => Math.round(v * 10) / 10)); return P };
const RB = { hw: 4.5, sw: 2.5, rb: 1, r: 6, c: C, R: RR };
E.roads.push({ cls: 1, sw: true, z19: false, S: arc(180, 405), bv: RB });
E.roads.push({ cls: 1, sw: true, z19: false, S: arc(45, 180), bv: RB });
// 5) odbočka k bráně na plochu letiště (mezi terminálem a hangárem 1, konec na stojánce)
const G0 = ang(45); E.roads.push({ cls: 2, sw: false, z19: false, S: [G0, [G0[0] + 14, G0[1] + 17], [AX - 296, AZ + 12], [AX - 280, AZ + 30], [AX - 260, AZ + 42], [AX - 249, AZ + 46]].map(p => p.map(v => Math.round(v * 10) / 10)) });
// 6) název bulváru (cedule ulic)
D.st = (D.st || []).filter(s => s[0] !== 'Letecká třída'); D.st.push(['Letecká třída', [Math.round((J[0] + WN[0]) / 2), ZB - 14]]);
console.log('odebráno', rm, 'silnic; bulvár', J, '→', WN, ' objezd', C, 'R', RR);
const res = MB.build(D, E, (...a) => console.log(' ', ...a));
console.log('hotovo', JSON.stringify({ roads: res.roads, bridges: res.bridges, conflicts: res.conflicts.length }));
fs.writeFileSync(OUT, JSON.stringify(D));
