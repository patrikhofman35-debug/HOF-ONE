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
    const mB = new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: .64, metalness: .12, envMapIntensity: .35, side: THREE.DoubleSide }), mD = new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: .35, metalness: .6, flatShading: true, side: THREE.DoubleSide });
    const mG = new THREE.MeshStandardMaterial({ color: 0x1e2a36, roughness: .08, metalness: .85 }), mS = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: .6, roughness: .4 }), mT = new THREE.MeshStandardMaterial({ color: 0x151617, roughness: .85 }), mN = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: .9, side: THREE.DoubleSide });
    const add = (geo, m, o) => { const q = new THREE.Mesh(geo, m); if (o) o(q); q.castShadow = true; g.add(q); return q };
    // trup s ostrými bočními hranami (chiny), které vpředu vybíhají ze špičky nosu a vzadu přecházejí do křídla
    const ST = [[16.4, .03, .03], [15.5, .2, .45], [14, .42, 1], [12.5, .6, 1.55], [11, .76, 2], [9.5, .86, 2.4], [8, .93, 2.7], [6.5, .98, 2.95], [5, 1.01, 3.1], [3.6, 1.03, 3.2], [2, 1.04, 1.15], [-2, 1.04, 1.15], [-6, 1.01, 1.1], [-9, .94, 1], [-11.5, .84, .9], [-13.5, .6, .66], [-15, .34, .38], [-16.3, .07, .09]];
    // (horní a spodní plocha zvlášť, hladce stínované – ostrá hrana chine zůstane ostrá)
    const K = 24, half = (top) => ST.map(([x, ht, c]) => { const e = .5 + 1.1 * Math.min(1, Math.max(0, (c - 1.1) / 1.6)), r = [];
      for (let k = 0; k <= K; k++) { const z = (top ? 1 : -1) * c * Math.cos(PI * k / K), q = 1 - (z / c) * (z / c); r.push([x, top ? ht * Math.pow(Math.max(0, q), e) : -ht * .55 * Math.pow(Math.max(0, q), e * .8), z]) } return r });
    for (const rings of [half(true), half(false)]) { const m = rings[0].length, P = [], I = []; for (const r of rings) for (const p of r) P.push(p[0], p[1], p[2]);
      for (let i = 0; i < rings.length - 1; i++)for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = (i + 1) * m + j, d = c + 1; I.push(a, c, b, b, c, d) }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); add(geo, mB) }
    // delta křídlo (obě poloviny jedním tvarem), tloušťka 0,2 m
    { const H = [[3.6, 1], [3.6, 3.2], [1.2, 5.6], [-8.4, 8.47], [-10.9, 8.47], [-12.9, 5.6], [-12.2, 1]], pts = H.map(p => new THREE.Vector2(p[0], p[1])).concat(H.slice().reverse().map(p => new THREE.Vector2(p[0], -p[1])));
      const cc = document.createElement('canvas'); cc.width = 8; cc.height = 64; { const x = cc.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#0c0d10'); gr.addColorStop(.45, '#16181c'); gr.addColorStop(.55, '#0a0b0d'); gr.addColorStop(1, '#0c0d10'); x.fillStyle = gr; x.fillRect(0, 0, 8, 64) }
      const ct = new THREE.CanvasTexture(cc); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(1, 1 / .42); try { ct.encoding = THREE.sRGBEncoding } catch (e) { }   // vlnité potahy křídla (podélné vlny po 42 cm)
      const mW = new THREE.MeshStandardMaterial({ color: 0xb8b8b8, map: ct, roughness: .62, metalness: .12, envMapIntensity: .35, side: THREE.DoubleSide });
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: .12, bevelEnabled: true, bevelThickness: .05, bevelSize: .1, bevelSegments: 2, curveSegments: 1 }); geo.rotateX(PI / 2); geo.translate(0, .06, 0); add(geo, mW) }
    // gondoly motorů s kuželem v sání a tryskou
    const lath = (pp, n, m) => { const geo = new THREE.LatheGeometry(pp.map(p => new THREE.Vector2(p[0], p[1])), n); geo.rotateZ(-PI / 2); return geo };
    const nac = lath([[1.15, -15.1], [1.22, -13], [1.3, -10], [1.32, -3], [1.25, 2], [1.12, 3.6], [1.0, 3.6], [.96, 2.6]], 48), spike = lath([[0, 5.6], [.34, 4.8], [.6, 3.6], [.76, 2.6], [.7, 2]], 36), noz = lath([[1.02, -15.2], [1.0, -14.2], [.62, -14.2]], 20);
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
    // detaily: pitotová tyč na špičce nosu, štěrbiny obtoku na gondolách, poziční světla (červené vlevo, zelené vpravo), rudý maják na hřbetě, rámy kabin, antény
    { const mL = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
      add(new THREE.CylinderGeometry(.018, .03, 1.6, 8), mS, q => { q.rotation.z = PI / 2; q.position.set(17.15, 0, 0) }); add(new THREE.ConeGeometry(.045, .3, 10), mS, q => { q.rotation.z = -PI / 2; q.position.set(16.5, 0, 0) });
      for (const sg of [-1, 1]) { for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; add(new THREE.BoxGeometry(.5, .05, .16), mN, q => { q.position.set(-2.4, 1.3 * Math.sin(a), sg * 4.4 + 1.3 * Math.cos(a)); q.rotation.x = PI / 2 - a }) }
        const lt = add(new THREE.SphereGeometry(.09, 10, 6), mL(sg < 0 ? 0xff2a1a : 0x2aff6a), q => q.position.set(-9.65, .06, sg * 8.62)); lt.castShadow = false }
      add(new THREE.SphereGeometry(.1, 10, 6), mL(0xff1a10), q => q.position.set(-1, 1.06, 0)).castShadow = false;
      for (const [cx, cy, sx, sy, sz] of [[10.6, .74, 1.25, .42, .5], [8.6, .86, 1, .36, .48]]) { const fr = new THREE.TorusGeometry(1, .035, 6, 24, PI); add(fr, mD, q => { q.scale.set(sx, sy * 1.02, 1); q.position.set(cx, cy, 0) }); add(new THREE.BoxGeometry(.05, .05, sz * 2), mD, q => q.position.set(cx + sx * .35, cy + sy * .92, 0)) }
      add(new THREE.BoxGeometry(.45, .3, .04), mD, q => { q.position.set(4, 1.18, 0); q.rotation.z = -.4 }); add(new THREE.BoxGeometry(.35, .22, .04), mD, q => { q.position.set(1, -.58, 0); q.rotation.z = .4 }) }
    // podvozek: přední dvojkolí, hlavní po třech kolech vedle sebe
    const gear = new THREE.Group(); g.add(gear);
    const leg = (x, z, y0, y1) => { const st = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, y0 - y1, 8), mS); st.position.set(x, (y0 + y1) / 2, z); gear.add(st) };
    const wheel = (x, z, r, w) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 24), mT); q.rotation.x = PI / 2; q.position.set(x, -2.1 + r, z); gear.add(q); const hb = new THREE.Mesh(new THREE.CylinderGeometry(r * .58, r * .58, w + .02, 16), mS); hb.rotation.x = PI / 2; hb.position.copy(q.position); gear.add(hb) };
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
    const A = W.AIR; if (!A || !A.hg3 || typeof HELI === 'undefined') return; S.W = W; S.G = G; S.alt = alt; S.Y0 = alt(A.x, A.z); S.A = A;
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
      for (const d of D) { const dx = x - d.x, dz = z - d.z; if (dx * dx + dz * dz >= d.r * d.r) continue; let ix = d.ix; if (d.gr) { ix = d.gr.get((Math.floor(x / 2) + 16384) * 32768 + Math.floor(z / 2) + 16384); if (!ix) continue }
        if (!any) { any = true; if (l) for (let i = 0; i < l.length; i++)tmp[n++] = l[i] } for (const i of ix) tmp[n++] = i }
      if (!any) return l; tmp.length = n; return tmp };
    // W.ground: hromady hlíny z havárie C-17 (elipsoidy); původní terén zůstane v S.G0
    { const g0 = W.ground; S.G0 = g0; S.G0w = W; CXC.m = []; CXC.on = false;
      W.ground = function (x, z, y) { const h = g0.call(W, x, z, y); if (!CXC.on) return h; const ex = x - CXC.x, ez = z - CXC.z; if (ex * ex + ez * ez > CXC.r2) return h; let best = h, hit = null, gx = 0, gz = 0;
        for (const m of CXC.m) { const dx = x - m.x, dz = z - m.z; if (dx * dx + dz * dz > m.R2) continue; const lx = (dx * m.c - dz * m.s) / m.sx, lz = (dx * m.s + dz * m.c) / m.sz, qq = lx * lx + lz * lz; if (qq >= 1) continue;
          const sq = Math.sqrt(1 - qq), hm = m.y0 + m.sy * sq; if (hm > best) { best = hm; const k = -m.sy / Math.max(.22, sq), a = k * lx / m.sx, b = k * lz / m.sz; gx = a * m.c + b * m.s; gz = -a * m.s + b * m.c; hit = m } }
        if (hit) { W.gx = gx; W.gz = gz } return best } }
    try { cxInit(W, G) } catch (e) { console.warn('c17x', e) }
    S.on = true; S.last = performance.now();
    const a0 = W.anim; W.anim = function (dt) { if (a0) a0(dt); try { tick(dt) } catch (e) { if (!S.err) { S.err = 1; console.warn('letový provoz', e) } } };
    if (!S.iv) S.iv = setInterval(() => { if (performance.now() - S.last > 400) mute() }, 300);
  }

  function mute() { for (const k of ['c17', 'jet']) { const v = PL[k] && PL[k].vc; if (v) try { v.g.gain.setTargetAtTime(0, AU.ac.currentTime, .15) } catch (e) { } } if (SRA.st > 0) try { SRA.bus.gain.setTargetAtTime(0, SRA.ac.currentTime, .15); SRA.far.gain.setTargetAtTime(0, SRA.ac.currentTime, .15) } catch (e) { } if (CXA.st > 0) try { CXA.bus.gain.setTargetAtTime(0, CXA.ac.currentTime, .15) } catch (e) { } const v = PL.cx && PL.cx.vc; if (v) try { v.g.gain.setTargetAtTime(0, AU.ac.currentTime, .15) } catch (e) { } }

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
    // --- havárie C-17 (událost serveru)
    try { cxTick(Tab, dt, camp, ft, night) } catch (e) { if (!S.cxErr) { S.cxErr = 1; console.warn('c17x', e) } }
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
  // ================================================================ havárie Globemasteru C-17 (událost serveru /api/c17x)
  // Server pošle začátek t0 a seed. Z čísla si každý hráč stejně spočítá místo dopadu: volné pole bez domů, silnic, vody a skoro bez stromů, skoro rovina
  // a volný sestupový koridor. Průběh: C-17 přilétá s hořícím levým vnitřním motorem a černou vlečkou kouře, klesá přes Broumov, dosedne na břicho,
  // ~220 m se smýká a stáčí, levé křídlo se utrhne a převalí, motory 1 a 4 odletí, vybuchne palivo, rozletí se trosky, zůstane brázda,
  // hoří a z vraku stoupá sloup kouře viditelný z celého města. Trup zůstane pomačkaný, ale v celku. Vrak leží do konce akce (30 min od začátku).
  // G0 = terén bez hromad hlíny z havárie (W.ground je obalený, viz cxInit); poloha vraku a trosek se počítá z původního terénu
  const G0 = (x, z) => S.G0 && S.G0w === S.W ? S.G0.call(S.W, x, z) : S.W.ground(x, z), CXC = { m: [], on: false, x: 0, z: 0, r2: 0 };
  const CXE = { ev: null, plan: null, sk: 0 }, CXK = { SL: 6.2, LEN: 1800, R: 40, SK: 1.6 }; let MOBL = false, SMK = 1;
  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  function cxEv(ev, sk) { if (sk != null && isFinite(sk)) SRE.sk = sk; const e = ev && isFinite(ev.t0) ? { id: ev.id, t0: ev.t0 / 1000, seed: ev.seed >>> 0, win: ev.win || null } : null;
    if (!e && !CXE.ev) return; if (e && CXE.ev && e.id === CXE.ev.id && Math.abs(e.t0 - CXE.ev.t0) < .01) { CXE.ev.win = e.win; return } CXE.ev = e; CXE.plan = null }
  // překážky po čtvercích 10 m: domy 100, ostatní objekty 5, stromy 1
  let CXG = null;
  function cxGrid() { const W = S.W; if (CXG && CXG.W === W) return CXG; const D = W.D || {}, m = new Map(), k = (x, z) => (Math.floor(x / 10) + 4096) * 8192 + Math.floor(z / 10) + 4096, add = (x, z, v) => { const q = k(x, z); m.set(q, (m.get(q) || 0) + v) };
    for (const b of D.b || []) { const p = b[8]; if (!p || p.length < 6) continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]) }
      for (let x = x0 - 9; x <= x1 + 9; x += 5) for (let z = z0 - 9; z <= z1 + 9; z += 5) add(x, z, 100) }
    for (const f of D.f || []) add(f[0], f[1], 1); for (const o of D.obj || []) add(o[1], o[2], o[0] === 'tree' ? 1 : 5);
    for (const p of W.PARK || []) if (p) add(p[0], p[1], 100);
    CXG = { W, m, k }; return CXG }
  function cxSite(seed) { const W = S.W, A = S.A, mb = W.miniBox || [-1500, 1500, -1100, 1100], r = rng(seed ^ 0x5bd1e995), G = cxGrid(), g = (x, z) => G0(x, z) - S.Y0;
    for (let k = 0; k < 2500; k++) { const x = mb[0] + 280 + r() * (mb[1] - mb[0] - 560), z = mb[2] + 280 + r() * (mb[3] - mb[2] - 560), h = r() * 2 * PI, side = r() < .5 ? -1 : 1;
      if (Math.abs(x - A.x) < 520 && Math.abs(z - A.z) < 820) continue;
      const fx = Math.cos(h), fz = -Math.sin(h), px = -fz, pz = fx; let ok = true, lo = 1e9, hi = -1e9, tr = 0, trR = 0;
      for (let s = -30; s <= 270 && ok; s += 10) for (let l = -40; l <= 40; l += 10) { const X = x + fx * s + px * l, Z = z + fz * s + pz * l, o = G.m.get(G.k(X, Z)) || 0;
        if (o >= 100) { ok = false; break } tr += o; if (s >= 160) trR += o; const y = g(X, Z); lo = Math.min(lo, y); hi = Math.max(hi, y);
        if (W.rivNear && W.rivNear(X, Z)[0] < 34) { ok = false; break } if (W.inFord && W.inFord(X, Z)) { ok = false; break }
        if (s > 140 && W.featAt) { const f = W.featAt(X, Z); if (f && (f.code === 0 || f.code === 4 || f.code === 6)) { ok = false; break } } }   // silnice, bahenní trasa, trial (polňačky a offroad nevadí)
      if (!ok || tr > 30 || trR > 4 || hi - lo > 10) continue;
      const yI = g(x, z); for (let s = 40; s <= 2600 && ok; s += 40) if (g(x - fx * s, z - fz * s) > yI + .085 * s - Math.min(18, 3 + .015 * s)) ok = false;   // sestup ~5°: terén pod ním
      if (!ok) continue;
      const P2 = (s, l, y, v, rr, gg) => ({ x: x - fx * s + px * l, z: z - fz * s + pz * l, y: yI + y, v, r: rr, g: gg, thr: .75 }),
        wp = [P2(5200, side * 1700, 820, 140), P2(3000, side * 650, 470, 130, 1300), P2(1500, 0, 190, 112, 800), P2(560, 0, 54, 94), P2(120, 0, 8, 84), P2(0, 0, 0, 80, 0, 1)];
      for (let i = 0; i < 2 && ok; i++) { const a = wp[i], b = wp[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z); for (let s = 0; s <= L; s += 200) { const f = s / L; if (g(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f) > a.y + (b.y - a.y) * f - 90) { ok = false; break } } }
      if (!ok) continue;
      return { x, z, h, yI, wp, side, fx, fz, px, pz, k } }
    return null }
  // trup po dopadu: zpomalování, stáčení na stranu utrženého křídla, náklon na levý bok
  function cxBody(P, T, o) { const S0 = P.site, u = clamp((T - P.tI) / CXK.SL, 0, 1), s = 218 * (1 - (1 - u) * (1 - u)), q = sm(u);
    o.x = S0.x + S0.fx * s + S0.px * 7 * q * q * S0.side; o.z = S0.z + S0.fz * s + S0.pz * 7 * q * q * S0.side; o.yaw = S0.h + .48 * q * S0.side;
    const c = Math.cos(o.yaw), s2 = Math.sin(o.yaw), gr = (lx, lz) => G0(o.x + c * lx + s2 * lz, o.z - s2 * lx + c * lz), gn = gr(20, 0), gt = gr(-20, 0), gl = gr(0, -4), gd = gr(0, 4), g0 = G0(o.x, o.z);
    o.pit = -.05 * Math.sin(PI * u) * (1 - u) - .012 - .024 * q + Math.atan((gn - gt) / 40); o.rol = .07 * Math.sin(u * 9) * (1 - u) - .055 * q + Math.atan((gl - gd) / 8); o.y = Math.min(g0, (gn + gt) / 2) - S.Y0 - CXK.SK * sm(Math.min(1, u * 1.5)); o.u = u; return o }
  const cxM4 = new THREE.Matrix4(), cxQ = new THREE.Quaternion(), cxQ2 = new THREE.Quaternion(), cxE = new THREE.Euler(), cxV = new THREE.Vector3(), cxV2 = new THREE.Vector3(), cxS1 = new THREE.Vector3(1, 1, 1);
  function bodyMat(b, m) { cxE.set(b.rol, b.yaw, b.pit, 'YZX'); cxQ.setFromEuler(cxE); cxV.set(b.x, S.Y0 + b.y, b.z); return m.compose(cxV, cxQ, cxS1) }
  // utržené díly: [kdy po dopadu, doba letu, výška skoku, otočky, osa otáčení, klidová poloha v rámci trupu v klidu (x, z), natočení (yaw, rol, pit), výška středu]
  const CXP = [null, [.9, 4.6, 7, 1, 'z', -10, -34, 2.3, .06, .03, .7], [.35, 3.6, 9, 3, 'z', 46, -17, 1.1, .4, .2, .9], [1.6, 3.3, 6, 2, 'z', 39, 23, -.7, -.5, .1, .9],
    [2.4, 3.4, 5, 1, 'z', -24, 31, -2.6, .05, .02, .55], [3.0, 3.0, 4, 2, 'x', -54, -13, 1.2, .1, 0, .42], [.6, 2.4, 1.5, 0, 'z', 0, 0, .4, 0, .61, .45]];
  function cxPlan() { const ev = CXE.ev; if (!ev || !S.W || !PL.cx) return null; if (CXE.plan && CXE.plan.id === ev.id && CXE.plan.t0 === ev.t0) return CXE.plan;
    const site = cxSite(ev.seed); if (!site) return null; const P = { id: ev.id, t0: ev.t0, site, seed: ev.seed };
    P.fly = mkPath(site.wp, .37); P.tI = ev.t0 + P.fly.T; P.tRest = P.tI + CXK.SL; P.tEnd = ev.t0 + CXK.LEN; P.tBoom = P.tI + 1.4;
    P.rest = cxBody(P, P.tRest, {}); P.restM = bodyMat(P.rest, new THREE.Matrix4());
    // klidové polohy dílů
    P.pr = CXP.map((c, i) => { if (!c) return null; const b = i === 6 ? cxBody(P, P.tI + 1.1, {}) : P.rest, lx = i === 6 ? -14 : c[5], lz = i === 6 ? 0 : c[6], cs = Math.cos(b.yaw), sn = Math.sin(b.yaw), x = b.x + cs * lx + sn * lz, z = b.z - sn * lx + cs * lz;
      cxE.set(c[8], b.yaw + c[7], c[9], 'YZX'); return { p: new THREE.Vector3(x, G0(x, z) + c[10], z), q: new THREE.Quaternion().setFromEuler(cxE) } });
    CXE.plan = P; cxScene(P);
    // kolize vraku se spočítají předem, mimo snímek s dopadem (polohy dílů v klidu jsou v plánu)
    setTimeout(() => { try { const X = PL.cx; if (CXE.plan === P && !(X.col && X.col.id === P.id && X.col.t0 === P.t0)) cxCol(P) } catch (e) { } }, 1500); return P }
  function cxInfo() { const P = cxPlan(); if (!P) return null; const T = now(), b = T < P.tI ? P.fly.at(clamp(T - P.t0, 0, P.fly.T), {}) : cxBody(P, T, {});
    return { id: P.id, t0: P.t0, tI: P.tI, tRest: P.tRest, tEnd: P.tEnd, x: b.x, z: b.z, wx: P.rest.x, wz: P.rest.z, ix: P.site.x, iz: P.site.z, win: CXE.ev && CXE.ev.win, ph: T < P.t0 ? 'wait' : T < P.tI ? 'fly' : T < P.tRest ? 'slide' : T < P.tEnd ? 'down' : 'end' } }

  // ---------------------------------------------------------------- model vraku: C-17 rozdělený na díly, pomačkaný a ohořelý
  let CXB = null;
  const nz3 = (x, y, z) => Math.sin(x * 1.7 + Math.sin(z * 1.3)) * Math.cos(y * 2.1 + x * .4) + .5 * Math.sin(z * 3.1 + y * 1.9) * Math.cos(x * 2.7 - z * .6) + .25 * Math.sin(x * 6.3 + y * 5.1 + z * 4.7);
  function cxBuild() { if (CXB) return CXB; const C = HELI._c17Build(), g0 = C.g; C.ramp.rotation.z = -.672; C.door.rotation.z = -.435; g0.updateMatrixWorld(true);
    // díly: 0 trup (+ vnitřní část pravého křídla, motor 3), 1 levé křídlo (+ motor 2), 2 motor 1, 3 motor 4, 4 vnější půlka pravého křídla, 5 levá půlka výškovky, 6 zadní rampa
    const skip = new Set(), inR = new Set(); if (C.ig) C.ig.traverse(o => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial) skip.add(o) }); for (const f of g0.userData.fl || []) skip.add(f); C.ramp.traverse(o => inR.add(o));
    const WY = z => 7.55 - .052 * Math.max(0, Math.abs(z) - 3.2), EZ = [-15.6, -8.6, 8.6, 15.6];
    const cls = (x, y, z, r) => { if (r) return 6; for (let e = 0; e < 4; e++) if (Math.abs(z - EZ[e]) < 1.9 && y < WY(z) - .75 && y > 2.6 && x < 7 && x > -8) return e === 0 ? 2 : e === 3 ? 3 : e === 1 ? 1 : 0;
      if (x < -22 && y > 15.3 && z < -.9) return 5; if (z < -3.55 && y > 5.3) return 1; if (z > 15.2 && y > 5.3) return 4; return 0 };
    // roztržený levý bok u kořene křídla, prasklina přes střechu za křídlem (záď drží jen spodkem), trhlina vpravo za kokpitem; okraje zubaté podle šumu
    const hole = (x, y, z) => { if (y < 1.75) return false; const n = nz3(x * .5, y * .7, z * .5);
      if (z < -1 && x > -9 && x < 7 && y > 2.4 && y < 6.3) return Math.min(x + 9, 7 - x, y - 2.4, 6.3 - y) + n * .9 > 1;
      if (y > 3.4 && Math.abs(x + 11.5) < .55 + .35 * n && Math.abs(z) < 3.6) return true;
      if (z > 1.2 && x > 11 && x < 17 && y > 3 && y < 5.8) return Math.min(x - 11, 17 - x, y - 3, 5.8 - y) + n * .8 > .9; return false };
    const buck = [0, 1, 2, 3, 4, 5, 6].map(() => new Map()), mats = new Map();
    g0.traverse(o => { if (!o.isMesh || skip.has(o) || !o.geometry || !o.geometry.attributes.position) return; let geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); if (geo.index) geo = geo.toNonIndexed(); const rr = inR.has(o);
      const P = geo.attributes.position.array, N = geo.attributes.normal ? geo.attributes.normal.array : null, U = geo.attributes.uv ? geo.attributes.uv.array : null;
      let mt = mats.get(o.material); if (!mt) { mt = o.material.clone(); mt.vertexColors = true; mats.set(o.material, mt) }
      for (let t = 0; t < P.length; t += 9) { const cx = (P[t] + P[t + 3] + P[t + 6]) / 3, cy = (P[t + 1] + P[t + 4] + P[t + 7]) / 3, cz = (P[t + 2] + P[t + 5] + P[t + 8]) / 3, c = cls(cx, cy, cz, rr); if (c === 0 && hole(cx, cy, cz)) continue; const B = buck[c];
        let L = B.get(mt); if (!L) { L = { p: [], n: [], u: [] }; B.set(mt, L) } for (let j = 0; j < 9; j++) { L.p.push(P[t + j]); L.n.push(N ? N[t + j] : 0) } if (U) { const ui = t / 3 * 2; for (let j = 0; j < 6; j++) L.u.push(U[ui + j]) } else for (let j = 0; j < 6; j++) L.u.push(0) } });
    // výška břicha: trup leží na zemi (podvozek je zalomený)
    let bel = 9; for (const [, L] of buck[0]) for (let i = 0; i < L.p.length; i += 3) if (Math.abs(L.p[i]) < 14 && Math.abs(L.p[i + 2]) < 1.6) bel = Math.min(bel, L.p[i + 1]);
    const ys = -(bel - .1), FP = [[0, 6.8, -3.7, 7], [-2, 5, 8.6, 5.5], [21, 3, 0, 5], [-9, 7.6, -2.2, 6]];
    const def = (c, x, y, z) => { const n = nz3(x * .35, y * .5, z * .5); let X = x, Y = y, Z = z;
      if (c === 0) { const ry = Y - 4.4, rl = Math.hypot(ry, Z) || 1, bk = .32 * Math.exp(-Math.pow((X - 12) / .9, 2)) + .4 * Math.exp(-Math.pow((X + 2.5) / 1.1, 2)) + .5 * Math.exp(-Math.pow((X + 11.5) / .8, 2)),
          dn = (.2 * Math.max(0, n) + .1 * n + bk * (.6 + .4 * Math.sin(Math.atan2(ry, Z) * 3 + X))) * (rl < 4.2 ? 1 : .3); Y -= ry / rl * dn; Z -= Z / rl * dn;
        if (X < -11.5) { const a = -11.5 - X; Y += a * .05; Z += a * .035 * (rl < 4.2 ? 1 : 1) }   // záď za zlomem trochu nahoru a do strany
        if (X > 16.5) { const f = (X - 16.5) / 10.2; X -= 2.6 * f * f; Y -= .75 * f * f + .2 * f * nz3(x, y * 2, z); Z += .25 * f * nz3(z, x, y) }
        if (X > -7 && X < 7 && Z < -1.2 && Y > 4) { const w = (1 - Math.abs(X) / 7) * clamp((Y - 4) / 2, 0, 1); Z += .55 * w; Y -= .25 * w }
        if (Y < 1.9 && Math.abs(Z) < 3.3) Y = 1.9 - (1.9 - Y) * .4 + .08 * n;
        if (Math.abs(Z) > 3.2 && Y < 3.3 && Math.abs(Z) < 4.6) Y = 1.4 + (Y - 1.4) * .5;
        if (X < -19 && Y > 8.5) { Y -= .11 * (-19 - X) * sm((Y - 8.5) / 2); Z += .05 * (-19 - X) }
        if (Y > 15 && Z < -1) Y -= .17 * (-Z);
        if (Z > 3.6 && Y > 5.2) { const a = Z - 3.6; Y -= .0066 * a * a + .12 * n * a / 22; if (a > 15) X -= .03 * (a - 15) * (a - 15) * .2 } }
      else if (c === 1) { if (Z > -6) { Y += .35 * n; X += .3 * nz3(z, y, x) } const a = -3.6 - Z; Y += .0035 * a * a; Y += .1 * n }
      else if (c === 4) { if (Z < 17) { Y += .3 * n; X += .25 * nz3(z, y, x) } Y += .12 * n }
      else if (c === 6) { Y += .18 * n; Z += .1 * nz3(x, z, y) }
      else { Y += .14 * n; X += .1 * nz3(y, z, x) }
      return [X, Y + ys, Z] };
    const out = [];
    for (let c = 0; c < 7; c++) { const grp = new THREE.Group(); let sx = 0, sy = 0, sz = 0, sn = 0; const geos = [];
      for (const [mt, L] of buck[c]) { const p = new Float32Array(L.p.length), col = new Float32Array(L.p.length);
        for (let i = 0; i < L.p.length; i += 3) { const d = def(c, L.p[i], L.p[i + 1], L.p[i + 2]); p[i] = d[0]; p[i + 1] = d[1]; p[i + 2] = d[2]; sx += d[0]; sy += d[1]; sz += d[2]; sn++;
          let bu = 0; for (const f of FP) { const dx = L.p[i] - f[0], dy = L.p[i + 1] - f[1], dz = L.p[i + 2] - f[2]; bu += Math.exp(-(dx * dx + dy * dy + dz * dz) / (f[3] * f[3])) } if (c === 1) bu += .55 * Math.exp(-Math.pow((L.p[i + 2] + 4) / 9, 2)) + .3; if (c > 1) bu += .35;
          bu += .22 + .5 * Math.max(0, nz3(L.p[i] * .2, L.p[i + 1] * .3, L.p[i + 2] * .2)) + (L.p[i + 1] > 6 ? .25 * Math.max(0, Math.sin(L.p[i] * .9 + nz3(L.p[i + 2], 0, L.p[i]) * 2)) : 0); const k = 1 - .86 * clamp(bu, 0, 1); col[i] = k; col[i + 1] = k * .96; col[i + 2] = k * .92 }
        const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(p, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(L.u, 2)); ge.setAttribute('color', new THREE.BufferAttribute(col, 3)); ge.computeVertexNormals(); geos.push([ge, mt]) }
      const ctr = c === 0 ? new THREE.Vector3() : new THREE.Vector3(sx / sn, sy / sn, sz / sn);
      for (const [ge, mt] of geos) { if (c) ge.translate(-ctr.x, -ctr.y, -ctr.z); const m = new THREE.Mesh(ge, mt); m.userData.hull = 1; m.castShadow = true; m.receiveShadow = true; grp.add(m) }
      grp.userData.ctr = ctr; grp.visible = false; grp.matrixAutoUpdate = false; out.push(grp) }
    // roztržené nosníky v kořeni levého křídla (na trupu i na utrženém křídle)
    { const mS = MS(0x3a3c3e, { metalness: .7, roughness: .5 }), r = rng(77); for (let i = 0; i < 9; i++) { const b = bxm(out[0], .12 + r() * .1, .1 + r() * .15, .9 + r() * 1.8, -4 + r() * 8, 7.0 + r() * .5 + ys, -3.9 - r() * .8, mS); b.rotation.set(r() - .5, r() - .5, 0) }
      const c1 = out[1].userData.ctr; for (let i = 0; i < 7; i++) { const b = bxm(out[1], .12, .12, .8 + r() * 1.4, -4 + r() * 8 - c1.x, 7.1 + ys - c1.y, -3.4 + r() * .6 - c1.z, mS); b.rotation.set(r() - .5, r() - .5, 0) }
      const mPs = [MS(0x3b3e41, { metalness: .3, roughness: .75, side: THREE.DoubleSide }), MS(0x1f1f21, { metalness: .15, roughness: .9, side: THREE.DoubleSide })], mP = () => mPs[r() < .6 ? 1 : 0];
      for (let i = 0; i < 18; i++) { const top = i % 2, x = -9 + r() * 16, y = top ? 6.2 : 2.5, b = bxm(out[0], .9 + r() * 1.4, .05, .7 + r() * 1.1, x, y + ys, -3.25 - r() * .2, mP()); b.rotation.set((top ? -1 : 1) * (.6 + r() * .9), r() - .5, (r() - .5) * .6) }
      for (let i = 0; i < 10; i++) { const a = r() * PI, b = bxm(out[0], .8 + r(), .05, .6 + r() * .8, -11.5 + (r() - .5) * .8, 4.4 + Math.sin(a) * 2.7 + ys, Math.cos(a) * 3.1, mP()); b.rotation.set(r() - .5, (r() - .5) * .8, (r() - .5) * 1.4) } }
    CXB = { parts: out, ys }; return CXB }

  // ---------------------------------------------------------------- částice (oheň, kouř, prach): instancované plošky natočené ke kameře, s mlhou
  const PSV = `attribute vec3 ofs; attribute vec4 dat; attribute vec3 col; varying vec2 vUv; varying float vA; varying vec3 vC;
    #include <fog_pars_vertex>
    void main(){ vUv = uv; vC = col; vec4 mvPosition = modelViewMatrix * vec4(ofs, 1.0); float dz = -mvPosition.z, sz = dat.x * clamp(dz / (dat.x * 1.4), .3, 1.);
      vA = dat.y * smoothstep(.15, .9, dz / dat.x); float c = cos(dat.z), s = sin(dat.z); vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * sz;
      mvPosition.xy += q; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const PSF = `uniform sampler2D map; uniform float uAdd; varying vec2 vUv; varying float vA; varying vec3 vC;
    #include <fog_pars_fragment>
    void main(){ vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vC * t.rgb, t.a * vA); if (gl_FragColor.a < .004) discard;
      #ifdef USE_FOG
        #ifdef FOG_EXP2
          float fogFactor = 1.0 - exp(- fogDensity * fogDensity * fogDepth * fogDepth);
        #else
          float fogFactor = smoothstep(fogNear, fogFar, fogDepth);
        #endif
        if (uAdd > .5) gl_FragColor.a *= 1.0 - fogFactor; else gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor * .85);
      #endif
    }`;
  function psTex(kind) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = rng(kind === 'fire' ? 3 : 9);
    if (kind === 'fire') { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) }
    else { for (let i = 0; i < 26; i++) { const px = 64 + (r() - .5) * 60, py = 64 + (r() - .5) * 60, rr = 18 + r() * 30, g = x.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) }
      x.globalCompositeOperation = 'destination-in'; const g = x.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) }
    return new THREE.CanvasTexture(c) }
  function mkPS(N, add) { const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const aO = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3), aD = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aC = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    for (const a of [aO, aD, aC]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ofs', aO); g.setAttribute('dat', aD); g.setAttribute('col', aC); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, uAdd: { value: add ? 1 : 0 } }]), vertexShader: PSV, fragmentShader: PSF, transparent: true, depthWrite: false, fog: true, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    m.uniforms.map.value = psTex(add ? 'fire' : 'smoke'); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = add ? 4 : 3;
    return { mesh, g, aO, aD, aC, N, i: 0, x: new Float32Array(N * 3), v: new Float32Array(N * 3), age: new Float32Array(N).fill(1e9), life: new Float32Array(N).fill(1), p: new Float32Array(N * 8), c: new Float32Array(N * 6) } }
  // p: s0, s1, a0, rot, rv, buoy, drag, -; c: barva na začátku a na konci
  function emit(P, x, y, z, vx, vy, vz, life, s0, s1, a0, c0, c1, buoy, drag) { const i = P.i; P.i = (P.i + 1) % P.N; P.x[i * 3] = x; P.x[i * 3 + 1] = y; P.x[i * 3 + 2] = z; P.v[i * 3] = vx; P.v[i * 3 + 1] = vy; P.v[i * 3 + 2] = vz; P.age[i] = 0; P.life[i] = life;
    const p = P.p, o = i * 8; p[o] = s0; p[o + 1] = s1; p[o + 2] = a0; p[o + 3] = Math.random() * 6.28; p[o + 4] = (Math.random() - .5) * .6; p[o + 5] = buoy || 0; p[o + 6] = drag || 0;
    const c = P.c, q = i * 6; c[q] = c0[0]; c[q + 1] = c0[1]; c[q + 2] = c0[2]; c[q + 3] = c1[0]; c[q + 4] = c1[1]; c[q + 5] = c1[2] }
  function psStep(P, dt, wx, wz, write) { let n = 0; const O = P.aO.array, D = P.aD.array, C = P.aC.array;
    for (let i = 0; i < P.N; i++) { const a = P.age[i] += dt, L = P.life[i]; if (a >= L) continue; const o = i * 8, k = i * 3, p = P.p, dr = Math.exp(-p[o + 6] * dt);
      P.v[k] = (P.v[k] - wx) * dr + wx; P.v[k + 2] = (P.v[k + 2] - wz) * dr + wz; P.v[k + 1] = P.v[k + 1] * dr + p[o + 5] * dt; P.x[k] += P.v[k] * dt; P.x[k + 1] += P.v[k + 1] * dt; P.x[k + 2] += P.v[k + 2] * dt;
      if (!write) continue; const f = a / L, s = p[o] + (p[o + 1] - p[o]) * Math.pow(f, .55), al = p[o + 2] * Math.min(1, f * 8) * (f > .45 ? 1 - (f - .45) / .55 : 1), c = P.c, q = i * 6;
      O[n * 3] = P.x[k]; O[n * 3 + 1] = P.x[k + 1]; O[n * 3 + 2] = P.x[k + 2]; D[n * 4] = s; D[n * 4 + 1] = al; D[n * 4 + 2] = p[o + 3] + p[o + 4] * a; D[n * 4 + 3] = 0;
      C[n * 3] = c[q] + (c[q + 3] - c[q]) * f; C[n * 3 + 1] = c[q + 1] + (c[q + 4] - c[q + 1]) * f; C[n * 3 + 2] = c[q + 2] + (c[q + 5] - c[q + 2]) * f; n++ }
    if (write) { P.g.instanceCount = n; P.aO.needsUpdate = P.aD.needsUpdate = P.aC.needsUpdate = true } }
  function psClear(P) { P.age.fill(1e9); P.g.instanceCount = 0 }
  const FC = { y: [1, .72, .32], o: [1, .42, .1], r: [.5, .1, .03], d: [.08, .07, .065], s: [.16, .15, .14], g: [.42, .41, .4], u: [.46, .38, .28], u2: [.62, .55, .45] };

  // ---------------------------------------------------------------- scéna akce: letící C-17, vrak, trosky, brázda, ohniska
  function cxInit(W, G) { try { MOBL = typeof MOB !== 'undefined' && !!MOB } catch (e) { } SMK = MOBL ? .5 : 1; const C = HELI._c17Build(); C.g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false } }); C.ramp.rotation.z = -.672; C.door.rotation.z = -.435; if (C.ig) C.ig.visible = false; C.g.visible = false; G.add(C.g);
    const L = []; L.push(lamp(C.g, -11, 4.7, -26.3, 0xff2a2a, 1.4), lamp(C.g, -11, 4.7, 26.3, 0x22ff55, 1.4), lamp(C.g, -11.5, 4.7, -26.4, 0xffffff, 2.2, 1), lamp(C.g, -11.5, 4.7, 26.4, 0xffffff, 2.2, 1), lamp(C.g, -2, 8.2, 0, 0xff3020, 1.6, 2));
    PL.cx = { g: C.g, lamps: L, pool: [], col: null, fire: mkPS(MOBL ? 260 : 420, true), smoke: mkPS(MOBL ? 700 : 1400, false), last: null, emA: {}, scene: null };
    G.add(PL.cx.fire.mesh, PL.cx.smoke.mesh); try { cxBuild() } catch (e) { console.warn('c17x vrak', e) } }   // model vraku se staví při načítání mapy (jinak by na začátku akce hra na chvíli zamrzla)
  function cxScene(P) { const X = PL.cx, G = S.G; if (X.scene) { for (const o of X.scene.objs) { G.remove(o); o.traverse(q => { if (q.geometry && !q.userData.keepG) q.geometry.dispose() }) } } const B = cxBuild(), objs = [];
    for (const p of B.parts) if (!p.parent) G.add(p);
    // brázda po trupu (tmavá rozrytá zem) a po křídle, spáleniště
    const tex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'), r = rng(5); x.fillStyle = 'rgba(38,28,18,.96)'; x.fillRect(0, 0, 128, 256); for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(70,52,32,.6)'; x.fillRect(r() * 128, r() * 256, 3 + r() * 14, 2 + r() * 6) }
      for (let i = 0; i < 70; i++) { x.fillStyle = r() < .5 ? 'rgba(30,24,18,.5)' : 'rgba(96,78,56,.35)'; x.fillRect(r() * 128, 0, 1 + r() * 4, 256) } const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.18, 'rgba(0,0,0,0)'); g.addColorStop(.82, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, 128, 256); const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; return t })();
    const mF = new THREE.MeshStandardMaterial({ map: tex, color: 0xb0a090, roughness: 1, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    // brázda: průřez s navršenými valy hlíny po stranách a prohlubní uprostřed (prof = výška valu), zubatý okraj
    const strip = (pts, w0, w1, prof, mat) => { const pos = [], uv = [], idx = [], X5 = [-1, -.62, 0, .62, 1], H5 = [0, prof, prof * .2, prof, 0], U5 = [0, .25, .5, .75, 1]; let L = 0;
      for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nzv = dx / l, w = (w0 + (w1 - w0) * i / (pts.length - 1)) / 2;
        if (i) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const k = Math.min(1, i / 4, (pts.length - 1 - i) / 3);
        for (let j = 0; j < 5; j++) { const ww = w * (1 + .25 * Math.sin(i * 1.7 + j * 2.1) * Math.sin(i * .63 + j)), x = pts[i][0] + nx * ww * X5[j], z = pts[i][1] + nzv * ww * X5[j]; pos.push(x, G0(x, z) + .1 + H5[j] * k * (.75 + .25 * Math.sin(i * 2.3 + j)), z); uv.push(U5[j], L / 18) }
        if (i) { const q = (i - 1) * 5; for (let j = 0; j < 4; j++) { const a0 = q + j, b0 = q + j + 1, c0 = q + 5 + j, d0 = q + 6 + j; idx.push(a0, b0, c0, b0, d0, c0) } } }
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ge.setIndex(idx); ge.computeVertexNormals(); const m = new THREE.Mesh(ge, mat || mF); m.receiveShadow = true; m.visible = false; G.add(m); objs.push(m); return m };
    const bp = []; for (let i = 0; i <= 60; i++) { const b = cxBody(P, P.tI + i / 60 * CXK.SL, {}); bp.push([b.x - Math.cos(b.yaw) * 8, b.z + Math.sin(b.yaw) * 8]) } const fur = strip(bp, 9, 15, .6);
    const b9 = cxBody(P, P.tI + CXP[1][0], {}), m9 = bodyMat(b9, new THREE.Matrix4()), c1 = B.parts[1].userData.ctr.clone().applyMatrix4(m9), wp = []; for (let i = 0; i <= 20; i++) { const f = i / 20; wp.push([c1.x + (P.pr[1].p.x - c1.x) * sm(f), c1.z + (P.pr[1].p.z - c1.z) * sm(f)]) } const fw = strip(wp, 2.5, 6, .3);
    // černý pruh od hořícího paliva v druhé půlce smyku
    const mSo = new THREE.MeshBasicMaterial({ color: 0x0b0a09, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: tex }), so = strip(bp.slice(28), 14, 22, 0, mSo);
    const mS = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, map: glowTex() });
    const scorch = (x, z, r) => { const ge = new THREE.CircleGeometry(r, 20); ge.rotateX(-PI / 2); const a = ge.attributes.position; for (let i = 0; i < a.count; i++)a.setY(i, G0(x + a.getX(i), z + a.getZ(i)) + .09); const m = new THREE.Mesh(ge, mS); m.position.set(x, 0, z); m.visible = false; G.add(m); objs.push(m); return m };
    const sc = [scorch(P.rest.x, P.rest.z, 30), scorch(P.pr[1].p.x, P.pr[1].p.z, 22)];
    // hromady hlíny: před zmačkanou přídí, u motorů a u utrženého křídla
    const mDirt = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, vertexColors: true, roughness: 1, metalness: 0 }), hg = (() => { const g = new THREE.SphereGeometry(1, 18, 7, 0, 2 * PI, 0, PI / 2), a = g.attributes.position, cl = [], nz = (x, z) => Math.sin(x * 7.1 + z * 3.3) * Math.sin(z * 5.7 - x * 2.1) + .5 * Math.sin(x * 13.3 - z * 11.9);
      for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), n = nz(x, z), f = 1 + .16 * n * (y > .02 ? 1 : .5); a.setXYZ(i, x * f, y * (1 + .3 * n) * (.75 + .25 * Math.min(1, y * 3)), z * f); const v = .075 + .018 * n + .035 * y; cl.push(v * 1.35, v, v * .62) }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.computeVertexNormals(); return g })();
    CXC.m = []; const mound = (x, z, sx, sy, sz, yw) => { const m = new THREE.Mesh(hg, mDirt), y0 = G0(x, z) - .25; CXC.m.push({ x, z, y0, sx, sy: sy * .96, sz, c: Math.cos(yw), s: Math.sin(yw), R2: Math.pow(Math.max(sx, sz), 2) }); m.userData.mound = 1; m.position.set(x, y0, z); m.scale.set(sx, sy, sz); m.rotation.y = yw; m.receiveShadow = m.castShadow = true; m.visible = false; G.add(m); objs.push(m); return m };
    { const R = P.rest, c = Math.cos(R.yaw), s2 = Math.sin(R.yaw), mx = (lx, lz) => [R.x + c * lx + s2 * lz, R.z - s2 * lx + c * lz]; const a = mx(26.5, 0), b2 = mx(25, -6), c2 = mx(24, 6.5);
      mound(a[0], a[1], 4.8, 2.6, 8.6, R.yaw); mound(b2[0], b2[1], 3, 1.3, 3.5, R.yaw + .5); mound(c2[0], c2[1], 2.6, 1.1, 3.2, R.yaw - .4);
      for (const i of [2, 3, 1]) { const q = P.pr[i].p, e = new THREE.Euler().setFromQuaternion(P.pr[i].q, 'YZX'), d = i === 1 ? 6 : 3.4, f = (lx) => [q.x + Math.cos(e.y) * lx, q.z - Math.sin(e.y) * lx]; const m = f(d); mound(m[0], m[1], i === 1 ? 3.5 : 1.8, i === 1 ? 1 : .8, i === 1 ? 7 : 2.4, e.y) }
      // valy vytlačené zeminy podél zarytého trupu: kde se trup protíná s terénem (šířka trupu u země z jeho skutečného tvaru)
      const hw = [new Float32Array(62), new Float32Array(62)], v = new THREE.Vector3(), B0 = cxBuild().parts[0];
      for (const m of B0.children) if (m.userData.hull) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) { const X = a.getX(i), Z = a.getZ(i); if (Math.abs(Z) > 5 || X < -30 || X > 30) continue; v.set(X, a.getY(i), Z).applyMatrix4(P.restM); const h = v.y - G0(v.x, v.z); if (h < -.4 || h > .5) continue; const k = Math.floor(X + 31), sd = Z < 0 ? 0 : 1; if (Math.abs(Z) > hw[sd][k]) hw[sd][k] = Math.abs(Z) } }
      const rb = rng(P.seed ^ 0x51ed27); for (let sd = 0; sd < 2; sd++) for (let X = -27 + rb() * 2; X < 27; X += 2.7 + rb() * 1.1) { const k = Math.floor(X + 31); let w = 0; for (let j = k - 2; j <= k + 2; j++) if (j >= 0 && j < 62) w = Math.max(w, hw[sd][j]); if (w < 1) continue;
        const f = clamp((X + 8) / 30, 0, 1), sg = sd ? 1 : -1, sz = 1.8 + rb() * .7 + f * .8, m = mx(X, sg * (w + sz * .4)); mound(m[0], m[1], 3 + rb() * .9, .45 + .6 * f + rb() * .2, sz, R.yaw + (rb() - .5) * .16) } }
    { let r2 = 0; CXC.x = P.rest.x; CXC.z = P.rest.z; for (const m of CXC.m) r2 = Math.max(r2, Math.hypot(m.x - CXC.x, m.z - CXC.z) + Math.max(m.sx, m.sz) + 1); CXC.r2 = r2 * r2 }
    // trosky: plechy, kusy konstrukce a vypadlý náklad; dráhy spočítané dopředu (let, odskok, sklouznutí), klid na zemi
    const r = rng(P.seed ^ 0x2c9277b5), col = new THREE.Color();
    const launch = (tl, lx, ly, lz, sp, up, side, sy) => { const b = cxBody(P, P.tI + tl, {}), cs = Math.cos(b.yaw), sn = Math.sin(b.yaw), x0 = b.x + cs * lx + sn * lz, z0 = b.z - sn * lx + cs * lz, y0 = b.y + ly, vx = cs * sp - sn * side, vz = -sn * sp - cs * side;
      const yg = G0(x0 + vx * 1.5, z0 + vz * 1.5) - S.Y0 + sy / 2, t1 = (up + Math.sqrt(up * up + 19.6 * Math.max(0, y0 - yg))) / 9.8, v1 = Math.abs(up - 9.8 * t1) * .28, t2 = 2 * v1 / 9.8, hs = Math.hypot(vx, vz) || 1, h1 = hs * .45, ts = h1 / 9, ux = vx / hs, uz = vz / hs, dx = hs * t1 + h1 * t2 + h1 * ts / 2;
      return { tl, x0, z0, y0, vx, vz, up, t1, t2, ts, h1, ux, uz, hs, yg: G0(x0 + ux * dx, z0 + uz * dx) - S.Y0 + sy / 2, ax: new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), w: 3 + r() * 10, yf: r() * 6.28 } };
    const SL = CXK.SL, wingT = CXP[1][0], mkI = (geo, mat, N, gen) => { const m = new THREE.InstancedMesh(geo, mat, N); m.castShadow = true; m.visible = false; m.frustumCulled = false; G.add(m); objs.push(m); const D = []; for (let i = 0; i < N; i++) { const d = gen(i); D.push(d); col.setRGB(d.c[0], d.c[1], d.c[2]); m.setColorAt(i, col) } m.instanceColor.needsUpdate = true; return { m, D } };
    const grey = () => { const g = r(), v = .3 + r() * .14, d = .07 + r() * .12; return g < .3 ? [v * 1.06, v, v * .9] : g < .45 ? [.27 + r() * .05, .29 + r() * .05, .22 + r() * .04] : [d * 1.1, d, d * .85] };
    const NP = MOBL ? 200 : 330, plates = mkI(new THREE.BoxGeometry(1, 1, 1), MS(0xffffff, { roughness: .85, metalness: .05 }), NP, i => { const k = i / NP, sy = .04 + r() * .22; let d;
      if (k < .33) d = launch(r() * .5, 8 + r() * 18, 1 + r() * 4, (r() - .5) * 6, 45 + r() * 30, 3 + r() * 15, (r() - .5) * 18, sy);
      else if (k < .72) { const tl = r() * SL * .92; d = launch(tl, (r() - .5) * 46, 1 + r() * 3, (r() - .5) * 8, 70 * (1 - tl / SL) * (.4 + r() * .7), 2 + r() * 8, (r() - .5) * 14, sy) }
      else if (k < .87) d = launch(wingT + r() * .7, (r() - .5) * 12, 4 + r() * 3, -4 - r() * 9, 30 * (1 - wingT / SL), 4 + r() * 12, -(8 + r() * 18), sy);
      else d = launch(.2 + r() * 3, -3 + r() * 10, 3 + r() * 2, -3.4, 50 * (1 - .4 / SL) * (.3 + r() * .5), 2 + r() * 6, 6 + r() * 14, sy);   // z roztrženého boku
      return Object.assign(d, { sx: .3 + r() * 2.6, sy, sz: .3 + r() * 1.9, c: grey() }) });
    const chunks = mkI(new THREE.DodecahedronGeometry(1, 0), MS(0x3a3c3f, { roughness: .75, metalness: .35 }), MOBL ? 18 : 30, i => { const sy = .3 + r() * .5, tl = r() * SL * .8, d = launch(tl, (r() - .5) * 40, 1.5, (r() - .5) * 7, 60 * (1 - tl / SL) * (.3 + r() * .6), 1 + r() * 6, (r() - .5) * 16, sy);
      return Object.assign(d, { sx: .6 + r() * 1.4, sy, sz: .5 + r() * 1.2, c: (v => [v * 1.12, v, v * .82])(.1 + r() * .14) }) });
    const CC = [[.33, .36, .22], [.52, .4, .25], [.75, .74, .7], [.3, .32, .34]], crates = mkI(new THREE.BoxGeometry(1, 1, 1), MS(0xffffff, { roughness: .85, metalness: .05 }), MOBL ? 10 : 16, i => { const s = 1 + r() * 1.3, d = launch(.3 + r() * 2.5, -6 + r() * 12, 3, -3, 55 * (1 - .5 / SL) * (.3 + r() * .4), 3 + r() * 5, 5 + r() * 12, s * .8);
      return Object.assign(d, { sx: s * (1 + r() * .6), sy: s * .8, sz: s, c: CC[i % 4], w: 1 + r() * 4 }) });
    // rozlité hořící palivo podél dráhy smyku a u křídla; dodatečné výbuchy (pneumatiky, kyslík, zbytky paliva)
    const gf = []; for (let i = 0; i < (MOBL ? 9 : 15); i++) { const u = .12 + .86 * i / (MOBL ? 8 : 14), b = cxBody(P, P.tI + u * SL, {}), cs = Math.cos(b.yaw), sn = Math.sin(b.yaw), lx = -26 + r() * 30, lz = (r() < .5 ? -1 : 1) * (2 + r() * 8), x = b.x + cs * lx + sn * lz, z = b.z - sn * lx + cs * lz;
      gf.push({ x, z, y: G0(x, z), t: P.tI + u * SL + .4 + r() * 2, d: 90 + r() * 280, f: .55 + r() * .5 }) }
    { const q = P.pr[1].p; for (let i = 0; i < 3; i++) { const x = q.x + (r() - .5) * 18, z = q.z + (r() - .5) * 18; gf.push({ x, z, y: G0(x, z), t: P.tI + 2 + r(), d: 200 + r() * 200, f: .8 }) } }
    for (const g of gf) sc.push(scorch(g.x, g.z, 3 + g.f * 3));
    const sx = [6, 11, 18, 29, 47, 73, 104].map((t, i) => ({ t: P.tI + t + r() * 2, i: [1, 0, 2, 3, 1, 4, 0][i], lx: (r() - .5) * 10 }));
    X.scene = { objs, fur, fw, so, sc, deb: plates.m, D: plates.D, insts: [plates, chunks, crates], gf, sx, P }; X.emA = {}; psClear(X.fire); psClear(X.smoke); X.warm = false; X.debDone = false }
  function debPose(d, tau, o) { if (tau < 0) return false; let x, y, z, ang; const tA = d.t1, tB = d.t1 + d.t2, tC = tB + d.ts;
    if (tau < tA) { const s = d.hs * tau; x = d.x0 + d.ux * s; z = d.z0 + d.uz * s; y = d.y0 + d.up * tau - 4.9 * tau * tau; ang = d.w * tau }
    else if (tau < tB) { const t = tau - tA, s = d.hs * tA + d.h1 * t, v1 = d.t2 * 4.9; x = d.x0 + d.ux * s; z = d.z0 + d.uz * s; y = d.yg + v1 * t - 4.9 * t * t; ang = d.w * tA + d.w * .5 * t }
    else { const t = Math.min(tau - tB, d.ts), s = d.hs * tA + d.h1 * d.t2 + d.h1 * t - 4.5 * t * t; x = d.x0 + d.ux * s; z = d.z0 + d.uz * s; y = d.yg; ang = -1 }
    o.x = x; o.y = Math.max(y, d.yg); o.z = z; o.ang = ang; return true }

  // ---------------------------------------------------------------- tik: poloha letadla / vraku, díly, trosky, oheň a kouř, kolize, zvuk
  const cxp = {}, cxb = {}, cxd = {}, cxQd = new THREE.Quaternion();
  function cxFlyState(T, o) { const P = CXE.plan; o = o || {}; if (!P || T < P.t0 || T > P.tI + .2) { o.x = 0; o.y = -999; o.z = 0; o.run = 0; o.thr = 0; return o } P.fly.at(clamp(T - P.t0, 0, P.fly.T), o); o.run = 1; o.thr = .55 + .3 * Math.sin(T * 7.3) * Math.sin(T * 2.1) + .1 * Math.sin(T * 23); return o }
  function cxTick(T, dt, camp, ft, night) { const X = PL.cx; CXC.on = false; if (!X) return; const P = cxPlan(), W = S.W, Y0 = S.Y0, B = CXB, sce = X.scene;
    const hideAll = () => { X.g.visible = false; if (B) for (const p of B.parts) p.visible = false; if (sce) { for (const o of sce.objs) o.visible = false } X.fire.g.instanceCount = 0; X.smoke.g.instanceCount = 0 };
    if (!P || T < P.t0 - 1 || T > P.tEnd) { hideAll(); cxSnd(T, null, camp, dt); return }
    const wx = 2.2, wz = -1.1, sdt = Math.min(dt, .1);
    // před dopadem: letící C-17 s hořícím motorem
    if (T < P.tI) { if (B) for (const p of B.parts) p.visible = false; for (const o of sce.objs) o.visible = false;
      const p = P.fly.at(clamp(T - P.t0, 0, P.fly.T), cxp); p.rol += (.12 + .1 * Math.sin(T * .7)) * -P.site.side * sm((T - P.t0) / 20) + .04 * Math.sin(T * 1.9); p.h0 = .37; place(X.g, p, Y0); X.g.visible = true; X.g.updateMatrixWorld();
      lampsTick(X.lamps, Object.assign(p, { run: 1 }), camp, night, ft, false);
      const vx = X.last ? (p.x - X.last.x) / Math.max(dt, 1e-3) : 0, vz = X.last ? (p.z - X.last.z) / Math.max(dt, 1e-3) : 0, vy = X.last ? (p.y - X.last.y) / Math.max(dt, 1e-3) : 0; X.last = { x: p.x, y: p.y, z: p.z };
      const e2 = cxV.set(-1.6, 5.0, -8.6).applyMatrix4(X.g.matrixWorld), k = sm((T - P.t0) / 4);
      for (let i = 0; i < Math.round(60 * sdt * k) + (Math.random() < 60 * sdt * k % 1 ? 1 : 0); i++) emit(X.fire, e2.x + (Math.random() - .5) * 2, e2.y + (Math.random() - .5) * 1.5, e2.z + (Math.random() - .5) * 2, vx * .25, vy * .25 + 1, vz * .25, .35 + Math.random() * .5, 3, 7 + Math.random() * 3, .9, FC.y, FC.r, 2, 1.5);
      { const rt = 50 * sdt * k * SMK, n = Math.floor(rt) + (Math.random() < rt % 1 ? 1 : 0); for (let i = 0; i < n; i++) { const f = Math.random(); emit(X.smoke, e2.x - vx * sdt * f, e2.y - vy * sdt * f, e2.z - vz * sdt * f, vx * .12, vy * .12, vz * .12, 16 + Math.random() * 8, 6, 30 + Math.random() * 12, .7, FC.d, FC.s, .7, .25) } }
    } else { X.g.visible = false; X.last = null; cxDown(P, T, dt, sdt, camp) }
    psStep(X.fire, sdt, wx, wz, true); psStep(X.smoke, sdt, wx, wz, true);
    cxSnd(T, P, camp, dt);
    soundTick('c17', X, T, camp, dt, cxFlyState) }
  // kolize vraku podle skutečného tvaru: díly v klidu se rozloží na voxely (V m) v rámci natočeném jen kolem svislé osy, vnitřek trupu se vyplní,
  // zasypané buňky se vynechají a sousední buňky se sloučí do kvádrů; kvádr se stáhne na skutečné body povrchu v něm. Vyhledání kvádrů přes mřížku 2 m.
  function cxCol(P) { const X = PL.cx, B = cxBuild(), W = S.W, V = MOBL ? .75 : .6, out = [], t0 = performance.now(), INF = 1e9;
    const mats = [P.restM]; for (let i = 1; i < B.parts.length; i++) mats.push(new THREE.Matrix4().compose(P.pr[i].p, P.pr[i].q, cxS1));
    for (let pi = 0; pi < B.parts.length; pi++) { const M = mats[pi], e = M.elements, yaw = pi ? cxE.setFromQuaternion(P.pr[pi].q, 'YZX').y : P.rest.yaw, c = Math.cos(yaw), s = Math.sin(yaw), ox = e[12], oz = e[14];
      // vrcholy trupu do rámce dílu
      const L = []; let n3 = 0; for (const m of B.parts[pi].children) if (m.userData.hull) n3 += m.geometry.attributes.position.count * 3;
      const Q = new Float32Array(n3); let q = 0, x0 = INF, x1 = -INF, y0 = INF, y1 = -INF, z0 = INF, z1 = -INF;
      for (const m of B.parts[pi].children) if (m.userData.hull) { const a = m.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const X0 = a[i], Y0v = a[i + 1], Z0 = a[i + 2], wx = e[0] * X0 + e[4] * Y0v + e[8] * Z0 + e[12], wy = e[1] * X0 + e[5] * Y0v + e[9] * Z0 + e[13], wz = e[2] * X0 + e[6] * Y0v + e[10] * Z0 + e[14], dx = wx - ox, dz = wz - oz, lx = dx * c - dz * s, lz = dx * s + dz * c;
          Q[q++] = lx; Q[q++] = wy; Q[q++] = lz; if (lx < x0) x0 = lx; if (lx > x1) x1 = lx; if (wy < y0) y0 = wy; if (wy > y1) y1 = wy; if (lz < z0) z0 = lz; if (lz > z1) z1 = lz } }
      if (!q) continue; x0 -= V; y0 -= V; z0 -= V; const NX = Math.ceil((x1 - x0) / V) + 2, NY = Math.ceil((y1 - y0) / V) + 2, NZ = Math.ceil((z1 - z0) / V) + 2, NC = NX * NY * NZ, id = (i, j, k) => (j * NZ + k) * NX + i;
      const occ = new Uint8Array(NC), bb = new Float32Array(NC * 6); for (let i = 0; i < NC; i++) { bb[i * 6] = bb[i * 6 + 1] = bb[i * 6 + 2] = INF; bb[i * 6 + 3] = bb[i * 6 + 4] = bb[i * 6 + 5] = -INF }
      const mark = (x, y, z) => { const i = Math.floor((x - x0) / V), j = Math.floor((y - y0) / V), k = Math.floor((z - z0) / V), o = id(i, j, k), b6 = o * 6; occ[o] = 1; if (x < bb[b6]) bb[b6] = x; if (y < bb[b6 + 1]) bb[b6 + 1] = y; if (z < bb[b6 + 2]) bb[b6 + 2] = z; if (x > bb[b6 + 3]) bb[b6 + 3] = x; if (y > bb[b6 + 4]) bb[b6 + 4] = y; if (z > bb[b6 + 5]) bb[b6 + 5] = z };
      // povrch: body trojúhelníků po ≤ V/2
      for (let t = 0; t < q; t += 9) { const ax = Q[t], ay = Q[t + 1], az = Q[t + 2], ux = Q[t + 3] - ax, uy = Q[t + 4] - ay, uz = Q[t + 5] - az, vx = Q[t + 6] - ax, vy = Q[t + 7] - ay, vz = Q[t + 8] - az,
          l = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)), n = Math.max(1, Math.ceil(l / (V * .5)));
        for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const fa = a / n, fb = b / n; mark(ax + ux * fa + vx * fb, ay + uy * fa + vy * fb, az + uz * fa + vz * fb) } }
      // vnitřek: v každém řezu x vyplnit, kam se zvenku nedostane (4 sousedé); roztržený bok zůstane jen skořepinou
      const vis = new Uint8Array(NY * NZ), st = [];
      for (let i = 0; i < NX; i++) { vis.fill(0); st.length = 0; for (let j = 0; j < NY; j++) for (const k of [0, NZ - 1]) st.push(j * NZ + k); for (let k = 0; k < NZ; k++) st.push(k, (NY - 1) * NZ + k);
        while (st.length) { const g = st.pop(); if (vis[g] || occ[id(i, (g / NZ) | 0, g % NZ)]) continue; vis[g] = 1; const j = (g / NZ) | 0, k = g % NZ; if (j > 0) st.push(g - NZ); if (j < NY - 1) st.push(g + NZ); if (k > 0) st.push(g - 1); if (k < NZ - 1) st.push(g + 1) }
        for (let g = 0; g < NY * NZ; g++) if (!vis[g]) { const j = (g / NZ) | 0, k = g % NZ, o = id(i, j, k); if (!occ[o]) { occ[o] = 2; const b6 = o * 6; bb[b6] = x0 + i * V; bb[b6 + 1] = y0 + j * V; bb[b6 + 2] = z0 + k * V; bb[b6 + 3] = bb[b6] + V; bb[b6 + 4] = bb[b6 + 1] + V; bb[b6 + 5] = bb[b6 + 2] + V } } }
      // zasypané buňky pryč (pod terénem)
      for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) { const lx = x0 + (i + .5) * V, lz = z0 + (k + .5) * V, gy = G0(ox + lx * c + lz * s, oz - lx * s + lz * c) + .05; for (let j = 0; j < NY; j++) { const o = id(i, j, k); if (occ[o] && bb[o * 6 + 4] < gy) occ[o] = 0 } }
      // slučování: x, pak z, pak y
      const used = new Uint8Array(NC), free = (i, j, k) => { const o = id(i, j, k); return occ[o] && !used[o] };
      for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { if (!free(i, j, k)) continue; let i2 = i, k2 = k, j2 = j;
        while (i2 + 1 < NX && free(i2 + 1, j, k)) i2++;
        z: while (k2 + 1 < NZ) { for (let a = i; a <= i2; a++) if (!free(a, j, k2 + 1)) break z; k2++ }
        y: while (j2 + 1 < NY) { for (let b = k; b <= k2; b++) for (let a = i; a <= i2; a++) if (!free(a, j2 + 1, b)) break y; j2++ }
        let b0 = INF, b1 = INF, b2 = INF, b3 = -INF, b4 = -INF, b5 = -INF;
        for (let jj = j; jj <= j2; jj++) for (let kk = k; kk <= k2; kk++) for (let ii = i; ii <= i2; ii++) { const o = id(ii, jj, kk), b6 = o * 6; used[o] = 1; if (bb[b6] < b0) b0 = bb[b6]; if (bb[b6 + 1] < b1) b1 = bb[b6 + 1]; if (bb[b6 + 2] < b2) b2 = bb[b6 + 2]; if (bb[b6 + 3] > b3) b3 = bb[b6 + 3]; if (bb[b6 + 4] > b4) b4 = bb[b6 + 4]; if (bb[b6 + 5] > b5) b5 = bb[b6 + 5] }
        const hx = Math.max(.15, (b3 - b0) / 2), hy = Math.max(.15, (b4 - b1) / 2), hz = Math.max(.15, (b5 - b2) / 2), lx = (b0 + b3) / 2, lz = (b2 + b5) / 2;
        out.push([ox + lx * c + lz * s, (b1 + b4) / 2, oz - lx * s + lz * c, hx, hy, hz, yaw]) } }
    // vypadlý náklad a kusy konstrukce leží na zemi (natočené jen kolem svislé osy)
    const sce = X.scene; if (sce) for (const I of sce.insts.slice(1)) for (const d of I.D) { if (!debPose(d, 1e4, cxd)) continue; const geoK = I === sce.insts[1] ? .9 : .5; if (d.sy * geoK < .2) continue; out.push([cxd.x, S.Y0 + cxd.y, cxd.z, d.sx * geoK, d.sy * geoK, d.sz * geoK, d.yf]) }
    // kvádry z bazénu (W.boxes je pevný seznam světa) + mřížka 2 m
    const pool = X.pool || (X.pool = []); while (pool.length < out.length) pool.push(box(W, 0, 0, 0)); const gr = new Map();
    for (let i = 0; i < pool.length; i++) { const b = W.boxes[pool[i]]; if (i >= out.length) { b.cy = -999; continue } const o = out[i]; b.hx = o[3]; b.hy = o[4]; b.hz = o[5]; setBox(W, pool[i], o[0], o[1], o[2], o[6]);
      const cc = Math.abs(b.c), ss = Math.abs(b.s), ex = b.hx * cc + b.hz * ss + 1.1, ez = b.hx * ss + b.hz * cc + 1.1;
      for (let gx = Math.floor((o[0] - ex) / 2); gx <= Math.floor((o[0] + ex) / 2); gx++) for (let gz = Math.floor((o[2] - ez) / 2); gz <= Math.floor((o[2] + ez) / 2); gz++) { const key = (gx + 16384) * 32768 + gz + 16384, a = gr.get(key); if (a) a.push(pool[i]); else gr.set(key, [pool[i]]) } }
    X.col = { id: P.id, t0: P.t0, gr, n: out.length, ms: Math.round(performance.now() - t0) }; return X.col }
  function cxDown(P, T, dt, sdt, camp) { const X = PL.cx, B = cxBuild(), sce = X.scene, W = S.W, Y0 = S.Y0, tau = T - P.tI;
    // kdo přijde pozdě: kouř se „předehřeje“, aby sloup stál hned
    if (!X.warm) { X.warm = true; if (tau > 25) { const n = Math.min(160, Math.round(Math.min(tau, 60) / .25)); for (let i = 0; i < n; i++) { cxFires(P, T - (n - i) * .25, .25, true); psStep(X.smoke, .25, 2.2, -1.1, false); psStep(X.fire, .25, 2.2, -1.1, false) } } }
    const b = cxBody(P, T, cxb), M = bodyMat(b, cxM4); B.parts[0].matrix.copy(M); B.parts[0].matrixWorldNeedsUpdate = true; B.parts[0].visible = true;
    for (let i = 1; i < B.parts.length; i++) { const c = CXP[i], pt = B.parts[i], ctr = pt.userData.ctr; pt.visible = true;
      if (tau < c[0]) { cxV.copy(ctr).applyMatrix4(M); cxQ.setFromRotationMatrix(M); pt.matrix.compose(cxV, cxQ, cxS1) }
      else { const bd = cxBody(P, P.tI + c[0], cxd), Md = bodyMat(bd, new THREE.Matrix4()), p0 = ctr.clone().applyMatrix4(Md), q0 = new THREE.Quaternion().setFromRotationMatrix(Md), u = clamp((tau - c[0]) / c[1], 0, 1), e = 1 - (1 - u) * (1 - u), R = P.pr[i];
        cxV.lerpVectors(p0, R.p, e); cxV.y += c[2] * Math.abs(Math.sin(PI * (i === 1 ? 1 : 2) * u)) * (1 - u); cxQ.copy(q0).slerp(R.q, sm(u)); cxV2.set(c[4] === 'z' ? 0 : 1, 0, c[4] === 'z' ? 1 : 0); cxQd.setFromAxisAngle(cxV2, 2 * PI * c[3] * (1 - sm(u))); cxQ.multiply(cxQd); pt.matrix.compose(cxV, cxQ, cxS1) }
      pt.matrixWorldNeedsUpdate = true }
    // brázda se odkrývá za trupem a za utrženým křídlem, černý pruh po palivu, spáleniště, hromady hlíny
    sce.fur.visible = tau > .05; sce.fur.geometry.setDrawRange(0, Math.round(60 * b.u) * 24); const uw = clamp((tau - CXP[1][0]) / CXP[1][1], 0, 1); sce.fw.visible = uw > 0; sce.fw.geometry.setDrawRange(0, Math.round(20 * sm(uw)) * 24);
    sce.so.visible = tau > 2.5; sce.so.geometry.setDrawRange(0, Math.round(32 * clamp((tau - 2.5) / 4, 0, 1)) * 24);
    for (let i = 0; i < sce.sc.length; i++) sce.sc[i].visible = i < 2 ? tau > 2 : T > sce.gf[i - 2].t; for (const o of sce.objs) if (o.userData.mound) o.visible = tau > CXK.SL - 1.2;
    // trosky (plechy, kusy konstrukce, náklad)
    if (tau < 30 || !X.debDone) { const m = new THREE.Matrix4(); for (const I of sce.insts) { I.m.visible = true; for (let i = 0; i < I.D.length; i++) { const d = I.D[i]; if (!debPose(d, tau - d.tl, cxd)) m.makeScale(0, 0, 0); else { if (cxd.ang < 0) { cxE.set(0, d.yf, 0); cxQ.setFromEuler(cxE) } else cxQ.setFromAxisAngle(d.ax, cxd.ang); cxV.set(cxd.x, Y0 + cxd.y, cxd.z); cxV2.set(d.sx, d.sy, d.sz); m.compose(cxV, cxQ, cxV2) } I.m.setMatrixAt(i, m) }
        I.m.instanceMatrix.needsUpdate = true } X.debDone = tau >= 30 } else for (const I of sce.insts) I.m.visible = true
    // kolize: trup, křídlo, motory (od zastavení)
    CXC.on = tau > CXK.SL - 1.2;
    if (tau > CXK.SL) { const cl = X.col && X.col.id === P.id && X.col.t0 === P.t0 ? X.col : cxCol(P); S.dyn.push({ x: b.x, z: b.z, r: 400, gr: cl.gr }) }
    cxFires(P, T, sdt, false) }
  // ohně: dopad, utržení křídla, výbuch paliva, prach ze smyku, pak hořící vrak a sloup kouře (slábne)
  function cxFires(P, T, sdt, warm) { const X = PL.cx, B = cxBuild(), tau = T - P.tI, A = X.emA, Y0 = S.Y0, F = X.fire, Sm = X.smoke, rn = Math.random;
    const b = cxBody(P, T, cxd), cs = Math.cos(b.yaw), sn = Math.sin(b.yaw), wpt = (lx, ly, lz) => [b.x + cs * lx + sn * lz, Y0 + b.y + ly, b.z - sn * lx + cs * lz];
    const burst = (key, at, fn) => { if (!A[key] && tau >= at) { A[key] = 1; if (!warm || tau - at < 20) fn() } };
    burst('imp', 0, () => { for (let i = 0; i < 70; i++) { const p = wpt(10 + rn() * 16, 1 + rn() * 3, (rn() - .5) * 7); emit(F, p[0], p[1], p[2], (rn() - .5) * 14 + cs * 20, 2 + rn() * 9, (rn() - .5) * 14 - sn * 20, 1 + rn() * 1.5, 6, 18 + rn() * 14, 1, FC.y, FC.r, 3, .9) }
      for (let i = 0; i < 70; i++) { const p = wpt(rn() * 26, .5, (rn() - .5) * 12); emit(Sm, p[0], p[1], p[2], (rn() - .5) * 10 + cs * 14, 2 + rn() * 6, (rn() - .5) * 10 - sn * 14, 6 + rn() * 6, 6, 30 + rn() * 16, .8, FC.u, FC.u2, .3, .6) } });
    burst('wing', CXP[1][0], () => { const p = wpt(0, 6.5, -6); for (let i = 0; i < 40; i++) emit(F, p[0] + (rn() - .5) * 8, p[1], p[2] + (rn() - .5) * 8, (rn() - .5) * 16, 3 + rn() * 10, (rn() - .5) * 16, 1 + rn(), 6, 16 + rn() * 10, 1, FC.y, FC.r, 3, .8) });
    burst('boom', 1.4, () => { const p = P.pr[1].p, q = wpt(-4, 6, -8); for (let i = 0; i < 110; i++) { const f = rn(), x = q[0] + (p.x - q[0]) * f, z = q[2] + (p.z - q[2]) * f; emit(F, x + (rn() - .5) * 14, Y0 + b.y + 2 + rn() * 8, z + (rn() - .5) * 14, (rn() - .5) * 22, 6 + rn() * 18, (rn() - .5) * 22, 1.4 + rn() * 2, 10, 32 + rn() * 22, 1, FC.y, FC.r, 5, .7) }
      for (let i = 0; i < 60; i++) emit(Sm, q[0] + (rn() - .5) * 20, Y0 + b.y + 8 + rn() * 10, q[2] + (rn() - .5) * 20, (rn() - .5) * 8, 8 + rn() * 8, (rn() - .5) * 8, 16 + rn() * 10, 12, 50 + rn() * 20, .85, FC.d, FC.s, 1.2, .3) });
    if (tau < CXK.SL) { const n = Math.round(70 * sdt * (1 - b.u)); for (let i = 0; i < n; i++) { const p = wpt(-14 + rn() * 30, .4, (rn() - .5) * 8); emit(Sm, p[0], p[1], p[2], (rn() - .5) * 6, 1 + rn() * 3, (rn() - .5) * 6, 5 + rn() * 5, 4, 22 + rn() * 10, .7, FC.u, FC.u2, .2, .8);
        if (rn() < .5) emit(F, p[0], p[1] + .3, p[2], (rn() - .5) * 12 + cs * 10, 1 + rn() * 4, (rn() - .5) * 12 - sn * 10, .25 + rn() * .3, .6, 1.2, 1, FC.y, FC.o, -6, .2) } }
    // dodatečné výbuchy
    const sce = X.scene; if (sce) { for (let j = 0; j < sce.sx.length; j++) { const e = sce.sx[j]; burst('sx' + j, e.t - P.tI, () => { const q = e.i ? P.pr[e.i].p : null, p = q ? [q.x + e.lx * .3, q.y + 1, q.z + e.lx * .3] : wpt(-2 + e.lx, 5, -5);
        for (let i = 0; i < 26; i++) emit(F, p[0] + (rn() - .5) * 7, p[1] + rn() * 2, p[2] + (rn() - .5) * 7, (rn() - .5) * 16, 4 + rn() * 12, (rn() - .5) * 16, .7 + rn() * 1.1, 4, 11 + rn() * 7, .75, i % 3 ? FC.o : FC.y, FC.r, 4, .8);
        for (let i = 0; i < 14; i++) emit(Sm, p[0] + (rn() - .5) * 6, p[1] + 3, p[2] + (rn() - .5) * 6, (rn() - .5) * 5, 6 + rn() * 6, (rn() - .5) * 5, 14 + rn() * 8, 8, 34 + rn() * 14, .8, FC.d, FC.s, .8, .3) }) }
      // rozlité palivo hoří v trávě podél smyku
      for (const g of sce.gf) { const tg = T - g.t; if (tg < 0 || tg > g.d) continue; const k = Math.min(1, tg / 2) * (1 - tg / g.d), rf = 9 * k * g.f * sdt * (MOBL ? .6 : 1), rs = 1.1 * k * sdt * SMK;
        for (let i = 0, n = Math.floor(rf) + (rn() < rf % 1 ? 1 : 0); i < n; i++) emit(F, g.x + (rn() - .5) * 3 * g.f, g.y + .2, g.z + (rn() - .5) * 3 * g.f, (rn() - .5) * .8, 1.6 + rn() * 2.4, (rn() - .5) * .8, .5 + rn() * .6, 1.2, 3 + rn() * 2.5 * g.f, .5, FC.y, FC.r, 2, .4);
        for (let i = 0, n = Math.floor(rs) + (rn() < rs % 1 ? 1 : 0); i < n; i++) emit(Sm, g.x, g.y + 2, g.z, (rn() - .5), 3 + rn() * 2, (rn() - .5), 18 + rn() * 8, 3, 16 + rn() * 10, .55, FC.d, FC.g, .3, .08) } }
    // stálé ohně: kořen levého křídla na trupu, utržené křídlo, motor 3, příď; síla klesá od ~4 min
    const k = tau < 2 ? 0 : tau < 240 ? 1 : tau < 900 ? 1 - .65 * (tau - 240) / 660 : .35 - .2 * clamp((tau - 900) / 600, 0, 1);
    if (k <= 0) return; const R1 = P.pr[1], wl = [];
    { const m = new THREE.Matrix4().compose(R1.p, R1.q, cxS1); for (const z of [-4, 2, 7]) wl.push(cxV2.set(0, .5, z).applyMatrix4(m).clone()) }
    const pts = [[wpt(0, 6.8, -3.6), 1, 1.4], [[wl[0].x, wl[0].y, wl[0].z], 1, 1], [[wl[1].x, wl[1].y, wl[1].z], .8, .6], [[wl[2].x, wl[2].y, wl[2].z], .6, .4], [wpt(-1, 4.6, 8.6), .5, .5], [wpt(18, 2.6, 0), .45, .4]];
    for (const [p, f, sm2] of pts) { const rf = 22 * k * f * sdt * (MOBL ? .6 : 1), rs = (5 * k + 1) * sm2 * sdt * SMK;
      for (let i = 0, n = Math.floor(rf) + (rn() < rf % 1 ? 1 : 0); i < n; i++) emit(F, p[0] + (rn() - .5) * 4 * f, p[1] + rn() * 1.5, p[2] + (rn() - .5) * 4 * f, (rn() - .5) * 1.5, 2.5 + rn() * 3.5, (rn() - .5) * 1.5, .7 + rn() * .9, 2 * f + 1, (5 + rn() * 4) * f + 1.5, .55, FC.y, FC.r, 2.5, .4);
      for (let i = 0, n = Math.floor(rs) + (rn() < rs % 1 ? 1 : 0); i < n; i++) emit(Sm, p[0] + (rn() - .5) * 3, p[1] + 3, p[2] + (rn() - .5) * 3, (rn() - .5) * 1.2, 5 + rn() * 3, (rn() - .5) * 1.2, 40 + rn() * 16, 7, 55 + rn() * 30, .8, FC.d, FC.g, .45, .04) } }
  // zvuk havárie: dopad se smykem, výbuch paliva (oba se zpožděním podle vzdálenosti), hořící vrak (smyčka, slyšet jen v okolí); vzorky ze sady c17x, jinak vyrobené tady
  const CXA = { st: 0, done: new Set(), pid: null }, CXSK = { crash: 1.35, boom: 1.45, fire: 1 }, CXSD = { crash: 10, boom: 6 }, cxq = {};
  function cxaInit() { if (CXA.st) return CXA.st > 0; if (typeof AU === 'undefined' || !AU || !AU.ac || !AU.mg) return false; const ac = AU.ac;
    try { const bus = ac.createGain(); bus.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000; const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
      bus.connect(lp); if (pan) { lp.connect(pan); pan.connect(AU.mg) } else lp.connect(AU.mg); Object.assign(CXA, { ac, bus, lp, pan, B: {}, L: null, Lg: null }); CXA.st = 1;
      const gen = cxSynth(ac), keys = ['fire', 'crash', 'boom']; let i = 0;
      const step = () => { if (i >= keys.length) return; const k = keys[i++]; try { if (!CXA.B[k]) { const b = gen[k](); CXA.B[k] = { b, n: nrm(b), smp: 0 }; if (k === 'fire') cxaLoop() } } catch (e) { } setTimeout(step, 40) }; setTimeout(step, 0);
      if (typeof smpInfo === 'function' && typeof smpBuf === 'function') smpInfo().then(info => { const it = info && info.sets && info.sets.c17x; if (!it) return;
        for (const q of it) smpBuf(ac, q.id).then(b => { if (!b) return; CXA.B[q.k] = { b, n: nrm(b) * (q.g || 1), smp: 1 }; if (q.k === 'fire') cxaLoop() }) }).catch(() => { });
      return true } catch (e) { CXA.st = -1; return false } }
  function cxaLoop() { const ac = CXA.ac, B = CXA.B.fire; if (!B) return; const src = ac.createBufferSource(); src.buffer = B.b; src.loop = true; const g = ac.createGain(); g.gain.value = 0; src.connect(g); g.connect(CXA.bus); src.start(ac.currentTime, Math.random() * B.b.duration * .9);
    if (CXA.L) try { CXA.Lg.gain.setTargetAtTime(0, ac.currentTime, .1); CXA.L.stop(ac.currentTime + .6) } catch (e) { } CXA.L = src; CXA.Lg = g }
  function cxaShot(k, off, gm) { const ac = CXA.ac, B = CXA.B[k]; if (!B || off >= B.b.duration - .3) return; const src = ac.createBufferSource(); src.buffer = B.b; const g = ac.createGain(); g.gain.value = B.n * CXSK[k] * (gm || 1); src.connect(g); g.connect(CXA.bus); src.start(ac.currentTime, Math.max(0, off)) }
  function cxSnd(T, P, camp, dt) { if (!P || !camp || T < P.tI - 1 || T > P.tEnd) { if (CXA.st > 0) try { CXA.bus.gain.setTargetAtTime(0, CXA.ac.currentTime, .2) } catch (e) { } return } if (!cxaInit()) return;
    const ac = CXA.ac, t = ac.currentTime, pid = P.id + ':' + P.t0; if (CXA.pid !== pid) { CXA.pid = pid; CXA.done.clear() }
    const b = cxBody(P, clamp(T, P.tI, P.tRest), cxq), d = Math.hypot(b.x - camp.x, S.Y0 + b.y + 3 - camp.y, b.z - camp.z), dl = d / CS, tc = T - dl;
    const fire = (key, at, k, g, tcc) => { const t2 = tcc != null ? tcc : tc; if (CXA.done.has(key) || t2 < at || t2 > at + CXSD[k] - 1) return; CXA.done.add(key); cxaShot(k, t2 - at, g) }; fire('crash', P.tI, 'crash'); fire('boom', P.tBoom, 'boom');
    const sce = PL.cx && PL.cx.scene; if (sce && sce.sx) for (let j = 0; j < sce.sx.length; j++) { const e = sce.sx[j], q = e.i ? P.pr[e.i].p : b, dd = Math.hypot(q.x - camp.x, q.z - camp.z); fire('sx' + j, e.t, 'boom', .45, T - dd / CS) }
    const tau = tc - P.tI, kf = tau < 2 ? 0 : tau < 240 ? 1 : tau < 900 ? 1 - .65 * (tau - 240) / 660 : .3, muted = (typeof AU !== 'undefined' && AU.muted) || (typeof paused !== 'undefined' && paused), DN = 900;
    try { if (CXA.Lg && CXA.B.fire) CXA.Lg.gain.setTargetAtTime(kf * Math.exp(-d / 260) * CXA.B.fire.n * CXSK.fire, t, .3);
      CXA.bus.gain.setTargetAtTime(muted ? 0 : clamp(1.6 * Math.pow(DN / (d + DN), 1.2), 0, 1.6), t, .1); CXA.lp.frequency.setTargetAtTime(300 + 15000 * Math.exp(-d / 700), t, .1);
      if (CXA.pan) { const fx = Math.sin(camYaw()), fz = Math.cos(camYaw()), rx = b.x - camp.x, rz = b.z - camp.z, rl = Math.hypot(rx, rz) || 1; CXA.pan.pan.setTargetAtTime(clamp(-(rx * fz - rz * fx) / rl * .6, -.6, .6), t, .1) } } catch (e) { } }
  function cxSynth(ac) { const sr = ac.sampleRate, TAU = 2 * PI; let seed = 0x1b873593; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296 * 2 - 1 }, co = f => 1 - Math.exp(-TAU * f / sr);
    function mk(sec, loop, fn) { const N = Math.round(sec * sr), F = loop ? Math.round(.25 * sr) : 0, x = new Float32Array(N + F); fn(x, N + F); if (loop) for (let i = 0; i < F; i++) { const w = i / F; x[i] = x[i] * w + x[N + i] * (1 - w) } const b = ac.createBuffer(1, N, sr); b.getChannelData(0).set(x.subarray(0, N)); return b }
    const O = {};
    // dopad a smyk: rána, dunění, skřípění a drcení plechu, nárazy trosek, sténání konstrukce
    O.crash = () => mk(10, 0, (x, n) => { let l1 = 0, l2 = 0, l3 = 0, l4 = 0, h1 = 0, env = 0, et = 0, gp = 0, hit = 0; const a1 = co(400), a2 = co(80), a3 = co(2600), a4 = co(700), ah = co(5200);
      for (let i = 0; i < n; i++) { const t = i / sr, r = rnd(); l1 += a1 * (r - l1); l2 += a2 * (r - l2); l3 += a3 * (r - l3); l4 += a4 * (r - l4); h1 += ah * (r - h1);
        if (t > et) { et = t + .03 + Math.random() * .12; env = .4 + Math.random() * .6 } const sl = t < 6.5 ? 1 - t / 7.5 : Math.max(0, .13 - (t - 6.5) * .05);
        const imp = Math.min(1, t / .01) * Math.exp(-t / .5), th = Math.exp(-t / .6) * Math.sin(TAU * 32 * t), scr = sl * env * ((l3 - l4) * 2.4 + (h1 - l3) * .9), rum = sl * l2 * 4;
        if (t < 4.5 && Math.random() < .0009) hit = 1; hit *= .9993; gp += TAU * (150 + 40 * Math.sin(t * .9)) / sr; const gr = t > 2 && t < 9.5 ? .12 * Math.sin(gp) * Math.max(0, Math.sin(t * 1.3)) * (1 - t / 10) : 0;
        x[i] = 9 * imp * l1 + 1.6 * th + scr + rum + 3 * hit * (l4 - l2) + gr } });
    // výbuch paliva: ohnivá koule, hluboká rána, dlouhé dunění a praskání
    O.boom = () => mk(6, 0, (x, n) => { let l1 = 0, l2 = 0, l3 = 0, c = 0; const a1 = co(260), a2 = co(50), a3 = co(1800); for (let i = 0; i < n; i++) { const t = i / sr, r = rnd(); l1 += a1 * (r - l1); l2 += a2 * (r - l2); if (Math.random() > .9985 - .001 * Math.exp(-t)) c = rnd(); c *= .99; l3 += a3 * (c - l3);
      const at = Math.min(1, t / .015); x[i] = 10 * at * Math.exp(-t / .8) * l1 + 9 * at * Math.exp(-t / 2.4) * l2 + 1.4 * Math.exp(-t / 2) * l3 + 1.2 * Math.exp(-t / .4) * Math.sin(TAU * 38 * t) } });
    // hořící vrak: hukot plamenů a praskání
    O.fire = () => mk(4, 1, (x, n) => { let l1 = 0, l2 = 0, c = 0, cl = 0; const a1 = co(320), a2 = co(60), a3 = co(3000); for (let i = 0; i < n; i++) { const t = i / sr, r = rnd(); l1 += a1 * (r - l1); l2 += a2 * (r - l2); if (Math.random() > .9992) c = rnd() * 2; c *= .97; cl += a3 * (c - cl);
      x[i] = (2.2 * l1 + 4 * l2) * (.8 + .2 * Math.sin(TAU * .5 * t)) + 1.2 * cl } });
    return O }

  // SR-71 test: posune hodiny tak, aby od začátku akce uběhlo e sekund (když žádná akce neběží, založí zkušební)
  function srAt(e) { if (!SRE.ev) { SRE.ev = { id: 'test', t0: now() - e, by: 'test' }; SRE.plan = null } else S.off += SRE.ev.t0 + e - now() }
  function srInfo() { const P = srPlan(), T = now(); if (!P) return null; const st = srState(T, {}); return { t: T, t0: P.t0, e: T - P.t0, ph: st.ph, tRel: P.tRel, tAir: P.tAir, tTD: P.tTD, tApp: P.tApp, tBackEnd: P.tBackEnd, tEnd: P.tEnd, eL: P.eL, eR: P.eR, wait: P.tRel - P.t0 - 720 } }
  function info() { const t = cyc(), T = now(); return { tau: +t.toFixed(1), c17: { arrT: PL.c17 && +PL.c17.arr.T.toFixed(1), depT: PL.c17 && +PL.c17.dep.T.toFixed(1), st: PL.c17 && c17State(T, {}).ev }, jet: { T: PL.jet && +PL.jet.path.T.toFixed(1), tOut: PL.jet && PL.jet.tOut, tIn: PL.jet && PL.jet.tIn, st: PL.jet && jetState(T, {}).ev }, sr: srInfo(), sched: SCHED } }
  // havárie C-17 test: hodiny tak, aby od začátku uběhlo e sekund (bez akce založí zkušební se seedem)
  function cxAt(e, seed) { if (!CXE.ev || seed != null) { CXE.ev = { id: 'test', t0: now() - e, seed: (seed != null ? seed : 12345) >>> 0, win: null }; CXE.plan = null } else S.off += CXE.ev.t0 + e - now() }
  return { init, tick, at, info, mkPath, routes, srBuild, PL, S, SCHED, SRE, SRA, CXE, cxEv, cxPlan, cxInfo, cxAt, cxSite, srEv, srPlan, srAt, srInfo, now, c17State: t => c17State(t, {}), jetState: t => jetState(t, {}), srState: t => srState(t, {}) };
})();
