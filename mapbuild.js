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
  // polní, šotolinové a bahenní cesty: výchozí nastavení (w = šířka m, g = tráva uprostřed, r = koleje, b = hrboly a výmoly, l = louže, d = hloubka bláta 1–3);
  // e.o = nastavení konkrétní cesty z editoru (chybějící hodnota = výchozí). Tvar povrchu (MB.farmProf) sdílí hra, editor i 3D náhled.
  MB.FARM = {
    p: { n: 'Polní cesta', col: '#9a7444', w: 4, g: 1, r: .5, b: .4, l: .3, d: 0, code: 1 },
    o: { n: 'Šotolinová cesta', col: '#b8a27a', w: 4.8, g: 0, r: .25, b: .3, l: .1, d: 0, code: 2 },
    m: { n: 'Bahenní cesta', col: '#5b3d22', w: 5, g: 0, r: .6, b: .3, l: .5, d: 2, code: 4 }
  };
  MB.MUDD = [0, .22, .45, .75];   // hloubka bláta: mělké, střední, hluboké (jako bahenní trasa – slabší auto zapadne)
  MB.ftype = t => MB.FARM[t] ? t : 'p';
  MB.fo = e => { const t = MB.ftype(e && e.t), d = MB.FARM[t], o = (e && e.o) || {}, nm = (v, a, b, def) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : def };
    return { t, w: nm(o.w, 2.5, 8, d.w), g: o.g == null ? d.g : o.g ? 1 : 0, r: nm(o.r, 0, 1, d.r), b: nm(o.b, 0, 1, d.b), l: nm(o.l, 0, 1, d.l), d: t === 'm' ? Math.round(nm(o.d, 1, 3, d.d)) : 0 } };
  MB.fhw = e => MB.fo(e).w / 2;
  // jen hodnoty, které se liší od výchozích (do uložených dat)
  MB.foSave = (t, o) => { const d = MB.FARM[MB.ftype(t)], r = {}; if (!o) return null; for (const k of ['w', 'g', 'r', 'b', 'l', 'd']) if (o[k] != null && Math.abs(+o[k] - d[k]) > 1e-3) r[k] = Math.round(+o[k] * 100) / 100; return Object.keys(r).length ? r : null };
  // hodnotový šum 0..1 (stejný v editoru i ve hře)
  { const hh = (i, j) => { let n = (i * 374761393 + j * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 };
    MB.vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return hh(i, j) * (1 - u) * (1 - v) + hh(i + 1, j) * u * (1 - v) + hh(i, j + 1) * (1 - u) * v + hh(i + 1, j + 1) * u * v } }
  // tvar povrchu cesty v bodě: o = MB.fo(…), n = vzdálenost od osy (se znaménkem), x, z = poloha, fl = rovina (0 = svah, 1 = rovina – louže jen na rovině)
  // out.dh = posun povrchu (m, záporný = níž), out.md = hloubka bláta (jako RM ve hře), out.wl = hladina louže pod základní úrovní cesty (m; −1 = bez louže), out.ef = 1 na cestě, 0 za okrajem, out.rut = koleje 0..1
  MB.farmProf = (o, n, x, z, fl, out) => { out = out || {};
    const hw = o.w / 2, an = n < 0 ? -n : n, sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t) }, ef = 1 - sm((an - hw + .3) / .6);
    if (ef <= 0) { out.dh = 0; out.md = 0; out.wl = -1; out.ef = 0; out.rut = 0; return out }
    const tc = Math.min(.82, hw * .38), rq = (an - tc) / .3, rut = Math.exp(-rq * rq), rk = o.t === 'o' ? .04 : o.t === 'm' ? .09 : .07;
    let dh = -o.r * rk * rut;
    if (o.g) { const q = n / .42; dh += .028 * (.4 + o.r) * Math.exp(-q * q) }   // pruh uprostřed (s trávou) je o pár cm výš než koleje
    dh += o.b * (.05 * (MB.vn(x * .33, z * .33) - .5) + .022 * (MB.vn(x * 1.05 + 17, z * 1.05 + 3) - .5));   // vlny a hrboly
    const ph = MB.vn(x * .45 + 31, z * .45 + 11), th = .96 - .09 * o.b - .05 * o.l;   // výmoly: řídké jámy, nejvíc v kolejích
    if (ph > th && an < hw - .3) dh -= sm((ph - th) / .035) * (.05 + .05 * o.b) * (.55 + .45 * rut);
    dh *= ef;
    let md = 0; if (o.t === 'm') md = (MB.MUDD[o.d] || MB.MUDD[2]) * (.72 + .56 * MB.vn(x * .19 + 5, z * .19 + 9)) * sm((hw + .25 - an) / 1.1) + .22 * o.r * rut * ef;
    const pz = MB.vn(x * .085 + 3, z * .085 + 71), pth = 1 - .5 * o.l;
    out.wl = fl > .2 && o.l > 0 && pz > pth && an < hw - .1 ? (o.t === 'm' ? .03 : .012) + .02 * (1 - sm((pz - pth) / .1)) : -1;
    out.dh = dh; out.md = md; out.ef = ef; out.rut = rut; return out };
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
    cart: { n: 'Nákupní vozík', col: [.48, .3, 1.05] },
    container: { n: 'Kontejner', col: [1.1, .8, 1.5] },
    statue: { n: 'Socha / sloup', col: [.5, .5, 3] },
    // prvky náměstí (nástroj 🏛 v editoru mapy)
    fountain: { n: 'Kašna kruhová', col: [2.2, 2.2, .75], sq: 1 },
    fountain8: { n: 'Kašna osmiboká', col: [2.8, 2.8, .8], sq: 1 },
    fountain3: { n: 'Kašna velká se sochou', col: [3.9, 3.9, .9], sq: 1 },
    column: { n: 'Sloup se sochou', col: [1.5, 1.5, 4], sq: 1 },
    lamp2: { n: 'Litinová lampa', col: [.3, .3, 5], sq: 1 },
    planter: { n: 'Květináč', col: [.45, .45, .6], sq: 1 },
    cafe: { n: 'Stolek se slunečníkem', col: [.12, .12, 2.3], sq: 1 }
  };
  // plochy náměstí: obkreslený tvar s povrchem, h = vyvýšení s obrubníkem (m)
  MB.SQA = { ko: { n: 'Žulové kostky', col: '#8b8680', rs: 0 }, dl: { n: 'Dlažba', col: '#b8ad9c', rs: 0 }, zu: { n: 'Žulové desky', col: '#a9a7a1', rs: 0 },
    tr: { n: 'Trávník', col: '#5d8a3c', rs: 3 }, za: { n: 'Záhon s květinami', col: '#8a5c3a', rs: 3 }, st: { n: 'Štěrková cesta', col: '#cbb994', rs: 2 } };
  const sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t) };
  const b64 = s => { if (typeof atob === 'function') { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u } return new Uint8Array(Buffer.from(s, 'base64')) };

  // ---------------------------------------------------------------- terén (nadmořská výška, mřížka 6 m)
  // živá kopie mřížky v metrech (D._hf, neukládá se do JSONu): editor ji mění štětcem, MB.hfEncode ji zapíše zpět do b64
  const hidden = (o, k, v) => Object.defineProperty(o, k, { value: v, writable: true, configurable: true, enumerable: false });
  MB.hf = function (D) {
    const g = D.hgrid; if (D._hf && D._hfSrc === g.b64) return D._hf;
    let u8 = b64(g.b64); if (u8.byteOffset & 1) u8 = new Uint8Array(u8);
    const q = new Uint16Array(u8.buffer, u8.byteOffset, u8.byteLength >> 1), f = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++)f[i] = g.hmin + q[i] / 10;
    hidden(D, '_hf', f); hidden(D, '_hfSrc', g.b64); hidden(D, '_hfDirty', false); return f;
  };
  MB.hfEncode = function (D) {
    if (!D._hf || !D._hfDirty) return false; const g = D.hgrid, f = D._hf; let mn = 1e9;
    for (let i = 0; i < f.length; i++)if (f[i] < mn) mn = f[i];
    let hmin = g.hmin; if (mn < hmin) hmin = Math.round((hmin - Math.ceil((hmin - mn) * 10 + 1e-6) / 10) * 100) / 100;
    const u = new Uint16Array(f.length); for (let i = 0; i < f.length; i++) { const v = Math.round((f[i] - hmin) * 10); u[i] = v < 0 ? 0 : v > 65535 ? 65535 : v }
    const by = new Uint8Array(u.buffer); let s;
    if (typeof btoa === 'function') { let bin = ''; for (let i = 0; i < by.length; i += 32768)bin += String.fromCharCode.apply(null, by.subarray(i, i + 32768)); s = btoa(bin) } else s = Buffer.from(by).toString('base64');
    g.hmin = hmin; g.b64 = s; D._hfSrc = s; D._hfDirty = false; return true;
  };
  MB.terrain = function (D) {
    const g = D.hgrid, q = MB.hf(D), nx = g.nx, nz = g.nz;
    const f = (x, z) => { let fx = (x - g.x0) / g.cell, fz = (z - g.z0) / g.cell; fx = fx < 0 ? 0 : fx > nx - 1.001 ? nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > nz - 1.001 ? nz - 1.001 : fz;
      const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * nx + i;
      return (q[k] * (1 - tx) + q[k + 1] * tx) * (1 - tz) + (q[k + nx] * (1 - tx) + q[k + nx + 1] * tx) * tz };
    return f;
  };
  // ---------------------------------------------------------------- povrch namalovaný v editoru (mřížka 4 m = rastr hry), uložený jako RLE [hodnota, počet, …]
  MB.PNT = [null,
    { n: 'Tráva', col: '#5d8a3c', rs: 3 }, { n: 'Šotolina', col: '#b39a74', rs: 1 }, { n: 'Štěrk', col: '#8e8b85', rs: 2 },
    { n: 'Bahno', col: '#5b4631', rs: 4, mud: .6 }, { n: 'Asfalt', col: '#46474b', rs: 0 }, { n: 'Skála', col: '#7f7b74', rs: 6 }];
  MB.pntGrid = D => { const g = D.hgrid; return { x0: g.x0, z0: g.z0, c: 4, nw: Math.floor((g.nx - 1) * g.cell / 4) + 1, nh: Math.floor((g.nz - 1) * g.cell / 4) + 1 } };
  MB.pntDecode = function (D) {
    const G = MB.pntGrid(D), a = new Uint8Array(G.nw * G.nh), p = D.pnt; G.a = a; if (!p || !p.r) return G;
    const src = new Uint8Array(p.nw * p.nh); let o = 0; for (let i = 0; i < p.r.length; i += 2) { const v = p.r[i], n = p.r[i + 1]; if (v) src.fill(v, o, Math.min(src.length, o + n)); o += n }
    if (p.x0 === G.x0 && p.z0 === G.z0 && p.c === G.c && p.nw === G.nw && p.nh === G.nh) { a.set(src); return G }
    for (let j = 0; j < G.nh; j++)for (let i = 0; i < G.nw; i++) { const u = Math.round((G.x0 + i * G.c - p.x0) / p.c), v = Math.round((G.z0 + j * G.c - p.z0) / p.c); if (u >= 0 && v >= 0 && u < p.nw && v < p.nh) a[j * G.nw + i] = src[v * p.nw + u] }
    return G;
  };
  MB.pntEncode = function (G) {
    if (!G || !G.a) return null; const a = G.a, r = []; let any = false;
    for (let i = 0; i < a.length;) { const v = a[i]; let j = i + 1; while (j < a.length && a[j] === v) j++; r.push(v, j - i); if (v) any = true; i = j }
    return any ? { x0: G.x0, z0: G.z0, c: G.c, nw: G.nw, nh: G.nh, r } : null;
  };
  // ---------------------------------------------------------------- ploty, parkoviště, brody
  // plot [styl, výška, body x,z,…]; styly 0–3 jako ploty u domů, 4 drátěný (letiště, s ostnatým drátem), 5 betonový
  MB.FEN = [{ n: 'Laťkový plot', h: 1.05, col: '#9a7448' }, { n: 'Kovový plot', h: 1.2, col: '#2f4a3a' }, { n: 'Živý plot', h: 1.25, col: '#3f7a32' },
    { n: 'Zídka', h: 1.1, col: '#bab4a8' }, { n: 'Drátěný plot (letiště)', h: 2.5, col: '#a9b3b8' }, { n: 'Betonový plot', h: 2, col: '#c4beb2' }];
  // plot kolem letiště: od severní stěny terminálu kolem plochy a dráhy k jižní stěně terminálu (předprostor terminálu a kruhový objezd zůstanou venku, příjezd na plochu je průjezd)
  MB.defFen = D => { const A = D.air; if (!A) return []; const p = (u, v) => [A.x + u, A.z + v];
    return [[4, 2.5, [p(-266, -86), p(-266, -604), p(74, -604), p(74, 603), p(-310, 603), p(-310, 70), p(-259, 6)].flat()]] };
  // desky plotu po ~2,4 m: [x, z, yaw (jako ploty ve hře), délka]
  MB.fenPanels = function (f) {
    const P = f[2], out = [];
    for (let i = 0; i + 3 < P.length; i += 2) { const ax = P[i], az = P[i + 1], bx = P[i + 2], bz = P[i + 3], L = Math.hypot(bx - ax, bz - az); if (L < .3) continue; const n = Math.max(1, Math.round(L / 2.4)), l = L / n, tx = (bx - ax) / L, tz = (bz - az) / L;
      for (let k = 0; k < n; k++) { const t = (k + .5) * l; out.push([ax + tx * t, az + tz * t, Math.atan2(-tz, tx), l]) } }
    return out;
  };
  // parkoviště [cx, cz, úhel, délka, šířka, stání (0 kolmá, 1 šikmá, 2 podélná), lampy, (po výpočtu) y0, sklon x, sklon z]
  MB.PARKM = ['Kolmá stání', 'Šikmá stání', 'Podélná stání'];
  MB.parkW = (p, u, v) => { const ca = Math.cos(p[2]), sa = Math.sin(p[2]); return [p[0] + u * ca - v * sa, p[1] + u * sa + v * ca] };
  MB.parkL = (p, x, z) => { const ca = Math.cos(p[2]), sa = Math.sin(p[2]), dx = x - p[0], dz = z - p[1]; return [dx * ca + dz * sa, -dx * sa + dz * ca] };
  MB.parkCorners = p => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => MB.parkW(p, a * p[3] / 2, b * p[4] / 2));
  MB.parkLay = function (p) {
    const L = p[3], Wd = p[4], mode = p[5] || 0, out = { lines: [], lamps: [], stalls: [] }, w = (u, v) => MB.parkW(p, u, v);
    const dep = mode === 2 ? 2.5 : 5.2, ais = mode === 2 ? 3.5 : 6, rows = [];   // řada: [v zadní hrany, v přední hrany]
    if (Wd >= 4 * dep + 2 * ais) { rows.push([-Wd / 2, -Wd / 2 + dep], [0, -dep], [0, dep], [Wd / 2, Wd / 2 - dep]) }
    else if (Wd >= 2 * dep + ais) rows.push([-Wd / 2, -Wd / 2 + dep], [Wd / 2, Wd / 2 - dep]);
    else if (Wd >= dep + 3) rows.push([-Wd / 2, -Wd / 2 + dep]);
    const sp = mode === 2 ? 6 : mode === 1 ? 2.5 / Math.sin(Math.PI / 3) : 2.5, lean = mode === 1 ? dep / Math.tan(Math.PI / 3) : 0;
    for (const [vb, vf] of rows) { const u0 = -L / 2 + .4 + (lean > 0 ? lean : 0), u1 = L / 2 - .4, n = Math.floor((u1 - u0) / sp); if (n < 1) continue; const s0 = u0 + ((u1 - u0) - n * sp) / 2;
      for (let k = 0; k <= n; k++) { const u = s0 + k * sp; out.lines.push([...w(u - lean, vb), ...w(u, vf)]); if (k < n) { const um = u + sp / 2 - lean / 2, vm = (vb + vf) / 2, c = w(um, vm); out.stalls.push([c[0], c[1], p[2] + (vf > vb ? 1 : -1) * Math.PI / 2 + (mode === 2 ? Math.PI / 2 : 0)]) } }
      out.lines.push([...w(s0 - lean, vb), ...w(s0 + n * sp - lean, vb)]) }
    if (p[6]) { const n = Math.max(1, Math.round(L / 22)); for (let k = 0; k < n; k++) { const u = -L / 2 + (k + .5) * L / n; out.lamps.push(w(u, Wd / 2 + .8)); if (Wd > 20) out.lamps.push(w(u, -Wd / 2 - .8)) } }
    return out;
  };
  // brod [cx, cz, úhel, délka, šířka, hloubka]: elipsa s blátem a vodou
  MB.fordE = (f, x, z) => { const ca = Math.cos(f[2]), sa = Math.sin(f[2]), dx = x - f[0], dz = z - f[1], u = (dx * ca + dz * sa) / (f[3] / 2), v = (-dx * sa + dz * ca) / (f[4] / 2); return u * u + v * v };
  // ruční most [x0, z0, x1, z1, výška paluby nad nejvyšším terénem pod mostem (0 = rovně mezi konci), náběh na začátku, náběh na konci, styl]
  MB.BRS = ['Automaticky', 'Betonový', 'Ocelový oblouk', 'Kamenný', 'Dřevěný'];
  MB.rampDef = h => Math.round(Math.max(20, h * 9));
  MB.mbrN = b => [b[0], b[1], b[2], b[3], b[4] || 0, b[5] != null ? b[5] : null, b[6] != null ? b[6] : null, b[7] || 0];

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
  // [12] = vlastnosti střechy {a: sklon ve stupních, r: 1 = hřeben napříč (podél kratší strany), f: 1 = pultová stoupá na druhou stranu}; bez a zůstává dosavadní tvar
  MB.house = function (hs, P, o) {
    o = o || {}; if (MB.area(P) < 0) { const Q = []; for (let i = P.length - 2; i >= 0; i -= 2)Q.push(P[i], P[i + 1]); P = Q }
    let s = 0, mn = 1e9, n = 0; for (let i = 0; i < P.length; i += 2) { const y = hs(P[i], P[i + 1]); s += y; if (y < mn) mn = y; n++ }
    const gm = s / n, mr = MB.minRect(P), sh = Math.max(2, mr.w), rt = o.rt == null ? 2 : o.rt, fl = o.floors || 2, rf = o.rf ? Object.assign({}, o.rf) : null, a = rf && rf.a != null ? rf.a : null;
    let rh = rt === 0 ? 0 : Math.max(1.2, Math.min(4.8, sh * .38)); const ins = rt === 2 ? Math.max(.6, Math.min(4.2, sh * .45)) : 1.3;
    if (a != null && rt === 2) rh = Math.max(.2, Math.tan(a * Math.PI / 180) * ins);
    const wh = o.wh != null ? Math.max(2, Math.min(60, o.wh)) : MB.wallH(fl);
    const out = [o.t || 5, rt, Math.round((mn - 1.5) * 10) / 10, Math.round((gm + wh) * 10) / 10, Math.round(rh * 10) / 10, o.wc != null ? o.wc : MB.WALLC[0], o.rc != null ? o.rc : MB.ROOFC[0], Math.round(ins * 100) / 100, mr.box, P.map(v => Math.round(v * 10) / 10), o.holes || []];
    if (o.pre || rf || o.x) out.push(o.pre || null); if (rf || o.x) { out.push(rf || null); if (rf && a != null && rt !== 2) { const g = MB.roofTris(out, 0); if (g) out[4] = Math.round(g.rise * 10) / 10 } } if (o.x) out.push(o.x);
    return out;
  };
  // výška zdí domu nad průměrným terénem pod ním
  MB.wallOf = (b, hs) => { const P = b[9]; let s = 0, n = 0; for (let i = 0; i < P.length; i += 2) { s += hs(P[i], P[i + 1]); n++ } return b[3] - s / n };
  // ---------------------------------------------------------------- střechy
  MB.RTN = ['Plochá', 'Sedlová', 'Valbová', 'Pultová', 'Stanová'];
  MB.RDEF = [0, 38, 30, 12, 35];   // výchozí sklon ve stupních
  // obdélník domu: osa u podél hřebene (delší strana, s r = 1 kratší), v napříč
  MB.frameOf = function (box, across) { const P4 = [0, 1, 2, 3].map(i => [box[i * 2], box[i * 2 + 1]]); let [A, B, C, D] = P4;
    const long = Math.hypot(B[0] - A[0], B[1] - A[1]) >= Math.hypot(C[0] - B[0], C[1] - B[1]); if (long === !!across)[A, B, C, D] = [B, C, D, A];
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, Wd = Math.hypot(D[0] - A[0], D[1] - A[1]) || 1;
    return { L, Wd, ux: (B[0] - A[0]) / L, uz: (B[1] - A[1]) / L, vx: (D[0] - A[0]) / Wd, vz: (D[1] - A[1]) / Wd, O: [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2] } };
  // skutečný sklon střechy ve stupních (i u domů bez nastaveného sklonu)
  MB.roofPitch = function (b) { const rt = b[1], rf = b[12] || {}; if (!rt) return 0; if (rf.a != null) return rf.a;
    if (rt === 2) return Math.atan2(b[4] || 0, b[7] || 1) * 180 / Math.PI;
    if (rt === 1 && b[8]) { const F = MB.frameOf(b[8], rf.r), rise = Math.min((b[4] || 0) + .6, F.Wd * .45); return Math.atan2(rise, F.Wd / 2) * 180 / Math.PI }
    return MB.RDEF[rt] || 30 };
  // výška hřebene nad zdmi
  MB.roofRise = function (b) { const rt = b[1]; if (!rt) return 0; if (rt === 2) return b[4] || 0; const g = MB.roofTris(b, 0); return g ? g.rise : b[4] || 0 };
  // sedlová, pultová a stanová střecha nad obdélníkem domu: trojúhelníky střechy (R + uv RU) a štítů / zdí (W); souřadnice [x, y, z], y od vršku zdí y1
  MB.roofTris = function (b, y1) {
    const rt = b[1], rf = b[12] || {}, box = b[8]; if (!box || !(rt === 1 || rt === 3 || rt === 4)) return null;
    const F = MB.frameOf(box, rf.r), { L, Wd, ux, uz, vx, vz, O } = F, o = .45, tn = rf.a != null ? Math.tan(Math.max(2, Math.min(70, rf.a)) * Math.PI / 180) : null;
    const pt = (a, c, y) => [O[0] + ux * a + vx * c, y, O[1] + uz * a + vz * c], R = [], RU = [], W = [], uu = (L + 2 * o) / 1.6;
    const quad = (A, U, p, uv) => { for (const k of [0, 1, 2, 0, 2, 3]) { A.push(p[k]); if (U) U.push(uv[k]) } };
    let rise, top;
    if (rt === 1) { rise = tn != null ? Math.max(.3, Math.min(25, tn * Wd / 2)) : Math.min((b[4] || 0) + .6, Wd * .45); const k = rise / (Wd / 2), ye = y1 - o * k, yr = y1 + rise, sl = Math.hypot(Wd / 2 + o, rise + o * k) / 1.6;
      for (const s of [-1, 1]) quad(R, RU, [pt(-L / 2 - o, s * (Wd / 2 + o), ye), pt(L / 2 + o, s * (Wd / 2 + o), ye), pt(L / 2 + o, 0, yr), pt(-L / 2 - o, 0, yr)], [[0, 0], [uu, 0], [uu, sl], [0, sl]]);
      for (const s of [-1, 1]) W.push(pt(s * L / 2, -Wd / 2, y1), pt(s * L / 2, Wd / 2, y1), pt(s * L / 2, 0, yr)); top = yr }
    else if (rt === 3) { rise = Math.max(.2, Math.min(20, (tn != null ? tn : Math.tan(MB.RDEF[3] * Math.PI / 180)) * Wd)); const k = rise / Wd, f = rf.f ? -1 : 1, sl = Math.hypot(Wd + 2 * o, rise + 2 * o * k) / 1.6;
      quad(R, RU, [pt(-L / 2 - o, -f * (Wd / 2 + o), y1 - o * k), pt(L / 2 + o, -f * (Wd / 2 + o), y1 - o * k), pt(L / 2 + o, f * (Wd / 2 + o), y1 + rise + o * k), pt(-L / 2 - o, f * (Wd / 2 + o), y1 + rise + o * k)], [[0, 0], [uu, 0], [uu, sl], [0, sl]]);
      quad(W, null, [pt(-L / 2, f * Wd / 2, y1), pt(L / 2, f * Wd / 2, y1), pt(L / 2, f * Wd / 2, y1 + rise), pt(-L / 2, f * Wd / 2, y1 + rise)]);
      for (const s of [-1, 1]) W.push(pt(s * L / 2, -f * Wd / 2, y1), pt(s * L / 2, f * Wd / 2, y1), pt(s * L / 2, f * Wd / 2, y1 + rise)); top = y1 + rise }
    else { rise = Math.max(.3, Math.min(25, (tn != null ? tn : Math.tan(MB.RDEF[4] * Math.PI / 180)) * Math.min(L, Wd) / 2)); const k = rise / (Math.min(L, Wd) / 2), ye = y1 - o * k, ap = pt(0, 0, y1 + rise);
      const C = [pt(-L / 2 - o, -Wd / 2 - o, ye), pt(L / 2 + o, -Wd / 2 - o, ye), pt(L / 2 + o, Wd / 2 + o, ye), pt(-L / 2 - o, Wd / 2 + o, ye)];
      for (let i = 0; i < 4; i++) { const a = C[i], c = C[(i + 1) % 4], e = Math.hypot(c[0] - a[0], c[2] - a[2]) / 1.6, h = Math.hypot((i % 2 ? L : Wd) / 2 + o, rise + o * k) / 1.6; R.push(a, c, ap); RU.push([0, 0], [e, 0], [e / 2, h]) } top = y1 + rise }
    return { R, RU, W, rise, top, F };
  };
  // tvary půdorysu do obdélníku domu (u, v v rozsahu −1…1)
  MB.SHAPES = { rect: [[-1, -1], [1, -1], [1, 1], [-1, 1]], L: [[-1, -1], [1, -1], [1, 0], [-.15, 0], [-.15, 1], [-1, 1]], T: [[-1, -1], [1, -1], [1, 0], [.3, 0], [.3, 1], [-.3, 1], [-.3, 0], [-1, 0]], U: [[-1, -1], [1, -1], [1, 1], [.4, 1], [.4, -.1], [-.4, -.1], [-.4, 1], [-1, 1]] };
  MB.shapePts = function (box, kind) { const F = MB.frameOf(box, 0), S = MB.SHAPES[kind] || MB.SHAPES.rect, P = []; for (const [u, v] of S) P.push(F.O[0] + F.ux * u * F.L / 2 + F.vx * v * F.Wd / 2, F.O[1] + F.uz * u * F.L / 2 + F.vz * v * F.Wd / 2); return P };
  // předlohy domů: rozměry (délka × hloubka), patra, střecha, barvy; hra k nim přidá balkony, vchody, garáž, komín (b[11])
  MB.PRE = {
    pan: { n: 'Velký činžovní dům', ic: '🏢', L: 30, W: 12.5, fl: 5, rt: 2, wc: 0xf0e6d2, rc: 0xa8432b, d: '5 pater, valbová střecha, balkony, vchod se stříškou' },
    dvg: { n: 'Dvougenerační dům', ic: '🏘', L: 15, W: 10, fl: 2, rt: 1, wc: 0xe8d9b5, rc: 0x8f3a26, d: '2 patra, sedlová střecha, dva vchody, garáž' },
    dom: { n: 'Rodinný domek', ic: '🏡', L: 10, W: 8, fl: 1, rt: 1, wc: 0xf5f1e8, rc: 0x7a3b2e, d: 'přízemí s podkrovím, sedlová střecha, zápraží, komín' } };
  MB.preHouse = function (hs, key, cx, cz, a) {
    const p = MB.PRE[key], ca = Math.cos(a), sa = Math.sin(a), P = [];
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(cx + u * p.L / 2 * ca - v * p.W / 2 * sa, cz + u * p.L / 2 * sa + v * p.W / 2 * ca);
    return MB.house(hs, P, { t: 5, rt: p.rt, floors: p.fl, wc: p.wc, rc: p.rc, pre: key });
  };

  // ---------------------------------------------------------------- data editoru z herního JSONu
  // ---------------------------------------------------------------- voda: řeky, potoky, rybníky / jezera (editor: E.wat, uloženo v D.wat)
  // položka: { t: 'r' řeka | 'p' potok | 'l' rybník, S: body osy po proudu (u rybníka rohy), W: poloviční šířka v bodech, d: hloubka, L: hladina v bodech (spočítá se),
  //            lv + man: hladina rybníka (ruční), n: jméno, P0: původní hustá osa Stěnavy (dokud se nezmění), leg: koryto už je vyryté v terénu (původní rybníky) }
  // koryta: terén = min(původní terén, tvar koryta všech vodních ploch); původní výšky dotčených buněk jsou v D.wb (aby šlo koryto posunout nebo smazat)
  MB.WAT = { r: { n: 'Řeka', ic: '🌊', hw: 6, d: 2.2, fb: .9, bk: 5, col: '#3f86c9' }, p: { n: 'Potok', ic: '💧', hw: 1.5, d: .8, fb: .45, bk: 2.5, col: '#5aa7dd' }, l: { n: 'Rybník / jezero', ic: '🏞', d: 2.5, fb: .25, bk: 4, col: '#3f86c9' } };
  const cum = P => { const s = [0]; for (let i = 1; i < P.length; i++)s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return s };
  const lerpAt = (sA, A, s) => { if (!A || !A.length) return null; if (s <= 0 || sA.length < 2) return A[0]; const n = sA.length; if (s >= sA[n - 1]) return A[n - 1]; let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sA[m] <= s) lo = m; else hi = m } const u = (s - sA[lo]) / ((sA[hi] - sA[lo]) || 1e-9); return A[lo] + (A[hi] - A[lo]) * u };
  // hustá osa řeky / potoka: body po 2 m, poloviční šířka a hladina (z bodů podle délky)
  MB.watDense = function (w) {
    if (w.P0) { const p = w.P0.p, P = []; for (let i = 0; i < p.length; i += 2)P.push([p[i], p[i + 1]]); return { P, hw: w.P0.hw.slice(), lv: w.P0.lv.slice() } }
    if (!w.S || w.S.length < 2) return { P: [], hw: [], lv: null };
    const P = MB.densify(w.S, 2), sS = cum(w.S), sP = cum(P), k = sS[sS.length - 1] / (sP[sP.length - 1] || 1), W = w.W && w.W.length === w.S.length ? w.W : w.S.map(() => (MB.WAT[w.t] || MB.WAT.r).hw);
    return { P, hw: sP.map(s => lerpAt(sS, W, s * k)), lv: w.L && w.L.length === w.S.length ? sP.map(s => lerpAt(sS, w.L, s * k)) : null };
  };
  // směr toku od vyššího konce k nižšímu (při kreslení): otočí body, když začátek leží níž než konec
  MB.watOrient = function (D, w) { if (w.t === 'l' || !w.S || w.S.length < 2) return false; const hs = MB.terrain(D), P = MB.densify(w.S, 2), n = P.length, k = Math.max(1, Math.min(4, n >> 2)); let a = 0, b = 0;
    for (let i = 0; i < k; i++) { a += hs(P[i][0], P[i][1]); b += hs(P[n - 1 - i][0], P[n - 1 - i][1]) } if (a / k >= b / k - .5) return false; w.S.reverse(); if (w.W) w.W.reverse(); if (w.L) w.L.reverse(); return true };
  // první úprava původní vody: Stěnava si nechá původní průběh hladiny jako vodítko, původní rybník se začne tvarovat jako nový
  MB.watTouch = function (w) { if (w.P0) { w.R0 = { p: w.P0.p, lv: w.P0.lv }; delete w.P0 } if (w.leg) delete w.leg };
  MB.watLen = w => w.P0 ? MB.watDense(w).P.length * 2 : MB.len(w.S || []);
  // původní výšky buněk pod koryty (skrytá mapa D._wb, ukládá se jako D.wb = {i, h})
  MB.wbMap = function (D) { if (D._wb) return D._wb; const m = new Map(), w = D.wb; if (w && w.i) for (let q = 0; q < w.i.length; q++)m.set(w.i[q], w.h[q]); hidden(D, '_wb', m); return m };
  const sampler = (g, f) => (x, z) => { const nx = g.nx, nz = g.nz; let fx = (x - g.x0) / g.cell, fz = (z - g.z0) / g.cell; fx = fx < 0 ? 0 : fx > nx - 1.001 ? nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > nz - 1.001 ? nz - 1.001 : fz;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * nx + i; return (f[k] * (1 - tx) + f[k + 1] * tx) * (1 - tz) + (f[k + nx] * (1 - tx) + f[k + nx + 1] * tx) * tz };
  const segNear = (P) => { const H = new Map(), C = 12, key = (a, b) => (a + 4096) * 8192 + b + 4096; for (let i = 0; i < P.length - 1; i++) { const x0 = Math.min(P[i][0], P[i + 1][0]), x1 = Math.max(P[i][0], P[i + 1][0]), z0 = Math.min(P[i][1], P[i + 1][1]), z1 = Math.max(P[i][1], P[i + 1][1]);
      for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++)for (let b = Math.floor(z0 / C); b <= Math.floor(z1 / C); b++) { const k = key(a, b); let l = H.get(k); if (!l) H.set(k, l = []); l.push(i) } }
    return (x, z, R) => { let bd = 1e9, bi = -1, bt = 0; const r = Math.ceil(R / C); const a0 = Math.floor(x / C), b0 = Math.floor(z / C);
      for (let a = a0 - r; a <= a0 + r; a++)for (let b = b0 - r; b <= b0 + r; b++) { const l = H.get(key(a, b)); if (l) for (const i of l) { const ax = P[i][0], az = P[i][1], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, L2 = dx * dx + dz * dz || 1e-9; let t = ((x - ax) * dx + (z - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < bd) { bd = d; bi = i; bt = t } } }
      return [bd, bi, bt] } };
  // tvar koryta jedné vodní plochy: mapa index buňky → výška dna/břehu; wr = zapsat hladinu do položky (L / lv)
  MB.watTargets = function (D, w, hsB, wr) {
    const g = D.hgrid, cs = g.cell, nx = g.nx, nz = g.nz, T = MB.WAT[w.t] || MB.WAT.r, out = new Map(); if (w.P0 || w.leg) return out;
    const put = (i, j, v) => { if (i < 0 || j < 0 || i >= nx || j >= nz) return; const k = j * nx + i, c = out.get(k); if (c == null || v < c) out.set(k, v) };
    const d = Math.max(.2, w.d != null ? w.d : T.d);
    if (w.t === 'l') { const S = w.S; if (!S || S.length < 3) return out; const F = S.flat(); let mn = 1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let q = 0; q < S.length; q++) { const a = S[q], b = S[(q + 1) % S.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t <= L; t += 2) { const u = t / (L || 1); mn = Math.min(mn, hsB(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)) } x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[1]); z1 = Math.max(z1, a[1]) }
      const lv = w.man && w.lv != null ? w.lv : mn - T.fb; if (wr) w.lv = Math.round(lv * 100) / 100; const bk = T.bk, ed = (x, z) => { let e = 1e9; for (let q = 0; q < S.length; q++) { const a = S[q], b = S[(q + 1) % S.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; e = Math.min(e, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)) } return e };
      for (let j = Math.floor((z0 - bk - cs - g.z0) / cs); j <= Math.ceil((z1 + bk + cs - g.z0) / cs); j++)for (let i = Math.floor((x0 - bk - cs - g.x0) / cs); i <= Math.ceil((x1 + bk + cs - g.x0) / cs); i++) { const x = g.x0 + i * cs, z = g.z0 + j * cs, e = ed(x, z);
        if (MB.inPoly(x, z, F)) put(i, j, lv - .25 - (d - .25) * sm(e / Math.max(5, cs * 1.3)));
        else if (e < cs * .55 + bk && hsB(x, z) - lv < 3) put(i, j, lv - .2 + Math.max(0, e - cs * .55) / bk * 1.4) }
      return out }
    // řeka / potok: hladina z nižšího břehu (vyhlazená), po proudu nikdy nestoupá; dno = hladina − hloubka
    const dn = MB.watDense(Object.assign({}, w, { L: null })), P = dn.P, n = P.length; if (n < 2) return out;
    const bank = P.map((p, i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], tx = c[0] - a[0], tz = c[1] - a[1], l = Math.hypot(tx, tz) || 1, nxv = -tz / l, nzv = tx / l, r = Math.max(dn.hw[i], cs * .75) + T.bk * .6 + 2;
      return Math.min(hsB(p[0] + nxv * r, p[1] + nzv * r), hsB(p[0] - nxv * r, p[1] - nzv * r)) });
    const bm = bank.map((v, i) => { let m = v; for (let k = Math.max(0, i - 3); k <= Math.min(n - 1, i + 3); k++)m = Math.min(m, bank[k]); return m }), bs = bm.map((v, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - 5); k <= Math.min(n - 1, i + 5); k++) { s += bm[k]; c++ } return s / c });
    // upravená Stěnava: hladina z původního průběhu (R0), kde je osa do 60 m od původní
    let ref = null; if (w.R0 && w.R0.p) { const RP = []; for (let i = 0; i < w.R0.p.length; i += 2)RP.push([w.R0.p[i], w.R0.p[i + 1]]); ref = segNear(RP) }
    const lv = new Float64Array(n); for (let i = 0; i < n; i++) { let v = bs[i] - T.fb; if (ref) { const [dd, si, st] = ref(P[i][0], P[i][1], 60); if (si >= 0 && dd < 60) v = w.R0.lv[si] + (w.R0.lv[si + 1] - w.R0.lv[si]) * st }
      if (i) v = Math.min(v, lv[i - 1]); lv[i] = Math.max(v, bs[i] - T.fb - 4) }   // proti proudu do kopce: koryto nejvýš o 4 m hlubší
    if (wr) { const sS = cum(w.S), sP = cum(P), k = (sP[n - 1] || 1) / (sS[sS.length - 1] || 1); w.L = sS.map(s => { const t = s * k; let i = 0; while (i < n - 1 && sP[i + 1] < t) i++; return Math.round(lv[Math.min(n - 1, i)] * 100) / 100 }) }
    const near = segNear(P); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, R = 0; for (let i = 0; i < n; i++) { x0 = Math.min(x0, P[i][0]); x1 = Math.max(x1, P[i][0]); z0 = Math.min(z0, P[i][1]); z1 = Math.max(z1, P[i][1]); R = Math.max(R, Math.max(dn.hw[i], cs * .75) + T.bk) }
    for (let j = Math.floor((z0 - R - g.z0) / cs); j <= Math.ceil((z1 + R - g.z0) / cs); j++)for (let i = Math.floor((x0 - R - g.x0) / cs); i <= Math.ceil((x1 + R - g.x0) / cs); i++) { const x = g.x0 + i * cs, z = g.z0 + j * cs, [da, si, st] = near(x, z, R); if (si < 0) continue;
      const hw = dn.hw[si] + (dn.hw[si + 1] - dn.hw[si]) * st, hwc = Math.max(hw, cs * .75), L = lv[si] + (lv[si + 1] - lv[si]) * st, bed = L - d; if (da > hwc + T.bk) continue;
      if (da > hwc * .55 && hsB(x, z) - L > T.fb + 2.5) continue;   // strmý svah (soutěska): mimo střed koryta se kopec nekope
      put(i, j, da <= hwc * .55 ? bed : da <= hwc ? bed + (L - .2 - bed) * sm((da - hwc * .55) / (hwc * .45)) : L - .2 + (da - hwc) / T.bk * (T.fb + .5)) }
    return out };
  // změna vody: olds = položky před změnou, news = po změně (nebo nové). Přepočítá terén v jejich okolí z původních výšek a všech koryt.
  // Vrátí rozdíl terénu {idx, b, a, bb} (neaplikuje ho), nové položky dostanou hladinu (L / lv).
  MB.watApply = function (D, wat, olds, news) {
    const g = D.hgrid, f = MB.hf(D), wb = MB.wbMap(D), fb = f.slice(); for (const [k, h] of wb) fb[k] = h; const hsB = sampler(g, fb), reg = new Set();
    for (const w of olds) if (w) for (const k of MB.watTargets(D, w, hsB, false).keys()) reg.add(k);
    for (const w of news) if (w) for (const k of MB.watTargets(D, w, hsB, true).keys()) reg.add(k);
    const out = { idx: [], b: [], a: [], bb: [1e9, 1e9, -1e9, -1e9] }; if (!reg.size) return out;
    const T = new Map(); for (const w of wat) { if (!w || w.P0 || w.leg) continue; for (const [k, v] of MB.watTargets(D, w, hsB, false)) { if (!reg.has(k)) continue; const c = T.get(k); if (c == null || v < c) T.set(k, v) } }
    for (const k of reg) { if (!wb.has(k)) wb.set(k, f[k]); const base = wb.get(k), t = T.get(k), v = Math.round((t != null && t < base ? t : base) * 10) / 10; if (Math.abs(v - f[k]) < .05) continue;
      out.idx.push(k); out.b.push(f[k]); out.a.push(v); const x = g.x0 + (k % g.nx) * g.cell, z = g.z0 + Math.floor(k / g.nx) * g.cell; out.bb[0] = Math.min(out.bb[0], x); out.bb[1] = Math.min(out.bb[1], z); out.bb[2] = Math.max(out.bb[2], x); out.bb[3] = Math.max(out.bb[3], z) }
    return out };
  // řeky pro výpočet mostů a pro hru: [{t, P, hw, lv}]
  MB.watRivers = function (D, E) {
    if (E && E.wat) return E.wat.filter(w => w.t !== 'l').map(w => { const dn = MB.watDense(w); if (!dn.lv) { const hs = MB.terrain(D), T = MB.WAT[w.t] || MB.WAT.r; dn.lv = dn.P.map(p => hs(p[0], p[1]) + (w.d || T.d) - .2) } return Object.assign(dn, { t: w.t, n: w.n }) }).filter(r => r.P.length > 1);
    const L = D.rivers || (D.river ? [D.river] : []); return L.map(r => { const P = []; for (let i = 0; i < r.p.length; i += 2)P.push([r.p[i], r.p[i + 1]]); return { t: r.t || 'r', P, hw: r.hw, lv: r.lv } }) };
  // závodní trasy z editoru (nástroj 🏁): { id, n název, t 's' sprint | 'o' okruh, l kola, w poloměr brány, P [[x, z], …] }
  // sprint: P[0] start, poslední bod cíl; okruh: P[0] start i cíl, trasa se vrací na start
  // ---- síť silnic pro závodní trasy (editor mapy /mapa): křižovatky, napojené konce, nejkratší cesta po silnicích (A*) ----
  // lines = [{P:[[x,z],…] hustá osa po ~2 m, hw: polovina šířky}] → graf {N:[{x,z,adj:[[hrana,soused,délka]]}], Ed:[{a,b,P,cum,len}], eg: mřížka úseků}
  const RGC = 25, RGO = 1e5, rgk = (i, j) => (i + 4000) * 8192 + (j + 4000);
  const rgAt = (E, s) => { const c = E.cum, P = E.P; s = Math.max(0, Math.min(E.len, s)); let lo = 0, hi = c.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m } const f = (s - c[lo]) / ((c[hi] - c[lo]) || 1e-9); return [P[lo][0] + (P[hi][0] - P[lo][0]) * f, P[lo][1] + (P[hi][1] - P[lo][1]) * f] };
  MB.rgBuild = function (lines, blk, open) {
    const gAdd = (m, x0, z0, x1, z1, v) => { for (let i = Math.floor(x0 / RGC); i <= Math.floor(x1 / RGC); i++) for (let j = Math.floor(z0 / RGC); j <= Math.floor(z1 / RGC); j++) { const k = rgk(i, j); let a = m.get(k); if (!a) m.set(k, a = []); a.push(v) } };
    const L = lines.filter(l => l && l.P && l.P.length >= 2), sg = new Map();
    L.forEach((l, li) => { const P = l.P; for (let s = 0; s < P.length - 1; s++) { const a = P[s], b = P[s + 1]; gAdd(sg, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), li * RGO + s) } });
    const PT = [], pt = p => (PT.push([p[0], p[1]]), PT.length - 1);
    const SP = L.map(l => [{ u: 0, k: pt(l.P[0]) }, { u: l.P.length - 1, k: pt(l.P[l.P.length - 1]) }]), CON = [];
    // 1) křížení dvou čar (bod se zapíše jen v buňce, kde leží, ať není dvakrát)
    for (const [ck, arr] of sg) { const ci = Math.floor(ck / 8192) - 4000, cj = ck % 8192 - 4000;
      for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) { const la = Math.floor(arr[i] / RGO), lb = Math.floor(arr[j] / RGO); if (la === lb) continue;
        const sa = arr[i] - la * RGO, sb = arr[j] - lb * RGO, p = L[la].P[sa], p2 = L[la].P[sa + 1], q = L[lb].P[sb], q2 = L[lb].P[sb + 1];
        const rx = p2[0] - p[0], rz = p2[1] - p[1], sx = q2[0] - q[0], sz = q2[1] - q[1], den = rx * sz - rz * sx; if (Math.abs(den) < 1e-9) continue;
        const qx = q[0] - p[0], qz = q[1] - p[1], t = (qx * sz - qz * sx) / den, u = (qx * rz - qz * rx) / den; if (t < -1e-6 || t > 1 + 1e-6 || u < -1e-6 || u > 1 + 1e-6) continue;
        const X = [p[0] + rx * t, p[1] + rz * t]; if (Math.floor(X[0] / RGC) !== ci || Math.floor(X[1] / RGC) !== cj) continue;
        const k = pt(X); SP[la].push({ u: sa + Math.max(0, Math.min(1, t)), k }); SP[lb].push({ u: sb + Math.max(0, Math.min(1, u)), k }) } }
    // 2) konec čáry u jiné čáry (T-křižovatka, napojení u okraje silnice)
    L.forEach((l, li) => { for (const e of [0, 1]) { const ei = e ? l.P.length - 1 : 0, E = l.P[ei]; let best = null;
      for (let i = Math.floor((E[0] - 12) / RGC); i <= Math.floor((E[0] + 12) / RGC); i++) for (let j = Math.floor((E[1] - 12) / RGC); j <= Math.floor((E[1] + 12) / RGC); j++) { const arr = sg.get(rgk(i, j)); if (!arr) continue;
        for (const v of arr) { const lb = Math.floor(v / RGO), sb = v - lb * RGO; if (lb === li && Math.abs(sb - ei) < 6) continue;
          const a = L[lb].P[sb], b = L[lb].P[sb + 1], dx = b[0] - a[0], dz = b[1] - a[1], ll = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((E[0] - a[0]) * dx + (E[1] - a[1]) * dz) / ll)), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(E[0] - px, E[1] - pz);
          if (d < Math.min(12, Math.max(4.5, (L[lb].hw || 3) + 6)) && (!best || d < best.d)) best = { d, lb, u: sb + t, x: px, z: pz } } }
      if (best) { const k = pt([best.x, best.z]); SP[best.lb].push({ u: best.u, k }); CON.push([SP[li][e].k, k]) } } });
    // 3) body blíž než 1,5 m = jeden uzel
    const par = PT.map((_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i }, pg = new Map();
    PT.forEach((p, i) => { const ci = Math.floor(p[0] / 2), cj = Math.floor(p[1] / 2); for (let a = ci - 1; a <= ci + 1; a++) for (let b = cj - 1; b <= cj + 1; b++) { const arr = pg.get(rgk(a, b)); if (arr) for (const k of arr) if (Math.hypot(PT[k][0] - p[0], PT[k][1] - p[1]) < 1.5) par[find(k)] = find(i) }
      const kk = rgk(ci, cj); let arr = pg.get(kk); if (!arr) pg.set(kk, arr = []); arr.push(i) });
    const N = [], nid = new Map(), node = k => { const r = find(k); let n = nid.get(r); if (n == null) { n = N.length; nid.set(r, n); N.push({ x: PT[r][0], z: PT[r][1], adj: [] }) } return n };
    const Ed = [], eg = new Map();
    const edge = (a, b, P) => { const cum = [0]; for (let i = 1; i < P.length; i++)cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = cum[cum.length - 1]; if (len < .05 || N[a].adj.some(q => q[1] === b && Math.abs(q[2] - len) < 1.5)) return;   // dvě čáry přes sebe = jedna hrana
      const ei = Ed.length; Ed.push({ a, b, P, cum, len }); N[a].adj.push([ei, b, len]); N[b].adj.push([ei, a, len]);
      for (let k = 0; k < P.length - 1; k++)gAdd(eg, Math.min(P[k][0], P[k + 1][0]), Math.min(P[k][1], P[k + 1][1]), Math.max(P[k][0], P[k + 1][0]), Math.max(P[k][1], P[k + 1][1]), ei * RGO + k) };
    L.forEach((l, li) => { const P = l.P, S = SP[li].sort((p, q) => p.u - q.u);
      for (let s = 0; s < S.length - 1; s++) { const A = S[s], B = S[s + 1]; if (B.u - A.u < 1e-6) continue; const na = node(A.k), nb = node(B.k);
        const Q = [[N[na].x, N[na].z]]; for (let i = Math.floor(A.u) + 1; i < B.u - 1e-6; i++)Q.push([P[i][0], P[i][1]]); Q.push([N[nb].x, N[nb].z]);
        if (na === nb) { if (Q.length < 3) continue; const m = Q.length >> 1, nm = N.length; N.push({ x: Q[m][0], z: Q[m][1], adj: [] }); edge(na, nm, Q.slice(0, m + 1)); edge(nm, nb, Q.slice(m)); continue }   // smyčka: uzel uprostřed
        edge(na, nb, Q) } });
    for (const [k1, k2] of CON) { const a = node(k1), b = node(k2); if (a !== b) edge(a, b, [[N[a].x, N[a].z], [N[b].x, N[b].z]]) }
    const BK = (blk || []).filter(b => b && b.length >= 6).map(b => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < b.length; i += 2) { x0 = Math.min(x0, b[i]); x1 = Math.max(x1, b[i]); z0 = Math.min(z0, b[i + 1]); z1 = Math.max(z1, b[i + 1]) } return { b, x0, x1, z0, z1 } });
    const segX = (ax, az, bx, bz, cx, cz, dx, dz) => { const d1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), d2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax), d3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx), d4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx); return d1 * d2 < 0 && d3 * d4 < 0 };
    const viaHouse = (a, b) => BK.some(o => { if (Math.max(a.x, b.x) < o.x0 || Math.min(a.x, b.x) > o.x1 || Math.max(a.z, b.z) < o.z0 || Math.min(a.z, b.z) > o.z1) return false; const q = o.b, n = q.length;
      for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; if (segX(a.x, a.z, b.x, b.z, q[i], q[i + 1], q[j], q[j + 1])) return true } return false });
    // 3b) malá náměstí (open = obrysy [x,z,x,z,…], do 70 m): slepé konce silnic u okraje se propojí napříč, když mezi nimi nestojí dům
    //     (velké náměstí s parkem uprostřed se nepropojuje – kolem vede silnice)
    for (const A of open || []) { if (!A || A.length < 6) continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < A.length; i += 2) { x0 = Math.min(x0, A[i]); x1 = Math.max(x1, A[i]); z0 = Math.min(z0, A[i + 1]); z1 = Math.max(z1, A[i + 1]) }
      if (Math.hypot(x1 - x0, z1 - z0) > 70) continue;
      const inP = (x, z) => { let c = false; for (let i = 0, j = A.length - 2; i < A.length; j = i, i += 2) { if ((A[i + 1] > z) !== (A[j + 1] > z) && x < (A[j] - A[i]) * (z - A[i + 1]) / (A[j + 1] - A[i + 1]) + A[i]) c = !c } return c };
      const dP = (x, z) => { let m = 1e9; for (let i = 0, j = A.length - 2; i < A.length; j = i, i += 2) { const ax = A[j], az = A[j + 1], dx = A[i] - ax, dz = A[i + 1] - az, ll = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / ll)); m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t)) } return m };
      const M = []; N.forEach((n, i) => { if (n.x < x0 - 10 || n.x > x1 + 10 || n.z < z0 - 10 || n.z > z1 + 10 || new Set(n.adj.map(q => q[1])).size !== 1) return; if (inP(n.x, n.z) || dP(n.x, n.z) < 10) M.push(i) }); if (M.length > 12) continue;
      for (let a = 0; a < M.length; a++) for (let b = a + 1; b < M.length; b++) { const i = M[a], j = M[b]; if (N[i].adj.some(q => q[1] === j) || viaHouse(N[i], N[j])) continue; edge(i, j, [[N[i].x, N[i].z], [N[j].x, N[j].z]]) } }
    // 4) slepé konce u jiné silnice (mezera u křižovatky nebo náměstí, kus cesty kousek vedle): spojit s nejbližším uzlem do 22 m,
    //    když se k němu po síti nedá dojet zhruba stejně krátce a spojnice nevede přes dům (blk = obrysy domů [x,z,x,z,…])
    const ng = new Map(); N.forEach((n, i) => { const k = rgk(Math.floor(n.x / RGC), Math.floor(n.z / RGC)); let a = ng.get(k); if (!a) ng.set(k, a = []); a.push(i) });
    const reach = (s, t, lim) => { const dist = new Map([[s, 0]]), Q = [[0, s]]; while (Q.length) { let bi = 0; for (let i = 1; i < Q.length; i++)if (Q[i][0] < Q[bi][0]) bi = i; const [c, n] = Q.splice(bi, 1)[0]; if (n === t) return true; if (c > dist.get(n)) continue;
        for (const [, to, w] of N[n].adj) { const cc = c + w; if (cc <= lim && cc < (dist.has(to) ? dist.get(to) : Infinity)) { dist.set(to, cc); Q.push([cc, to]) } } } return false };
    const EP = new Set(); SP.forEach(S => { EP.add(find(S[0].k)); EP.add(find(S[S.length - 1].k)) });   // uzly na koncích čar (ne křížení uprostřed)
    const dead = []; for (const [r, n] of nid) if (EP.has(r) && N[n].adj.length <= 2) dead.push(n);
    const outD = i => N[i].adj.map(([ei]) => { const E = Ed[ei], q = E.a === i ? rgAt(E, Math.min(6, E.len)) : rgAt(E, Math.max(0, E.len - 6)), dx = N[i].x - q[0], dz = N[i].z - q[1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l] });
    for (const i of dead) { const n = N[i], ci = Math.floor(n.x / RGC), cj = Math.floor(n.z / RGC), C = [], od = outD(i);
      for (let a = ci - 2; a <= ci + 2; a++) for (let b = cj - 2; b <= cj + 2; b++) { const arr = ng.get(rgk(a, b)); if (arr) for (const m of arr) { const dx = N[m].x - n.x, dz = N[m].z - n.z, d = Math.hypot(dx, dz);
        if (m === i || d >= 35) continue; if (d >= 22 && !od.some(o => (o[0] * dx + o[1] * dz) / d > .9)) continue;   // dál než 22 m jen ve směru silnice (pokračování za mezerou)
        C.push([d, m, od.some(o => (o[0] * dx + o[1] * dz) / d > .9)]) } }
      C.sort((p, q) => p[0] - q[0]); const deg1 = new Set(N[i].adj.map(a => a[1])).size === 1;
      for (const [d, m, al] of C.slice(0, 6)) { if (!al && !deg1) continue; if (reach(i, m, 3 * d + 40) || viaHouse(n, N[m])) continue; edge(i, m, [[n.x, n.z], [N[m].x, N[m].z]]); break } }
    return { N, Ed, eg };
  };
  // nejbližší místo na síti do R metrů: {e: hrana, k: úsek, x, z, d: vzdálenost, s: metry od začátku hrany}
  MB.rgSnap = function (G, x, z, R) { let best = null;
    for (let i = Math.floor((x - R) / RGC); i <= Math.floor((x + R) / RGC); i++) for (let j = Math.floor((z - R) / RGC); j <= Math.floor((z + R) / RGC); j++) { const arr = G.eg.get(rgk(i, j)); if (!arr) continue;
      for (const v of arr) { const e = Math.floor(v / RGO), k = v - e * RGO, P = G.Ed[e].P, a = P[k], b = P[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], ll = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / ll)), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz);
        if (d <= R && (!best || d < best.d)) best = { e, k, t, x: px, z: pz, d } } }
    if (best) { const c = G.Ed[best.e].cum; best.s = c[best.k] + best.t * (c[best.k + 1] - c[best.k]) } return best };
  const rgSlice = (E, s1, s2) => { if (s1 > s2) return rgSlice(E, s2, s1).reverse(); const o = [rgAt(E, s1)]; for (let i = 0; i < E.P.length; i++)if (E.cum[i] > s1 + 1e-6 && E.cum[i] < s2 - 1e-6) o.push(E.P[i].slice()); o.push(rgAt(E, s2)); return o };
  // nejkratší cesta po síti z místa A do místa B (výsledky MB.rgSnap) → {P: [[x,z],…], L: délka} nebo null
  MB.rgRoute = function (G, A, B) {
    const EA = G.Ed[A.e], EB = G.Ed[B.e], h = n => Math.hypot(G.N[n].x - B.x, G.N[n].z - B.z), g = new Map(), from = new Map(), H = [];
    const push = (f, n, c) => { H.push([f, n, c]); let i = H.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p } };
    const pop = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m } } return top };
    const seed = (n, c, s) => { if (c < (g.has(n) ? g.get(n) : Infinity)) { g.set(n, c); from.set(n, [-1, A.e, s]); push(c + h(n), n, c) } };
    seed(EA.a, A.s, 0); seed(EA.b, EA.len - A.s, EA.len);
    let best = Infinity, end = null; if (A.e === B.e) { best = Math.abs(A.s - B.s); end = 'd' }
    while (H.length) { const [f, n, c] = pop(); if (f >= best) break; if (c > g.get(n)) continue;
      if (n === EB.a && c + B.s < best) { best = c + B.s; end = [n, 0] } if (n === EB.b && c + EB.len - B.s < best) { best = c + EB.len - B.s; end = [n, EB.len] }
      for (const [ei, to, w] of G.N[n].adj) { const cc = c + w; if (cc < (g.has(to) ? g.get(to) : Infinity)) { g.set(to, cc); from.set(to, [n, ei]); push(cc + h(to), to, cc) } } }
    if (!end) return null; if (end === 'd') return { P: rgSlice(EA, A.s, B.s), L: best };
    const seq = []; let n = end[0]; for (let guard = 0; guard < 1e6; guard++) { const fr = from.get(n); seq.push([n, fr]); if (fr[0] === -1) break; n = fr[0] }
    seq.reverse(); const out = [], add = Q => { for (const p of Q) { const l = out[out.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > .05) out.push(p) } };
    add(rgSlice(EA, A.s, seq[0][1][2]));
    for (let i = 1; i < seq.length; i++) { const [nn, [pv, ei]] = seq[i], E = G.Ed[ei]; add(E.a === pv && E.b === nn ? E.P : E.P.slice().reverse()) }
    add(rgSlice(EB, end[1], B.s)); return { P: out, L: best };
  };
  // jeden úsek trasy mezi body a, b: po síti (road), nebo rovně, když bod není u silnice nebo cesta nevede
  MB.rgLeg = function (G, a, b, R) { R = R || 45; const st = { P: [[a[0], a[1]], [b[0], b[1]]], road: false }; if (!G) return st;
    const A = MB.rgSnap(G, a[0], a[1], R), B = MB.rgSnap(G, b[0], b[1], R); if (!A || !B) return st;
    const r = MB.rgRoute(G, A, B); if (!r || r.P.length < 2) return st; const P = r.P;
    if (A.d > .5) P.unshift([a[0], a[1]]); else P[0] = [a[0], a[1]]; if (B.d > .5) P.push([b[0], b[1]]); else P[P.length - 1] = [b[0], b[1]];
    return { P, road: true } };
  MB.rgLen = P => { let s = 0; for (let i = 1; i < P.length; i++)s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s };
  // závodní trasy z editoru → herní JSON: P = [[x,z],…] (třetí prvek 1 = průjezdní bod bez brány), R = osa každého úseku po silnicích [x,z,x,z,…] (rte(r) = úseky z editoru)
  MB.racesOut = function (A, rte) {
    const cl = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d }, r1 = v => Math.round(v * 10) / 10;
    return (A || []).map(r => { if (!r || !Array.isArray(r.P)) return null; const ok = r.P.every(p => p && isFinite(p[0]) && isFinite(p[1]));
      const P = r.P.filter(p => p && isFinite(p[0]) && isFinite(p[1])).map(p => p[2] ? [r1(p[0]), r1(p[1]), 1] : [r1(p[0]), r1(p[1])]);
      const t = r.t === 'o' ? 'o' : 's'; if (P.length < (t === 'o' ? 3 : 2)) return null; P[0] = P[0].slice(0, 2); if (t === 's') P[P.length - 1] = P[P.length - 1].slice(0, 2);
      const o = { id: String(r.id || Math.random().toString(36).slice(2, 8)).replace(/[^a-z0-9]/gi, '').slice(0, 12) || 'r', n: String(r.n || 'Trasa').slice(0, 40), t, l: Math.round(cl(r.l, 1, 20, 2)), w: Math.round(cl(r.w, 6, 30, 14) * 10) / 10, P };
      if (Array.isArray(r.E) && isFinite(r.E[0]) && isFinite(r.E[1])) o.E = [r1(r.E[0]), r1(r.E[1])];   // místo vstupu do závodu (kruh, kde se zastaví a dá Start); bez něj = start
      if (r.fr) o.fr = 1;
      else if (ok && typeof rte === 'function') { try { const L = rte(r), n = t === 'o' ? P.length : P.length - 1;
        if (L && L.length === n) o.R = L.map(l => { const Q = l.road && l.P.length > 2 ? MB.dp(l.P, .3) : [l.P[0], l.P[l.P.length - 1]]; const f = []; for (const p of Q) f.push(r1(p[0]), r1(p[1])); return f }) } catch (e) { } }
      return o }).filter(Boolean) };
  MB.raceLen = function (r) { if (Array.isArray(r.R) && r.R.length) { let L = 0; for (const f of r.R) for (let i = 2; i + 1 < f.length; i += 2)L += Math.hypot(f[i] - f[i - 2], f[i + 1] - f[i - 1]); return L }
    const P = r.P || []; let L = 0; for (let i = 1; i < P.length; i++)L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (r.t === 'o' && P.length > 2) L += Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]); return L };
  MB.toEdit = function (D) {
    const E = { roads: [], houses: D.b, objs: [], mbr: (D.mbr || []).map(MB.mbrN), farm: [], park: (D.park || []).map(p => p.slice(0, 7)), fen: D.fen ? D.fen.map(f => [f[0], f[1], f[2].slice()]) : MB.defFen(D), ford: (D.ford || []).map(f => f.slice(0, 6)), pnt: MB.pntDecode(D), bld: (D.bld || []).map(b => b.slice(0, 6).concat([Object.assign({}, b[6] || {})])), races: (D.races || []).map(r => JSON.parse(JSON.stringify(r))), sqa: (D.sqa || []).map(a => ({ t: a.t, h: a.h || 0, S: (a.S || []).map(p => p.slice(0, 2)) })), sqOld: D.sqOld ? 1 : 0 };
    for (const f of D.farm || []) { const P = []; for (let i = 0; i < f[1].length; i += 3)P.push([f[1][i], f[1][i + 1]]); if (P.length < 2) continue;
      const fo = f[3] && typeof f[3] === 'object' ? { o: Object.assign({}, f[3]) } : {};   // nastavení cesty z editoru (šířka, tráva, koleje, hrboly, louže, bláto)
      if (f[2] && f[2].length >= 4) { const S = []; for (let i = 0; i < f[2].length; i += 2)S.push([f[2][i], f[2][i + 1]]); E.farm.push(Object.assign({ t: f[0], S }, fo)) } else E.farm.push(Object.assign({ t: f[0], S: MB.dp(P, .3), P0: P }, fo)) }
    for (const r of D.roads) {
      const P = []; for (let i = 0; i < r[3].length; i += 3)P.push([r[3][i], r[3][i + 1]]);
      let S; if (r[8] && r[8].length >= 4) { S = []; for (let i = 0; i < r[8].length; i += 2)S.push([r[8][i], r[8][i + 1]]) } else S = MB.dp(P, .3);
      let cls = r[7]; if (!cls) { if (r[1]) cls = 1; else { const hw = (r[5] && r[5].length ? r[5].slice().sort((a, b) => a - b)[r[5].length >> 1] : r[0] / 2); cls = 2 * hw >= 5.2 ? 2 : 3 } }
      const e = { cls, sw: !!r[2], S, z19: r[4] === 2 }; if (r[9] && typeof r[9] === 'object') e.bv = JSON.parse(JSON.stringify(r[9])); E.roads.push(e);
    }
    for (const o of D.obj || []) E.objs.push(o.slice());
    for (const t of D.t || []) E.objs.push(['tree', t[0], t[1], 0, 1]);
    // voda: z D.wat, jinak ze starých dat (Stěnava = D.river, rybníky = D.w druhu 0; jejich koryta už jsou vyrytá v terénu)
    if (D.wat) E.wat = JSON.parse(JSON.stringify(D.wat));
    else { E.wat = []; const R = D.river;
      if (R && R.p && R.p.length >= 4) { const P = []; for (let i = 0; i < R.p.length; i += 2)P.push([R.p[i], R.p[i + 1]]); const S = MB.dp(P, 1.5), idx = S.map(q => P.indexOf(q));
        E.wat.push({ t: 'r', n: 'Stěnava', S: S.map(q => q.slice()), W: idx.map(i => R.hw[i]), d: 1.9, L: idx.map(i => R.lv[i]), P0: { p: R.p.slice(), hw: R.hw.slice(), lv: R.lv.slice() } }) }
      for (const w of D.w || []) if (w[0] === 0 && w[1].length >= 6) { const S = []; for (let i = 0; i < w[1].length; i += 2)S.push([w[1][i], w[1][i + 1]]); E.wat.push({ t: 'l', S, d: 2, lv: w[2][0], man: true, leg: 1 }) } }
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
  // jádro výpočtu (bez zápisu do D): osy a šířky silnic, polňačky, výškový profil, mosty, roviny parkovišť.
  // opt.area = [x0, z0, x1, z1] spočítá jen cesty v okolí (3D náhled v editoru)
  function core(D, E, opt, log) {
    opt = opt || {}; log = log || (() => { }); const hs = MB.terrain(D), AR = opt.area;
    const inA = P => { if (!AR) return true; for (const p of P) if (p[0] > AR[0] && p[0] < AR[2] && p[1] > AR[1] && p[1] < AR[3]) return true; return false };
    // 1) osy po 2 m, šířky podle třídy, u zdí zúžit
    const WI = MB.wallIndex(E.houses), conflicts = [], R = [];
    for (const [ri, e] of E.roads.entries()) {
      if (!e.S || e.S.length < 2 || MB.len(e.S) < 1) continue;
      const P = MB.densify(e.S, 2); if (!inA(P)) continue; const bv = e.bv, hw0 = MB.rhw(e), sw0 = e.sw ? MB.rsw(e) : 0, n = P.length;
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
    // 2) polňačky (z editoru; neupravené si drží původní hustou osu) a cesty v zahradě
    const F = []; (E.farm || []).forEach((e, fi) => { if (!e.S || e.S.length < 2) return; const P = e.P0 ? e.P0.map(p => [p[0], p[1]]) : MB.densify(e.S, 2); if (P.length < 2 || !inA(P)) return; F.push({ fi, t: MB.ftype(e.t), P, e }) });
    const G = []; (D.garden || []).forEach((g, gi) => { const P = []; for (let i = 0; i < g.length; i += 2)P.push([g[i], g[i + 1]]); if (P.length >= 2 && inA(P)) G.push({ gi, t: 'g', P }) });
    // 3) výškový profil: blízko terénu, hladký podél, stejné výšky tam, kde se plochy překrývají
    const items = R.map(r => ({ P: r.P, lam: 2401, hw: i => r.HW[i] + (r.SW[i] > .3 ? r.SW[i] : 0), dw: i => r.HW[i], road: r }))
      .concat(F.map(f => { const hw = MB.fhw(f.e); return { P: f.P, lam: 150, hw: () => hw + .2, dw: () => hw, farm: f } }), G.map(g => ({ P: g.P, lam: 600, hw: () => 1.7, gar: g })));
    const off = []; let N = 0; for (const it of items) { off.push(N); N += it.P.length }
    const RVS = MB.watRivers(D, E), RVP = [], RVW = [], RVL = [], RVI = []; RVS.forEach((r, ri) => r.P.forEach((p, i) => { RVP.push(p[0], p[1]); RVW.push(r.hw[i]); RVL.push(r.lv[i]); RVI.push(ri) })); const nRV = RVP.length >> 1;
    const rvIdx = new Map(); for (let k = 0; k < nRV; k++) { const kk = Math.floor(RVP[2 * k] / 20) * 4096 + Math.floor(RVP[2 * k + 1] / 20); let l = rvIdx.get(kk); if (!l) rvIdx.set(kk, l = []); l.push(k) }
    const rvNear = (x, z) => { let bd = 1e9, bk = -1; const a = Math.floor(x / 20), c = Math.floor(z / 20); for (let u = a - 2; u <= a + 2; u++)for (let v = c - 2; v <= c + 2; v++) { const l = rvIdx.get(u * 4096 + v); if (l) for (const k of l) { const d = Math.hypot(RVP[2 * k] - x, RVP[2 * k + 1] - z); if (d < bd) { bd = d; bk = k } } } return [bd, bk] };
    // ruční mosty: patří jim jen body cesty, která vede podél mostu (cesta pod mostem napříč zůstává dole)
    const MBR = (E.mbr || []).map((b0, bi) => { const b = MB.mbrN(b0), L = Math.hypot(b[2] - b[0], b[3] - b[1]) || 1, ux = (b[2] - b[0]) / L, uz = (b[3] - b[1]) / L, h = b[4];
      let Hm = -1e9; const st = Math.max(.5, Math.min(2, L / 4)); for (let t = 0; t <= L + 1e-6; t += st) { const y = hs(b[0] + ux * t, b[1] + uz * t); if (y > Hm) Hm = y }
      const yA = hs(b[0], b[1]), yB = hs(b[2], b[3]);
      return { bi, b, ax: b[0], az: b[1], ux, uz, L, h, r0: h > 0 ? (b[5] != null ? b[5] : MB.rampDef(h)) : 0, r1: h > 0 ? (b[6] != null ? b[6] : MB.rampDef(h)) : 0, st: b[7], yA, yB, Hm, dy: t => Math.max(Hm + h, yA + (yB - yA) * Math.max(0, Math.min(1, t / L))) } });
    const ownOf = (x, z, dx, dz) => { const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      for (const b of MBR) { const ex = x - b.ax, ez = z - b.az, t = ex * b.ux + ez * b.uz; if (t < -.5 || t > b.L + .5) continue; if (Math.abs(-ex * b.uz + ez * b.ux) >= 4.5) continue; if (Math.abs(dx * b.ux + dz * b.uz) < .8) continue; return [b, t] } return null };
    const T = new Float64Array(N), WT = new Float64Array(N), FREE = new Uint8Array(N), X0 = new Float64Array(N), OWN = new Int16Array(N).fill(-1), TB = new Float32Array(N), RMP = new Float32Array(N), RMB = new Int16Array(N).fill(-1);
    items.forEach((it, ii) => { const P = it.P; P.forEach((p, i) => { const k = off[ii] + i, t = hs(p[0], p[1]); T[k] = t; WT[k] = 1; X0[k] = t;
      const [d, rk] = rvNear(p[0], p[1]); if (rk >= 0 && d < RVW[rk] + 1.5 && t < RVL[rk] + .6) WT[k] = 0;
      if (MBR.length && (it.road || it.farm)) { const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], o = ownOf(p[0], p[1], c[0] - a[0], c[1] - a[1]);
        if (o) { const [b, tb] = o; OWN[k] = b.bi; TB[k] = tb; FREE[k] = 1; if (b.h > 0) { T[k] = b.dy(tb); WT[k] = 60; X0[k] = T[k] } else WT[k] = 0 } } }) });
    // náběhy vyvýšených mostů: od konce mostu podél silnice (i přes navazující silnici) plynule z výšky paluby na terén
    if (MBR.some(b => b.h > 0)) {
      const EP = []; items.forEach((it, ii) => { if (!(it.road || it.farm)) return; const P = it.P; EP.push([ii, 0, P[0]], [ii, P.length - 1, P[P.length - 1]]) });
      const cont = (ii, j, tx, tz) => { const p = items[ii].P[j]; let best = null;
        for (const [kk, e, q] of EP) { if (kk === ii || Math.hypot(q[0] - p[0], q[1] - p[1]) > 2.5) continue; const Q = items[kk].P, nx = e === 0 ? Q[Math.min(1, Q.length - 1)] : Q[Math.max(0, Q.length - 2)], dx = nx[0] - q[0], dz = nx[1] - q[1], l = Math.hypot(dx, dz) || 1, c = (dx * tx + dz * tz) / l;
          if (c > .5 && (!best || c > best[2])) best = [kk, e, c] } return best };
      const walk = (ii, j, dir, r) => { const pts = []; let s = 0, cur = ii, depth = 0;
        while (s < r) { const P = items[cur].P, nj = j + dir;
          if (nj < 0 || nj >= P.length) { if (++depth > 6) break; const pr = P[j - dir] || P[j], tx = P[j][0] - pr[0], tz = P[j][1] - pr[1], tl = Math.hypot(tx, tz) || 1, c = cont(cur, j, tx / tl, tz / tl); if (!c) break;
            cur = c[0]; j = c[1]; dir = j === 0 ? 1 : -1; pts.push([cur, j, s]); continue }
          s += Math.hypot(P[nj][0] - P[j][0], P[nj][1] - P[j][1]); j = nj; if (OWN[off[cur] + j] >= 0) break; pts.push([cur, j, s]) }
        return pts };
      items.forEach((it, ii) => { if (!(it.road || it.farm)) return; const n = it.P.length, o = off[ii]; let i = 0;
        while (i < n) { const bi = OWN[o + i]; if (bi < 0) { i++; continue } let j = i; while (j + 1 < n && OWN[o + j + 1] === bi) j++; const b = MBR[bi];
          if (b.h > 0) for (const [ie, dir] of [[i, -1], [j, 1]]) { const te = TB[o + ie]; let r, ye; if (te < 6) { r = b.r0; ye = b.dy(0) } else if (te > b.L - 6) { r = b.r1; ye = b.dy(b.L) } else continue; if (!(r > 0)) continue;
            const pts = walk(ii, ie, dir, r); if (!pts.length) continue; const sMax = pts[pts.length - 1][2], re = Math.max(4, Math.min(r, sMax)), last = pts[pts.length - 1], lp = items[last[0]].P[last[1]], yf = hs(lp[0], lp[1]);
            for (const [kk, jj, s] of pts) { const k = off[kk] + jj, f = Math.max(0, 1 - s / re); if (f <= RMP[k]) continue; RMP[k] = f; RMB[k] = bi; T[k] = yf + (ye - yf) * sm(f); WT[k] = 1 + 40 * f; X0[k] = T[k] } }
          i = j + 1 } });
    }
    // teplý start z dosavadního profilu (rychlejší výpočet)
    const eqs = []; for (let k = 0; k < N; k++) { const w = Math.sqrt(Math.max(WT[k], 1e-3)); eqs.push([[k], [w], w * T[k]]) }
    items.forEach((it, ii) => { const l = Math.sqrt(it.lam), o = off[ii]; for (let i = 1; i < it.P.length - 1; i++)eqs.push([[o + i - 1, o + i, o + i + 1], [l, -2 * l, l], 0]) });
    const near = segIndex(items), mu = Math.sqrt(300); let nc = 0;
    items.forEach((it, ii) => { const o = off[ii]; it.P.forEach((p, i) => { const k = o + i; if (FREE[k]) return;
      for (const [jj, [d, j, t]] of near(p[0], p[1], 9, ii)) { const ob = off[jj]; if (FREE[ob + j] || FREE[ob + j + 1]) continue;
        // náběh mostu se nespojuje s cestou, která pod ním jen prochází
        const ra = RMP[k], rb = Math.max(RMP[ob + j], RMP[ob + j + 1]); if ((ra > .25 || rb > .25) && RMB[k] !== (RMP[ob + j] >= RMP[ob + j + 1] ? RMB[ob + j] : RMB[ob + j + 1])) continue;
        const hb = items[jj].hw(j) * (1 - t) + items[jj].hw(Math.min(j + 1, items[jj].P.length - 1)) * t;
        if (d < hb + .3) { eqs.push([[k, ob + j, ob + j + 1], [mu, -mu * (1 - t), -mu * t], 0]); nc++ } } }) });
    log('rovnice', eqs.length, 'neznámé', N, 'křižovatky', nc);
    const so = N ? solveLS(N, eqs, X0, 4000) : { x: new Float64Array(0), it: 0, res: 0 }; log('profil', so.it, 'iterací', so.res.toExponential(2));
    const Y = so.x;
    // 5) přechody přes vodu (automaticky): úsek silnice nebo polní cesty nad tokem → propustek (potok do ~5 m: trubka pod cestou, betonová čela)
    //    nebo most (širší tok); polní cesta v brodu (editor → brody) vede vodou schválně. + ručně přidané mosty (výška konců z profilu)
    const BRr = [], CUL = [], inFord = (x, z) => (E.ford || []).some(f => MB.fordE(f, x, z) < 1.6);
    const rvSeg = (x, z) => { const [d0, k] = rvNear(x, z); if (k < 0) return [d0, k]; let d = d0;   // vzdálenost od osy toku (úseky, ne jen body po ~2 m)
      for (const j of [k - 1, k]) { if (j < 0 || j + 1 >= RVI.length || RVI[j] !== RVI[j + 1]) continue; const ax = RVP[2 * j], az = RVP[2 * j + 1], dx = RVP[2 * j + 2] - ax, dz = RVP[2 * j + 3] - az, ll = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / ll)); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)) } return [d, k] };
    items.forEach((it, ii) => { if (!it.road) return; const P = it.P, o = off[ii], n = P.length, wet = P.map((p, i) => { if (OWN[o + i] >= 0) return 0; const [d, k] = rvSeg(p[0], p[1]); return k >= 0 && d < RVW[k] + .3 ? 1 : 0 });
      let i = 0; while (i < n) { if (!wet[i]) { i++; continue } let j = i; while (j < n && wet[j]) j++; const a = Math.max(0, i - 1), b = Math.min(n - 1, j), m = P[(i + j - 1) >> 1];
        if (b > a && Math.hypot(P[b][0] - P[a][0], P[b][1] - P[a][1]) >= 2 && !(it.farm && inFord(m[0], m[1]))) { let wl = 1e9, ww = 0; for (let k = i; k < j; k++) { const [, rk] = rvNear(P[k][0], P[k][1]); if (rk >= 0) { wl = Math.min(wl, RVL[rk]); ww = Math.max(ww, RVW[rk]) } }
          let hwm = 0; for (let k = a; k <= b; k++)hwm = Math.max(hwm, it.dw(k)); const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
          const rec = [r1(P[a][0]), r1(P[a][1]), r2(Y[o + a]), r1(P[b][0]), r1(P[b][1]), r2(Y[o + b]), r1(2 * hwm + .6), it.road && it.road.cls === 1 ? 1 : 0, r2(wl), 0, 0];
          if (ww <= 2.6) { rec[9] = r2(ww); rec[10] = it.farm ? 1 : 0; CUL.push(rec) } else BRr.push(rec) }   // propustek: [9] = polovina šířky potoka, [10] = 1 polní cesta
        i = j } });
    // polní cesty mají řídké body: přechod = průsečík úseku cesty s osou toku, rozpětí podle šířky toku a úhlu
    items.forEach((it, ii) => { if (!it.farm) return; const P = it.P, o = off[ii], n = P.length; if (n < 2) return; const cs = [0]; for (let i = 1; i < n; i++)cs.push(cs[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const at = s => { let i = 0; while (i < n - 2 && cs[i + 1] < s) i++; const f = Math.max(0, Math.min(1, (s - cs[i]) / ((cs[i + 1] - cs[i]) || 1e-9))); return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f, Y[o + i] + (Y[o + i + 1] - Y[o + i]) * f, i] };
      const X = []; for (let i = 0; i < n - 1; i++) { const a = P[i], b = P[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], sl = Math.hypot(ex, ez); if (sl < .05) continue; const seen = new Set();
        for (let u = Math.floor((Math.min(a[0], b[0]) - 20) / 20); u <= Math.floor((Math.max(a[0], b[0]) + 20) / 20); u++)for (let v = Math.floor((Math.min(a[1], b[1]) - 20) / 20); v <= Math.floor((Math.max(a[1], b[1]) + 20) / 20); v++) { const l = rvIdx.get(u * 4096 + v); if (!l) continue;
          for (const q of l) for (const j of [q - 1, q]) { if (j < 0 || j + 1 >= RVI.length || RVI[j] !== RVI[j + 1] || seen.has(j)) continue; seen.add(j);
            const cx = RVP[2 * j], cz = RVP[2 * j + 1], fx = RVP[2 * j + 2] - cx, fz = RVP[2 * j + 3] - cz, den = ex * fz - ez * fx; if (Math.abs(den) < 1e-9) continue;
            const t = ((cx - a[0]) * fz - (cz - a[1]) * fx) / den, w = ((cx - a[0]) * ez - (cz - a[1]) * ex) / den; if (t < 0 || t > 1 || w < 0 || w > 1) continue;
            const sn = Math.abs(den) / (sl * (Math.hypot(fx, fz) || 1)); X.push({ s: cs[i] + t * sl, i, ww: RVW[j] + (RVW[j + 1] - RVW[j]) * w, wl: RVL[j] + (RVL[j + 1] - RVL[j]) * w, sn, x: a[0] + ex * t, z: a[1] + ez * t }) } } }
      X.sort((p, q) => p.s - q.s); let last = -1e9;
      for (const c of X) { if (c.s - last < 6) continue; last = c.s; if (OWN[o + c.i] >= 0 || OWN[o + c.i + 1] >= 0 || inFord(c.x, c.z)) continue;
        const hs = Math.min(40, (c.ww + 1.2) / Math.max(.35, c.sn)), A = at(Math.max(0, c.s - hs)), B = at(Math.min(cs[n - 1], c.s + hs)), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
        if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 2) continue; const rec = [r1(A[0]), r1(A[1]), r2(A[2]), r1(B[0]), r1(B[1]), r2(B[2]), r1(2 * it.dw(0) + .6), 0, r2(c.wl), 0, 0];
        if (c.ww <= 2.6) { rec[9] = r2(c.ww); rec[10] = 1; CUL.push(rec) } else BRr.push(rec) } });
    const keep = []; for (const b of BRr.sort((p, q) => q[6] - p[6])) { if (keep.some(k => Math.min(Math.hypot(b[0] - k[0], b[1] - k[1]) + Math.hypot(b[3] - k[3], b[4] - k[4]), Math.hypot(b[0] - k[3], b[1] - k[4]) + Math.hypot(b[3] - k[0], b[4] - k[1])) < 9)) continue; keep.push(b) }
    const BRm = [], BRmI = [], noRoad = [];
    for (const b of MBR) { let tmin = 1e9, tmax = -1e9, ymin = 0, ymax = 0, hwm = 0, main = 0, any = false;
      items.forEach((it, ii) => { if (!(it.road || it.farm)) return; it.P.forEach((p, i) => { const k = off[ii] + i; if (OWN[k] !== b.bi) return; any = true; const t = TB[k]; if (t < tmin) { tmin = t; ymin = Y[k] } if (t > tmax) { tmax = t; ymax = Y[k] } hwm = Math.max(hwm, it.dw(i)); if (it.road && it.road.cls === 1) main = 1 }) });
      if (!any) { noRoad.push(b.bi); continue }
      const sl = tmax > tmin + .5 ? (ymax - ymin) / (tmax - tmin) : 0, ya = ymin - sl * tmin, yb = ymax + sl * (b.L - tmax);
      let wl = 1e9; for (let t = 0; t <= b.L; t += 2)wl = Math.min(wl, hs(b.ax + b.ux * t, b.az + b.uz * t) - .3);
      BRm.push([Math.round(b.ax * 10) / 10, Math.round(b.az * 10) / 10, Math.round(ya * 100) / 100, Math.round((b.ax + b.ux * b.L) * 10) / 10, Math.round((b.az + b.uz * b.L) * 10) / 10, Math.round(yb * 100) / 100, Math.round((2 * hwm + .6) * 10) / 10, main, Math.round(wl * 100) / 100, b.st || 0, b.h > 0 ? 1 : 0, 1]); BRmI.push(b.bi) }   // [.., styl, vyvýšený, ruční]; BRmI = index mostu v editoru
    // 6) parkoviště: rovina proložená terénem (sklon nejvýš 4 %), u silnice srovnaná na její výšku
    const PK = (E.park || []).map(p0 => { const p = p0.slice(0, 7); if (AR && !inA(MB.parkCorners(p))) return null; let n = 0, sx = 0, sz = 0, sy = 0, sxx = 0, szz = 0, sxz = 0, sxy = 0, szy = 0;
      for (let u = -p[3] / 2; u <= p[3] / 2 + 1e-6; u += Math.max(2, p[3] / 12))for (let v = -p[4] / 2; v <= p[4] / 2 + 1e-6; v += Math.max(2, p[4] / 12)) { const [x, z] = MB.parkW(p, u, v), dx = x - p[0], dz = z - p[1], y = hs(x, z); n++; sx += dx; sz += dz; sy += y; sxx += dx * dx; szz += dz * dz; sxz += dx * dz; sxy += dx * y; szy += dz * y }
      const my = sy / n, mx = sx / n, mz = sz / n, cxx = sxx / n - mx * mx, czz = szz / n - mz * mz, cxz = sxz / n - mx * mz, cxy = sxy / n - mx * my, czy = szy / n - mz * my, det = cxx * czz - cxz * cxz;
      let gx = det > 1e-6 ? (cxy * czz - czy * cxz) / det : 0, gz = det > 1e-6 ? (czy * cxx - cxy * cxz) / det : 0; const gm = Math.hypot(gx, gz); if (gm > .04) { gx *= .04 / gm; gz *= .04 / gm }
      let y0 = my - gx * mx - gz * mz, bd = 10, by = 0;
      R.forEach((r, ri) => { const o = off[ri]; r.P.forEach((q, i) => { const [u, v] = MB.parkL(p, q[0], q[1]), d = Math.hypot(Math.max(0, Math.abs(u) - p[3] / 2), Math.max(0, Math.abs(v) - p[4] / 2)) - r.HW[i] - (r.SW[i] > .3 ? r.SW[i] : 0); if (d < bd) { bd = d; by = Y[o + i] - (y0 + gx * (q[0] - p[0]) + gz * (q[1] - p[1])) } }) });
      if (bd < 10 && Math.abs(by) < 1.5) y0 += by;   // u silnice ve stejné úrovni srovnat; silnice na náspu (výš / níž o víc než 1,5 m) parkoviště nezvedá
      return p.concat([Math.round(y0 * 100) / 100, Math.round(gx * 1e4) / 1e4, Math.round(gz * 1e4) / 1e4]) });
    // 7) stavby z editoru (stavby.js): podlaha vodorovně = průměr terénu pod stavbou a před ní, u silnice v její výšce
    const SB = (E.bld || []).map(b0 => { if (!b0 || !b0[5]) return null; const b = b0.slice(0, 7); if (root.STAVBY) root.STAVBY.fit(b); const pd = root.STAVBY ? root.STAVBY.pad(b) : [-b[3] / 2, b[3] / 2, -b[4] / 2, b[4] / 2];
      let n = 0, sy = 0; for (let u = pd[0]; u <= pd[1] + 1e-6; u += Math.max(2, (pd[1] - pd[0]) / 10))for (let v = pd[2]; v <= pd[3] + 1e-6; v += Math.max(2, (pd[3] - pd[2]) / 10)) { const [x, z] = MB.parkW(b, u, v); sy += hs(x, z); n++ }
      let y0 = sy / Math.max(1, n), bd = 10, by = 0;
      // výška silnice proti vjezdu (bod uprostřed vjezdu na kraji předprostoru, kolmý průmět na úsek silnice)
      const ue = b[5] === 'shop' ? -b[3] / 2 + 6.3 : 0, [ex, ez] = MB.parkW(b, ue, pd[2]);
      R.forEach((r, ri) => { const o = off[ri], P = r.P; for (let i = 0; i + 1 < P.length; i++) { const ax = P[i][0], az = P[i][1], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((ex - ax) * dx + (ez - az) * dz) / l2));
        const d = Math.hypot(ax + dx * t - ex, az + dz * t - ez) - (r.HW[i] + (r.HW[i + 1] - r.HW[i]) * t) - (r.SW[i] > .3 ? r.SW[i] : 0); if (d < bd) { bd = d; by = Y[o + i] + (Y[o + i + 1] - Y[o + i]) * t - y0 } } });
      if (bd < 10 && Math.abs(by) < 5) y0 += by; return b.concat([Math.round(y0 * 100) / 100]) });
    const ckeep = []; for (const b of CUL.sort((p, q) => q[6] - p[6])) { if (ckeep.some(k => Math.hypot((b[0] + b[3]) / 2 - (k[0] + k[3]) / 2, (b[1] + b[4]) / 2 - (k[1] + k[4]) / 2) < 4)) continue; ckeep.push(b) }   // dvě čáry přes sebe = jeden propustek
    return { hs, R, F, G, items, off, Y, OWN, RMP, conflicts, BRr: keep, BRm, BRmI, noRoad, PK, SB, so, MBR, CUL: ckeep };
  }

  // D = herní JSON (změní se na místě), E = data editoru {roads, houses, objs, mbr, farm, park, fen, ford, pnt}
  MB.build = function (D, E, log) {
    log = log || (() => { }); const t0 = Date.now();
    MB.hfEncode(D); D.b = E.houses;
    const c = core(D, E, {}, log), Y = c.Y, off = c.off, R = c.R;
    // 4) zápis silnic, polňaček a cest v zahradě
    D.roads = R.map((r, ri) => { const o = off[ri], tri = []; r.P.forEach((p, i) => tri.push(Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(Y[o + i] * 100) / 100));
      const hasSW = r.SW.some(v => v > .3);
      const out = [2 * MB.rhw(r.e), r.cls === 1 ? 1 : 0, hasSW ? 1 : 0, tri, r.e.z19 ? 2 : 0, r.HW.map(v => Math.round(v * 100) / 100), r.SW.map(v => Math.round(v * 100) / 100), r.cls, r.e.S.flat().map(v => Math.round(v * 10) / 10)]; if (r.e.bv) out.push(JSON.parse(JSON.stringify(r.e.bv))); return out });
    D.farm = c.F.map((f, k) => { const o = off[R.length + k], tri = []; f.P.forEach((p, i) => tri.push(Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(Y[o + i] * 100) / 100)); const out = [f.t, tri]; if (!f.e.P0) out.push(f.e.S.flat().map(v => Math.round(v * 10) / 10)); const so = MB.foSave(f.t, f.e.o); if (so) { if (out.length < 3) out.push(null); out.push(so) } return out });
    if (c.G.length) { const gy = []; c.G.forEach((g, k) => { const o = off[R.length + c.F.length + k]; gy[g.gi] = g.P.map((p, i) => Math.round(Y[o + i] * 100) / 100) }); D.gardenY = gy }
    D.bridges = c.BRr.concat(c.BRm); D.culv = c.CUL;   // propustky: [ax,az,ay,bx,bz,by,šířka,hlavní,hladina,polovina šířky potoka,polní cesta] D.mbr = (E.mbr || []).map(b => MB.mbrN(b).map(v => v == null ? null : Math.round(v * 10) / 10));
    // 6) objekty (stromy z mapy jsou teď objekty), parkoviště, ploty, brody, namalovaný povrch
    D.obj = E.objs.map(o => [o[0], Math.round(o[1] * 10) / 10, Math.round(o[2] * 10) / 10, Math.round((o[3] || 0) * 100) / 100, Math.round((o[4] || 1) * 100) / 100]); D.t = [];
    D.park = c.PK.filter(Boolean).map(p => p.map((v, i) => i === 2 ? Math.round(v * 1e4) / 1e4 : i < 7 ? (typeof v === 'number' ? Math.round(v * 10) / 10 : v) : v));
    D.bld = c.SB.filter(Boolean).map(b => b.map((v, i) => i === 2 ? Math.round(v * 1e4) / 1e4 : i < 5 || i === 7 ? Math.round(v * 100) / 100 : v));
    if (E.races) D.races = MB.racesOut(E.races, E._rte);
    D.sqOld = E.sqOld ? 1 : 0;   // 1 = původní automatické náměstí (vyvýšené plochy, kostková silnice, parkoviště)
    if (E.sqa) D.sqa = E.sqa.filter(a => a && MB.SQA[a.t] && a.S && a.S.length >= 3).map(a => ({ t: a.t, h: Math.round(Math.max(0, Math.min(.6, +a.h || 0)) * 100) / 100, S: a.S.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) }));   // plochy náměstí
    D.fen = (E.fen || []).filter(f => f[2] && f[2].length >= 4).map(f => [f[0] | 0, Math.round((f[1] || MB.FEN[f[0] | 0].h) * 100) / 100, f[2].map(v => Math.round(v * 10) / 10)]);
    D.ford = (E.ford || []).map(f => f.map((v, i) => i === 2 ? Math.round(v * 1e4) / 1e4 : Math.round(v * 100) / 100));
    D.pnt = MB.pntEncode(E.pnt);
    if (E.wat) { const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
      D.wat = E.wat.map(w => { const o = { t: w.t, S: (w.S || []).map(p => [r1(p[0]), r1(p[1])]), d: r2(w.d != null ? w.d : (MB.WAT[w.t] || MB.WAT.r).d) }; if (w.n) o.n = w.n; if (w.t !== 'l') { o.W = (w.W || []).map(r1); if (w.L) o.L = w.L.map(r2) } else { if (w.lv != null) o.lv = r2(w.lv); if (w.man) o.man = true; if (w.leg) o.leg = 1 } if (w.P0) o.P0 = w.P0; if (w.R0) o.R0 = w.R0; return o });
      D.rivers = MB.watRivers(D, E).map(r => ({ t: r.t, p: r.P.flat().map(r1), hw: r.hw.map(r2), lv: r.lv.map(r2) })); delete D.river;
      D.w = (D.w || []).filter(w => w[0] !== 0).concat(E.wat.filter(w => w.t === 'l' && w.S && w.S.length >= 3 && w.lv != null).map(w => [0, w.S.flat().map(r1), w.S.map(() => r2(w.lv))]));
      const wb = MB.wbMap(D); if (wb.size) { const i = [], h = []; for (const [k, v] of wb) { i.push(k); h.push(Math.round(v * 10) / 10) } D.wb = { i, h } } }
    D.rprof = 1; D.ed = (D.ed || 0) + 1; D.edAt = Date.now();
    log('hotovo', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    return { conflicts: c.conflicts, bridges: D.bridges.length, noRoad: c.noRoad, roads: D.roads.length, it: c.so.it, res: c.so.res, ms: Date.now() - t0 };
  };
  // 3D náhled: výpočet jen v okolí (nemění D)
  MB.preview = function (D, E, area) { return core(D, E, { area }) };

  if (typeof module !== 'undefined' && module.exports) module.exports = MB; else root.MAPB = MB;
})(typeof window !== 'undefined' ? window : globalThis);
