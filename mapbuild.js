// HOF-ONE – sestavení herní mapy Broumova z dat editoru (běží v editoru mapy /mapa, jde spustit i v Node pro testy).
// Vstup: herní JSON mapy (maps/broumov.json nebo uložený koncept) + upravené silnice, domy, mosty a objekty z editoru.
// Výstup: stejný formát, jaký čte hra (buildBroumov): silnice s výškovým profilem, šířkami a chodníky, mosty, polňačky, cesty v zahradě, objekty.
// Silnice mají 3 třídy: 1 = silnice 1. třídy (hlavní tahy), 2 = vedlejší silnice, 3 = městská ulička.
(function (root) {
  'use strict';
  const MB = {};
  MB.CLS = {
    1: { hw: 3.75, sw: 2.0, name: 'Silnice 1. třídy', col: '#f2b632' },
    2: { hw: 3.0, sw: 1.5, name: 'Vedlejší silnice', col: '#f4f4f0' },
    3: { hw: 2.0, sw: 0, name: 'Městská ulička', col: '#b9b4aa' }
  };
  // bulvár / kruhový objezd: silnice s vlastní šířkou (bv {hw, sw, med, he, se, t0, t1, rb}) – med = polovina středního pásu, he/se = šířka na koncích, t0/t1 = délka náběhu na začátku/konci, rb = okruh kruhového objezdu (bez osy)
  MB.rhw = r => (r && r.bv && r.bv.hw) || (MB.CLS[r.cls] || MB.CLS[2]).hw;
  MB.rsw = r => (r && r.bv && r.bv.sw != null) ? r.bv.sw : (MB.CLS[r.cls] || MB.CLS[2]).sw;
  // objekty, které jde v editoru přidat (typ → název, kolize [polovina šířky, polovina hloubky, výška] nebo null)
  MB.OBJ = {
    tree: { n: 'Listnatý strom', col: [.3, .3, 6] },
    pine: { n: 'Jehličnatý strom', col: [.3, .3, 6] },
    bush: { n: 'Keř', col: null },
    lamp: { n: 'Pouliční lampa', col: [.12, .12, 5] },
    bench: { n: 'Lavička', col: [.9, .3, .5] },
    bin: { n: 'Odpadkový koš', col: [.25, .25, 1] },
    stop: { n: 'Autobusová zastávka', col: [2, .8, 2.6] },
    sign: { n: 'Dopravní značka', col: [.06, .06, 2.4] },
    hydrant: { n: 'Hydrant', col: [.15, .15, .8] },
    cone: { n: 'Kužel', col: null },
    barrier: { n: 'Zábrana', col: [1, .2, 1] },
    car: { n: 'Zaparkované auto', col: [2.25, .95, 1.5] },
    container: { n: 'Kontejner', col: [1.1, .8, 1.5] },
    statue: { n: 'Socha / sloup', col: [.5, .5, 3] }
  };
  const sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t) };
  const b64 = s => { if (typeof atob === 'function') { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u } return new Uint8Array(Buffer.from(s, 'base64')) };

  // ---------------------------------------------------------------- terén (nadmořská výška, mřížka 6 m)
  MB.terrain = function (D) {
    const g = D.hgrid, u8 = b64(g.b64), q = new Uint16Array(u8.buffer, u8.byteOffset, u8.byteLength >> 1), nx = g.nx, nz = g.nz;
    const f = (x, z) => { let fx = (x - g.x0) / g.cell, fz = (z - g.z0) / g.cell; fx = fx < 0 ? 0 : fx > nx - 1.001 ? nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > nz - 1.001 ? nz - 1.001 : fz;
      const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * nx + i;
      return g.hmin + ((q[k] * (1 - tx) + q[k + 1] * tx) * (1 - tz) + (q[k + nx] * (1 - tx) + q[k + nx + 1] * tx) * tz) / 10 };
    return f;
  };

  // ---------------------------------------------------------------- geometrie
  MB.dp = function (P, eps) {          // Douglas–Peucker: zjednoduší hustou osu na řídké body k editaci
    if (P.length < 3) return P.slice();
    const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]];
    while (st.length) { const [a, b] = st.pop(); let md = -1, mi = -1; const ax = P[a][0], az = P[a][1], dx = P[b][0] - ax, dz = P[b][1] - az, L = Math.hypot(dx, dz) || 1e-9;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((P[i][0] - ax) * dz - (P[i][1] - az) * dx) / L; if (d > md) { md = d; mi = i } }
      if (md > eps) { keep[mi] = 1; st.push([a, mi], [mi, b]) } }
    return P.filter((p, i) => keep[i]);
  };
  MB.len = P => { let s = 0; for (let i = 1; i < P.length; i++)s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s };
  // osa silnice z řídkých bodů editoru: zaoblené rohy (Chaikin, nejvýš 6 m od rohu), pak body po ~2 m
  MB.densify = function (S, step) {
    step = step || 2; let P = S.map(p => [p[0], p[1]]);
    for (let it = 0; it < 2 && P.length > 2; it++) { const Q = [P[0]];
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, c = Math.min(.25, 6 / L);
        if (i > 0) Q.push([a[0] + (b[0] - a[0]) * c, a[1] + (b[1] - a[1]) * c]); if (i < P.length - 2) Q.push([b[0] - (b[0] - a[0]) * c, b[1] - (b[1] - a[1]) * c]) }
      Q.push(P[P.length - 1]); P = Q }
    const s = [0]; for (let i = 1; i < P.length; i++)s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = s[s.length - 1]; if (L < 1e-6) return [P[0].slice()];
    const n = Math.max(1, Math.ceil(L / step)), out = []; let k = 0;
    for (let m = 0; m <= n; m++) { const t = L * m / n; while (k < s.length - 2 && s[k + 1] < t) k++; const u = (t - s[k]) / ((s[k + 1] - s[k]) || 1e-9); out.push([P[k][0] + (P[k + 1][0] - P[k][0]) * u, P[k][1] + (P[k + 1][1] - P[k][1]) * u]) }
    return out;
  };
  MB.area = P => { let a = 0; const n = P.length >> 1; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += P[2 * i] * P[2 * j + 1] - P[2 * j] * P[2 * i + 1] } return a / 2 };
  MB.inPoly = (x, z, P) => { let c = false; const n = P.length >> 1; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = P[2 * i], zi = P[2 * i + 1], xj = P[2 * j], zj = P[2 * j + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c } return c };
  // nejmenší opsaný obdélník (rotující posuvné měřítko přes hrany konvexního obalu)
  MB.minRect = function (P) {
    const pts = []; for (let i = 0; i < P.length; i += 2)pts.push([P[i], P[i + 1]]); pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p) }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p) }
    const H = lo.slice(0, -1).concat(up.slice(0, -1)); let best = null;
    for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of H) { const u = p[0] * ux + p[1] * uz, v = -p[0] * uz + p[1] * ux; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v }
      const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, ux, uz, u0, u1, v0, v1 } }
    if (!best) return { box: [P[0], P[1], P[0], P[1], P[0], P[1], P[0], P[1]], w: 0, d: 0 };
    const { ux, uz, u0, u1, v0, v1 } = best, c = (u, v) => [u * ux - v * uz, u * uz + v * ux], q = [c(u0, v0), c(u1, v0), c(u1, v1), c(u0, v1)];
    return { box: q.flat().map(v => Math.round(v * 10) / 10), w: Math.min(u1 - u0, v1 - v0), d: Math.max(u1 - u0, v1 - v0) };
  };

  // ---------------------------------------------------------------- domy
  MB.WALLC = [0xf0e6d2, 0xe8d9b5, 0xf5f1e8, 0xd9c7a3, 0xe3c9a8, 0xc9b79a, 0xf2dcc0, 0xd6d0c4, 0xe9e2d0, 0xbfb6a8, 0xd8b98f, 0xa8a49c];
  MB.ROOFC = [0xa8432b, 0x8f3a26, 0x6b4a3a, 0x4a4a4c, 0x5b5f63, 0x7a3b2e, 0x9a5b3d, 0x3c3f44];
  MB.wallH = n => n <= 1 ? 3.6 : .6 + 2.8 * n;
  MB.floorsOf = (b, hs) => { const P = b[9]; let s = 0, n = 0; for (let i = 0; i < P.length; i += 2) { s += hs(P[i], P[i + 1]); n++ } const h = b[3] - s / n; return Math.max(1, Math.min(12, h < 4.4 ? 1 : Math.round((h - .6) / 2.8))) };
  // dům z půdorysu a vlastností: [typ, střecha, spodek, vršek zdí, výška střechy, barva zdí, barva střechy, odsazení valby, obdélník, půdorys, dvory]
  MB.house = function (hs, P, o) {
    o = o || {}; if (MB.area(P) < 0) { const Q = []; for (let i = P.length - 2; i >= 0; i -= 2)Q.push(P[i], P[i + 1]); P = Q }
    let s = 0, mn = 1e9, n = 0; for (let i = 0; i < P.length; i += 2) { const y = hs(P[i], P[i + 1]); s += y; if (y < mn) mn = y; n++ }
    const gm = s / n, mr = MB.minRect(P), sh = Math.max(2, mr.w), rt = o.rt == null ? 2 : o.rt, fl = o.floors || 2;
    const rh = rt === 0 ? 0 : Math.max(1.2, Math.min(4.8, sh * .38)), ins = rt === 2 ? Math.max(.6, Math.min(4.2, sh * .45)) : 1.3;
    return [o.t || 5, rt, Math.round((mn - 1.5) * 10) / 10, Math.round((gm + MB.wallH(fl)) * 10) / 10, Math.round(rh * 10) / 10, o.wc != null ? o.wc : MB.WALLC[0], o.rc != null ? o.rc : MB.ROOFC[0], Math.round(ins * 100) / 100, mr.box, P.map(v => Math.round(v * 10) / 10), o.holes || []];
  };

  // ---------------------------------------------------------------- data editoru z herního JSONu
  MB.toEdit = function (D) {
    const E = { roads: [], houses: D.b, objs: [], mbr: (D.mbr || []).map(b => b.slice()) };
    for (const r of D.roads) {
      const P = []; for (let i = 0; i < r[3].length; i += 3)P.push([r[3][i], r[3][i + 1]]);
      let S; if (r[8] && r[8].length >= 4) { S = []; for (let i = 0; i < r[8].length; i += 2)S.push([r[8][i], r[8][i + 1]]) } else S = MB.dp(P, .3);
      let cls = r[7]; if (!cls) { if (r[1]) cls = 1; else { const hw = (r[5] && r[5].length ? r[5].slice().sort((a, b) => a - b)[r[5].length >> 1] : r[0] / 2); cls = 2 * hw >= 5.2 ? 2 : 3 } }
      const e = { cls, sw: !!r[2], S, z19: r[4] === 2 }; if (r[9] && typeof r[9] === 'object') e.bv = JSON.parse(JSON.stringify(r[9])); E.roads.push(e);
    }
    for (const o of D.obj || []) E.objs.push(o.slice());
    for (const t of D.t || []) E.objs.push(['tree', t[0], t[1], 0, 1]);
    return E;
  };

  // ---------------------------------------------------------------- vzdálenost ke zdem domů (prostorová mřížka hran)
  MB.wallIndex = function (B) {
    const C = 8, H = new Map(), key = (a, b) => (a + 2048) * 4096 + (b + 2048), edges = [], polys = [];
    B.forEach((b, bi) => { const P = b[9], n = P.length >> 1; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = P[2 * i], az = P[2 * i + 1], bx = P[2 * j], bz = P[2 * j + 1]; edges.push([ax, az, bx, bz, bi]);
        if (ax < x0) x0 = ax; if (ax > x1) x1 = ax; if (az < z0) z0 = az; if (az > z1) z1 = az;
        const e = edges.length - 1; for (let a = Math.floor(Math.min(ax, bx) / C); a <= Math.floor(Math.max(ax, bx) / C); a++)for (let c = Math.floor(Math.min(az, bz) / C); c <= Math.floor(Math.max(az, bz) / C); c++) { const k = key(a, c); let l = H.get(k); if (!l) H.set(k, l = []); l.push(e) } }
      polys.push([x0, x1, z0, z1]) });
    return {
      dist(x, z, R) {   // vzdálenost k nejbližší zdi do R (0 = uvnitř domu)
        let best = R; const a0 = Math.floor((x - R) / C), a1 = Math.floor((x + R) / C), c0 = Math.floor((z - R) / C), c1 = Math.floor((z + R) / C), seen = new Set();
        for (let a = a0; a <= a1; a++)for (let c = c0; c <= c1; c++) { const l = H.get(key(a, c)); if (!l) continue;
          for (const e of l) { if (seen.has(e)) continue; seen.add(e); const [ax, az, bx, bz, bi] = edges[e], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9; let t = ((x - ax) * dx + (z - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
            const d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < best) { const p = polys[bi]; if (x > p[0] && x < p[1] && z > p[2] && z < p[3] && MB.inPoly(x, z, B[bi][9])) return 0; best = d } } }
        return best }
    };
  };

  // ---------------------------------------------------------------- prostorová mřížka úseků (křižovatky)
  function segIndex(items) {
    const C = 10, H = new Map(), key = (a, b) => (a + 2048) * 4096 + (b + 2048);
    items.forEach((it, ii) => { const P = it.P; for (let j = 0; j < P.length - 1; j++) { const a = P[j], b = P[j + 1];
      for (let u = Math.floor(Math.min(a[0], b[0]) / C); u <= Math.floor(Math.max(a[0], b[0]) / C); u++)for (let v = Math.floor(Math.min(a[1], b[1]) / C); v <= Math.floor(Math.max(a[1], b[1]) / C); v++) { const k = key(u, v); let l = H.get(k); if (!l) H.set(k, l = []); l.push(ii, j) } } });
    return function near(x, z, R, skip) {   // nejbližší úsek každé jiné cesty: Map(ii → [d, j, t])
      const out = new Map();
      for (let u = Math.floor((x - R) / C); u <= Math.floor((x + R) / C); u++)for (let v = Math.floor((z - R) / C); v <= Math.floor((z + R) / C); v++) { const l = H.get(key(u, v)); if (!l) continue;
        for (let q = 0; q < l.length; q += 2) { const ii = l[q], j = l[q + 1]; if (ii === skip) continue; const P = items[ii].P, a = P[j], b = P[j + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9;
          let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (d > R) continue; const o = out.get(ii); if (!o || d < o[0]) out.set(ii, [d, j, t]) } }
      return out };
  }

  // ---------------------------------------------------------------- řešič: nejmenší čtverce přes normální rovnice, PCG se symetrickým Gauss-Seidelem
  function solveLS(N, eqs, x0, maxIt) {
    // eqs: pole [cols[], vals[], rhs]; sestaví AᵀA a Aᵀb v CSR
    const rows = Array.from({ length: N }, () => new Map()), bb = new Float64Array(N);
    for (const [c, v, r] of eqs) { for (let i = 0; i < c.length; i++) { bb[c[i]] += v[i] * r; const R = rows[c[i]]; for (let j = 0; j < c.length; j++)R.set(c[j], (R.get(c[j]) || 0) + v[i] * v[j]) } }
    const ptr = new Int32Array(N + 1); for (let i = 0; i < N; i++)ptr[i + 1] = ptr[i] + rows[i].size;
    const col = new Int32Array(ptr[N]), val = new Float64Array(ptr[N]), dg = new Float64Array(N);
    for (let i = 0; i < N; i++) { const ks = [...rows[i].keys()].sort((a, b) => a - b); let p = ptr[i]; for (const k of ks) { col[p] = k; val[p] = rows[i].get(k); if (k === i) dg[i] = val[p]; p++ } }
    const mul = (x, y) => { for (let i = 0; i < N; i++) { let s = 0; for (let p = ptr[i]; p < ptr[i + 1]; p++)s += val[p] * x[col[p]]; y[i] = s } };
    const prec = (r, z) => {   // symetrický Gauss-Seidel
      for (let i = 0; i < N; i++) { let s = r[i]; for (let p = ptr[i]; p < ptr[i + 1]; p++) { const c = col[p]; if (c >= i) break; s -= val[p] * z[c] } z[i] = s / dg[i] }
      for (let i = 0; i < N; i++)z[i] *= dg[i];
      for (let i = N - 1; i >= 0; i--) { let s = z[i]; for (let p = ptr[i + 1] - 1; p >= ptr[i]; p--) { const c = col[p]; if (c <= i) break; s -= val[p] * z[c] } z[i] = s / dg[i] } };
    const x = Float64Array.from(x0), r = new Float64Array(N), z = new Float64Array(N), p = new Float64Array(N), q = new Float64Array(N);
    mul(x, q); for (let i = 0; i < N; i++)r[i] = bb[i] - q[i];
    let bn = 0; for (let i = 0; i < N; i++)bn += bb[i] * bb[i]; bn = Math.sqrt(bn) || 1;
    prec(r, z); p.set(z); let rz = 0; for (let i = 0; i < N; i++)rz += r[i] * z[i]; let it = 0, res = 1;
    for (; it < (maxIt || 3000); it++) {
      let rn = 0; for (let i = 0; i < N; i++)rn += r[i] * r[i]; res = Math.sqrt(rn) / bn; if (res < 1e-9) break;
      mul(p, q); let pq = 0; for (let i = 0; i < N; i++)pq += p[i] * q[i]; const al = rz / pq;
      for (let i = 0; i < N; i++) { x[i] += al * p[i]; r[i] -= al * q[i] }
      prec(r, z); let rz2 = 0; for (let i = 0; i < N; i++)rz2 += r[i] * z[i]; const be = rz2 / rz; rz = rz2; for (let i = 0; i < N; i++)p[i] = z[i] + be * p[i];
    }
    return { x, it, res };
  }

  // ---------------------------------------------------------------- hlavní sestavení
  // D = herní JSON (změní se na místě), E = data editoru {roads:[{cls,sw,S,z19}], houses, objs, mbr:[[x0,z0,x1,z1]]}
  MB.build = function (D, E, log) {
    log = log || (() => { }); const t0 = Date.now(), hs = MB.terrain(D);
    D.b = E.houses;
    // 1) osy po 2 m, šířky podle třídy, u zdí zúžit
    const WI = MB.wallIndex(D.b), conflicts = [], R = [];
    for (const [ri, e] of E.roads.entries()) {
      if (!e.S || e.S.length < 2 || MB.len(e.S) < 1) continue;
      const P = MB.densify(e.S, 2), C = MB.CLS[e.cls] || MB.CLS[2], bv = e.bv, hw0 = MB.rhw(e), sw0 = e.sw ? MB.rsw(e) : 0, n = P.length;
      // bulvár: šířka po vrcholech s náběhem na koncích (he/se → hw/sw na délce t0, na konci t1)
      const SL = [0]; for (let i = 1; i < n; i++)SL.push(SL[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const tap = (i, full, end) => { if (!bv) return full; const L = SL[n - 1], a = bv.t0 ? Math.min(1, SL[i] / bv.t0) : 1, b = bv.t1 ? Math.min(1, (L - SL[i]) / bv.t1) : 1, k = sm(Math.min(a, b)); return end + (full - end) * k };
      const HWT = P.map((p, i) => tap(i, hw0, bv && bv.he != null ? bv.he : hw0)), SWT = P.map((p, i) => tap(i, sw0, bv && bv.se != null && e.sw ? bv.se : sw0));
      // šířka u zdí: nejdřív minimum v okně ±12 m, pak klouzavý průměr ±12 m → zúžení i chodník se mění plynule (náběh ~24 m), nikdy ne víc než dovolí zeď
      const WN = 6, cap = P.map((p, i) => WI.dist(p[0], p[1], HWT[i] + SWT[i] + 1.5) - .4), cm = cap.map((c, i) => { let m = c; for (let k = Math.max(0, i - WN); k <= Math.min(n - 1, i + WN); k++)m = Math.min(m, cap[k]); return m });
      const cs = cm.map((c, i) => { let s = 0, m = 0; for (let k = Math.max(0, i - WN); k <= Math.min(n - 1, i + WN); k++) { s += cm[k]; m++ } return Math.min(s / m, cap[i]) });
      const HW = [], SW = []; let bad = null;
      for (let i = 0; i < n; i++) { const hm = HWT[i], sm0 = SWT[i], h = Math.max(1.6, Math.min(hm, cs[i])); let s = Math.max(0, Math.min(sm0, cs[i] - h)); if (s < .5) s = 0; HW.push(h); SW.push(s);
        const short = h < hm - .05 || (sm0 > 0 && s < sm0 - .05);
        if (short && !bad) bad = { ri, i0: i, x: P[i][0], z: P[i][1], k: h < hm - .05 ? 'vozovka' : 'chodník' }; if (!short && bad) { bad.i1 = i; conflicts.push(bad); bad = null } }
      if (bad) { bad.i1 = n - 1; conflicts.push(bad) }
      { let i = 0; while (i < n) { if (!SW[i]) { i++; continue } let j = i; while (j < n && SW[j]) j++; if (j - i < 5) for (let k = i; k < j; k++)SW[k] = 0; i = j } }   // krátké kousky chodníku (< 10 m) ne
      R.push({ ri, e, P, HW, SW, cls: e.cls });
    }
    log('osy a šířky', R.length);
    // 2) polňačky a cesty v zahradě (beze změny tvaru)
    const F = D.farm.map(f => { const P = []; for (let i = 0; i < f[1].length; i += 3)P.push([f[1][i], f[1][i + 1]]); return { t: f[0], P } });
    const G = (D.garden || []).map(g => { const P = []; for (let i = 0; i < g.length; i += 2)P.push([g[i], g[i + 1]]); return { t: 'g', P } });
    // 3) výškový profil: blízko terénu, hladký podél, stejné výšky tam, kde se plochy překrývají
    const items = R.map(r => ({ P: r.P, lam: 2401, hw: i => r.HW[i] + (r.SW[i] > .3 ? r.SW[i] : 0), road: r }))
      .concat(F.map(f => ({ P: f.P, lam: 150, hw: () => f.t === 'p' ? 2.2 : 2.5, farm: f })), G.map(g => ({ P: g.P, lam: 600, hw: () => 1.7, gar: g })));
    const off = []; let N = 0; for (const it of items) { off.push(N); N += it.P.length }
    const RV = D.river, RVP = RV.p, RVW = RV.hw, RVL = RV.lv, nRV = RVP.length >> 1;
    const rvIdx = new Map(); for (let k = 0; k < nRV; k++) { const kk = Math.floor(RVP[2 * k] / 20) * 4096 + Math.floor(RVP[2 * k + 1] / 20); let l = rvIdx.get(kk); if (!l) rvIdx.set(kk, l = []); l.push(k) }
    const rvNear = (x, z) => { let bd = 1e9, bk = -1; const a = Math.floor(x / 20), c = Math.floor(z / 20); for (let u = a - 2; u <= a + 2; u++)for (let v = c - 2; v <= c + 2; v++) { const l = rvIdx.get(u * 4096 + v); if (l) for (const k of l) { const d = Math.hypot(RVP[2 * k] - x, RVP[2 * k + 1] - z); if (d < bd) { bd = d; bk = k } } } return [bd, bk] };
    const MBR = (E.mbr || []).map(b => { const L = Math.hypot(b[2] - b[0], b[3] - b[1]) || 1; return { ax: b[0], az: b[1], ux: (b[2] - b[0]) / L, uz: (b[3] - b[1]) / L, L } });
    const inMBR = (x, z) => MBR.some(b => { const dx = x - b.ax, dz = z - b.az, t = dx * b.ux + dz * b.uz; return t >= -.5 && t <= b.L + .5 && Math.abs(-dx * b.uz + dz * b.ux) < 4.5 });
    const T = new Float64Array(N), WT = new Float64Array(N), FREE = new Uint8Array(N), X0 = new Float64Array(N);
    items.forEach((it, ii) => { it.P.forEach((p, i) => { const k = off[ii] + i, t = hs(p[0], p[1]); T[k] = t; WT[k] = 1; X0[k] = t;
      const [d, rk] = rvNear(p[0], p[1]); if (rk >= 0 && d < RVW[rk] + 1.5 && t < RVL[rk] + .6) WT[k] = 0; if (it.road && inMBR(p[0], p[1])) { WT[k] = 0; FREE[k] = 1 } }) });
    // teplý start z dosavadního profilu (rychlejší výpočet)
    for (const [ii, it] of items.entries()) if (it.farm) { const f = D.farm[F.indexOf(it.farm)]; if (f && f[1].length / 3 === it.P.length) it.P.forEach((p, i) => X0[off[ii] + i] = f[1][3 * i + 2]) }
    const eqs = []; for (let k = 0; k < N; k++) { const w = Math.sqrt(Math.max(WT[k], 1e-3)); eqs.push([[k], [w], w * T[k]]) }
    items.forEach((it, ii) => { const l = Math.sqrt(it.lam), o = off[ii]; for (let i = 1; i < it.P.length - 1; i++)eqs.push([[o + i - 1, o + i, o + i + 1], [l, -2 * l, l], 0]) });
    const near = segIndex(items), mu = Math.sqrt(300); let nc = 0;
    items.forEach((it, ii) => { const o = off[ii]; it.P.forEach((p, i) => { if (FREE[o + i]) return;
      for (const [jj, [d, j, t]] of near(p[0], p[1], 9, ii)) { const ob = off[jj]; if (FREE[ob + j] || FREE[ob + j + 1]) continue; const hb = items[jj].hw(j) * (1 - t) + items[jj].hw(Math.min(j + 1, items[jj].P.length - 1)) * t;
        if (d < hb + .3) { eqs.push([[o + i, ob + j, ob + j + 1], [mu, -mu * (1 - t), -mu * t], 0]); nc++ } } }) });
    log('rovnice', eqs.length, 'neznámé', N, 'křižovatky', nc);
    const so = solveLS(N, eqs, X0, 4000); log('profil', so.it, 'iterací', so.res.toExponential(2));
    const Y = so.x;
    // 4) zápis silnic
    D.roads = R.map((r, ri) => { const o = off[ri], tri = []; r.P.forEach((p, i) => tri.push(Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(Y[o + i] * 100) / 100));
      const C = MB.CLS[r.cls], hasSW = r.SW.some(v => v > .3);
      const out = [2 * MB.rhw(r.e), r.cls === 1 ? 1 : 0, hasSW ? 1 : 0, tri, r.e.z19 ? 2 : 0, r.HW.map(v => Math.round(v * 100) / 100), r.SW.map(v => Math.round(v * 100) / 100), r.cls, r.e.S.flat().map(v => Math.round(v * 10) / 10)]; if (r.e.bv) out.push(JSON.parse(JSON.stringify(r.e.bv))); return out });
    items.forEach((it, ii) => { const o = off[ii]; if (it.farm) { const f = D.farm[F.indexOf(it.farm)]; const tri = []; it.P.forEach((p, i) => tri.push(p[0], p[1], Math.round(Y[o + i] * 100) / 100)); f[1] = tri } });
    if (G.length) D.gardenY = G.map((g, gi) => { const ii = R.length + F.length + gi, o = off[ii]; return g.P.map((p, i) => Math.round(Y[o + i] * 100) / 100) });
    // 5) mosty: úseky silnic nad vodou + ručně přidané mosty (konce mostu ve výšce profilu)
    const BR = [];
    R.forEach((r, ri) => { const o = off[ri], n = r.P.length, wet = r.P.map((p, i) => { if (FREE[o + i]) return 2; const [d, k] = rvNear(p[0], p[1]); return k >= 0 && d < RVW[k] + .3 ? 1 : 0 });
      let i = 0; while (i < n) { if (!wet[i]) { i++; continue } const kind = wet[i]; let j = i; while (j < n && wet[j] === kind) j++; const a = Math.max(0, i - 1), b = Math.min(n - 1, j);
        if (b > a && Math.hypot(r.P[b][0] - r.P[a][0], r.P[b][1] - r.P[a][1]) >= 2) { let wl = 1e9; for (let k = i; k < j; k++) { if (kind === 1) { const [, rk] = rvNear(r.P[k][0], r.P[k][1]); if (rk >= 0) wl = Math.min(wl, RVL[rk]) } else wl = Math.min(wl, hs(r.P[k][0], r.P[k][1]) - .3) }
          let hwm = 0; for (let k = a; k <= b; k++)hwm = Math.max(hwm, r.HW[k]);
          BR.push([Math.round(r.P[a][0] * 10) / 10, Math.round(r.P[a][1] * 10) / 10, Math.round(Y[o + a] * 100) / 100, Math.round(r.P[b][0] * 10) / 10, Math.round(r.P[b][1] * 10) / 10, Math.round(Y[o + b] * 100) / 100, Math.round((2 * hwm + .6) * 10) / 10, r.cls === 1 ? 1 : 0, Math.round(wl * 100) / 100]) }
        i = j } });
    const keep = []; for (const b of BR.sort((p, q) => q[6] - p[6])) { if (keep.some(k => Math.min(Math.hypot(b[0] - k[0], b[1] - k[1]) + Math.hypot(b[3] - k[3], b[4] - k[4]), Math.hypot(b[0] - k[3], b[1] - k[4]) + Math.hypot(b[3] - k[0], b[4] - k[1])) < 9)) continue; keep.push(b) }
    D.bridges = keep; D.mbr = (E.mbr || []).map(b => b.map(v => Math.round(v * 10) / 10));
    // 6) objekty (stromy z mapy jsou teď objekty)
    D.obj = E.objs.map(o => [o[0], Math.round(o[1] * 10) / 10, Math.round(o[2] * 10) / 10, Math.round((o[3] || 0) * 100) / 100, Math.round((o[4] || 1) * 100) / 100]); D.t = [];
    D.rprof = 1; D.ed = (D.ed || 0) + 1; D.edAt = Date.now();
    log('hotovo', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    return { conflicts, bridges: keep.length, roads: D.roads.length, it: so.it, res: so.res, ms: Date.now() - t0 };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = MB; else root.MAPB = MB;
})(typeof window !== 'undefined' ? window : globalThis);
