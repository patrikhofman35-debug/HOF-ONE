// HOF-ONE – letový provoz na letišti Broumov (lobby Broumov).
// • Globemaster C-17: přiletí od severozápadu přes město, nad východem města se stočí na jih, za městem udělá velkou otočku na přistání,
//   přistane na sever, dojede na stání u terminálu; později couvne (reverzní tah), dojede na start a odletí zpět přes město.
// • Stíhačka F-22: z hangáru 3 ji vytáhne tahač, dojede na start, odstartuje s přídavným spalováním, nízko a rychle proletí nad městem,
//   udělá okruh přes jihozápad, přiletí nad dráhu, „break“ do okruhu, přistane a zajede zpátky do hangáru.
// • SR-71 Blackbird: stojí v hangáru 4. Let je událost serveru (náhodně, nebo ji spustí admin): vrata, tahač ho vytáhne na stání, tankování, posádka,
//   start motorů se startovacím vozíkem (zelený záblesk TEB), pojíždění a za 12 minut od začátku vzlet na plné přídavné spalování, průlet nad městem,
//   stoupání pryč; po misi přistání s brzdicím padákem, pojíždění na stání a tahač ho zatlačí zpátky do hangáru.
// Jízdní řád C-17 a F-22 jde podle hodin (cyklus 20 min od celé hodiny), SR-71 podle začátku akce ze serveru, takže všichni hráči vidí stejný let ve stejnou chvíli.
// Zvuk motorů je slyšet po celém městě: přichází se zpožděním podle rychlosti zvuku, s Dopplerem a tlumením výšek vzdáleností.
var AIRSHOW = (function () {
  'use strict';
  const CYC = 1200, PI = Math.PI, CS = 343;
  const SCHED = { c17arr: 0, c17dep: 660, jet: [280, 880] };
  const S = { on: false, off: 0, W: null, last: 0 };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) };
  const wrapA = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a };

  // ---------------------------------------------------------------- dráha letu
  // body: {x,z,y (výška nad zemí letiště),v (m/s),r (poloměr oblouku v rohu),g (na zemi),rev (couvání do tohoto bodu),hold (s),pivot (s – tahač otočí letadlo na místě),thr,ab}
  function arc(cx, cz, R, a0, a1, n, o) { const out = []; for (let k = 0; k <= n; k++) { const t = k / n, a = a0 + (a1 - a0) * t; out.push(Object.assign({ x: cx + Math.cos(a) * R, z: cz + Math.sin(a) * R }, o(t))) } return out }
  function mkPath(W0, h0) {
    const n = W0.length, P = W0.map(w => [w.x, w.z]), corner = [];
    for (let i = 1; i < n - 1; i++) { corner[i] = null; const w = W0[i]; if (!w.r) continue;
      const a = P[i - 1], b = P[i], c = P[i + 1]; let u1 = [b[0] - a[0], b[1] - a[1]], u2 = [c[0] - b[0], c[1] - b[1]]; const l1 = Math.hypot(u1[0], u1[1]), l2 = Math.hypot(u2[0], u2[1]); if (l1 < .1 || l2 < .1) continue;
      u1 = [u1[0] / l1, u1[1] / l1]; u2 = [u2[0] / l2, u2[1] / l2]; const dot = u1[0] * u2[0] + u1[1] * u2[1], cr = u1[0] * u2[1] - u1[1] * u2[0], phi = Math.acos(clamp(dot, -1, 1)); if (phi < 1e-3 || phi > 2.9) continue;
      let r = w.r, d = r * Math.tan(phi / 2); const dm = .45 * Math.min(l1, l2); if (d > dm) { d = dm; r = d / Math.tan(phi / 2) }
      const T1 = [b[0] - u1[0] * d, b[1] - u1[1] * d], T2 = [b[0] + u2[0] * d, b[1] + u2[1] * d], sg = cr > 0 ? 1 : -1, n1 = [-u1[1] * sg, u1[0] * sg], C = [T1[0] + n1[0] * r, T1[1] + n1[1] * r];
      corner[i] = { T1, T2, C, r, a0: Math.atan2(T1[1] - C[1], T1[0] - C[0]), da: sg * phi } }
    // husté body po 1 m, stanice bodů trasy
    const X = [P[0][0]], Z = [P[0][1]], SS = [0], st = new Array(n).fill(0); let s = 0, cur = P[0];
    const lineTo = q => { const L = Math.hypot(q[0] - cur[0], q[1] - cur[1]), m = Math.max(1, Math.ceil(L)); for (let k = 1; k <= m; k++) { X.push(cur[0] + (q[0] - cur[0]) * k / m); Z.push(cur[1] + (q[1] - cur[1]) * k / m); s += L / m; SS.push(s) } cur = q };
    for (let i = 1; i < n; i++) { const c = i < n - 1 ? corner[i] : null;
      if (c) { lineTo(c.T1); const m = Math.max(2, Math.ceil(Math.abs(c.da) * c.r)); for (let k = 1; k <= m; k++) { const a = c.a0 + c.da * k / m; X.push(c.C[0] + Math.cos(a) * c.r); Z.push(c.C[1] + Math.sin(a) * c.r); s += Math.abs(c.da) * c.r / m; SS.push(s); if (k === Math.round(m / 2)) st[i] = s } cur = c.T2 }
      else { lineTo(P[i]); st[i] = s } }
    // výška: monotónní kubika přes stanice (plynulé klesání, podrovnání), rychlost: rovnoměrné zrychlení mezi stanicemi
    const Y = W0.map(w => w.g ? 0 : w.y), m = [];
    { const dl = []; for (let i = 0; i < n - 1; i++)dl.push((Y[i + 1] - Y[i]) / Math.max(1e-6, st[i + 1] - st[i]));
      for (let i = 0; i < n; i++) { if (i === 0) m.push(dl[0]); else if (i === n - 1) m.push(dl[n - 2]); else m.push(dl[i - 1] * dl[i] <= 0 ? 0 : (dl[i - 1] + dl[i]) / 2) }
      for (let i = 0; i < n - 1; i++) { if (Math.abs(dl[i]) < 1e-9) { m[i] = m[i + 1] = 0; continue } const a = m[i] / dl[i], b = m[i + 1] / dl[i], h = a * a + b * b; if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * dl[i]; m[i + 1] = t * b * dl[i] } } }
    const segOf = s0 => { let i = 0; while (i < n - 2 && st[i + 1] <= s0) i++; return i };
    const yAt = s0 => { const i = segOf(s0), h = Math.max(1e-6, st[i + 1] - st[i]), t = clamp((s0 - st[i]) / h, 0, 1), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * Y[i + 1] + (t3 - t2) * h * m[i + 1] };
    const vAt = s0 => { const i = segOf(s0), t = clamp((s0 - st[i]) / Math.max(1e-6, st[i + 1] - st[i]), 0, 1), a = W0[i].v, b = W0[i + 1].v; return Math.sqrt(Math.max(0, a * a + (b * b - a * a) * t)) };
    const linAt = (s0, k, d) => { const i = segOf(s0), t = clamp((s0 - st[i]) / Math.max(1e-6, st[i + 1] - st[i]), 0, 1), a = W0[i][k] != null ? W0[i][k] : d, b = W0[i + 1][k] != null ? W0[i + 1][k] : d; return a + (b - a) * t };
    // klíčové snímky v čase
    const N = X.length, K = []; let t = 0;
    // tečna: zpětná + dopředná diference; v bodě obratu (couvání → jízda vpřed) jen zpětná, ať letadlo neotočí
    const tang = j => { let bx = j > 0 ? X[j] - X[j - 1] : 0, bz = j > 0 ? Z[j] - Z[j - 1] : 0, fx = j < N - 1 ? X[j + 1] - X[j] : 0, fz = j < N - 1 ? Z[j + 1] - Z[j] : 0; let tx, tz;
      if (j === 0) { tx = fx; tz = fz } else if (bx * fx + bz * fz > 0) { tx = bx + fx; tz = bz + fz } else { tx = bx; tz = bz } const l = Math.hypot(tx, tz) || 1; return [tx / l, tz / l] };
    let wi = 0;
    for (let j = 0; j < N; j++) {
      const s0 = SS[j], i = segOf(Math.min(s0, SS[N - 1] - 1e-6)), rev = !!W0[i + 1].rev, gnd = !!(W0[i].g && W0[i + 1].g), tg = tang(j); let yaw = Math.atan2(-tg[1], tg[0]); if (rev) yaw += PI;
      if (j > 0) { const v0 = vAt(SS[j - 1]), v1 = vAt(s0); t += (s0 - SS[j - 1]) / Math.max(.4, (v0 + v1) / 2) }
      const k = { t, x: X[j], z: Z[j], y: yAt(s0), yaw, v: vAt(s0), g: gnd, thr: linAt(s0, 'thr', .5), ab: W0[i + 1].ab ? 1 : 0, rv: W0[i + 1].rv ? 1 : 0 };
      // stanice s čekáním / otočením na místě
      let held = false;
      // otočení na místě: první snímek drží směr příjezdu, otáčí se až po čekání (dřív se letadlo otočilo během posledního metru jízdy)
      while (wi < n && st[wi] <= s0 + 1e-6) { const w = W0[wi]; if ((w.hold || w.pivot) && !held) { const yi = w.pivot && K.length ? K[K.length - 1].yaw : k.yaw; K.push(Object.assign({}, k, { v: 0, yaw: yi }));
          if (w.pivot && w.hold) K.push(Object.assign({}, k, { t: t + w.hold, v: 0, yaw: yi })); const k2 = Object.assign({}, k, { t: t + (w.hold || 0) + (w.pivot || 0), v: 0, thr: w.thr != null ? w.thr : k.thr }); if (w.pivot) k2.pivotTo = 1; K.push(k2); t = k2.t; held = true } wi++ }
      if (!held) K.push(k);
    }
    // otočení na místě: směr druhého snímku = směr následujícího pohybu
    for (let q = 0; q < K.length; q++)if (K[q].pivotTo) { for (let r = q + 1; r < K.length; r++)if (Math.hypot(K[r].x - K[q].x, K[r].z - K[q].z) > 2) { K[q].yaw = K[r].yaw; break } }
    for (let q = 1; q < K.length; q++) { let d = K[q].yaw - K[q - 1].yaw; d = wrapA(d); K[q].yaw = K[q - 1].yaw + d }
    // rovnoměrně v čase
    const DT = .2, T = K[K.length - 1].t, M = Math.ceil(T / DT) + 1, A = { T, DT, M, x: new Float32Array(M), y: new Float32Array(M), z: new Float32Array(M), yaw: new Float32Array(M), pit: new Float32Array(M), rol: new Float32Array(M), v: new Float32Array(M), thr: new Float32Array(M), g: new Uint8Array(M), ab: new Uint8Array(M), rv: new Uint8Array(M), h0 };
    let q = 0; for (let i = 0; i < M; i++) { const tt = Math.min(T, i * DT); while (q < K.length - 2 && K[q + 1].t < tt) q++; const a = K[q], b = K[q + 1] || a, u = b.t > a.t ? clamp((tt - a.t) / (b.t - a.t), 0, 1) : 0;
      A.x[i] = a.x + (b.x - a.x) * u; A.z[i] = a.z + (b.z - a.z) * u; A.y[i] = a.y + (b.y - a.y) * u; A.yaw[i] = a.yaw + (b.yaw - a.yaw) * u; A.v[i] = a.v + (b.v - a.v) * u; A.thr[i] = a.thr + (b.thr - a.thr) * u; A.g[i] = u < .5 ? a.g : b.g; A.ab[i] = b.ab; A.rv[i] = b.rv }
    // sklon (stoupání + úhel náběhu) a náklon v zatáčce, vyhlazené v čase
    const P2 = new Float32Array(M), R2 = new Float32Array(M), w1 = Math.round(1 / DT);
    for (let i = 0; i < M; i++) { const a = Math.max(0, i - w1), b = Math.min(M - 1, i + w1), dh = Math.hypot(A.x[b] - A.x[a], A.z[b] - A.z[a]);
      if (A.g[i]) { P2[i] = 0; R2[i] = 0; continue } const vv = A.v[i], aoa = vv < 95 ? .075 : vv < 150 ? .045 : .02; P2[i] = Math.atan2(A.y[b] - A.y[a], Math.max(1, dh)) + aoa;
      const om = (A.yaw[b] - A.yaw[a]) / Math.max(DT, (b - a) * DT); R2[i] = clamp(-Math.atan(vv * om / 9.81), -.85, .85) }
    const gs = (src, dst, sig) => { const k = Math.round(sig / DT * 2), wt = []; for (let j = -k; j <= k; j++)wt.push(Math.exp(-(j * DT) * (j * DT) / (2 * sig * sig))); for (let i = 0; i < M; i++) { let s0 = 0, ws = 0; for (let j = -k; j <= k; j++) { const ii = i + j; if (ii < 0 || ii >= M) continue; s0 += src[ii] * wt[j + k]; ws += wt[j + k] } dst[i] = s0 / ws } };
    gs(P2, A.pit, 1.1); gs(R2, A.rol, 1.4);
    for (let i = 0; i < M; i++)if (A.g[i] && A.v[i] < 30) { A.pit[i] = 0; A.rol[i] = 0 }
    A.at = (tt, o) => { tt = clamp(tt, 0, T); const f = tt / DT, i = Math.min(M - 2, Math.floor(f)), u = clamp(f - i, 0, 1), L = (k) => A[k][i] + (A[k][i + 1] - A[k][i]) * u;
      o = o || {}; o.x = L('x'); o.y = L('y'); o.z = L('z'); o.yaw = L('yaw'); o.pit = L('pit'); o.rol = L('rol'); o.v = L('v'); o.thr = L('thr'); o.g = A.g[i]; o.ab = A.ab[i]; o.rv = A.rv[i]; return o };
    return A;
  }

  // ---------------------------------------------------------------- trasy (souřadnice z letiště: dráha x = A.x, z = A.z ± 550)
  function routes(A) {
    const ax = A.x, az = A.z, rS = az + A.L / 2, hx = A.hg3.x, hz = A.hg3.z, stand = { x: ax - 182, z: az + 25 }, txw = ax - 100;
    // Globemaster: přílet
    const R = 600, xc = ax - R, zc = az + 1250;
    const c17arr = [
      { x: -5200, z: -2900, y: 820, v: 128, thr: .55 }, { x: -700, z: -520, y: 470, v: 110, thr: .5 },
      { x: ax - 2 * R, z: az + 250, y: 320, v: 95, r: 700, thr: .45 },
      { x: ax - 2 * R, z: zc, y: 210, v: 84, thr: .5 },
      ...arc(xc, zc, R, PI, 0, 14, t => ({ y: 210 - 165 * sm(t), v: 84 - 10 * t, thr: .55 })).slice(1),
      { x: ax, z: az + 480, y: 0, v: 69, g: 1, thr: .3 },
      { x: ax, z: az - 60, y: 0, v: 9, g: 1, thr: .8, rv: 1 }, { x: ax, z: az - 140, y: 0, v: 6, g: 1, r: 24, thr: .25 },
      { x: txw, z: az - 140, y: 0, v: 6, g: 1, r: 24, thr: .25 }, { x: txw, z: stand.z, y: 0, v: 5, g: 1, r: 24, thr: .25 }, { x: stand.x, z: stand.z, y: 0, v: 0, g: 1, thr: .15, hold: 4 }];
    // Globemaster: odlet (couvání reverzním tahem na pojezdovou dráhu, start na sever, stoupání a odlet přes sever města)
    const c17dep = [
      { x: stand.x, z: stand.z, y: 0, v: 0, g: 1, thr: .3, hold: 12 }, { x: stand.x + 12, z: stand.z, y: 0, v: 3.5, g: 1, rev: 1, thr: .6, rv: 1 }, { x: txw, z: stand.z, y: 0, v: 3.5, g: 1, rev: 1, r: 30, thr: .6, rv: 1 }, { x: txw, z: stand.z - 70, y: 0, v: 0, g: 1, rev: 1, hold: 4, thr: .3, rv: 1 },
      { x: txw, z: stand.z - 30, y: 0, v: 9, g: 1, thr: .45 }, { x: txw, z: rS - 130, y: 0, v: 9, g: 1, r: 30, thr: .35 }, { x: ax, z: rS - 130, y: 0, v: 6, g: 1, r: 30, thr: .3 }, { x: ax, z: rS - 160, y: 0, v: 0, g: 1, hold: 8, thr: .5 },
      { x: ax, z: az - 300, y: 0, v: 72, g: 1, thr: 1 }, { x: ax, z: az - 650, y: 40, v: 80, thr: 1 }, { x: ax - 30, z: az - 1150, y: 140, v: 90, thr: .9 },
      { x: ax - 300, z: az - 1700, y: 240, v: 102, r: 800, thr: .85 }, { x: 300, z: -1350, y: 360, v: 112, r: 900, thr: .8 }, { x: -800, z: -760, y: 470, v: 122, r: 1000, thr: .8 }, { x: -4200, z: 500, y: 850, v: 140, thr: .75 }];
    // stíhačka: tahač ji vytáhne z hangáru a otočí, pojíždění, start s přídavným spalováním, průlet nad městem, okruh, break, přistání, zpět do hangáru
    const bR = 360, jet = [
      { x: hx, z: hz, y: 0, v: 0, g: 1, thr: .15, hold: 12 }, { x: hx + 8, z: hz, y: 0, v: 2.6, g: 1, rev: 1, thr: .15 }, { x: hx + 56, z: hz, y: 0, v: 2.6, g: 1, rev: 1, thr: .15 }, { x: hx + 60, z: hz, y: 0, v: 0, g: 1, rev: 1, pivot: 16, thr: .2 },
      { x: txw, z: hz, y: 0, v: 8, g: 1, r: 20, thr: .3 }, { x: txw, z: rS - 132, y: 0, v: 8, g: 1, r: 20, thr: .3 }, { x: ax, z: rS - 132, y: 0, v: 6, g: 1, r: 22, thr: .3 }, { x: ax, z: rS - 160, y: 0, v: 0, g: 1, hold: 7, thr: .7, ab: 1 },
      { x: ax, z: az - 60, y: 0, v: 88, g: 1, thr: 1, ab: 1 }, { x: ax, z: az - 420, y: 55, v: 125, thr: 1, ab: 1 }, { x: ax - 20, z: az - 900, y: 220, v: 165, thr: .9, ab: 1 },
      { x: ax - 400, z: az - 1250, y: 300, v: 205, r: 600, thr: .85, ab: 1 }, { x: 150, z: -720, y: 210, v: 245, r: 900, thr: .9, ab: 1 },
      { x: -400, z: -160, y: 120, v: 285, thr: 1, ab: 1 }, { x: -1000, z: 430, y: 210, v: 280, thr: 1, ab: 1 },
      { x: -1130, z: 1080, y: 520, v: 230, r: 700, thr: .8 }, { x: -300, z: 1380, y: 450, v: 215, r: 800, thr: .7 }, { x: 700, z: 1120, y: 300, v: 195, r: 900, thr: .6 },
      { x: ax, z: az + 780, y: 250, v: 180, r: 700, thr: .55 }, { x: ax, z: az - 50, y: 230, v: 170, thr: .5 },
      ...arc(ax - bR, az - 50, bR, 0, -PI, 12, t => ({ y: 230 - 70 * t, v: 170 - 60 * t, thr: .45 })).slice(1),
      { x: ax - 2 * bR, z: az + 760, y: 150, v: 105, thr: .45 },
      ...arc(ax - bR, az + 760, bR, PI, 0, 12, t => ({ y: 150 - 115 * sm(t), v: 105 - 22 * t, thr: .5 })).slice(1),
      { x: ax, z: az + 470, y: 0, v: 76, g: 1, thr: .3 }, { x: ax, z: az - 70, y: 0, v: 9, g: 1, thr: .25 }, { x: ax, z: az - 140, y: 0, v: 7, g: 1, r: 18, thr: .25 },
      { x: txw, z: az - 140, y: 0, v: 7, g: 1, r: 18, thr: .25 }, { x: txw, z: hz, y: 0, v: 7, g: 1, r: 18, thr: .25 }, { x: hx + 40, z: hz, y: 0, v: 4, g: 1, thr: .2 }, { x: hx, z: hz, y: 0, v: 0, g: 1, thr: .1, hold: 6 }];
    // SR-71 (událost serveru): hangár 4 (letadlo nosem k vratům na východ) → tahač ho vytáhne na stání → start motorů → pojíždění, vzlet na sever,
    //   průlet nad městem, stoupání pryč (mise) → návrat od jihu, přistání s padákem, pojíždění na stání → tahač ho otočí a zatlačí zpátky do hangáru
    const h4 = A.hg4 || { x: ax - 276, z: az + 262 }, SX = ax - 180, SZ = h4.z, HX = h4.x + 1, lx = ax - 100, VF = 330;
    const srOut = [{ x: HX, z: SZ, y: 0, v: 0, g: 1, thr: 0 }, { x: HX + 7, z: SZ, y: 0, v: 1.8, g: 1, thr: 0 }, { x: SX - 7, z: SZ, y: 0, v: 1.8, g: 1, thr: 0 }, { x: SX, z: SZ, y: 0, v: 0, g: 1, thr: 0, hold: 1 }];
    const srDep = H => [{ x: SX, z: SZ, y: 0, v: 0, g: 1, thr: .2 },
      { x: SX + 20, z: SZ, y: 0, v: 7, g: 1, thr: .32 }, { x: lx, z: SZ, y: 0, v: 7, g: 1, r: 18, thr: .3 }, { x: lx, z: rS - 130, y: 0, v: 8, g: 1, r: 20, thr: .3 },
      { x: ax, z: rS - 130, y: 0, v: 6, g: 1, r: 22, thr: .3 }, { x: ax, z: rS - 165, y: 0, v: 0, g: 1, hold: H, thr: .55, ab: 1 },
      { x: ax, z: az - 420, y: 0, v: 102, g: 1, thr: 1, ab: 1 }, { x: ax, z: az - 820, y: 70, v: 125, thr: 1, ab: 1 }, { x: ax - 40, z: az - 1450, y: 280, v: 165, thr: 1, ab: 1 },
      { x: ax - 520, z: az - 1950, y: 380, v: 190, r: 700, thr: .9, ab: 1 }, { x: 0, z: -1350, y: 320, v: 215, r: 1100, thr: .9, ab: 1 },
      { x: -520, z: -260, y: 210, v: 235, r: 900, thr: 1, ab: 1 }, { x: -1600, z: 320, y: 330, v: 245, thr: 1, ab: 1 },
      { x: -3300, z: 950, y: 1500, v: 300, thr: 1, ab: 1 }, { x: -6000, z: 1600, y: 4200, v: 380, r: 2000, thr: .8 }, { x: -10500, z: 3300, y: 7000, v: VF, thr: .6 }];
    const srBack = [{ x: ax - 2600, z: az + 17000, y: 6000, v: VF, thr: .5 }, { x: ax, z: az + 8000, y: 2200, v: 260, r: 3000, thr: .4 }, { x: ax, z: az + 3200, y: 520, v: 140, thr: .35 }, { x: ax, z: az + 1500, y: 160, v: 100, thr: .4 }, { x: ax, z: az + 900, y: 60, v: 90, thr: .4 },
      { x: ax, z: az + 520, y: 0, v: 80, g: 1, thr: .2 }, { x: ax, z: az - 120, y: 0, v: 11, g: 1, thr: .2 }, { x: ax, z: az - 150, y: 0, v: 7, g: 1, r: 18, thr: .25 },
      { x: lx, z: az - 150, y: 0, v: 7, g: 1, r: 18, thr: .25 }, { x: lx, z: SZ, y: 0, v: 7, g: 1, r: 18, thr: .25 }, { x: SX + 16, z: SZ, y: 0, v: 3, g: 1, thr: .2 }, { x: SX, z: SZ, y: 0, v: 0, g: 1, thr: .12, hold: 8 }];
    const srIn = [{ x: SX + .3, z: SZ, y: 0, v: 0, g: 1, thr: 0 }, { x: SX, z: SZ, y: 0, v: 0, g: 1, thr: 0, hold: 2, pivot: 22 }, { x: SX - 8, z: SZ, y: 0, v: 1.6, g: 1, rev: 1, thr: 0 },
      { x: HX + 8, z: SZ, y: 0, v: 1.6, g: 1, rev: 1, thr: 0 }, { x: HX, z: SZ, y: 0, v: 0, g: 1, rev: 1, thr: 0, hold: 2 }];
    return { c17arr, c17dep, jet, stand, srOut, srDep, srBack, srIn, srS: { x: SX, z: SZ }, srH: h4 };
  }

  // ---------------------------------------------------------------- světla, podvozek
  let GLOW = null;
  function glowTex() { if (GLOW) return GLOW; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); GLOW = new THREE.CanvasTexture(c); return GLOW }
  function lamp(g, x, y, z, col, sz, blink) { const m = new THREE.SpriteMaterial({ map: glowTex(), color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), s = new THREE.Sprite(m); s.position.set(x, y, z); s.userData = { sz, blink: blink || 0 }; g.add(s); return s }
  function jetGear() { const g = new THREE.Group(), mS = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: .6, roughness: .4 }), mT = new THREE.MeshStandardMaterial({ color: 0x151617, roughness: .85 });
    const leg = (x, z, rw) => { const st = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, 1.3, 8), mS); st.position.set(x, -2.35, z); g.add(st); const w = new THREE.Mesh(new THREE.CylinderGeometry(rw, rw, .32, 16), mT); w.rotation.x = PI / 2; w.position.set(x, -3.4 + rw, z); g.add(w); const dr = new THREE.Mesh(new THREE.BoxGeometry(1.6, .06, .5), mS); dr.position.set(x, -1.95, z + (z > 0 ? .35 : z < 0 ? -.35 : .3)); dr.rotation.x = z >= 0 ? .9 : -.9; g.add(dr) };
    leg(5.6, 0, .32); leg(-2.6, 1.8, .45); leg(-2.6, -1.8, .45); g.traverse(o => { if (o.isMesh) o.castShadow = true }); return g }

  function tugBuild() { const g = new THREE.Group(), mY = new THREE.MeshStandardMaterial({ color: 0xe0b000, roughness: .55, metalness: .2 }), mK = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: .8 }), mG = new THREE.MeshStandardMaterial({ color: 0x2a3a46, roughness: .1, metalness: .5 });
    const b = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o };
    b(3.4, .9, 2.1, 0, .75, 0, mY); b(1.1, 1.1, 1.7, -1.05, 1.75, 0, mY); b(.05, .7, 1.4, -.48, 1.85, 0, mG); b(2.6, .08, .12, 2.9, .55, 0, mK);
    for (const x of [-1.1, 1.1]) for (const z of [-.95, .95]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .32, 14), mK); w.rotation.x = PI / 2; w.position.set(x, .42, z); g.add(w) }
    const bl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffa000, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); bl.position.set(-1.05, 2.45, 0); bl.scale.setScalar(.7); g.add(bl); g.userData.bl = bl; return g }

  // ---------------------------------------------------------------- SR-71 Blackbird (low-poly, nos +x, vpravo +z, rovina křídla y = 0, kola 2,1 m pod ní)
  function srBuild() { const g = new THREE.Group(); g.name = 'sr71';
    const mB = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: .6, metalness: .22, flatShading: true, side: THREE.DoubleSide }), mD = new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: .35, metalness: .6, flatShading: true, side: THREE.DoubleSide });
    const mG = new THREE.MeshStandardMaterial({ color: 0x1e2a36, roughness: .08, metalness: .85 }), mS = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: .6, roughness: .4 }), mT = new THREE.MeshStandardMaterial({ color: 0x151617, roughness: .85 }), mN = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: .9, side: THREE.DoubleSide });
    const add = (geo, m, o) => { const q = new THREE.Mesh(geo, m); if (o) o(q); q.castShadow = true; g.add(q); return q };
    // trup s ostrými bočními hranami (chiny), které vpředu vybíhají ze špičky nosu a vzadu přecházejí do křídla
    const ST = [[16.4, .03, .03], [15.5, .2, .45], [14, .42, 1], [12.5, .6, 1.55], [11, .76, 2], [9.5, .86, 2.4], [8, .93, 2.7], [6.5, .98, 2.95], [5, 1.01, 3.1], [3.6, 1.03, 3.2], [2, 1.04, 1.15], [-2, 1.04, 1.15], [-6, 1.01, 1.1], [-9, .94, 1], [-11.5, .84, .9], [-13.5, .6, .66], [-15, .34, .38], [-16.3, .07, .09]];
    const K = 10, rings = ST.map(([x, ht, c]) => { const e = .5 + 1.1 * Math.min(1, Math.max(0, (c - 1.1) / 1.6)), r = [];
      for (let k = 0; k <= K; k++) { const z = c * Math.cos(PI * k / K), q = 1 - (z / c) * (z / c); r.push([x, ht * Math.pow(Math.max(0, q), e), z]) }
      for (let k = 1; k < K; k++) { const z = -c * Math.cos(PI * k / K), q = 1 - (z / c) * (z / c); r.push([x, -ht * .55 * Math.pow(Math.max(0, q), e * .8), z]) } return r });
    { const m = rings[0].length, P = [], I = []; for (const r of rings) for (const p of r) P.push(p[0], p[1], p[2]);
      for (let i = 0; i < rings.length - 1; i++)for (let j = 0; j < m; j++) { const j2 = (j + 1) % m, a = i * m + j, b = i * m + j2, c = (i + 1) * m + j, d = (i + 1) * m + j2; I.push(a, c, b, b, c, d) }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); add(geo, mB) }
    // delta křídlo (obě poloviny jedním tvarem), tloušťka 0,2 m
    { const H = [[3.6, 1], [3.6, 3.2], [1.2, 5.6], [-8.4, 8.47], [-10.9, 8.47], [-12.9, 5.6], [-12.2, 1]], pts = H.map(p => new THREE.Vector2(p[0], p[1])).concat(H.slice().reverse().map(p => new THREE.Vector2(p[0], -p[1])));
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: .2, bevelEnabled: false }); geo.rotateX(PI / 2); geo.translate(0, .1, 0); add(geo, mB) }
    // gondoly motorů s kuželem v sání a tryskou
    const lath = (pp, n, m) => { const geo = new THREE.LatheGeometry(pp.map(p => new THREE.Vector2(p[0], p[1])), n); geo.rotateZ(-PI / 2); return geo };
    const nac = lath([[1.15, -15.1], [1.22, -13], [1.3, -10], [1.32, -3], [1.25, 2], [1.12, 3.6], [1.0, 3.6], [.96, 2.6]], 24), spike = lath([[0, 5.6], [.34, 4.8], [.6, 3.6], [.76, 2.6], [.7, 2]], 20), noz = lath([[1.02, -15.2], [1.0, -14.2], [.62, -14.2]], 20);
    for (const sg of [-1, 1]) { add(nac, mB, q => q.position.z = sg * 4.4); add(spike, mD, q => q.position.z = sg * 4.4); add(noz, mN, q => q.position.z = sg * 4.4) }
    // svislé ocasní plochy na gondolách, skloněné dovnitř
    const fc = document.createElement('canvas'); fc.width = 256; fc.height = 96; { const x = fc.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0)'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#e8e8e4'; x.font = 'bold 44px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SR-71', 128, 50) }
    const ftx = new THREE.CanvasTexture(fc), fm = new THREE.MeshBasicMaterial({ map: ftx, transparent: true, depthWrite: false });
    const fin = new THREE.ExtrudeGeometry(new THREE.Shape([[-8.6, 0], [-13.8, 0], [-14.3, 2.6], [-12.1, 2.6]].map(p => new THREE.Vector2(p[0], p[1]))), { depth: .14, bevelEnabled: false }); fin.translate(0, 0, -.07);
    for (const sg of [-1, 1]) { const fg = new THREE.Group(); fg.position.set(0, 1.2, sg * 4.4); fg.rotation.x = -sg * .26; g.add(fg); const f = new THREE.Mesh(fin, mB); f.castShadow = true; fg.add(f);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .97), fm); t.position.set(-12.6, 1.35, sg * .09); if (sg < 0) t.rotation.y = PI; fg.add(t) }
    // kabiny pilota a operátora za sebou
    //   kryty se otevírají nahoru, závěs je na pravé straně (posádka nastupuje zleva); pod krytem tmavý otvor kokpitu
    const cans = [], mGc = mG.clone(); mGc.side = THREE.DoubleSide;
    for (const [cx, cy, sx, sy, sz] of [[10.6, .74, 1.25, .42, .5], [8.6, .86, 1, .36, .48]]) { const hg = new THREE.Group(); hg.position.set(cx, cy, sz); g.add(hg);
      const c = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, 2 * PI, 0, PI / 2), mGc); c.scale.set(sx, sy, sz); c.position.z = -sz; c.castShadow = true; hg.add(c); cans.push(hg);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ color: 0x050506 })); hole.rotation.x = -PI / 2; hole.scale.set(sx * .9, sz * .85, 1); hole.position.set(cx, cy + .08, 0); g.add(hole) }
    g.userData.cans = cans;
    // podvozek: přední dvojkolí, hlavní po třech kolech vedle sebe
    const gear = new THREE.Group(); g.add(gear);
    const leg = (x, z, y0, y1) => { const st = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, y0 - y1, 8), mS); st.position.set(x, (y0 + y1) / 2, z); gear.add(st) };
    const wheel = (x, z, r, w) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), mT); q.rotation.x = PI / 2; q.position.set(x, -2.1 + r, z); gear.add(q) };
    leg(9.8, 0, -.4, -1.8); for (const z of [-.24, .24]) wheel(9.8, z, .37, .22);
    for (const sg of [-1, 1]) { leg(-1.4, sg * 2.45, -.1, -1.7); for (const z of [2.0, 2.45, 2.9]) wheel(-1.4, sg * z, .42, .26) }
    gear.traverse(o => { if (o.isMesh) o.castShadow = true }); g.userData.gear = gear;
    // plamen přídavného spalování s rázovými kužely; zelený záblesk TEB při startu motoru
    const fcv = document.createElement('canvas'); fcv.width = 64; fcv.height = 512; { const x = fcv.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(.12, 'rgba(255,214,120,.95)'); gr.addColorStop(.55, 'rgba(255,120,40,.55)'); gr.addColorStop(1, 'rgba(255,70,20,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 512);
      for (let k = 0; k < 6; k++) { const y = 40 + k * 62, a = .9 - k * .14, gd = x.createLinearGradient(0, y - 16, 0, y + 16); gd.addColorStop(0, 'rgba(255,255,255,0)'); gd.addColorStop(.5, 'rgba(255,255,230,' + a.toFixed(2) + ')'); gd.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gd; x.fillRect(0, y - 16, 64, 32) } }
    const ftex = new THREE.CanvasTexture(fcv); ftex.wrapS = THREE.RepeatWrapping;
    const flGeo = new THREE.CylinderGeometry(.95, .18, 10, 18, 1, true); flGeo.rotateZ(-PI / 2); flGeo.translate(-5, 0, 0);
    const coGeo = new THREE.CylinderGeometry(.55, .1, 4.2, 14, 1, true); coGeo.rotateZ(-PI / 2); coGeo.translate(-2.1, 0, 0);
    const fl = [], teb = [];
    for (const sg of [-1, 1]) { const m = new THREE.MeshBasicMaterial({ map: ftex, color: 0xffb46a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), f = new THREE.Mesh(flGeo, m); f.position.set(-15.1, 0, sg * 4.4); f.visible = false; g.add(f); fl.push(f);
      const c = new THREE.Mesh(coGeo, new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: .62, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); c.position.copy(f.position); c.visible = false; g.add(c); fl.push(c);
      const t = new THREE.Mesh(coGeo, new THREE.MeshBasicMaterial({ color: 0x2bff4a, transparent: true, opacity: .82, depthWrite: false, side: THREE.DoubleSide })); t.position.copy(f.position); t.visible = false; g.add(t); teb.push(t) }
    g.userData.fl = fl; g.userData.teb = teb;
    // brzdicí padák (za ocasem mezi kýly): lana a oranžovobílý vrchlík
    { const ch = new THREE.Group(); ch.position.set(-12.6, .9, 0); g.add(ch); const cc = document.createElement('canvas'); cc.width = 256; cc.height = 64; const x = cc.getContext('2d'); for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#f4f1ea' : '#ff6a1c'; x.fillRect(k * 16, 0, 16, 64) }
      const cm = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cc), roughness: .85, side: THREE.DoubleSide }), cg = new THREE.SphereGeometry(5.2, 18, 8, 0, 2 * PI, 0, PI / 2); cg.rotateZ(PI / 2);
      const can = new THREE.Mesh(cg, cm); can.position.x = -26; ch.add(can); const lg = []; for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI; lg.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(-26, Math.cos(a) * 5.1, Math.sin(a) * 5.1)) }
      ch.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lg), new THREE.LineBasicMaterial({ color: 0xdedad0 }))); ch.visible = false; g.userData.chute = ch; g.userData.can = can }
    g.traverse(o => { if (o.isMesh && o.material !== mG) o.receiveShadow = false }); return g }
  // startovací vozík AG330 (žlutý, dva motory) – stojí u nosu při startu motorů
  function cartBuild() { const g = new THREE.Group(), mY = new THREE.MeshStandardMaterial({ color: 0xd9b31a, roughness: .55, metalness: .2 }), mK = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: .8 });
    const b = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o };
    b(3.6, 1.2, 1.8, 0, 1.05, 0, mY); b(3.7, .12, 1.9, 0, 1.7, 0, mK); b(.5, .5, .5, 2.1, 1.0, 0, mK); for (const x of [-1.2, 1.2]) for (const z of [-.85, .85]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .25, 12), mK); w.rotation.x = PI / 2; w.position.set(x, .38, z); g.add(w) } return g }

  // pozemní technika SR-71 (nos / předek +x, vpravo +z): cisterna s JP-7, dodávka posádky (PSD), pojízdné schůdky, posádka v přetlakových oblecích
  const MS = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .6, metalness: .15 }, o || {}));
  function bxm(g, w, h, d, x, y, z, m) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o }
  function whl(g, x, z, r, w, m) { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), m); q.rotation.x = PI / 2; q.position.set(x, r, z); g.add(q); return q }
  function lbl(t, w, h, fg, bg) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = 'bold ' + Math.round(h * .62) + 'px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2 + 2); return new THREE.CanvasTexture(c) }
  function fuelBuild() { const g = new THREE.Group(), mW = MS(0xe9e7e0), mO = MS(0x4f5a3a), mK = MS(0x1a1b1d, { roughness: .85 }), mG = MS(0x22303c, { roughness: .1, metalness: .5 }), mS = MS(0xa8adb3, { metalness: .6, roughness: .35 });
    bxm(g, 8.4, .35, 2.2, 0, .85, 0, mK); bxm(g, 2.0, 2.0, 2.4, 3.1, 1.95, 0, mO); bxm(g, .06, .8, 2.0, 4.12, 2.35, 0, mG); bxm(g, 1.2, .06, 2.4, 3.1, 2.98, 0, mK);
    const tk = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 5.6, 18), mW); tk.rotation.z = PI / 2; tk.position.set(-1.25, 2.12, 0); tk.castShadow = true; g.add(tk);
    for (const sg of [-1, 1]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(3.2, .8), new THREE.MeshBasicMaterial({ map: lbl('JP-7', 256, 64, '#1d4f9a', '#e9e7e0') })); t.position.set(-1.25, 2.1, sg * 1.09); if (sg < 0) t.rotation.y = PI; g.add(t) }
    bxm(g, .9, .9, 1.6, -4.0, 1.5, 0, mS); for (const x of [3.0, -2.2, -3.4]) for (const z of [-.95, .95]) whl(g, x, z, .5, .34, mK); return g }
  function vanBuild() { const g = new THREE.Group(), mW = MS(0xdfe3e6, { metalness: .3 }), mB = MS(0x1d4f9a), mK = MS(0x1a1b1d, { roughness: .85 }), mG = MS(0x22303c, { roughness: .1, metalness: .5 });
    bxm(g, 5.4, 2.3, 2.1, 0, 1.6, 0, mW); bxm(g, .06, .8, 1.9, 2.72, 2.2, 0, mG); for (const sg of [-1, 1]) { bxm(g, 3.6, .25, .02, -.6, 1.75, sg * 1.06, mB); bxm(g, .9, .6, .02, 1.9, 2.2, sg * 1.06, mG) }
    const t = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .5), new THREE.MeshBasicMaterial({ map: lbl('PSD', 128, 40, '#1d4f9a', '#dfe3e6') })); t.position.set(-.6, 2.25, 1.061); g.add(t);
    for (const x of [1.8, -1.8]) for (const z of [-.9, .9]) whl(g, x, z, .42, .28, mK); return g }
  function ladderBuild() { const g = new THREE.Group(), mY = MS(0xd9b31a, { roughness: .5 }), mK = MS(0x1a1b1d, { roughness: .85 }), mS = MS(0x9aa0a6, { metalness: .6, roughness: .4 });
    bxm(g, 5.0, .25, 1.5, -.5, .45, 0, mY); for (const x of [-2.6, 1.6]) for (const z of [-.6, .6]) whl(g, x, z, .22, .16, mK);
    for (let k = 0; k < 9; k++) { const u = k / 8, x = -2.7 + u * 3.6, y = .62 + u * 2.0; bxm(g, .32, .06, 1.1, x, y, 0, mS) }
    bxm(g, 1.6, .1, 1.3, 1.75, 2.62, 0, mS);
    for (const z of [-.62, .62]) { const r = new THREE.Mesh(new THREE.BoxGeometry(4.3, .05, .05), mY); r.position.set(-.9, 2.55, z); r.rotation.z = Math.atan2(2.0, 3.6); g.add(r); bxm(g, 1.6, .05, .05, 1.75, 3.62, z, mY);
      for (const x of [1.0, 2.5]) bxm(g, .05, 1.0, .05, x, 3.12, z, mY); bxm(g, .08, 2.4, .08, 1.0, 1.4, z, mY); bxm(g, .08, 2.4, .08, 2.5, 1.4, z, mY) } return g }
  function crewBuild() { const g = new THREE.Group(), mSu = MS(0xc9a24e, { roughness: .7 }), mH = MS(0xf2f1ea, { roughness: .35 }), mV = MS(0xd8a520, { roughness: .05, metalness: .9 }), mK = MS(0x1a1b1d, { roughness: .8 }), mC = MS(0xb8bdc2, { metalness: .6, roughness: .3 });
    const leg = () => { const p = new THREE.Group(); p.position.y = .92; g.add(p); bxm(p, .17, .84, .19, 0, -.44, 0, mSu); bxm(p, .27, .1, .19, .04, -.86, 0, mK); return p };
    const L = leg(), R = leg(); L.position.z = -.11; R.position.z = .11; bxm(g, .32, .62, .46, 0, 1.24, 0, mSu);
    const arm = z => { const p = new THREE.Group(); p.position.set(0, 1.5, z); g.add(p); bxm(p, .14, .6, .14, 0, -.3, 0, mSu); return p };
    const aL = arm(-.3), aR = arm(.3); bxm(aR, .38, .3, .14, 0, -.7, .05, mC);
    const h = new THREE.Mesh(new THREE.SphereGeometry(.19, 14, 10), mH); h.position.y = 1.74; h.castShadow = true; g.add(h);
    const v = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 8, PI - PI / 2.6, PI / 1.3, PI / 3.2, PI / 2.6), mV); v.position.set(.03, 1.74, 0); g.add(v);
    g.userData = { L, R, aL, aR }; return g }
  // ---------------------------------------------------------------- zvuk
  function voice(kind) { if (typeof AU === 'undefined' || !AU || !AU.ac || !AU.nb) return null; const ac = AU.ac; try {
      const src = ac.createBufferSource(); src.buffer = AU.nb; src.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = kind === 'jet' ? 700 : 430; bp.Q.value = kind === 'jet' ? .45 : .6;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000; const g = ac.createGain(); g.gain.value = 0; const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = kind === 'jet' ? 44 : 58; const ol = ac.createBiquadFilter(); ol.type = 'lowpass'; ol.frequency.value = 210; const og = ac.createGain(); og.gain.value = kind === 'jet' ? .28 : .34;
      const wh = ac.createOscillator(); wh.type = 'triangle'; wh.frequency.value = kind === 'jet' ? 3900 : 2900; const wg = ac.createGain(); wg.gain.value = 0;
      if (kind === 'sr') { bp.frequency.value = 520; bp.Q.value = .5; o.frequency.value = 36; og.gain.value = .34; wh.frequency.value = 3300 }
      src.connect(bp); bp.connect(lp); o.connect(ol); ol.connect(og); og.connect(lp); wh.connect(wg); wg.connect(lp); lp.connect(g); if (pan) { g.connect(pan); pan.connect(AU.mg) } else g.connect(AU.mg);
      src.start(); o.start(); wh.start(); return { kind, src, bp, lp, g, o, wh, wg, pan, te: null } } catch (e) { return null } }

  // ---------------------------------------------------------------- stav
  const PL = {};   // c17, jet: {g, path(s), boxes, ...}
  function now() { return Date.now() / 1000 + SRE.sk + S.off }
  function cyc() { const t = now() % CYC; return t < 0 ? t + CYC : t }
  const since = (tau, s0) => { let d = (tau - s0) % CYC; if (d < 0) d += CYC; return d };

  // poloha letadla v absolutním čase T (s) → {pose, vis, run(motor běží)}
  const tmpP = {}, cy = T => ((T % CYC) + CYC) % CYC;
  function c17State(T, o) { const C = PL.c17, tau = cy(T); o = o || {}; const da = since(tau, SCHED.c17arr), dd = since(tau, SCHED.c17dep);
    if (dd < C.dep.T) { C.dep.at(dd, o); o.vis = 1; o.run = 1; o.ev = 'dep'; o.et = dd; return o }
    if (da < C.arr.T) { C.arr.at(da, o); o.vis = 1; o.run = 1; o.ev = 'arr'; o.et = da; return o }
    if (da < SCHED.c17dep - SCHED.c17arr) { C.arr.at(C.arr.T, o); o.vis = 1; o.run = 0; o.ev = 'park'; return o }
    o.vis = 0; o.run = 0; o.ev = 'away'; return o }
  // stíhačka: během akce SR-71 zůstává v hangáru (lety, které začaly před akcí, doletí)
  function jetSkip(sA) { const P = srPlan(); return !!P && sA >= P.t0 - 2 && sA <= P.tEnd }
  function jetState(T, o) { const J = PL.jet, tau = cy(T); o = o || {}; for (const s0 of SCHED.jet) { const d = since(tau, s0); if (d < J.path.T && !jetSkip(T - d)) { J.path.at(d, o); o.vis = 1; o.run = 1; o.ev = 'fly'; o.et = d; return o } }
    J.path.at(0, o); o.vis = 1; o.run = 0; o.ev = 'hangar'; return o }
  // vrata hangáru 3: otevřená při výjezdu a před návratem
  function doorOpen(T) { const J = PL.jet, tau = cy(T); let k = 0; for (const s0 of SCHED.jet) { const d = since(tau, s0); if (jetSkip(T - d)) continue; k = Math.max(k, sm(d / 9) * (1 - sm((d - J.tOut) / 9)), d < J.path.T + 12 ? sm((d - J.tIn + 30) / 9) * (1 - sm((d - J.path.T - 2) / 9)) : 0) } return k }

  // ---------------------------------------------------------------- SR-71: událost serveru
  // Server (/api/sr71) pošle začátek akce t0, průběh si každý hráč spočítá sám ze stejných čísel, takže všichni vidí totéž ve stejnou chvíli.
  // Od t0: 0:03 vrata hangáru 4, 0:12 tahač, 0:32 vytažení na stání, 1:40 schůdky, 1:48 cisterna (tankuje do 5:30), 3:20 kryty kabin nahoru,
  // 6:18 dodávka s posádkou, 6:44 posádka nastupuje, 8:12 startovací vozík, 8:25 kryty dolů, 9:00 start levého motoru (zážeh 9:12),
  // 9:48 start pravého motoru (zážeh 10:00), 10:42 pojíždění, 12:00 rozjezd (přídavné spalování 2,5 s předtím), vzlet, průlet nad městem a pryč.
  // Po misi návrat od jihu, přistání s padákem, pojíždění na stání, vypnutí motorů, tahač ho otočí a zatlačí do hangáru, vrata se zavřou.
  const SRE = { ev: null, sk: 0, plan: null };   // ev = {id, t0 (s, čas serveru), by}; sk = o kolik jdou hodiny serveru napřed proti prohlížeči (s)
  const CYCW = { to: [[80, 135], [756, 850]], ld: [[80, 176], [685, 850]] };   // dráhu a pojezd v tu dobu používá C-17 (cyklus 20 min); stejná čísla má server.js
  function freeW(T, a, b, W) { for (let d = a; d <= b; d += 5) { const c = cy(T + d); for (const w of W) if (c >= w[0] && c <= w[1]) return false } return true }
  function srEv(ev, sk) { if (sk != null && isFinite(sk)) SRE.sk = sk; const e = ev && isFinite(ev.t0) ? { id: ev.id, t0: ev.t0 / 1000, by: ev.by || '' } : null;
    if (!e && !SRE.ev) return; if (e && SRE.ev && e.id === SRE.ev.id && Math.abs(e.t0 - SRE.ev.t0) < .01) return; SRE.ev = e; SRE.plan = null }
  // trasy pozemní techniky: úseky {a, b (s), body (vyhlazené), rev (couvá)}
  function chaikin(p, n) { for (let k = 0; k < n; k++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]) } o.push(p[p.length - 1]); p = o } return p }
  function leg(a, b, pts, rev) { const S0 = PL.srS, q = chaikin(pts.map(p => [S0.x + p[0], S0.z + p[1]]), 3), L = [0]; for (let i = 1; i < q.length; i++)L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); return { a, b, q, L, rev: !!rev } }
  function legAt(g, u, o) { const s = u * g.L[g.L.length - 1]; let i = 1; while (i < g.L.length - 1 && g.L[i] < s) i++; const a = g.q[i - 1], b = g.q[i], f = clamp((s - g.L[i - 1]) / Math.max(1e-6, g.L[i] - g.L[i - 1]), 0, 1);
    o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) + (g.rev ? PI : 0); return o }
  function vehAt(legs, T, o) { let g = legs[0], u = 0; for (const l of legs) { if (T < l.a) break; g = l; if (T >= l.b) { u = 1; continue } u = sm((T - l.a) / (l.b - l.a)); break } legAt(g, u, o); o.mv = u > 0 && u < 1; return o }
  function srLegs(P) { const t0 = P.t0, R = PL.sr, hx = R.HXo, E = P.tOutEnd, B = P.tBackEnd, I = P.tInEnd;
    return {
      tug: [leg(t0 + 12, t0 + 30, [[-14, -30], [-14, -22], [-30, -13], [-58, -5], [-66, -1], [hx, 0]]),
        leg(E + 2, E + 8, [[21.1, 0], [26, .6], [30, 4], [31, 8]], 1), leg(E + 8, E + 28, [[31, 8], [32, -10], [28, -38], [10, -44], [-8, -45], [-14, -40], [-14, -30]]),
        leg(B + 2, B + 22, [[-14, -30], [-14, -22], [-30, -14], [-37, -6], [-33, -1], [-21.1, 0]]),
        leg(I + 2, I + 8, [[hx, 0], [hx + 6, .5], [hx + 10, 4], [hx + 11, 8]], 1), leg(I + 8, I + 30, [[hx + 11, 8], [hx + 12, -10], [hx + 19, -40], [-24, -45], [-14, -40], [-14, -30]])],
      ladder: [leg(t0 + 100, t0 + 122, [[2, -30], [2, -24], [9.6, -16], [9.6, -6.4]]), leg(t0 + 560, t0 + 578, [[9.6, -6.4], [9.6, -16], [2, -24], [2, -30]], 1)],
      fuel: [leg(t0 + 108, t0 + 136, [[12, -30], [12, -22], [26, -14], [31, -2], [27, 10], [16, 13.5], [-2, 13.5]]),
        leg(t0 + 334, t0 + 362, [[-2, 13.5], [-20, 14], [-30, 6], [-31, -14], [-24, -38], [0, -45], [10, -42], [12, -36], [12, -30]])],
      van: [leg(t0 + 378, t0 + 402, [[24, -30], [24, -24], [16, -19], [13, -14.5], [18, -13], [24, -13]]), leg(t0 + 470, t0 + 496, [[24, -13], [34, -14], [40, -26], [37, -42], [28, -45], [24, -40], [24, -30]])],
      cart: [leg(t0 + 492, t0 + 516, [[-6, -30], [-6, -22], [-22, -17], [-28, -9], [-20, -7.6], [1, -7.6]]),
        leg(t0 + 562, t0 + 584, [[1, -7.6], [20, -7.6], [27, 0], [22, 12], [-4, 16], [-24, 14], [-28, 8], [-18, 7.6], [1, 7.6]]),
        leg(t0 + 612, t0 + 632, [[1, 7.6], [22, 8], [30, 0], [34, -16], [30, -40], [-2, -45], [-6, -40], [-6, -30]])] } }
  // posádka: klíčové body [t (s od začátku), x, z (od stání), y (m nad zemí)]
  const CREW = [[[404, 24.5, -11.6, 0], [418, 10.2, -11.2, 0], [419, 9.8, -10.4, 0], [426, 9.6, -5.5, 2.62], [428, 9.6, -4.3, 2.62], [431, 10.6, -.7, 2.75], [433, 10.6, -.2, 2.0]],
    [[406, 25.5, -11.8, 0], [421, 10.2, -11.4, 0], [422, 9.8, -10.4, 0], [429, 9.6, -5.5, 2.62], [431, 9.4, -4.3, 2.62], [434, 8.6, -.7, 2.85], [436, 8.6, -.2, 2.1]]];
  function srPlan() { const ev = SRE.ev, R = PL.sr; if (!ev || !R) return null; if (SRE.plan && SRE.plan.t0 === ev.t0 && SRE.plan.id === ev.id) return SRE.plan;
    const t0 = ev.t0, D = R.dep, B = R.back, P = { t0, id: ev.id, by: ev.by };
    P.tOut = t0 + 32; P.tOutEnd = P.tOut + R.out.T;
    let tRel = t0 + 720; for (let k = 0; k < 160 && !freeW(tRel, -85, 25, CYCW.to); k++)tRel += 5; P.tRel = tRel;   // rozjezd; na dráze C-17 → SR-71 počká na stání
    P.tAB = tRel - 2.5; P.tDep = tRel - D.tRel; P.tAir = P.tDep + D.tAir; P.tDepEnd = P.tDep + D.T; P.tBoom = P.tAir + 95;
    let tb = P.tDepEnd + 70; for (let k = 0; k < 200 && !freeW(tb + B.tTD, -35, 105, CYCW.ld); k++)tb += 5;   // mise: návrat tak, aby při přistání nepřekážel C-17
    P.tBack = tb; P.tApp = tb + B.tApp; P.tTD = tb + B.tTD; P.tCE = tb + B.tCE; P.tBackEnd = tb + B.T; P.tOff = P.tBackEnd - 2;
    P.tIn = P.tBackEnd + 26; P.tInEnd = P.tIn + R.in.T; P.tEnd = P.tInEnd + 32;
    P.eL = t0 + 540; P.eR = t0 + 588; P.cart = [t0 + 516, t0 + 612];
    P.legs = srLegs(P); SRE.plan = P; return P }
  function srState(T, o) { const R = PL.sr, P = srPlan(); o = o || {}; o.e = -1; o.eng = 0; o.spd = 0; o.cart = 0; o.ab = 0; o.run = 0; o.vis = 1; o.ph = 'hangar';
    if (!P || T < P.t0 || T > P.tEnd) { R.out.at(0, o); o.thr = 0; o.ab = 0; return o }
    o.e = T - P.t0;
    if (T < P.tOut) { R.out.at(0, o); o.ph = 'prep' } else if (T < P.tOutEnd) { R.out.at(T - P.tOut, o); o.ph = 'tow' } else if (T < P.tDep) { R.out.at(R.out.T, o); o.ph = 'stand' }
    else if (T < P.tDepEnd) { R.dep.at(T - P.tDep, o); o.ph = T < P.tAir ? 'taxi' : 'fly' } else if (T < P.tBack) { R.dep.at(R.dep.T, o); o.ph = 'away'; o.vis = 0 }
    else if (T < P.tBackEnd) { R.back.at(T - P.tBack, o); o.ph = 'back' } else if (T < P.tIn) { R.back.at(R.back.T, o); o.ph = 'stand2' } else { R.in.at(Math.min(T - P.tIn, R.in.T), o); o.ph = T < P.tInEnd ? 'in' : 'hangar' }
    o.eng = (T > P.eL + 12 && T < P.tOff ? 1 : 0) + (T > P.eR + 12 && T < P.tOff ? 1 : 0); o.run = o.eng ? 1 : 0; o.spd = T >= P.tOff ? clamp(1 - (T - P.tOff) / 8, 0, 1) : 0;
    if (o.ph === 'prep' || o.ph === 'tow' || o.ph === 'stand' || o.ph === 'in' || o.ph === 'hangar' || o.ph === 'stand2') { o.thr = o.eng > 1 ? .16 : o.eng ? .1 : 0; o.ab = 0 }
    if (o.ph === 'taxi' && T < P.tRel) { if (T < P.tAB) { o.ab = 0; if (T > P.tRel - 12) o.thr = .55 } else { o.ab = 1; o.thr = .85 } }
    if (!o.run) o.ab = 0; o.cart = T > P.cart[0] && T < P.cart[1] ? clamp(Math.min(T - P.cart[0], P.cart[1] - T) / 1.5, 0, 1) : 0; return o }
  function doorK(a, b, T) { return sm((T - a) / (b - a)) }
  function door4(T) { const P = srPlan(); if (!P || T < P.t0 || T > P.tEnd) return 0;
    return Math.max(doorK(P.t0 + 3, P.t0 + 15, T) * (1 - doorK(P.tOutEnd + 12, P.tOutEnd + 24, T)), doorK(P.tBackEnd + 6, P.tBackEnd + 18, T) * (1 - doorK(P.tInEnd + 6, P.tInEnd + 18, T))) }

  function place(g, p, Y0) { g.position.set(p.x, Y0 + p.h0 + p.y, p.z); g.rotation.set(p.rol, p.yaw, p.pit, 'YZX') }

  // dynamické kolize (trup na zemi, vrata) – přidané do W.boxes, W.cell je vrací v okolí
  function box(W, hx, hy, hz) { const b = { cx: 0, cy: -999, cz: 0, hx, hy, hz, yaw: 0, c: 1, s: 0 }; W.boxes.push(b); return W.boxes.length - 1 }
  function setBox(W, i, x, y, z, yaw) { const b = W.boxes[i]; b.cx = x; b.cy = y; b.cz = z; b.yaw = yaw; b.c = Math.cos(yaw); b.s = Math.sin(yaw) }

  function init(W, G, alt) {
    const A = W.AIR; if (!A || !A.hg3 || typeof HELI === 'undefined') return; S.W = W; S.alt = alt; S.Y0 = alt(A.x, A.z); S.A = A;
    const RT = routes(A), C17 = HELI._c17Build(); C17.g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false } }); C17.ramp.rotation.z = -.672; C17.door.rotation.z = -.435; if (C17.ig) C17.ig.visible = false; C17.g.visible = false; G.add(C17.g);
    const arr = mkPath(RT.c17arr, .37), dep = mkPath(RT.c17dep, .37);
    PL.c17 = { g: C17.g, arr, dep, lamps: [], boxes: [box(W, 28.5, 3.3, 3.4)] };
    { const g = C17.g, L = PL.c17.lamps; L.push(lamp(g, -11, 4.7, -26.3, 0xff2a2a, 1.4), lamp(g, -11, 4.7, 26.3, 0x22ff55, 1.4), lamp(g, -11.5, 4.7, -26.4, 0xffffff, 2.2, 1), lamp(g, -11.5, 4.7, 26.4, 0xffffff, 2.2, 1), lamp(g, -30.4, 16.4, 0, 0xffffff, 1.8, 1), lamp(g, -2, 8.2, 0, 0xff3020, 1.6, 2), lamp(g, 24.5, 2.2, 0, 0xfff6e0, 3.2, 3)) }
    PL.jet = { g: null, path: mkPath(RT.jet, 3.4), lamps: [], boxes: [box(W, 10.5, 2.2, 1.7), box(W, 3.6, .35, 7.1)] };
    { const P = PL.jet.path; let tOut = 40, tIn = P.T - 30; for (let i = 0; i < P.M; i++) { const dx = P.x[i] - A.hg3.x; if (dx > 45) { tOut = i * P.DT; break } } for (let i = P.M - 1; i >= 0; i--) { const dx = P.x[i] - A.hg3.x; if (dx > 45 || Math.abs(P.z[i] - A.hg3.z) > 3) { tIn = i * P.DT; break } } PL.jet.tOut = tOut + 4; PL.jet.tIn = tIn }
    HELI._jetBuild().then(g => { const gr = jetGear(); g.add(gr); g.userData.gear = gr; g.traverse(o => { if (o.isMesh) o.castShadow = true }); G.add(g); PL.jet.g = g;
      const L = PL.jet.lamps; L.push(lamp(g, -5.2, .1, -7.1, 0xff2a2a, .9), lamp(g, -5.2, .1, 7.1, 0x22ff55, .9), lamp(g, -11.4, 1.4, 0, 0xffffff, 1.2, 1), lamp(g, 7.5, -1.6, 0, 0xfff6e0, 2.2, 3)) }).catch(e => console.warn('stíhačka', e));
    // SR-71 v hangáru 4, trasy akce a pozemní technika
    { const g = srBuild(); g.traverse(o => { if (o.isMesh && o.castShadow !== false) o.castShadow = true }); G.add(g); PL.srS = RT.srS;
      const ax = A.x, hz = A.z + A.L / 2 - 165, holdAt = P => { for (let i = 0; i < P.M; i++)if (Math.abs(P.x[i] - ax) < 1 && Math.abs(P.z[i] - hz) < 1 && P.v[i] < .2) return i * P.DT; return 60 };
      let dep = mkPath(RT.srDep(0), 2.1); dep = mkPath(RT.srDep(Math.max(4, 78 - holdAt(dep))), 2.1);   // od vyjetí ze stání do rozjezdu 78 s
      { const h = holdAt(dep); dep.tRel = dep.T; dep.tAir = dep.T; for (let i = Math.round(h / dep.DT); i < dep.M; i++)if (dep.v[i] > .5) { dep.tRel = i * dep.DT; break } for (let i = 0; i < dep.M; i++)if (!dep.g[i]) { dep.tAir = i * dep.DT; break } }
      const back = mkPath(RT.srBack, 2.1); back.tTD = back.T; back.tCE = back.T; back.tApp = 0; for (let i = 0; i < back.M; i++) { const t = i * back.DT; if (!back.tApp && back.y[i] < 320) back.tApp = t; if (back.tTD === back.T && back.g[i]) back.tTD = t; if (back.tTD < back.T && back.tCE === back.T && back.v[i] < 14) { back.tCE = t; break } }
      PL.sr = { g, out: mkPath(RT.srOut, 2.1), dep, back, in: mkPath(RT.srIn, 2.1), lamps: [], boxes: [box(W, 16.3, 1.6, 1.4), box(W, 9.5, 1.0, 8.4)], HXo: RT.srH.x + 22.1 - RT.srS.x };
      const L = PL.sr.lamps; L.push(lamp(g, -10.9, .15, -8.47, 0xff2a2a, .5), lamp(g, -10.9, .15, 8.47, 0x22ff55, .5), lamp(g, -14.2, 3.9, -3.7, 0xffffff, .8, 1), lamp(g, -14.2, 3.9, 3.7, 0xffffff, .8, 1), lamp(g, 0, -.7, 0, 0xff3020, .7, 2), lamp(g, 10.3, -1.3, 0, 0xfff6e0, 1.1, 3));
      const V = PL.srV = { tug: tugBuild(), cart: cartBuild(), fuel: fuelBuild(), van: vanBuild(), ladder: ladderBuild(), crew: [crewBuild(), crewBuild()] };
      for (const k of ['tug', 'cart', 'fuel', 'van', 'ladder']) G.add(V[k]); for (const c of V.crew) { c.visible = false; G.add(c) }
      PL.srPark = srLegs({ t0: -1e9, tOutEnd: -1e9, tBackEnd: -1e9, tInEnd: -1e9 });
      // hadice z cisterny ke kořeni pravého křídla (cisterna i letadlo při tankování stojí)
      const S0 = RT.srS, Y = S.Y0, hp = [[.6, 1.0, 12.35], [.2, .16, 10], [-1.5, .12, 6.5], [-2.6, .8, 4.2], [-3, 1.95, 3.2]].map(q => new THREE.Vector3(S0.x + q[0], Y + q[1], S0.z + q[2]));
      const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 28, .07, 6), MS(0x1c1d1f, { roughness: .8 })); hose.visible = false; G.add(hose); V.hose = hose }
    S.doorB = (W.HG3 && W.HG3.doors || []).map(() => box(W, .22, 6, 7.5)); S.door4B = (W.HG4 && W.HG4.doors || []).map(() => box(W, .22, 4.3, 6.1));
    { const P = PL.jet.path; let te = 60; for (let i = 0; i < P.M; i++)if (P.v[i] > 3 && Math.cos(P.yaw[i]) > .5 && P.x[i] > A.hg3.x + 55) { te = i * P.DT; break } PL.jet.tugEnd = te; const tg = tugBuild(); G.add(tg); PL.tug = tg; PL.tugPark = { x: A.hg3.x + 26, z: A.hg3.z + 27, yaw: PI / 2 } }
    // W.cell: v okolí letadel na zemi a vrat přidá jejich kvádry
    const c0 = W.cell, tmp = []; S.dyn = [];
    W.cell = function (x, z) { const l = c0.call(W, x, z), D = S.dyn; if (!D.length) return l; let n = 0, any = false;
      for (const d of D) { const dx = x - d.x, dz = z - d.z; if (dx * dx + dz * dz < d.r * d.r) { if (!any) { any = true; if (l) for (let i = 0; i < l.length; i++)tmp[n++] = l[i] } for (const i of d.ix) tmp[n++] = i } }
      if (!any) return l; tmp.length = n; return tmp };
    S.on = true; S.last = performance.now();
    const a0 = W.anim; W.anim = function (dt) { if (a0) a0(dt); try { tick(dt) } catch (e) { if (!S.err) { S.err = 1; console.warn('letový provoz', e) } } };
    if (!S.iv) S.iv = setInterval(() => { if (performance.now() - S.last > 400) mute() }, 300);
  }

  function mute() { for (const k of ['c17', 'jet']) { const v = PL[k] && PL[k].vc; if (v) try { v.g.gain.setTargetAtTime(0, AU.ac.currentTime, .15) } catch (e) { } } if (SRA.st > 0) try { SRA.bus.gain.setTargetAtTime(0, SRA.ac.currentTime, .15); SRA.far.gain.setTargetAtTime(0, SRA.ac.currentTime, .15) } catch (e) { } }

  const pp = {}, pe = {}, ps = {};
  function tick(dt) {
    const W = S.W; if (!S.on || (typeof WORLD !== 'undefined' && WORLD !== W)) return; S.last = performance.now();
    const Tab = now(), tau = ((Tab % CYC) + CYC) % CYC, Y0 = S.Y0, camp = typeof cam !== 'undefined' ? cam.position : null, night = (() => { try { return TODS[tod].el < 6 } catch (e) { return false } })(), ft = performance.now() / 1000;
    S.dyn.length = 0;
    // --- Globemaster
    { const C = PL.c17, p = c17State(Tab, pp); C.g.visible = !!p.vis; if (p.vis) { p.h0 = .37; place(C.g, p, Y0);
        if (p.g || p.y < 3) { const yw = p.yaw, cx = p.x + Math.cos(yw) * (-2), cz = p.z - Math.sin(yw) * (-2); setBox(W, C.boxes[0], cx, Y0 + .37 + 3.6, cz, yw); S.dyn.push({ x: p.x, z: p.z, r: 46, ix: C.boxes }) } }
      lampsTick(C.lamps, p, camp, night, ft, p.run && (p.ev === 'arr' ? (p.y < 400 || p.g) : p.ev === 'dep' && (p.g || p.y < 300)));
      soundTick('c17', C, Tab, camp, dt, c17State) }
    // --- stíhačka a vrata hangáru
    { const J = PL.jet, p = jetState(Tab, pe); if (J.g) { J.g.visible = true; p.h0 = 3.4; place(J.g, p, Y0); const gear = J.g.userData.gear; if (gear) gear.visible = !!(p.g || (p.y < 140 && p.v < 140));
        const fl = J.g.userData.fl || []; for (const f of fl) { const k = p.ab && p.run ? .9 + Math.random() * .35 : 0; f.visible = k > 0; f.scale.set(k * (.8 + p.thr * .5), k, k); if (f.material) f.material.opacity = .85 }
        if (p.g || p.y < 3) { const yw = p.yaw, c = Math.cos(yw), s = Math.sin(yw), lx = (ox, oz) => [p.x + c * ox + s * oz, p.z - s * ox + c * oz], a = lx(-1.5, 0), b = lx(-3, 0); setBox(W, J.boxes[0], a[0], Y0 + 2.6, a[1], yw); setBox(W, J.boxes[1], b[0], Y0 + 3.4 - .6, b[1], yw); S.dyn.push({ x: p.x, z: p.z, r: 24, ix: J.boxes }) }
        lampsTick(J.lamps, p, camp, night, ft, p.run && (p.g || p.y < 200));
        // tahač: při vytažení z hangáru a otočení drží ojí příďový podvozek, jinak stojí vedle vrat
        const T = PL.tug; if (T) { const tow = p.ev === 'fly' && p.et < J.tugEnd, yw = p.yaw; let tx, tz, ty;
          if (tow) { tx = p.x + Math.cos(yw) * 9.2; tz = p.z - Math.sin(yw) * 9.2; ty = yw + PI } else { const q = PL.tugPark; tx = q.x; tz = q.z; ty = q.yaw }
          T.position.set(tx, Y0, tz); T.rotation.y = ty; T.userData.bl.visible = tow && (ft % .8) < .4 } }
      const H = W.HG3; if (H && H.doors) { const k = doorOpen(Tab); H.doors.forEach((d, i) => { const sg = i ? 1 : -1, z = H.z + sg * (7.5 + 15.2 * k); d.position.z = z; setBox(W, S.doorB[i], d.position.x, H.y + 6, z, 0) }); S.dyn.push({ x: H.x + 20, z: H.z, r: 34, ix: S.doorB }) }
      soundTick('jet', J, Tab, camp, dt, jetState) }
    // --- SR-71 (událost serveru), pozemní technika a hangár 4
    { const R = PL.sr; if (R) { const p = srState(Tab, ps), P = SRE.plan; R.g.visible = !!p.vis; p.h0 = 2.1; place(R.g, p, Y0); const u = R.g.userData;
        u.gear.visible = !!(p.g || (p.y < 150 && p.v < 150));
        const ab = p.ab && p.run, k = ab ? .85 + Math.random() * .3 : 0; for (let i = 0; i < u.fl.length; i++) { const f = u.fl[i]; f.visible = k > 0; if (k) { const core = i % 2; f.scale.set(k * (.75 + p.thr * .45) * (core ? .9 : 1), k * (core ? 1 : .92 + Math.random() * .12), k * (core ? 1 : .92 + Math.random() * .12)); if (!core) f.material.map.offset.y = (ft * 2.3) % 1 * .04 } }
        // zelený záblesk TEB při zážehu: levý motor, pak pravý
        u.teb.forEach((t, i) => { const d = P ? Tab - ((i ? P.eR : P.eL) + 12) : -1; t.visible = d > 0 && d < .9; if (t.visible) { const s = .7 + 1.1 * Math.sin(d / .9 * PI); t.scale.set(s, .8 + .4 * s, .8 + .4 * s) } });
        // padák od dosednutí, s nafouknutím; po zpomalení odpadne
        const ch = u.chute, ce = !!P && Tab >= P.tTD && Tab < P.tCE + 2.2; ch.visible = ce; if (ce) { const a = clamp((Tab - P.tTD) / 1.3, 0, 1), dr = clamp((Tab - P.tCE) / 2.2, 0, 1); ch.scale.setScalar(.25 + .75 * sm(a)); u.can.scale.set(1, .55 + .45 * sm(a) + .04 * Math.sin(ft * 9), .55 + .45 * sm(a) + .04 * Math.cos(ft * 8)); ch.position.y = .9 - 2.4 * dr; ch.rotation.z = -.05 - .5 * dr }
        // kryty kabin: nahoru před příjezdem posádky, dolů před startem motorů
        const ck = P ? doorK(P.t0 + 200, P.t0 + 206, Tab) * (1 - doorK(P.t0 + 505, P.t0 + 511, Tab)) : 0; for (const c of u.cans) c.rotation.x = 1.2 * ck;
        if (p.vis && (p.g || p.y < 3)) { const yw = p.yaw, c = Math.cos(yw), s = Math.sin(yw), lx = (ox, oz) => [p.x + c * ox + s * oz, p.z - s * ox + c * oz], a = lx(0, 0), b = lx(-5.5, 0); setBox(W, R.boxes[0], a[0], Y0 + 1.7, a[1], yw); setBox(W, R.boxes[1], b[0], Y0 + 1.9, b[1], yw); S.dyn.push({ x: p.x, z: p.z, r: 30, ix: R.boxes }) }
        lampsTick(R.lamps, p, camp, night, ft, p.run && (night ? (p.g || p.y < 200) : ((p.g && p.v > 25) || (!p.g && p.y < 200))));
        srVeh(Tab, P, p, Y0, ft);
        const H = W.HG4; if (H && H.doors) { const k4 = door4(Tab); H.doors.forEach((d, i) => { const sg = i ? 1 : -1, z = H.z + sg * (6.1 + 12.1 * k4); d.position.z = z; setBox(W, S.door4B[i], d.position.x, H.y + 4.3, z, 0) }); S.dyn.push({ x: H.x + 22, z: H.z, r: 32, ix: S.door4B });
          if (H.lm) H.lm.emissiveIntensity = P && Tab > P.t0 && Tab < P.tEnd ? 1.3 : .12 } }
      srSound(Tab, dt, camp) }
  }
  // pozemní technika a posádka podle plánu akce (mimo akci stojí na svých místech u stání)
  const vq = {}, cq = {};
  function srVeh(T, P, p, Y0, ft) { const V = PL.srV; if (!V) return; const LG = P ? P.legs : PL.srPark, TT = P ? T : -1e12;
    for (const k of ['tug', 'cart', 'fuel', 'van', 'ladder']) { const o = vq[k] || (vq[k] = {}); vehAt(LG[k], TT, o);
      if (k === 'tug' && P && ((T >= P.tOut && T < P.tOutEnd + 2) || (T >= P.tIn && T < P.tInEnd + 2))) { o.x = p.x + Math.cos(p.yaw) * 21.1; o.z = p.z - Math.sin(p.yaw) * 21.1; o.yaw = p.yaw + PI; o.mv = p.v > .05 || (T > P.tIn + 2 && T < P.tIn + 24) }
      const g = V[k]; g.position.set(o.x, Y0, o.z); g.rotation.y = o.yaw }
    if (V.tug.userData.bl) V.tug.userData.bl.visible = !!vq.tug.mv && (ft % .8) < .4;
    V.hose.visible = !!P && T > P.t0 + 140 && T < P.t0 + 330;
    for (let i = 0; i < 2; i++) { const c = V.crew[i], K = CREW[i], e = P ? T - P.t0 : -1; if (!P || e < K[0][0] || e >= K[K.length - 1][0]) { c.visible = false; continue }
      let j = 0; while (j < K.length - 2 && K[j + 1][0] <= e) j++; const a = K[j], b = K[j + 1], f = clamp((e - a[0]) / (b[0] - a[0]), 0, 1), S0 = PL.srS;
      const x = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f, y = a[3] + (b[3] - a[3]) * f, dx = b[1] - a[1], dz = b[2] - a[2], mv = Math.hypot(dx, dz) > .3 && f < 1;
      c.visible = true; c.position.set(S0.x + x, Y0 + y, S0.z + z); if (mv) c.rotation.y = Math.atan2(-dz, dx); const ud = c.userData, sw = mv ? Math.sin(e * 7.5 + i) * .5 : 0; ud.L.rotation.z = sw; ud.R.rotation.z = -sw; ud.aL.rotation.z = -sw * .7; ud.aR.rotation.z = sw * .3 } }
  function lampsTick(L, p, camp, night, ft, land) { if (!L.length || !camp) return; const d = Math.hypot(p.x - camp.x, p.z - camp.z, (S.Y0 + p.y) - camp.y), k = Math.max(1, d * .0045) * (night ? 1 : .6);
    for (const s of L) { const u = s.userData, on = u.blink === 1 ? (ft % 1.2) < .08 : u.blink === 2 ? (ft % 1.0) < .12 : u.blink === 3 ? land : true; s.visible = !!(on && (p.run || u.blink === 0 && night)); s.scale.setScalar(u.sz * k * (u.blink === 3 ? 1.6 : 1)) } }

  // zvuk: čas vyslání zvuku (zpoždění vzdáleností), Doppler z toho, jak rychle běží čas vyslání
  const so = {};
  function soundTick(k, Pl, tau, camp, dt, stFn) {   // tau = absolutní čas (s)
    if (!camp) return; if (!Pl.vc) { Pl.vc = voice(k); if (!Pl.vc) return } const v = Pl.vc, ac = AU.ac, t = ac.currentTime;
    const dT = v.T != null ? tau - v.T : 0, cont = v.te != null && dT > 0 && dT < 1.5; let te = cont ? v.te + dT : tau - 3;
    for (let it = 0; it < 4; it++) { const q = stFn(te, so); const d = Math.hypot(q.x - camp.x, (S.Y0 + q.y) - camp.y, q.z - camp.z); te = tau - d / CS }
    const q = stFn(te, so), d = Math.hypot(q.x - camp.x, (S.Y0 + q.y) - camp.y, q.z - camp.z);
    const rate = cont ? clamp((te - v.te) / dT, .55, 1.9) : 1; v.te = te; v.T = tau;
    const muted = (typeof AU !== 'undefined' && AU.muted) || (typeof paused !== 'undefined' && paused);
    const DN = k === 'jet' ? 950 : k === 'sr' ? 1300 : 1100, base = k === 'jet' ? (q.ab ? 1.25 : .75) : k === 'sr' ? (q.ab ? 1.5 : .85) : (q.rv ? 1.15 : .9), thr = q.run ? (.25 + .75 * q.thr) : 0;
    const vol = muted ? 0 : clamp(base * thr * Math.pow(DN / (d + DN), 1.15) * (k !== 'c17' && q.ab ? .9 + Math.random() * .25 : 1), 0, 1.4);
    try {
      v.g.gain.setTargetAtTime(vol, t, .09); v.src.playbackRate.setTargetAtTime(rate * (.85 + .3 * q.thr), t, .1);
      v.o.frequency.setTargetAtTime((k === 'jet' ? 44 : k === 'sr' ? 36 : 58) * rate * (.9 + .25 * q.thr), t, .1); v.wh.frequency.setTargetAtTime((k === 'jet' ? 3900 : k === 'sr' ? 3300 : 2900) * rate * (.8 + .35 * q.thr), t, .1);
      v.wg.gain.setTargetAtTime((.035 + .05 * q.thr) * Math.exp(-d / 700), t, .1); v.lp.frequency.setTargetAtTime(180 + 7200 * Math.exp(-d / 1000) * (.6 + .4 * q.thr), t, .1);
      if (v.pan) { const fx = Math.sin(camYaw()), fz = Math.cos(camYaw()), rx = q.x - camp.x, rz = q.z - camp.z, rl = Math.hypot(rx, rz) || 1; v.pan.pan.setTargetAtTime(clamp(-(rx * fz - rz * fx) / rl * .6, -.6, .6), t, .1) }
    } catch (e) { }
  }
  // ---------------------------------------------------------------- zvuk SR-71: vlastní zvuky ze sady sr71 (ElevenLabs přes server), dokud nejsou, vyrobené tady
  // vrstvy: startovací vozík (smyčka), volnoběh motorů J58 (smyčka, výška podle tahu), přídavné spalování (smyčka);
  // jednorázové: start motoru (vozík zařve, turbína se roztočí, zážeh, ustálí se), zapálení přídavného spalování, vzdálený dvojitý třesk.
  const SRA = { st: 0, te: null, done: new Set(), pid: null }, SRK = { cart: .8, idle: 1, ab: 1.15, start: 1.1, abon: 1.25, boom: 1 }, SRD = { start: 20, abon: 4, boom: 5 };
  function rms(b) { const d = b.getChannelData(0); let s2 = 0, n = 0; for (let i = 0; i < d.length; i += 7) { s2 += d[i] * d[i]; n++ } return Math.sqrt(s2 / Math.max(1, n)) }
  const nrm = b => typeof smpNorm === 'function' ? smpNorm(b) : clamp(.16 / Math.max(1e-4, rms(b)), .2, 6);
  function sraInit() { if (SRA.st) return SRA.st > 0; if (typeof AU === 'undefined' || !AU || !AU.ac || !AU.mg) return false; const ac = AU.ac;
    try { const bus = ac.createGain(); bus.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000; const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
      bus.connect(lp); if (pan) { lp.connect(pan); pan.connect(AU.mg) } else lp.connect(AU.mg);
      const far = ac.createGain(); far.gain.value = 0; const flp = ac.createBiquadFilter(); flp.type = 'lowpass'; flp.frequency.value = 900; far.connect(flp); flp.connect(AU.mg);
      Object.assign(SRA, { ac, bus, lp, pan, far, B: {}, L: {}, shots: [] }); SRA.st = 1;
      // náhradní zvuky se vyrábějí po jednom mezi snímky (na telefonu by naráz zdržely hru)
      const gen = srSynth(ac), keys = ['idle', 'cart', 'ab', 'start', 'abon', 'boom']; let i = 0;
      const step = () => { if (i >= keys.length) return; const k = keys[i++]; try { if (!SRA.B[k]) { const b = gen[k](); SRA.B[k] = { b, n: nrm(b), smp: 0 }; if (k === 'cart' || k === 'idle' || k === 'ab') sraLoop(k) } } catch (e) { } setTimeout(step, 40) }; setTimeout(step, 0);
      if (typeof smpInfo === 'function' && typeof smpBuf === 'function') smpInfo().then(info => { const it = info && info.sets && info.sets.sr71; if (!it) return;
        for (const q of it) smpBuf(ac, q.id).then(b => { if (!b) return; SRA.B[q.k] = { b, n: nrm(b) * (q.g || 1), smp: 1 }; if (q.k === 'cart' || q.k === 'idle' || q.k === 'ab') sraLoop(q.k) }) }).catch(() => { });
      return true } catch (e) { SRA.st = -1; return false } }
  function sraLoop(k) { const ac = SRA.ac, B = SRA.B[k], old = SRA.L[k]; if (!B) return; const src = ac.createBufferSource(); src.buffer = B.b; src.loop = true; const g = ac.createGain(); g.gain.value = 0; src.connect(g); g.connect(SRA.bus);
    src.start(ac.currentTime, Math.random() * B.b.duration * .9); SRA.L[k] = { src, g, lv: old ? old.lv : 0 };
    if (old) { try { old.g.gain.setTargetAtTime(0, ac.currentTime, .1); old.src.stop(ac.currentTime + .6) } catch (e) { } } }
  function sraShot(k, off, rate, far) { const ac = SRA.ac, B = SRA.B[k]; if (!B || off >= B.b.duration - .3) return; const src = ac.createBufferSource(); src.buffer = B.b; src.playbackRate.value = rate || 1; const g = ac.createGain(); g.gain.value = B.n * SRK[k];
    src.connect(g); g.connect(far ? SRA.far : SRA.bus); src.start(ac.currentTime, Math.max(0, off)); SRA.shots.push({ k, src, g, end: ac.currentTime + (B.b.duration - off) / (rate || 1) }) }
  const sq = {};
  function srSound(T, dt, camp) { const P = SRE.plan; if (!camp) return; if (!P || T < P.t0 - 5 || T > P.tEnd + 5) { if (SRA.st > 0) { SRA.bus.gain.setTargetAtTime(0, SRA.ac.currentTime, .2); SRA.te = null; SRA.T = null } return }
    if (!sraInit()) return; const ac = SRA.ac, t = ac.currentTime; if (SRA.pid !== P.id + ':' + P.t0) { SRA.pid = P.id + ':' + P.t0; SRA.done.clear() }
    const dT = SRA.T != null ? T - SRA.T : 0, cont = SRA.te != null && dT > 0 && dT < 1.5; let te = cont ? SRA.te + dT : T - 2;
    for (let it = 0; it < 4; it++) { const q = srState(te, sq); te = T - Math.hypot(q.x - camp.x, (S.Y0 + 2 + q.y) - camp.y, q.z - camp.z) / CS }
    const q = srState(te, sq), d = Math.hypot(q.x - camp.x, (S.Y0 + 2 + q.y) - camp.y, q.z - camp.z), rate = cont ? clamp((te - SRA.te) / dT, .55, 1.9) : 1; SRA.te = te; SRA.T = T;
    const muted = (typeof AU !== 'undefined' && AU.muted) || (typeof paused !== 'undefined' && paused), DN = 1300;
    // jednorázové zvuky: spustí se, když k hráči dorazí zvuk z okamžiku události (kdo přijde později, slyší zbytek)
    const fire = (key, tt, k, far) => { const tc = far ? T : te; if (SRA.done.has(key) || tc < tt || tc > tt + SRD[k] - 1) return; SRA.done.add(key); sraShot(k, tc - tt, far ? 1 : rate, far) };
    fire('sL', P.eL, 'start'); fire('sR', P.eR, 'start'); fire('ab', P.tAB, 'abon'); fire('boom', P.tBoom, 'boom', 1);
    const inStart = (te > P.eL && te < P.eL + 16) || (te > P.eR && te < P.eR + 16), eng = Math.max(q.eng / 2, q.spd * .5), abm = q.ab && q.run ? 1 : 0;
    const lv = { cart: q.cart * (inStart ? .3 : .75), idle: eng * (1 - abm) * (.5 + 1.1 * q.thr), ab: abm * (.8 + .4 * q.thr) };
    const rr = { cart: rate, idle: rate * (.82 + .45 * q.thr) * (q.eng ? 1 : .55 + .45 * q.spd), ab: rate * (.95 + .1 * q.thr) };
    try {
      for (const k in SRA.L) { const L = SRA.L[k], B = SRA.B[k]; L.g.gain.setTargetAtTime(lv[k] * B.n * SRK[k], t, k === 'ab' ? .06 : .25); L.src.playbackRate.setTargetAtTime(rr[k], t, .15) }
      for (let i = SRA.shots.length - 1; i >= 0; i--) { const s = SRA.shots[i]; if (t > s.end + .5) { SRA.shots.splice(i, 1); continue } if (s.k !== 'boom') s.src.playbackRate.setTargetAtTime(rate, t, .15) }
      SRA.bus.gain.setTargetAtTime(muted ? 0 : clamp(1.5 * Math.pow(DN / (d + DN), 1.15), 0, 1.5), t, .1); SRA.far.gain.setTargetAtTime(muted ? 0 : .8, t, .1);
      SRA.lp.frequency.setTargetAtTime(250 + 15000 * Math.exp(-d / 800), t, .1);
      if (SRA.pan) { const fx = Math.sin(camYaw()), fz = Math.cos(camYaw()), rx = q.x - camp.x, rz = q.z - camp.z, rl = Math.hypot(rx, rz) || 1; SRA.pan.pan.setTargetAtTime(clamp(-(rx * fz - rz * fx) / rl * .6, -.6, .6), t, .1) }
    } catch (e) { } }
  // náhradní zvuky (bez klíče ElevenLabs): vyrobené jednou při první akci, smyčky navazují bez švu
  function srSynth(ac) { const sr = ac.sampleRate, TAU = 2 * PI; let seed = 0x2545F491; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296 * 2 - 1 };
    const co = f => 1 - Math.exp(-TAU * f / sr), sinS = (a, b, u) => a + (b - a) * sm(u);
    function mk(sec, loop, fn) { const N = Math.round(sec * sr), F = loop ? Math.round(.25 * sr) : 0, x = new Float32Array(N + F); fn(x, N + F); if (loop) for (let i = 0; i < F; i++) { const w = i / F; x[i] = x[i] * w + x[N + i] * (1 - w) }
      const b = ac.createBuffer(1, N, sr); b.getChannelData(0).set(x.subarray(0, N)); return b }
    const v8 = (ph) => Math.sin(ph) + .6 * Math.sin(2 * ph + .7) + .45 * Math.sin(3 * ph + 1.9) + .3 * Math.sin(4 * ph + 2.6) + .22 * Math.sin(6 * ph + .4);
    const O = {};
    // startovací vozík AG330: dva V8 s mírně rozladěnými otáčkami, šum výfuku, hvízdání převodovky
    O.cart = () => mk(4, 1, (x, n) => { let l1 = 0, l2 = 0; const a1 = co(1400), a2 = co(260); for (let i = 0; i < n; i++) { const t = i / sr, e = Math.tanh(.7 * (v8(TAU * 47 * t) + v8(TAU * 49.5 * t))), r = rnd(); l1 += a1 * (r - l1); l2 += a2 * (r - l2); x[i] = .5 * e + 2.2 * (l1 - l2) + .05 * Math.sin(TAU * 2300 * t) } });
    // volnoběh J58: hluboké dunění, šum turbíny, pískání kompresoru
    O.idle = () => mk(4, 1, (x, n) => { let l1 = 0, l2 = 0, l3 = 0; const a1 = co(120), a2 = co(2500), a3 = co(500); for (let i = 0; i < n; i++) { const t = i / sr, r = rnd(); l1 += a1 * (r - l1); l2 += a2 * (r - l2); l3 += a3 * (r - l3); const m = .8 + .2 * Math.sin(TAU * .5 * t);
      x[i] = 3.2 * l1 + 1.3 * (l2 - l3) + m * (.07 * Math.sin(TAU * 3150 * t) + .025 * Math.sin(TAU * 6300 * t) + .035 * Math.sin(TAU * 1575 * t)) } });
    // plné přídavné spalování: hřmot, praskání
    O.ab = () => mk(4, 1, (x, n) => { let l1 = 0, l2 = 0, c = 0, cl = 0; const a1 = co(900), a2 = co(80), a3 = co(2200); for (let i = 0; i < n; i++) { const r = rnd(); l1 += a1 * (r - l1); l2 += a2 * (r - l2); if (rnd() > .9974) c = rnd() > 0 ? 1 : -1; c *= .985; cl += a3 * (c - cl); x[i] = Math.tanh(1.3 * (2.4 * l1 + 5 * l2 + .9 * cl)) } });
    // start motoru (20 s): vozík vytočí V8, turbína se roztočí, ve 12 s zážeh TEB „whoomp“, ustálí se na volnoběh, vozík utichne
    O.start = () => mk(20, 0, (x, n) => { let ph = 0, pw = 0, l1 = 0, l2 = 0, l3 = 0, l4 = 0; const a1 = co(1400), a2 = co(260), a3 = co(150), a4 = co(200);
      for (let i = 0; i < n; i++) { const t = i / sr, fc = t < 1.5 ? sinS(30, 52, t / 1.5) : t < 14 ? 52 : sinS(52, 30, (t - 14) / 3), ec = t < 1.5 ? sm(t / 1.5) : t < 14 ? 1 : 1 - sm((t - 14) / 3.5);
        ph += TAU * fc / sr; const fw = t < 2 ? 250 : t < 12 ? 250 * Math.pow(11.6, sm((t - 2) / 10)) : sinS(2900, 3150, (t - 12) / 8); pw += TAU * fw / sr;
        const r = rnd(); l1 += a1 * (r - l1); l2 += a2 * (r - l2); l3 += a3 * (r - l3); l4 += a4 * (r - l4);
        const cart = ec * (.5 * Math.tanh(1.2 * v8(ph)) + 2.2 * (l1 - l2)), whA = t < 2 ? 0 : t < 12 ? .02 + .1 * sm((t - 2) / 10) : .09, rum = t < 2 ? 0 : t < 12 ? .4 * sm((t - 2) / 10) : t < 14 ? .4 + .6 * sm((t - 12) / 2) : 1 - .2 * sm((t - 14) / 6);
        const ig = t >= 12 ? Math.min(1, (t - 12) / .025) * Math.exp(-(t - 12) / .45) : 0, th = t >= 12 ? Math.exp(-(t - 12) / .35) * Math.sin(TAU * 36 * (t - 12)) : 0;
        x[i] = cart + whA * (Math.sin(pw) + .35 * Math.sin(2 * pw)) + 3.0 * rum * l3 + 9 * ig * l4 + 1.2 * th + (t > 12 ? .6 * sm((t - 12) / 2) * (l1 - l2) : 0) } });
    // zapálení přídavného spalování: rána a nástup hřmotu
    O.abon = () => mk(4, 0, (x, n) => { let l1 = 0, l2 = 0, l3 = 0; const a1 = co(150), a2 = co(900), a3 = co(80); for (let i = 0; i < n; i++) { const t = i / sr, r = rnd(); l1 += a1 * (r - l1); l2 += a2 * (r - l2); l3 += a3 * (r - l3);
      const ht = t - .05, th = ht > 0 ? Math.min(1, ht / .01) * Math.exp(-ht / .3) : 0, ro = sm((t - .1) / 1.4) * (1 - sm((t - 3.3) / .7)); x[i] = 9 * th * l1 + 1.3 * th * Math.sin(TAU * 42 * ht) + ro * Math.tanh(1.3 * (2.4 * l2 + 5 * l3)) } });
    // vzdálený dvojitý třesk (nadzvuková rychlost daleko za městem)
    O.boom = () => mk(5, 0, (x, n) => { let l1 = 0, l2 = 0; const a1 = co(700), a2 = co(60); for (let i = 0; i < n; i++) { const t = i / sr, r = rnd(); l1 += a1 * (r - l1); l2 += a2 * (r - l2);
      const k = (t0) => t >= t0 ? Math.min(1, (t - t0) / .003) * Math.exp(-(t - t0) / .18) : 0, rb = t >= .15 ? Math.exp(-(t - .15) / 1.2) : 0; x[i] = 6 * (k(.15) + .85 * k(.55)) * l1 + 6 * rb * l2 } });
    return O }
  function camYaw() { try { const e = new THREE.Vector3(); cam.getWorldDirection(e); return Math.atan2(e.x, e.z) } catch (e) { return 0 } }

  // testy a ladění
  function at(sec) { S.off += sec - cyc() }
  // SR-71 test: posune hodiny tak, aby od začátku akce uběhlo e sekund (když žádná akce neběží, založí zkušební)
  function srAt(e) { if (!SRE.ev) { SRE.ev = { id: 'test', t0: now() - e, by: 'test' }; SRE.plan = null } else S.off += SRE.ev.t0 + e - now() }
  function srInfo() { const P = srPlan(), T = now(); if (!P) return null; const st = srState(T, {}); return { t: T, t0: P.t0, e: T - P.t0, ph: st.ph, tRel: P.tRel, tAir: P.tAir, tTD: P.tTD, tApp: P.tApp, tBackEnd: P.tBackEnd, tEnd: P.tEnd, eL: P.eL, eR: P.eR, wait: P.tRel - P.t0 - 720 } }
  function info() { const t = cyc(), T = now(); return { tau: +t.toFixed(1), c17: { arrT: PL.c17 && +PL.c17.arr.T.toFixed(1), depT: PL.c17 && +PL.c17.dep.T.toFixed(1), st: PL.c17 && c17State(T, {}).ev }, jet: { T: PL.jet && +PL.jet.path.T.toFixed(1), tOut: PL.jet && PL.jet.tOut, tIn: PL.jet && PL.jet.tIn, st: PL.jet && jetState(T, {}).ev }, sr: srInfo(), sched: SCHED } }
  return { init, tick, at, info, mkPath, routes, srBuild, PL, S, SCHED, SRE, SRA, srEv, srPlan, srAt, srInfo, now, c17State: t => c17State(t, {}), jetState: t => jetState(t, {}), srState: t => srState(t, {}) };
})();
