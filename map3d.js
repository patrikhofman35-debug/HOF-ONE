// HOF-ONE – 3D náhled okolí v editoru mapy Broumova (three.js r128, načte se až při otevření).
// Ukáže terén (i upravený štětcem a namalovaný povrch), silnice a polní cesty s výškovým profilem, mosty i nadjezdy s náběhy,
// domy (i z předloh), parkoviště, ploty, brody, řeku a stromy – bez ukládání, výška silnic se spočítá jen v okolí (MAPB.preview).
(function () {
  'use strict';
  const MB = window.MAPB, PI = Math.PI;
  const sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t) };
  let V = null, IMG = null;

  // ---------------------------------------------------------------- okno náhledu
  function ui() {
    if (V) return V;
    const st = document.createElement('style'); st.textContent = `#v3d{position:fixed;inset:0;z-index:40;background:#0e1114;display:none}#v3d canvas{display:block;width:100%;height:100%;touch-action:none}
      body.v3on #v3d{display:block}#v3d .v3b{position:absolute;left:10px;top:calc(10px + env(safe-area-inset-top,0px));display:flex;gap:8px;flex-wrap:wrap;align-items:center;right:10px;pointer-events:none}
      #v3d .v3b button{pointer-events:auto;background:rgba(11,13,16,.86);border:1px solid #323844;color:#e8ebef;border-radius:12px;padding:9px 14px;font:15px system-ui;cursor:pointer}
      #v3d .v3b button.pri{background:#27e0d0;color:#071a18;border-color:#27e0d0;font-weight:600}
      #v3d .v3h{position:absolute;left:50%;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:rgba(11,13,16,.8);border:1px solid #323844;border-radius:10px;padding:6px 12px;color:#9aa3ad;font:12.5px system-ui;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis}`;
    document.head.appendChild(st);
    const w = document.createElement('div'); w.id = 'v3d'; w.innerHTML = `<canvas></canvas><div class="v3b"><button class="pri" id="v3x">✕ Zavřít 3D</button><button id="v3r">↻ Obnovit podle mapy</button><button id="v3t">☀ Den</button></div><div class="v3h" id="v3h"></div>`;
    document.body.appendChild(w);
    const cv = w.querySelector('canvas'), rd = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    rd.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); rd.outputEncoding = THREE.sRGBEncoding; rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFSoftShadowMap;
    V = { w, cv, rd, sc: null, cam: new THREE.PerspectiveCamera(50, 1, .5, 4000), tg: new THREE.Vector3(), yaw: .7, pit: .62, dist: 160, rq: 0, night: false };
    const ph = matchMedia('(pointer:coarse)').matches;
    w.querySelector('#v3h').textContent = ph ? 'Jedním prstem otáčíš · dvěma prsty přibližuješ a posouváš' : 'Tažení otáčí · pravé tlačítko nebo Shift posouvá · kolečko přibližuje';
    w.querySelector('#v3x').onclick = close;
    w.querySelector('#v3t').onclick = () => { V.night = !V.night; w.querySelector('#v3t').textContent = V.night ? '🌙 Večer' : '☀ Den'; light(); req() };
    window.addEventListener('resize', () => { if (document.body.classList.contains('v3on')) { size(); req() } });
    window.addEventListener('keydown', e => { if (document.body.classList.contains('v3on') && e.key === 'Escape') close() });
    // ovládání: orbit kolem cíle
    const P = new Map(); let g0 = null;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId) } catch (er) { } P.set(e.pointerId, [e.clientX, e.clientY]); g0 = snap(e) });
    const snap = e => { const L = [...P.values()]; if (L.length >= 2) { const [a, b] = L; return { two: true, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dist: V.dist, tg: V.tg.clone(), yaw: V.yaw } } const a = L[0] || [e.clientX, e.clientY]; return { two: false, x: a[0], y: a[1], yaw: V.yaw, pit: V.pit, tg: V.tg.clone(), pan: e && (e.button === 2 || e.shiftKey) } };
    cv.addEventListener('pointermove', e => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]); const L = [...P.values()];
      if (L.length >= 2 && g0 && g0.two) { const [a, b] = L, d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; V.dist = clampD(g0.dist * g0.d / d); panBy(g0.tg, m[0] - g0.m[0], m[1] - g0.m[1]); req(); return }
      if (L.length >= 2) { g0 = snap(e); return } if (!g0 || g0.two) { g0 = snap(e); return }
      const dx = e.clientX - g0.x, dy = e.clientY - g0.y;
      if (g0.pan) panBy(g0.tg, dx, dy); else { V.yaw = g0.yaw - dx * .006; V.pit = Math.max(.06, Math.min(1.5, g0.pit + dy * .005)) } req() });
    const up = e => { P.delete(e.pointerId); g0 = P.size ? snap(e) : null };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); V.dist = clampD(V.dist * Math.exp(e.deltaY * .0012)); req() }, { passive: false });
    return V;
  }
  const clampD = d => Math.max(6, Math.min(V.R * 2.6, d));
  function panBy(t0, dx, dy) { const k = V.dist / 650, cy = Math.cos(V.yaw), sy = Math.sin(V.yaw), lim = V.R * .9;   // (tažení vpravo / dolů posune obraz s prstem)
    V.tg.x = Math.max(-lim, Math.min(lim, t0.x - (cy * dx + sy * dy) * k)); V.tg.z = Math.max(-lim, Math.min(lim, t0.z + (sy * dx - cy * dy) * k)); V.tg.y = V.hAt ? V.hAt(V.tg.x, V.tg.z) + 1 : t0.y }
  function size() { const w = V.w.clientWidth, h = V.w.clientHeight; V.rd.setSize(w, h, false); V.cam.aspect = w / Math.max(1, h); V.cam.updateProjectionMatrix() }
  function req() { if (V.rq) return; V.rq = requestAnimationFrame(() => { V.rq = 0; frame() }) }
  function frame() { if (!V.sc) return; const c = Math.cos(V.pit), s = Math.sin(V.pit); V.cam.position.set(V.tg.x + Math.sin(V.yaw) * c * V.dist, V.tg.y + s * V.dist, V.tg.z + Math.cos(V.yaw) * c * V.dist); V.cam.lookAt(V.tg); V.rd.render(V.sc, V.cam) }
  function light() { if (!V.L) return; const n = V.night; V.L.hemi.intensity = n ? .3 : .6; V.L.sun.intensity = n ? .22 : 1.25; V.L.sun.color.setHex(n ? 0x9fb4ff : 0xfff1dc); V.sc.background.setHex(n ? 0x1a2234 : 0xa9cbe8); V.sc.fog.color.setHex(n ? 0x1a2234 : 0xa9cbe8); for (const m of V.L.lamps || []) m.emissiveIntensity = n ? 1.6 : 0 }
  function close() { document.body.classList.remove('v3on'); if (V && V.sc) dispose(V.sc); if (V) V.sc = null }
  function dispose(o) { o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) { const L = Array.isArray(q.material) ? q.material : [q.material]; for (const m of L) { if (m.map) m.map.dispose(); m.dispose() } } }) }

  // ---------------------------------------------------------------- stavba scény
  function imgData(img) { if (IMG && IMG.src === img.src) return IMG; const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d'); g.drawImage(img, 0, 0); IMG = { src: img.src, w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; return IMG }
  function open(S, c, U) {
    const ui0 = ui(); ui0.R = U.R || 220; document.body.classList.add('v3on'); size();
    const go = () => { try { build(S, c, U); size(); req(); U.toast('🧊 3D náhled ' + Math.round(2 * V.R) + ' × ' + Math.round(2 * V.R) + ' m kolem středu', 2600) } catch (e) { console.error(e); U.toast('3D náhled selhal: ' + e.message, 6000); close() } };
    V.w.querySelector('#v3r').onclick = async () => { U.busy('Přepočítávám 3D náhled…'); await U.tick(); go(); U.busy(null) };
    go();
  }
  function build(S, c, U) {
    if (V.sc) dispose(V.sc);
    const D = S.D, E = S.E, R = V.R, cx = c[0], cz = c[1], hs = MB.terrain(D), y0 = hs(cx, cz), AR = [cx - R - 90, cz - R - 90, cx + R + 90, cz + R + 90], inR = (x, z, m) => Math.abs(x - cx) < R + (m || 0) && Math.abs(z - cz) < R + (m || 0);
    const pv = MB.preview(D, E, AR), sc = new THREE.Scene(); V.sc = sc; sc.background = new THREE.Color(0xa9cbe8); sc.fog = new THREE.Fog(0xa9cbe8, R * 1.6, R * 4.2);
    const X = x => x - cx, Z = z => z - cz, Yh = y => y - y0;
    const hemi = new THREE.HemisphereLight(0xdfeaff, 0x56603e, .6), sun = new THREE.DirectionalLight(0xfff1dc, 1.25); sun.position.set(-R * .6, R * 1.1, -R * .4); sun.castShadow = true; const sh = sun.shadow; sh.mapSize.set(2048, 2048); sh.camera.left = sh.camera.bottom = -R; sh.camera.right = sh.camera.top = R; sh.camera.near = 10; sh.camera.far = R * 4; sh.bias = -.0008; sc.add(hemi, sun, sun.target);
    V.L = { hemi, sun, lamps: [] };
    const M = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
    const col = new THREE.Color(), lin = h => { col.setHex(h).convertSRGBToLinear(); return [col.r, col.g, col.b] };
    // --- cesty: úseky s výškou profilu (dorovnání terénu, kreslení, mezery v plotech)
    const SEG = [], SH = new Map(), sk = (a, b) => a * 65536 + b, CS = 12;
    const BRall = pv.BRr.concat(pv.BRm).map(b => { const L = Math.hypot(b[3] - b[0], b[4] - b[1]) || 1; return { b, ax: b[0], az: b[1], ux: (b[3] - b[0]) / L, uz: (b[4] - b[1]) / L, L, hw: b[6] / 2 + 1 } });
    const onBr = (x, z, tx, tz) => { const l = Math.hypot(tx, tz) || 1; for (const q of BRall) { const dx = x - q.ax, dz = z - q.az, t = dx * q.ux + dz * q.uz; if (t < 1 || t > q.L - 1) continue; if (Math.abs(-dx * q.uz + dz * q.ux) >= q.hw) continue; if (Math.abs((tx * q.ux + tz * q.uz) / l) < .7) continue; return true } return false };
    pv.items.forEach((it, ii) => { const o = pv.off[ii], P = it.P; for (let i = 0; i < P.length - 1; i++) { const ax = P[i][0], az = P[i][1], bx = P[i + 1][0], bz = P[i + 1][1]; if (!inR((ax + bx) / 2, (az + bz) / 2, 30)) continue;
      const s = { ax, az, bx, bz, ay: pv.Y[o + i], by: pv.Y[o + i + 1], hw: Math.max(it.hw(i), it.hw(i + 1)), br: onBr((ax + bx) / 2, (az + bz) / 2, bx - ax, bz - az), farm: !!(it.farm || it.gar) }; SEG.push(s);
      for (let u = Math.floor((Math.min(ax, bx) - 14) / CS); u <= Math.floor((Math.max(ax, bx) + 14) / CS); u++)for (let v = Math.floor((Math.min(az, bz) - 14) / CS); v <= Math.floor((Math.max(az, bz) + 14) / CS); v++) { const k = sk(u + 32768, v + 32768); let l = SH.get(k); if (!l) SH.set(k, l = []); l.push(s) } } });
    const segQ = (x, z, s) => { const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1e-9; let t = ((x - s.ax) * dx + (z - s.az) * dz) / L2; const ov = t < 0 ? -t : t > 1 ? t - 1 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return [Math.hypot(s.ax + dx * t - x, s.az + dz * t - z), t, ov * Math.sqrt(L2)] };
    const nearSeg = (x, z) => SH.get(sk(Math.floor(x / CS) + 32768, Math.floor(z / CS) + 32768)) || [];
    const onRoad = (x, z, m) => { for (const s of nearSeg(x, z)) if (!s.br && segQ(x, z, s)[0] < s.hw + (m || 0)) return true; return false };
    // --- terén: mřížka 3 m, dorovnaný k cestám, parkoviště v rovině, brody propadlé; barvy z podkladu a namalovaného povrchu
    const st = S.ph ? 4 : 3, n = Math.ceil(2 * R / st) + 1, pos = new Float32Array(n * n * 3), cl = new Float32Array(n * n * 3), idx = [], H = new Float32Array(n * n);
    const im = S.img ? imgData(S.img) : null, T = D.tex || { x0: -1750, x1: 1750, z0: -1300, z1: 1300 }, G = E.pnt, PCOL = MB.PNT.map(q => q && lin(parseInt(q.col.slice(1), 16)));
    const PK = pv.PK.filter(Boolean), FD = E.ford;
    for (let j = 0; j < n; j++)for (let i = 0; i < n; i++) { const x = cx - R + i * st, z = cz - R + j * st, k = j * n + i; let h = hs(x, z), aw = 0, at = 0, wm = 0;
      for (const s of nearSeg(x, z)) { if (s.br) continue; const [d, t, ov] = segQ(x, z, s), R0 = s.hw + (s.farm ? 1.5 : 3), w = (d <= R0 ? 1 : 1 - sm((d - R0) / 5)) * (ov <= 0 ? 1 : 1 - sm(ov / (R0 + 1))); if (w <= 0) continue; at += w * (s.ay + (s.by - s.ay) * t); aw += w; if (w > wm) wm = w }
      if (aw > 0) h = h * (1 - wm) + at / aw * wm;
      for (const p of PK) { const l = MB.parkL(p, x, z), dd = Math.hypot(Math.max(0, Math.abs(l[0]) - p[3] / 2), Math.max(0, Math.abs(l[1]) - p[4] / 2)); if (dd > 8) continue; const w = dd <= 2 ? 1 : 1 - sm((dd - 2) / 6); h += (p[7] + p[8] * (x - p[0]) + p[9] * (z - p[1]) - h) * w }
      let r = .42, g = .5, b = .3; if (im) { const u = Math.max(0, Math.min(im.w - 1, Math.floor((x - T.x0) / (T.x1 - T.x0) * im.w))), v = Math.max(0, Math.min(im.h - 1, Math.floor((z - T.z0) / (T.z1 - T.z0) * im.h))), o = (v * im.w + u) * 4; r = Math.pow(im.d[o] / 255, 2.2); g = Math.pow(im.d[o + 1] / 255, 2.2); b = Math.pow(im.d[o + 2] / 255, 2.2) }
      if (G) { const gi = Math.round((x - G.x0) / G.c), gj = Math.round((z - G.z0) / G.c), pvv = gi >= 0 && gj >= 0 && gi < G.nw && gj < G.nh ? G.a[gj * G.nw + gi] : 0; if (pvv && PCOL[pvv]) { [r, g, b] = PCOL[pvv] } }
      for (const f of FD) { const e = MB.fordE(f, x, z); if (e > 1.8) continue; const rim = sm((1.8 - e) / .8); h -= f[5] * sm((1 - e) / .55) + .1 * rim; r = r * (1 - .7 * rim) + .09 * .7 * rim; g = g * (1 - .7 * rim) + .06 * .7 * rim; b = b * (1 - .7 * rim) + .03 * .7 * rim }
      H[k] = Yh(h); pos[k * 3] = X(x); pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = Z(z); const q = .92; cl[k * 3] = r * q; cl[k * 3 + 1] = g * q; cl[k * 3 + 2] = b * q }
    for (let j = 0; j < n - 1; j++)for (let i = 0; i < n - 1; i++) { const p = j * n + i; idx.push(p, p + n, p + 1, p + 1, p + n, p + n + 1) }
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; sc.add(m) }
    V.hAt = (x, z) => { const i = Math.max(0, Math.min(n - 1, Math.round((x + R) / st))), j = Math.max(0, Math.min(n - 1, Math.round((z + R) / st))); return H[j * n + i] };
    const gy = (x, z) => { const fx = Math.max(0, Math.min(n - 1.001, (x - cx + R) / st)), fz = Math.max(0, Math.min(n - 1.001, (z - cz + R) / st)), i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * n + i; return (H[k] * (1 - tx) + H[k + 1] * tx) * (1 - tz) + (H[k + n] * (1 - tx) + H[k + n + 1] * tx) * tz };
    // --- pásy (silnice, chodníky, cesty): trojúhelníky do jedné geometrie s barvou vrcholů
    const A = { p: [], c: [] }, quad = (a, b, c2, d, co) => { for (const q of [a, b, c2, a, c2, d]) { A.p.push(q[0], q[1], q[2]); A.c.push(co[0], co[1], co[2]) } };
    const ribbon = (P, Y, w0, w1, dy, co) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, nx = -tz, nz = tx;
      const ya = Yh(Y[i]) + dy, yb = Yh(Y[i + 1]) + dy, wa0 = typeof w0 === 'function' ? w0(i) : w0, wb0 = typeof w0 === 'function' ? w0(i + 1) : w0, wa1 = typeof w1 === 'function' ? w1(i) : w1, wb1 = typeof w1 === 'function' ? w1(i + 1) : w1;
      quad([X(a[0] + nx * wa0), ya, Z(a[1] + nz * wa0)], [X(a[0] + nx * wa1), ya, Z(a[1] + nz * wa1)], [X(b[0] + nx * wb1), yb, Z(b[1] + nz * wb1)], [X(b[0] + nx * wb0), yb, Z(b[1] + nz * wb0)], co) } };
    const C1 = lin(0x434448), C3 = lin(0x66625b), CSW = lin(0xa8a59c), CFp = lin(0x8a6a45), CFo = lin(0xa08c68), CL = lin(0xe9e7de);
    pv.items.forEach((it, ii) => { const o = pv.off[ii], P = it.P; if (!P.some(p => inR(p[0], p[1], 20))) return; const Y = P.map((p, i) => pv.Y[o + i]);
      if (it.road) { const r = it.road; ribbon(P, Y, i => -r.HW[i], i => r.HW[i], .07, r.cls === 3 ? C3 : C1);
        if (r.SW.some(v => v > .3)) { ribbon(P, Y, i => r.HW[i], i => r.HW[i] + r.SW[i], .2, CSW); ribbon(P, Y, i => -r.HW[i] - r.SW[i], i => -r.HW[i], .2, CSW) }
        if (r.cls < 3) { let s = 0; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); if ((s / 3 | 0) % 2 === 0) ribbon([P[i], P[i + 1]], [Y[i], Y[i + 1]], -.08, .08, .085, CL); s += l } } }
      else if (it.farm) { const w = it.farm.t === 'o' ? 2.4 : 2, Pr = [], Yr = []; const flush = () => { if (Pr.length > 1) ribbon(Pr, Yr, -w, w, .05, it.farm.t === 'o' ? CFo : CFp); Pr.length = Yr.length = 0 };
        P.forEach((p, i) => { if (FD.some(f => MB.fordE(f, p[0], p[1]) < 1.05)) flush(); else { Pr.push(p); Yr.push(Y[i]) } }); flush() }
      else ribbon(P, Y, -1.6, 1.6, .05, CFp) });
    if (A.p.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.receiveShadow = true; sc.add(m) }
    // --- řeka a rybníky
    { const RV = D.river, p = RV.p, Wp = [], Wc = []; for (let i = 0; i < (p.length >> 1) - 1; i++) { const ax = p[2 * i], az = p[2 * i + 1], bx = p[2 * i + 2], bz = p[2 * i + 3]; if (!inR(ax, az, 40) && !inR(bx, bz, 40)) continue; const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, wa = RV.hw[i] + 1.2, wb = RV.hw[i + 1] + 1.2, ya = Yh(RV.lv[i]) - .05, yb = Yh(RV.lv[i + 1]) - .05;
        for (const q of [[ax + nx * wa, ya, az + nz * wa], [ax - nx * wa, ya, az - nz * wa], [bx - nx * wb, yb, bz - nz * wb], [ax + nx * wa, ya, az + nz * wa], [bx - nx * wb, yb, bz - nz * wb], [bx + nx * wb, yb, bz + nz * wb]]) Wp.push(X(q[0]), q[1], Z(q[2])) }
      if (Wp.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Wp, 3)); g.computeVertexNormals(); sc.add(new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: 0x3a7fa5, shininess: 80, transparent: true, opacity: .88, side: THREE.DoubleSide }))) }
      for (const w of D.w || []) { if (w[0]) continue; const Pp = w[1]; let ok = false; for (let i = 0; i < Pp.length; i += 2)if (inR(Pp[i], Pp[i + 1], 30)) ok = true; if (!ok) continue; const pts = []; for (let i = 0; i < Pp.length; i += 2)pts.push(new THREE.Vector2(X(Pp[i]), -Z(Pp[i + 1]))); try { const g = new THREE.ShapeGeometry(new THREE.Shape(pts)); g.rotateX(-PI / 2); g.translate(0, Yh(w[2][0]) + .1, 0); sc.add(new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: 0x3d7fae, shininess: 80, transparent: true, opacity: .88 }))) } catch (e) { } } }
    // --- brody: kalná voda
    for (const f of FD) { if (!inR(f[0], f[1], 30)) continue; const g = new THREE.CircleGeometry(1, 36), a = g.attributes.position, ca = Math.cos(f[2]), sa = Math.sin(f[2]); for (let i = 0; i < a.count; i++) { const u = a.getX(i) * f[3] / 2 * .86, v = a.getY(i) * f[4] / 2 * .86, x = f[0] + u * ca - v * sa, z = f[1] + u * sa + v * ca; a.setXYZ(i, X(x), Yh(hs(x, z)) - .05, Z(z)) } g.computeVertexNormals(); sc.add(new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: 0x5e4d36, shininess: 60, transparent: true, opacity: .85, side: THREE.DoubleSide }))) }
    // --- parkoviště
    for (const p of PK) { if (!inR(p[0], p[1], 40)) continue; const L = p[3], Wd = p[4], ppm = Math.min(8, 900 / Math.max(L, Wd)), cvs = document.createElement('canvas'); cvs.width = Math.ceil(L * ppm); cvs.height = Math.ceil(Wd * ppm); const g2 = cvs.getContext('2d'); g2.fillStyle = '#3d3e41'; g2.fillRect(0, 0, cvs.width, cvs.height);
      g2.strokeStyle = 'rgba(236,234,226,.92)'; g2.lineWidth = Math.max(1.5, .12 * ppm); const lay = MB.parkLay(p), pp = (x, z) => { const l = MB.parkL(p, x, z); return [(l[0] + L / 2) * ppm, (l[1] + Wd / 2) * ppm] }; for (const q of lay.lines) { const a = pp(q[0], q[1]), b = pp(q[2], q[3]); g2.beginPath(); g2.moveTo(a[0], a[1]); g2.lineTo(b[0], b[1]); g2.stroke() }
      const t = new THREE.CanvasTexture(cvs); t.flipY = false; t.encoding = THREE.sRGBEncoding; const K = MB.parkCorners(p), uv = [[0, 0], [1, 0], [1, 1], [0, 1]], P2 = [], U2 = []; for (const i of [0, 2, 1, 0, 3, 2]) { const k = K[i]; P2.push(X(k[0]), Yh(p[7] + p[8] * (k[0] - p[0]) + p[9] * (k[1] - p[1])) + .05, Z(k[1])); U2.push(...uv[i]) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U2, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; sc.add(m);
      for (const l of lay.lamps) lamp(l[0], l[1]) }
    // --- mosty
    const conc = M(0xa9a59c), rl = M(0x6f767d), stl = M(0x4f6f8a), stone = M(0x8d8275), wood = M(0x6e5034);
    for (const q of BRall) { const b = q.b; if (!inR((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, 40)) continue; const L = q.L + 5, ax = b[0] - q.ux * 2.5, az = b[1] - q.uz * 2.5, sl = (b[5] - b[2]) / q.L, ay = b[2] - sl * 2.5, by = b[5] + sl * 2.5, St = b[9] || 0, Wd = b[6] + 1.8;
      const g = new THREE.Group(), mx = ax + q.ux * L / 2, mz = az + q.uz * L / 2, yt = (ay + by) / 2; g.position.set(X(mx), Yh(yt), Z(mz)); g.rotation.y = -Math.atan2(q.uz, q.ux); g.rotation.z = Math.atan2(by - ay, L); sc.add(g);
      const bx = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o) }, dm = St === 3 ? stone : St === 4 ? wood : conc;
      bx(L, St === 3 ? 1.3 : .9, Wd, 0, St === 3 ? -.67 : -.47, 0, dm);
      for (const s of [-1, 1]) { if (St === 3) bx(L, .95, .5, 0, .42, s * (Wd / 2 - .22), stone); else { bx(L, .08, .08, 0, 1.05, s * (Wd / 2 - .1), St === 4 ? wood : rl); for (let x = -L / 2 + .5; x <= L / 2 - .4; x += 2)bx(.1, 1.1, .1, x, .5, s * (Wd / 2 - .1), St === 4 ? wood : rl) } }
      const bed = b[8] - 2.6, np = L > 45 ? Math.floor(L / 16) : L > 20 ? 2 : L > 11 ? 1 : 0, piers = [];
      const blocked = t => { for (const nn of [-Wd / 2 + .6, 0, Wd / 2 - .6]) for (const a2 of [-1, 0, 1]) { const x = ax + q.ux * (t + a2 * .9) - q.uz * nn, z = az + q.uz * (t + a2 * .9) + q.ux * nn; for (const s2 of nearSeg(x, z)) { if (segQ(x, z, s2)[0] > s2.hw + .4) continue; const dx = s2.bx - s2.ax, dz = s2.bz - s2.az, l = Math.hypot(dx, dz) || 1; if (Math.abs((dx * q.ux + dz * q.uz) / l) < .7) return true } } return false };
      for (let k2 = 1; k2 <= np; k2++) { const t0 = L * k2 / (np + 1); for (const o of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, 8, -8]) { const t = t0 + o; if (t < 3 || t > L - 3 || piers.some(p => Math.abs(p - t) < 4)) continue; if (!blocked(t)) { piers.push(t); break } } }
      for (const t of piers) { const hh = (ay + (by - ay) * t / L) - .9 - bed; if (hh > .5) bx(St === 3 ? 2.2 : 1.2, hh, Wd - 1, t - L / 2, -.9 - hh / 2, 0, St === 4 ? wood : St === 3 ? stone : conc) }
      for (const s of [-1, 1]) { const gyy = hs(mx + q.ux * s * L / 2, mz + q.uz * s * L / 2) - yt, hh = Math.max(1, -gyy + 2.5); bx(1.6, hh, Wd + 1.5, s * (L / 2 - .4), -.9 - hh / 2 + .5, 0, St === 3 ? stone : conc) }
      if (((St === 0 && b[7]) || St === 2) && L > (St === 2 ? 8 : 12)) { const hA = Math.min(St === 2 ? 9 : 7, L * .22); for (const s of [-1, 1]) { const pts = []; for (let k2 = 0; k2 <= 16; k2++) { const t = k2 / 16; pts.push(new THREE.Vector3(-L / 2 + 1 + t * (L - 2), hA * 4 * t * (1 - t) + .2, s * (Wd / 2 + .15))) } const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .32, 6), stl); tb.castShadow = true; g.add(tb) } } }
    // --- domy (stěny, střechy podle typu, doplňky předloh)
    const WAL = { p: [], c: [] }, ROF = { p: [], c: [] }, push = (Acc, geo, co) => { const g = geo.index ? geo.toNonIndexed() : geo, a = g.attributes.position; for (let i = 0; i < a.count; i++) { Acc.p.push(a.getX(i), a.getY(i), a.getZ(i)); Acc.c.push(co[0], co[1], co[2]) } };
    const boxAt = (Acc, x, z, ux, uz, w, d, ya, yb, co) => { const g = new THREE.BoxGeometry(w, yb - ya, d); g.rotateY(-Math.atan2(uz, ux)); g.translate(X(x), Yh((ya + yb) / 2), Z(z)); push(Acc, g, co) };
    const shp = r => { const a = []; for (let i = 0; i < r.length; i += 2)a.push(new THREE.Vector2(X(r[i]), -Z(r[i + 1]))); return a };
    for (const b of E.houses) { const p = b[9]; let ok = false; for (let i = 0; i < p.length; i += 2)if (inR(p[i], p[i + 1], 10)) { ok = true; break } if (!ok) continue;
      const [t, rt, yb0, yt, rh, wc, rc, ins, box] = b; let yb = yb0, gs = 0, gn = 0; for (let i = 0; i < p.length; i += 2) { const g = hs(p[i], p[i + 1]); gs += g; gn++; if (g - .5 < yb) yb = g - .5 } const gm = gs / gn, Wc = lin(wc), Rc = lin(rc);
      let sh; try { sh = new THREE.Shape(shp(p)); for (const hl of b[10] || []) sh.holes.push(new THREE.Path(shp(hl))) } catch (e) { continue }
      try { const g = new THREE.ExtrudeGeometry(sh, { depth: yt - yb, bevelEnabled: false }); g.rotateX(-PI / 2); g.translate(0, Yh(yb), 0); push(WAL, g, Wc) } catch (e) { }
      if (rt === 0 || (rt === 2 && !(rh > 0))) { try { const g = new THREE.ShapeGeometry(sh); g.rotateX(-PI / 2); g.translate(0, Yh(yt) + .02, 0); push(ROF, g, Rc.map(v => v * .9)) } catch (e) { } }
      else if (rt === 2) { try { const g = new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelThickness: rh, bevelSize: ins, bevelOffset: -ins, bevelSegments: 1 }); g.rotateX(-PI / 2); g.translate(0, Yh(yt) - .05, 0); push(ROF, g, Rc) } catch (e) { } }
      else if (rt === 1 && box) { const P4 = [0, 1, 2, 3].map(i => [box[i * 2], box[i * 2 + 1]]); let [Aa, B, Cc, Dd] = P4; if (Math.hypot(B[0] - Aa[0], B[1] - Aa[1]) < Math.hypot(Cc[0] - B[0], Cc[1] - B[1]))[Aa, B, Cc, Dd] = [B, Cc, Dd, Aa];
        const L = Math.hypot(B[0] - Aa[0], B[1] - Aa[1]), Wd = Math.hypot(Dd[0] - Aa[0], Dd[1] - Aa[1]), ux = (B[0] - Aa[0]) / L, uz = (B[1] - Aa[1]) / L, vx = (Dd[0] - Aa[0]) / Wd, vz = (Dd[1] - Aa[1]) / Wd, o = .45, O = [(Aa[0] + Cc[0]) / 2, (Aa[1] + Cc[1]) / 2];
        const rh2 = Math.min(rh + .6, Wd * .45), ye = yt - o * rh2 / (Wd / 2), yr = yt + rh2, pt = (a, bb, y) => [X(O[0] + ux * a + vx * bb), Yh(y), Z(O[1] + uz * a + vz * bb)], tri = (Acc, a, b2, c2, co) => { for (const q of [a, b2, c2]) { Acc.p.push(...q); Acc.c.push(...co) } };
        for (const s of [-1, 1]) { const e0 = pt(-L / 2 - o, s * (Wd / 2 + o), ye), e1 = pt(L / 2 + o, s * (Wd / 2 + o), ye), r1 = pt(L / 2 + o, 0, yr), r0 = pt(-L / 2 - o, 0, yr); tri(ROF, e0, e1, r1, Rc); tri(ROF, e0, r1, r0, Rc) }
        for (const s of [-1, 1]) tri(WAL, pt(s * L / 2, -Wd / 2, yt), pt(s * L / 2, Wd / 2, yt), pt(s * L / 2, 0, yr), Wc);
        if (b[11] === 'dom' || b[11] === 'dvg') boxAt(WAL, O[0] + ux * L * .22 + vx * Wd * .12, O[1] + uz * L * .22 + vz * Wd * .12, ux, uz, .7, .7, yt + rh2 * .4, yr + .9, lin(0x8a4c3a)) }
      if (b[11] && box) preX(b, box, yt, gm, boxAt, lin) }
    for (const [Acc, side] of [[WAL, THREE.DoubleSide], [ROF, THREE.DoubleSide]]) if (Acc.p.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Acc.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Acc.c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side })); m.castShadow = m.receiveShadow = true; sc.add(m) }
    function preX(b, box, y1, gm, boxAt, lin) { const pre = b[11], P4 = [0, 1, 2, 3].map(i => [box[i * 2], box[i * 2 + 1]]); let [Aa, B, Cc, Dd] = P4; if (Math.hypot(B[0] - Aa[0], B[1] - Aa[1]) < Math.hypot(Cc[0] - B[0], Cc[1] - B[1]))[Aa, B, Cc, Dd] = [B, Cc, Dd, Aa];
      const L = Math.hypot(B[0] - Aa[0], B[1] - Aa[1]), Wd = Math.hypot(Dd[0] - Aa[0], Dd[1] - Aa[1]), ux = (B[0] - Aa[0]) / L, uz = (B[1] - Aa[1]) / L, vx = (Dd[0] - Aa[0]) / Wd, vz = (Dd[1] - Aa[1]) / Wd, O = [(Aa[0] + Cc[0]) / 2, (Aa[1] + Cc[1]) / 2];
      let s = 1, bd = 1e9; for (const sg of SEG) { if (sg.farm) continue; const d = Math.hypot(sg.ax - O[0], sg.az - O[1]); if (d < bd) { bd = d; s = ((sg.ax - O[0]) * vx + (sg.az - O[1]) * vz) >= 0 ? 1 : -1 } }
      const at = (u, v) => [O[0] + ux * u + vx * v, O[1] + uz * u + vz * v], bU = (u, v, w, d, ya, yb, co) => { const p = at(u, v); boxAt(WAL, p[0], p[1], ux, uz, w, d, ya, yb, co) }, fw = s * Wd / 2;
      const cS = lin(0xb9b4aa), cP = lin(0x7f8b96), cD = lin(0x5a4636), cC = lin(0x9a9690), cG = lin(0x6d6f72), cO = lin(0xe0dcd2);
      const door = (u, w) => bU(u, fw + s * .04, w, .1, gm + .05, gm + 2.35, cD), canopy = (u, w, d, y) => bU(u, fw + s * d / 2, w, d, y, y + .16, cC);
      if (pre === 'pan') { const n2 = Math.max(1, Math.round((y1 - gm - .6) / 2.8)), m = Math.max(1, Math.floor((L - 6) / 6)); for (let k = 1; k < n2; k++) { const yb = gm + .35 + 2.8 * k; for (let q = 0; q < m; q++) { const u = -(m - 1) * 3 + q * 6; if (Math.abs(u) < 2.2) continue; bU(u, fw + s * .65, 2.8, 1.3, yb, yb + .16, cS); bU(u, fw + s * 1.27, 2.8, .07, yb + .16, yb + 1.05, cP) } } door(0, 1.8); canopy(0, 3.4, 1.7, gm + 2.75) }
      else if (pre === 'dvg') { for (const u of [-L / 4, L / 4]) { door(u, 1.1); canopy(u, 2, 1.2, gm + 2.55) } const p = at(L / 2 + .04, 0); boxAt(WAL, p[0], p[1], vx, vz, 2.7, .1, gm + .05, gm + 2.3, cG) }
      else if (pre === 'dom') { door(0, 1.05); canopy(0, 2.8, 1.9, gm + 2.55); for (const e of [-1, 1]) bU(e * 1.25, fw + s * 1.75, .14, .14, gm, gm + 2.55, cO) } }
    // --- ploty (mezery tam, kde vede cesta)
    { const FC = [0x8a6a44, 0x22352a, 0x2f5a27, 0xbab4a8, 0x9aa3a8, 0xb9b4aa], byS = [[], [], [], [], [], []];
      for (const f of E.fen) { const st2 = Math.max(0, Math.min(5, f[0] | 0)), hh = f[1] || MB.FEN[st2].h; for (const q of MB.fenPanels(f)) { if (!inR(q[0], q[1], 5)) continue; const tx = Math.cos(q[2]), tz = -Math.sin(q[2]); let gap = false; for (const s2 of [-.45, 0, .45]) if (onRoad(q[0] + tx * q[3] * s2, q[1] + tz * q[3] * s2, .3)) { gap = true; break } if (!gap) byS[st2].push([q[0], q[1], q[2], q[3], hh]) } }
      const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc3 = new THREE.Vector3(), pv3 = new THREE.Vector3();
      byS.forEach((L, k) => { if (!L.length) return; const geo = new THREE.BoxGeometry(1, 1, k === 2 ? .8 : k === 5 ? .12 : .06); geo.translate(0, .5, 0); const mat = k === 4 ? new THREE.MeshLambertMaterial({ color: FC[k], transparent: true, opacity: .55 }) : M(FC[k]), im2 = new THREE.InstancedMesh(geo, mat, L.length);
        L.forEach((f, i) => { qq.setFromAxisAngle(up, f[2]); pv3.set(X(f[0]), gy(f[0], f[1]) - .05, Z(f[1])); sc3.set(f[3], f[4], 1); m4.compose(pv3, qq, sc3); im2.setMatrixAt(i, m4) }); im2.castShadow = k !== 4; sc.add(im2);
        if (k === 4 || k === 5 || k < 2) { const pg = new THREE.BoxGeometry(k === 5 ? .2 : .08, 1, k === 5 ? .2 : .08); pg.translate(.5, .5, 0); const pm = new THREE.InstancedMesh(pg, M(k === 4 ? 0x8f989d : k === 5 ? 0xa9a49a : 0x3b3e41), L.length); L.forEach((f, i) => { qq.setFromAxisAngle(up, f[2]); pv3.set(X(f[0]), gy(f[0], f[1]) - .05, Z(f[1])); sc3.set(f[3], f[4] * (k === 4 ? 1.15 : 1.05), 1); m4.compose(pv3, qq, sc3); pm.setMatrixAt(i, m4) }); sc.add(pm) } }) }
    // --- stromy, lampy a objekty
    const TR = [], PN = [], OB = [];
    for (const o of E.objs) { if (!inR(o[1], o[2], 3)) continue; if (o[0] === 'tree' || o[0] === 'bush') TR.push([o[1], o[2], (o[4] || 1) * (o[0] === 'bush' ? .45 : 1)]); else if (o[0] === 'pine') PN.push([o[1], o[2], o[4] || 1]); else if (o[0] === 'lamp') lamp(o[1], o[2]); else OB.push(o) }
    for (const t of D.f || []) { if (!inR(t[0], t[1], 3) || onRoad(t[0], t[1], 2)) continue; let bad = false; for (const p of PK) { const l = MB.parkL(p, t[0], t[1]); if (Math.abs(l[0]) < p[3] / 2 + 2 && Math.abs(l[1]) < p[4] / 2 + 2) { bad = true; break } } if (!bad) PN.push([t[0], t[1], .9 + (Math.abs(Math.sin(t[0] * 12.9 + t[1] * 78.2)) * .6)]) }
    const inst = (geo, mat, L, f) => { if (!L.length) return; const im2 = new THREE.InstancedMesh(geo, mat, L.length), m4 = new THREE.Matrix4(); L.forEach((t, i) => { m4.makeScale(t[2], t[2], t[2]); m4.setPosition(X(t[0]), gy(t[0], t[1]) - .1, Z(t[1])); im2.setMatrixAt(i, m4) }); im2.castShadow = true; sc.add(im2) };
    { const g = new THREE.SphereGeometry(2.6, 8, 6); g.translate(0, 5, 0); inst(g, M(0x4a7a34), TR); const g2 = new THREE.CylinderGeometry(.18, .25, 3, 6); g2.translate(0, 1.5, 0); inst(g2, M(0x5b4632), TR); const g3 = new THREE.ConeGeometry(2.2, 7.5, 7); g3.translate(0, 5.2, 0); inst(g3, M(0x2e5a34), PN); const g4 = new THREE.CylinderGeometry(.15, .2, 1.8, 6); g4.translate(0, .9, 0); inst(g4, M(0x4b3a2a), PN) }
    for (const o of OB) { const C = MB.OBJ[o[0]] && MB.OBJ[o[0]].col, s = o[4] || 1; if (!C) continue; const m = new THREE.Mesh(new THREE.BoxGeometry(2 * C[0] * s, C[2] * s, 2 * C[1] * s), M(o[0] === 'car' ? 0x8a1f1f : o[0] === 'stop' ? 0x5d7fa3 : 0xb0a58f)); m.position.set(X(o[1]), gy(o[1], o[2]) + C[2] * s / 2, Z(o[2])); m.rotation.y = o[3] || 0; m.castShadow = true; sc.add(m) }
    function lamp(x, z) { const y = gy(x, z), p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 5.2, 6), M(0x3b3e41)); p.position.set(X(x), y + 2.6, Z(z)); sc.add(p); const mt = new THREE.MeshLambertMaterial({ color: 0xfff4d8, emissive: 0xffd890, emissiveIntensity: 0 }), hd = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, .3), mt); hd.position.set(X(x), y + 5.1, Z(z)); sc.add(hd); V.L.lamps.push(mt) }
    // --- kamera: výchozí pohled na střed, kroužek značí střed náhledu
    { const g = new THREE.RingGeometry(2.2, 2.8, 32); g.rotateX(-PI / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x27e0d0, transparent: true, opacity: .8, depthTest: false })); m.position.set(0, gy(cx, cz) + .4, 0); m.renderOrder = 9; sc.add(m) }
    V.tg.set(0, gy(cx, cz) + 1, 0); V.dist = Math.min(V.dist || 160, R * 1.2); light();
  }
  window.MAP3D = { open, close };
})();
