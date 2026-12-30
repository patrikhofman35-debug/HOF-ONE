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
  // ---------------------------------------------------------------- průjezd klášterem a přehlídka v zahradě
  // Skutečná trasa: z Klášterní ulice na vstupní nádvoří, průjezdem pod prelaturou (rizalit s obloučkovým štítem) na západní
  // nádvoří s kašnou, branou v severním křídle na kamenný most (1705) přes bývalý hradební příkop a do Velké klášterní zahrady.
  // Výšky v m n. m.; z = jih (záporné = sever).
  const AX = -387.5, GW = 2.3, GH = 4.4;            // osa průjezdu, polovina šířky brány, světlá výška nad podlahou
  const ENTRY = { zS: -194, zN: -204 };              // vjezd z ulice
  const C1 = { x0: -394, x1: -373.5, zN: -230.4, zS: -204, yN: 414.45, yS: 414.95 };   // vstupní nádvoří
  const C2 = { x0: -401, x1: -371, zN: -292.6, zS: -252.3, yN: 413.25, yS: 413.55 };   // západní nádvoří
  const GATES = [{ w: 'prelatura', zS: -230.3, zN: -252.3, yS: 414.45, yN: 413.55, faces: [-230.3, -251] },
                 { w: 'sever', zS: -292.5, zN: -305.5, yS: 413.25, yN: 413.2, faces: [-292.5, -305.5] }];
  // most: viditelný od brány po terasu (zS..zN), paluba pro fyziku o 4 m delší na obě strany (do průjezdu a na terasu), výška po přímce
  const BRIDGE = { zS: -305.2, zN: -333.4, pS: -301.2, pN: -337.4, yS: 413.2, yN: 411.4, hw: 3.2 };
  const deckY = z => BRIDGE.yS + (z - BRIDGE.pS) * (BRIDGE.yS - BRIDGE.yN) / (BRIDGE.pS - BRIDGE.pN);
  const MOAT = { x0: -426, x1: -342, zS: -312, zN: -328, d: 3.6 };   // uzly rastru 4 m (x ≡ 2, z ≡ 0 mod 4)
  const TER = { x0: -416.5, x1: -383, zN: -374.5, zS: -331.6, y: 411.4, lane: [-391, -384] };   // přehlídková terasa
  const FOUNT = { x: -379, z: -273, r: 2.3 };
  const ROWS = [{ zN: -341, zS: -335, f: 'N' }, { zN: -354, zS: -348, f: 'S' }, { zN: -360, zS: -354, f: 'N' }, { zN: -373, zS: -367, f: 'S' }];
  const SPW = 3.5, SPX0 = -416, SPN = 7, SP1 = 21;   // 4 řady × 7 míst, čísla 21–48 (1–20 má sraz na střeše)
  const RISALIT = { x: AX, z: -251, w: 8.5, d: 1.3 };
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
      if (K.inMask(cx, cz, 2.5) || inClear(cx, cz) || ins > n * .5) gone.push(b); else keep.push(b) } D.b = keep; K.gone = gone.length;
    // štěrkové cesty zahrady: kusy na terase, v příkopu a na nádvoří pryč (zbytek zůstane i s výškami)
    if (D.garden) { const G2 = [], Y2 = []; D.garden.forEach((P, k) => { const Y = D.gardenY && D.gardenY[k]; let cur = [], cy = [];
        const flush = () => { if (cur.length >= 4) { G2.push(cur); Y2.push(Y ? cy : null) } cur = []; cy = [] };
        for (let i = 0; i < P.length; i += 2) { if (gardenCut(P[i], P[i + 1])) flush(); else { cur.push(P[i], P[i + 1]); if (Y) cy.push(Y[i / 2]) } } flush() });
      D.garden = G2; if (D.gardenY) D.gardenY = Y2 }
    return gone.length };
  const inR = (x, z, r, m) => x > r.x0 - m && x < r.x1 + m && z > r.zN - m && z < r.zS + m;
  const gateFloor = (G, z) => { const t = Math.max(0, Math.min(1, (G.zS - z) / (G.zS - G.zN))); return G.yS + (G.yN - G.yS) * t };
  // plochy, kde nesmí stát stromy a objekty (trasa, nádvoří, příkop, most, terasa)
  K.clearAt = (x, z) => inR(x, z, C1, 1) || (Math.abs(x - AX) < 5 && z < ENTRY.zS + 1 && z > ENTRY.zN - 1) || inR(x, z, C2, 0) || inR(x, z, TER, 3)
    || (x > MOAT.x0 - 3 && x < MOAT.x1 + 3 && z > MOAT.zN - 5 && z < MOAT.zS + 5) || (Math.abs(x - AX) < BRIDGE.hw + 2 && z < BRIDGE.zS + 1 && z > BRIDGE.zN - 1);
  const gardenCut = (x, z) => inR(x, z, TER, 3) || (x > MOAT.x0 - 4 && x < MOAT.x1 + 4 && z > MOAT.zN - 6 && z < MOAT.zS + 5) || inR(x, z, C2, 0);
  // terén a jemná mřížka pod trasou: čáry {P, Y, R0, sh, bl} jako silnice (napříč vodorovně); roadY(x,z) = výška ulice u vjezdu
  K.lins = (Y0, roadY) => { const L = [], g = v => v - Y0, line = (P, Y, R0, sh, bl) => L.push({ P, Y: Y.map(g), R0: P.map(() => R0), sh, bl });
    const yr = roadY ? roadY(AX, ENTRY.zS) : null;
    L.push({ P: [[AX, ENTRY.zS], [AX, ENTRY.zN]], Y: [yr != null ? yr : g(C1.yS), g(C1.yS)], R0: [3.4, 3.4], sh: 1, bl: 2 });
    const cols = (x0, x1, n) => { const o = []; for (let i = 0; i < n; i++) o.push(x0 + (x1 - x0) * i / (n - 1)); return o };
    for (const x of cols(C1.x0 + 2.3, C1.x1 - 2.3, 5)) line([[x, C1.zS], [x, C1.zN]], [C1.yS, C1.yN], 2.3, .5, 1.5);
    line([[AX, -229.8], [AX, -253]], [414.45, 413.55], 2.2, .3, 1);
    for (const x of cols(C2.x0 + 2.3, C2.x1 - 2.3, 7)) line([[x, C2.zS - .5], [x, C2.zN + .4]], [C2.yS, C2.yN], 2.3, .5, 1.5);
    line([[AX, -291.8], [AX, -305.4]], [413.25, deckY(-305.4)], 2.2, .3, 1);
    const tx = cols(TER.x0 + 2.4, TER.x1 - 2.4, 8);
    for (const x of tx) line([[x, TER.zS - 2.4], [x, TER.zN + 2.4]], [TER.y, TER.y], 2.4, .5, 1.5);
    for (const z of [TER.zS - 2.4, TER.zN + 2.4]) line([[tx[0], z], [tx[tx.length - 1], z]], [TER.y, TER.y], 2.4, .5, 1.5);
    return L };
  // povrch pro fyziku (featAt): úseky [ax, az, bx, bz, hw]
  K.segs = () => { const S = [[AX, ENTRY.zS, AX, ENTRY.zN, 3.6], [AX, -229.8, AX, -253, 2.4], [AX, -291.8, AX, -305.4, 2.4]];
    for (let z = C1.zS - 1; z > C1.zN; z -= 4) S.push([C1.x0, z, C1.x1, z, 2.2]);
    for (let z = C2.zS - 1; z > C2.zN; z -= 4) S.push([C2.x0, z, C2.x1, z, 2.2]);
    for (let z = TER.zS - 1; z > TER.zN; z -= 4) S.push([TER.x0, z, TER.x1, z, 2.2]);
    return S };
  // bývalý hradební příkop: uzly rastru mezi okraji se sníží o hloubku pod nižší z obou břehů
  K.carve = (H, R) => { const { x0, z0, RC, NW, NX, NZ } = R, at = (x, z) => { const i = Math.round((x - x0) / RC), j = Math.round((z - z0) / RC); return i < 0 || j < 0 || i > NX || j > NZ ? -1 : j * NW + i }; let n = 0;
    for (let x = MOAT.x0; x <= MOAT.x1 + .01; x += RC) { const kS = at(x, MOAT.zS + RC), kN = at(x, MOAT.zN - RC); if (kS < 0 || kN < 0) continue;
      const bot = Math.min(H[kS], H[kN]) - MOAT.d; for (let z = MOAT.zS; z >= MOAT.zN - .01; z -= RC) { const k = at(x, z); if (k >= 0 && H[k] > bot) { H[k] = bot; n++ } } } return n };
  // výška kláštera podle ulice: vjezd (jižní okraj vstupního nádvoří, C1.yS) navazuje na ulici u vjezdu → posun Y0 kláštera
  //   (zveřejněná mapa bez D.klDy nebo upravený terén kolem kláštera ho jinak „propadnou“)
  K.anchor = () => ({ x: AX, z: ENTRY.zS, y: C1.yS - 1.05 });   // podle předlohy je vstupní nádvoří ~1 m nad ulicí (rampa ve vjezdu)
  // terén pod klášterem a u jeho zdí nesmí vystoupit nad podlahu přízemí: uzly rastru uvnitř půdorysu + 1,5 m kolem se srovnají
  // nejvýš na podlahu křídla, dál od zdi (do 6 m) plynulý svah nahoru; níž položený terén (sokl na svahu) zůstává
  K.conform = (H, R, Y0) => { const { x0, z0, RC, NW, NX, NZ } = R; let n = 0;
    for (const w of W) { const P = w.p, lv = lcOf(w) - Y0 - .06; let xa = 1e9, xb = -1e9, za = 1e9, zb = -1e9; for (const q of P) { xa = Math.min(xa, q[0]); xb = Math.max(xb, q[0]); za = Math.min(za, q[1]); zb = Math.max(zb, q[1]) }
      for (let j = Math.max(0, Math.floor((za - 6 - z0) / RC)); j <= Math.min(NZ, Math.ceil((zb + 6 - z0) / RC)); j++)for (let i = Math.max(0, Math.floor((xa - 6 - x0) / RC)); i <= Math.min(NX, Math.ceil((xb + 6 - x0) / RC)); i++) {
        const x = x0 + i * RC, z = z0 + j * RC, k = j * NW + i; let d = pip(x, z, P) ? 0 : 1e9; if (d) for (let a = 0; a < P.length; a++)d = Math.min(d, segD(x, z, P[a], P[(a + 1) % P.length]));
        if (d > 6) continue; const cap = lv + Math.max(0, d - 1.5) * .45; if (H[k] > cap) { H[k] = cap; n++ } } }
    return n };
  // kamenný most přes příkop jako paluba (formát W.BRG)
  K.bridge = Y0 => { const L = BRIDGE.pS - BRIDGE.pN; return { ax: AX, az: BRIDGE.pS, bx: AX, bz: BRIDGE.pN, ay: BRIDGE.yS - Y0, by: BRIDGE.yN - Y0, L, ux: 0, uz: -1, hw: BRIDGE.hw, main: false, kl: 1, wl: -1e4 } };
  // výstavní místa přehlídky (MEET): přídí do uličky, spawn staví auto zádí na bod (x, rz)
  K.showSpots = Y0 => { const o = []; ROWS.forEach((r, ri) => { for (let k = 0; k < SPN; k++) { const x0 = SPX0 + k * SPW, x1 = x0 + SPW;
      o.push({ n: SP1 + ri * SPN + k, x0, x1, z0: r.zN, z1: r.zS, cx: (x0 + x1) / 2, cz: (r.zN + r.zS) / 2, y: TER.y - Y0, yaw: r.f === 'N' ? Math.PI / 2 : -Math.PI / 2, rz: r.f === 'N' ? r.zS - .5 : r.zN + .5, row: ri, g: 1 }) } }); return o };
  K.TER = TER; K.AX = AX;
  // minimapa: zpevněné plochy a půdorys kláštera
  K.mini = (g, X, Z, s) => { g.fillStyle = 'rgba(214,206,186,.95)'; const rect = (x0, z0, x1, z1) => g.fillRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s);
    rect(C1.x0, C1.zN, C1.x1, C1.zS); rect(C2.x0, C2.zN, C2.x1, C2.zS); rect(TER.x0, TER.zN, TER.x1, TER.zS); rect(AX - 3, ENTRY.zN, AX + 3, ENTRY.zS);
    g.fillStyle = 'rgba(196,128,104,.98)'; for (const w of W) { g.beginPath(); w.p.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[1]))); g.closePath(); g.fill() }
    g.fillStyle = 'rgba(214,206,186,.98)'; rect(AX - GW, -305.5, AX + GW, -292.5); rect(AX - GW, -252.3, AX + GW, -230.3) };
  const minmax = (P, hR) => { let lo = 1e9, hi = -1e9; const xs = P.map(p => p[0]), zs = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (let x = x0; x <= x1 + .01; x += Math.max(1.5, (x1 - x0) / 12))for (let z = z0; z <= z1 + .01; z += Math.max(1.5, (z1 - z0) / 12)) { if (!pip(x, z, P) && !P.some(p => Math.hypot(p[0] - x, p[1] - z) < .1)) continue; const h = hR(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h) }
    for (const p of P) { const h = hR(p[0], p[1]); lo = Math.min(lo, h); hi = Math.max(hi, h) } return [lo, hi] };
  const obb = P => { // nejdelší hrana určí osu, kvádr kolem bodů
    let best = 0, ux = 1, uz = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ux = (b[0] - a[0]) / L; uz = (b[1] - a[1]) / L } }
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of P) { const a = p[0] * ux + p[1] * uz, b = -p[0] * uz + p[1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b) }
    const am = (a0 + a1) / 2, bm = (b0 + b1) / 2; return { cx: am * ux - bm * uz, cz: am * uz + bm * ux, hl: (a1 - a0) / 2, hd: (b1 - b0) / 2, yaw: Math.atan2(-uz, ux) } };
  // kolize: každé křídlo jako kvádr od nejnižšího terénu po římsu, věž, balustráda se sochami
  K.colliders = (BOX, hR, Y0) => { let n = 0;
    for (const w of W) { const [lo] = minmax(w.p, hR), top = lcOf(w) + w.e - Y0, G = GATES.find(q => q.w === w.n);
      if (G) { // křídlo s průjezdem: dva bloky po stranách a strop nad bránou
        const xs = w.p.map(p => p[0]), zs = w.p.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), zc = (z0 + z1) / 2, hz = (z1 - z0) / 2, gl = AX - GW - .35, gr = AX + GW + .35, ceil = Math.max(G.yS, G.yN) + GH - Y0;
        const bx = (a, b, ya, yb) => BOX((a + b) / 2, (ya + yb) / 2, zc, (b - a) / 2, (yb - ya) / 2, hz, 0); bx(x0, gl, lo - 1, top); bx(gr, x1, lo - 1, top); bx(gl, gr, ceil, top); n += 3; continue }
      const o = obb(w.p); BOX(o.cx, (lo - 1 + top) / 2, o.cz, o.hl, (top - lo + 1) / 2, o.hd, o.yaw); n++ }
    { const [lo] = minmax(towerP(), hR), top = LC + TOWER.h2 - Y0; BOX(TOWER.x, (lo - 1 + top) / 2, TOWER.z, TOWER.s1 / 2, (top - lo + 1) / 2, TOWER.s1 / 2, 0); n++ }
    { const a = BAL.a, b = BAL.b, n2 = 4, L = (b[0] - a[0]) / n2; for (let k = 0; k < n2; k++) { const x = a[0] + L * (k + .5), y = hR(x, a[1]); BOX(x, y + 1, a[1], L / 2, 1.6, .45, 0); n++ } }
    { const Rz = RISALIT, z = Rz.z - Rz.d / 2, y = lcOf(W.find(w => w.n === 'prelatura')) - Y0, ceil = Math.max(GATES[0].yS, GATES[0].yN) + GH - Y0, xl = Rz.x - Rz.w / 2, xr = Rz.x + Rz.w / 2, gl = AX - GW - .35, gr = AX + GW + .35, yt = y + 19;
      BOX((xl + gl) / 2, (yt + 30) / 2, z, (gl - xl) / 2, (yt - 30) / 2, Rz.d / 2, 0); BOX((gr + xr) / 2, (yt + 30) / 2, z, (xr - gr) / 2, (yt - 30) / 2, Rz.d / 2, 0); BOX(AX, (ceil + yt) / 2, z, GW + .35, (yt - ceil) / 2, Rz.d / 2, 0); n += 3 }
    { const n4 = 4, L = BRIDGE.zS - BRIDGE.zN; for (let k = 0; k < n4; k++) { const za = BRIDGE.zS - L * k / n4, zb = BRIDGE.zS - L * (k + 1) / n4, ya = deckY(za) - Y0, yb = deckY(zb) - Y0, lo = Math.min(ya, yb) - .5, hi = Math.max(ya, yb) + 1.1;
        for (const sg of [-1, 1]) BOX(AX + sg * (BRIDGE.hw - .22), (lo + hi) / 2, (za + zb) / 2, .24, (hi - lo) / 2, (za - zb) / 2, 0); n += 2 } }
    // kašna na západním nádvoří (dva pootočené kvádry ≈ osmiboká nádrž)
    { const y = hR(FOUNT.x, FOUNT.z); BOX(FOUNT.x, y + .4, FOUNT.z, FOUNT.r * .9, .7, FOUNT.r * .9, 0); BOX(FOUNT.x, y + .4, FOUNT.z, FOUNT.r * .9, .7, FOUNT.r * .9, Math.PI / 4); n += 2 }
    // terasa přehlídky: balustrády nad příkopem, na východě a severu, opěrná zeď na západě
    { const y = TER.y - Y0, B = (x0, z0, x1, z1, ya, yb) => { BOX((x0 + x1) / 2, (ya + yb) / 2, (z0 + z1) / 2, Math.max(.2, (x1 - x0) / 2), (yb - ya) / 2, Math.max(.2, (z1 - z0) / 2), 0); n++ };
      B(TER.x0, TER.zS - .25, AX - BRIDGE.hw - .15, TER.zS + .25, y - 3, y + 1.15); B(AX + BRIDGE.hw + .15, TER.zS - .25, TER.x1 + .25, TER.zS + .25, y - 3, y + 1.15);
      B(TER.x1 - .25, TER.zN, TER.x1 + .25, TER.zS, y - 4, y + 1.15); B(TER.x0, TER.zN - .25, TER.x1, TER.zN + .25, y - 4, y + 1.15); B(TER.x0 - .7, TER.zN, TER.x0, TER.zS, y - 1, y + 3.6) }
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
    const wall = (p, q, y0, y1, c, m, tw, v0, v1, u0, hole) => { let a = p, b = q; const mx = (p[0] + q[0]) / 2 - c[0], mz = (p[1] + q[1]) / 2 - c[1], dx = q[0] - p[0], dz = q[1] - p[1];
      if (-dz * mx + dx * mz < 0) { a = q; b = p } const L = Math.hypot(dx, dz), U0 = u0 || 0, U1 = U0 + L / tw;
      if (hole) { // otvor brány: stěna se rozdělí na kusy vlevo, vpravo, pod a nad otvorem (textura navazuje)
        const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, sc = (hole.x - a[0]) * ux + (hole.z - a[1]) * uz, dp = Math.abs(-(hole.x - a[0]) * uz + (hole.z - a[1]) * ux), s0 = sc - hole.hw, s1 = sc + hole.hw, h0 = Math.max(y0, hole.y0), h1 = Math.min(y1, hole.y1);
        if (dp < .6 && s0 > 0 && s1 < L && h1 > h0) { const Pt = t => [a[0] + ux * t, a[1] + uz * t], V = y => v0 + (v1 - v0) * (y - y0) / (y1 - y0), U = t => U0 + t / tw;
          const pc = (t0, t1, ya, yb) => { if (t1 - t0 < 1e-3 || yb - ya < 1e-3) return; const A = Pt(t0), B = Pt(t1); quad(m, [A[0], ya, A[1]], [B[0], ya, B[1]], [B[0], yb, B[1]], [A[0], yb, A[1]], [U(t0), V(ya)], [U(t1), V(ya)], [U(t1), V(yb)], [U(t0), V(yb)]) };
          pc(0, s0, y0, y1); pc(s1, L, y0, y1); pc(s0, s1, y0, h0); pc(s0, s1, h1, y1); return } }
      quad(m, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [U0, v0], [U1, v0], [U1, v1], [U0, v1]) };
    // otvor brány na hraně křídla (hrana kolmá na osu průjezdu)
    const holeOf = (wn, p, q) => { const G = GATES.find(g => g.w === wn); if (!G || Math.abs(p[1] - q[1]) > .01) return null; const z = p[1];
      if (!G.faces.some(f => Math.abs(f - z) < .35) || AX < Math.min(p[0], q[0]) || AX > Math.max(p[0], q[0])) return null;
      return { x: AX, z, hw: GW, y0: Math.min(G.yS, G.yN) - .45 - Y0, y1: Math.max(G.yS, G.yN) + GH - Y0 } };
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
        const hl = holeOf(w.n, p, q);
        if (y0 < yF) wall(p, q, y0, yF, c, baseM, 12, (y0 - yF) / 4, 0, 0, hl);
        wall(p, q, yF, yE, c, facMat[w.fac], tw, 0, 1, 0, hl) }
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
      const P = R(Rz.x - Rz.w / 2, z, Rz.x + Rz.w / 2, Rz.z + .2), G0 = GATES[0], rh = { x: AX, z, hw: GW, y0: G0.yN - .45 - Y0, y1: Math.max(G0.yS, G0.yN) + GH - Y0 };
      for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; wall(p, q, y0, yE, c, i === 0 ? facMat.k : whiteM, BAY * 4, 0, 1, 0, i === 0 ? rh : i === 2 ? Object.assign({}, rh, { z: Rz.z + .2 }) : null) }
      const sh = new THREE.Shape(); sh.moveTo(-Rz.w / 2 - .4, 0); sh.absarc(0, -Rz.w * .25, Rz.w * .62, PI - .35, .35, true); sh.lineTo(Rz.w / 2 + .4, 0); sh.closePath();
      const me = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: Rz.d + .6, bevelEnabled: false }), whiteM); me.position.set(Rz.x, yE - .4, z - .3); me.castShadow = true; g.add(me);
      const ge = new THREE.CircleGeometry(.75, 18), ov = new THREE.Mesh(ge, glassM); ov.position.set(Rz.x, yE + 1.2, z - .32); ov.rotation.y = PI; g.add(ov);
    }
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

    // ================================================================ průjezd, nádvoří, most, příkop, přehlídka
    const alt = o.alt || hR, yG = v => v - Y0;
    const cobT = TX(C(256, 256, (c, w, h) => { c.fillStyle = '#7d7a73'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { const of = (y / 16) % 2 ? 8 : 0; for (let x = -of; x < w; x += 16) { const v = 118 + Math.random() * 40 | 0; c.fillStyle = 'rgb(' + v + ',' + (v - 3) + ',' + (v - 10) + ')'; c.beginPath(); c.roundRect ? c.roundRect(x + 1.5, y + 1.5, 13, 13, 4) : c.rect(x + 1.5, y + 1.5, 13, 13); c.fill() } } }));
    const cobM = new THREE.MeshStandardMaterial({ map: cobT, roughness: .92, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const gvT = TX(C(256, 256, (c, w, h) => { c.fillStyle = '#bba987'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { const v = 150 + Math.random() * 70 | 0; c.fillStyle = 'rgba(' + v + ',' + (v - 10) + ',' + (v - 34) + ',.55)'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2) } }));
    const gvM = new THREE.MeshStandardMaterial({ map: gvT, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const ssT = TX(C(256, 128, (c, w, h) => { c.fillStyle = '#b9ab8c'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { const of = (y / 32) % 2 ? 32 : 0; for (let x = -of; x < w; x += 64) { const v = 165 + Math.random() * 30 | 0; c.fillStyle = 'rgb(' + v + ',' + (v - 8) + ',' + (v - 28) + ')'; c.fillRect(x + 1.5, y + 1.5, 61, 29) } } }));
    const sandM = new THREE.MeshStandardMaterial({ map: ssT, roughness: .95 });   // pískovcové kvádry (most, zdi terasy)
    const plasM = new THREE.MeshStandardMaterial({ color: 0xe9e0cb, roughness: .9, side: THREE.DoubleSide });
    const lampM = new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffd590, emissiveIntensity: 0, roughness: .4 }); NEM.push([lampM, 1.6]);
    const ironM = new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: .55, metalness: .5 });
    // kvádr (osově rovnoběžný) do sloučených bufferů
    const bbox = (m, cx, cy, cz, sx, sy, sz) => { const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, u = [0, 0], U = [1, 0], V = [1, 1], W2 = [0, 1];
      quad(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], u, U, V, W2); quad(m, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], u, U, V, W2);
      quad(m, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], u, U, V, W2); quad(m, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], u, U, V, W2);
      quad(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], u, U, V, W2); quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], u, U, V, W2) };
    // dlažba po buňkách 1 m po skutečném povrchu (alt = terén + jemná mřížka trasy + most)
    { const HC = new Map(), hy = (x, z) => { const k = x * 4096 + z; let v = HC.get(k); if (v == null) HC.set(k, v = Math.max(alt(x, z), hR(x, z)) + .04); return v };
      const cob = (x, z) => (inR(x, z, C1, 0) && !K.inMask(x, z, 0)) || (Math.abs(x - AX) < 4 && z < ENTRY.zS - .8 && z > ENTRY.zN - .5) || (Math.abs(x - AX) < GW + .1 && ((z < -229.8 && z > -252.8) || (z < -292 && z > -305.8)))
        || (inR(x, z, C2, 0) && !K.inMask(x, z, 0)) || (x > TER.lane[0] && x < TER.lane[1] && z > TER.zN && z < TER.zS);
      const grv = (x, z) => x > TER.x0 && x < TER.x1 && z > TER.zN && z < TER.zS && !(x > TER.lane[0] && x < TER.lane[1]);
      for (let x = -420; x < -369; x++) for (let z = -376; z < -196; z++) { const cx = x + .5, cz = z + .5, m = cob(cx, cz) ? cobM : grv(cx, cz) ? gvM : null; if (!m) continue; const sc = m === cobM ? 3 : 4;
        quad(m, [x, hy(x, z), z], [x, hy(x, z + 1), z + 1], [x + 1, hy(x + 1, z + 1), z + 1], [x + 1, hy(x + 1, z), z], [x / sc, z / sc], [x / sc, (z + 1) / sc], [(x + 1) / sc, (z + 1) / sc], [(x + 1) / sc, z / sc]) } }
    // brány: portály s obloukem a klenákem, vnitřek průjezdu (omítka, strop, světla)
    const portal = (G, z, dir) => { const fl = gateFloor(G, z) - Y0, top = Math.max(G.yS, G.yN) + GH - Y0, zc = z + dir * .22, b0 = fl - .5;
      for (const sg of [-1, 1]) { bbox(whiteM, AX + sg * (GW + .38), (b0 + top + .7) / 2, zc, .76, top + .7 - b0, .44); bbox(whiteM, AX + sg * (GW + .38), b0 + .3, zc + dir * .05, .9, .6, .54) }
      const sh = new THREE.Shape(), r = (GW * GW + 1) / 2, cy0 = -1 + 1 - r, a0 = Math.asin(GW / r); sh.moveTo(-GW - .76, -1); sh.lineTo(-GW, -1);
      for (let k = 0; k <= 10; k++) { const a = -a0 + 2 * a0 * k / 10; sh.lineTo(Math.sin(a) * r, cy0 + Math.cos(a) * r) } sh.lineTo(GW + .76, -1); sh.lineTo(GW + .76, .7); sh.lineTo(-GW - .76, .7); sh.closePath();
      const me = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .44, bevelEnabled: false }), whiteM); me.position.set(AX, top, zc - .22); me.castShadow = true; g.add(me);
      bbox(whiteM, AX, top + .1, zc + dir * .08, .7, 1.1, .6); bbox(stoneM, AX, top + 1.05, zc + dir * .05, 3.2, .5, .5) };
    portal(GATES[0], GATES[0].zS, 1); portal(GATES[0], RISALIT.z - RISALIT.d, -1); portal(GATES[1], GATES[1].zS, 1); portal(GATES[1], GATES[1].zN, -1);
    for (const G of GATES) { const zA = G === GATES[0] ? G.zS : G.zS, zB = G === GATES[0] ? RISALIT.z - RISALIT.d : G.zN, ceil = Math.max(G.yS, G.yN) + GH - Y0, f0 = Math.min(G.yS, G.yN) - .6 - Y0, zc = (zA + zB) / 2;
      wall([AX - GW, zA], [AX - GW, zB], f0, ceil, [AX - GW - 5, zc], plasM, 6, 0, 1); wall([AX + GW, zA], [AX + GW, zB], f0, ceil, [AX + GW + 5, zc], plasM, 6, 0, 1);
      quad(plasM, [AX - GW, ceil, zA], [AX + GW, ceil, zA], [AX + GW, ceil, zB], [AX - GW, ceil, zB], [0, 0], [1, 0], [1, 1], [0, 1]);
      for (let z = zA - 3; z > zB + 1; z -= 6) bbox(lampM, AX, ceil - .08, z, .5, .12, .9) }
    // kašna na západním nádvoří: osmiboká nádrž, sloup s miskou
    { const y = hR(FOUNT.x, FOUNT.z) - .1; lathe([[.001, 0], [FOUNT.r, 0], [FOUNT.r, .75], [FOUNT.r - .3, .75], [FOUNT.r - .3, .35], [.001, .35]], 8, sandM, FOUNT.x, y, FOUNT.z, PI / 8);
      const wv = new THREE.Mesh(new THREE.CircleGeometry(FOUNT.r - .3, 16), new THREE.MeshStandardMaterial({ color: 0x4f8fb8, roughness: .06, metalness: .3 })); wv.rotation.x = -PI / 2; wv.position.set(FOUNT.x, y + .62, FOUNT.z); g.add(wv);
      lathe([[.001, 0], [.35, 0], [.25, .3], [.22, 1.6], [.9, 1.75], [.95, 1.95], [.001, 1.9]], 10, sandM, FOUNT.x, y + .35, FOUNT.z); lathe([[.001, 0], [.18, 0], [.12, .5], [.22, .7], [.001, .9]], 8, stoneM, FOUNT.x, y + 2.25, FOUNT.z) }
    // kamenný most přes příkop: bok se dvěma oblouky (profil vytažený přes šířku mostu), paluba z kostek, plné zábradlí s krycí deskou, podstavce s vázami
    { const B = BRIDGE, L = B.zS - B.zN, dy = s2 => yG(deckY(B.zS - s2)), ya = dy(0), yb = dy(L), sh = new THREE.Shape();
      sh.moveTo(0, ya); sh.lineTo(L, yb); const bot = []; for (let s2 = L; s2 >= -.01; s2 -= 1) bot.push([s2, Math.min(hR(AX - B.hw, B.zS - s2), hR(AX + B.hw, B.zS - s2)) - .8]);
      for (const p of bot) sh.lineTo(Math.max(0, p[0]), p[1]); sh.closePath();
      const hb = (s0, s1) => { let m = -1e9; for (const p of bot) if (p[0] >= s0 && p[0] <= s1) m = Math.max(m, p[1]); return m + .8 + .35 };
      for (const [s0, s1] of [[6.2, 13.6], [16.0, 23.4]]) { const r = (s1 - s0) / 2, mid = (s0 + s1) / 2, crown = Math.min(dy(s0), dy(s1)) - 1.0, spr = crown - r, h0 = hb(s0, s1); if (spr <= h0 + .3) continue;
        const ho = new THREE.Path(); ho.moveTo(s0, h0); ho.lineTo(s1, h0); ho.lineTo(s1, spr); for (let k = 1; k < 12; k++) { const a = PI * k / 12; ho.lineTo(mid + Math.cos(a) * r, spr + Math.sin(a) * r) } ho.lineTo(s0, spr); ho.closePath(); sh.holes.push(ho) }
      const ge = new THREE.ExtrudeGeometry(sh, { depth: 2 * B.hw, bevelEnabled: false }), bm = new THREE.Mesh(ge, sandM); bm.position.set(AX - B.hw, 0, B.zS); bm.rotation.y = PI / 2; bm.castShadow = bm.receiveShadow = true; g.add(bm);
      const zt = s2 => B.zS - s2;
      quad(cobM, [AX - B.hw + .45, dy(0) + .03, zt(0)], [AX - B.hw + .45, dy(L) + .03, zt(L)], [AX + B.hw - .45, dy(L) + .03, zt(L)], [AX + B.hw - .45, dy(0) + .03, zt(0)], [0, 0], [0, L / 3], [(2 * B.hw - .9) / 3, L / 3], [(2 * B.hw - .9) / 3, 0]);
      for (const sg of [-1, 1]) { const xi = AX + sg * (B.hw - .45), xo = AX + sg * B.hw, A = dy(0), Bq = dy(L);
        quad(sandM, [xi, A, zt(0)], [xo, A, zt(0)], [xo, Bq, zt(L)], [xi, Bq, zt(L)], [0, 0], [.2, 0], [.2, 4], [0, 4]);
        for (const [x, n] of [[xi, -sg], [xo, sg]]) { const pts = n > 0 ? [[x, A, zt(0)], [x, Bq, zt(L)], [x, Bq + 1.05, zt(L)], [x, A + 1.05, zt(0)]] : [[x, Bq, zt(L)], [x, A, zt(0)], [x, A + 1.05, zt(0)], [x, Bq + 1.05, zt(L)]];
          quad(sandM, pts[0], pts[1], pts[2], pts[3], [0, 0], [L / 4, 0], [L / 4, .5], [0, .5]) }
        quad(whiteM, [xi - sg * .06, A + 1.05, zt(0)], [xo + sg * .06, A + 1.05, zt(0)], [xo + sg * .06, Bq + 1.05, zt(L)], [xi - sg * .06, Bq + 1.05, zt(L)], [0, 0], [1, 0], [1, 1], [0, 1]);
        for (const s2 of [0, L]) { const yy = dy(s2); bbox(sandM, AX + sg * (B.hw - .22), yy + .7, zt(s2) + (s2 ? -.35 : .35), .8, 1.4, .8); lathe([[.001, 0], [.3, .05], [.2, .35], [.34, .6], [.12, .85], [.001, .95]], 8, stoneM, AX + sg * (B.hw - .22), yy + 1.4, zt(s2) + (s2 ? -.35 : .35)) } } }
    // přehlídková terasa: štěrk, opěrná zeď na západě, kamenné zdi s balustrádou nad příkopem, na východě a severu, lucerny, prapory, cedule
    { const T = TER, y = yG(T.y), BLS = [];
      const swall = (p, q, ya, yb, c) => wall(p, q, ya, yb, c, sandM, 4, 0, (yb - ya) / 2);
      swall([T.x0, T.zS], [AX - BRIDGE.hw, T.zS], y - 7, y, [AX, T.zS - 5]); swall([AX + BRIDGE.hw, T.zS], [T.x1, T.zS], y - 7, y, [AX, T.zS - 5]);
      swall([T.x1, T.zS], [T.x1, T.zN], y - 6, y, [T.x1 - 5, (T.zS + T.zN) / 2]); swall([T.x0, T.zN], [T.x1, T.zN], y - 5, y, [(T.x0 + T.x1) / 2, T.zN + 5]);
      wall([T.x0, T.zS], [T.x0, T.zN], y - .3, y + 3.2, [T.x0 - 5, (T.zS + T.zN) / 2], sandM, 4, 0, 1.75); bbox(whiteM, T.x0 - .25, y + 3.3, (T.zS + T.zN) / 2, .8, .25, T.zS - T.zN);
      const balu = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, n = Math.max(1, Math.round(L / 3)), seg = L / n, ax = Math.abs(ux) > .5;
        bbox(whiteM, (x0 + x1) / 2, y + .12, (z0 + z1) / 2, ax ? L : .55, .24, ax ? .55 : L); bbox(whiteM, (x0 + x1) / 2, y + 1.03, (z0 + z1) / 2, ax ? L : .5, .16, ax ? .5 : L);
        for (let k = 0; k <= n; k++) { const x = x0 + ux * seg * k, z = z0 + uz * seg * k; bbox(whiteM, x, y + .55, z, .48, 1.1, .48); if (k < n) for (let t = .45; t < seg - .3; t += .42) BLS.push([x + ux * t, z + uz * t]) } };
      balu(T.x0 + .3, T.zS, AX - BRIDGE.hw - .1, T.zS); balu(AX + BRIDGE.hw + .1, T.zS, T.x1, T.zS); balu(T.x1, T.zS, T.x1, T.zN); balu(T.x1, T.zN, T.x0 + .3, T.zN);
      const bg = new THREE.LatheGeometry([[.001, 0], [.1, 0], [.07, .16], [.11, .36], [.06, .6], [.1, .72], [.001, .72]].map(p => new THREE.Vector2(p[0], p[1])), 5), im = new THREE.InstancedMesh(bg, whiteM, BLS.length), m4 = new THREE.Matrix4();
      BLS.forEach((q, i) => { m4.makeTranslation(q[0], y + .24, q[1]); im.setMatrixAt(i, m4) }); g.add(im);
      // vázy na rozích, lucerny na sloupech
      for (const [x, z] of [[T.x0 + .3, T.zS], [T.x1, T.zS], [T.x1, T.zN], [T.x0 + .3, T.zN]]) lathe([[.001, 0], [.28, .05], [.18, .3], [.32, .55], [.1, .8], [.001, .9]], 8, stoneM, x, y + 1.1, z);
      for (const [x, z] of [[T.x0 + 1.2, T.zS - 1.2], [T.x0 + 1.2, T.zN + 1.2], [T.x1 - 1.2, T.zN + 1.2], [T.x1 - 1.2, -352.5], [T.lane[0] - .6, T.zS - 1.2], [T.x0 + 1.2, -351]]) {
        bbox(ironM, x, y + 1.6, z, .16, 3.2, .16); bbox(ironM, x, y + .15, z, .5, .3, .5); bbox(lampM, x, y + 3.45, z, .42, .55, .42); bbox(ironM, x, y + 3.82, z, .55, .18, .55) }
      // prapory u příjezdu z mostu
      const ban = TX(C(128, 512, (c, w, h) => { c.fillStyle = '#7b1f24'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8b04a'; c.fillRect(8, 8, w - 16, 6); c.fillRect(8, h - 14, w - 16, 6); c.save(); c.translate(w / 2, h / 2); c.rotate(-PI / 2); c.fillStyle = '#f4ead0'; c.font = 'bold 54px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PŘEHLÍDKA', 0, 0); c.restore() }));
      const banM = new THREE.MeshStandardMaterial({ map: ban, roughness: .8 });
      for (const sg of [-1, 1]) { const x = AX + sg * (BRIDGE.hw + 1.1), z = T.zS - 1.0; bbox(ironM, x, y + 3.2, z, .14, 6.4, .14); bbox(goldM, x, y + 6.5, z, .22, .22, .22);
        for (const fz of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.6), banM); p.position.set(x - sg * .62, y + 4.3, z + fz * .02); p.rotation.y = fz > 0 ? 0 : PI; g.add(p) } }
      // cedule na severním konci uličky (vidět z mostu)
      const sgT = TX(C(512, 192, (c, w, h) => { c.fillStyle = '#f2ede2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8f7a4f'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#3a3226'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = 'bold 66px Georgia'; c.fillText('PŘEHLÍDKA', w / 2, h * .42); c.font = 'italic 32px Georgia'; c.fillText('Klášterní zahrada · výstava aut', w / 2, h * .74) }));
      bbox(sandM, AX, y + .9, T.zN + .9, 4.6, 1.8, .7); const pl = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.58), new THREE.MeshStandardMaterial({ map: sgT, roughness: .7 })); pl.position.set(AX, y + 2.65, T.zN + 1.0); g.add(pl);
      bbox(whiteM, AX, y + 1.85, T.zN + .9, 4.9, .12, .9); bbox(whiteM, AX, y + 3.5, T.zN + .9, 4.9, .14, .5); for (const sg of [-1, 1]) bbox(whiteM, AX + sg * 2.3, y + 2.65, T.zN + .9, .3, 1.7, .5);
      // výstavní místa: kamenné rámy a čísla (atlas 7 × 4)
      const CL = SPN, RW = ROWS.length, aT = TX(C(128 * CL, 192 * RW, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < CL * RW; i++) { const ox = (i % CL) * 128, oy = Math.floor(i / CL) * 192;
          c.fillStyle = 'rgba(96,90,78,.97)'; c.fillRect(ox, oy, 10, 192); c.fillRect(ox + 118, oy, 10, 192); c.fillRect(ox, oy + 182, 128, 10); c.fillStyle = 'rgba(238,232,218,.97)'; c.fillRect(ox + 28, oy + 112, 72, 64);
          c.strokeStyle = 'rgba(96,90,78,.97)'; c.lineWidth = 4; c.strokeRect(ox + 28, oy + 112, 72, 64); c.fillStyle = '#2f2a24'; c.font = 'bold 50px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(SP1 + i), ox + 64, oy + 149) } }));
      const aM = new THREE.MeshStandardMaterial({ map: aT, transparent: true, roughness: .85, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
      ROWS.forEach((r, ri) => { for (let k = 0; k < CL; k++) { const x0 = SPX0 + k * SPW, x1 = x0 + SPW, i = ri * CL + k, cu = i % CL, cr = Math.floor(i / CL), N = r.f === 'N', yy = y + .05;
          const uv = (x, z) => { const uu = N ? (x1 - x) / SPW : (x - x0) / SPW, vl = N ? (r.zS - z) / (r.zS - r.zN) : (z - r.zN) / (r.zS - r.zN); return [(cu + uu) / CL, 1 - (cr + 1 - (1 - vl)) / RW] };
          quad(aM, [x0, yy, r.zN], [x0, yy, r.zS], [x1, yy, r.zS], [x1, yy, r.zN], uv(x0, r.zN), uv(x0, r.zS), uv(x1, r.zS), uv(x1, r.zN)) } }) }
    // --- sestavení bufferů
    for (const [m, B] of BUF) { const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); ge.computeVertexNormals(); const me = new THREE.Mesh(ge, m); me.castShadow = true; me.receiveShadow = true; g.add(me) }
    return { group: g, night: NEM }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = K; else root.KLASTER = K;
})(typeof window !== 'undefined' ? window : globalThis);
