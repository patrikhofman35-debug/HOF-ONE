// HOF-ONE – Broumovský klášter (benediktinský klášter sv. Václava s kostelem sv. Vojtěcha) jako low-poly model podle skutečné předlohy.
// Půdorys obkreslený z leteckého snímku (Mapy.com, z19) a napasovaný na souřadnice mapy Broumova (x = východ, z = jih, metry).
// Vzhled podle fotografií: korálově červená pole mezi bílými pilastry, bílé šambrány a římsy, oválná okna v atice, vysoké břidlicové
// valbové střechy s komíny a měděnými sanktusníky, nárožní pavilony se štítem a stanovou střechou s lucernou, kostel s okosenou
// východní stranou a půlkruhovými okny, hranolová věž (červený spodek, krémový dřík s hodinami, tmavá cibule s lucernou),
// rizalit s obloučkovým štítem na západním nádvoří a balustráda se sochami před jižní budovou.
// Hra: buildBroumov → KLASTER.filter(D) skryje dosavadní domy kláštera, KLASTER.colliders(BOX, hRaw, Y0);
//      brmDecor → KLASTER.build({...}) postaví model.
(function (root) {
  'use strict';
  const K = {};
  // úroveň podlahy přízemí (nadm. výška), od ní se počítají římsy. Terén padá od západu (~417 m) k řece na východě (~398 m):
  // přízemí leží v úrovni horní (západní a jižní) strany, na východě a severu vyrůstá z kopce vysoký kamenný sokl.
  const LC = 413.5;
  const BAY = 4.2;                 // šířka okenní osy konventu
  // ---------------------------------------------------------------- dispozice
  const R = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const W = [
    { n: 'sever', p: R(-405, -305.5, -333, -292.5), e: 17.5, rise: 8, fac: 'k', ax: 'x' },
    { n: 'pavSZ', p: R(-420.8, -304.8, -405, -282.8), e: 20.5, roof: 'tent', fac: 'k', ped: [[0, 1], [3, 0]], lc: 415.5 },
    { n: 'pavSV', p: R(-333.3, -312, -315.8, -285.3), e: 20.5, roof: 'tent', fac: 'k', ped: [[0, 1], [1, 2]] },
    { n: 'zapad', axis: [[-410, -283.7], [-399.2, -213.7]], w: 12.5, e: 17.5, rise: 7.5, fac: 'k', lc: 415.5 },
    { n: 'pavJZ', p: R(-404.2, -217, -394.2, -204.5), e: 15.5, rise: 6, fac: 'k', ped: [[2, 3]], lc: 415.5 },
    { n: 'prelatura', p: R(-401.7, -251, -375.5, -230.3), e: 17.5, rise: 8.5, fac: 'k', lc: 415 },
    { n: 'vnitrniZ', p: R(-371, -293.5, -358.3, -251), e: 17.5, rise: 7.5, fac: 'k', ax: 'z' },
    { n: 'knihovna', p: [[-358.3, -293.5], [-340, -293.5], [-340, -283], [-344, -277], [-354.3, -277], [-358.3, -283]], e: 17.5, rise: 8, fac: 'k', ax: 'z' },
    { n: 'vychod', p: R(-337.5, -298.7, -316.7, -247), e: 17.5, rise: 9, fac: 'k', ax: 'z' },
    { n: 'kostel', p: [[-368.3, -249.5], [-320, -249.5], [-316.7, -246.5], [-316.7, -239.2], [-320, -236.2], [-368.3, -236.2]], e: 16, rise: 8, fac: 'c', ax: 'x' },
    { n: 'jizni', p: R(-373, -236.2, -326, -220.5), e: 9.5, rise: 4.5, fac: 'k2', ax: 'x' }
  ];
  const TOWER = { x: -372, z: -249, s1: 7.6, h1: 19.5, s2: 6.9, h2: 34.5 };
  // plochy, kde mapa omylem vytvořila domy (trávník před severní fasádou, zeleň nad příkopem na východě, trávník vstupního nádvoří) – jen se vyčistí
  const CLEAR = [[-410, -336, -325, -306], [-319, -312, -301, -224], [-394, -220, -343, -201]];
  const BAL = { a: [-373, -219.4], b: [-345, -219.4], n: 7 };
  const TURRETS = [{ x: -372, z: -299, w: 'sever' }, { x: -331, z: -242.9, w: 'kostel' }, { x: -327, z: -252.5, w: 'vychod' }];
  const RISALIT = { x: -388, z: -251, w: 8.5, d: 1.3 };
  // komíny: [x, z, křídlo]
  const CHIM = [];
  for (let x = -401; x <= -338; x += 7) CHIM.push([x, -296.6, 'sever']);
  for (let z = -288; z <= -256; z += 6.2) CHIM.push([-367.6, z, 'vnitrniZ']);
  for (let z = -294; z <= -253; z += 6.4) CHIM.push([-332.2, z, 'vychod']);
  for (const x of [-396, -387, -380]) CHIM.push([x, -247.5, 'prelatura']);
  // šikmé křídlo → body obdélníku
  for (const w of W) if (w.axis) { const [a, b] = w.axis, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz * w.w / 2, nz = ux * w.w / 2;
    w.p = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]; w.ax = 'u'; w.u = [ux, uz] }
  const lcOf = w => w.lc || LC;
  K.LC = LC; K.W = W; K.TOWER = TOWER; K.lcOf = lcOf;
  // ---------------------------------------------------------------- pomocné
  const pip = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c };
  const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) };
  const towerP = () => { const h = TOWER.s1 / 2; return R(TOWER.x - h, TOWER.z - h, TOWER.x + h, TOWER.z + h) };
  const polys = () => W.map(w => w.p).concat([towerP()]);
  K.inMask = (x, z, m) => { for (const P of polys()) { if (pip(x, z, P)) return true; if (m) for (let i = 0; i < P.length; i++)if (segD(x, z, P[i], P[(i + 1) % P.length]) < m) return true } return false };
  // dosavadní domy kláštera z mapy (těžiště uvnitř půdorysu nebo víc než polovina rohů) – hra je nekreslí ani nekoliduje
  const inClear = (x, z) => CLEAR.some(c => x >= c[0] && x <= c[2] && z >= c[1] && z <= c[3]);
  K.filter = D => { const keep = [], gone = []; for (const b of D.b) { const P = b[9]; let cx = 0, cz = 0, ins = 0, n = P.length / 2; for (let i = 0; i < P.length; i += 2) { cx += P[i]; cz += P[i + 1]; if (K.inMask(P[i], P[i + 1], 2) || inClear(P[i], P[i + 1])) ins++ } cx /= n; cz /= n;
      if (K.inMask(cx, cz, 2.5) || inClear(cx, cz) || ins > n * .5) gone.push(b); else keep.push(b) } D.b = keep; K.gone = gone.length; return gone.length };
  const minmax = (P, hR) => { let lo = 1e9, hi = -1e9; const xs = P.map(p => p[0]), zs = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (let x = x0; x <= x1 + .01; x += Math.max(1.5, (x1 - x0) / 12))for (let z = z0; z <= z1 + .01; z += Math.max(1.5, (z1 - z0) / 12)) { if (!pip(x, z, P) && !P.some(p => Math.hypot(p[0] - x, p[1] - z) < .1)) continue; const h = hR(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h) }
    for (const p of P) { const h = hR(p[0], p[1]); lo = Math.min(lo, h); hi = Math.max(hi, h) } return [lo, hi] };
  const obb = P => { // nejdelší hrana určí osu, kvádr kolem bodů
    let best = 0, ux = 1, uz = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ux = (b[0] - a[0]) / L; uz = (b[1] - a[1]) / L } }
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of P) { const a = p[0] * ux + p[1] * uz, b = -p[0] * uz + p[1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b) }
    const am = (a0 + a1) / 2, bm = (b0 + b1) / 2; return { cx: am * ux - bm * uz, cz: am * uz + bm * ux, hl: (a1 - a0) / 2, hd: (b1 - b0) / 2, yaw: Math.atan2(-uz, ux) } };
  // kolize: každé křídlo jako kvádr od nejnižšího terénu po římsu, věž, balustráda se sochami
  K.colliders = (BOX, hR, Y0) => { let n = 0;
    for (const w of W) { const [lo] = minmax(w.p, hR), top = lcOf(w) + w.e - Y0, o = obb(w.p); BOX(o.cx, (lo - 1 + top) / 2, o.cz, o.hl, (top - lo + 1) / 2, o.hd, o.yaw); n++ }
    { const [lo] = minmax(towerP(), hR), top = LC + TOWER.h2 - Y0; BOX(TOWER.x, (lo - 1 + top) / 2, TOWER.z, TOWER.s1 / 2, (top - lo + 1) / 2, TOWER.s1 / 2, 0); n++ }
    { const a = BAL.a, b = BAL.b, n2 = 4, L = (b[0] - a[0]) / n2; for (let k = 0; k < n2; k++) { const x = a[0] + L * (k + .5), y = hR(x, a[1]); BOX(x, y + 1, a[1], L / 2, 1.6, .45, 0); n++ } }
    { const z = RISALIT.z - RISALIT.d / 2, y = lcOf(W.find(w => w.n === 'prelatura')) - Y0; BOX(RISALIT.x, y + 9, z, RISALIT.w / 2, 10, RISALIT.d / 2, 0) }
    return n };
  // ---------------------------------------------------------------- stavba modelu
  K.build = function (o) {
    const THREE = o.THREE, G = o.G, hR = o.hR, Y0 = o.Y0, TX = o.TX, C = o.C, lamp = o.lamp, PI = Math.PI, NEM = [];
    const g = new THREE.Group(); g.name = 'klaster'; G.add(g);
    const L0 = LC - Y0;   // hR vrací herní výšku (nadm. výška − Y0)
    // --- textury
    const facTex = (rows, cols, kind) => { // rows: patra; kind 'k' = konvent, 'c' = kostel; 4 osy vedle sebe kvůli různému svícení oken
      const bw = 128, H = 128 * rows, cv = C(bw * 4, H, (c, w, h) => {
        const red = '#d4644a', wh = '#f2ede2', sh = 'rgba(0,0,0,.18)', cream = '#eedfbd';
        for (let b = 0; b < 4; b++) { const X = b * bw;
          c.fillStyle = kind === 'c' ? cream : wh; c.fillRect(X, 0, bw, h);
          const fl = h / rows;
          if (kind === 'k' || kind === 'k2') {
            for (let r = 0; r < rows; r++) { const y0 = r * fl, top = r === 0, bot = r === rows - 1;   // r = 0 je nahoře
              if (bot && rows > 2) { c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 2; for (let y = y0 + 10; y < y0 + fl; y += 14) { c.beginPath(); c.moveTo(X, y); c.lineTo(X + bw, y); c.stroke() } }
              else { c.fillStyle = red; c.fillRect(X + 16, y0 + (top ? 18 : 10), bw - 32, fl - (top ? 24 : 16)) }
              if (top && rows > 2) { c.fillStyle = wh; c.beginPath(); c.ellipse(X + bw / 2, y0 + fl * .55, 20, 15, 0, 0, 7); c.fill(); c.fillStyle = '#25313a'; c.beginPath(); c.ellipse(X + bw / 2, y0 + fl * .55, 13, 9, 0, 0, 7); c.fill() }
              else { const ww = 40, wh2 = bot && rows > 2 ? 46 : 62, wx = X + bw / 2 - ww / 2, wy = y0 + (fl - wh2) / 2 + 4;
                c.fillStyle = wh; c.fillRect(wx - 7, wy - 12, ww + 14, wh2 + 20); c.beginPath(); c.moveTo(wx - 9, wy - 10); c.quadraticCurveTo(wx + ww / 2, wy - 26, wx + ww + 9, wy - 10); c.fill();
                c.fillStyle = '#25313a'; c.fillRect(wx, wy, ww, wh2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(wx + ww / 2 - 1.5, wy, 3, wh2); c.fillRect(wx, wy + wh2 * .4, ww, 3) }
              c.fillStyle = wh; c.fillRect(X, y0 + fl - 6, bw, 6); c.fillStyle = sh; c.fillRect(X, y0 + fl - 1, bw, 2) }
            c.fillStyle = wh; c.fillRect(X, 0, 13, h); c.fillRect(X + bw - 13, 0, 13, h); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(X + 11, 0, 2, h); c.fillRect(X + bw - 13, 0, 2, h);
            c.fillStyle = wh; c.fillRect(X, 0, bw, 10); c.fillStyle = sh; c.fillRect(X, 10, bw, 3)
          } else {   // kostel: krémová s bílými pilastry, dole malé okno, nahoře velké půlkruhové s tmavě červeným ostěním
            const fl = h / rows; c.fillStyle = wh; c.fillRect(X, 0, 16, h); c.fillRect(X + bw - 16, 0, 16, h); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(X + 14, 0, 2, h);
            for (let r = 0; r < rows; r++) { const y0 = r * fl, big = r === 0, ww = big ? 46 : 34, hh = big ? fl * .78 : fl * .45, wx = X + bw / 2 - ww / 2, wy = y0 + (fl - hh) / 2;
              c.fillStyle = '#8f3428'; c.fillRect(wx - 6, wy + ww / 2 - 6, ww + 12, hh - ww / 2 + 6); c.beginPath(); c.arc(X + bw / 2, wy + ww / 2, ww / 2 + 6, PI, 0); c.fill();
              c.fillStyle = '#26323b'; c.fillRect(wx, wy + ww / 2, ww, hh - ww / 2); c.beginPath(); c.arc(X + bw / 2, wy + ww / 2, ww / 2, PI, 0); c.fill();
              c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(X + bw / 2 - 1.5, wy, 3, hh); c.fillStyle = wh; c.fillRect(X, y0 + fl - 6, bw, 6) }
            c.fillStyle = wh; c.fillRect(X, 0, bw, 12); c.fillStyle = sh; c.fillRect(X, 12, bw, 3) } } });
      const t = TX(cv); t.wrapT = THREE.ClampToEdgeWrapping; return t };
    const litTex = (rows, kind) => { const bw = 128, H = 128 * rows; return TX(C(bw * 4, H, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); const fl = h / rows; c.fillStyle = '#ffd9a0';
      for (let b = 0; b < 4; b++)for (let r = 0; r < rows; r++) { if (((b * 7 + r * 3) % 5) > 2) continue; const X = b * bw, y0 = r * fl;
        if (kind === 'c') { if (r) continue; c.fillStyle = '#ffcf8a'; c.fillRect(X + bw / 2 - 20, y0 + fl * .2, 40, fl * .6); continue }
        if (r === 0 && rows > 2) { c.beginPath(); c.ellipse(X + bw / 2, y0 + fl * .55, 13, 9, 0, 0, 7); c.fill() } else c.fillRect(X + bw / 2 - 20, y0 + (fl - 62) / 2 + 4, 40, 62) } }), true) };
    const FAC = { k: { t: facTex(4, 4, 'k'), l: litTex(4, 'k'), bay: BAY }, k2: { t: facTex(2, 4, 'k2'), l: litTex(2, 'k2'), bay: BAY }, c: { t: facTex(2, 4, 'c'), l: litTex(2, 'c'), bay: 6.2 } };
    const facMat = {}; for (const k in FAC) { const m = new THREE.MeshStandardMaterial({ map: FAC[k].t, emissive: 0xffffff, emissiveMap: FAC[k].l, emissiveIntensity: 0, roughness: .85 }); facMat[k] = m; NEM.push([m, 1.1]) }
    const baseT = TX(C(256, 128, (c, w, h) => { c.fillStyle = '#c9c0ad'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.12)'; for (let y = 8; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke() }
      c.fillStyle = '#2a2f33'; for (let x = 24; x < w; x += 64) { c.fillRect(x, 44, 16, 28) } c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, h - 4, w, 4) }));
    const baseM = new THREE.MeshStandardMaterial({ map: baseT, roughness: .95 });
    const slateT = TX(C(256, 256, (c, w, h) => { c.fillStyle = '#56615a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { const o = (y / 16) % 2 ? 8 : 0; for (let x = -o; x < w; x += 16) { const v = 74 + Math.random() * 24 | 0; c.fillStyle = 'rgb(' + (v - 2) + ',' + (v + 10) + ',' + (v + 1) + ')'; c.fillRect(x + 1, y + 1, 14, 14) } } c.fillStyle = 'rgba(40,120,100,.12)'; for (let i = 0; i < 40; i++)c.fillRect(Math.random() * w, Math.random() * h, 30, 20) }));
    const slateM = new THREE.MeshStandardMaterial({ map: slateT, roughness: .7, metalness: .1, side: THREE.DoubleSide });
    const whiteM = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: .8 }), redM = new THREE.MeshStandardMaterial({ color: 0xd4644a, roughness: .85 }), creamM = new THREE.MeshStandardMaterial({ color: 0xeedfbd, roughness: .85 });
    const copperM = new THREE.MeshStandardMaterial({ color: 0x5e9c86, roughness: .45, metalness: .45 }), helmM = new THREE.MeshStandardMaterial({ color: 0x2b3033, roughness: .5, metalness: .35 }), goldM = new THREE.MeshStandardMaterial({ color: 0xd8b04a, roughness: .3, metalness: .9 });
    const stoneM = new THREE.MeshStandardMaterial({ color: 0x9e9480, roughness: .9 }), glassM = new THREE.MeshStandardMaterial({ color: 0x1f2a33, roughness: .2, metalness: .5 });
    // --- skládání trojúhelníků po materiálech
    const BUF = new Map(); const buf = m => { let b = BUF.get(m); if (!b) BUF.set(m, b = { p: [], u: [] }); return b };
    const tri = (m, a, b, c, ua, ub, uc) => { const B = buf(m); B.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); B.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]) };
    const quad = (m, a, b, c, d, ua, ub, uc, ud) => { tri(m, a, b, c, ua, ub, uc); tri(m, a, c, d, ua, uc, ud) };
    const up = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return ux * vz - uz * vx /* y složka normály se znaménkem */ };
    const triUp = (m, a, b, c, uvf) => { const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (ny < 0) tri(m, a, c, b, uvf(a), uvf(c), uvf(b)); else tri(m, a, b, c, uvf(a), uvf(b), uvf(c)) };
    const cen = P => { let x = 0, z = 0; for (const p of P) { x += p[0]; z += p[1] } return [x / P.length, z / P.length] };
    // stěna z bodu p do q, výška y0..y1, vnější normála od středu c; mat + uv (u po délce / šířka textury, v po výšce)
    const wall = (p, q, y0, y1, c, m, tw, v0, v1, u0) => { let a = p, b = q; const mx = (p[0] + q[0]) / 2 - c[0], mz = (p[1] + q[1]) / 2 - c[1], dx = q[0] - p[0], dz = q[1] - p[1];
      if (-dz * mx + dx * mz < 0) { a = q; b = p } const L = Math.hypot(dx, dz), U0 = u0 || 0, U1 = U0 + L / tw;
      quad(m, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [U0, v0], [U1, v0], [U1, v1], [U0, v1]) };
    // valbová střecha nad konvexním mnohoúhelníkem: hřeben A–B (body uvnitř), přesah ov
    const hipRoof = (P, y0, rise, axU, ov) => { const c = cen(P), Pq = P.map(p => { const dx = p[0] - c[0], dz = p[1] - c[1], l = Math.hypot(dx, dz) || 1; return [p[0] + dx / l * ov * 1.41, p[1] + dz / l * ov * 1.41] });
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; const ux = axU[0], uz = axU[1]; for (const p of Pq) { const a = (p[0] - c[0]) * ux + (p[1] - c[1]) * uz, b = -(p[0] - c[0]) * uz + (p[1] - c[1]) * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b) }
      const hd = (b1 - b0) / 2, bm = (b0 + b1) / 2, ra = Math.max(0, (a1 - a0) / 2 - hd), am = (a0 + a1) / 2, yr = y0 + rise, ye = y0 - ov * .45;
      const A = [c[0] + (am - ra) * ux - bm * uz, yr, c[1] + (am - ra) * uz + bm * ux], B = [c[0] + (am + ra) * ux - bm * uz, yr, c[1] + (am + ra) * uz + bm * ux];
      const uvf = p => [(p[0] * ux + p[2] * uz) / 3.2, p[1] / 2.2], dA = p => Math.hypot(p[0] - A[0], p[2] - A[2]), dB = p => Math.hypot(p[0] - B[0], p[2] - B[2]);
      for (let i = 0; i < Pq.length; i++) { const p = [Pq[i][0], ye, Pq[i][1]], q = [Pq[(i + 1) % Pq.length][0], ye, Pq[(i + 1) % Pq.length][1]], pa = dA(p) <= dB(p), qa = dA(q) <= dB(q);
        if (pa && qa) triUp(slateM, p, q, A, uvf); else if (!pa && !qa) triUp(slateM, p, q, B, uvf); else { const X = pa ? A : B, Y = pa ? B : A; triUp(slateM, p, q, Y, uvf); triUp(slateM, p, Y, X, uvf) } }
      return { A, B, yr } };
    // stanová střecha pavilonu (dvoustupňová) + lucerna s cibulkou
    const lathe = (pts, seg, m, x, y, z, rot) => { const ge = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); if (rot) ge.rotateY(rot); const me = new THREE.Mesh(ge, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me };
    const box = (w, h, d, m, x, y, z, ry) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); if (ry) me.rotation.y = ry; me.castShadow = true; me.receiveShadow = true; g.add(me); return me };
    const onion = (x, y, z, r, m, tall) => { const s = tall || 1; lathe([[.001, 0], [r * .9, 0], [r * 1.05, .35 * r * s], [r * .95, .8 * r * s], [r * .55, 1.25 * r * s], [r * .18, 1.55 * r * s], [.08 * r, 1.85 * r * s], [.001, 2.0 * r * s]], 10, m, x, y, z) };
    const lantern = (x, y, z, r, h) => { const oc = lathe([[.001, 0], [r, 0], [r, h], [.001, h]], 8, whiteM, x, y, z, PI / 8); onion(x, y + h, z, r * 1.1, copperM, 1.1); box(.08, 1.4, .08, goldM, x, y + h + r * 2.4 + .6, z); lathe([[.001, -.18], [.18, 0], [.001, .18]], 8, goldM, x, y + h + r * 2.4 + .1, z); return oc };
    // --- křídla
    const wingTop = {};
    for (const w of W) {
      const P = w.p, c = cen(P), [lo] = minmax(P, hR), y0 = lo - .8, Lw = lcOf(w) - Y0, yE = Lw + w.e, F = FAC[w.fac], tw = F.bay * 4;
      // sokl od nejnižšího terénu po podlahu přízemí, nad ním fasáda (u konventu 4 patra textury = 17,5 m, jižní budova 2 patra)
      const yF = Math.min(Lw, yE - 2);
      for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length];
        if (y0 < yF) wall(p, q, y0, yF, c, baseM, 12, (y0 - yF) / 4, 0);
        wall(p, q, yF, yE, c, facMat[w.fac], tw, 0, 1) }
      // římsa: tenký bílý pás kolem
      { const Pq = P.map(p => { const dx = p[0] - c[0], dz = p[1] - c[1], l = Math.hypot(dx, dz) || 1; return [p[0] + dx / l * .5, p[1] + dz / l * .5] });
        for (let i = 0; i < Pq.length; i++) { const p = Pq[i], q = Pq[(i + 1) % Pq.length]; wall(p, q, yE - .55, yE + .05, c, whiteM, 4, 0, 1) } }
      // střecha
      if (w.roof === 'tent') { const h1 = 5.2, ins = .32; const Pq = P.map(p => { const dx = p[0] - c[0], dz = p[1] - c[1]; return [c[0] + dx * (1 - ins), c[1] + dz * (1 - ins)] }), Po = P.map(p => { const dx = p[0] - c[0], dz = p[1] - c[1], l = Math.hypot(dx, dz) || 1; return [p[0] + dx / l * .7, p[1] + dz / l * .7] });
        const uvf = p => [(p[0] + p[2]) / 3.2, p[1] / 2.2];
        for (let i = 0; i < 4; i++) { const a = [Po[i][0], yE - .3, Po[i][1]], b = [Po[(i + 1) % 4][0], yE - .3, Po[(i + 1) % 4][1]], aa = [Pq[i][0], yE + h1, Pq[i][1]], bb = [Pq[(i + 1) % 4][0], yE + h1, Pq[(i + 1) % 4][1]], T = [c[0], yE + h1 + 3.6, c[1]];
          triUp(slateM, a, b, bb, uvf); triUp(slateM, a, bb, aa, uvf); triUp(slateM, aa, bb, T, uvf) }
        lantern(c[0], yE + h1 + 3.1, c[1], .85, 1.6); wingTop[w.n] = { y: yE + h1 + 3.6, A: [c[0], yE + h1, c[1]], B: [c[0], yE + h1, c[1]] }
      } else { let au; if (w.ax === 'x') au = [1, 0]; else if (w.ax === 'z') au = [0, 1]; else if (w.ax === 'u') au = w.u; else { const o = obb(P); au = [Math.cos(o.yaw), -Math.sin(o.yaw)] }
        wingTop[w.n] = hipRoof(P, yE, w.rise, au, .6) }
      // štíty pavilonů: trojúhelník nad římsou na vybraných stranách (bílý rám, červené pole, oválné okno)
      if (w.ped) for (const [i0, i1] of w.ped) { const p = P[i0], q = P[i1], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; let nx = -uz, nz = ux; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; if ((mx - c[0]) * nx + (mz - c[1]) * nz < 0) { nx = -nx; nz = -nz }
        const hgt = Math.min(4.2, L * .28), sh = new THREE.Shape(); sh.moveTo(-L / 2 - .3, 0); sh.lineTo(L / 2 + .3, 0); sh.lineTo(0, hgt); sh.closePath();
        const ge = new THREE.ExtrudeGeometry(sh, { depth: .8, bevelEnabled: false }), me = new THREE.Mesh(ge, whiteM); me.position.set(mx + nx * .1, yE - .1, mz + nz * .1); me.rotation.y = Math.atan2(nx, nz) + PI; me.castShadow = true; g.add(me);
        const s2 = new THREE.Shape(); s2.moveTo(-L / 2 + 1, .5); s2.lineTo(L / 2 - 1, .5); s2.lineTo(0, hgt - .7); s2.closePath(); const m2 = new THREE.Mesh(new THREE.ShapeGeometry(s2), redM); m2.position.set(mx + nx * .92, yE - .1, mz + nz * .92); m2.rotation.y = Math.atan2(nx, nz); g.add(m2);
        const ov = new THREE.Mesh(new THREE.CircleGeometry(.55, 16), glassM); ov.position.set(mx + nx * .95, yE + hgt * .4, mz + nz * .95); ov.rotation.y = Math.atan2(nx, nz); g.add(ov) }
    }
    // --- komíny (bílé, s tmavou hlavou)
    { const L = CHIM.filter(cq => wingTop[cq[2]]), im = new THREE.InstancedMesh(new THREE.BoxGeometry(.9, 2.6, 1.1), whiteM, L.length), im2 = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, .25, 1.3), helmM, L.length), m4 = new THREE.Matrix4();
      L.forEach((cq, i) => { const T = wingTop[cq[2]], y = T.yr - 2.2; m4.makeTranslation(cq[0], y + 1.3, cq[1]); im.setMatrixAt(i, m4); m4.makeTranslation(cq[0], y + 2.7, cq[1]); im2.setMatrixAt(i, m4) }); im.castShadow = true; g.add(im); g.add(im2) }
    // --- sanktusníky na hřebenech (osmiboká lucerna s měděnou cibulkou)
    for (const t of TURRETS) { const T = wingTop[t.w]; if (!T) continue; lantern(t.x, T.yr - .2, t.z, .75, 1.7) }
    // --- věž kostela sv. Vojtěcha
    { const T = TOWER, [lo] = minmax(towerP(), hR), y0 = lo - .8, y1 = L0 + T.h1, y2 = L0 + T.h2, h1 = T.s1 / 2, h2 = T.s2 / 2, P1 = towerP(), c = [T.x, T.z];
      const P2 = R(T.x - h2, T.z - h2, T.x + h2, T.z + h2);
      for (let i = 0; i < 4; i++) { const p = P1[i], q = P1[(i + 1) % 4]; if (y0 < L0) wall(p, q, y0, L0, c, baseM, 12, (y0 - L0) / 4, 0); wall(p, q, L0, y1, c, facMat.k, BAY * 4, 0, 1, .25) }
      // balustráda s vázami na nároží
      box(T.s1 + .6, .35, T.s1 + .6, whiteM, T.x, y1 + .17, T.z); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { box(.5, 1.1, .5, whiteM, T.x + sx * h1, y1 + .9, T.z + sz * h1); lathe([[.001, 0], [.28, .05], [.18, .3], [.3, .55], [.001, .8]], 8, stoneM, T.x + sx * h1, y1 + 1.45, T.z + sz * h1) }
      for (let i = 0; i < 4; i++) { const p = P1[i], q = P1[(i + 1) % 4]; wall(p, q, y1 + .35, y1 + 1.2, c, stoneM, 2, 0, 1) }
      // krémový dřík s bílými nárožními pilastry, hodiny
      const shaftT = TX(C(128, 256, (cc, w, h) => { cc.fillStyle = '#eedfbd'; cc.fillRect(0, 0, w, h); cc.fillStyle = '#f5f1e8'; cc.fillRect(0, 0, 14, h); cc.fillRect(w - 14, 0, 14, h); cc.fillRect(0, h * .42, w, 6); cc.fillStyle = '#26323b'; cc.fillRect(w / 2 - 7, h * .55, 14, 18); cc.fillRect(w / 2 - 7, h * .76, 14, 18); cc.fillStyle = '#f5f1e8'; cc.fillRect(0, 0, w, 8) }));
      const shaftM = new THREE.MeshStandardMaterial({ map: shaftT, roughness: .85 }); shaftT.wrapT = THREE.ClampToEdgeWrapping;
      for (let i = 0; i < 4; i++) { const p = P2[i], q = P2[(i + 1) % 4]; wall(p, q, y1, y2, c, shaftM, T.s2, 0, 1) }
      box(T.s2 + .9, .5, T.s2 + .9, whiteM, T.x, y2 + .1, T.z);
      const clockT = TX(C(128, 128, (cc, w, h) => { cc.fillStyle = '#f5f1e8'; cc.beginPath(); cc.arc(64, 64, 63, 0, 7); cc.fill(); cc.fillStyle = '#1b1d20'; cc.beginPath(); cc.arc(64, 64, 54, 0, 7); cc.fill(); cc.strokeStyle = '#d8b04a'; cc.lineWidth = 4;
        for (let k = 0; k < 12; k++) { const a = k * PI / 6; cc.beginPath(); cc.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42); cc.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); cc.stroke() }
        cc.lineWidth = 5; cc.beginPath(); cc.moveTo(64, 64); cc.lineTo(64, 30); cc.stroke(); cc.beginPath(); cc.moveTo(64, 64); cc.lineTo(88, 72); cc.stroke() }));
      const clockM = new THREE.MeshStandardMaterial({ map: clockT, transparent: true, alphaTest: .4, roughness: .5, metalness: .2 });
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const me = new THREE.Mesh(new THREE.CircleGeometry(1.45, 24), clockM); me.position.set(T.x + nx * (h2 + .04), y2 - 2.6, T.z + nz * (h2 + .04)); me.rotation.y = Math.atan2(nx, nz); g.add(me) }
      // tmavá cibulová báň, otevřená lucerna, malá cibulka, makovice a kříž
      const r0 = h2 + .25; lathe([[.001, 0], [r0, 0], [r0 * 1.06, 1.2], [r0 * 1.0, 2.6], [r0 * .62, 4.4], [r0 * .3, 5.8], [1.35, 6.4], [1.35, 6.6], [.001, 6.6]], 8, helmM, T.x, y2 + .35, T.z, PI / 8);
      const yl = y2 + .35 + 6.6; lathe([[.001, 0], [1.25, 0], [1.25, 2.8], [.001, 2.8]], 8, whiteM, T.x, yl, T.z, PI / 8);
      for (let k = 0; k < 8; k++) { const a = k * PI / 4 + PI / 8, me = new THREE.Mesh(new THREE.PlaneGeometry(.6, 1.7), glassM); me.position.set(T.x + Math.cos(a) * 1.17, yl + 1.35, T.z + Math.sin(a) * 1.17); me.rotation.y = PI / 2 - a; g.add(me) }
      lathe([[.001, 0], [1.5, 0], [1.5, .3], [.001, .3]], 8, helmM, T.x, yl + 2.8, T.z, PI / 8); onion(T.x, yl + 3.1, T.z, 1.15, helmM, 1.25);
      lathe([[.001, -.3], [.3, 0], [.001, .3]], 10, goldM, T.x, yl + 6.3, T.z); box(.12, 2.2, .12, goldM, T.x, yl + 7.6, T.z); box(.9, .1, .1, goldM, T.x, yl + 8.0, T.z)
      K.towerTop = yl + 8.7 }
    // --- rizalit s obloučkovým štítem na západním nádvoří (jižní strana nádvoří = sever prelatury)
    { const Rz = RISALIT, z = Rz.z - Rz.d, Lp = lcOf(W.find(w => w.n === 'prelatura')) - Y0, yE = Lp + 17.5, [lo] = minmax(R(Rz.x - Rz.w / 2, Rz.z - Rz.d, Rz.x + Rz.w / 2, Rz.z), hR), y0 = lo - .5, c = [Rz.x, Rz.z + 3];
      const P = R(Rz.x - Rz.w / 2, z, Rz.x + Rz.w / 2, Rz.z + .2); for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; wall(p, q, y0, yE, c, i === 0 ? facMat.k : whiteM, BAY * 4, 0, 1) }
      const sh = new THREE.Shape(); sh.moveTo(-Rz.w / 2 - .4, 0); sh.absarc(0, -Rz.w * .25, Rz.w * .62, PI - .35, .35, true); sh.lineTo(Rz.w / 2 + .4, 0); sh.closePath();
      const me = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: Rz.d + .6, bevelEnabled: false }), whiteM); me.position.set(Rz.x, yE - .4, z - .3); me.castShadow = true; g.add(me);
      const ge = new THREE.CircleGeometry(.75, 18), ov = new THREE.Mesh(ge, glassM); ov.position.set(Rz.x, yE + 1.2, z - .32); ov.rotation.y = PI; g.add(ov);
      const gate = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.2), glassM); gate.position.set(Rz.x, Math.max(y0 + .5, Lp) + 2.1, z - .02); gate.rotation.y = PI; g.add(gate) }
    // --- balustráda se sochami světců před jižní budovou: terén tu klesá k východu, pole mezi podstavci jsou proto odstupňovaná
    { const a = BAL.a, b = BAL.b, L = b[0] - a[0], N = BAL.n, xs = []; for (let k = 0; k < N; k++) xs.push(a[0] + 1 + k * (L - 2) / (N - 1));
      const bal = new THREE.LatheGeometry([[.001, 0], [.12, 0], [.08, .2], [.13, .45], [.07, .75], [.12, .9], [.001, .9]].map(p => new THREE.Vector2(p[0], p[1])), 6), BL = [];
      for (let k = 0; k < N - 1; k++) { const x0 = xs[k] + .4, x1 = xs[k + 1] - .4, cx = (x0 + x1) / 2, w = x1 - x0, y = hR(cx, a[1]) - .15;
        box(w, .9, .5, stoneM, cx, y + .45, a[1]); box(w, .18, .6, stoneM, cx, y + 1.9, a[1]); for (let x = x0 + .2; x < x1 - .1; x += .38) BL.push([x, y + .9]) }
      const im = new THREE.InstancedMesh(bal, stoneM, BL.length), m4 = new THREE.Matrix4(); BL.forEach((q, i) => { m4.makeTranslation(q[0], q[1], a[1]); im.setMatrixAt(i, m4) }); g.add(im);
      for (let k = 0; k < N; k++) { const x = xs[k], y = Math.max(hR(x - .4, a[1]), hR(x + .4, a[1])) - .15; box(.8, 2.6, .8, stoneM, x, y + 1.3, a[1]); box(1, .2, 1, whiteM, x, y + 2.7, a[1]);
        const fig = new THREE.Group(); fig.position.set(x, y + 2.8, a[1]); g.add(fig);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(.22, .38, 1.5, 7), stoneM); body.position.y = .75; fig.add(body); const head = new THREE.Mesh(new THREE.SphereGeometry(.19, 8, 6), stoneM); head.position.y = 1.7; fig.add(head);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(.14, .65, .14), stoneM); arm.position.set(.28, 1.15, .1); arm.rotation.z = (k % 2 ? -.7 : .5); fig.add(arm); fig.rotation.y = PI + (k - 3) * .08; fig.traverse(m => { m.castShadow = true }) } }
    // --- sestavení bufferů
    for (const [m, B] of BUF) { const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); ge.computeVertexNormals(); const me = new THREE.Mesh(ge, m); me.castShadow = true; me.receiveShadow = true; g.add(me) }
    return { group: g, night: NEM }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = K; else root.KLASTER = K;
})(typeof window !== 'undefined' ? window : globalThis);
