// HOF-ONE – ukazatele po Broumově: směrové sloupky na křižovatkách (cíl a směr podle nejkratší cesty po síti silnic),
// tabulky s názvy ulic, cedule začátku a konce obce na silnicích do města a značky „slepá ulice“.
var SIGNS = (function () {
  'use strict';
  const PI = Math.PI;
  // cíle mimo mapu podle směru, kterým silnice z města vede (azimut od středu města, 0 = sever)
  const EXT = [[330, 30, 'Hejtmánkovice', '3 km'], [30, 80, 'Božanov', '7 km'], [80, 150, 'Otovice · PL', '4 km'], [150, 200, 'Martínkovice', '5 km'], [200, 255, 'Police n. M.', '10 km'], [255, 330, 'Meziměstí', '8 km']];
  const STY = { ext: ['#1f4ea1', '#ffffff', '#ffffff'], loc: ['#f3f2ec', '#111111', '#111111'], tour: ['#7a4527', '#ffffff', '#ffffff'], game: ['#f3f2ec', '#111111', '#e07a00'], trk: ['#2f6b35', '#ffffff', '#ffffff'] };
  const PRI = { ext: 0, loc: 1, game: 2, tour: 3, trk: 4 };

  function atlas(nSlots, SW, SH) { const cols = Math.max(1, Math.floor(2048 / SW)), rows = Math.ceil(nSlots / cols), W = cols * SW, H = Math.pow(2, Math.ceil(Math.log2(Math.max(64, rows * SH))));
    const c = document.createElement('canvas'); c.width = W; c.height = H; return { c, x: c.getContext('2d'), cols, SW, SH, W, H, n: 0 } }
  function slot(A) { const i = A.n++, cx = (i % A.cols) * A.SW, cy = Math.floor(i / A.cols) * A.SH; return { cx, cy, u0: cx / A.W, u1: (cx + A.SW) / A.W, v0: 1 - (cy + A.SH) / A.H, v1: 1 - cy / A.H } }
  // šipka (tip vpravo nebo vlevo) s textem
  function drawArrow(A, S, txt, dist, sty, tipR) { const x = A.x, w = A.SW, h = A.SH, t = h * .42, [bg, fg, bd] = STY[sty];
    x.save(); x.translate(S.cx, S.cy); x.beginPath(); if (tipR) { x.moveTo(2, 2); x.lineTo(w - t, 2); x.lineTo(w - 2, h / 2); x.lineTo(w - t, h - 2); x.lineTo(2, h - 2) } else { x.moveTo(w - 2, 2); x.lineTo(t, 2); x.lineTo(2, h / 2); x.lineTo(t, h - 2); x.lineTo(w - 2, h - 2) } x.closePath();
    x.fillStyle = bg; x.fill(); x.lineWidth = 4; x.strokeStyle = sty === 'loc' || sty === 'game' ? '#1a1a1a' : '#ffffff'; x.stroke();
    if (sty === 'game') { x.fillStyle = bd; x.fillRect(tipR ? 12 : t + 4, h * .22, h * .56, h * .56) }
    x.fillStyle = fg; x.font = 'bold ' + Math.round(h * .56) + 'px system-ui,Arial,sans-serif'; x.textBaseline = 'middle';
    const l0 = tipR ? (sty === 'game' ? 12 + h * .7 : 14) : t + (sty === 'game' ? h * .7 + 8 : 8), r0 = tipR ? w - t - 8 : w - 14;
    x.textAlign = 'left'; let fs = Math.round(h * .56); while (fs > 14 && x.measureText(txt + (dist ? '  ' + dist : '')).width > r0 - l0) { fs -= 2; x.font = 'bold ' + fs + 'px system-ui,Arial,sans-serif' } x.fillText(txt, l0, h / 2 + 2);
    if (dist) { x.textAlign = 'right'; x.fillText(dist, r0, h / 2 + 2) } x.restore() }
  function drawPlate(A, S, txt, bg, fg) { const x = A.x, w = A.SW, h = A.SH; x.save(); x.translate(S.cx, S.cy); x.fillStyle = bg; x.fillRect(2, 2, w - 4, h - 4); x.lineWidth = 4; x.strokeStyle = fg; x.strokeRect(7, 7, w - 14, h - 14);
    x.fillStyle = fg; let fs = Math.round(h * .5); x.font = 'bold ' + fs + 'px system-ui,Arial,sans-serif'; while (fs > 12 && x.measureText(txt).width > w - 34) { fs -= 2; x.font = 'bold ' + fs + 'px system-ui,Arial,sans-serif' } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h / 2 + 2); x.restore() }
  // svislý obdélník: střed c, osa „vpravo“ R (vodorovná), normála N, šířka L, výška H, uv slotu (mirror = otočit u)
  function quad(G, c, R, N, L, H, y, S, mirror, off) { const o = off || .012, P = [], U = [];
    const pt = (a, b) => [c[0] + R[0] * a * L / 2 + N[0] * o, y + b * H / 2, c[1] + R[1] * a * L / 2 + N[1] * o];
    const uv = (a, b) => [mirror ? (a < 0 ? S.u1 : S.u0) : (a < 0 ? S.u0 : S.u1), b < 0 ? S.v0 : S.v1];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = pt(a, b); G.p.push(p[0], p[1], p[2]); const q = uv(a, b); G.u.push(q[0], q[1]) } }
  const right = N => [N[1], -N[0]];   // pro normálu N (x,z) je vpravo (při pohledu proti N) vektor (Nz, −Nx)

  function build(W, G, alt, extra) {
    const NET = W.NET; if (!NET || !NET.roads || typeof THREE === 'undefined') return null;
    const roads = NET.roads, nodes = NET.nodes, near = (x, z) => { const f = W.featAt && W.featAt(x, z); return !!f };
    const cen = [-400, -100];
    // --- cíle
    const D = W.D || {}, dst = [];
    const add = (n, x, z, sty, km) => dst.push({ n, x, z, sty, km: km || '' });
    const poi = k => { for (const p of (D.poi || []).concat(D.game || [])) if (p[0] === k) return p[1]; return null };
    { const m = poi('Mírové náměstí'); if (m) add('Centrum', m[0], m[1], 'loc') } { const k = poi('Benediktinský klášter'); if (k) add('Klášter', k[0], k[1], 'tour') }
    { const k = poi('Nádraží Broumov'); if (k) add('Nádraží', k[0], k[1], 'loc') } { const k = poi('Nemocnice'); if (k) add('Nemocnice', k[0], k[1], 'loc') }
    if (W.AIR) add('Letiště', W.AIR.x - 240, W.AIR.z - 60, 'loc');
    for (const b of W.drv || []) { const r = b.road || [b.cx, b.cz]; add(b.id === 'hub' ? 'Race Hub' : b.id === 'ws' ? 'Dílna' : 'Autosalon', r[0], r[1], 'game') }
    if (W.GA) add('Parkovací dům', W.GA.x + W.GA.L + 8, W.GA.z + 17, 'game');
    for (const e of extra || []) add(e[0], e[1], e[2], e[3] || 'trk');
    // výjezdy z mapy (slepé konce silnic 1. a 2. třídy daleko od města) → sousední obce
    nodes.forEach((nd, ni) => { if (nd.dead || nd.arms.length !== 1) return; const p = roads[nd.arms[0].pi]; if (p.cls > 2 || nd.x > 1000) return; const dc = Math.hypot(nd.x - cen[0], nd.z - cen[1]); if (dc < 1150) return;
      const az = (Math.atan2(nd.x - cen[0], -(nd.z - cen[1])) * 180 / PI + 360) % 360; for (const e of EXT) { const ok = e[0] < e[1] ? az >= e[0] && az < e[1] : az >= e[0] || az < e[1]; if (ok && !dst.some(d => d.n === e[2])) { add(e[2], nd.x, nd.z, 'ext', e[3]); dst[dst.length - 1].node = ni } } });
    // --- graf a nejkratší cesty (hlavní silnice mají přednost)
    const adj = nodes.map(() => []); roads.forEach((p, pi) => { const w = p.L * (p.cls === 1 ? 1 : p.cls === 2 ? 1.25 : 2); adj[p.n0].push([p.n1, w, pi, 0]); adj[p.n1].push([p.n0, w, pi, 1]) });
    const nearNode = (x, z) => { let b = -1, bd = 1e9; nodes.forEach((n, i) => { if (n.dead || !n.arms.length) return; const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = i } }); return b };
    for (const d of dst) { if (d.node == null) d.node = nearNode(d.x, d.z); const dist = new Float64Array(nodes.length).fill(1e18); dist[d.node] = 0; const Q = [[0, d.node]];
      while (Q.length) { let bi = 0; for (let i = 1; i < Q.length; i++)if (Q[i][0] < Q[bi][0]) bi = i; const [du, u] = Q[bi]; Q.splice(bi, 1); if (du > dist[u]) continue; for (const [v, w] of adj[u]) { const nd2 = du + w; if (nd2 < dist[v]) { dist[v] = nd2; Q.push([nd2, v]) } } } d.D = dist }
    // --- atlas cedulí
    const AA = atlas(dst.length * 2, 512, 72), slots = dst.map(d => { const a = slot(AA), b = slot(AA); drawArrow(AA, a, d.n, d.km, d.sty, false); drawArrow(AA, b, d.n, d.km, d.sty, true); return [a, b] });
    const GA = { p: [], u: [] }, poles = [];
    // --- směrové sloupky
    const cand = []; nodes.forEach((nd, ni) => { if (nd.dead || !nd.armsG || nd.armsG.length < 3) return; const A = nd.armsG; if (!A.some(a => a.p.cls <= 2)) return; cand.push([A.reduce((s, a) => s + (3 - a.p.cls), 0), ni]) });
    cand.sort((a, b) => b[0] - a[0]); const picked = [];
    for (const [, ni] of cand) { const nd = nodes[ni]; if (picked.some(q => Math.hypot(nodes[q].x - nd.x, nodes[q].z - nd.z) < 115)) continue;
      const A = nd.armsG, per = A.map(() => []);
      dst.forEach((d, di) => { const du = d.D[ni]; if (du < 90 || du > 1e17) return; let best = -1, bv = 1e18; A.forEach((a, k) => { const p = roads[a.pi], other = a.e === 0 ? p.n1 : p.n0, w = p.L * (p.cls === 1 ? 1 : p.cls === 2 ? 1.25 : 2), v = w + d.D[other]; if (v < bv) { bv = v; best = k } }); if (best < 0) return; if (roads[A[best].pi].cls === 3 && du > 450) return; per[best].push([PRI[d.sty], du, di]) });
      per.forEach(l => { l.sort((a, b) => a[0] - b[0] || a[1] - b[1]); l.length = Math.min(l.length, 3) });
      if (per.filter(l => l.length).length < 2) continue;
      // místo sloupku: roh s největším úhlem mezi rameny, za obrubníkem
      const n = A.length, cs = []; for (let k = 0; k < n; k++) { const a = A[k], b = A[(k + 1) % n]; let Dg = b.ang - a.ang; if (k === n - 1) Dg += 2 * PI; cs.push([Dg, k]) } cs.sort((x, y) => y[0] - x[0]);
      let pos = null; for (const [Dg, k] of cs) { const a = A[k], b = A[(k + 1) % n]; let bx = a.d[0] + b.d[0], bz = a.d[1] + b.d[1]; let bl = Math.hypot(bx, bz); if (Dg > PI - .05) { bx = -bx; bz = -bz } if (bl < .05) { bx = a.n[0]; bz = a.n[1]; bl = 1 } bx /= (bl || 1); bz /= (bl || 1);
        const w = Math.max(a.w + (a.sw || 0), b.w + (b.sw || 0)) + .9, dd = Math.min(16, w / Math.max(.3, Math.sin(Math.min(Dg, 2 * PI - Dg) / 2 || 1))); const x = nd.x + bx * dd, z = nd.z + bz * dd; if (!near(x, z)) { pos = [x, z]; break } }
      if (!pos) continue; picked.push(ni);
      const y0 = alt(pos[0], pos[1]); let y = y0 + 3.15, nP = 0;
      A.forEach((a, k) => { for (const [, , di] of per[k]) { const d = a.d, c = [pos[0] + d[0] * (1.95 / 2 + .07), pos[1] + d[1] * (1.95 / 2 + .07)], f = [d[1], -d[0]];   // f = normála desky
          // strana +f: z ní vede směr d doleva → šipka vlevo; strana −f: doprava → šipka vpravo
          const S = slots[di]; quad(GA, c, right(f), f, 1.95, .27, y, S[0], false); quad(GA, c, right([-f[0], -f[1]]), [-f[0], -f[1]], 1.95, .27, y, S[1], false); y -= .32; nP++ } });
      poles.push([pos[0], y0, pos[1], 3.45]) }
    // --- názvy ulic: popisek → nejbližší silnice, pokračování rovně stejnou třídou
    const name = new Array(roads.length).fill(null);
    for (const st of D.st || []) { const [nm, q] = st; let b = -1, bd = 30; roads.forEach((p, pi) => { for (const r of p.P) { const d = Math.hypot(r[0] - q[0], r[1] - q[1]); if (d < bd) { bd = d; b = pi } } }); if (b >= 0 && !name[b]) name[b] = nm }
    for (let it = 0; it < 12; it++) { let ch = 0; nodes.forEach(nd => { if (nd.dead || !nd.armsG) return; for (const a of nd.armsG) { if (!name[a.pi]) continue; for (const b of nd.armsG) { if (b === a || name[b.pi] || roads[b.pi].cls !== roads[a.pi].cls) continue; if (a.d[0] * b.d[0] + a.d[1] * b.d[1] < -.86) { name[b.pi] = name[a.pi]; ch++ } } } }); if (!ch) break }
    const names = [...new Set(name.filter(Boolean))], AS = atlas(names.length, 256, 56), nslot = new Map(); for (const nm of names) { const s = slot(AS); drawPlate(AS, s, nm, '#1c4fa0', '#ffffff'); nslot.set(nm, s) }
    const GS = { p: [], u: [] }, spoles = []; const sp = [];
    nodes.forEach((nd, ni) => { if (nd.dead || !nd.armsG || nd.armsG.length < 3) return; const A = nd.armsG, nm = []; for (const a of A) { const m = name[a.pi]; if (m && !nm.some(q => q[0] === m)) nm.push([m, a]) } if (!nm.length) return; if (sp.some(q => Math.hypot(q[0] - nd.x, q[1] - nd.z) < 70)) return;
      // roh mezi prvními dvěma rameny (jiný než u směrového sloupku, pokud tu je)
      const n = A.length; let pos = null; for (let k = n - 1; k >= 0; k--) { const a = A[k], b = A[(k + 1) % n]; let Dg = b.ang - a.ang; if (k === n - 1) Dg += 2 * PI; if (Dg > PI - .05) continue; let bx = a.d[0] + b.d[0], bz = a.d[1] + b.d[1]; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl; const w = Math.max(a.w + (a.sw || 0), b.w + (b.sw || 0)) + .7, dd = Math.min(12, w / Math.max(.3, Math.sin(Dg / 2))); const x = nd.x + bx * dd, z = nd.z + bz * dd; if (!near(x, z) && !poles.some(p => Math.hypot(p[0] - x, p[2] - z) < 2)) { pos = [x, z]; break } }
      if (!pos) return; sp.push([nd.x, nd.z]); const y0 = alt(pos[0], pos[1]); let y = y0 + 2.55;
      for (const [m, a] of nm.slice(0, 2)) { const d = a.d, f = [d[1], -d[0]], c = [pos[0] + d[0] * (1.25 / 2 + .06), pos[1] + d[1] * (1.25 / 2 + .06)], S = nslot.get(m); quad(GS, c, right(f), f, 1.25, .27, y, S, false, .02); quad(GS, c, right([-f[0], -f[1]]), [-f[0], -f[1]], 1.25, .27, y, S, false, .02); y += .3 }
      spoles.push([pos[0], y0, pos[1], 2.75]) });
    // --- začátek a konec obce na silnicích do města, slepé ulice
    const AT = atlas(3, 256, 256), sIn = slot(AT), sOut = slot(AT), sDe = slot(AT);
    { const x = AT.x, t = (S, cb) => { x.save(); x.translate(S.cx, S.cy); cb(x); x.restore() };
      const town = (S, end) => t(S, c => { c.fillStyle = '#ffffff'; c.fillRect(4, 40, 248, 176); c.lineWidth = 10; c.strokeStyle = '#111'; c.strokeRect(14, 50, 228, 156); c.fillStyle = '#111'; c.font = 'bold 42px system-ui,Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Broumov', 128, 130); if (end) { c.strokeStyle = '#d11'; c.lineWidth = 16; c.beginPath(); c.moveTo(24, 200); c.lineTo(232, 58); c.stroke() } });
      town(sIn, false); town(sOut, true);
      t(sDe, c => { c.fillStyle = '#1f4ea1'; c.fillRect(8, 8, 240, 240); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(20, 20, 216, 216); c.fillStyle = '#fff'; c.fillRect(110, 92, 36, 130); c.fillStyle = '#d11'; c.fillRect(58, 56, 140, 40) }) }
    const GT = { p: [], u: [] }, tpoles = [];
    const towns = []; nodes.forEach((nd, ni) => { if (nd.dead || nd.arms.length !== 1) return; const p = roads[nd.arms[0].pi]; if (p.cls > 2 || nd.x > 1000 || Math.hypot(nd.x - cen[0], nd.z - cen[1]) < 1150) return; towns.push(nd.arms[0]) });
    const bl = (W.D && W.D.b || []).map(b => { const P = b[9]; let x = 0, z = 0; for (let i = 0; i < P.length; i += 2) { x += P[i]; z += P[i + 1] } return [x / (P.length / 2), z / (P.length / 2)] }), BG = new Map(), bk = (x, z) => Math.floor(x / 50) * 100000 + Math.floor(z / 50);
    for (const b of bl) { const k = bk(b[0], b[1]); BG.set(k, (BG.get(k) || 0) + 1) }
    const dens = (x, z) => { let s = 0; const a = Math.floor(x / 50), c = Math.floor(z / 50); for (let u = a - 1; u <= a + 1; u++)for (let v = c - 1; v <= c + 1; v++)s += BG.get(u * 100000 + v) || 0; return s };
    for (const arm of towns) { // od okraje mapy po silnici dovnitř, až kde začnou domy
      let pi = arm.pi, e = arm.e, guard = 0, found = null; const vis = new Set();
      while (pi != null && guard++ < 30 && !found) { vis.add(pi); const p = roads[pi], P = e === 0 ? p.P : p.P.slice().reverse();
        for (let i = 0; i < P.length; i++) { if (dens(P[i][0], P[i][1]) >= 4) { const j = Math.max(0, i - 3); found = { p: P[j], q: P[Math.min(P.length - 1, j + 2)], w: p.HW[0] + (p.SW[0] > .3 ? p.SW[0] : 0) }; break } }
        if (found) break; const nd = nodes[e === 0 ? p.n1 : p.n0]; let nx = null; if (nd.armsG) { let bv = -2; const a0 = nd.armsG.find(a => a.pi === pi); for (const a of nd.armsG) { if (a.pi === pi || vis.has(a.pi)) continue; const v = a0 ? -(a.d[0] * a0.d[0] + a.d[1] * a0.d[1]) : 0; if (v > bv) { bv = v; nx = a } } } if (!nx) break; pi = nx.pi; e = nx.e }
      if (!found) continue; const dx = found.q[0] - found.p[0], dz = found.q[1] - found.p[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;   // směr do města
      const rx = -uz, rz = ux;   // vpravo při jízdě do města (osa z na jih): pravá strana = (−uz, ux)
      const x = found.p[0] + rx * (found.w + 1.2), z = found.p[1] + rz * (found.w + 1.2), y0 = alt(x, z), N = [-ux, -uz];   // líc proti přijíždějícím
      quad(GT, [x, z], right(N), N, 1.6, 1.6, y0 + 2.6, sIn, false, .02); quad(GT, [x, z], right([ux, uz]), [ux, uz], 1.6, 1.6, y0 + 2.6, sOut, false, .02);
      tpoles.push([x + ux * 0 + right(N)[0] * .62, y0, z + right(N)[1] * .62, 2.55], [x - right(N)[0] * .62, y0, z - right(N)[1] * .62, 2.55]) }
    // slepé ulice: u vjezdu z křižovatky
    nodes.forEach(nd => { if (nd.dead || !nd.armsG || nd.armsG.length < 3) return; for (const a of nd.armsG) { const p = roads[a.pi], other = nodes[a.e === 0 ? p.n1 : p.n0]; if (!other || other.arms.length !== 1 || p.L < 35) continue; if (Math.hypot(other.x - cen[0], other.z - cen[1]) > 1150) continue;
        const s = Math.min(p.L * .3, (a.trim || 0) + 4), f = (() => { const P = a.e === 0 ? p.P : p.P.slice().reverse(); let acc = 0; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (acc + l >= s) { const t = (s - acc) / l; return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t] } acc += l } return P[P.length - 1] })();
        const d = a.d, rx = -d[1], rz = d[0], w = a.w + (a.sw || 0) + .7, x = f[0] + rx * w, z = f[1] + rz * w; if (near(x, z)) continue; const y0 = alt(x, z), N = [-d[0], -d[1]];
        quad(GT, [x, z], right(N), N, .62, .62, y0 + 2.05, sDe, false, .02); tpoles.push([x, y0, z, 2.3]) } });
    // --- sítě
    const mk = (Gm, A) => { if (!Gm.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Gm.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Gm.u, 2)); g.computeVertexNormals();
      const t = new THREE.CanvasTexture(A.c); t.anisotropy = 4; try { t.encoding = THREE.sRGBEncoding } catch (e) { }
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .55, metalness: .1, side: THREE.FrontSide })); m.castShadow = false; m.receiveShadow = false; G.add(m); return m };
    mk(GA, AA); mk(GS, AS); mk(GT, AT);
    const allP = poles.concat(spoles, tpoles); if (allP.length) { const geo = new THREE.CylinderGeometry(.05, .055, 1, 8); geo.translate(0, .5, 0); const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x8a8f94, metalness: .6, roughness: .4 }), allP.length); const m4 = new THREE.Matrix4();
      allP.forEach((p, i) => { m4.makeScale(1, p[3], 1); m4.setPosition(p[0], p[1], p[2]); im.setMatrixAt(i, m4) }); im.instanceMatrix.needsUpdate = true; im.castShadow = true; G.add(im) }
    return { posts: poles.length, street: spoles.length, town: towns.length, signs: tpoles.length, dest: dst.map(d => d.n), P: poles, SP: spoles, TP: tpoles };
  }
  return { build };
})();
