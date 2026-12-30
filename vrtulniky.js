// HOF-ONE – civilní vrtulníky v Broumově (lobby).
// • Soukromý vrtulník HOF-ONE (luxusní dvoumotorový, grafit s tyrkysovým pruhem, kožený interiér, zatahovací kola) na heliportu u domu tvůrce.
// • Medicopter (červeno-bílý se žlutým pruhem, ližiny, fenestron) u nemocnice: sám létá na výjezdy (přistane u místa zásahu, počká, vrátí se)
//   a občas i jen tak na okruh nad městem. Jízdní řád jde podle sdílených hodin (AIRSHOW.now), takže všichni hráči vidí stejný let.
// • Heliporty z editoru mapy (stavba 'heli' ve stavby.js): plocha s H a světly nebo heliport na střeše budovy, může na něm stát vrtulník.
// • Létat smí jen admin: přijede autem k vrtulníku, zastaví a nastoupí (F nebo tlačítko). Auto zůstane stát, kde bylo.
//   Po přistání F = vystoupit: auto se objeví vedle vrtulníku. Ostatní hráči vidí letícího admina (zprávy ['hf', …] přes RMP).
// Model: +x = příď, +y nahoru, +z = pravý bok; natočení yaw jako v HELI (dopředu = (cos yaw, −sin yaw)).
(function (root) {
  'use strict';
  const HF = {};
  const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
  const wrapA = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a };

  // ---------------------------------------------------------------- pomůcky pro geometrii
  // monotónní kubická interpolace (Fritsch–Carlson): xs rostoucí
  function mono(xs, ys) {
    const n = xs.length, d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i] } }
    return x => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
      const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1] } }
  const sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

  // sběrač geometrie podle materiálů: neindexované trojúhelníky s normálami a barvami
  function bag(THREE) {
    const A = {}, col = new THREE.Color(), lc = h => { col.setHex(h).convertSRGBToLinear(); return [col.r, col.g, col.b] };
    const get = k => A[k] || (A[k] = { p: [], n: [], c: [], u: [] });
    const v3 = new THREE.Vector3(), n3 = new THREE.Vector3(), nm = new THREE.Matrix3();
    // geometrie three.js (libovolná) s maticí a barvou (pole nebo funkce (x,y,z,nx,ny,nz) → [r,g,b])
    function geo(k, g, M, c) {
      const G = g.index ? g.toNonIndexed() : g; if (!G.attributes.normal) G.computeVertexNormals();
      const P = G.attributes.position, N = G.attributes.normal, U = G.attributes.uv, a = get(k); if (M) nm.getNormalMatrix(M);
      for (let i = 0; i < P.count; i++) { v3.fromBufferAttribute(P, i); n3.fromBufferAttribute(N, i); if (M) { v3.applyMatrix4(M); n3.applyMatrix3(nm).normalize() }
        a.p.push(v3.x, v3.y, v3.z); a.n.push(n3.x, n3.y, n3.z); a.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
        const cc = typeof c === 'function' ? c(v3.x, v3.y, v3.z, n3.x, n3.y, n3.z) : c || [1, 1, 1]; a.c.push(cc[0], cc[1], cc[2]) }
      if (G !== g) G.dispose() }
    function tri(k, p, n, c, u) { const a = get(k); for (let i = 0; i < 3; i++) { a.p.push(...p[i]); a.n.push(...n[i]); a.c.push(...c); a.u.push(...(u ? u[i] : [0, 0])) } }
    function build(MAT, parent, cast) { const out = {}; for (const k in A) { const a = A[k]; if (!a.p.length || !MAT[k]) continue; const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(a.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a.n, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(a.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(a.u, 2)); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, MAT[k]); m.castShadow = cast !== false && !/glass|glow|disc|lamp/.test(k); m.receiveShadow = !/glow|disc|lamp/.test(k); parent.add(m); out[k] = m } return out }
    return { geo, tri, build, lc, A }
  }
  const MX = (THREE, x, y, z, rx, ry, rz, s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'XYZ')), s ? new THREE.Vector3(s[0], s[1], s[2]) : new THREE.Vector3(1, 1, 1));
  // válec mezi dvěma body
  function cylAB(THREE, a, b, r0, r1, seg) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r1, r0, L, seg || 10, 1, false);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return [g, new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1))] }

  // trup z průřezů: S = [[x, yb, yt, hw, nb, nt], …] (x klesá od přídě), okna win(x, t) → true = sklo (t: 0 pravý bok, π/2 střecha, π levý bok)
  // Vrací vnější plášť (barvy podle paint), skla a vnitřní plášť (interiér) se stejnými otvory.
  function hull(B, S, o) {
    const xs = S.map(s => s[0]).reverse(), F = [1, 2, 3, 4, 5].map(k => mono(xs, S.map(s => s[k]).reverse()));
    const x0 = S[0][0], x1 = S[S.length - 1][0], NT = o.nt || 64, TS = [];
    const XS = []; for (let x = x0; x > x1; x -= (o.dx ? o.dx(x) : .15)) XS.push(x); XS.push(x1);
    for (const m of o.must || []) { let bi = 0, bd = 1e9; XS.forEach((x, i) => { const d = Math.abs(x - m); if (d < bd) { bd = d; bi = i } }); if (bi > 0 && bi < XS.length - 1) XS[bi] = m }
    const sec = x => { const yb = F[0](x), yt = F[1](x), hw = Math.max(.002, F[2](x)), nb = F[3](x), nt = F[4](x), yc = (yb + yt) / 2; return { yb, yt, hw, nb, nt, yc, hb: yc - yb, ht: yt - yc } };
    const pt = (x, t, k) => { const s = sec(x), c = Math.cos(t), sn = Math.sin(t), up = sn >= 0, e = 2 / (up ? s.nt : s.nb), h = (up ? s.ht : s.hb) * k; return [x, s.yc + h * sp(sn, e), s.hw * k * sp(c, 2 / (up ? s.nt : s.nb))] };
    // úhly rovnoměrně podle délky obvodu průřezu v nejširším místě (superelipsa má na bocích strmé y(t) – jinak hrubé pruhy)
    { let xr = x0, bw = 0; for (const q of S) if (q[3] > bw) { bw = q[3]; xr = q[0] } const M = 2000, A = [0]; let pp = pt(xr, -PI / 2, 1);
      for (let k = 1; k <= M; k++) { const q = pt(xr, -PI / 2 + k / M * 2 * PI, 1); A.push(A[k - 1] + Math.hypot(q[1] - pp[1], q[2] - pp[2])); pp = q }
      let k = 0; for (let jj = 0; jj <= NT; jj++) { const L = A[M] * jj / NT; while (k < M && A[k + 1] < L) k++; const f = (L - A[k]) / ((A[k + 1] - A[k]) || 1); TS.push(-PI / 2 + (k + f) / M * 2 * PI) } TS[0] = -PI / 2; TS[NT] = 3 * PI / 2 }
    const nI = XS.length, nJ = TS.length;
    const grid = k => { const P = []; for (let i = 0; i < nI; i++) for (let j = 0; j < nJ; j++) P.push(pt(XS[i], TS[j], k)); return P };
    // hladké normály z mřížky (sousední body)
    const norms = P => { const N = []; for (let i = 0; i < nI; i++) for (let j = 0; j < nJ; j++) { const a = P[Math.max(0, i - 1) * nJ + j], b = P[Math.min(nI - 1, i + 1) * nJ + j], jj = j === 0 ? nJ - 2 : j - 1, jn = j === nJ - 1 ? 1 : j + 1, c = P[i * nJ + jj], d = P[i * nJ + jn];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2]; let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l; const p = P[i * nJ + j], s = sec(XS[i]); if ((p[1] - s.yc) * ny + p[2] * nz + (i === 0 ? 1 : i === nI - 1 ? -1 : 0) * nx < -1e-6 && Math.hypot(p[1] - s.yc, p[2]) > 1e-3) { nx = -nx; ny = -ny; nz = -nz } N.push([nx, ny, nz]) } return N };
    const PO = grid(1), NO = norms(PO), PI2 = grid(o.ik || .955), NI = norms(PI2);
    const win = o.win || (() => false), glassAt = (i, j) => win((XS[i] + XS[i + 1]) / 2, (TS[j] + TS[j + 1]) / 2);
    const UV = (i, j) => [(x0 - XS[i]) / (x0 - x1), j / (nJ - 1)];
    // nátěr jako textura v prostoru (x, t): ostré pruhy a rámy oken nezávisle na hustotě sítě
    let tex = null; if (o.paintT && typeof document !== 'undefined') { const TW = o.tw || 2048, TH = o.th || 512, cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const cx = cv.getContext('2d'), im = cx.createImageData(TW, TH), D = im.data;
      let ii = 0; for (let iu = 0; iu < TW; iu++) { const x = x0 - (x0 - x1) * (iu + .5) / TW; while (ii < nI - 2 && XS[ii + 1] > x) ii++; const fx = clamp((XS[ii] - x) / ((XS[ii] - XS[ii + 1]) || 1), 0, 1);
        for (let r = 0; r < TH; r++) { const v = 1 - (r + .5) / TH, jf = v * (nJ - 1), jj = Math.min(nJ - 2, Math.floor(jf)), fy = jf - jj, t = TS[jj] + (TS[jj + 1] - TS[jj]) * fy, sn = Math.sin(t);
          const ya = PO[ii * nJ + jj][1] + (PO[ii * nJ + jj + 1][1] - PO[ii * nJ + jj][1]) * fy, yb = PO[(ii + 1) * nJ + jj][1] + (PO[(ii + 1) * nJ + jj + 1][1] - PO[(ii + 1) * nJ + jj][1]) * fy, y = ya + (yb - ya) * fx;
          let c = o.paintT(x, y, t, sn); if (o.frame != null && !win(x, t) && (win(x + .055, t) || win(x - .055, t) || win(x, t + .045) || win(x, t - .045))) c = o.frame;
          const q = (r * TW + iu) * 4; D[q] = c >> 16 & 255; D[q + 1] = c >> 8 & 255; D[q + 2] = c & 255; D[q + 3] = 255 } }
      cx.putImageData(im, 0, 0); tex = cv }
    for (let i = 0; i < nI - 1; i++) for (let j = 0; j < nJ - 1; j++) {
      const a = i * nJ + j, b = a + 1, c = a + nJ, d = c + 1, xm = (XS[i] + XS[i + 1]) / 2, tm = (TS[j] + TS[j + 1]) / 2, g = glassAt(i, j);
      if (g) { B.tri('glass', [PO[a], PO[b], PO[c]], [NO[a], NO[b], NO[c]], [1, 1, 1]); B.tri('glass', [PO[b], PO[d], PO[c]], [NO[b], NO[d], NO[c]], [1, 1, 1]); continue }
      const ua = UV(i, j), ub = UV(i, j + 1), uc = UV(i + 1, j), ud = UV(i + 1, j + 1), W1 = [1, 1, 1];
      B.tri('skin', [PO[a], PO[b], PO[c]], [NO[a], NO[b], NO[c]], W1, [ua, ub, uc]); B.tri('skin', [PO[b], PO[d], PO[c]], [NO[b], NO[d], NO[c]], W1, [ub, ud, uc]);
      if (o.inner && xm < o.inner[0] && xm > o.inner[1]) { const ci = o.innerC(xm, (PI2[a][1] + PI2[d][1]) / 2, tm), ni = q => [-NI[q][0], -NI[q][1], -NI[q][2]];
        B.tri('int', [PI2[a], PI2[c], PI2[b]], [ni(a), ni(c), ni(b)], ci); B.tri('int', [PI2[b], PI2[c], PI2[d]], [ni(b), ni(c), ni(d)], ci) } }
    const zAt = (x, y) => { let a = -PI / 2, b = PI / 2; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (pt(x, m, 1)[1] < y) a = m; else b = m } return pt(x, (a + b) / 2, 1)[2] };
    return { sec, pt, XS, zAt, tex }
  }

  // list rotoru: profil (tenká elipsa s ostřejší odtokovou hranou), zúžení, zkroucení, zahnutá špička; leží podél +x od r0 do R
  function blade(THREE, R, r0, ch, tipCh, twist, thk) {
    const NS = 14, NA = 10, P = [], I = [];
    for (let i = 0; i <= NS; i++) { const s = i / NS, r = r0 + (R - r0) * s, tip = s > .9 ? (s - .9) / .1 : 0, c = lerp(ch, tipCh, s) * (1 - .55 * tip * tip), sw = tip * tip * c * .6, tw = twist * (1 - s);
      for (let j = 0; j < NA; j++) { const a = j / NA * 2 * PI, cx = Math.cos(a), cy = Math.sin(a), u = (cx * .5 + .5), th = thk * c * (cx > 0 ? 1 - cx * .75 : 1) * .5, zz = (u - .3) * c + sw, yy = cy * th;
        P.push(r, yy * Math.cos(tw) + zz * Math.sin(tw), zz * Math.cos(tw) - yy * Math.sin(tw)) } }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + (j + 1) % NA, c = a + NA, d = b + NA; I.push(a, c, b, b, c, d) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g
  }

  // nápis na průhledné rovině (obtisk)
  function decal(THREE, text, w, h, fg, opt) { opt = opt || {}; const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(64, Math.round(1024 * h / w)); const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height); let fs = c.height * (opt.k || .78); g.font = `${opt.wt || 800} ${fs}px ${opt.font || 'Arial, sans-serif'}`; while (fs > 10 && g.measureText(text).width > c.width * .96) { fs *= .92; g.font = `${opt.wt || 800} ${fs}px ${opt.font || 'Arial, sans-serif'}` }
    g.textAlign = opt.al || 'center'; g.textBaseline = 'middle'; if (opt.stroke) { g.strokeStyle = opt.stroke; g.lineWidth = fs * .1; g.strokeText(text, opt.al === 'left' ? 4 : c.width / 2, c.height / 2) } g.fillStyle = fg; g.fillText(text, opt.al === 'left' ? 4 : c.width / 2, c.height / 2);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .4, metalness: .2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }) }

  // ---------------------------------------------------------------- modely
  // kind: 'own' soukromý HOF-ONE, 'med' medicopter. Vrací {g, rot, disc, tr, gear, nav, beacon, strobe, land, spec}
  const CACHE = {};
  HF.build = function (THREE, kind, opt) {
    opt = opt || {}; const MOB = !!opt.MOB, B = bag(THREE), lc = B.lc, g = new THREE.Group(); g.name = 'hf_' + kind;
    const own = kind === 'own', spec = own
      ? { R: 6.9, nb: 5, hub: [.35, 3.62, 0], tr: [-8.05, 3.25, -.42], trR: 1.35, trN: 4, wheels: true, L: 14.8, y0: 0, mass: 6.4, name: 'HOF-ONE', cam: 1.25 }
      : { R: 5.1, nb: 4, hub: [.15, 3.28, 0], tr: [-5.95, 1.95, 0], trR: .5, trN: 10, fen: true, wheels: false, L: 10.6, y0: 0, mass: 2.9, name: 'MEDICOPTER', cam: 1 };
    const GR = lc(0x22262b), GRD = lc(0x15171a), TEAL = lc(0x1fd6c6), WHT = lc(0xf3f4f2), RED = lc(0xc4142a), YEL = lc(0xf2c200), DRK = lc(0x202326), MET = lc(0x8b9096), BLK = lc(0x0c0d0e), TAN = lc(0xa9774a), TAN2 = lc(0x7d5332), CRM = lc(0xe6ddcb), CARP = lc(0x3a3532), NAVY = lc(0x1f2d4a), WOOD = lc(0x6b4428), GRY = lc(0x9aa0a6);
    // --- trup ---
    let H;
    if (own) {
      const S = [[6.62, 1.06, 1.1, .02, 2, 2], [6.45, .9, 1.42, .38, 2.2, 2.2], [6.12, .76, 1.7, .68, 2.4, 2.3], [5.55, .64, 1.98, .92, 2.8, 2.4], [4.85, .6, 2.22, 1.04, 3.2, 2.6], [4.05, .58, 2.38, 1.1, 3.6, 2.9],
        [3.0, .57, 2.46, 1.13, 4, 3.2], [1.0, .57, 2.49, 1.15, 4, 3.4], [-.8, .59, 2.48, 1.13, 4, 3.3], [-1.85, .68, 2.44, 1.06, 3.6, 3.1], [-2.7, .9, 2.38, .9, 3, 2.8], [-3.5, 1.2, 2.32, .66, 2.6, 2.6],
        [-4.3, 1.5, 2.27, .46, 2.4, 2.4], [-6.0, 1.74, 2.23, .32, 2.2, 2.2], [-7.7, 1.88, 2.2, .24, 2.1, 2.1], [-8.05, 1.95, 2.17, .05, 2, 2]];
      // okna: čelní sklo, boční okna kokpitu, tři okna kabiny na každé straně (velká, se zaoblením po liniích mřížky)
      const sideWin = (x, t, a, b, t0, t1) => x < a && x > b && ((t > t0 && t < t1) || (t > PI - t1 && t < PI - t0));
      const win = (x, t) => (x < 6.05 && x > 4.95 && t > .42 && t < PI - .42) || sideWin(x, t, 4.85, 3.95, .05, 1.02) || (x < 6.0 && x > 5.1 && ((t > -.32 && t < .2) || (t > PI - .2 && t < PI + .32)))
        || sideWin(x, t, 3.25, 2.35, .12, .82) || sideWin(x, t, 2.05, 1.15, .12, .82) || sideWin(x, t, .85, -.05, .12, .82);
      // nátěr (sRGB hex): grafit, tmavé břicho, tyrkysový pruh se slabší linkou pod ním, spáry dveří
      const paintT = (x, y, t, sn) => { if (sn < -.72) return 0x15171a; const st = 1.32 + .045 * x, side = Math.abs(Math.cos(t)) > .25;
        if (side && x > -7.6 && x < 5.95) { if (Math.abs(y - st) < .042) return 0x1fd6c6; if (Math.abs(y - (st - .12)) < .014 && x < 5.5) return 0x1fd6c6 }
        for (const dx of [3.42, 2.22, -.25, -1.05]) if (Math.abs(x - dx) < .014 && Math.abs(Math.cos(t)) > .45 && y > .7 && y < 2.35) return 0x101214;
        if (Math.abs(y - 2.33) < .012 && x < 3.42 && x > -1.05 && side) return 0x101214; return 0x23272c };
      H = hull(B, S, { win, paintT, frame: 0x0b0c0d, tw: MOB ? 1024 : 2048, th: MOB ? 256 : 512, nt: MOB ? 48 : 64, dx: x => x > 5.5 ? .07 : x > 3.5 ? .1 : x > -3.5 ? .14 : .3, must: [6.05, 4.95, 4.85, 3.95, 3.25, 2.35, 2.05, 1.15, .85, -.05, 6.0, 5.1], inner: [6.3, -2.6], innerC: (x, y) => y < .82 ? CARP : x > 4.5 ? DRK : CRM, ik: .955 });
      // podlaha kabiny a kokpitu, přepážka
      B.geo('int', new THREE.BoxGeometry(8.6, .04, 2.0), MX(THREE, 1.6, .8, 0), CARP);
      // kožená sedadla: kokpit 2, kabina 4 proti sobě (club), stolek se dřevem, opěrky
      const seat = (x, z, face, c, c2) => { const f = face; B.geo('int', new THREE.BoxGeometry(.62, .16, .58), MX(THREE, x, .98, z), c); B.geo('int', new THREE.BoxGeometry(.16, .72, .58), MX(THREE, x - f * .3, 1.38, z, 0, 0, f * .12), c);
        B.geo('int', new THREE.BoxGeometry(.14, .2, .42), MX(THREE, x - f * .34, 1.86, z), c2); for (const s of [-1, 1]) B.geo('int', new THREE.BoxGeometry(.5, .12, .08), MX(THREE, x, 1.13, z + s * .32), c2); B.geo('int', new THREE.BoxGeometry(.5, .18, .5), MX(THREE, x, .89, z), DRK) };
      seat(4.15, .5, 1, TAN, TAN2); seat(4.15, -.5, 1, TAN, TAN2);
      for (const z of [-.52, .52]) { seat(.25, z, 1, TAN, TAN2); seat(2.55, z, -1, TAN, TAN2) }
      B.geo('int', new THREE.BoxGeometry(.8, .05, .7), MX(THREE, 1.4, 1.38, 0), WOOD); B.geo('int', new THREE.CylinderGeometry(.06, .08, .55, 10), MX(THREE, 1.4, 1.08, 0), MET);
      for (const z of [-1.0, 1.0]) B.geo('int', new THREE.BoxGeometry(4.2, .06, .05), MX(THREE, 1.4, 1.55, z * .99), WOOD);   // dřevěná lišta
      // přístrojová deska se 4 obrazovkami, středový pult
      B.geo('int', new THREE.BoxGeometry(.5, .32, 1.9), MX(THREE, 5.0, 1.55, 0, 0, 0, -.35), DRK); B.geo('int', new THREE.BoxGeometry(.9, .5, .3), MX(THREE, 4.65, 1.12, 0), DRK);
      for (const z of [-.72, -.28, .28, .72]) B.geo('glow', new THREE.PlaneGeometry(.34, .25), MX(THREE, 4.79, 1.6, z, 0, -PI / 2, 0).multiply(MX(THREE, 0, 0, 0, -.35, 0, 0)), lc(0x6fb4ff));
      // sponsony podvozku a kola (zatahovací: skupina gear)
      for (const sd of [-1, 1]) { B.geo('paint', new THREE.SphereGeometry(1, 20, 12), MX(THREE, .4, .78, sd * 1.12, 0, 0, 0, [1.45, .32, .36]), GR); B.geo('paint', new THREE.BoxGeometry(.6, .06, .05), MX(THREE, 3.0, .63, sd * 1.06), GRD) }
      // motory nahoře (dvě gondoly), sání s mřížkou, výstupy šikmo ven, kapotáž převodovky
      for (const sd of [-1, 1]) { const pr = [[1.9, 0], [1.88, .18], [1.6, .3], [.6, .33], [-1.2, .32], [-1.8, .24], [-2.0, .16]].map(k => new THREE.Vector2(k[1], k[0])); const lg = new THREE.LatheGeometry(pr, 22); lg.rotateZ(-PI / 2);
        B.geo('paint', lg, MX(THREE, 0, 2.72, sd * .5, 0, 0, 0, [1, 1, 1.15]), GR); B.geo('dark', new THREE.CircleGeometry(.2, 16), MX(THREE, 1.9, 2.72, sd * .5, 0, PI / 2, 0), BLK);
        const [ge, me] = cylAB(THREE, [-1.85, 2.76, sd * .52], [-2.35, 2.82, sd * .78], .17, .2, 14); B.geo('dark', ge, me, BLK);
        B.geo('paint', new THREE.BoxGeometry(.5, .04, .05), MX(THREE, .9, 3.03, sd * .5), TEAL) }
      { const pr = [[2.1, 0], [1.9, .28], [1.2, .42], [-.6, .45], [-1.6, .3], [-2.3, 0]].map(k => new THREE.Vector2(k[1], k[0])); const lg = new THREE.LatheGeometry(pr, 24); lg.rotateZ(-PI / 2); B.geo('paint', lg, MX(THREE, .2, 2.62, 0, 0, 0, 0, [1, .75, 1.2]), GR) }
      B.geo('dark', new THREE.CylinderGeometry(.13, .18, .5, 12), MX(THREE, spec.hub[0], 3.3, 0), DRK);
      // ocas: kýl (šípovitý), stabilizátor s koncovými ploškami, ostruha, kryt hřídele
      { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(.95, 0); sh.lineTo(.55, 1.95); sh.lineTo(-.15, 2.0); sh.lineTo(-.25, .2); sh.lineTo(0, 0); const eg = new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }); eg.translate(0, 0, -.06);
        B.geo('paint', eg, MX(THREE, -8.0, 2.0, 0), (x, y) => y > 3.4 ? TEAL : GR) }
      for (const sd of [-1, 1]) { B.geo('paint', new THREE.BoxGeometry(.62, .07, 1.55), MX(THREE, -6.5, 2.08, sd * 1.05, 0, 0, 0), GR); B.geo('paint', new THREE.BoxGeometry(.6, .5, .05), MX(THREE, -6.52, 2.12, sd * 1.82), GR) }
      B.geo('dark', new THREE.BoxGeometry(.5, .05, .06), MX(THREE, -7.55, 1.72, 0, 0, 0, .4), DRK);
      // anténky, kamera pod nosem, stěrače, kliky
      B.geo('dark', new THREE.BoxGeometry(.04, .3, .14), MX(THREE, -1.4, 2.55, 0, 0, 0, -.3), DRK); B.geo('dark', new THREE.SphereGeometry(.14, 12, 8), MX(THREE, 5.75, .62, 0), BLK);
      for (const z of [-.32, .32]) B.geo('dark', new THREE.BoxGeometry(.03, .5, .03), MX(THREE, 5.95, 1.75, z, 0, 0, -.6), BLK);
      // nápisy HOF-ONE (ocasní nosník, obě strany), imatrikulace OK-HOF
      const dm = decal(THREE, 'HOF-ONE', 2.6, .5, '#f3f4f2'), dr = decal(THREE, 'OK-HOF', 1.1, .26, '#1fd6c6');
      for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .5), dm); p.position.set(-5.2, 1.99, sd * (H.zAt(-5.2, 1.99) + .012)); p.rotation.y = sd > 0 ? 0 : PI; p.rotation.z = sd > 0 ? .02 : -.02; g.add(p);
        const q = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .26), dr); q.position.set(-2.95, 1.72, sd * (H.zAt(-2.95, 1.72) + .012)); q.rotation.y = sd > 0 ? -.22 : PI + .22; g.add(q) }
    } else {
      const S = [[4.62, .92, .96, .02, 2, 2], [4.45, .76, 1.28, .34, 2.2, 2.2], [4.1, .62, 1.62, .62, 2.4, 2.3], [3.5, .5, 1.92, .78, 2.6, 2.4], [2.7, .46, 2.12, .84, 3.0, 2.6], [1.6, .45, 2.2, .86, 3.4, 2.9],
        [.2, .46, 2.22, .86, 3.6, 3.0], [-1.0, .5, 2.2, .82, 3.4, 2.9], [-1.8, .62, 2.12, .74, 3.0, 2.7], [-2.35, .92, 2.02, .5, 2.6, 2.5], [-3.2, 1.22, 1.96, .3, 2.3, 2.3], [-4.8, 1.45, 1.9, .22, 2.1, 2.1], [-5.3, 1.5, 1.9, .2, 2, 2]];
      const sideWin = (x, t, a, b, t0, t1) => x < a && x > b && ((t > t0 && t < t1) || (t > PI - t1 && t < PI - t0));
      const win = (x, t) => (x < 4.15 && x > 3.0 && t > .38 && t < PI - .38) || sideWin(x, t, 3.0, 2.2, .02, 1.05) || (x < 4.05 && x > 3.2 && ((t > -.35 && t < .1) || (t > PI - .1 && t < PI + .35)))
        || sideWin(x, t, 1.95, .95, .2, .9) || sideWin(x, t, .75, -.25, .2, .9);
      // nátěr (sRGB hex): červený spodek, bílý vršek, žlutý reflexní pruh s bílou linkou, červená záď, spáry dveří
      const paintT = (x, y, t, sn) => { const st = 1.08 + .02 * x; if (Math.abs(y - st) < .085 && x > -5.0) return 0xf2c200;
        if (Math.abs(y - (st + .115)) < .016 && x > -5.0 && x < 4.2) return 0xf5f5f2; for (const dx of [2.1, .85, -.6, -1.45]) if (Math.abs(x - dx) < .013 && y > .6 && y < 2.1) return 0x6e0a16;
        if (y > st + .085) return x < -2.6 && y > 1.62 ? 0xc4142a : 0xf5f5f2; return 0xc4142a };
      H = hull(B, S, { win, paintT, frame: 0x0b0c0d, tw: MOB ? 1024 : 2048, th: MOB ? 256 : 512, nt: MOB ? 44 : 60, dx: x => x > 3 ? .07 : x > 2 ? .1 : x > -2.4 ? .13 : .28, must: [4.15, 3.0, 2.2, 1.95, .95, .75, -.25, 4.05, 3.2], inner: [4.3, -2.2], innerC: (x, y) => y < .72 ? lc(0x3d4247) : x > 2.9 ? DRK : lc(0xd9dde0), ik: .95 });
      B.geo('int', new THREE.BoxGeometry(6.2, .04, 1.5), MX(THREE, .9, .68, 0), lc(0x3d4247));
      // nosítka (bílá s oranžovým popruhem), sedadla posádky (modrá), skříně s vybavením, defibrilátor
      B.geo('int', new THREE.BoxGeometry(2.0, .14, .58), MX(THREE, .2, 1.0, .25), WHT); B.geo('int', new THREE.BoxGeometry(.5, .16, .5), MX(THREE, -.55, 1.12, .25), lc(0xe98a22));
      B.geo('int', new THREE.BoxGeometry(2.0, .05, .05), MX(THREE, .2, .9, .25), MET);
      const seat = (x, z, f) => { B.geo('int', new THREE.BoxGeometry(.5, .13, .48), MX(THREE, x, .95, z), NAVY); B.geo('int', new THREE.BoxGeometry(.12, .62, .48), MX(THREE, x - f * .25, 1.32, z), NAVY) };
      seat(2.75, .42, 1); seat(2.75, -.42, 1); seat(1.4, -.45, -1); seat(-.4, -.48, 1);
      B.geo('int', new THREE.BoxGeometry(.9, .9, .3), MX(THREE, -1.25, 1.2, -.55), lc(0xd5d9dc)); B.geo('int', new THREE.BoxGeometry(.3, .22, .2), MX(THREE, -1.25, 1.75, -.55), lc(0xf2c200));
      B.geo('int', new THREE.BoxGeometry(.4, .3, 1.5), MX(THREE, 3.35, 1.4, 0, 0, 0, -.35), DRK);
      for (const z of [-.42, 0, .42]) B.geo('glow', new THREE.PlaneGeometry(.3, .2), MX(THREE, 3.53, 1.45, z, 0, -PI / 2, 0).multiply(MX(THREE, 0, 0, 0, -.35, 0, 0)), lc(0x77e0a0));
      // ližiny: dvě trubky s ohnutou špičkou, příčníky k trupu
      for (const sd of [-1, 1]) { const z = sd * 1.05; const [g1, m1] = cylAB(THREE, [-1.55, .1, z], [1.7, .1, z], .055, .055, 10); B.geo('dark', g1, m1, DRK); const [g2, m2] = cylAB(THREE, [1.7, .1, z], [2.15, .3, z], .055, .05, 10); B.geo('dark', g2, m2, DRK);
        for (const x of [-1.0, 1.15]) { const [g3, m3] = cylAB(THREE, [x, .1, z], [x, .5, sd * .62], .05, .05, 8); B.geo('dark', g3, m3, DRK) } }
      for (const x of [-1.0, 1.15]) { const [g3, m3] = cylAB(THREE, [x, .5, -.62], [x, .5, .62], .05, .05, 8); B.geo('dark', g3, m3, DRK) }
      // motory a kapotáž, výstupy
      { const pr = [[1.7, 0], [1.5, .3], [.9, .42], [-1.0, .45], [-2.0, .32], [-2.6, 0]].map(k => new THREE.Vector2(k[1], k[0])); const lg = new THREE.LatheGeometry(pr, 22); lg.rotateZ(-PI / 2); B.geo('paint', lg, MX(THREE, 0, 2.28, 0, 0, 0, 0, [1, .78, 1.55]), (x, y) => y > 2.45 ? WHT : RED) }
      for (const sd of [-1, 1]) { const [ge, me] = cylAB(THREE, [-2.0, 2.4, sd * .38], [-2.4, 2.48, sd * .62], .13, .15, 12); B.geo('dark', ge, me, BLK); B.geo('dark', new THREE.BoxGeometry(.4, .14, .04), MX(THREE, .8, 2.4, sd * .66), BLK) }
      B.geo('dark', new THREE.CylinderGeometry(.11, .15, .45, 12), MX(THREE, spec.hub[0], 2.98, 0), DRK);
      // fenestron: prstenec, kýl nad ním, stabilizátor s koncovými ploškami
      { const tg = new THREE.TorusGeometry(.6, .16, 10, 28); B.geo('paint', tg, MX(THREE, spec.tr[0], spec.tr[1], 0), RED); const cg = new THREE.CylinderGeometry(.6, .6, .3, 28, 1, true); B.geo('dark', cg, MX(THREE, spec.tr[0], spec.tr[1], 0, PI / 2, 0, 0), DRK);
        const sh = new THREE.Shape(); sh.moveTo(-.55, 0); sh.lineTo(.5, 0); sh.lineTo(.15, 1.0); sh.lineTo(-.45, 1.05); sh.lineTo(-.55, 0); const eg = new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2 }); eg.translate(0, 0, -.05);
        B.geo('paint', eg, MX(THREE, spec.tr[0] - .05, spec.tr[1] + .55, 0), (x, y) => y > spec.tr[1] + 1.3 ? WHT : RED);
        const sh2 = new THREE.Shape(); sh2.moveTo(-.4, -.45); sh2.lineTo(.45, -.45); sh2.lineTo(.2, .2); sh2.lineTo(-.45, .25); const e2 = new THREE.ExtrudeGeometry(sh2, { depth: .08, bevelEnabled: false }); e2.translate(0, 0, -.04);
        B.geo('paint', e2, MX(THREE, spec.tr[0] - .35, spec.tr[1] - .55, 0, 0, 0, 0), RED);
        for (const sd of [-1, 1]) { B.geo('paint', new THREE.BoxGeometry(.55, .06, 1.0), MX(THREE, -4.2, 1.55, sd * .65), RED); B.geo('paint', new THREE.BoxGeometry(.5, .42, .05), MX(THREE, -4.22, 1.6, sd * 1.15), YEL) } }
      B.geo('dark', new THREE.SphereGeometry(.12, 10, 8), MX(THREE, 4.1, .55, 0), BLK);
      B.geo('lamp', new THREE.CylinderGeometry(.14, .14, .08, 12), MX(THREE, 2.0, .44, .3), lc(0xffffff));   // světlomet pod trupem
      const dm = decal(THREE, 'MEDICOPTER', 2.2, .28, '#c4142a'), d2 = decal(THREE, '112', .7, .42, '#c4142a'), d3 = decal(THREE, 'HOF 112', 1.4, .3, '#ffffff');
      for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .28), dm); p.position.set(.55, 1.37, sd * (H.zAt(.55, 1.37) + .012)); p.rotation.y = sd > 0 ? 0 : PI; g.add(p);
        const q = new THREE.Mesh(new THREE.PlaneGeometry(.7, .42), d2); q.position.set(-1.35, 1.62, sd * (H.zAt(-1.35, 1.62) + .012)); q.rotation.y = sd > 0 ? -.12 : PI + .12; g.add(q);
        const r = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .3), d3); r.position.set(-4.0, 1.68, sd * (H.zAt(-4.0, 1.68) + .012)); r.rotation.y = sd > 0 ? 0 : PI; g.add(r) }
    }
    // --- materiály ---
    const MAT = {
      paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: own ? .28 : .36, metalness: own ? .55 : .15, envMapIntensity: .9 }),
      skin: new THREE.MeshStandardMaterial({ map: (() => { const t = new THREE.CanvasTexture(H.tex); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t })(), roughness: own ? .28 : .36, metalness: own ? .55 : .15, envMapIntensity: .9 }),
      int: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: 0, envMapIntensity: .4 }),
      glass: new THREE.MeshStandardMaterial({ color: own ? 0x24323a : 0x3a4a52, transparent: true, opacity: own ? .5 : .4, roughness: .04, metalness: .6, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide }),
      dark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .5 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      lamp: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    };
    const meshes = B.build(MAT, g, true); if (meshes.glass) meshes.glass.renderOrder = 2;
    // --- hlavní rotor (skupina na ose, otáčí se kolem y) ---
    const rot = new THREE.Group(); rot.position.set(spec.hub[0], spec.hub[1], spec.hub[2]); g.add(rot);
    { const RB = bag(THREE), bg = blade(THREE, spec.R, .55, own ? .42 : .3, own ? .3 : .24, -.14, .12);
      for (let k = 0; k < spec.nb; k++) { const a = k / spec.nb * 2 * PI; RB.geo('bl', bg, MX(THREE, 0, .02, 0, 0, a, 0), (x, y, z) => { const r = Math.hypot(x, z); return r > spec.R - .45 ? (own ? TEAL : YEL) : lc(0x2a2d31) });
        const [ga, ma] = cylAB(THREE, [Math.cos(a) * .15, 0, -Math.sin(a) * .15], [Math.cos(a) * .62, .02, -Math.sin(a) * .62], .07, .06, 8); RB.geo('hub', ga, ma, MET) }
      RB.geo('hub', new THREE.CylinderGeometry(.3, .36, .2, 16), MX(THREE, 0, 0, 0), lc(0x44484d)); RB.geo('hub', new THREE.SphereGeometry(.3, 16, 8, 0, 2 * PI, 0, PI / 2), MX(THREE, 0, .1, 0, 0, 0, 0, [1, .55, 1]), own ? GR : WHT);
      RB.build({ bl: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .3 }), hub: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .6 }) }, rot, true) }
    // rozmazaný kotouč při vysokých otáčkách
    const disc = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), gr = x.createRadialGradient(128, 128, 20, 128, 128, 128);
      gr.addColorStop(0, 'rgba(30,32,36,0)'); gr.addColorStop(.25, 'rgba(30,32,36,.16)'); gr.addColorStop(.9, 'rgba(30,32,36,.13)'); gr.addColorStop(.96, own ? 'rgba(31,214,198,.35)' : 'rgba(242,194,0,.35)'); gr.addColorStop(1, 'rgba(30,32,36,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
      const t = new THREE.CanvasTexture(c); const m = new THREE.Mesh(new THREE.CircleGeometry(spec.R, 48), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -PI / 2; m.position.set(spec.hub[0], spec.hub[1] + .04, 0); m.renderOrder = 3; m.visible = false; g.add(m); return m })();
    // --- ocasní rotor / fenestron (osa z) ---
    const tr = new THREE.Group(); tr.position.set(spec.tr[0], spec.tr[1], spec.tr[2]); g.add(tr);
    { const TB = bag(THREE); for (let k = 0; k < spec.trN; k++) { const a = k / spec.trN * 2 * PI, bg = new THREE.BoxGeometry(spec.trR - .08, .018, spec.fen ? .09 : .16); bg.translate((spec.trR - .08) / 2 + .08, 0, 0);
        TB.geo('bl', bg, MX(THREE, 0, 0, 0, PI / 2, 0, 0).multiply(MX(THREE, 0, 0, 0, 0, a, 0)).multiply(MX(THREE, 0, 0, 0, .25, 0, 0)), spec.fen ? lc(0x3a3d41) : (x, y) => Math.hypot(x, y) > spec.trR - .2 ? TEAL : lc(0x2a2d31)) }
      TB.geo('bl', new THREE.CylinderGeometry(.09, .09, .14, 12), MX(THREE, 0, 0, 0, PI / 2, 0, 0), MET);
      TB.build({ bl: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .4, side: THREE.DoubleSide }) }, tr, false) }
    // --- podvozek (soukromý: kola, zatahují se), světla ---
    const gear = new THREE.Group(); g.add(gear);
    if (spec.wheels) { const GB = bag(THREE), tyre = new THREE.CylinderGeometry(.3, .3, .22, 18), rim = new THREE.CylinderGeometry(.17, .17, .235, 14);
      const wh = (x, z, y) => { GB.geo('t', tyre, MX(THREE, x, y, z, PI / 2, 0, 0), lc(0x121212)); GB.geo('m', rim, MX(THREE, x, y, z, PI / 2, 0, 0), lc(0xb8bcc0)); const [ga, ma] = cylAB(THREE, [x, y, z * .82], [x, .78, z * .82], .07, .07, 8); GB.geo('m', ga, ma, lc(0x9aa0a6)) };
      for (const sd of [-1, 1]) wh(.4, sd * 1.22, .3); wh(4.95, .16, .27); wh(4.95, -.16, .27);
      GB.build({ t: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .7 }) }, gear, true) }
    const lamp = (c, x, y, z, s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s || .07, 10, 8), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); m.position.set(x, y, z); g.add(m); return m };
    const nav = own ? [lamp(0xff2020, .4, .92, -1.48), lamp(0x20ff40, .4, .92, 1.48), lamp(0xffffff, -8.1, 2.1, 0)] : [lamp(0xff2020, -4.22, 1.58, -1.18), lamp(0x20ff40, -4.22, 1.58, 1.18), lamp(0xffffff, -5.35, 1.7, 0)];
    const beacon = [lamp(0xff1a10, own ? -1.2 : -1.1, own ? 2.95 : 2.58, 0, .09), lamp(0xff1a10, own ? 2.0 : 1.4, own ? .55 : .43, 0, .08)];
    const strobe = [lamp(0xffffff, own ? -6.5 : -4.22, own ? 2.12 : 1.85, own ? 1.84 : 1.17, .06), lamp(0xffffff, own ? -6.5 : -4.22, own ? 2.12 : 1.85, own ? -1.84 : -1.17, .06)];
    if (!own) for (const z of [-.5, .5]) beacon.push(lamp(0x2a6bff, 1.8, 2.24, z, .07));   // modré majáky záchranky
    // přistávací světlo (reflektor; zapne se ve tmě za letu)
    // světlomet: jen svítící čočka a slabý kužel světla (bez skutečného světla – další světlo ve scéně by zpomalilo všechny materiály)
    const land = new THREE.Group(); land.position.set(own ? 5.6 : 3.7, own ? .62 : .5, 0); g.add(land); land.add(new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff6e0, toneMapped: false })));
    { const cg = new THREE.ConeGeometry(4, 22, 20, 1, true); cg.translate(0, -11, 0); const cm = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xfff2d0, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); cm.rotation.z = .96; land.add(cm) } land.visible = false;
    g.traverse(o => { if (o.isMesh) o.matrixAutoUpdate = true });
    return { g, rot, disc, tr, gear, nav, beacon, strobe, land, spec, H };
  };


  // ================================================================ heliporty u domu tvůrce a u nemocnice (stavby 'heli' navíc k mapě)
  // H(x, z) = terén (m n. m.). Vrací položky jako D.bld: [cx, cz, úhel, L, W, 'heli', volby, y].
  const pipF = (x, z, P) => { let c = false; const n = P.length >> 1; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = P[2 * i], zi = P[2 * i + 1], xj = P[2 * j], zj = P[2 * j + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c } return c };
  const segDF = (x, z, P) => { let d = 1e9; for (let k = 0, n = P.length; k < n; k += 2) { const ax = P[k], az = P[k + 1], bx = P[(k + 2) % n], bz = P[(k + 3) % n], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9; let t = ((x - ax) * dx + (z - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)) } return d };
  // volná rovná plocha: daleko od domů, silnic, stromů a vody (pro heliport nemocnice i pro přistání medicopteru u výjezdu)
  // prostorový index mapy (buňky 50 m): domy, body silnic, objekty, body řek; vodní plochy zvlášť
  let IX = null;
  function index(D) { if (IX && IX.D === D) return IX; const C = 50, M = new Map(), k = (a, b) => (a + 4096) * 8192 + b + 4096, put = (x, z, o) => { const kk = k(Math.floor(x / C), Math.floor(z / C)); let l = M.get(kk); if (!l) M.set(kk, l = { b: [], r: [], o: [], v: [] }); return l };
    for (const b of D.b || []) { const P = b[9]; if (!P || P.length < 6) continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < P.length; i += 2) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 1]); z1 = Math.max(z1, P[i + 1]) }
      for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++) for (let c = Math.floor(z0 / C); c <= Math.floor(z1 / C); c++) { const kk = k(a, c); let l = M.get(kk); if (!l) M.set(kk, l = { b: [], r: [], o: [], v: [] }); l.b.push(P) } }
    for (const r of D.roads || []) { const t = r[3], hw = (r[0] || 6) / 2 + (r[2] ? 2 : 0); for (let i = 0; i < t.length; i += 3) put(t[i], t[i + 1]).r.push(t[i], t[i + 1], hw) }
    for (const o of D.obj || []) put(o[1], o[2]).o.push(o[1], o[2]);
    for (const r of D.rivers || []) { const P = r.p || []; for (let i = 0; i < P.length; i += 2) put(P[i], P[i + 1]).v.push(P[i], P[i + 1]) }
    IX = { D, C, M, k, W: (D.w || []).filter(w => w[1] && w[1].length > 5) }; return IX }
  function clearAt(D, H, x, z, R, roadM) { const X = index(D), C = X.C, rr = R + roadM + 14, seen = new Set();
    for (let a = Math.floor((x - rr) / C); a <= Math.floor((x + rr) / C); a++) for (let c = Math.floor((z - rr) / C); c <= Math.floor((z + rr) / C); c++) { const l = X.M.get(X.k(a, c)); if (!l) continue;
      for (const P of l.b) { if (seen.has(P)) continue; seen.add(P); if (pipF(x, z, P) || segDF(x, z, P) < R) return false }
      for (let i = 0; i < l.r.length; i += 3) { const dx = l.r[i] - x, dz = l.r[i + 1] - z, m = roadM + l.r[i + 2]; if (dx * dx + dz * dz < m * m) return false }
      for (let i = 0; i < l.o.length; i += 2) { const dx = l.o[i] - x, dz = l.o[i + 1] - z; if (dx * dx + dz * dz < (R - 2) * (R - 2)) return false }
      for (let i = 0; i < l.v.length; i += 2) { const dx = l.v[i] - x, dz = l.v[i + 1] - z; if (dx * dx + dz * dz < (R + 12) * (R + 12)) return false } }
    for (const w of X.W) { const P = w[1]; if (pipF(x, z, P) || segDF(x, z, P) < R) return false }
    if (H) { let lo = 1e9, hi = -1e9; for (let a = 0; a < 8; a++) { const y = H(x + Math.cos(a * PI / 4) * R * .7, z + Math.sin(a * PI / 4) * R * .7); lo = Math.min(lo, y); hi = Math.max(hi, y) } const y0 = H(x, z); lo = Math.min(lo, y0); hi = Math.max(hi, y0); if (hi - lo > R * .12) return false }
    return true }
  HF.bases = function (D, H) {
    const out = [];
    try { const M = D.home; if (M) { const u = 13, v = 33.5, x = M.ox + M.dx * u + M.nx * v, z = M.oz + M.dz * u + M.nz * v; out.push([+x.toFixed(2), +z.toFixed(2), +Math.atan2(M.dz, M.dx).toFixed(4), 15, 15, 'heli', { st: 0, hk: 1, base: 'own' }, M.y]) } } catch (e) { }
    try { const q = (D.poi || []).find(p => p[0] === 'Nemocnice'); if (q) { const [px, pz] = q[1]; let best = null, bs = 1e9;
        for (let r = 24; r <= 190 && !best; r += 6) for (let a = 0; a < 2 * PI; a += 6 / r) { const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r; if (!clearAt(D, H, x, z, 17, 12)) continue; const sc = r; if (sc < bs) { bs = sc; best = [x, z] } }
        if (best) { let y = 0, n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { y += H(best[0] + i * 8, best[1] + j * 8); n++ } out.push([+best[0].toFixed(2), +best[1].toFixed(2), +Math.atan2(pz - best[1], px - best[0]).toFixed(4), 22, 22, 'heli', { st: 0, hk: 2, base: 'med' }, +(y / n).toFixed(2)]) } } } catch (e) { }
    HF._bases = out; return out };

  // ================================================================ hra
  const S = { W: null, D: null, Y0: 0, H: [], pilot: null, last: 0, net: 0, rk: [], ui: null, cam: 0, lock: null, lockI: 0, cd: 0, cands: null, sndOk: false, BG: null, vec: null, said: {} };
  HF.S = S;
  const now = () => (root.AIRSHOW && root.AIRSHOW.now ? root.AIRSHOW.now() : Date.now() / 1000) + (S.toff || 0);
  const adm = () => { try { return typeof isAdm === 'function' && isAdm() } catch (e) { return false } };
  const say = (t, ms) => { try { if (typeof toast === 'function') toast(t, ms) } catch (e) { } };
  const inB = () => { try { return typeof MAPID !== 'undefined' && MAPID === 'mesto' && typeof WORLD !== 'undefined' && WORLD === S.W } catch (e) { return false } };
  const gnd = (x, z, y) => { const W = S.W; let h = W.ground(x, z, y); const t = roofAt(x, z, y); if (t != null && t > h) h = t; return h };

  // domy jako překážky (půdorys + výška) v mřížce 32 m
  function bgrid(D, Y0) { const G = new Map(), C = 32, k = (a, b) => (a + 4096) * 8192 + b + 4096;
    for (const b of D.b || []) { const P = b[9]; if (!P || P.length < 6) continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < P.length; i += 2) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 1]); z1 = Math.max(z1, P[i + 1]) }
      const e = { P, y0: b[2] - Y0, y1: b[3] - Y0 + Math.max(0, +b[7] || 0) + .4, bb: [x0, x1, z0, z1] };
      for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++) for (let c = Math.floor(z0 / C); c <= Math.floor(z1 / C); c++) { const kk = k(a, c); let l = G.get(kk); if (!l) G.set(kk, l = []); l.push(e) } }
    return { at(x, z) { return G.get(k(Math.floor(x / C), Math.floor(z / C))) || null } } }
  // nejvyšší střecha domu v (x, z) pod výškou y + 2 (přistání na rovné střeše); null = žádný dům
  function roofAt(x, z, y) { if (!S.BG) return null; const l = S.BG.at(x, z); if (!l) return null; let best = null;
    for (const e of l) { if (x < e.bb[0] || x > e.bb[1] || z < e.bb[2] || z > e.bb[3] || !pipF(x, z, e.P)) continue; if (y == null || e.y1 <= y + 2) { if (best == null || e.y1 > best) best = e.y1 } } return best }
  function inHouse(x, z, y) { if (!S.BG) return false; const l = S.BG.at(x, z); if (!l) return false; for (const e of l) if (x >= e.bb[0] && x <= e.bb[1] && z >= e.bb[2] && z <= e.bb[3] && y < e.y1 - .3 && y > e.y0 - 1 && pipF(x, z, e.P)) return true; return false }

  HF.world = function (W, D, Y0) {
    S.W = W; S.D = D; S.Y0 = Y0; S.H = []; S.pilot = null; S.rk.length = 0; S.cands = null;
    try { S.BG = bgrid(D, Y0) } catch (e) { S.BG = null }
    // auta narážejí do stojících vrtulníků: jejich kvádry se přidají do seznamu buňky (obal W.cell)
    const c0 = W.cell, tmp = [];
    W.cell = function (x, z) { const l = c0.call(W, x, z); let hit = false; for (const h of S.H) { if (!h.bi) continue; const dx = x - h.p[0], dz = z - h.p[2]; if (dx * dx + dz * dz < 400) { hit = true; break } } if (!hit) return l;
      let n = 0; if (l) for (let i = 0; i < l.length; i++) tmp[n++] = l[i]; for (const h of S.H) { if (!h.bi) continue; const dx = x - h.p[0], dz = z - h.p[2]; if (dx * dx + dz * dz < 400) for (const i of h.bi) tmp[n++] = i } tmp.length = n; return tmp };
  };

  // model + stav vrtulníku
  function mk(id, kind, M, x, y, z, yaw) {
    const sp = M.spec, h = { id, kind, M, spec: sp, base: { x, y, z, yaw }, p: [x, y, z], v: [0, 0, 0], yaw, pit: 0, rol: 0, yr: 0, th: 0, phs: 0, spool: 0, rot: Math.random() * 6, land: true, eng: false, gk: 1, crash: 0, ai: null, rem: null, moved: false, bi: null, snd: null, dmg: 0 };
    // kvádr trupu pro auta (stojí-li vrtulník na zemi)
    try { const W = S.W, L = sp.L * .82, b = { cx: x, cy: y + 1.4, cz: z, hx: L / 2, hy: 1.3, hz: sp.mil ? 1.3 : 1.15, yaw: yaw, c: Math.cos(yaw), s: Math.sin(yaw), heli: id }; W.boxes.push(b); h.bi = [W.boxes.length - 1]; h.box = b } catch (e) { }
    S.H.push(h); pose(h); return h }
  function boxSync(h) { const b = h.box; if (!b) return; const on = h.land && !h.crash && !h.hide; const c = Math.cos(h.yaw), s = Math.sin(h.yaw), off = -h.spec.L * .06;
    b.cx = h.p[0] + c * off; b.cz = h.p[2] - s * off; b.cy = on ? h.p[1] + 1.4 : -1000; b.yaw = h.yaw; b.c = Math.cos(h.yaw); b.s = Math.sin(h.yaw) }
  function pose(h) { const g = h.M.g; g.position.set(h.p[0], h.p[1], h.p[2]); g.rotation.order = 'YZX'; g.rotation.set(h.rol, h.yaw, h.pit); g.visible = !h.hide; boxSync(h) }
  HF.decor = function (THREE, G, W, opt) {
    opt = opt || {}; const MOB = !!opt.MOB; if (W !== S.W) return; const X = W.STV;
    if (X && X.items) for (const it of X.items) { if (it.k !== 'heli') continue; const hk = it.o.hk | 0; if (!hk) continue;
      const kind = hk === 1 ? 'own' : hk === 2 ? 'med' : 'mil', id = it.o.base || ('e' + it.i), y = it.top != null ? it.top : it.y;
      try { let M; if (kind === 'mil') { const o = root.HELI && root.HELI._miBuild ? root.HELI._miBuild() : null; if (!o) continue; G.add(o); M = milParts(o) } else { M = HF.build(THREE, kind, { MOB }); G.add(M.g) }
        M.g.traverse(q => { if (q.isMesh) { q.castShadow = !MOB || q.geometry.attributes.position.count > 2000; q.receiveShadow = true } });
        const h = mk(id, kind, M, it.x, y + .02, it.z, -it.b[2] + (it.o.base === 'own' ? PI : 0)); h.it = it; if (id === 'med') h.ai = { on: true } } catch (e) { console.warn('vrtulník', id, e) } }
    // armádní Mi-28 ze stojánky na letišti (exponáty)
    try { const A = W.AIR; if (A && A.ex) A.ex.forEach((e, i) => { if (!e.obj || !/mi28/.test(e.k)) return; const M = milParts(e.obj), h = mk('mil' + i, 'mil', M, e.x, A.y0 + .05, e.z, e.yaw); if (e.box) e.box.cy = -1000 }) } catch (e) { console.warn('Mi-28', e) }
  };
  function milParts(o) { return { g: o, rot: o.getObjectByName('rotor'), tr: o.getObjectByName('tailrotor'), disc: o.getObjectByName('disc'), nav: o.getObjectByName('nav') ? [o.getObjectByName('nav')] : [], beacon: [], strobe: [], land: null, gear: null,
      spec: { R: 8.6, nb: 5, hub: [.05, 4.06, 0], tr: [-9.55, 3.45, .42], wheels: true, L: 17.2, mass: 10.5, name: 'Mi-28', cam: 1.3, mil: true } } }

  // ---------------------------------------------------------------- medicopter: jízdní řád podle sdílených hodin
  const CYC = 540;   // cyklus 9 min: klid na heliportu, výjezd nebo vyhlídkový let, návrat
  const rngF = s0 => { let s = ((Math.imul(s0 | 0, 2654435761) ^ 0x5bd1e995) >>> 0) % 2147483646 + 1; const f = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }; f(); f(); f(); return f };
  function cands() { if (S.cands) return S.cands; const D = S.D, H = (x, z) => S.W.ground(x, z) + S.Y0, out = []; const r = rngF(911);
    const R = D.roads || []; for (let k = 0; k < 900 && out.length < 60; k++) { const rd = R[Math.floor(r() * R.length)]; if (!rd) continue; const t = rd[3], i = Math.floor(r() * (t.length / 3)) * 3, x0 = t[i], z0 = t[i + 1];
      if (Math.abs(x0) > 1500 || Math.abs(z0) > 1100) continue; const a = r() * 2 * PI, d = 22 + r() * 30, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d; if (!clearAt(D, H, x, z, 14, 8)) continue; if (out.some(q => Math.hypot(q[0] - x, q[1] - z) < 150)) continue; out.push([x, z]) }
    S.cands = out; return out }
  // plán cyklu k: [{t0, t1, f(t) → stav}]
  const PLAN = new Map();
  function plan(h, k) { const key = h.id + ':' + k; let P = PLAN.get(key); if (P) return P; const r = rngF((k * 7919 + 17) % 2147483646 + 1), B = h.base, C = cands(), W = S.W;
    const type = r() < .2 ? 'rest' : r() < .72 ? 'call' : 'tour', segs = [], A = (t0, t1, f) => segs.push({ t0, t1, f });
    let t = 25 + r() * 70; const cruise = (x, z) => { let m = -1e9; for (let s = 0; s <= 1; s += .05) m = Math.max(m, W.ground(lerp(B.x, x, s), lerp(B.z, z, s))); return m + 95 };
    const fly = (a, b, ya, yb, v) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), T = Math.max(8, L / v * 1.35), yw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      return { T, f: (q, o) => { const s = sst(0, 1, q / T), sp = 6 * (q / T) * (1 - q / T); o.p[0] = lerp(a[0], b[0], s); o.p[2] = lerp(a[1], b[1], s); o.p[1] = lerp(ya, yb, sst(0, 1, q / T * 1.2)) + Math.sin(PI * q / T) * 15; o.yaw = yw; o.pit = -.16 * (1 - 2 * q / T) * Math.min(1, sp); o.rol = 0; o.spool = 1; o.land = false } } };
    const stay = (x, y, z, yw, sp0, sp1, T) => (q, o) => { o.p[0] = x; o.p[1] = y; o.p[2] = z; o.yaw = yw; o.pit = 0; o.rol = 0; o.spool = lerp(sp0, sp1, sst(0, 1, q / T)); o.land = true };
    const vert = (x, z, ya, yb, yw0, yw1, T) => (q, o) => { const s = sst(0, 1, q / T); o.p[0] = x; o.p[2] = z; o.p[1] = lerp(ya, yb, s); o.yaw = yw0 + wrapA(yw1 - yw0) * s; o.pit = 0; o.rol = 0; o.spool = 1; o.land = q < .3 && ya < yb };
    if (type === 'rest' || !C.length) { A(0, CYC, stay(B.x, B.y, B.z, B.yaw, 0, 0, 1)); P = { segs, type: 'rest' }; PLAN.set(key, P); return P }
    A(0, t, stay(B.x, B.y, B.z, B.yaw, 0, 0, 1)); A(t, t + 24, stay(B.x, B.y, B.z, B.yaw, 0, 1, 24)); t += 24;
    const pts = []; if (type === 'call') { const c = C[Math.floor(r() * C.length)]; pts.push(c) } else { const n = 3 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const a = r() * 2 * PI, d = 500 + r() * 900; pts.push([B.x + Math.cos(a) * d, B.z + Math.sin(a) * d]) } }
    let cur = [B.x, B.z], cy = B.y; const yC = Math.max(...pts.map(q => cruise(q[0], q[1])), B.y + 90), hd0 = Math.atan2(-(pts[0][1] - B.z), pts[0][0] - B.x);
    A(t, t + 16, vert(B.x, B.z, B.y, B.y + 30, B.yaw, hd0, 16)); t += 16; { const T = 14; A(t, t + T, vert(B.x, B.z, B.y + 30, yC, hd0, hd0, T)); t += T } cy = yC;
    for (let i = 0; i < pts.length; i++) { const q = pts[i], last = i === pts.length - 1, ty = type === 'call' ? W.ground(q[0], q[1]) + 35 : yC; const F = fly(cur, q, cy, ty, 48); A(t, t + F.T, F.f); t += F.T; cur = q; cy = ty }
    if (type === 'call') { const gy = W.ground(cur[0], cur[1]), yw = Math.atan2(-(cur[1] - B.z), cur[0] - B.x) + PI; A(t, t + 14, vert(cur[0], cur[1], cy, gy + .02, yw, yw, 14)); t += 14;
      const W8 = 70 + r() * 60; A(t, t + W8, stay(cur[0], gy + .02, cur[1], yw, 1, .35, 8)); t += W8; A(t, t + 10, stay(cur[0], gy + .02, cur[1], yw, .35, 1, 10)); t += 10; A(t, t + 14, vert(cur[0], cur[1], gy + .02, gy + 40, yw, yw + PI, 14)); t += 14; cy = gy + 40 }
    { const yb = B.y + 40, F = fly(cur, [B.x, B.z], cy, yb, 48); A(t, t + F.T, F.f); t += F.T } A(t, t + 18, vert(B.x, B.z, B.y + 40, B.y + .02, Math.atan2(-(B.z - cur[1]), B.x - cur[0]), B.yaw, 18)); t += 18;
    A(t, t + 28, stay(B.x, B.y, B.z, B.yaw, 1, 0, 28)); t += 28; if (t < CYC) A(t, CYC, stay(B.x, B.y, B.z, B.yaw, 0, 0, 1));
    P = { segs, type, site: type === 'call' ? cur : null, end: t }; PLAN.set(key, P); if (PLAN.size > 40) PLAN.delete(PLAN.keys().next().value); return P }
  const AIO = { p: [0, 0, 0], yaw: 0, pit: 0, rol: 0, spool: 0, land: true };
  function aiPose(h, T) { const k = Math.floor(T / CYC), q = T - k * CYC, P = plan(h, k); let sg = P.segs[P.segs.length - 1]; for (const s of P.segs) if (q >= s.t0 && q < s.t1) { sg = s; break } sg.f(q - sg.t0, AIO); AIO.ph = P.type; AIO.k = k; return AIO }

  // ---------------------------------------------------------------- vstup a let (pilot = admin)
  const I = { f: 0, y: 0, s: 0, c: 0 };
  function readIn() { const k = typeof keys !== 'undefined' ? keys : {}, T = typeof TOUCH !== 'undefined' ? TOUCH : null;
    let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), y = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0), s = (k.KeyE ? 1 : 0) - (k.KeyQ ? 1 : 0), c = (k.Space ? 1 : 0) - (k.ShiftLeft || k.ShiftRight ? 1 : 0);
    if (T && T.on) { f += (T.gas ? 1 : 0) - (T.brk ? 1 : 0); if (Math.abs(T.steer) > .001) y = T.steer; c += (T.up ? 1 : 0) - (T.dn ? 1 : 0); const hb = !!T.hand; if (hb && !S.thb) S.fireQ = true; S.thb = hb }
    try { const g = navigator.getGamepads && navigator.getGamepads()[0]; if (g) { const a = g.axes; if (Math.abs(a[1] || 0) > .12) f = -a[1]; if (Math.abs(a[0] || 0) > .12) y = -a[0]; if (Math.abs(a[2] || 0) > .12) s = a[2]; if (Math.abs(a[3] || 0) > .12) c = -a[3];
      c += (g.buttons[7] ? g.buttons[7].value : 0) - (g.buttons[6] ? g.buttons[6].value : 0); const fb = !!(g.buttons[0] && g.buttons[0].pressed); if (fb && !S.gpF) S.fireQ = true; S.gpF = fb } } catch (e) { }
    I.f = clamp(f, -1, 1); I.y = clamp(y, -1, 1); I.s = clamp(s, -1, 1); I.c = clamp(c, -1, 1) }
  function fly(h, dt) {
    const G = 9.81, p = h.p, v = h.v, sp = h.spec;
    if (h.crash) { h.crash += dt; const g0 = gnd(p[0], p[2], p[1]); v[1] -= G * dt; p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; h.rol += h.wr[0] * dt; h.pit += h.wr[1] * dt; h.yaw += h.wr[2] * dt;
      if (p[1] <= g0 + .4) { p[1] = g0 + .4; v[0] *= .5; v[2] *= .5; v[1] = Math.abs(v[1]) > 3 ? -v[1] * .2 : 0; for (let k = 0; k < 3; k++) h.wr[k] *= .5 }
      h.smk = (h.smk || 0) - dt; if (h.smk <= 0) { h.smk = .06; try { SMOKE.emit(p[0], p[1] + 1.5, p[2], (Math.random() - .5), 2 + Math.random() * 2, (Math.random() - .5), 3.5, 1, 4.5, .08, .08, .08, .55, -.3); FIRE.emit(p[0] + (Math.random() - .5) * 2, p[1] + 1, p[2] + (Math.random() - .5) * 2, 0, 1.5, 0, .5, 1, .3, 1, .5, .1, .9, -.5) } catch (e) { } }
      h.spool = Math.max(0, h.spool - dt * .5); return }
    const tgt = h.eng ? 1 : 0; h.spool += clamp(tgt - h.spool, -dt / 14, dt / 7); const lift = h.spool > .86;
    const cy = Math.cos(h.yaw), sy = Math.sin(h.yaw), fx = cy, fz = -sy, rx = sy, rz = cy;
    let u = v[0] * fx + v[2] * fz, w = v[0] * rx + v[2] * rz, vy = v[1]; const hs = Math.hypot(u, w), heavy = sp.mil ? .9 : sp.mass > 5 ? .95 : 1.08;
    const yrT = I.y * lerp(1.25, .65, clamp(hs / 80, 0, 1)) * heavy * (h.land ? (lift ? .4 : 0) : 1); h.yr += (yrT - h.yr) * Math.min(1, dt * 3.2); h.yaw += h.yr * dt;
    const thT = h.land ? 0 : (I.f !== 0 ? I.f * .36 : clamp(-u * .012, -.22, .22)); h.th += (thT - h.th) * Math.min(1, dt * 2.2 * heavy); h.phs += ((h.land ? 0 : I.s * .3) - h.phs) * Math.min(1, dt * 3);
    if (h.land) { u *= Math.exp(-dt * 5); w *= Math.exp(-dt * 5); vy = 0; if (lift && I.c > .2) { h.land = false; vy = 2.5 } }
    else { u += (1.6 * G * Math.tan(h.th) - 9.5e-4 * u * Math.abs(u) - (u < -12 ? .08 * (u + 12) * Math.abs(u + 12) : 0)) * dt; w += (1.6 * G * Math.tan(h.phs) - (.6 + .02 * hs) * w) * dt;
      const agl = p[1] - gnd(p[0], p[2], p[1]); let vyT = I.c > 0 ? 12 * I.c * heavy : I.c < 0 ? 9 * I.c : 0; if (agl > 700 && vyT > 0) vyT = 0; if (vyT < 0 && agl < 12) vyT = Math.max(vyT, -(1.6 + agl * .45));   // u země samo přibrzdí klesání
      if (!lift) vyT = -7; vy += (vyT - vy) * Math.min(1, dt * 2.2) }
    v[0] = u * fx + w * rx; v[2] = u * fz + w * rz; v[1] = vy;
    // hranice mapy
    const BX = S.W.miniBox; if (BX && !h.land) { if (p[0] < BX[0]) v[0] += 14 * dt; if (p[0] > BX[1]) v[0] -= 14 * dt; if (p[2] < BX[2]) v[2] += 14 * dt; if (p[2] > BX[3]) v[2] -= 14 * dt }
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    // země / střecha: jemné dosednutí = přistání, tvrdý dopad = havárie, voda = havárie
    const g0 = gnd(p[0], p[2], p[1]);
    if (p[1] <= g0) { const vn = -v[1], hz = Math.hypot(v[0], v[2]), wet = S.W.water && S.W.water(p[0], p[2]) > .4;
      if (!h.land) { if (wet) return crash(h, 'voda'); const e = Math.max(0, vn - 4) / 6 + Math.max(0, hz - 9) / 18; if (e > 1.5) return crash(h, 'dopad'); if (e > 0) { h.dmg = Math.min(1, h.dmg + e * .2); try { shake = Math.max(shake, .25 * e) } catch (x) { } } h.land = true; v[0] = v[1] = v[2] = 0; h.yr *= .3 }
      p[1] = g0 } else if (h.land && p[1] > g0 + .3) h.land = false;
    // překážky: body trupu a konce listů rotoru proti kvádrům (stěny, stromy, ploty, lampy) a domům
    if (!h.land || h.spool > .3) { const hit = obstacle(h); if (hit) { const sp2 = Math.hypot(v[0], v[1], v[2]); if (sp2 > 5 || hit.rotor) return crash(h, hit.rotor ? 'rotor' : 'náraz'); v[0] = -v[0] * .3; v[2] = -v[2] * .3; v[1] = Math.max(v[1], 0); p[0] += v[0] * dt * 3; p[2] += v[2] * dt * 3 } }
    const phC = clamp(-Math.atan(u * h.yr / G), -.6, .6); h.pit += (-h.th - h.pit) * Math.min(1, dt * 4.5); h.rol += ((h.phs + phC) - h.rol) * Math.min(1, dt * 4) }
  // body ve světových souřadnicích (model: x vpřed, z vpravo); rotor = kruh o poloměru R v rovině hlavy
  const OB = [];
  function obstacle(h) { const W = S.W, sp = h.spec, c = Math.cos(h.yaw), s = Math.sin(h.yaw), L = sp.L, P = h.p, pts = OB; pts.length = 0;
    const wp = (x, y, z, rotor) => { pts.push([P[0] + c * x + s * z, P[1] + y + Math.sin(h.pit) * x, P[2] - s * x + c * z, rotor]) };
    wp(L * .44, 1.1, 0); wp(-L * .52, 2.1, 0); wp(L * .1, .5, 0); wp(-L * .2, .9, 0);
    for (let k = 0; k < 10; k++) { const a = k / 10 * 2 * PI; wp(sp.hub[0] + Math.cos(a) * sp.R * .97, sp.hub[1] + .05, Math.sin(a) * sp.R * .97, true) }
    for (const q of pts) { const [x, y, z, rot] = q; if (inHouse(x, z, y)) return { rotor: rot }; const l = W.cell(x, z); if (!l) continue;
      for (let i = 0; i < l.length; i++) { const b = W.boxes[l[i]]; if (!b || b.heli === h.id) continue; const dx = x - b.cx, dy = y - b.cy, dz = z - b.cz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
        if (Math.abs(dy) < b.hy + .15 && Math.abs(lx) < b.hx + .15 && Math.abs(lz) < b.hz + .15) return { rotor: rot } } } return null }
  function crash(h, why) { if (h.crash) return; h.crash = 1e-3; h.eng = false; h.land = false; h.wr = [(Math.random() - .5) * 2, (Math.random() - .5) * 1.5, (Math.random() - .5) * 3];
    boom(h.p[0], h.p[1] + 1.5, h.p[2], 1.3); say('💥 Vrtulník havaroval (' + why + '). Za chvíli je zpátky na heliportu.', 3500); net(['hf', 'x', h.id, +h.p[0].toFixed(1), +h.p[1].toFixed(1), +h.p[2].toFixed(1)]) }
  function resetHeli(h) { const B = h.base; h.p = [B.x, B.y, B.z]; h.v = [0, 0, 0]; h.yaw = B.yaw; h.pit = h.rol = h.yr = h.th = h.phs = 0; h.spool = 0; h.land = true; h.eng = false; h.crash = 0; h.dmg = 0; h.gk = 1; h.moved = false; h.hide = false; pose(h) }

  // ---------------------------------------------------------------- nástup / výstup
  function carPos() { try { const p = svcPose(R.sim), V = R.sim.ctrl.vcm || [0, 0, 0]; return { x: p.x, z: p.z, v: Math.hypot(V[0], V[2]) } } catch (e) { return null } }
  function near() { if (S.pilot || !adm() || !inB() || typeof R === 'undefined' || !R) return null; const c = carPos(); if (!c || c.v > 2.2) return null; let best = null, bd = 1e9;
    for (const h of S.H) { if (h.crash || !h.land || h.rem) continue; if (h.ai && h.ai.on && !h.ai.hold && AIO && h.aiAir) continue; const d = Math.hypot(c.x - h.p[0], c.z - h.p[2]); if (d < h.spec.L * .5 + 7 && d < bd) { bd = d; best = h } } return best }
  function enter(h) { if (!h || S.pilot) return; S.pilot = h; if (h.ai) h.ai.hold = Math.floor(now() / CYC) + 1;   // medicopter: AI počká do dalšího cyklu
    h.eng = true; h.land = true; S.cam = 0; S.carAt = carPos(); document.body.classList.add('hfly'); ui(); say(h.spec.mil ? '🚁 Mi-28: motory se roztáčejí… R = raketa, T = další cíl, F na zemi = vystoupit' : '🚁 ' + (h.kind === 'med' ? 'Medicopter' : 'HOF-ONE') + ': motory se roztáčejí… Mezerník = stoupat, Shift = klesat, F na zemi = vystoupit', 5000);
    try { if (typeof engKey === 'function' && R.sim.ign && R.sim.ign.on) engKey() } catch (e) { } }
  function leave() { const h = S.pilot; if (!h) return; if (!h.land || h.crash) { say('Nejdřív přistaň.'); return } S.pilot = null; h.eng = false; h.moved = Math.hypot(h.p[0] - h.base.x, h.p[2] - h.base.z) > 3; document.body.classList.remove('hfly'); ui();
    // auto: když je vrtulník daleko od místa, kde auto stojí, objeví se vedle něj (ne na střeše)
    try { const c = carPos(), d = c ? Math.hypot(c.x - h.p[0], c.z - h.p[2]) : 1e9; if (d > 45) { const cy = Math.cos(h.yaw), sy = Math.sin(h.yaw), off = h.spec.mil ? 6.5 : 5.2, x = h.p[0] + sy * off, z = h.p[2] + cy * off, gy = S.W.ground(x, z);
        if (Math.abs(gy - h.p[1]) < 1.6) { const Sm = R.sim, yaw = Math.atan2(cy, -sy) - PI / 2; spawn(Sm, x, z, yaw); for (let f = 0; f < 40; f++) simStep(Sm, 1 / 60, {}); Sm.V.fill(0); syncAfterTeleport(R) } else say('Auto čeká, kde jsi ho nechal.') } } catch (e) { console.warn('výstup', e) }
    net(['hf', 'k', h.id, +h.p[0].toFixed(2), +h.p[1].toFixed(2), +h.p[2].toFixed(2), +h.yaw.toFixed(3)]); try { if (typeof engKey === 'function' && R.sim.ign && !R.sim.ign.on) engKey() } catch (e) { } }
  // přepnutí do vrtulníku odkudkoli ve městě (admin): seznam stojících vrtulníků se vzdáleností; auto zůstane stát (po přistání jinde se objeví vedle vrtulníku)
  function avail() { return S.H.filter(h => !h.crash && !h.rem && !h.hide && h.land && !(h.ai && h.ai.on && !h.ai.hold && AIO && h.aiAir)) }
  function hname(h) { return h.kind === 'med' ? '🚑 Medicopter' : h.spec.mil ? '🪖 Mi-28' : '🚁 HOF-ONE' }
  function pick(open) { css(); const P = document.getElementById('hfPick'); if (!P) return; const on = open != null ? open : P.style.display !== 'block'; if (!on || S.pilot || !adm() || !inB()) { P.style.display = 'none'; return }
    const c = carPos(), L = avail().map(h => ({ h, d: c ? Math.hypot(c.x - h.p[0], c.z - h.p[2]) : 0 })).sort((a, b) => a.d - b.d);
    P.innerHTML = '<div class="t">Přepnout do vrtulníku</div>' + (L.length ? L.map((q, i) => '<button data-i="' + i + '">' + hname(q.h) + ' <span>' + (q.d < 1000 ? Math.round(q.d) + ' m' : (q.d / 1000).toFixed(1).replace('.', ',') + ' km') + '</span></button>').join('') : '<div class="n">Žádný vrtulník teď nestojí na zemi.</div>') + '<button class="x">Zavřít</button>';
    P.querySelectorAll('button[data-i]').forEach(b => b.onclick = e => { e.stopPropagation(); const q = L[+b.dataset.i]; P.style.display = 'none'; const cp = carPos(); if (cp && cp.v > 3) { say('Nejdřív zastav auto.'); return } if (q && !S.pilot) enter(q.h) });
    P.querySelector('button.x').onclick = e => { e.stopPropagation(); P.style.display = 'none' }; P.style.display = 'block' }
  // tlačítko 🚁 jen pro admina ve městě, ne v menu / pauze / za letu (kontroluje i interval – smyčka hry v pauze nekrokuje)
  function swVis() { const sw = document.getElementById('hfSw'); if (!sw) return; let pz = false; try { pz = typeof paused !== 'undefined' && paused } catch (e) { } const v = !S.pilot && !pz && adm() && inB() && S.H.length > 0; if ((sw.style.display === 'block') !== v) { sw.style.display = v ? 'block' : 'none'; if (!v) pick(false) } }
  HF._pick = o => pick(o); HF._avail = () => avail().map(h => h.id);
  HF.key = function (code) { if (!inB()) return false;
    if (code === 'KeyF') { if (S.pilot) { if (S.pilot.land) leave(); else if (S.pilot.spec.mil) S.fireQ = true; return true } const h = near(); if (h) { enter(h); return true } if (adm()) { pick(); return true } return false }
    if (!S.pilot) return false;
    if (code === 'KeyR' && S.pilot.spec.mil) { S.fireQ = true; return true } if (code === 'KeyT' && S.pilot.spec.mil) { S.lockI++; S.lock = null; return true }
    if (code === 'KeyV') { S.cam = (S.cam + 1) % 3; say(['Kamera: za vrtulníkem', 'Kamera: kokpit', 'Kamera: kolem vrtulníku (táhni myší)'][S.cam]); return true }
    if (code === 'KeyL') { S.lit = !S.lit; return true }
    return ['KeyY', 'KeyH', 'KeyG', 'KeyX', 'KeyC', 'KeyB', 'KeyN', 'KeyM'].includes(code) };
  Object.defineProperty(HF, 'pilot', { get: () => !!S.pilot && inB() });
  Object.defineProperty(HF, 'parked', { get: () => !!S.pilot && inB() });
  HF.input = () => ({ t: 0, steer: 0, hand: true });
  HF.snap = () => S.cam === 1;
  HF._enter = id => { const h = S.H.find(q => q.id === id); if (h) enter(h); return !!h }; HF._leave = () => leave(); HF._plan = (id, k) => { const h = S.H.find(q => q.id === id); return h ? plan(h, k) : null }; HF._pose = (id, T) => { const h = S.H.find(q => q.id === id); return h ? Object.assign({}, aiPose(h, T)) : null }; HF._near = () => near();

  // ---------------------------------------------------------------- rakety (Mi-28) – po autech ostatních hráčů
  function targets() { const out = []; try { if (root.RMP && RMP.cars) for (const c of RMP.cars.values()) if (c.shown && c.T && !c.virt) out.push({ id: c.slug, nick: c.nick, x: c.T[0], y: c.T[1], z: c.T[2], v: c.v || [0, 0, 0] }) } catch (e) { } return out }
  function lockScan(h) { const L = targets(); if (!L.length) { S.lock = null; return } const c = Math.cos(h.yaw), s = Math.sin(h.yaw), f = [c * Math.cos(h.pit), Math.sin(h.pit), -s * Math.cos(h.pit)], P = h.p;
    const ok = L.map(t => { const dx = t.x - P[0], dy = t.y + .8 - P[1], dz = t.z - P[2], d = Math.hypot(dx, dy, dz); const cs = (dx * c - dz * s) / Math.hypot(dx, dz) ; return { t, d, a: Math.acos(clamp((dx * f[0] + dy * f[1] + dz * f[2]) / d, -1, 1)), cs } }).filter(q => q.d < 1300 && q.cs > Math.cos(.75)).sort((a, b) => a.a - b.a);
    S.lock = ok.length ? ok[S.lockI % ok.length].t : null }
  function fire(h) { if (S.cd > 0) return; S.cd = .5; const c = Math.cos(h.yaw), s = Math.sin(h.yaw), sd = (S.side = -(S.side || 1)), lx = .7, lz = sd * 2.1, ly = 1.6;
    const x = h.p[0] + c * lx + s * lz, z = h.p[2] - s * lx + c * lz, y = h.p[1] + ly + Math.sin(h.pit) * lx, sp = 40, dir = [c * Math.cos(h.pit), Math.sin(h.pit) - .02, -s * Math.cos(h.pit)];
    const r = { id: (Math.random() * 1e9 | 0), p: [x, y, z], v: [dir[0] * sp + h.v[0], dir[1] * sp + h.v[1], dir[2] * sp + h.v[2]], tg: S.lock ? S.lock.id : null, t: 0, mine: true }; S.rk.push(r);
    try { if (typeof GUNFX !== 'undefined') GUNFX.launch(10, !!r.tg) } catch (e) { } net(['hf', 'm', r.id, ...r.p.map(q => +q.toFixed(2)), ...r.v.map(q => +q.toFixed(2)), r.tg || '']) }
  function rkStep(dt) { const RM = S.rk; if (!RM.length) return; const T = targets();
    for (let i = RM.length - 1; i >= 0; i--) { const r = RM[i], p = r.p, v = r.v; r.t += dt; let sp = Math.hypot(v[0], v[1], v[2]); const want = Math.min(180, sp + dt * 220);
      let tp = null; if (r.tg) { if (r.tg === S.me) { const c = carPos(); if (c) tp = [c.x, S.W.ground(c.x, c.z) + .8, c.z] } else { const t = T.find(q => q.id === r.tg); if (t) tp = [t.x + t.v[0] * .3, t.y + .8, t.z + t.v[2] * .3] } }
      if (tp && r.t > .25) { const dx = tp[0] - p[0], dy = tp[1] - p[1], dz = tp[2] - p[2], d = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 2.6); v[0] += (dx / d * sp - v[0]) * k; v[1] += (dy / d * sp - v[1]) * k; v[2] += (dz / d * sp - v[2]) * k }
      else v[1] -= 2.5 * dt;
      sp = Math.hypot(v[0], v[1], v[2]) || 1; for (let k = 0; k < 3; k++) v[k] *= want / sp;
      const nx = p[0] + v[0] * dt, ny = p[1] + v[1] * dt, nz = p[2] + v[2] * dt;
      try { SMOKE.emit(p[0], p[1], p[2], (Math.random() - .5) * .4, .3, (Math.random() - .5) * .4, .9, .6, 1.8, .82, .82, .8, .5, -.05); FIRE.emit(p[0], p[1], p[2], -v[0] * .02, -v[1] * .02, -v[2] * .02, .25, .12, .35, 1, .7, .3, .9, 0) } catch (e) { }
      let hit = r.t > 9; const gy = gnd(nx, nz, ny); if (ny <= gy + .2) hit = true; if (!hit && inHouse(nx, nz, ny)) hit = true;
      if (!hit) { const c = carPos(); if (c && !S.pilot && Math.hypot(c.x - nx, S.W.ground(c.x, c.z) + .8 - ny, c.z - nz) < 3) hit = true; for (const t of T) if (Math.hypot(t.x - nx, t.y + .8 - ny, t.z - nz) < 3) { hit = true; break } }
      p[0] = nx; p[1] = ny; p[2] = nz; if (hit) { RM.splice(i, 1); boom(nx, Math.max(ny, gy + .3), nz, 1) } } }
  // výbuch: efekt pro všechny, fyzika jen pro vlastní auto (ostatní hráči si výbuch spočítají u sebe)
  function boom(x, y, z, pw) { try { for (let j = 0; j < 50; j++) { const a = Math.random() * PI * 2, s2 = 3 + Math.random() * 10; FIRE.emit(x + (Math.random() - .5), y + Math.random() * .5, z + (Math.random() - .5), Math.cos(a) * s2, 2 + Math.random() * 8, Math.sin(a) * s2, .4 + Math.random() * .6, .6 + Math.random() * .6, .25, 1, .45 + Math.random() * .35, .08, .95, -.8) }
      for (let j = 0; j < 20; j++) SMOKE.emit(x + (Math.random() - .5) * 2, y + Math.random(), z + (Math.random() - .5) * 2, (Math.random() - .5) * 4, 2 + Math.random() * 4, (Math.random() - .5) * 4, 2.5 + Math.random() * 2, .8, 3.5, .1, .1, .1, .6, -.4);
      for (let j = 0; j < 14; j++) DUST.emit(x, y, z, (Math.random() - .5) * 12, 3 + Math.random() * 6, (Math.random() - .5) * 12, 1.6, .5, 2.4, .5, .46, .4, .7, -1, 1.2, 0);
      EXL.color.setHex(0xff8a30); EXL.position.set(x, y + 1, z); EXF.e = Math.max(EXF.e, 9); GUNFX.boom(Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z - z), 1) } catch (e) { }
    if (S.pilot || typeof R === 'undefined' || !R || !R.sim) return; const Sm = R.sim, P = Sm.P, V = Sm.V, n = Sm.n; let any = false;
    for (let i = 0; i < n; i++) { const dx = P[i * 3] - x, dy = P[i * 3 + 1] - y, dz = P[i * 3 + 2] - z, d = Math.hypot(dx, dy, dz); if (d > 6) continue; any = true; const f = pw * (1 - d / 6), k = 11 * f / (d + .4); V[i * 3] += dx * k; V[i * 3 + 1] += dy * k + 4.5 * f; V[i * 3 + 2] += dz * k; if (i < Sm.N && Sm.nd) Sm.nd[i] = Math.max(Sm.nd[i], .6 * f) }
    if (any) { try { shake = Math.max(shake, .6) } catch (e) { } if (Sm.hl && Math.random() < .35) Sm.hl.fire = Math.max(Sm.hl.fire || 0, .2); say('💥 Zásah raketou!', 2200) } }

  // ---------------------------------------------------------------- síť (relay RMP): poloha letícího vrtulníku, zaparkování, rakety, havárie
  function net(a) { try { if (root.RMP && RMP.ws && RMP.ws()) RMP.raw(a) } catch (e) { } }
  HF.msg = function (u, d) { if (!inB()) return; const id = d[2], h = S.H.find(q => q.id === id);
    if (d[1] === 'p' && h && h !== S.pilot) { h.rem = { t: performance.now(), p: [d[3], d[4], d[5]], yaw: d[6], pit: d[7], rol: d[8], spool: d[9], land: !!d[10] }; return }
    if (d[1] === 'k' && h && h !== S.pilot) { h.rem = null; h.p = [d[3], d[4], d[5]]; h.yaw = d[6]; h.pit = h.rol = 0; h.land = true; h.spool = 0; h.moved = true; if (h.ai) h.ai.hold = Math.floor(now() / CYC) + 1; pose(h); return }
    if (d[1] === 'm') { S.rk.push({ id: d[2], p: [d[3], d[4], d[5]], v: [d[6], d[7], d[8]], tg: d[9] || null, t: 0, mine: false }); try { GUNFX.launch(Math.hypot(cam.position.x - d[3], cam.position.z - d[5]), !!d[9]) } catch (e) { } return }
    if (d[1] === 'x' && h) { h.rem = null; boom(d[3], d[4], d[5], 1.3); h.hide = true; pose(h); setTimeout(() => { resetHeli(h) }, 6000) } };

  // ---------------------------------------------------------------- snímek
  HF.step = function (dt) { S.tick = performance.now(); if (!S.iv) S.iv = setInterval(() => { if (performance.now() - S.tick > 450) HF.stopAll() }, 300);
    if (!S.W || !inB()) { if (S.pilot) { S.pilot = null; document.body.classList.remove('hfly') } HF.stopAll(); return } S.last += dt; S.cd = Math.max(0, S.cd - dt);
    try { S.me = (typeof HOFAUTH !== 'undefined' && HOFAUTH.get() || {}).slug || 'me' } catch (e) { S.me = 'me' }
    const T = now(), cp = typeof cam !== 'undefined' ? cam.position : null, night = (() => { try { return TODS[tod].el < 6 } catch (e) { return false } })();
    if (S.pilot) { readIn(); const h = S.pilot; fly(h, dt); if (h.crash > 4.5) { resetHeli(h); S.pilot = null; document.body.classList.remove('hfly'); ui(); try { if (typeof engKey === 'function' && R.sim.ign && !R.sim.ign.on) engKey() } catch (e) { } }
      if (h.spec.mil) { S.lt = (S.lt || 0) - dt; if (S.lt <= 0) { S.lt = .25; lockScan(h) } if (S.fireQ) { S.fireQ = false; if (!h.land) fire(h) } } else S.fireQ = false;
      S.net += dt; if (S.net > .12) { S.net = 0; net(['hf', 'p', h.id, ...h.p.map(q => +q.toFixed(2)), +h.yaw.toFixed(3), +h.pit.toFixed(3), +h.rol.toFixed(3), +h.spool.toFixed(2), h.land ? 1 : 0]) } }
    else { S.fireQ = false; S.net += dt; if (S.net > 6) { S.net = 0; for (const h of S.H) if (h.moved && !h.rem && !(h.ai && !h.ai.hold)) net(['hf', 'k', h.id, ...h.p.map(q => +q.toFixed(2)), +h.yaw.toFixed(3)]) } }
    for (const h of S.H) {
      if (h !== S.pilot) {
        if (h.rem) { const r = h.rem; if (performance.now() - r.t > 3000) h.rem = null; else { const k = Math.min(1, dt * 8); for (let q = 0; q < 3; q++) h.p[q] += (r.p[q] - h.p[q]) * k; h.yaw += wrapA(r.yaw - h.yaw) * k; h.pit += (r.pit - h.pit) * k; h.rol += (r.rol - h.rol) * k; h.spool = r.spool; h.land = r.land; h.aiAir = !r.land } }
        else if (h.ai && h.ai.on && !(h.ai.hold && Math.floor(T / CYC) < h.ai.hold)) { if (h.ai.hold) { h.ai.hold = 0; h.moved = false } const o = aiPose(h, T); h.p[0] = o.p[0]; h.p[1] = o.p[1]; h.p[2] = o.p[2]; h.yaw = o.yaw; h.pit = o.pit; h.rol = o.rol; h.spool = o.spool; h.land = o.land; h.aiAir = !o.land || o.spool > .05 }
        else if (h.spool > 0) h.spool = Math.max(0, h.spool - dt / 14) }
      // rotory, světla, podvozek, prach
      h.rot += dt * (h.spool * 28); const M = h.M; if (M.rot) M.rot.rotation.y = h.spec.mil ? -h.rot : h.rot; if (M.tr) M.tr.rotation.z = h.rot * 4.1; if (M.disc) { if (M.disc.material && M.disc.material.opacity !== undefined && h.spec.mil) M.disc.material.opacity = .09 * Math.max(0, h.spool - .4) / .6; else M.disc.visible = h.spool > .55 }
      const fl = (T * 1.2) % 1, on = h.spool > .05 || h === S.pilot; for (const n of M.beacon || []) n.visible = on && fl < .12; for (const n of M.strobe || []) n.visible = on && ((T * .8) % 1) < .06; for (const n of M.nav || []) n.visible = on || night;
      if (M.land) M.land.visible = (night || (S.lit && h === S.pilot)) && h.spool > .5 && !h.hide;
      if (M.gear) { const agl = h.p[1] - gnd(h.p[0], h.p[2], h.p[1]); const want = h.land || agl < 18 ? 1 : 0; h.gk += clamp(want - h.gk, -dt / 2.5, dt / 2.5); M.gear.position.y = (1 - h.gk) * .45; M.gear.visible = h.gk > .05 }
      if (h.spool > .6 && cp && Math.hypot(cp.x - h.p[0], cp.z - h.p[2]) < 400) { const agl = h.p[1] - S.W.ground(h.p[0], h.p[2]); if (agl < 22) { h.dt2 = (h.dt2 || 0) - dt; if (h.dt2 <= 0) { h.dt2 = .05; const a = Math.random() * 2 * PI, r = h.spec.R * (.6 + Math.random() * .6), x = h.p[0] + Math.cos(a) * r, z = h.p[2] + Math.sin(a) * r, gy = S.W.ground(x, z), k = 1 - agl / 22;
          try { DUST.emit(x, gy + .2, z, Math.cos(a) * 6 * k, .8 + Math.random(), Math.sin(a) * 6 * k, 1.5, .4, 2.6, .66, .62, .55, .5 * k, -.5, 1.1, 0) } catch (e) { } } } }
      pose(h); snd(h, cp) }
    rkStep(dt); hud() };
  function snd(h, cp) { if (typeof AU === 'undefined' || !AU || !AU.ac || typeof ROTOR === 'undefined') return; const d = cp ? Math.hypot(cp.x - h.p[0], cp.y - h.p[1], cp.z - h.p[2]) : 1e9;
    if (h.spool < .02 || d > 2200) { if (h.snd) { h.snd.stop(); h.snd = null } return }
    if (!h.snd) try { h.snd = ROTOR.voice(h.spec.mil ? { fb: 19, f1: 66, turb: 2150, gear: 560, near: 150 } : h.kind === 'med' ? { fb: 26, f1: 78, turb: 2700, gear: 720, near: 110 } : { fb: 23, f1: 70, turb: 2450, gear: 640, near: 130 }) } catch (e) { return }
    ROTOR.set(h.snd, (h === S.pilot ? .55 : .9) * Math.min(1, h.spool * 1.3), h.spool, h === S.pilot && S.cam === 1 ? 4 : d) }
  HF.stopAll = () => { for (const h of S.H) if (h.snd) { h.snd.stop(); h.snd = null } };

  // ---------------------------------------------------------------- kamera
  let V3 = null;
  HF.camSet = function (dt, v) { const h = S.pilot; if (!h) return false; if (!V3) V3 = new THREE.Vector3(); const p = h.p, K = h.spec.cam || 1, hs = Math.hypot(h.v[0], h.v[2]);
    if (S.cyaw == null) S.cyaw = h.yaw; S.cyaw += wrapA(h.yaw - S.cyaw) * Math.min(1, dt * 3); const bx = Math.cos(S.cyaw), bz = -Math.sin(S.cyaw); v.set(p[0], p[1] + 2.5 * K, p[2]);
    if (S.cam === 1) { const fx = Math.cos(h.yaw), fz = -Math.sin(h.yaw), k = h.spec.mil ? 5.6 : h.kind === 'med' ? 3.3 : 4.3, yy = h.spec.mil ? 2.5 : 1.85; camP.set(p[0] + fx * k, p[1] + yy, p[2] + fz * k); const el = -.1 - h.th * .6 + ORB.pit * .6, az = h.yaw + ORB.yaw;
      camT.set(camP.x + Math.cos(az) * Math.cos(el) * 30, camP.y + Math.sin(el) * 30, camP.z - Math.sin(az) * Math.cos(el) * 30); cam.fov = Math.max(30, Math.min(95, 74 * ORB.zoom)) }
    else if (S.cam === 2) { const o = V3.set(-bx * 26 * K, 9 * K, -bz * 26 * K); orbApply(o, -.3); camP.set(v.x + o.x, v.y + o.y, v.z + o.z); camT.copy(v); cam.fov = 55 }
    else { const pt = cam.aspect < 1 ? 1.3 : 1, o = V3.set(-bx * (22 + hs * .06) * K * pt, (7 + hs * .02) * K * pt, -bz * (22 + hs * .06) * K * pt); orbApply(o, -.15); camP.set(v.x + o.x, v.y + o.y, v.z + o.z); camT.set(v.x + bx * 25, v.y + 2.5 * K - clamp(h.th, 0, .4) * 10 - (pt > 1 ? 4.5 : 0), v.z + bz * 25); cam.fov = 60 + Math.min(14, hs * .14) }
    return true };

  // ---------------------------------------------------------------- minimapa
  HF.mini = function (g, MM) { if (!inB()) return; for (const h of S.H) { if (h.hide) continue; const x = h.p[0] * MM.s + MM.ox, z = h.p[2] * MM.s + MM.oz, me = h === S.pilot, air = !h.land;
      if (!me && !air && !h.moved && h.kind !== 'med') continue; g.save(); g.translate(x, z); g.rotate(-h.yaw); g.fillStyle = me ? '#ff5a36' : h.kind === 'med' ? '#ff3d4d' : h.spec.mil ? '#9db36a' : '#1fd6c6'; g.strokeStyle = '#fff'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(8, 0); g.lineTo(-6, -3.5); g.lineTo(-9, 0); g.lineTo(-6, 3.5); g.closePath(); g.fill(); g.stroke(); g.restore() }
    for (const r of S.rk) { g.fillStyle = '#ffcf40'; g.fillRect(r.p[0] * MM.s + MM.ox - 1.5, r.p[2] * MM.s + MM.oz - 1.5, 3, 3) } };
  // tečka hráče na minimapě: při letu je u vrtulníku
  HF.miniMe = () => S.pilot ? S.pilot.p : null;

  // ---------------------------------------------------------------- UI: tlačítko Nastoupit / Vystoupit, HUD letu, zaměření
  function css() { if (S.css) return; S.css = 1; const st = document.createElement('style');
    st.textContent = '#hfBtn{position:fixed;left:50%;bottom:132px;transform:translateX(-50%);z-index:32;display:none;padding:10px 18px;border-radius:999px;border:1px solid rgba(31,214,198,.55);background:rgba(10,16,20,.88);color:#fff;font:700 15px system-ui,sans-serif;cursor:pointer}'
      + '#hfHud{position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:31;display:none;gap:14px;padding:7px 14px;border-radius:12px;background:rgba(10,14,18,.78);color:#e8eef2;font:600 13px system-ui,sans-serif;white-space:nowrap}#hfHud b{color:#7ff0e4;font-variant-numeric:tabular-nums}'
      + 'body.hfly #hfHud{display:flex}body.hfly #spw,body.hfly #rpmw,body.hfly #dmg,body.hfly #tele,body.hfly #tb,body.hfly #help,body.hfly #msrBtn,body.hfly #meetBtn,body.hfly #hsBtn,body.hfly #meetMy{display:none!important}'
      + '#hfLock{position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border:2px solid #ff4a3a;border-radius:4px;z-index:30;display:none;pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,.4)}#hfLock span{position:absolute;top:36px;left:50%;transform:translateX(-50%);color:#ff7a6a;font:700 11px system-ui;white-space:nowrap;text-shadow:0 1px 2px #000}'
      + '#hfHelp{position:fixed;left:12px;bottom:166px;z-index:2;display:none;color:#b9c4cc;font:12px/1.65 system-ui,sans-serif;max-width:320px;text-shadow:0 1px 2px #000}body.hfly #hfHelp{display:block}@media(max-width:900px){#hfHelp{display:none!important}}'
      + '#hfSw{position:fixed;right:12px;top:50%;z-index:32;display:none;width:46px;height:46px;border-radius:50%;border:1px solid rgba(31,214,198,.55);background:rgba(10,16,20,.84);color:#fff;font:22px system-ui;cursor:pointer;padding:0}'
      + '#hfPick{position:fixed;right:66px;top:50%;transform:translateY(-50%);max-height:calc(100vh - 24px);overflow-y:auto;box-sizing:border-box;z-index:33;display:none;min-width:210px;padding:10px;border-radius:12px;background:rgba(10,14,18,.94);border:1px solid rgba(31,214,198,.4);color:#e8eef2;font:600 13px system-ui,sans-serif}#hfPick .t{margin:0 0 8px;color:#7ff0e4}#hfPick .n{margin:4px 0 8px;color:#b9c4cc;font-weight:500}#hfPick button{display:flex;justify-content:space-between;gap:12px;width:100%;margin:0 0 6px;padding:9px 12px;border-radius:9px;border:1px solid #2e3b46;background:#17212b;color:#fff;font:600 14px system-ui;cursor:pointer}#hfPick button span{color:#9fb0bd;font-weight:500}#hfPick button.x{justify-content:center;background:transparent}'
      + '@media(max-width:700px){#hfHud{top:92px;gap:8px;padding:5px 10px;font-size:11.5px;flex-wrap:wrap;justify-content:center;max-width:92vw;white-space:normal}#hfBtn{bottom:auto;top:146px;font-size:14px;padding:9px 16px}}';
    document.head.appendChild(st); const b = document.createElement('button'); b.id = 'hfBtn'; b.onclick = e => { e.stopPropagation(); if (S.pilot) leave(); else { const h = near(); if (h) enter(h) } }; document.body.appendChild(b);
    setInterval(swVis, 300); const sw = document.createElement('button'); sw.id = 'hfSw'; sw.title = 'Přepnout do vrtulníku (F)'; sw.textContent = '🚁'; sw.onclick = e => { e.stopPropagation(); pick() }; document.body.appendChild(sw); const pk = document.createElement('div'); pk.id = 'hfPick'; document.body.appendChild(pk);
    const d = document.createElement('div'); d.id = 'hfHud'; document.body.appendChild(d); const l = document.createElement('div'); l.id = 'hfLock'; l.innerHTML = '<span></span>'; document.body.appendChild(l);
    const hp = document.createElement('div'); hp.id = 'hfHelp'; document.body.appendChild(hp) }
  function ui() { css(); const hp = document.getElementById('hfHelp'), h = S.pilot; if (hp) hp.innerHTML = h ? 'W / S – dopředu / dozadu · A / D – otáčení · Q / E – do boku<br>Mezerník – stoupat · Shift – klesat · V – kamera · L – světlomet' + (h.spec.mil ? '<br>R – raketa (na zaměřené auto řízená) · T – další cíl' : '') + '<br>F na zemi – vystoupit' : '' }
  let hudT = 0;
  function hud() { css(); const b = document.getElementById('hfBtn'), h = S.pilot; hudT -= 1 / 60;
    swVis();
    if (h) { b.style.display = h.land && !h.crash ? 'block' : 'none'; b.textContent = '🚪 Vystoupit (F)'; if (hudT <= 0) { hudT = .1; const agl = h.p[1] - gnd(h.p[0], h.p[2], h.p[1]), sp = Math.hypot(h.v[0], h.v[2]) * 3.6, vs = h.v[1];
        document.getElementById('hfHud').innerHTML = (h.kind === 'med' ? '🚑 Medicopter' : h.spec.mil ? '🪖 Mi-28' : '🚁 HOF-ONE') + ' <span>Výška <b>' + Math.max(0, Math.round(agl)) + ' m</b></span><span>Rychlost <b>' + Math.round(sp) + ' km/h</b></span><span>Stoupání <b>' + (vs >= 0 ? '+' : '') + vs.toFixed(1) + ' m/s</b></span>' + (h.spool < .995 ? '<span>Rotor <b>' + Math.round(h.spool * 100) + ' %</b></span>' : '') + (h.spool < .86 ? '<span style="color:#ffcf7a">roztáčí se…</span>' : '') }
      const lk = document.getElementById('hfLock'); if (h.spec.mil && S.lock && typeof cam !== 'undefined') { if (!V3) V3 = new THREE.Vector3(); V3.set(S.lock.x, S.lock.y + .8, S.lock.z).project(cam); if (V3.z < 1) { lk.style.display = 'block'; lk.style.left = ((V3.x + 1) / 2 * innerWidth) + 'px'; lk.style.top = ((1 - V3.y) / 2 * innerHeight) + 'px'; lk.firstChild.textContent = '🎯 ' + (S.lock.nick || S.lock.id) } else lk.style.display = 'none' } else lk.style.display = 'none' }
    else { const n = near(); b.style.display = n ? 'block' : 'none'; if (n) b.textContent = '🚁 Nastoupit (F) · ' + (n.kind === 'med' ? 'Medicopter' : n.spec.mil ? 'Mi-28' : 'HOF-ONE'); const lk = document.getElementById('hfLock'); if (lk) lk.style.display = 'none' } }

  root.HFLY = HF;
})(typeof window !== 'undefined' ? window : globalThis);
