// HOF-ONE – silniční síť Broumova: křižovatky a tvar silnic (hra i editor mapy).
// prep(): z os silnic udělá síť – konce, které končí v jiné silnici, se napojí do společného uzlu, průběžná silnice se v něm rozdělí,
//         plynulá pokračování stejné třídy se spojí; výšky všech ramen v uzlu jsou stejné.
// geom(): z uzlů a ramen sestaví plochy: vozovka ramen (stejná šířka po celé délce), plocha křižovatky se zaoblenými rohy (oblouk obrubníku),
//         zakulacený konec slepé ulice, chodníky kolem rohů, obrubníky a vodorovné značení (jen mezi křižovatkami).
(function (root) {
  'use strict';
  const RN = {};
  RN.CLS = { 1: { hw: 3.75, sw: 2.0, r: 6 }, 2: { hw: 3.0, sw: 1.5, r: 5 }, 3: { hw: 2.0, sw: 0, r: 3 } };
  const sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t) };
  const hyp = Math.hypot;

  function arcl(r) { const s = [0]; for (let i = 1; i < r.P.length; i++)s.push(s[i - 1] + hyp(r.P[i][0] - r.P[i - 1][0], r.P[i][1] - r.P[i - 1][1])); r.s = s; r.L = s[s.length - 1] }
  // hodnota pole A v délce s podél silnice
  function atS(r, A, s) { const S = r.s, n = S.length; if (s <= 0) return A[0]; if (s >= r.L) return A[n - 1]; let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m } const t = (s - S[lo]) / ((S[hi] - S[lo]) || 1e-9); return A[lo] + (A[hi] - A[lo]) * t }
  // bod, tečna, šířky v délce s
  function frame(r, s) {
    const S = r.s, n = S.length; s = s < 0 ? 0 : s > r.L ? r.L : s; let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m }
    const t = (s - S[lo]) / ((S[hi] - S[lo]) || 1e-9), a = r.P[lo], b = r.P[hi]; let tx = b[0] - a[0], tz = b[1] - a[1];
    // tečna vyhlazená přes sousední úseky (plynulé hrany vozovky v obloucích)
    const a0 = r.P[Math.max(0, lo - 1)], b1 = r.P[Math.min(n - 1, hi + 1)]; const sx = b1[0] - a0[0], sz = b1[1] - a0[1], sl = hyp(sx, sz) || 1, l0 = hyp(tx, tz) || 1;
    tx = tx / l0 * .5 + sx / sl * .5; tz = tz / l0 * .5 + sz / sl * .5; const l = hyp(tx, tz) || 1;
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: tx / l, tz: tz / l, w: r.HW[lo] + (r.HW[hi] - r.HW[lo]) * t, sw: r.SW[lo] + (r.SW[hi] - r.SW[lo]) * t, y: r.Y[lo] + (r.Y[hi] - r.Y[lo]) * t };
  }
  function segGrid(list, C) {
    const H = new Map(), key = (a, b) => (a + 4096) * 8192 + (b + 4096);
    list.forEach((r, ri) => { if (!r) return; const P = r.P; for (let j = 0; j < P.length - 1; j++) { const a = P[j], b = P[j + 1];
      for (let u = Math.floor(Math.min(a[0], b[0]) / C); u <= Math.floor(Math.max(a[0], b[0]) / C); u++)for (let v = Math.floor(Math.min(a[1], b[1]) / C); v <= Math.floor(Math.max(a[1], b[1]) / C); v++) { const k = key(u, v); let l = H.get(k); if (!l) H.set(k, l = []); l.push(ri, j) } } });
    return (x, z, R, cb) => { const seen = new Set(); for (let u = Math.floor((x - R) / C); u <= Math.floor((x + R) / C); u++)for (let v = Math.floor((z - R) / C); v <= Math.floor((z + R) / C); v++) { const l = H.get(key(u, v)); if (!l) continue; for (let q = 0; q < l.length; q += 2) { const id = l[q] * 65536 + l[q + 1]; if (seen.has(id)) continue; seen.add(id); cb(l[q], l[q + 1]) } } };
  }

  // ------------------------------------------------------------------ síť
  // R0: [{P:[[x,z]], Y:[y], HW:[], SW:[], cls, main, sw, w, z19}]
  RN.prep = function (R0) {
    const R = [];
    for (const r of R0) {
      if (!r.P || r.P.length < 2) continue; const P = [], Y = [], HW = [], SW = [];
      for (let i = 0; i < r.P.length; i++) { const p = r.P[i]; if (P.length && hyp(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) < .05) continue; P.push([p[0], p[1]]); Y.push(r.Y ? r.Y[i] : 0); HW.push(r.HW[i]); SW.push(r.SW[i] > .3 ? r.SW[i] : 0) }
      if (P.length < 2) continue; let cls = r.cls; if (!cls) { if (r.main) cls = 1; else { const s = HW.slice().sort((a, b) => a - b); cls = 2 * s[s.length >> 1] >= 5.2 ? 2 : 3 } }
      const o = Object.assign({}, r, { P, Y, HW, SW, cls, main: !!r.main, sw: SW.some(v => v > 0) }); arcl(o); if (o.L < .5) continue; R.push(o);
    }
    const near = segGrid(R, 16);
    // 1) konce silnic: kde končí ve vozovce jiné silnice (nebo u jejího konce), napojit
    const ev = [], endEv = [];
    R.forEach((r, ri) => { endEv[ri * 2] = ev.push({ ri, s: 0, x: r.P[0][0], z: r.P[0][1], end: 1 }) - 1; const n = r.P.length - 1; endEv[ri * 2 + 1] = ev.push({ ri, s: r.L, x: r.P[n][0], z: r.P[n][1], end: 1 }) - 1 });
    const pairs = [];
    R.forEach((r, ri) => { for (const e of [0, 1]) {
      const p = e ? r.P[r.P.length - 1] : r.P[0], hwA = e ? r.HW[r.HW.length - 1] : r.HW[0]; let best = null;
      near(p[0], p[1], 7, (rj, j) => { const q = R[rj]; if (rj === ri) { const sj = (q.s[j] + q.s[j + 1]) / 2; if (Math.abs(sj - (e ? r.L : 0)) < hwA + 10) return }
        const a = q.P[j], b = q.P[j + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9; let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const d = hyp(a[0] + dx * t - p[0], a[1] + dz * t - p[1]), hwB = q.HW[j] + (q.HW[j + 1] - q.HW[j]) * t; if (d > hwB + 1.5) return; if (!best || d < best.d) best = { rj, j, t, d } });
      if (!best) continue; const q = R[best.rj], sB = q.s[best.j] + best.t * (q.s[best.j + 1] - q.s[best.j]); let tg;
      if (sB < 2.5) tg = endEv[best.rj * 2]; else if (q.L - sB < 2.5) tg = endEv[best.rj * 2 + 1];
      else { const f = frame(q, sB); tg = ev.push({ ri: best.rj, s: sB, x: f.x, z: f.z, end: 0 }) - 1 }
      pairs.push([endEv[ri * 2 + e], tg]) } });
    // 1b) silnice, které se překříží uprostřed (ani jedna v průsečíku nekončí): obě se v průsečíku rozdělí do společného uzlu → křižovatka.
    //     Nadjezd (výšky v průsečíku se liší o víc než 1,5 m) křižovatku nedělá; téměř rovnoběžné překryvy (< 15°) taky ne.
    if (!RN.noCross) R.forEach((r, ri) => { for (let i = 0; i < r.P.length - 1; i++) {
      const a = r.P[i], b = r.P[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], la = hyp(ux, uz); if (la < 1e-6) continue;
      near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, la / 2 + .5, (rj, j) => { if (rj <= ri) return; const q = R[rj], c = q.P[j], d = q.P[j + 1], vx = d[0] - c[0], vz = d[1] - c[1], lb = hyp(vx, vz); if (lb < 1e-6) return;
        const den = ux * vz - uz * vx; if (Math.abs(den) < .26 * la * lb) return;
        const t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / den, u = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / den; if (t < -1e-6 || t > 1 + 1e-6 || u < -1e-6 || u > 1 + 1e-6) return;
        const sA = r.s[i] + t * (r.s[i + 1] - r.s[i]), sB = q.s[j] + u * (q.s[j + 1] - q.s[j]), hwA = atS(r, r.HW, sA), hwB = atS(q, q.HW, sB);
        if (sA < hwB + 1.5 || r.L - sA < hwB + 1.5 || sB < hwA + 1.5 || q.L - sB < hwA + 1.5) return;   // u konce: napojí ho krok 1
        if (Math.abs(atS(r, r.Y, sA) - atS(q, q.Y, sB)) > 1.5) return;
        const x = a[0] + ux * t, z = a[1] + uz * t, ea = ev.push({ ri, s: sA, x, z, end: 0 }) - 1, eb = ev.push({ ri: rj, s: sB, x, z, end: 0 }) - 1; pairs.push([ea, eb]) }) } });
    const uf = ev.map((_, i) => i), find = a => { while (uf[a] !== a) a = uf[a] = uf[uf[a]]; return a }, uni = (a, b) => { a = find(a); b = find(b); if (a !== b) uf[a] = b };
    for (const [a, b] of pairs) uni(a, b);
    // 2) události na stejné silnici blíž než 4 m = jeden uzel
    const byR = R.map(() => []); ev.forEach((e, i) => byR[e.ri].push(i));
    for (const l of byR) { l.sort((a, b) => ev[a].s - ev[b].s); for (let k = 1; k < l.length; k++) { const a = ev[l[k - 1]], b = ev[l[k]]; if (b.s - a.s < 4 && !(a.end && b.end && a.s === 0 && R[a.ri].L < 8)) uni(l[k - 1], l[k]) } }
    // 3) uzly blíž než 3 m od sebe sloučit (posunuté napojení ulic z obou stran apod.)
    const cpos = () => { const m = new Map(); ev.forEach((e, i) => { const c = find(i); let o = m.get(c); if (!o) m.set(c, o = { xi: 0, zi: 0, ni: 0, xe: 0, ze: 0, ne: 0 }); if (e.end) { o.xe += e.x; o.ze += e.z; o.ne++ } else { o.xi += e.x; o.zi += e.z; o.ni++ } });
      for (const o of m.values()) { if (o.ni) { o.x = o.xi / o.ni; o.z = o.zi / o.ni } else { o.x = o.xe / o.ne; o.z = o.ze / o.ne } } return m };
    { const m = cpos(), G = new Map(), gk = (x, z) => Math.floor(x / 4) * 100000 + Math.floor(z / 4); for (const [c, o] of m) { const k = gk(o.x, o.z); let l = G.get(k); if (!l) G.set(k, l = []); l.push(c) }
      for (const [c, o] of m) { const gx = Math.floor(o.x / 4), gz = Math.floor(o.z / 4); for (let a = -1; a <= 1; a++)for (let b = -1; b <= 1; b++) { const l = G.get((gx + a) * 100000 + gz + b); if (!l) continue; for (const c2 of l) { if (c2 === c) continue; const o2 = m.get(c2); if (o.ne + o.ni > 0 && hyp(o2.x - o.x, o2.z - o.z) < 3) uni(c, c2) } } } }
    const m = cpos(), nid = new Map(), nodes = [];
    for (const [c, o] of m) { nid.set(c, nodes.length); nodes.push({ x: o.x, z: o.z, y: 0, ny: 0, arms: [] }) }
    ev.forEach((e, i) => { const nd = nodes[nid.get(find(i))]; nd.y += atS(R[e.ri], R[e.ri].Y, e.s); nd.ny++ });
    for (const nd of nodes) nd.y /= nd.ny || 1;
    // 4) rozdělení silnic v uzlech
    const out = [];
    R.forEach((r, ri) => {
      const l = byR[ri].map(i => ({ s: ev[i].s, n: nid.get(find(i)) })).sort((a, b) => a.s - b.s), runs = [];
      for (const q of l) { const lr = runs[runs.length - 1]; if (lr && lr.n === q.n && q.s - lr.s1 < 8) lr.s1 = q.s; else runs.push({ n: q.n, s0: q.s, s1: q.s }) }
      for (let k = 0; k < runs.length - 1; k++) {
        const A = runs[k], B = runs[k + 1], sA = A.s1, sB = B.s0; if (sB - sA < .3 && A.n === B.n) continue;
        const P = [], Y = [], HW = [], SW = [], push = s => { const f = frame(r, s); P.push([f.x, f.z]); Y.push(f.y); HW.push(f.w); SW.push(f.sw) };
        push(sA); for (let i = 0; i < r.P.length; i++)if (r.s[i] > sA + .2 && r.s[i] < sB - .2) { P.push(r.P[i].slice()); Y.push(r.Y[i]); HW.push(r.HW[i]); SW.push(r.SW[i]) } push(sB);
        const na = nodes[A.n], nb = nodes[B.n];
        // konce přesně do uzlů (body blíž než 1,2 m od uzlu pryč), výška v uzlu společná, rozdíl se rozloží na 10 m
        const ya = Y[0], yb = Y[Y.length - 1];
        while (P.length > 2 && hyp(P[1][0] - na.x, P[1][1] - na.z) < 1.2) { P.splice(1, 1); Y.splice(1, 1); HW.splice(1, 1); SW.splice(1, 1) }
        while (P.length > 2 && hyp(P[P.length - 2][0] - nb.x, P[P.length - 2][1] - nb.z) < 1.2) { const j = P.length - 2; P.splice(j, 1); Y.splice(j, 1); HW.splice(j, 1); SW.splice(j, 1) }
        P[0] = [na.x, na.z]; P[P.length - 1] = [nb.x, nb.z];
        const pc = { P, Y, HW, SW, cls: r.cls, main: r.main, sw: r.sw, w: r.w, z19: r.z19, bv: r.bv || null, src: r.src != null ? r.src : r, n0: A.n, n1: B.n }; arcl(pc); if (pc.L < .3) continue;
        const da = na.y - ya, db = nb.y - yb; for (let i = 0; i < P.length; i++) { pc.Y[i] += da * (1 - sm(pc.s[i] / 10)) + db * (1 - sm((pc.L - pc.s[i]) / 10)) }
        pc.Y[0] = na.y; pc.Y[P.length - 1] = nb.y; out.push(pc);
      }
    });
    const armsOf = () => { for (const nd of nodes) nd.arms = []; out.forEach((p, pi) => { if (!p) return; nodes[p.n0].arms.push([pi, 0]); nodes[p.n1].arms.push([pi, 1]) }) };
    const dirAt = (p, e) => { const D = Math.min(p.L * .5, 6), f = frame(p, e ? p.L - D : D), x0 = e ? p.P[p.P.length - 1] : p.P[0]; const dx = f.x - x0[0], dz = f.z - x0[1], l = hyp(dx, dz) || 1; return [dx / l, dz / l] };
    const res = n => { while (nodes[n].alias != null) n = nodes[n].alias; return n };
    const fixEnds = p => { const na = nodes[p.n0], nb = nodes[p.n1]; const cut = (k, nd) => { while (p.P.length > 2) { const j = k ? p.P.length - 2 : 1; if (hyp(p.P[j][0] - nd.x, p.P[j][1] - nd.z) >= 1.2) break; p.P.splice(j, 1); p.Y.splice(j, 1); p.HW.splice(j, 1); p.SW.splice(j, 1) } };
      cut(0, na); cut(1, nb); p.P[0] = [na.x, na.z]; p.P[p.P.length - 1] = [nb.x, nb.z]; const da = na.y - p.Y[0], db = nb.y - p.Y[p.Y.length - 1]; arcl(p); for (let i = 0; i < p.P.length; i++)p.Y[i] += da * (1 - sm(p.s[i] / 10)) + db * (1 - sm((p.L - p.s[i]) / 10)) };
    for (let outer = 0; outer < 4; outer++) {
      let tot = 0;
      // 5a) přesahy za křižovatku (krátké slepé kousky), krátké zdvojené spojky mezi stejnými uzly, malé smyčky; dvě křižovatky blíž než 5 m = jedna
      for (let it = 0; it < 3; it++) { const deg = new Map(), inc = (n) => deg.set(n, (deg.get(n) || 0) + 1); out.forEach(p => { if (p) { inc(p.n0); inc(p.n1) } }); let ch = 0;
        out.forEach((p, i) => { if (!p) return; const d0 = deg.get(p.n0), d1 = deg.get(p.n1), hw = Math.max(p.HW[0], p.HW[p.HW.length - 1]);
          if (p.n0 === p.n1 && p.L < 30) { out[i] = null; ch++; return }
          if ((d0 === 1 || d1 === 1) && !(d0 === 1 && d1 === 1) && p.L < Math.max(15, hw + 4)) { out[i] = null; ch++; return }   // krátké slepé výběžky z křižovatky (< 15 m) pryč
          if (p.L < 5 && p.n0 !== p.n1 && d0 >= 3 && d1 >= 3 && nodes[p.n0].alias == null && nodes[p.n1].alias == null) { const a = nodes[p.n0], b = nodes[p.n1]; a.x = (a.x + b.x) / 2; a.z = (a.z + b.z) / 2; a.y = (a.y + b.y) / 2; b.alias = p.n0; out[i] = null; ch++ } });
        let moved = false; out.forEach(p => { if (!p) return; const a = res(p.n0), b = res(p.n1); if (a !== p.n0 || b !== p.n1) { p.n0 = a; p.n1 = b; moved = true } });
        if (moved) { const touched = new Set(); nodes.forEach((nd, ni) => { if (nd.alias != null) touched.add(res(ni)) }); out.forEach(p => { if (p && (touched.has(p.n0) || touched.has(p.n1))) fixEnds(p) }) }
        const pr = new Map(); out.forEach((p, i) => { if (!p || p.n0 === p.n1) return; const k = Math.min(p.n0, p.n1) * 1e6 + Math.max(p.n0, p.n1); let l = pr.get(k); if (!l) pr.set(k, l = []); l.push(i) });
        for (const l of pr.values()) { if (l.length < 2) continue; l.sort((a, b) => out[a].cls - out[b].cls || out[a].L - out[b].L); for (const i of l.slice(1)) if (out[i].L < 40) { out[i] = null; ch++ } }
        tot += ch; if (!ch) break }
      // 5) plynulé pokračování stejné silnice (uzel jen se 2 rameny, stejná třída, úhel > 120°) spojit do jedné
      for (let it = 0; it < 6; it++) { armsOf(); let ch = 0;
        nodes.forEach((nd, ni) => { if (nd.arms.length !== 2) return; const [[pa, ea], [pb, eb]] = nd.arms; if (pa === pb) return; const A = out[pa], B = out[pb]; if (!A || !B) return;
          if (A.cls !== B.cls || A.main !== B.main || JSON.stringify(A.bv || 0) !== JSON.stringify(B.bv || 0)) return; const da = dirAt(A, ea), db = dirAt(B, eb); if (da[0] * db[0] + da[1] * db[1] > -.5) return;
          const rev = q => ({ P: q.P.slice().reverse(), Y: q.Y.slice().reverse(), HW: q.HW.slice().reverse(), SW: q.SW.slice().reverse() });
          const a = ea === 1 ? A : rev(A), b = eb === 0 ? B : rev(B), n0 = ea === 1 ? A.n0 : A.n1, n1 = eb === 0 ? B.n1 : B.n0;
          const pc = Object.assign({}, A, { P: a.P.concat(b.P.slice(1)), Y: a.Y.concat(b.Y.slice(1)), HW: a.HW.concat(b.HW.slice(1)), SW: a.SW.concat(b.SW.slice(1)), n0, n1, sw: A.sw || B.sw }); arcl(pc);
          out[pa] = pc; out[pb] = null; nd.dead = 1; nd.arms = []; ch++; armsOf() });
        tot += ch; if (!ch) break }
      if (!tot) break }
    const roads = [], remap = new Map(); out.forEach((p, i) => { if (p) { remap.set(i, roads.length); roads.push(p) } });
    for (const nd of nodes) nd.arms = []; roads.forEach((p, pi) => { nodes[p.n0].arms.push({ pi, e: 0 }); nodes[p.n1].arms.push({ pi, e: 1 }) });
    return { roads, nodes };
  };

  // ------------------------------------------------------------------ plochy
  // o: { alt(x,z[,směr]), mat(road) → 'a'|'c', onDeck(x,z[,směr]) → bool, dy:{a,s,c,m} }; směr [tx,tz] u ramen silnic (paluba mostu jen pod silnicí, která vede po mostě)
  RN.geom = function (net, o) {
    const alt = o.alt, onDeck = o.onDeck || (() => false), roads = net.roads, nodes = net.nodes;
    const DY = Object.assign({ a: .02, s: .036, c: .044, m: .027, g: .03 }, o.dy || {});
    const G = { a: { p: [], u: [] }, c: { p: [], u: [] }, s: { p: [], u: [] }, k: { p: [], u: [] }, m: { p: [], u: [] }, g: { p: [], u: [] }, patches: [], feat: [], med: [] };
    let CD = null; const UV = 1 / 6, put = o.noMesh ? () => { } : (A, pts, dy, uvs) => { for (let k = 0; k < pts.length; k++) { const q = pts[k]; A.p.push(q[0], alt(q[0], q[1], CD) + dy, q[1]); if (uvs) A.u.push(uvs[k][0], uvs[k][1]); else A.u.push(q[0] * UV, q[1] * UV) } };
    const tri = (A, a, b, c, dy) => put(A, [a, b, c], dy), quad = (A, a, b, c, d, dy) => put(A, [a, b, c, a, c, d], dy);
    const trims = roads.map(() => [0, 0]), mouths = roads.map(() => [null, null]);
    const isMat = p => (o.mat ? o.mat(p) : 'a');
    // --- uzly
    for (const nd of nodes) {
      if (nd.dead || !nd.arms.length) continue; const O = [nd.x, nd.z];
      const arms = nd.arms.map(a => { const p = roads[a.pi], D = Math.min(p.L * .5, (p.HW[a.e ? p.HW.length - 1 : 0]) + 6), f = frame(p, a.e ? p.L - D : D);
        let dx = f.x - nd.x, dz = f.z - nd.z; const l = hyp(dx, dz) || 1; dx /= l; dz /= l; const w = a.e ? p.HW[p.HW.length - 1] : p.HW[0], sw = a.e ? p.SW[p.SW.length - 1] : p.SW[0];
        return { pi: a.pi, e: a.e, p, d: [dx, dz], n: [-dz, dx], ang: Math.atan2(dz, dx), w, sw: sw > .3 ? sw : 0, r: (p.bv && p.bv.r) || (RN.CLS[p.cls] ? RN.CLS[p.cls].r : 4), tL: 0, tR: 0, L: p.L } });
      arms.sort((a, b) => a.ang - b.ang); const n = arms.length;
      const eL = (A, t, off) => [O[0] + A.n[0] * (A.w + (off || 0)) + A.d[0] * t, O[1] + A.n[1] * (A.w + (off || 0)) + A.d[1] * t];
      const eR = (A, t, off) => [O[0] - A.n[0] * (A.w + (off || 0)) + A.d[0] * t, O[1] - A.n[1] * (A.w + (off || 0)) + A.d[1] * t];
      const corners = [];
      if (n >= 2) for (let k = 0; k < n; k++) {
        const A = arms[k], B = arms[(k + 1) % n]; let D = B.ang - A.ang; if (k === n - 1) D += 2 * Math.PI; if (n === 1) D = 2 * Math.PI;
        const c = { A, B, D, kind: 's' };
        if (D < Math.PI - .15) {
          // průsečík levé hrany A s pravou hranou B, oblouk obrubníku poloměru r
          const pA = eL(A, 0), pB = eR(B, 0), den = A.d[0] * (-B.d[1]) - A.d[1] * (-B.d[0]);
          if (Math.abs(den) > 1e-6) {
            const rx = pB[0] - pA[0], rz = pB[1] - pA[1], t = (rx * (-B.d[1]) - rz * (-B.d[0])) / den, u = (A.d[0] * rz - A.d[1] * rx) / den;
            const X = [pA[0] + A.d[0] * t, pA[1] + A.d[1] * t]; let r = Math.min(A.r, B.r); const h2 = D / 2, maxT = 9; let td = r / Math.tan(h2); if (td > maxT) { td = maxT; r = td * Math.tan(h2) }
            // oblouk jen když oba body dotyku leží před uzlem a nedaleko (jinak – různě široká ramena skoro v přímce – jen rovné spojení ústí)
            if (t + td >= -.05 && u + td >= -.05 && t + td < Math.min(16, A.L * .9) && u + td < Math.min(16, B.L * .9)) {
              const bx = A.d[0] + B.d[0], bz = A.d[1] + B.d[1], bl = hyp(bx, bz) || 1, Cc = [X[0] + bx / bl * r / Math.sin(h2), X[1] + bz / bl * r / Math.sin(h2)];
              const tA = Math.max(0, t + td), tB = Math.max(0, u + td), TA = eL(A, tA), TB = eR(B, tB); let a0 = Math.atan2(TA[1] - Cc[1], TA[0] - Cc[0]), a1 = Math.atan2(TB[1] - Cc[1], TB[0] - Cc[0]); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
              if (Math.abs(Math.abs(da) - (Math.PI - D)) < .25) {
                c.kind = 'f'; c.X = X; c.r = r; c.C = Cc; c.tA = tA; c.tB = tB;
                const m = Math.max(2, Math.ceil(Math.abs(da) * r / 1.2)); c.arc = []; for (let q = 0; q <= m; q++) { const aa = a0 + da * q / m; c.arc.push([Cc[0] + Math.cos(aa) * r, Cc[1] + Math.sin(aa) * r]) }
                A.tL = Math.max(A.tL, c.tA); B.tR = Math.max(B.tR, c.tB) } }
          }
        } else if (D > Math.PI + .15) { c.kind = 'r' }
        corners.push(c);
      }
      // ořez ramen (vozovka ramene začíná až za křižovatkou)
      for (const A of arms) { A.trim = n >= 2 ? Math.max(A.tL, A.tR, .3) : 0; trims[A.pi][A.e] = A.trim }
      nd.armsG = arms; nd.corners = corners;
    }
    // malé uzavřené plochy mezi silnicemi (ostrůvky menší než ~350 m², typicky spleť obslužných cest): vydláždit celé, bez chodníků kolem
    const noSW = new Uint8Array(roads.length); G.faces = [];
    { const idx = new Map(); nodes.forEach((nd, ni) => { if (nd.armsG) nd.armsG.forEach((A, k) => idx.set(A.pi * 2 + A.e, [ni, k])) });
      const seen = new Uint8Array(roads.length * 2);
      for (let p0 = 0; p0 < roads.length; p0++)for (let d0 = 0; d0 < 2; d0++) { if (seen[p0 * 2 + d0]) continue; const edges = []; let p = p0, d = d0, ok = true, guard = 0;
        while (guard++ < 40) { if (seen[p * 2 + d] && !(p === p0 && d === d0 && edges.length)) { ok = false; break } if (p === p0 && d === d0 && edges.length) break; seen[p * 2 + d] = 1; edges.push([p, d]);
          const eEnd = d === 0 ? 1 : 0, q = idx.get(p * 2 + eEnd); if (!q) { ok = false; break } const nd = nodes[q[0]], A = nd.armsG, nx = A[(q[1] - 1 + A.length) % A.length]; p = nx.pi; d = nx.e === 0 ? 0 : 1 }
        if (!ok || edges.length < 2 || edges.length > 6) continue;
        const poly = []; let L = 0; for (const [pi, dd] of edges) { const P = roads[pi].P; L += roads[pi].L; const seq = dd === 0 ? P : P.slice().reverse(); for (let i = 0; i < seq.length - 1; i++)poly.push(seq[i]) }
        let ar = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; ar += a[0] * b[1] - b[0] * a[1] } ar /= 2;
        if (ar > 0 && ar < 350 && L < 140) { G.faces.push({ poly, edges }); for (const [pi] of edges) noSW[pi] = 1 } } }
    for (const fc of G.faces) {   // výplň po buňkách 1 m (okraj leží pod vozovkou), rovina pro fyziku z uzlů
      const P = fc.poly, pf = []; let xa = 1e9, xb = -1e9, za = 1e9, zb = -1e9; for (const p of P) { pf.push(p[0], p[1]); xa = Math.min(xa, p[0]); xb = Math.max(xb, p[0]); za = Math.min(za, p[1]); zb = Math.max(zb, p[1]) }
      const pip = (x, z) => { let c = false; for (let i = 0, j = pf.length - 2; i < pf.length; j = i, i += 2) { const xi = pf[i], zi = pf[i + 1], xj = pf[j], zj = pf[j + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c } return c };
      for (let z = Math.floor(za); z < zb; z++)for (let x = Math.floor(xa); x < xb; x++) if (pip(x + .5, z + .5)) quad(G.a, [x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1], DY.a);
      let sy = 0, cnt = 0, cx = 0, cz = 0; for (const [pi, dd] of fc.edges) { const r = roads[pi]; for (let i = 0; i < r.P.length; i += 3) { sy += r.Y[i]; cx += r.P[i][0]; cz += r.P[i][1]; cnt++ } }
      G.patches.push({ poly: P, x: cx / cnt, z: cz / cnt, y: sy / cnt, a: sy / cnt, bx: 0, bz: 0, r: 0, face: 1 }) }
    // ořezy obou konců se musí vejít do délky silnice
    roads.forEach((p, pi) => { const t = trims[pi], s = t[0] + t[1]; if (s > p.L - .2) { const k = Math.max(0, p.L - .2) / (s || 1); t[0] *= k; t[1] *= k } });
    // --- plochy křižovatek a konců
    for (const nd of nodes) {
      if (nd.dead || !nd.armsG) continue; const arms = nd.armsG, n = arms.length, O = [nd.x, nd.z];
      for (const A of arms) { A.trim = trims[A.pi][A.e]; const f = frame(A.p, A.e ? A.p.L - A.trim : A.trim); let tx = f.tx, tz = f.tz; if (A.e) { tx = -tx; tz = -tz } const nx = -tz, nz = tx;
        A.mc = [f.x, f.z]; A.my = f.y; A.mL = [f.x + nx * f.w, f.z + nz * f.w]; A.mR = [f.x - nx * f.w, f.z - nz * f.w]; A.mn = [nx, nz]; A.mt = [tx, tz]; A.mw = f.w; A.msw = f.sw > .3 ? f.sw : 0; mouths[A.pi][A.e] = A }
      const B = [];   // obrys plochy (proti směru hodinových ručiček)
      const eL = (A, t, off) => [O[0] + A.n[0] * (A.w + (off || 0)) + A.d[0] * t, O[1] + A.n[1] * (A.w + (off || 0)) + A.d[1] * t];
      const eR = (A, t, off) => [O[0] - A.n[0] * (A.w + (off || 0)) + A.d[0] * t, O[1] - A.n[1] * (A.w + (off || 0)) + A.d[1] * t];
      if (n === 1) {   // slepá ulice: vozovka i chodníky končí rovně, napříč obrubník
        const A = arms[0], w = A.mw + (A.msw > 0 && !noSW[A.pi] ? A.msw : 0), c = A.mc, nn = A.mn, t = A.mt;
        const a = [c[0] - nn[0] * w, c[1] - nn[1] * w], b = [c[0] + nn[0] * w, c[1] + nn[1] * w], o = .22;
        if (!onDeck(c[0], c[1])) quad(G.k, a, b, [b[0] - t[0] * o, b[1] - t[1] * o], [a[0] - t[0] * o, a[1] - t[1] * o], DY.c);
        continue;
      } for (let k = 0; k < n; k++) {
        const c = nd.corners[k], A = c.A, Bn = c.B; B.push(A.mR, A.mL);
        if (c.kind === 'f') { for (const q of c.arc) B.push(q) }
        else if (c.kind === 'r') { const a0 = Math.atan2(A.n[1], A.n[0]), a1 = Math.atan2(-Bn.n[1], -Bn.n[0]); let da = a1 - a0; while (da < 0) da += 2 * Math.PI; const m = Math.max(2, Math.ceil(da * Math.max(A.w, Bn.w) / 1.2)); for (let q = 0; q <= m; q++) { const t = q / m, aa = a0 + da * t, rr = A.w + (Bn.w - A.w) * t; B.push([O[0] + Math.cos(aa) * rr, O[1] + Math.sin(aa) * rr]) } }
      }
      // zhustit obrys po ≤ 2 m a vějíř ze středu po kruzích → plocha sleduje povrch
      const BD = []; for (let i = 0; i < B.length; i++) { const a = B[i], b = B[(i + 1) % B.length], l = hyp(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(l / 2)); for (let q = 0; q < m; q++)BD.push([a[0] + (b[0] - a[0]) * q / m, a[1] + (b[1] - a[1]) * q / m]) }
      let mr = 0; for (const q of BD) mr = Math.max(mr, hyp(q[0] - O[0], q[1] - O[1])); const K = Math.max(1, Math.min(6, Math.ceil(mr / 2.2)));
      const cob = arms.every(A => isMat(A.p) === 'c'), T = cob ? G.c : G.a;
      for (let i = 0; i < BD.length; i++) { const a = BD[i], b = BD[(i + 1) % BD.length], P = (q, k) => [O[0] + (q[0] - O[0]) * k / K, O[1] + (q[1] - O[1]) * k / K];
        tri(T, O, P(a, 1), P(b, 1), DY.a); for (let k = 1; k < K; k++)quad(T, P(a, k), P(a, k + 1), P(b, k + 1), P(b, k), DY.a); G.feat.push([O[0], O[1], a[0], a[1], .9]) }
      // rovina pro fyziku (střed uzlu + ústí ramen)
      { let sx = 0, sz = 0, sy = 0, sxx = 0, szz = 0, sxz = 0, sxy = 0, szy = 0, cnt = 0; const addP = (x, z, y) => { x -= O[0]; z -= O[1]; sx += x; sz += z; sy += y; sxx += x * x; szz += z * z; sxz += x * z; sxy += x * y; szy += z * y; cnt++ };
        addP(O[0], O[1], nd.y); addP(O[0], O[1], nd.y); for (const A of arms) addP(A.mc[0], A.mc[1], A.my);
        let a = sy / cnt, bx = 0, bz = 0; if (cnt >= 4) { const M = [[cnt, sx, sz], [sx, sxx, sxz], [sz, sxz, szz]], v = [sy, sxy, szy], det = m3 => m3[0][0] * (m3[1][1] * m3[2][2] - m3[1][2] * m3[2][1]) - m3[0][1] * (m3[1][0] * m3[2][2] - m3[1][2] * m3[2][0]) + m3[0][2] * (m3[1][0] * m3[2][1] - m3[1][1] * m3[2][0]), d0 = det(M);
          if (Math.abs(d0) > 1e-6) { const rep = (c) => M.map((row, i) => row.map((x, j) => j === c ? v[i] : x)); a = det(rep(0)) / d0; bx = det(rep(1)) / d0; bz = det(rep(2)) / d0 } }
        G.patches.push({ poly: B, x: O[0], z: O[1], y: nd.y, a, bx, bz, r: mr }) }
      // chodníky a obrubníky kolem rohů
      for (const c of nd.corners) {
        const A = c.A, Bn = c.B, sa = A.msw, sb = Bn.msw; if (!(sa > 0 && sb > 0) || noSW[A.pi] || noSW[Bn.pi]) continue;   // chodník kolem rohu jen když ho mají obě ramena
        // cesta obrubníku od ústí A k ústí B a normála ven (ke zdem)
        const path = [];
        path.push({ p: A.mL, n: A.mn, s: sa });
        if (c.kind === 'f') { if (A.trim > c.tA + .05) path.push({ p: eL(A, c.tA), n: A.n, s: sa }); c.arc.forEach((q, i) => { const t = i / (c.arc.length - 1), s = sa + (sb - sa) * t, nx = c.C[0] - q[0], nz = c.C[1] - q[1], l = hyp(nx, nz) || 1; path.push({ p: q, n: [nx / l, nz / l], s, arc: 1 }) }); if (Bn.trim > c.tB + .05) path.push({ p: eR(Bn, c.tB), n: [-Bn.n[0], -Bn.n[1]], s: sb }) }
        else if (c.kind === 'r') { const a0 = Math.atan2(A.n[1], A.n[0]), a1 = Math.atan2(-Bn.n[1], -Bn.n[0]); let da = a1 - a0; while (da < 0) da += 2 * Math.PI; if (A.trim > .05) path.push({ p: eL(A, 0), n: A.n, s: sa }); const m = Math.max(2, Math.ceil(da * Math.max(A.w, Bn.w) / 1.2)); for (let q = 0; q <= m; q++) { const t = q / m, aa = a0 + da * t, rr = A.w + (Bn.w - A.w) * t, cx = Math.cos(aa), cz = Math.sin(aa); path.push({ p: [O[0] + cx * rr, O[1] + cz * rr], n: [cx, cz], s: sa + (sb - sa) * t }) } if (Bn.trim > .05) path.push({ p: eR(Bn, 0), n: [-Bn.n[0], -Bn.n[1]], s: sb }) }
        else { if (A.trim > .05) path.push({ p: eL(A, 0), n: A.n, s: sa }); if (Bn.trim > .05) path.push({ p: eR(Bn, 0), n: [-Bn.n[0], -Bn.n[1]], s: sb }) }
        path.push({ p: Bn.mR, n: [-Bn.mn[0], -Bn.mn[1]], s: sb });
        // vnější hrana: u oblouku menšího než chodník roh ostrý (průsečík vnějších hran)
        let X2 = null; if (c.kind === 'f' && c.r - Math.max(sa, sb) < .25) { const h2 = c.D / 2, bx = A.d[0] + Bn.d[0], bz = A.d[1] + Bn.d[1], bl = hyp(bx, bz) || 1, dd = (Math.max(sa, sb)) / Math.sin(h2); X2 = [c.X[0] + bx / bl * dd, c.X[1] + bz / bl * dd] }
        const outer = (q, s) => q.arc && X2 ? X2 : q.arc ? [q.p[0] + q.n[0] * Math.min(s, c.r - .05), q.p[1] + q.n[1] * Math.min(s, c.r - .05)] : [q.p[0] + q.n[0] * s, q.p[1] + q.n[1] * s];
        for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1]; if (onDeck(a.p[0], a.p[1]) || onDeck(b.p[0], b.p[1])) continue; if (hyp(b.p[0] - a.p[0], b.p[1] - a.p[1]) < .02) continue;
          quad(G.s, a.p, outer(a, a.s), outer(b, b.s), b.p, DY.s);
          const ka = q => q.arc ? [q.p[0] + q.n[0] * Math.min(.18, c.r - .05), q.p[1] + q.n[1] * Math.min(.18, c.r - .05)] : [q.p[0] + q.n[0] * .18, q.p[1] + q.n[1] * .18]; quad(G.k, a.p, ka(a), ka(b), b.p, DY.c) }
      }
    }
    // --- ramena: vozovka, chodníky, obrubníky, značení
    roads.forEach((p, pi) => {
      const t = trims[pi], s0 = Math.max(0, t[0] - .4), s1 = Math.min(p.L, p.L - t[1] + .4); const T = isMat(p) === 'c' ? G.c : G.a;
      if (s1 - s0 > .1) {
        const m = Math.max(1, Math.ceil((s1 - s0) / 1.5)), XS = [-1, -.5, 0, .5, 1]; let prev = null;
        for (let q = 0; q <= m; q++) { const f = frame(p, s0 + (s1 - s0) * q / m), nx = -f.tz, nz = f.tx, row = XS.map(o2 => [f.x + nx * f.w * o2, f.z + nz * f.w * o2]); CD = [f.tx, f.tz];
          const sl = f.sw > .3 && !noSW[pi] ? f.sw : 0, side = sl ? [[f.x + nx * f.w, f.z + nz * f.w], [f.x + nx * (f.w + .18), f.z + nz * (f.w + .18)], [f.x + nx * (f.w + sl), f.z + nz * (f.w + sl)], [f.x - nx * f.w, f.z - nz * f.w], [f.x - nx * (f.w + .18), f.z - nz * (f.w + .18)], [f.x - nx * (f.w + sl), f.z - nz * (f.w + sl)]] : null;
          const cur = { row, side, deck: onDeck(f.x, f.z, CD) };
          if (prev) { for (let j = 0; j < 4; j++)quad(T, prev.row[j], prev.row[j + 1], cur.row[j + 1], cur.row[j], DY.a);
            if (prev.side && cur.side && !prev.deck && !cur.deck) { quad(G.s, prev.side[0], prev.side[2], cur.side[2], cur.side[0], DY.s); quad(G.s, prev.side[3], prev.side[5], cur.side[5], cur.side[3], DY.s); quad(G.k, prev.side[0], prev.side[1], cur.side[1], cur.side[0], DY.c); quad(G.k, prev.side[3], prev.side[4], cur.side[4], cur.side[3], DY.c) } }
          prev = cur }
      }
      // vodorovné značení: 1. třída krajnice + přerušovaná osa, vedlejší jen osa (kde je vozovka ≥ 5,6 m), uličky nic
      const ms0 = t[0] + 1.2, ms1 = p.L - t[1] - 1.2; if (ms1 - ms0 < 4 || isMat(p) === 'c') return;
      const line = (off, dash, minW) => { let s = ms0; while (s < ms1) { let e = dash ? Math.min(ms1, s + 3) : ms1; const m2 = Math.max(1, Math.ceil((e - s) / 1.5)); let pv = null;
          for (let q = 0; q <= m2; q++) { const f = frame(p, s + (e - s) * q / m2), nx = -f.tz, nz = f.tx, oo = typeof off === 'function' ? off(f) : off; CD = [f.tx, f.tz]; if (Math.abs(oo) > f.w - .1 || f.w < (minW || 0)) { pv = null; continue } const a = [f.x + nx * (oo - .06), f.z + nz * (oo - .06)], b = [f.x + nx * (oo + .06), f.z + nz * (oo + .06)]; if (pv) quad(G.m, pv[0], pv[1], b, a, DY.m); pv = [a, b] }
          s = dash ? s + 9 : ms1 } };
      if (p.bv) {   // bulvár: střední zelený pás s obrubou, u pásu plné čáry, mezi pruhy přerušované, krajnice; okruh objezdu jen krajnice
        const bv = p.bv, M = f => bv.med ? Math.max(0, Math.min(bv.med, f.w - ((bv.hw || f.w) - bv.med))) : 0;
        line(f => f.w - .3, 0, 3.2); line(f => -(f.w - .3), 0, 3.2); if (bv.rb) return;
        line(f => M(f) > .35 ? M(f) + .3 : 99, 0); line(f => M(f) > .35 ? -(M(f) + .3) : 99, 0); line(f => M(f) > .35 ? 99 : 0, 1, 2.6);
        line(f => { const m = M(f); return f.w - m >= 6 ? (m + f.w) / 2 : 99 }, 1); line(f => { const m = M(f); return f.w - m >= 6 ? -(m + f.w) / 2 : 99 }, 1);
        if (bv.med) { const m2 = Math.max(1, Math.ceil((ms1 - ms0) / 1.5)); let pv = null; const seg = [];
          for (let q = 0; q <= m2; q++) { const sq = ms0 + (ms1 - ms0) * q / m2, f = frame(p, sq), m = M(f), nx = -f.tz, nz = f.tx; CD = [f.tx, f.tz];
            if (m < .25 || onDeck(f.x, f.z, CD)) { pv = null; continue } const at = o2 => [f.x + nx * o2, f.z + nz * o2], e = Math.min(.22, m * .4);
            const cur = [at(-m), at(-m + e), at(m - e), at(m)];
            if (pv) { quad(G.k, pv[0], pv[1], cur[1], cur[0], DY.g + .002); quad(G.g, pv[1], pv[2], cur[2], cur[1], DY.g); quad(G.k, pv[2], pv[3], cur[3], cur[2], DY.g + .002) }
            pv = cur; seg.push([f.x, f.z, nx, nz, m, sq]) }
          if (seg.length > 1) G.med.push({ pi, pts: seg }) }
        return }
      if (p.cls === 1) { line(0, 1, 2.6); line(f => f.w - .3, 0, 3.2); line(f => -(f.w - .3), 0, 3.2) } else if (p.cls === 2) line(0, 1, 2.8);
    });
    G.trims = trims; G.mouths = mouths;
    return G;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RN; else root.RNET = RN;
})(typeof window !== 'undefined' ? window : globalThis);
