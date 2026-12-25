// nový terén (D1.json z integ.py) → voda (Stěnava podle ZABAGED, rybníky) → MB.build (silnice, mosty, polňačky) → maps/broumov.json
const MB = require('/home/claude/hof-one/mapbuild.js'), fs = require('fs');
const D = JSON.parse(fs.readFileSync('/tmp/wt/D1.json', 'utf8')), X = JSON.parse(fs.readFileSync('/tmp/wt/integ_out.json', 'utf8'));
const E = MB.toEdit(D);
const legacyLakes = E.wat.filter(w => w.t === 'l');
const wat = [];
const R = X.river;
wat.push({ t: 'r', n: 'Stěnava', S: R.S, W: R.W, d: 1.9, R0: R.R0 });
// rybníky v pořadí D.w (druhu 0)
let li = 0; const W0 = D.w.map((w, i) => [w, i]).filter(([w]) => w[0] === 0);
for (const [w, wi] of W0) {
  const L = X.lakes.find(q => q.wi === wi), S = []; for (let i = 0; i < w[1].length; i += 2) S.push([w[1][i], w[1][i + 1]]);
  if (!L || L.keep) wat.push({ t: 'l', S, d: 2, lv: w[2][0], man: true, leg: 1 });
  else wat.push({ t: 'l', S, d: 2, lv: L.lv, man: true });
  li++;
}
E.wat = wat;
// zaparkovaná auta a vozíky na parkovištích obchodů (deterministicky)
let sd = 20261225; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296 };
let ncar = 0, ncart = 0;
for (const p of E.park) { const lay = MB.parkLay(p); for (const st of lay.stalls) if (rnd() < .4) { E.objs.push(['car', Math.round(st[0] * 100) / 100, Math.round(st[1] * 100) / 100, Math.round(-st[2] * 1000) / 1000, 1]); ncar++ }
  const two = p[4] >= 16.4, vL = two ? 0 : 2.6, n = p[3] > 30 ? 2 : 1; for (let k = 0; k < n; k++) { const uu = (rnd() - .5) * (p[3] - 6), w = MB.parkW(p, uu, vL + (rnd() - .5) * 2); E.objs.push(['cart', Math.round(w[0] * 100) / 100, Math.round(w[1] * 100) / 100, Math.round(rnd() * 6.283 * 1000) / 1000, 1]); ncart++ } }
console.log('parkoviště', E.park.length, 'auta', ncar, 'vozíky venku', ncart);
// asfalt: parkoviště obchodů (ZABAGED) a chodník kolem budov (namalovaný povrch, mřížka 4 m)
{ const SG = JSON.parse(fs.readFileSync('/tmp/wt/shops_game.json', 'utf8')), G = E.pnt; let np = 0;
  const pip = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c };
  const sd = (x, z, P) => { let m = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)) } return m };
  for (const sh of D.shops) { const P = sh.Pl.map(p => [sh.O[0] + sh.u[0] * p[0] + sh.v[0] * p[1], sh.O[1] + sh.u[1] * p[0] + sh.v[1] * p[1]]), PK = SG[sh.id].park;
    for (let j = 0; j < G.nh; j++) for (let i = 0; i < G.nw; i++) { const x = G.x0 + i * G.c, z = G.z0 + j * G.c; if (Math.abs(x - P[0][0]) > 200 || Math.abs(z - P[0][1]) > 200) continue;
      const inF = pip(x, z, P), dF = sd(x, z, P), inP = pip(x, z, PK) || sd(x, z, PK) < 1.5;
      if (inP || (!inF && dF < 6.5)) { G.a[j * G.nw + i] = 5; np++ } } }
  console.log('asfalt kolem obchodů: buněk', np) }
const f = MB.hf(D), diff = MB.watApply(D, E.wat, [], E.wat);
for (let i = 0; i < diff.idx.length; i++) f[diff.idx[i]] = diff.a[i];
D._hfDirty = true;
console.log('koryta: změněno buněk', diff.idx.length, 'Stěnava hladina', E.wat[0].L[0], '→', E.wat[0].L[E.wat[0].L.length - 1]);
const res = MB.build(D, E, (...a) => console.log(' ', ...a));
console.log('výsledek', JSON.stringify({ roads: res.roads, bridges: res.bridges, conflicts: res.conflicts.length, it: res.it, res: res.res }));
delete D.edAt; D.ed = 0;
fs.writeFileSync(process.argv[2] || '/tmp/wt/broumov_new.json', JSON.stringify(D));
console.log('zapsáno', (fs.statSync(process.argv[2] || '/tmp/wt/broumov_new.json').size / 1e6).toFixed(2), 'MB');
