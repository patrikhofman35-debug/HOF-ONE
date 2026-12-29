// HOF-ONE – stavby z editoru mapy Broumova a doplňky domů (sdílí hra, editor mapy i 3D náhled editoru).
// Stavby (D.bld, v editoru E.bld): [cx, cz, úhel, délka, šířka, druh, volby, y podlahy (m n. m., spočítá mapbuild)].
// Místní souřadnice: u podél délky (osa (cos a, sin a)), v napříč (osa (−sin a, cos a)) – stejně jako parkoviště v mapbuild.js.
// Přední strana (vrata, vjezd, výloha) je v = −šířka/2 a editor ji natočí k nejbližší silnici.
// Druhy: gar garáž (1–3 auta), rgar řadové garáže (2–12), carp přístřešek na sloupech (1–4 auta), ga garážový dům (patra s rampami),
// shop supermarket se vjezdem (budovu, regály a pokladny staví shops.js z definice ST.shopDef), fuel čerpací stanice.
// Doplňky domu (b[13] v D.b): {w okna 0 klasická / 1 moderní / 2 pásová, bal balkony, en vchod se stříškou, sf 1 výloha / 2 obchod v přízemí,
// st text nápisu, sc barva nápisu, gd vjezd do domu 1 / 2 auta, e číslo stěny (−1 nebo chybí = stěna k silnici)}.
// Hra: STAVBY.prep(D.bld, Y0) → svět {floor, at, pads, colliders, update, shops, hl}; STAVBY.decor(THREE, G, svět, {MOB}) vzhled;
// STAVBY.houseLay / houseCol / houseDecor / wallCut pro domy; editor: STAVBY.fit, STAVBY.opt, STAVBY.draw2d, STAVBY.mini.
(function (root) {
  'use strict';
  const ST = {};
  const cl = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d };
  const PI = Math.PI;
  ST.K = {
    gar: { n: 'Garáž', ic: '🚗', d: 'Garáž pro 1–3 auta. Vrata se otevřou, když přijedeš.' },
    rgar: { n: 'Řadové garáže', ic: '🏚', d: 'Řada 2–12 garáží vedle sebe jako na sídlišti, každá s vlastními vraty.' },
    carp: { n: 'Přístřešek', ic: '⛱', d: 'Otevřený přístřešek na sloupech pro 1–4 auta.' },
    ga: { n: 'Garážový dům', ic: '🅿', d: 'Patra spojená rampami, parkování i na střeše. Vjezd uprostřed průčelí.' },
    shop: { n: 'Supermarket', ic: '🛒', d: 'Obchod se vjezdem jako Penny a Lidl: regály, pokladny, vitríny, vlastní nápis.' },
    fuel: { n: 'Čerpací stanice', ic: '⛽', d: 'Stříška se stojany, obchod a cenový sloup.' },
    heli: { n: 'Heliport', ic: '🚁', d: 'Plocha s H a světly pro vrtulník – na zemi, nebo na střeše budovy. Může na něm stát vrtulník.' } };
  ST.ORDER = ['gar', 'rgar', 'carp', 'ga', 'shop', 'fuel', 'heli'];
  ST.HK = ['Žádný', 'HOF-ONE', 'Medicopter', 'Mi-28'];   // vrtulník na heliportu
  ST.SC = ['#c8102e', '#0b3c8c', '#1f7a3a', '#e8a300', '#6d2f8f', '#e05a1a', '#1d1d1f', '#0a8a8a'];   // barvy nápisů
  ST.DC = [0xe9e6df, 0x8a8f94, 0x5b6770, 0x7a4a2a, 0x2f4a3a, 0x9a2a22, 0x2a3f6a, 0x3a3a3c];          // barvy vrat
  ST.WC = [0xd9d5cc, 0xe8d9b5, 0xf5f1e8, 0xbfb6a8, 0xc9b79a, 0x9aa0a6];                              // barvy zdí
  ST.CM = ['Dřevo', 'Kov', 'Polykarbonát'];
  ST.WIN = ['Klasická', 'Moderní', 'Pásová'];
  // volby druhu s výchozími hodnotami a mezemi
  ST.opt = (k, o) => { o = o || {}; const s = (v, d, n) => (typeof v === 'string' && v.trim() ? v.trim() : d).slice(0, n || 18);
    if (k === 'gar') return { n: cl(o.n, 1, 3, 1) | 0, r: o.r ? 1 : 0, wc: cl(o.wc, 0, ST.WC.length - 1, 0) | 0, dc: cl(o.dc, 0, ST.DC.length - 1, 0) | 0 };
    if (k === 'rgar') return { n: cl(o.n, 2, 12, 6) | 0, dc: cl(o.dc, 0, ST.DC.length - 1, 1) | 0, mix: o.mix ? 1 : 0 };
    if (k === 'carp') return { n: cl(o.n, 1, 4, 2) | 0, r: o.r ? 1 : 0, m: cl(o.m, 0, 2, 0) | 0 };
    if (k === 'ga') return { f: cl(o.f, 2, 6, 3) | 0, nm: s(o.nm, 'PARKOVÁNÍ') };
    if (k === 'shop') return { nm: s(o.nm, 'SUPERMARKET'), sc: cl(o.sc, 0, ST.SC.length - 1, 1) | 0 };
    if (k === 'fuel') return { n: cl(o.n, 1, 3, 2) | 0, nm: s(o.nm, 'TANKOVNA', 14), sc: cl(o.sc, 0, ST.SC.length - 1, 2) | 0 };
    if (k === 'heli') { const q = { st: o.st ? 1 : 0, f: cl(o.f, 1, 8, 3) | 0, hk: cl(o.hk, 0, 3, 0) | 0 }; if (typeof o.base === 'string') q.base = o.base; return q }
    return {} };
  // rozměry podle voleb (garáže a přístřešky podle počtu aut, stanice podle stojanů); mění b na místě
  ST.fit = b => { const k = b[5], q = ST.opt(k, b[6]);
    if (k === 'gar') { b[3] = q.n * 3.1 + .5; b[4] = 6.8 } else if (k === 'rgar') { b[3] = q.n * 3 + .3; b[4] = 6.4 } else if (k === 'carp') { b[3] = q.n * 3 + .4; b[4] = 5.8 }
    else if (k === 'ga') { b[3] = cl(b[3], 48, 96, 64); b[4] = cl(b[4], 24, 48, 34) } else if (k === 'shop') { b[3] = cl(b[3], 30, 70, 40); b[4] = cl(b[4], 18, 36, 22) }
    else if (k === 'fuel') { b[3] = q.n * 8 + 14; b[4] = 26 }
    else if (k === 'heli') { b[3] = q.st ? cl(b[3], 20, 34, 24) : cl(b[3], 12, 30, 22); b[4] = b[3] }
    b[3] = Math.round(b[3] * 10) / 10; b[4] = Math.round(b[4] * 10) / 10; return b };
  ST.def = k => { const o = {}; return ST.fit([0, 0, 0, k === 'ga' ? 64 : k === 'shop' ? 40 : k === 'heli' ? 22 : 0, k === 'ga' ? 34 : k === 'shop' ? 22 : k === 'heli' ? 22 : 0, k, o]) };
  ST.heliTop = (b, y) => { const q = ST.opt('heli', b[6]); return q.st ? y + q.f * 3.4 + .6 : y };   // výška plochy heliportu (na střeše: patra × 3,4 m)
  // plocha srovnaná do roviny (místní obdélník [u0, u1, v0, v1]): půdorys + dvorek / příjezd před vraty
  ST.pad = b => { const k = b[5], h = b[3] / 2, w = b[4] / 2;
    if (k === 'fuel') return [-h, h, -w, w]; if (k === 'carp') return [-h - 1, h + 1, -w - 3, w + .8]; if (k === 'heli') return ST.opt(k, b[6]).st ? [-h, h, -w, w] : [-h - 1, h + 1, -w - 1, w + 1];
    if (k === 'ga') return [-h - 1.5, h + 1.5, -w - 6, w + 1.5]; if (k === 'shop') return [-h - 1.5, h + 1.5, -w - 6.5, w + 1.5];
    return [-h - 1, h + 1, -w - 6, w + .8] };
  ST.W = (b, u, v) => { const c = Math.cos(b[2]), s = Math.sin(b[2]); return [b[0] + u * c - v * s, b[1] + u * s + v * c] };
  ST.L = (b, x, z) => { const c = Math.cos(b[2]), s = Math.sin(b[2]), dx = x - b[0], dz = z - b[1]; return [dx * c + dz * s, -dx * s + dz * c] };
  ST.corners = (b, r) => { r = r || [-b[3] / 2, b[3] / 2, -b[4] / 2, b[4] / 2]; return [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]].map(q => ST.W(b, q[0], q[1])) };
  // garážový dům: výška patra, pruh ramp u zadní stěny, rampa od a = R0 do R1
  const FH = 3.2, LANE = 7, R0 = 12, R1 = 36;
  ST.GA = { FH, LANE, R0, R1 };

  // ---------------------------------------------------------------- supermarket: definice pro shops.js
  // shops.js: místní a = 0..L podél, b = 0..W (průčelí b = W); hrany 0 zadní, 1 levý bok, 2 průčelí (vjezd), 3 pravý bok
  ST.shopDef = (b, i) => { const L = b[3], W = b[4], q = ST.opt('shop', b[6]), c = Math.cos(b[2]), s = Math.sin(b[2]), U = [c, s], V = [-s, c];
    const O = [b[0] - L / 2 * U[0] + W / 2 * V[0], b[1] - L / 2 * U[1] + W / 2 * V[1]], gl = Math.min(L - 3, Math.max(14, L * .55)), r1 = v => Math.round(v * 100) / 100;
    const shelves = []; for (let a = 16; a + 1.3 <= L - 11.5; a += 4.8) shelves.push([a, r1(a + 1.3), 1.8, Math.max(4, W - 9.5), 1.9]);
    shelves.push([12, L - 11, .35, 1.25, 2.2]);
    const till = []; for (let k = 0; k < 3; k++) { const a = 13 + k * 3.2; if (a + 1.2 < L - 12) till.push([a, r1(a + .9), W - 8.8, W - 4.4]) }
    const crate = []; for (const bb of [3.5, 6.7, 9.9]) if (bb < W - 10) crate.push([1.6, bb]);
    const cols = []; for (let a = 12; a <= L - 1.5; a += 6.8) cols.push([r1(a), W + 4.1]);
    return { id: 'stv' + i, n: q.nm.toUpperCase(), col: ST.SC[q.sc], y: b[7], O, u: U, v: [-V[0], -V[1]], h0: 6.2, h1: 6.2, Pl: [[L, 0], [0, 0], [0, W], [L, W]],
      roof: [[L + .3, -.3], [-.3, -.3], [-.3, W + 4.5], [L + .3, W + 4.5]], door: [2, 3, 9.6], glass: [[2, .3, r1(gl)], [1, r1(W - 6), r1(W - .4)]],
      sign: [[2, r1(gl + (L - gl) / 2), r1(Math.min(14, (L - gl) * .9))], [1, r1(W / 2 - 1), r1(Math.min(10, W * .45))]],
      inner: [[L - 10, .4, L - 10, W - .6]], cols, shelves, fr: [[L - 10.6, L - 9.6, 1.6, W - 2]], till, crate, corral: [L - 4, W + 2.2, 0] } };

  // ---------------------------------------------------------------- doplňky domu: rozložení na stěně
  const pip = (x, z, P) => { let c = false; const n = P.length >> 1; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = P[2 * i], zi = P[2 * i + 1], xj = P[2 * j], zj = P[2 * j + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c } return c };
  ST.hx = b => b && b[13] && typeof b[13] === 'object' ? b[13] : null;
  ST.hxAny = x => !!(x && (x.w || x.bal || x.en || x.sf || x.gd));
  // roadD(x, z) = vzdálenost k silnici (bez ní: nejdelší stěna). Vrací stěnu, normálu ven a úseky: gd [t0, t1, výška vrat], sf [t0, t1], en t
  ST.houseLay = (b, roadD) => { const x = ST.hx(b); if (!x) return null; const P = b[9], n = P.length >> 1; if (n < 3) return null;
    const edge = i => { const j = (i + 1) % n, ax = P[2 * i], az = P[2 * i + 1], bx = P[2 * j], bz = P[2 * j + 1]; return { ax, az, bx, bz, L: Math.hypot(bx - ax, bz - az) } };
    let e = Number.isInteger(x.e) && x.e >= 0 && x.e < n ? x.e : -1;
    if (e < 0) { let bd = 1e18; for (let i = 0; i < n; i++) { const E = edge(i); if (E.L < 4) continue; const d = roadD ? roadD((E.ax + E.bx) / 2, (E.az + E.bz) / 2) : -E.L; if (d < bd) { bd = d; e = i } } if (e < 0) e = 0 }
    const E = edge(e), L = E.L || 1, ux = (E.bx - E.ax) / L, uz = (E.bz - E.az) / L; let nx = uz, nz = -ux;
    if (pip((E.ax + E.bx) / 2 + nx * .6, (E.az + E.bz) / 2 + nz * .6, P)) { nx = -nx; nz = -nz }
    const o = { e, ax: E.ax, az: E.az, bx: E.bx, bz: E.bz, L, ux, uz, nx, nz, x, gd: null, sf: null, en: null, dep: 0, bal: !!x.bal, why: '' };
    let t0 = .6, t1 = L - .6;
    if (x.gd) { const gw = x.gd === 2 ? 5.4 : 3.0;
      if (t1 - t0 < gw + .4) o.why = 'Stěna je na vjezd moc krátká.';
      else { const g0 = t1 - gw; let dep = 0; for (let d = .5; d <= 9; d += .5) { let ok = true; for (const c of [g0 + .2, g0 + gw / 2, t1 - .2]) if (!pip(E.ax + ux * c - nx * d, E.az + uz * c - nz * d, P)) ok = false; if (!ok) break; dep = d }
        dep = Math.min(6.4, dep - .6); if (dep >= 4.6) { o.gd = [g0, t1, x.gd === 2 ? 2.45 : 2.3]; o.dep = dep; t1 = g0 - .7 } else o.why = 'Dům je na vjezd moc mělký (potřeba aspoň 5,2 m).' } }
    if (x.en && x.sf !== 2 && t1 - t0 >= 1.6) { o.en = t0 + .7; t0 += 1.8 }
    if (x.sf && t1 - t0 >= 2.4) o.sf = [t0, t1];
    return o };
  // stěna 0..L × y0..y1 bez otvorů [t0, t1, horní hrana] (otvory jdou až k zemi) → obdélníky [t0, t1, ya, yb]
  ST.wallCut = (L, y0, y1, holes) => { const H = (holes || []).filter(h => h[1] > h[0] && h[2] > y0).sort((a, b) => a[0] - b[0]); if (!H.length) return [[0, L, y0, y1]];
    const out = []; let t = 0; for (const [a, b, top] of H) { if (a > t) out.push([t, a, y0, y1]); if (top < y1) out.push([Math.max(a, t), b, Math.max(y0, top), y1]); t = Math.max(t, b) } if (t < L) out.push([t, L, y0, y1]); return out };
  // otvory ve stěně domu (výška od terénu gm)
  ST.houseHoles = (lay, gm) => { const H = []; if (lay.gd) H.push([lay.gd[0], lay.gd[1], gm + lay.gd[2] + .12]); if (lay.sf) H.push([lay.sf[0], lay.sf[1], gm + 3.2]); if (lay.en != null) H.push([lay.en - .62, lay.en + .62, gm + 2.3]); return H };
  // kolize stěny domu s vjezdem: stěna kolem vrat, nadpraží, boční a zadní stěna garáže v domě, vrata (otevírají se)
  ST.houseCol = (lay, BOX, yb, yt, gm, W) => { const { ax, az, ux, uz, nx, nz, L } = lay, yaw = -Math.atan2(uz, ux);
    const seg = (t0, t1, y0, y1, th, off) => { const m = (t0 + t1) / 2, x = ax + ux * m - nx * off, z = az + uz * m - nz * off; return BOX(x, (y0 + y1) / 2, z, (t1 - t0) / 2, (y1 - y0) / 2, th, yaw) };
    if (!lay.gd) { BOX((ax + lay.bx) / 2, (yb + yt) / 2, (az + lay.bz) / 2, L / 2 + .35, (yt - yb) / 2 + .3, .5, yaw); return }
    const [g0, g1, dh] = lay.gd, dep = lay.dep;
    seg(-.35, g0, yb - .3, yt + .3, .5, 0); seg(g1, L + .35, yb - .3, yt + .3, .5, 0); seg(g0, g1, gm + dh, yt + .3, .5, 0);
    for (const t of [g0 - .12, g1 + .12]) { const x = ax + ux * t - nx * dep / 2, z = az + uz * t - nz * dep / 2; BOX(x, gm + 1.6, z, .12, 1.6, dep / 2, yaw) }
    seg(g0 - .2, g1 + .2, gm - .5, gm + 3.2, .12, dep + .12);
    const cx = ax + ux * (g0 + g1) / 2, cz = az + uz * (g0 + g1) / 2, bx = BOX(cx - nx * .12, gm + dh / 2, cz - nz * .12, (g1 - g0) / 2, dh / 2, .08, yaw);
    const d = { x: cx, z: cz, ux, uz, nx, nz, w: g1 - g0, h: dh, y: gm, box: bx, cy0: bx.cy, o: 0, t: 0, g: null, dep };
    lay.door = d; if (W) W.doors.push(d) };

  // ---------------------------------------------------------------- herní svět: podlahy, srovnání terénu, kolize, vrata
  ST.prep = function (list, Y0) {
    const W = { items: [], shops: [], doors: [], hl: new Map(), Y0 };
    (list || []).forEach((b0, i) => { if (!b0 || !ST.K[b0[5]] || !(b0[7] > -1e4)) return; const b = ST.fit(b0.slice(0, 8)); b[6] = Object.assign({}, b0[6] || {}); const k = b[5];
      const it = { i, b, k, o: ST.opt(k, b[6]), x: b[0], z: b[1], c: Math.cos(b[2]), s: Math.sin(b[2]), L: b[3], Wd: b[4], y: b0[7] - Y0, pad: ST.pad(b) };
      it.r = Math.hypot(Math.max(-it.pad[0], it.pad[1]), Math.max(-it.pad[2], it.pad[3])) + 1; if (k === 'heli') it.top = ST.heliTop(b, it.y); if (k === 'shop') W.shops.push(ST.shopDef(b, i)); W.items.push(it) });
    const H = new Map(), C = 32, key = (a, c) => (a + 4096) * 8192 + c + 4096;
    for (const it of W.items) for (let a = Math.floor((it.x - it.r - 9) / C); a <= Math.floor((it.x + it.r + 9) / C); a++)for (let c = Math.floor((it.z - it.r - 9) / C); c <= Math.floor((it.z + it.r + 9) / C); c++) { const kk = key(a, c); let l = H.get(kk); if (!l) H.set(kk, l = []); l.push(it) }
    const loc = (it, x, z) => { const dx = x - it.x, dz = z - it.z; return [dx * it.c + dz * it.s, -dx * it.s + dz * it.c] };
    W.loc = loc;
    W.at = (x, z, m) => { if (!W.items.length) return null; const l = H.get(key(Math.floor(x / C), Math.floor(z / C))); if (!l) return null; m = m || 0;
      for (const it of l) { const q = loc(it, x, z), p = it.pad; if (q[0] >= p[0] - m && q[0] <= p[1] + m && q[1] >= p[2] - m && q[1] <= p[3] + m) return it } return null };
    const FL = { h: 0, gx: 0, gz: 0 }, fl = (h, gx, gz) => { FL.h = h; FL.gx = gx; FL.gz = gz; return FL };
    // podlaha uvnitř stavby (v garážovém domě podle výšky auta y: patra a rampy); null = mimo
    W.floor = (x, z, y) => { const it = W.at(x, z, 0); if (!it || it.k === 'shop') return null; const q = loc(it, x, z), h = it.L / 2, w = it.Wd / 2;
      if (it.k !== 'fuel' && (q[0] < -h - .3 || q[0] > h + .3 || q[1] < -w - .3 || q[1] > w + .3)) return null;
      if (it.k === 'heli') return fl(it.top > it.y + .1 && y != null && y >= it.top - 1.6 ? it.top : it.y, 0, 0);   // heliport na střeše: plocha jen pro to, co je nahoře
      if (it.k !== 'ga' || y == null) return fl(it.y, 0, 0);
      const a = q[0] + h, bb = q[1] + w, N = it.o.f, yy = y + .9 - it.y; let best = 0, sl = 0;
      if (bb > it.Wd - LANE && a >= R0 && a <= R1) { const t = (a - R0) / (R1 - R0); for (let k = 0; k < N; k++) { const v = (k + t) * FH; if (v <= yy && v >= best) { best = v; sl = FH / (R1 - R0) } } }
      else for (let k = 1; k <= N; k++) { const v = k * FH; if (v <= yy) best = v }
      return fl(it.y + best, sl * it.c, sl * it.s) };
    W.inPad = (x, z) => !!W.at(x, z, 0);
    // předprostor až k silnici: edgeD(x, z) = vzdálenost od kraje silnice (chodníku); mezera do 8 m se vyasfaltuje a srovná
    W.fitRoad = edgeD => { for (const it of W.items) { if (it.k === 'heli') continue; const ue = it.k === 'shop' ? -it.L / 2 + 6.3 : 0, v = it.pad[2], x = it.x + ue * it.c - v * it.s, z = it.z + ue * it.s + v * it.c, g = edgeD(x, z);
      if (g > .05 && g < 8) { it.pad = it.pad.slice(); it.pad[2] = v - g - .4; it.r = Math.hypot(Math.max(-it.pad[0], it.pad[1]), Math.max(-it.pad[2], it.pad[3])) + 1 } } };
    W.colliders = BOX => { let n = 0;
      for (const it of W.items) { const y = it.y, h2 = it.L / 2, w2 = it.Wd / 2, yaw = -Math.atan2(it.s, it.c), o = it.o;
        const bx = (u0, u1, v0, v1, ya, yb) => { const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2; n++; return BOX(it.x + cu * it.c - cv * it.s, (ya + yb) / 2, it.z + cu * it.s + cv * it.c, Math.abs(u1 - u0) / 2, Math.abs(yb - ya) / 2, Math.abs(v1 - v0) / 2, yaw) };
        const door = (u0, u1, vf, dh) => { const box = bx(u0, u1, vf - .06, vf + .06, y, y + dh), cu = (u0 + u1) / 2, p = [it.x + cu * it.c - vf * it.s, it.z + cu * it.s + vf * it.c];
          W.doors.push({ it, x: p[0], z: p[1], ux: it.c, uz: it.s, nx: it.s, nz: -it.c, w: u1 - u0, h: dh, y, box, cy0: box.cy, o: 0, t: 0, g: null, u: cu, vf }) };
        if (it.k === 'gar' || it.k === 'rgar') { const rg = it.k === 'rgar', P = rg ? 3 : 3.1, dw = rg ? 2.4 : 2.6, dh = rg ? 2.1 : 2.25, hh = rg ? 2.6 : 2.8, vf = -w2, off = rg ? .15 : .25;
          bx(-h2, h2, w2 - .2, w2, y, y + hh); bx(-h2, -h2 + .2, -w2, w2, y, y + hh); bx(h2 - .2, h2, -w2, w2, y, y + hh); bx(-h2, h2, vf, vf + .2, y + dh, y + hh);
          let t = -h2; for (let i = 0; i < o.n; i++) { const c = -h2 + off + P * (i + .5), u0 = c - dw / 2, u1 = c + dw / 2; if (u0 - t > .03) bx(t, u0, vf, vf + .2, y, y + dh); t = u1; door(u0, u1, vf + .1, dh); if (rg && i) bx(-h2 + off + P * i - .075, -h2 + off + P * i + .075, vf + .2, w2 - .2, y, y + hh) }
          if (h2 - t > .03) bx(t, h2, vf, vf + .2, y, y + dh) }
        else if (it.k === 'carp') { const hh = 2.45, P = [[-h2 + .15, -w2 + .15], [h2 - .15, -w2 + .15], [-h2 + .15, w2 - .15], [h2 - .15, w2 - .15]]; for (let i = 1; i < o.n; i++)P.push([-h2 + .2 + 3 * i, w2 - .15]);
          for (const [u, v] of P) bx(u - .07, u + .07, v - .07, v + .07, y, y + hh) }
        else if (it.k === 'ga') { const N = o.f, L = it.L, Wd = it.Wd, A = (a0, a1, b0, b1, ya, yb) => bx(a0 - h2, a1 - h2, b0 - w2, b1 - w2, ya, yb), TOP = N * FH + 1.1;
          for (let a = 10; a <= L - 8; a += 12) for (const b of [Wd - LANE - 7, Wd - LANE - 17]) if (b >= 4) A(a - .3, a + .3, b - .3, b + .3, y, y + N * FH);
          A(R0, R1, Wd - LANE - .15, Wd - LANE + .15, y, y + TOP); A(R1, R1 + 1, Wd - LANE + .35, Wd - .35, y, y + 2.9); A(0, L, Wd, Wd + .3, y, y + TOP);
          for (let k = 0; k <= N; k++) { const yk = y + k * FH, hp = k ? 1.1 : .9; A(-.3, 0, 0, Wd, yk, yk + hp); A(L, L + .3, 0, Wd, yk, yk + hp);
            if (k) A(0, L, -.3, 0, yk, yk + hp); else { A(0, L / 2 - 5, -.3, 0, yk, yk + hp); A(L / 2 + 5, L, -.3, 0, yk, yk + hp) } } }
        else if (it.k === 'heli') { if (o.st) { const tp = it.top; bx(-h2, h2, -w2, -w2 + .3, y, tp); bx(-h2, h2, w2 - .3, w2, y, tp); bx(-h2, -h2 + .3, -w2, w2, y, tp); bx(h2 - .3, h2, -w2, w2, y, tp); bx(h2 - 4.2, h2 - .6, w2 - 4.2, w2 - .6, tp, tp + 2.7) }
          else bx(h2 + .6, h2 + .8, -w2 - .8, -w2 - .6, y, y + 4.2) }
        else if (it.k === 'fuel') { const vc = -w2 + 9, ni = o.n;
          for (let i = 0; i < ni; i++) { const u = (i - (ni - 1) / 2) * 8; bx(u - 2.6, u + 2.6, vc - .6, vc + .6, y, y + .22); for (const e of [-1.2, 1.2]) bx(u + e - .35, u + e + .35, vc - .4, vc + .4, y, y + 1.9); for (const e of [-2.3, 2.3]) bx(u + e - .18, u + e + .18, vc - .18, vc + .18, y, y + 5.3) }
          bx(-7, 7, w2 - 9, w2 - 1, y, y + 3.8); bx(h2 - 2.8, h2 - 1.2, -w2 + 1, -w2 + 1.4, y, y + 6.5) } }
      return n };
    // vrata: otevřou se, když je auto do 10 m před nimi nebo uvnitř, zavřou se 3 s po odjezdu
    W.update = (dt, P) => { for (const d of W.doors) { let near = false;
        for (const p of P) { const dx = p[0] - d.x, dz = p[1] - d.z, al = dx * d.ux + dz * d.uz, nr = dx * d.nx + dz * d.nz; if (Math.abs(al) < d.w / 2 + 2.5 && nr > -7.5 && nr < 10) { near = true; break } }
        if (near) d.t = 3; else d.t -= dt; const tg = d.t > 0 ? 1 : 0, df = tg - d.o; if (df) d.o += Math.sign(df) * Math.min(Math.abs(df), dt / 1.5);
        d.box.cy = d.o > .78 ? d.cy0 + 1000 : d.cy0; if (d.vis) d.vis(d.o) } };
    return W };

  // ---------------------------------------------------------------- vzhled (hra i 3D náhled editoru)
  let CACHE = null;
  function kit(THREE) {
    if (CACHE && CACHE.THREE === THREE) return CACHE;
    const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c };
    const tx = (c, rep, lin) => { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!lin) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t };
    const noise = (base, n, a, sz) => tx(cv(128, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const v = Math.random(); g.fillStyle = v > .5 ? `rgba(255,255,255,${a * v})` : `rgba(0,0,0,${a * (1 - v)})`; g.fillRect(Math.random() * w, Math.random() * h, sz || 2, sz || 2) } }), true);
    const T = { conc: noise('#c7c4bc', 1500, .14), plas: noise('#ffffff', 900, .07), asph: noise('#55565a', 2200, .22), floor: noise('#b2afa8', 1400, .12),
      pav: tx(cv(128, 128, (g, w, h) => { g.fillStyle = '#9b958b'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++)for (let x = 0; x < 4; x++) { const v = 140 + Math.random() * 40 | 0, o = y & 1 ? 16 : 0; g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.fillRect(x * 32 + o + 1, y * 16 + 1, 30, 14) } }), true),
      door: tx(cv(64, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(0, y + 2, w, 1); g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, y + 8, w, 1) } }), true),
      roll: tx(cv(64, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 5) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y, w, 1.5) } }), true),
      wood: tx(cv(128, 128, (g, w, h) => { g.fillStyle = '#8a5e3b'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 0, 2, h); for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(40,20,5,.12)'; g.fillRect(x + 3 + Math.random() * 11, Math.random() * h, 1, 6 + Math.random() * 20) } } }), true),
      corr: tx(cv(64, 64, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + 50 * Math.sin(x / w * PI * 8) | 0; g.fillStyle = `rgb(${v},${v + 2},${v + 6})`; g.fillRect(x, 0, 1, h) } }), true),
      tile: tx(cv(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, r * 16 + 13, w, 3); for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(k * 16 + (r & 1 ? 8 : 0), r * 16, 2, 16) } } }), true),
      shopIn: tx(cv(256, 128, (g, w, h) => { g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h); const pal = ['#d8342c', '#f2b705', '#2c6fb5', '#2f9e4f', '#f08a24', '#7a3fa0', '#1d1d1f', '#c2185b', '#00897b'];
        for (let r = 0; r < 4; r++) { const y0 = 14 + r * 26; g.fillStyle = '#8f949a'; g.fillRect(6, y0 + 20, w - 12, 4); let x = 8; while (x < w - 10) { const bw = 6 + Math.random() * 10, bh = 8 + Math.random() * 11; g.fillStyle = pal[Math.random() * pal.length | 0]; g.fillRect(x, y0 + 20 - bh, bw - 1.5, bh); x += bw } }
        g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, 0, w, 8) })),
      disp: tx(cv(256, 128, (g, w, h) => { g.fillStyle = '#f4efe6'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8cfc0'; g.fillRect(0, h - 22, w, 22); const pal = ['#2b3a55', '#9a2a22', '#e8a300', '#1f7a3a', '#6d2f8f', '#f2f2f2'];
        for (let k = 0; k < 5; k++) { const x = 18 + k * 48; g.fillStyle = '#c9c2b4'; g.fillRect(x + 8, h - 40, 26, 18); g.fillStyle = pal[k % pal.length]; g.beginPath(); g.ellipse(x + 21, h - 62, 12, 22, 0, 0, 7); g.fill(); g.fillStyle = '#e2c9a8'; g.beginPath(); g.arc(x + 21, h - 92, 7, 0, 7); g.fill() }
        g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, w, 10) })),
      pBlue: null };
    const M = (c, x) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .8, metalness: 0, envMapIntensity: .55 }, x || {}));
    const MA = { conc: M(0xffffff, { map: T.conc, vertexColors: true, side: THREE.DoubleSide }), plas: M(0xffffff, { map: T.plas, vertexColors: true, side: THREE.DoubleSide, roughness: .9 }),
      asph: M(0xffffff, { map: T.asph, roughness: .95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), pav: M(0xffffff, { map: T.pav, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      floor: M(0xffffff, { map: T.floor, roughness: .7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), roof: M(0x4f5256, { roughness: .95, side: THREE.DoubleSide }), tile: M(0xffffff, { map: T.tile, vertexColors: true, roughness: .75, side: THREE.DoubleSide }),
      metal: M(0x8e9399, { metalness: .55, roughness: .4 }), dark: M(0x2b2e32, { metalness: .4, roughness: .5 }), white: M(0xf2f2ee, { roughness: .6 }), inner: M(0x6b6e72, { roughness: .9, side: THREE.DoubleSide }),
      wood: M(0xffffff, { map: T.wood, roughness: .85, side: THREE.DoubleSide }), corr: M(0xffffff, { map: T.corr, metalness: .45, roughness: .45, side: THREE.DoubleSide }),
      poly: new THREE.MeshStandardMaterial({ color: 0xdfe9ef, transparent: true, opacity: .45, roughness: .2, metalness: 0, depthWrite: false, side: THREE.DoubleSide }),
      glass: new THREE.MeshStandardMaterial({ color: 0x9fbccc, transparent: true, opacity: .3, roughness: .05, metalness: .5, depthWrite: false, side: THREE.DoubleSide }),
      light: new THREE.MeshStandardMaterial({ color: 0xfffaf0, emissive: 0xfff4dc, emissiveIntensity: 1.4, roughness: .5 }), line: M(0xf2f1ea, { roughness: .7, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }),
      yb: M(0xffffff, { map: tx(cv(64, 8, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i & 1 ? '#111' : '#f2c200'; g.fillRect(i * 8, 0, 8, h) } }), true) }),
      shopIn: M(0xffffff, { map: T.shopIn, emissive: 0xffffff, emissiveMap: T.shopIn, emissiveIntensity: .55, roughness: .9 }), disp: M(0xffffff, { map: T.disp, emissive: 0xffffff, emissiveMap: T.disp, emissiveIntensity: .5, roughness: .9 }) };
    const DM = new Map(); MA.doorC = (hex, roll) => { const k = hex + (roll ? 'r' : 'd'); let m = DM.get(k); if (!m) { m = M(hex, { map: roll ? T.roll : T.door, roughness: .55, metalness: .25 }); DM.set(k, m) } return m };
    // nápis: text na barevném podkladu (svítí i v noci)
    MA.sign = (text, bg, fg, w, h) => { const c = cv(512, Math.max(64, Math.round(512 * h / w)), (g, W2, H2) => { g.fillStyle = bg; g.fillRect(0, 0, W2, H2); g.fillStyle = fg; let fs = H2 * .7; g.font = `900 ${fs}px Arial, sans-serif`; while (fs > 10 && g.measureText(text).width > W2 * .9) { fs *= .9; g.font = `900 ${fs}px Arial, sans-serif` } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W2 / 2, H2 / 2 + fs * .04) });
      const t = tx(c); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .45, roughness: .5 }) };
    CACHE = { THREE, MA, T, cv, tx }; return CACHE }
  // skladba geometrie: obdélníky podle materiálů, vrcholové barvy
  function geoSet(THREE) { const A = {}, col = new THREE.Color();
    const get = k => A[k] || (A[k] = { p: [], u: [], c: [] });
    const quad = (k, P, U, c) => { const a = get(k); for (const i of [0, 1, 2, 0, 2, 3]) { a.p.push(P[i][0], P[i][1], P[i][2]); a.u.push(U ? U[i][0] : 0, U ? U[i][1] : 0); a.c.push(c[0], c[1], c[2]) } };
    const hc = h => { col.setHex(h).convertSRGBToLinear(); return [col.r, col.g, col.b] };
    const flush = (G, MA, cast) => { for (const k in A) { const a = A[k]; if (!a.p.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(a.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(a.c, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, MA[k]); m.castShadow = cast !== false && k !== 'asph' && k !== 'pav' && k !== 'floor' && k !== 'line' && k !== 'glass'; m.receiveShadow = true; G.add(m) } };
    return { quad, hc, flush } }
  // kvádr v rámu (u, v) → svět; uv po metrech (s = měřítko)
  function boxer(S, F) { const W = (u, v) => [F.x + u * F.c - v * F.s, F.z + u * F.s + v * F.c];
    const P = (u, v, y) => { const q = W(u, v); return [q[0], y, q[1]] };
    // obdélníky s normálou ven (jednostranné materiály)
    const box = (k, u0, u1, v0, v1, y0, y1, c, s, skipBot) => { s = s || 2; const du = (u1 - u0) / s, dv = (v1 - v0) / s, dy = (y1 - y0) / s, U4 = (a, b2) => [[0, 0], [a, 0], [a, b2], [0, b2]];
      S.quad(k, [P(u1, v0, y0), P(u0, v0, y0), P(u0, v0, y1), P(u1, v0, y1)], U4(du, dy), c); S.quad(k, [P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1)], U4(du, dy), c);
      S.quad(k, [P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1)], U4(dv, dy), c); S.quad(k, [P(u1, v1, y0), P(u1, v0, y0), P(u1, v0, y1), P(u1, v1, y1)], U4(dv, dy), c);
      S.quad(k, [P(u0, v0, y1), P(u0, v1, y1), P(u1, v1, y1), P(u1, v0, y1)], [[0, 0], [0, dv], [du, dv], [du, 0]], c); if (!skipBot) S.quad(k, [P(u0, v0, y0), P(u1, v0, y0), P(u1, v1, y0), P(u0, v1, y0)], [[0, 0], [du, 0], [du, dv], [0, dv]], c) };
    const flat = (k, u0, u1, v0, v1, y, c, s) => { s = s || 2; S.quad(k, [P(u0, v0, y), P(u0, v1, y), P(u1, v1, y), P(u1, v0, y)], [[u0 / s, v0 / s], [u0 / s, v1 / s], [u1 / s, v1 / s], [u1 / s, v0 / s]], c) };
    return { W, P, box, flat } }

  ST.decor = function (THREE, G, W, opt) {
    opt = opt || {}; const MOB = !!opt.MOB, K = kit(THREE), MA = K.MA, out = new THREE.Group(); G.add(out); const S = geoSet(THREE), hc = S.hc, WH = hc(0xffffff);
    const add = (geo, mat, x, y, z, ry, cast) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.castShadow = cast !== false; m.receiveShadow = true; out.add(m); return m };
    // vrata: skupina v horní hraně otvoru, roleta / sekční vrata se při otevření stáhnou nahoru
    const doorVis = (d, roll, hex) => { const g = new THREE.Group(); g.position.set(d.x, d.y + d.h, d.z); g.rotation.y = Math.atan2(-d.uz, d.ux); out.add(g);
      const geo = new THREE.BoxGeometry(d.w, d.h, .05); geo.translate(0, -d.h / 2, 0); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++)uv.setXY(i, uv.getX(i), uv.getY(i) * d.h / 2.2);
      const m = new THREE.Mesh(geo, MA.doorC(hex, roll)); m.castShadow = true; m.receiveShadow = true; g.add(m);
      d.g = g; d.vis = o => { const k = Math.max(.03, 1 - o); m.scale.y = k; m.visible = k > .035 }; d.vis(d.o) };
    for (const it of W.items) { const F = it, B = boxer(S, F), y = it.y, h2 = it.L / 2, w2 = it.Wd / 2, o = it.o, pd = it.pad, yaw = Math.atan2(-it.s, it.c);
      const ap = (k, u0, u1, v0, v1, dy) => B.flat(k, u0, u1, v0, v1, y + (dy || .03), WH, k === 'pav' ? 1.6 : 4);
      if (it.k === 'gar' || it.k === 'rgar') { const rg = it.k === 'rgar', P = rg ? 3 : 3.1, dw = rg ? 2.4 : 2.6, dh = rg ? 2.1 : 2.25, hh = rg ? 2.6 : 2.8, vf = -w2, off = rg ? .15 : .25;
        const wk = rg ? 'conc' : 'plas', wc = rg ? hc(0xcfccc5) : hc(ST.WC[o.wc]);
        ap('asph', pd[0], pd[1], pd[2], -w2); B.flat('floor', -h2 + .2, h2 - .2, -w2 + .2, w2 - .2, y + .04, WH, 3);
        B.box(wk, -h2, h2, w2 - .2, w2, y, y + hh, wc); B.box(wk, -h2, -h2 + .2, -w2, w2 - .2, y, y + hh, wc); B.box(wk, h2 - .2, h2, -w2, w2 - .2, y, y + hh, wc); B.box(wk, -h2 + .2, h2 - .2, vf, vf + .2, y + dh, y + hh, wc);
        let t = -h2 + .2; for (let i = 0; i < o.n; i++) { const c = -h2 + off + P * (i + .5), u0 = c - dw / 2, u1 = c + dw / 2; if (u0 - t > .03) B.box(wk, t, u0, vf, vf + .2, y, y + dh, wc); t = u1;
          B.box('dark', u0 - .06, u1 + .06, vf - .04, vf + .02, y + dh, y + dh + .1, WH); for (const e of [u0 - .06, u1]) B.box('dark', e, e + .06, vf - .04, vf + .02, y, y + dh, WH);
          if (rg && i) { const p = -h2 + off + P * i; B.box('conc', p - .075, p + .075, vf + .2, w2 - .2, y, y + hh, wc) }
          const lp = B.W(c, w2 - 1.2); add(new THREE.BoxGeometry(.6, .05, .14), MA.light, lp[0], y + hh - .03, lp[1], yaw, false) }
        if (h2 - .2 - t > .03) B.box(wk, t, h2 - .2, vf, vf + .2, y, y + dh, wc);
        if (!rg && o.r) { const rr = 1.5, ye = y + hh, ov = .35; const Pp = (u, v, yy) => B.P(u, v, yy); const rc = hc(0x8f3a26);
          S.quad('tile', [Pp(-h2 - ov, -w2 - ov, ye - .2), Pp(h2 + ov, -w2 - ov, ye - .2), Pp(h2 + ov, 0, ye + rr), Pp(-h2 - ov, 0, ye + rr)], [[0, 0], [h2 / .8, 0], [h2 / .8, 2.6], [0, 2.6]], rc);
          S.quad('tile', [Pp(h2 + ov, w2 + ov, ye - .2), Pp(-h2 - ov, w2 + ov, ye - .2), Pp(-h2 - ov, 0, ye + rr), Pp(h2 + ov, 0, ye + rr)], [[0, 0], [h2 / .8, 0], [h2 / .8, 2.6], [0, 2.6]], rc);
          for (const u of [-h2, h2]) { const a = Pp(u, -w2, ye), b2 = Pp(u, w2, ye), c2 = Pp(u, 0, ye + rr); S.quad('plas', [a, b2, c2, c2], [[0, 0], [1, 0], [.5, .5], [.5, .5]], wc) }
          B.flat('roof', -h2 + .2, h2 - .2, -w2 + .2, w2 - .2, ye - .02, WH) }
        else { B.box('roof', -h2 - .15, h2 + .15, -w2 - .25, w2 + .15, y + hh, y + hh + .16, WH); B.box('metal', -h2 - .17, h2 + .17, -w2 - .27, -w2 - .2, y + hh - .02, y + hh + .22, WH) }
        const cols = rg && o.mix ? ST.DC : null; let di = 0; for (const d of W.doors) if (d.it === it) { doorVis(d, false, cols ? cols[(di + o.dc) % cols.length] : ST.DC[o.dc]); di++ } }
      else if (it.k === 'carp') { const hh = 2.45, wood = o.m === 0, pk = wood ? 'wood' : 'metal', ps = wood ? .07 : .05, yt = y + hh;
        ap('pav', -h2 - .6, h2 + .6, pd[2], w2 + .5, .035);
        const P = [[-h2 + .15, -w2 + .15], [h2 - .15, -w2 + .15], [-h2 + .15, w2 - .15], [h2 - .15, w2 - .15]]; for (let i = 1; i < o.n; i++)P.push([-h2 + .2 + 3 * i, w2 - .15]);
        for (const [u, v] of P) B.box(pk, u - ps, u + ps, v - ps, v + ps, y, yt, WH, 1);
        const up = o.r ? .45 : 0; for (const v of [-w2 + .15, w2 - .15]) { const yy = yt + (v > 0 ? up : 0); B.box(pk, -h2, h2, v - .08, v + .08, yy - .22, yy, WH, 1) }
        const rk = o.m === 2 ? 'poly' : o.m === 1 ? 'corr' : 'wood', Pp = (u, v, yy) => B.P(u, v, yy), r0 = yt + .02, r1 = yt + up + .02;
        S.quad(rk, [Pp(-h2 - .25, -w2 - .35, r0), Pp(h2 + .25, -w2 - .35, r0), Pp(h2 + .25, w2 + .25, r1), Pp(-h2 - .25, w2 + .25, r1)], [[0, 0], [it.L / 1.5, 0], [it.L / 1.5, it.Wd / 1.5], [0, it.Wd / 1.5]], WH);
        if (o.m !== 2) S.quad('roof', [Pp(-h2 - .25, w2 + .25, r1 - .05), Pp(h2 + .25, w2 + .25, r1 - .05), Pp(h2 + .25, -w2 - .35, r0 - .05), Pp(-h2 - .25, -w2 - .35, r0 - .05)], null, WH) }
      else if (it.k === 'ga') { const N = o.f, L = it.L, Wd = it.Wd, A = (k, a0, a1, b0, b1, ya, yb, c) => B.box(k, a0 - h2, a1 - h2, b0 - w2, b1 - w2, ya, yb, c || WH, 3), cc = hc(0xc9c6be), cd = hc(0xa7a49c);
        ap('asph', pd[0], pd[1], pd[2], -w2 + .1); B.flat('floor', -h2, h2, -w2, w2, y + .04, WH, 3);
        for (let k = 1; k <= N; k++) { const yk = y + k * FH; A('conc', 0, L, 0, Wd - LANE, yk - .3, yk, cc); A('conc', 0, R0, Wd - LANE, Wd, yk - .3, yk, cc); A('conc', R1, L, Wd - LANE, Wd, yk - .3, yk, cc) }
        for (let k = 0; k < N; k++) { const ya = y + k * FH, yb2 = ya + FH, Pp = (a, b, yy) => B.P(a - h2, b - w2, yy), b0 = Wd - LANE, b1 = Wd;
          S.quad('conc', [Pp(R0, b0, ya + .01), Pp(R1, b0, yb2 + .01), Pp(R1, b1, yb2 + .01), Pp(R0, b1, ya + .01)], [[0, 0], [8, 0], [8, 2.3], [0, 2.3]], cc);
          S.quad('conc', [Pp(R0, b1, ya - .26), Pp(R1, b1, yb2 - .26), Pp(R1, b0, yb2 - .26), Pp(R0, b0, ya - .26)], [[0, 0], [8, 0], [8, 2.3], [0, 2.3]], cd);
          for (const bb of [b0, b1]) S.quad('conc', [Pp(R0, bb, ya - .26), Pp(R1, bb, yb2 - .26), Pp(R1, bb, yb2 + .01), Pp(R0, bb, ya + .01)], null, cd);
          for (let a = R0 + 2; a < R1; a += 4) { const yy = ya + (a - R0) / (R1 - R0) * FH; A('line', a - .06, a + .06, b0 + .3, b1 - .3, yy + .02, yy + .025) } }
        for (let a = 10; a <= L - 8; a += 12) for (const b of [Wd - LANE - 7, Wd - LANE - 17]) if (b >= 4) A('conc', a - .3, a + .3, b - .3, b + .3, y, y + N * FH, cd);
        const TOP = N * FH + 1.1; A('conc', R0, R1, Wd - LANE - .15, Wd - LANE + .15, y, y + TOP, cd); A('conc', R1, R1 + 1, Wd - LANE + .35, Wd - .35, y, y + 2.9, cd); A('conc', 0, L, Wd, Wd + .3, y, y + TOP, cc);
        for (let k = 0; k <= N; k++) { const yk = y + k * FH, hp = k ? 1.1 : .9; A('conc', -.3, 0, 0, Wd, yk, yk + hp, cc); A('conc', L, L + .3, 0, Wd, yk, yk + hp, cc);
          if (k) A('conc', 0, L, -.3, 0, yk, yk + hp, cc); else { A('conc', 0, L / 2 - 5, -.3, 0, yk, yk + hp, cc); A('conc', L / 2 + 5, L, -.3, 0, yk, yk + hp, cc) }
          // stání: řada u průčelí a u stěny ramp, uprostřed dvojřada (je-li místo)
          const yl = yk + .015, row = (b0, b1, a0, a1) => { for (let a = a0; a <= a1 + .01; a += 2.5) A('line', a - .06, a + .06, b0, b1, yl, yl + .005) }, Wp = Wd - LANE;
          if (k === 0) { row(.4, 5.2, 2, L / 2 - 6); row(.4, 5.2, L / 2 + 6, L - 2) } else row(.4, 5.2, 2, L - 2);
          row(Wp - 5.2, Wp - .4, 2, L - 2); if (Wp >= 32) { row(11.2, 16, 2, L - 2); row(16, 20.8, 2, L - 2) }
          if (k >= 1) for (let a = 6; a < L - 2; a += 8) for (const b of [3, Wp - 3]) { const lp = B.W(a - h2, b - w2); add(new THREE.BoxGeometry(1.4, .05, .18), MA.light, lp[0], yk - .33, lp[1], yaw, false) } }
        { const lp = B.W(0, -w2 - .35); const sg = add(new THREE.BoxGeometry(Math.min(14, L * .3), 1.2, .12), MA.sign(o.nm, '#1f4fa0', '#ffffff', 14, 1.2), lp[0], y + FH + .62, lp[1], yaw, false);   // na zábradlí 1. patra nad vjezdem
          const pp = B.W(-h2 + 3, -w2 - .2), ps = add(new THREE.BoxGeometry(2.2, 2.2, .14), MA.sign('P', '#1f4fa0', '#ffffff', 2.2, 2.2), pp[0], y + N * FH + 2.6, pp[1], yaw, false); ps.castShadow = true;
          const bar = B.W(0, -w2 - .5); add(new THREE.BoxGeometry(10, .18, .18), MA.yb, bar[0], y + 2.2, bar[1], yaw, false); for (const e of [-5.1, 5.1]) { const q = B.W(e, -w2 - .5); add(new THREE.BoxGeometry(.12, 2.3, .12), MA.metal, q[0], y + 1.15, q[1], 0) } } }
      else if (it.k === 'fuel') { const vc = -w2 + 9, ni = o.n, cl2 = ST.SC[o.sc], CW = ni * 8 + 4, ch = 5.3;
        ap('asph', -h2, h2, -w2, w2); B.flat('pav', -9, 9, w2 - 10.5, w2, y + .045, WH, 1.6);
        for (let k = -1; k <= 1; k += 2) for (let a = -h2 + 2; a < h2 - 2; a += 3) B.flat('line', a, a + 1.6, vc + k * 4.6 - .07, vc + k * 4.6 + .07, y + .05, WH);
        B.box('conc', -CW / 2, CW / 2, vc - 5.6, vc + 5.6, y + ch, y + ch + .35, hc(0xeeeeea), 2); for (const [v0, v1] of [[vc - 5.7, vc - 5.55], [vc + 5.55, vc + 5.7]]) B.box('plas', -CW / 2 - .05, CW / 2 + .05, v0, v1, y + ch - .25, y + ch + .9, hc(parseInt(cl2.slice(1), 16)), 1);
        for (const e of [-1, 1]) B.box('plas', e * CW / 2 - .1, e * CW / 2 + .1, vc - 5.7, vc + 5.7, y + ch - .25, y + ch + .9, hc(parseInt(cl2.slice(1), 16)), 1);
        { const lp = B.W(0, vc - 5.75), sg = add(new THREE.BoxGeometry(Math.min(CW * .6, 12), .8, .06), MA.sign(o.nm, cl2, '#ffffff', 12, .8), lp[0], y + ch + .32, lp[1], yaw, false); sg.castShadow = false }
        for (let a = -CW / 2 + 2; a < CW / 2 - 1; a += 3.2) for (const b of [vc - 3, vc + 3]) { const lp = B.W(a, b); add(new THREE.BoxGeometry(1.6, .04, .5), MA.light, lp[0], y + ch - .02, lp[1], yaw, false) }
        for (let i = 0; i < ni; i++) { const u = (i - (ni - 1) / 2) * 8; B.box('conc', u - 2.6, u + 2.6, vc - .6, vc + .6, y, y + .22, hc(0xd8d6d0), 1);
          for (const e of [-2.3, 2.3]) B.box('white', u + e - .18, u + e + .18, vc - .18, vc + .18, y + .22, y + ch, WH, 1);
          for (const e of [-1.2, 1.2]) { B.box('white', u + e - .33, u + e + .33, vc - .38, vc + .38, y + .22, y + 1.9, WH, 1); B.box('plas', u + e - .34, u + e + .34, vc - .39, vc + .39, y + 1.45, y + 1.9, hc(parseInt(cl2.slice(1), 16)), 1); for (const v of [vc - .4, vc + .4]) B.box('dark', u + e - .2, u + e + .2, v - .01, v + .01, y + 1.05, y + 1.35, WH, 1) } }
        { const k0 = w2 - 9, k1 = w2 - 1; B.box('plas', -7, 7, k1 - .2, k1, y, y + 3.8, hc(0xf2f0ea)); B.box('plas', -7, -6.8, k0, k1, y, y + 3.8, hc(0xf2f0ea)); B.box('plas', 6.8, 7, k0, k1, y, y + 3.8, hc(0xf2f0ea));
          B.box('plas', -7, 7, k0, k0 + .2, y + 3, y + 3.8, hc(0xf2f0ea)); B.box('plas', -7, -3, k0, k0 + .2, y, y + 3, hc(0xf2f0ea)); B.box('roof', -7.3, 7.3, k0 - .5, k1 + .3, y + 3.8, y + 4.05, WH);
          B.box('plas', -7.32, 7.32, k0 - .52, k0 - .46, y + 3.6, y + 4.25, hc(parseInt(cl2.slice(1), 16)), 1); B.flat('floor', -6.8, 6.8, k0 + .2, k1 - .2, y + .05, WH, 3);
          const gp = B.W(2, k0 + .1); add(new THREE.BoxGeometry(10, 3, .04), MA.glass, gp[0], y + 1.5, gp[1], yaw, false); const ip = B.W(0, k1 - .25); add(new THREE.PlaneGeometry(13.4, 3), MA.shopIn, ip[0], y + 1.5, ip[1], yaw + PI, false).castShadow = false;
          const sp = B.W(0, k0 - .55); add(new THREE.BoxGeometry(8, .55, .05), MA.sign(o.nm, '#ffffff', cl2, 8, .55), sp[0], y + 3.93, sp[1], yaw, false);
          const lp = B.W(0, k0 + 4); add(new THREE.BoxGeometry(10, .05, .3), MA.light, lp[0], y + 3.72, lp[1], yaw, false) }
        { const tp = B.W(h2 - 2, -w2 + 1.2); add(new THREE.BoxGeometry(1.6, 6.5, .4), MA.white, tp[0], y + 3.25, tp[1], yaw); const sg = add(new THREE.BoxGeometry(1.5, 1.1, .42), MA.sign(o.nm, cl2, '#ffffff', 1.5, 1.1), tp[0], y + 5.7, tp[1], yaw, false);
          const pr = K.cv(256, 320, (g, w, h) => { g.fillStyle = '#16181b'; g.fillRect(0, 0, w, h); g.font = '700 30px Arial'; g.fillStyle = '#ddd'; const L2 = [['Natural 95', '38,90'], ['Natural 98', '42,50'], ['Diesel', '36,40'], ['LPG', '18,90']]; L2.forEach((r, i) => { g.textAlign = 'left'; g.fillStyle = '#e8e8e8'; g.fillText(r[0], 14, 52 + i * 74); g.textAlign = 'right'; g.fillStyle = '#ffb800'; g.font = '700 38px monospace'; g.fillText(r[1], w - 14, 52 + i * 74); g.font = '700 30px Arial' }) }), pt = K.tx(pr);
          add(new THREE.BoxGeometry(1.5, 3.4, .42), new THREE.MeshStandardMaterial({ map: pt, emissive: 0xffffff, emissiveMap: pt, emissiveIntensity: .5, roughness: .5 }), tp[0], y + 3.3, tp[1], yaw, false) } }
      else if (it.k === 'heli') { const roof = !!o.st, tp = roof ? it.top : y, L = it.L, cc = hc(0xc9c6bf), R0 = L * .36, T = L * .34;
        if (roof) { const N = o.f, wc = hc(0xe4e1da), gc = hc(0xffffff); B.box('conc', -h2, h2, -w2, w2, y, tp - .02, wc, 3);
          for (let k = 0; k < N; k++) { const y0 = y + k * 3.4 + 1.0; for (const [a, bb] of [[-h2 - .03, -h2 + .02], [h2 - .02, h2 + .03]]) B.box('dark', a, bb, -w2 + 1.2, w2 - 1.2, y0, y0 + 1.6, WH, 2); for (const [a, bb] of [[-w2 - .03, -w2 + .02], [w2 - .02, w2 + .03]]) B.box('dark', -h2 + 1.2, h2 - 1.2, a, bb, y0, y0 + 1.6, WH, 2) }
          B.box('conc', -h2 - .1, h2 + .1, -w2 - .1, w2 + .1, tp - .35, tp, hc(0xb5b2ab), 3);
          for (let a = -h2; a <= h2 + .01; a += L / 8) for (const v of [-w2, w2]) B.box('metal', a - .03, a + .03, v - .03, v + .03, tp, tp + 1.0, WH, 1);
          for (let v = -w2; v <= w2 + .01; v += L / 8) for (const a of [-h2, h2]) B.box('metal', a - .03, a + .03, v - .03, v + .03, tp, tp + 1.0, WH, 1);
          for (const v of [-w2, w2]) B.box('metal', -h2, h2, v - .03, v + .03, tp + .97, tp + 1.03, WH, 1); for (const a of [-h2, h2]) B.box('metal', a - .03, a + .03, -w2, w2, tp + .97, tp + 1.03, WH, 1);
          B.box('conc', h2 - 4.2, h2 - .6, w2 - 4.2, w2 - .6, tp, tp + 2.7, wc, 2); B.box('dark', h2 - 2.9, h2 - 1.9, w2 - 4.23, w2 - 4.19, tp, tp + 2.1, WH, 1);
          for (const [a, v] of [[-h2, -w2], [h2, -w2], [-h2, w2], [h2, w2]]) { const q = B.W(a, v); add(new THREE.SphereGeometry(.14, 8, 6), MA.red || (MA.red = new THREE.MeshBasicMaterial({ color: 0xff2010, toneMapped: false })), q[0], tp + 1.15, q[1], 0, false) } }
        else B.flat('conc', -h2, h2, -w2, w2, y + .04, cc, 3);
        // plocha: tmavý čtverec, bílý okraj, žlutý kruh, bílé H (čitelné ve směru u)
        B.flat('asph', -T, T, -T, T, tp + .055, WH); for (const [a0, a1, b0, b1] of [[-T, T, -T, -T + .35], [-T, T, T - .35, T], [-T, -T + .35, -T, T], [T - .35, T, -T, T]]) B.flat('line', a0, a1, b0, b1, tp + .065, WH);
        { const rg = new THREE.RingGeometry(R0 * .82, R0 * .82 + .45, 48); rg.rotateX(-PI / 2); const m = add(rg, MA.ring || (MA.ring = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: .7, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })), it.x, tp + .07, it.z, 0, false); m.receiveShadow = true }
        { const hh = R0 * .62, hw = R0 * .4, sw = Math.max(.5, L * .045); B.flat('line', -hh, hh, -hw - sw / 2, -hw + sw / 2, tp + .075, WH); B.flat('line', -hh, hh, hw - sw / 2, hw + sw / 2, tp + .075, WH); B.flat('line', -sw / 2, sw / 2, -hw, hw, tp + .075, WH) }
        { const gm = MA.green || (MA.green = new THREE.MeshBasicMaterial({ color: 0x3dff6a, toneMapped: false })), n = Math.max(3, Math.round(T * 2 / 3)); for (let i = 0; i <= n; i++) { const a = -T + 2 * T * i / n; for (const [u, v] of [[a, -T - .3], [a, T + .3], [-T - .3, a], [T + .3, a]]) { const q = B.W(u, v); add(new THREE.CylinderGeometry(.09, .11, .14, 8), gm, q[0], tp + .1, q[1], 0, false) } } }
        if (!roof) { const q = B.W(h2 + .7, -w2 - .7); add(new THREE.CylinderGeometry(.06, .08, 4.2, 8), MA.metal, q[0], y + 2.1, q[1], 0); const sc = K.cv(64, 16, (g, w, h) => { for (let i = 0; i < 5; i++) { g.fillStyle = i & 1 ? '#f4f4f0' : '#ff5a1a'; g.fillRect(i * w / 5, 0, w / 5, h) } });
          const sk = new THREE.Mesh(new THREE.CylinderGeometry(.18, .38, 2.2, 12, 1, true), new THREE.MeshStandardMaterial({ map: K.tx(sc), roughness: .9, side: THREE.DoubleSide })); sk.rotation.z = PI / 2 - .25; sk.rotation.y = yaw + .8; sk.position.set(q[0] + Math.cos(-yaw - .8) * 1.05, y + 3.9, q[1] + Math.sin(-yaw - .8) * 1.05); sk.castShadow = true; out.add(sk) } }
      else if (it.k === 'shop') { ap('asph', pd[0], pd[1], pd[2], -w2 - 4.6, .15); ap('pav', -h2 - .3, h2 + .3, -w2 - 4.6, -w2, .17);   // předprostor ve výšce podlahy obchodu (+12 cm)
        if (!root.SHOPS) { const cc = hc(0xc9ccce), col = ST.SC[o.sc]; B.box('conc', -h2, h2, -w2, w2, y, y + 6.2, cc, 4); B.box('roof', -h2 - .3, h2 + .3, -w2 - 4.5, w2 + .3, y + 6.2, y + 6.7, WH);   // náhled v editoru (hra staví obchod v shops.js)
          for (let a = -h2 + 12; a <= h2 - 1.5; a += 6.8) B.box('white', a - .18, a + .18, -w2 - 4.3, -w2 - 3.9, y, y + 6.2, WH);
          const gp = B.W(-h2 + Math.min(it.L - 3, Math.max(14, it.L * .55)) / 2, -w2 - .05); add(new THREE.BoxGeometry(Math.min(it.L - 3, Math.max(14, it.L * .55)), 3.2, .05), MA.glass, gp[0], y + 1.7, gp[1], yaw, false);
          const sp = B.W(h2 - (it.L - Math.min(it.L - 3, Math.max(14, it.L * .55))) / 2, -w2 - .1); add(new THREE.BoxGeometry(Math.min(14, it.L * .3), 1.6, .1), MA.sign(o.nm, '#ffffff', col, 14, 1.6), sp[0], y + 4.6, sp[1], yaw, false) } } }
    S.flush(out, MA, !MOB);
    return out };

  // ---------------------------------------------------------------- doplňky domů (vzhled): výloha s nápisem, obchod v přízemí, vjezd s vraty, vchod, balkony
  // L = [{b, lay, gm, y1}]
  ST.houseDecor = function (THREE, G, L, opt) {
    opt = opt || {}; const K = kit(THREE), MA = K.MA, out = new THREE.Group(); G.add(out); const S = geoSet(THREE), WH = S.hc(0xffffff);
    const add = (geo, mat, x, y, z, ry, cast) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.castShadow = cast !== false; m.receiveShadow = true; out.add(m); return m };
    for (const { lay, gm, y1 } of L) { const F = { x: lay.ax, z: lay.az, c: lay.ux, s: lay.uz }, sg = (lay.nx * -lay.uz + lay.nz * lay.ux) > 0 ? 1 : -1, B = boxer(S, F), x = lay.x, yaw = Math.atan2(-lay.uz, lay.ux);
      // v > 0 = ven z domu (sg obrací osu v, ať je ven vždy kladně)
      const bx = (k, t0, t1, v0, v1, ya, yb, c, s) => { const a = sg * v0, b2 = sg * v1; B.box(k, t0, t1, Math.min(a, b2), Math.max(a, b2), ya, yb, c || WH, s) };
      const at = (t, v) => B.W(t, sg * v);
      if (lay.sf) { const [t0, t1] = lay.sf, w = t1 - t0, tm = (t0 + t1) / 2, top = gm + 3.2, col = ST.SC[x.sc | 0] || ST.SC[0], shop = x.sf === 2;
        // vnitřek za sklem (hloubka 1,4 m), podsvícený
        const ip = at(tm, -1.4); add(new THREE.PlaneGeometry(w - .1, 2.9), shop ? MA.shopIn : MA.disp, ip[0], gm + .3 + 1.45, ip[1], yaw + (sg > 0 ? 0 : PI), false).castShadow = false;
        bx('inner', t0, t0 + .05, -1.45, 0, gm, top, S.hc(0xe9e4da)); bx('inner', t1 - .05, t1, -1.45, 0, gm, top, S.hc(0xe9e4da)); bx('inner', t0, t1, -1.45, 0, top - .05, top, S.hc(0xf4f1ea)); bx('inner', t0, t1, -1.45, 0, gm, gm + .3, S.hc(0xb8b2a6));
        const gp = at(tm, -.06); add(new THREE.BoxGeometry(w, top - gm - .45, .03), MA.glass, gp[0], gm + .4 + (top - gm - .45) / 2, gp[1], yaw, false);
        bx('dark', t0 - .08, t1 + .08, -.08, .06, gm, gm + .4); bx('dark', t0 - .08, t1 + .08, -.08, .06, top - .1, top);
        const nm = Math.max(1, Math.round(w / 1.9)); for (let q = 0; q <= nm; q++) { const t = t0 + q * w / nm; bx('dark', t - .05, t + .05, -.08, .06, gm, top) }
        if (shop) { const dp = at(tm, -.02); add(new THREE.BoxGeometry(1.2, 2.3, .06), MA.dark, dp[0], gm + 1.15, dp[1], yaw, false); }
        // markýza a nápis
        const mk = K.cv(64, 32, (g, w2, h2) => { for (let i = 0; i < 8; i++) { g.fillStyle = i & 1 ? '#f4f2ec' : col; g.fillRect(i * 8, 0, 8, h2) } }), mt = K.tx(mk, true), mm = new THREE.MeshStandardMaterial({ map: mt, roughness: .85, side: THREE.DoubleSide });
        { const g = new THREE.BufferGeometry(), A = at(t0, .02), Bq = at(t1, .02), C2 = at(t1, 1.35), D2 = at(t0, 1.35), yA = top - .15, yB = top - .75;
          g.setAttribute('position', new THREE.Float32BufferAttribute([A[0], yA, A[1], Bq[0], yA, Bq[1], C2[0], yB, C2[1], A[0], yA, A[1], C2[0], yB, C2[1], D2[0], yB, D2[1]], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / 1.2, 0, w / 1.2, 1, 0, 0, w / 1.2, 1, 0, 1], 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mm); m.castShadow = true; out.add(m) }
        const sp = at(tm, .1); add(new THREE.BoxGeometry(Math.min(w, 9), .62, .08), MA.sign((x.st || (shop ? 'OBCHOD' : 'VÝLOHA')).toUpperCase().slice(0, 22), col, '#ffffff', Math.min(w, 9), .62), sp[0], top + .4, sp[1], yaw, false) }
      if (lay.gd) { const [g0, g1, dh] = lay.gd, dep = lay.dep, ci = S.hc(0x8d8f92), d = lay.door;
        bx('inner', g0 - .12, g0, -dep, -.3, gm, gm + 3, ci); bx('inner', g1, g1 + .12, -dep, -.3, gm, gm + 3, ci); bx('inner', g0 - .12, g1 + .12, -dep - .12, -dep, gm, gm + 3, ci); bx('inner', g0, g1, -dep, -.3, gm + 2.95, gm + 3.05, S.hc(0xb3b5b8));
        B.flat('floor', g0, g1, Math.min(0, -sg * dep), Math.max(0, -sg * dep), gm + .03, WH, 3); bx('dark', g0 - .1, g1 + .1, -.05, .06, gm + dh, gm + dh + .12); for (const e of [g0 - .1, g1]) bx('dark', e, e + .1, -.05, .06, gm, gm + dh);
        const lp = at((g0 + g1) / 2, -dep / 2); add(new THREE.BoxGeometry(.8, .05, .15), MA.light, lp[0], gm + 2.92, lp[1], yaw, false);
        if (d) { const g = new THREE.Group(); g.position.set(d.x + d.nx * .06, gm + dh, d.z + d.nz * .06); g.rotation.y = yaw; out.add(g); const geo = new THREE.BoxGeometry(g1 - g0, dh, .05); geo.translate(0, -dh / 2, 0);
          const m = new THREE.Mesh(geo, MA.doorC(ST.DC[(x.dc | 0) % ST.DC.length] || ST.DC[0], true)); m.castShadow = true; g.add(m); d.g = g; d.vis = o => { const k = Math.max(.03, 1 - o); m.scale.y = k; m.visible = k > .035 }; d.vis(d.o) } }
      if (lay.en != null) { const t = lay.en; bx('dark', t - .55, t + .55, -.04, .04, gm, gm + 2.25, S.hc(0x5a4636)); bx('white', t - .65, t + .65, -.04, .05, gm + 2.25, gm + 2.35); bx('conc', t - .9, t + .9, 0, 1.4, gm + 2.55, gm + 2.68, S.hc(0x9a9690)); bx('conc', t - .8, t + .8, 0, .9, gm - .2, gm + .12, S.hc(0xa8a49c)) }
      if (lay.bal) { const nf = Math.max(1, Math.round((y1 - gm - .6) / 2.8)); const segs = []; for (let t = 1.4; t + 2.6 < lay.L - 1; t += 4.2) segs.push(t);
        for (let k = 1; k < nf; k++) { const yb = gm + .35 + 2.8 * k; for (const t of segs) { bx('conc', t, t + 2.6, 0, 1.25, yb, yb + .16, S.hc(0xb9b4aa)); bx('glass2', t, t + 2.6, 1.2, 1.25, yb + .16, yb + 1.05, WH); bx('dark', t, t + 2.6, 1.18, 1.27, yb + 1.0, yb + 1.06); for (const e of [t, t + 2.55]) bx('dark', e, e + .05, .05, 1.25, yb + .16, yb + 1.05) } } } }
    MA.glass2 = MA.glass2 || new THREE.MeshStandardMaterial({ color: 0x9fbccc, transparent: true, opacity: .4, roughness: .1, metalness: .3, depthWrite: false, side: THREE.DoubleSide });
    S.flush(out, MA, true); return out };

  // ---------------------------------------------------------------- 2D: editor (svět → plátno, transformace už nastavená) a minimapa
  ST.draw2d = function (ctx, b, px, sel) { const k = b[5], o = ST.opt(k, b[6]), L = b[3], W = b[4], h = L / 2, w = W / 2, P = (u, v) => ST.W(b, u, v);
    const poly = (pts, fill, stroke, lw) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill() } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || px; ctx.stroke() } };
    const rect = (u0, u1, v0, v1, fill, stroke, lw) => poly([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], fill, stroke, lw);
    const pd = ST.pad(b); rect(pd[0], pd[1], pd[2], pd[3], 'rgba(70,71,75,.55)');
    const FC = { gar: '#b9b1a4', rgar: '#a9aab0', carp: 'rgba(150,120,80,.55)', ga: '#9aa3ad', shop: '#c8cbd0', fuel: 'rgba(80,82,86,.7)', heli: 'rgba(170,168,160,.85)' };
    rect(-h, h, -w, w, FC[k], sel ? '#27e0d0' : '#1d1f22', (sel ? 2.5 : 1) * px);
    const dl = (u0, u1, v, c) => { const a = P(u0, v), c2 = P(u1, v); ctx.strokeStyle = c; ctx.lineWidth = Math.max(.25, 2.5 * px); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c2[0], c2[1]); ctx.stroke() };
    if (k === 'gar' || k === 'rgar') { const rg = k === 'rgar', Pt = rg ? 3 : 3.1, dw = rg ? 2.4 : 2.6, off = rg ? .15 : .25; for (let i = 0; i < o.n; i++) { const c = -h + off + Pt * (i + .5); dl(c - dw / 2, c + dw / 2, -w, '#f2b632'); if (rg && i) { const a = P(-h + off + Pt * i, -w), c2 = P(-h + off + Pt * i, w); ctx.strokeStyle = '#555'; ctx.lineWidth = px; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c2[0], c2[1]); ctx.stroke() } } }
    else if (k === 'carp') { for (const [u, v] of [[-h, -w], [h, -w], [-h, w], [h, w]]) rect(u - .15 * Math.sign(u), u, v - .15 * Math.sign(v), v, '#333') }
    else if (k === 'ga') { rect(R0 - h, R1 - h, w - LANE, w, 'rgba(40,40,44,.35)'); dl(-5, 5, -w, '#f2b632'); for (let a = R0 + 2; a < R1; a += 4) { const p1 = P(a - h, w - LANE), p2 = P(a - h, w); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = px; ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke() } }
    else if (k === 'shop') { rect(-h, h, -w - 4.5, -w, 'rgba(120,124,130,.45)'); dl(-h + 3, -h + 9.6, -w, '#f2b632') }
    else if (k === 'heli') { const T = L * .34; rect(-T, T, -T, T, '#4a4d52', '#f2f1ea', 1.2 * px); ctx.strokeStyle = '#f2c200'; ctx.lineWidth = Math.max(.3, 2 * px); const c = P(0, 0); ctx.beginPath(); ctx.arc(c[0], c[1], L * .36 * .82 * (px > 0 ? 1 : 1), 0, 7); ctx.stroke();
      const hh = L * .36 * .62, hw = L * .36 * .4, sw = Math.max(.5, L * .045); rect(-hh, hh, -hw - sw / 2, -hw + sw / 2, '#f2f1ea'); rect(-hh, hh, hw - sw / 2, hw + sw / 2, '#f2f1ea'); rect(-sw / 2, sw / 2, -hw, hw, '#f2f1ea');
      if (o.st) { ctx.setLineDash([4 * px, 3 * px]); rect(-h, h, -w, w, null, '#1d1f22', 1.5 * px); ctx.setLineDash([]) } }
    else if (k === 'fuel') { const vc = -w + 9, cw = o.n * 8 + 4; rect(-cw / 2, cw / 2, vc - 5.6, vc + 5.6, 'rgba(240,240,236,.75)', ST.SC[o.sc], 1.5 * px); for (let i = 0; i < o.n; i++) { const u = (i - (o.n - 1) / 2) * 8; rect(u - 2.6, u + 2.6, vc - .6, vc + .6, '#888') } rect(-7, 7, w - 9, w - 1, '#e8e6e0', '#555', px) }
    // šipka k přední straně a název
    const c0 = P(0, -w + 1.2), c1 = P(0, -w - 2.2); ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = Math.max(.3, 1.6 * px); ctx.beginPath(); ctx.moveTo(c0[0], c0[1]); ctx.lineTo(c1[0], c1[1]); ctx.stroke();
    if (1 / px > 1.2) { const c = P(0, 0), c2 = P(1, 0); let ra = Math.atan2(c2[1] - c[1], c2[0] - c[0]); if (ra > Math.PI / 2) ra -= Math.PI; else if (ra < -Math.PI / 2) ra += Math.PI; ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(ra); ctx.fillStyle = '#111'; ctx.font = `${Math.min(3.2, W * .18)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ST.K[k].ic + ' ' + (o.nm || ST.K[k].n), 0, 0); ctx.restore() } };
  ST.mini = function (g, W, X, Z, s) { for (const it of W.items) { const P = ST.corners(it.b); g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1]))); g.closePath(); g.fillStyle = it.k === 'ga' ? '#8f99a5' : it.k === 'fuel' ? '#b8bcc2' : it.k === 'heli' ? '#55595f' : '#a8a196'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, s * .6); g.stroke();
      if (it.k === 'heli') { g.fillStyle = '#fff'; g.font = 'bold ' + Math.max(7, it.L * s * .5) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', X(it.x), Z(it.z)) } } };

  root.STAVBY = ST;
  if (typeof module !== 'undefined' && module.exports) module.exports = ST;
})(typeof window !== 'undefined' ? window : globalThis);
