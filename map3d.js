// HOF-ONE – editor mapy Broumova ve 3D (three.js r128, načte se až při přepnutí 2D / 3D).
// Ve 3D fungují stejné nástroje jako v mapě shora: výběr, posun a otáčení, kreslení silnic, polních cest, plotů a domů, předlohy domů,
// parkoviště, objekty, brody, štětec terénu a malování povrchu. Most má navíc úchyty v prostoru: ↕ výška paluby a ◆ délka náběhů.
// Scéna se staví v okolí cíle kamery (MAPB.preview) a při posunu po mapě se postaví znovu kolem nového místa, takže jde projít celou mapu.
// Po změně se přestaví jen dotčené vrstvy (dům → domy, objekt → stromy a objekty, silnice / most / parkoviště / terén → vše).
(function () {
  'use strict';
  const MB = window.MAPB, PI = Math.PI, FOV = 50, TF = Math.tan(FOV / 2 * PI / 180);
  const sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t) };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  let V = null, IMG = null;
  const col = new THREE.Color(), lin = h => { col.setHex(h).convertSRGBToLinear(); return [col.r, col.g, col.b] };
  const M = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}));

  // ================================================================ okno, kamera, ovládání
  function init() {
    const st = document.createElement('style'); st.textContent = `#m3v{position:absolute;inset:0;display:none;background:#a9cbe8}body.m3 #m3v{display:block}#m3v canvas{display:block;width:100%;height:100%;touch-action:none;cursor:crosshair}
      #m3v .hud{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:6px;z-index:2}
      #m3v .hud button{width:40px;height:40px;border-radius:11px;background:rgba(11,13,16,.82);border:1px solid #323844;color:#e8ebef;font:17px system-ui;cursor:pointer;padding:0}
      #m3v .hud button:hover{border-color:#4a5262}#m3v .hud .cmp{font-weight:700;color:#ff8a7a}
      #m3v .chip{position:absolute;left:10px;top:10px;background:rgba(11,13,16,.85);border:1px solid #323844;border-radius:10px;padding:6px 11px;color:#e8ebef;font:13px system-ui;display:none;z-index:2}
      #m3v .hlp{position:absolute;left:10px;bottom:38px;background:rgba(11,13,16,.72);border:1px solid #323844;border-radius:9px;padding:5px 10px;color:#9aa3ad;font:12px system-ui;max-width:calc(100% - 80px);pointer-events:none;z-index:2}
      body.ph #m3v .hud button{width:44px;height:44px;font-size:19px}body.ph #m3v .hud [data-a=zi],body.ph #m3v .hud [data-a=zo]{display:none}body.ph #m3v .hlp{display:none}body.ph #m3v .chip{top:auto;bottom:10px}`;
    document.head.appendChild(st);
    const host = document.createElement('div'); host.id = 'm3v';
    host.innerHTML = `<canvas></canvas><div class="hud"><button data-a="cmp" class="cmp" title="Sever nahoru, pohled shora">N</button><button data-a="rl" title="Otočit doleva (Q)">⟲</button><button data-a="rr" title="Otočit doprava (E)">⟳</button><button data-a="tu" title="Víc shora (PageUp)">⤒</button><button data-a="td" title="Víc z boku (PageDown)">⤓</button><button data-a="zi" title="Přiblížit (+)">＋</button><button data-a="zo" title="Oddálit (−)">－</button></div><div class="chip"></div><div class="hlp">Tažení po zemi posouvá · pravé tlačítko otáčí a naklání · kolečko přibližuje · WASD / šipky jízda pohledem, Q / E otočení</div>`;
    document.getElementById('wrap').appendChild(host);
    const cv = host.querySelector('canvas'), rd = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    rd.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); rd.outputEncoding = THREE.sRGBEncoding; rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFSoftShadowMap;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0xa9cbe8); sc.fog = new THREE.Fog(0xa9cbe8, 400, 900);
    const hemi = new THREE.HemisphereLight(0xdfeaff, 0x56603e, .6), sun = new THREE.DirectionalLight(0xfff1dc, 1.25); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0008; sc.add(hemi, sun, sun.target);
    V = { host, cv, rd, sc, sun, cam: new THREE.PerspectiveCamera(FOV, 1, .5, 6000), ray: new THREE.Raycaster(), G: {}, pk: [], tw: [0, 0], ty: 0, yaw: 0, pit: .9, dist: 150, c: null, R: 260, y0: 0, rq: 0, ovd: true, ptr: new Map(), keys: new Set(), hid: null, tex: null, chip: host.querySelector('.chip') };
    V.ov = new THREE.Group(); V.ov.renderOrder = 10; sc.add(V.ov);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('pointerleave', () => { const S = V.S; if (S && !S.tp && S.tool === 'ter' && !S.drag) { S.mouse = null; req() } });
    cv.addEventListener('wheel', onWheel, { passive: false });
    cv.addEventListener('dblclick', () => { if (V.S && !V.S.tp) V.S.api.dbl() });
    host.querySelector('.hud').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
      if (a === 'cmp') { V.yaw = 0; V.pit = 1.45 } else if (a === 'rl') V.yaw -= PI / 4; else if (a === 'rr') V.yaw += PI / 4; else if (a === 'tu') V.pit = clamp(V.pit + .22, .08, 1.52); else if (a === 'td') V.pit = clamp(V.pit - .22, .08, 1.52);
      else if (a === 'zi') V.dist = clamp(V.dist / 1.4, 8, maxD()); else if (a === 'zo') V.dist = clamp(V.dist * 1.4, 8, maxD()); cmpUpd(); req() });
    addEventListener('keydown', e => { if (!V.on || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || document.getElementById('mod').style.display === 'flex' || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.code]; if (!k) return; e.preventDefault(); e.stopImmediatePropagation(); if (!V.keys.size) { V.kt = performance.now(); requestAnimationFrame(keyLoop) } V.keys.add(k) }, true);
    addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) V.keys.delete(k) }, true);
    addEventListener('blur', () => V.keys.clear());
    V.tex = mkTex();
  }
  const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyQ: 'ql', KeyE: 'qr', PageUp: 'tu', PageDown: 'td', Equal: 'zi', NumpadAdd: 'zi', Minus: 'zo', NumpadSubtract: 'zo' };
  function keyLoop(now) { if (!V.keys.size || !V.on) return; const dt = Math.min(.05, (now - V.kt) / 1000); V.kt = now; const K = V.keys, v = V.dist * 1.1 * dt, fx = -Math.sin(V.yaw), fz = -Math.cos(V.yaw);
    let mx = 0, mz = 0; if (K.has('f')) { mx += fx; mz += fz } if (K.has('b')) { mx -= fx; mz -= fz } if (K.has('r')) { mx -= fz; mz += fx } if (K.has('l')) { mx += fz; mz -= fx }
    if (mx || mz) { V.tw[0] += mx * v; V.tw[1] += mz * v; tgtY() }
    if (K.has('ql')) V.yaw -= 1.4 * dt; if (K.has('qr')) V.yaw += 1.4 * dt; if (K.has('tu')) V.pit = clamp(V.pit + 1 * dt, .08, 1.52); if (K.has('td')) V.pit = clamp(V.pit - 1 * dt, .08, 1.52);
    if (K.has('zi')) V.dist = clamp(V.dist * Math.exp(-1.6 * dt), 8, maxD()); if (K.has('zo')) V.dist = clamp(V.dist * Math.exp(1.6 * dt), 8, maxD());
    syncS(); cmpUpd(); req(); streamChk(400); requestAnimationFrame(keyLoop) }
  const maxD = () => V.R * .95;
  function cmpUpd() { const b = V.host.querySelector('.cmp'); if (b) b.style.transform = 'rotate(' + (-V.yaw * 180 / PI).toFixed(1) + 'deg)' }
  function size() { if (!V) return; const w = V.host.clientWidth, h = V.host.clientHeight; if (!w || !h) return; V.rd.setSize(w, h, false); V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); req() }
  function req() { if (!V || !V.on) return; V.ovd = true; if (V.rq) return; V.rq = requestAnimationFrame(() => { V.rq = 0; frame() }) }
  function camUpd() { const c = Math.cos(V.pit), s = Math.sin(V.pit), tx = V.tw[0] - V.c[0], tz = V.tw[1] - V.c[1], ty = V.ty - V.y0;
    V.cam.position.set(tx + Math.sin(V.yaw) * c * V.dist, ty + s * V.dist, tz + Math.cos(V.yaw) * c * V.dist); V.cam.lookAt(tx, ty, tz); V.cam.updateMatrixWorld() }
  // cíl kamery ↔ střed 2D mapy
  function syncS() { const S = V.S; S.v.cx = V.tw[0]; S.v.cz = V.tw[1]; V.sv = [S.v.cx, S.v.cz] }
  function tgtY() { V.ty = gW(V.tw[0], V.tw[1]) }

  // ---------------------------------------------------------------- souřadnice, paprsky
  const Lx = x => x - V.c[0], Lz = z => z - V.c[1];
  function gL(xl, zl) {   // výška terénu ve scéně (lokální souřadnice); mimo postavené okolí surový terén
    const T = V.T; if (T) { const fx = (xl + V.R) / T.st, fz = (zl + V.R) / T.st; if (fx >= 0 && fz >= 0 && fx <= T.n - 1 && fz <= T.n - 1) { const i = Math.min(T.n - 2, fx | 0), j = Math.min(T.n - 2, fz | 0), tx = fx - i, tz = fz - j, k = j * T.n + i, H = T.H; return (H[k] * (1 - tx) + H[k + 1] * tx) * (1 - tz) + (H[k + T.n] * (1 - tx) + H[k + T.n + 1] * tx) * tz } }
    return V.hs(xl + V.c[0], zl + V.c[1]) - V.y0 }
  const gW = (x, z) => gL(Lx(x), Lz(z)) + V.y0;   // výška terénu ve světě (jako MAPB.terrain)
  function rayAt(ox, oy) { const w = V.cv.clientWidth || 1, h = V.cv.clientHeight || 1; V.ray.setFromCamera({ x: ox / w * 2 - 1, y: -(oy / h) * 2 + 1 }, V.cam); return V.ray.ray }
  function hitTer(ox, oy) { const r = rayAt(ox, oy), o = r.origin, d = r.direction, lim = V.R * 5; let pt = 0;
    for (let t = .3; t < lim;) { const a = o.y + d.y * t - gL(o.x + d.x * t, o.z + d.z * t);
      if (a <= 0) { let lo = pt, hi = t; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (o.y + d.y * m - gL(o.x + d.x * m, o.z + d.z * m) > 0) lo = m; else hi = m } const m = (lo + hi) / 2; return { x: o.x + d.x * m, y: o.y + d.y * m, z: o.z + d.z * m, t: m } }
      pt = t; t += Math.max(.5, t * .008) }
    return null }
  function hitPlane(ox, oy, yw) { const r = rayAt(ox, oy), o = r.origin, d = r.direction, yl = yw - V.y0; if (Math.abs(d.y) < 1e-4) return null; const t = (yl - o.y) / d.y; if (t < 0 || t > V.R * 8) return null; return { x: o.x + d.x * t, y: yl, z: o.z + d.z * t, t } }
  function hitMesh(ox, oy) { rayAt(ox, oy); const L = V.ray.intersectObjects(V.pk, false); return L[0] || null }
  const W = h => [h.x + V.c[0], h.y + V.y0, h.z + V.c[1]];
  const setMpp = t => { V.S.m3.mpp = Math.max(.02, 2 * t * TF / (V.cv.clientHeight || 600)) };
  function proj(x, yw, z) { const v = new THREE.Vector3(Lx(x), yw - V.y0, Lz(z)).project(V.cam); if (v.z > 1) return null; return [(v.x + 1) / 2 * V.cv.clientWidth, (1 - v.y) / 2 * V.cv.clientHeight] }
  const hY = (x, z) => gW(x, z) + .35;   // výška úchytů nad zemí

  // ---------------------------------------------------------------- ukazatel
  function onDown(e) { const S = V.S; if (!S || !V.c) return;
    if (e.isPrimary && V.ptr.size) { V.ptr.clear(); V.g2 = null }
    try { V.cv.setPointerCapture(e.pointerId) } catch (er) { }
    const ox = e.offsetX, oy = e.offsetY; V.ptr.set(e.pointerId, [ox, oy]); S.tp = e.pointerType !== 'mouse';
    if (V.ptr.size === 2) { S.api.revertDrag(); S.drag = null; V.cd = null; V.bd = null; const [a, b] = [...V.ptr.values()]; V.g2 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]), my: (a[1] + b[1]) / 2, dist: V.dist, yaw: V.yaw, pit: V.pit }; req(); return }
    if (V.ptr.size > 2) return;
    if (e.button === 2) { if (S.draw) { S.api.cancelDraw(); return } V.cd = { k: 'orb', sx: ox, sy: oy, yaw: V.yaw, pit: V.pit }; return }
    if (e.button === 1 || S.space) { const h = hitTer(ox, oy); V.cd = { k: 'grab', g: h ? W(h) : null }; return }
    if (S.tool === 'sel' && S.sel && S.sel.k === 'mbr' && bHandle(ox, oy)) return;
    if (S.tool === 'sel' && S.sel && S.sel.k === 'house' && hHandle(ox, oy)) return;
    const ht = hitTer(ox, oy); let p = ht;
    if (S.tool === 'sel') { const hm = hitMesh(ox, oy); if (hm && (!ht || hm.distance < ht.t)) p = { x: hm.point.x, y: hm.point.y, z: hm.point.z, t: hm.distance } }
    if (!p) p = hitPlane(ox, oy, V.ty); if (!p) return;
    setMpp(p.t); const w = W(p); V.gY = w[1]; S.api.pDown(e, ox, oy, w[0], w[2]); req() }
  function onMove(e) { const S = V.S; if (!S || !V.c) return; const ox = e.offsetX, oy = e.offsetY, dn = V.ptr.has(e.pointerId); if (dn) V.ptr.set(e.pointerId, [ox, oy]);
    if (V.g2) { if (V.ptr.size === 2) { const [a, b] = [...V.ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, g = V.g2; V.dist = clamp(g.dist * g.d / d, 8, maxD()); V.yaw = g.yaw + (Math.atan2(b[1] - a[1], b[0] - a[0]) - g.a); V.pit = clamp(g.pit + ((a[1] + b[1]) / 2 - g.my) * .006, .08, 1.52); cmpUpd(); req() } return }
    if (V.cd) { const c = V.cd; if (c.k === 'orb') { V.yaw = c.yaw - (ox - c.sx) * .006; V.pit = clamp(c.pit + (oy - c.sy) * .005, .08, 1.52); cmpUpd() } else if (c.g) grabTo(c.g, ox, oy); req(); return }
    if (V.bd) { if (V.bd.house) hdMove(ox, oy); else bdMove(ox, oy); return }
    const d = S.drag; let p;
    if (d && /^(om|pm|hm|rot)$/.test(d.k)) p = hitPlane(ox, oy, V.gY); else p = hitTer(ox, oy) || hitPlane(ox, oy, V.ty);
    if (!p) return; setMpp(p.t); const w = W(p); S.api.pMove(e, ox, oy, w[0], w[2], dn) }
  function onUp(e) { const S = V.S; if (!S) return; V.ptr.delete(e.pointerId);
    if (V.g2) { if (V.ptr.size < 2) { V.g2 = null; streamChk() } return }
    if (V.cd) { V.cd = null; streamChk(); return }
    if (V.bd) { if (V.bd.house) hdEnd(); else bdEnd(); return }
    const d = S.drag; S.api.pUp(e); if (d && d.k === 'pan') streamChk() }
  function onWheel(e) { e.preventDefault(); if (!V.c) return; const nd = clamp(V.dist * Math.exp(e.deltaY * .0012), 8, maxD()), h = hitTer(e.offsetX, e.offsetY);
    if (h) { const w = W(h), k = 1 - nd / V.dist; V.tw[0] += (w[0] - V.tw[0]) * k; V.tw[1] += (w[2] - V.tw[1]) * k; tgtY() } V.dist = nd; syncS(); req(); streamChk(450) }
  // posun mapy: bod země pod prstem zůstává pod prstem
  function grabTo(g, ox, oy) { const p = hitPlane(ox, oy, g[1]); if (!p) return; const w = W(p); V.tw[0] += g[0] - w[0]; V.tw[1] += g[2] - w[2]; tgtY(); camUpd(); syncS() }
  function pan(d, ox, oy) { if (d.g3 === undefined) { const h = hitTer(d.sx, d.sz) || hitPlane(d.sx, d.sz, V.ty); d.g3 = h ? W(h) : null } if (d.g3) grabTo(d.g3, ox, oy); req() }
  function nearPx(ax, az, ay, ox, oy, r) { const p = proj(ax, ay != null ? ay : hY(ax, az), az); return !!p && Math.hypot(p[0] - ox, p[1] - oy) < r }
  // výběr ve 3D: nejdřív to, co paprsek trefí (dům, most, objekt, strom, plot, parkoviště, brod), jinak výběr jako v mapě na místě pod ukazatelem
  function pick(ox, oy) { const S = V.S, hm = hitMesh(ox, oy), ht = hitTer(ox, oy);
    if (hm && (!ht || hm.distance < ht.t + .3)) { const u = hm.object.userData, e = u.ent ? u.ent(hm) : u.e; if (e) return { k: e.k, i: e.i } }
    if (!ht) return null; setMpp(ht.t); const w = W(ht); return S.api.pick(w[0], w[2]) }
  // ---------------------------------------------------------------- úchyty mostu: výška paluby (↕) a náběhy (◆)
  function mbrInfo(i) { const S = V.S, b0 = S.E.mbr[i]; if (!b0) return null; const b = MB.mbrN(b0), L = Math.hypot(b[2] - b[0], b[3] - b[1]) || 1, ux = (b[2] - b[0]) / L, uz = (b[3] - b[1]) / L, h = b[4] || 0;
    const r0 = h > 0 ? (b[5] != null ? b[5] : MB.rampDef(h)) : 0, r1 = h > 0 ? (b[6] != null ? b[6] : MB.rampDef(h)) : 0, q = deck(i);
    let ya = q ? q[2] : gW(b[0], b[1]), yb = q ? q[5] : gW(b[2], b[3]); if (!q && h > 0) { let Hm = -1e9; for (let t = 0; t <= L; t += 2)Hm = Math.max(Hm, gW(b[0] + ux * t, b[1] + uz * t)); ya = yb = Hm + h }
    if (V.bd && V.bd.i === i && V.bd.k === 'h' && q) { const dy = h - V.bd.h0; ya += dy; yb += dy }   // při tažení výšky jde paluba s ukazatelem
    return { b, L, ux, uz, h, r0, r1, ya, yb, mx: (b[0] + b[2]) / 2, mz: (b[1] + b[3]) / 2, my: (ya + yb) / 2 } }
  function deck(i) { const pv = V.pv; if (!pv || !pv.BRmI) return null; const k = pv.BRmI.indexOf(i); return k >= 0 ? pv.BRm[k] : null }
  function bry(i, e) { const q = deck(i); return q ? (e === 0 ? q[2] : q[5]) + .3 : null }
  function bHandles(i) { const m = mbrInfo(i); if (!m) return []; const b = m.b, H = [{ k: 'h', x: m.mx, z: m.mz, y: m.my + 3.6 }];
    if (m.h > 0) { const ax = b[0] - m.ux * m.r0, az = b[1] - m.uz * m.r0, bx = b[2] + m.ux * m.r1, bz = b[3] + m.uz * m.r1; H.push({ k: 'r0', x: ax, z: az, y: hY(ax, az) }, { k: 'r1', x: bx, z: bz, y: hY(bx, bz) }) } return H }
  function bHandle(ox, oy) { const S = V.S, i = S.sel.i, R = S.tp ? 26 : 14; for (const q of bHandles(i)) { const p = proj(q.x, q.y, q.z); if (p && Math.hypot(p[0] - ox, p[1] - oy) < R) { const m = mbrInfo(i); V.bd = { k: q.k, i, c: S.api.modBegin('mbr', i), m, y0: q.y, h0: m.h, sx: ox, sy: oy, go: !S.tp }; return true } } return false }
  function bdMove(ox, oy) { const S = V.S, d = V.bd, b = S.E.mbr[d.i]; if (!b) return; if (!d.go) { if (Math.hypot(ox - d.sx, oy - d.sy) < 8) return; d.go = true }
    if (d.k === 'h') { const r = rayAt(ox, oy), cp = V.cam.position, nx = cp.x - Lx(d.m.mx), nz = cp.z - Lz(d.m.mz), nl = Math.hypot(nx, nz) || 1, ux = nx / nl, uz = nz / nl, den = r.direction.x * ux + r.direction.z * uz; if (Math.abs(den) < 1e-4) return;
      const t = ((Lx(d.m.mx) - r.origin.x) * ux + (Lz(d.m.mz) - r.origin.z) * uz) / den; if (t < 0) return; const yw = r.origin.y + r.direction.y * t + V.y0; b[4] = clamp(Math.round((d.h0 + yw - d.y0) * 2) / 2, 0, 15) }
    else { const p = hitTer(ox, oy); if (!p) return; const w = W(p), m = d.m; if (d.k === 'r0') b[5] = clamp(Math.round(-((w[0] - m.b[0]) * m.ux + (w[2] - m.b[1]) * m.uz)), 5, 150); else b[6] = clamp(Math.round((w[0] - m.b[2]) * m.ux + (w[2] - m.b[3]) * m.uz), 5, 150) }
    req() }
  function bdEnd() { const S = V.S, d = V.bd; V.bd = null; if (!d) return; const b = S.E.mbr[d.i];
    if (b && JSON.stringify(d.c.before) !== JSON.stringify(b)) { if (d.k === 'h' && !(b[4] > 0)) { b[5] = b[6] = null } S.api.commit([S.api.modEnd(d.c)]); S.api.toast(d.k === 'h' ? (b[4] > 0 ? 'Paluba ' + String(b[4]).replace('.', ',') + ' m nad terénem.' : 'Most vede rovně mezi konci.') : 'Náběh ' + (d.k === 'r0' ? 'na začátku ' + b[5] : 'na konci ' + b[6]) + ' m.', 2200) }
    S.api.panel(); req() }

  // ---------------------------------------------------------------- úchyty domu: ↕ výška zdí (na nejdelší fasádě) a ↕ střecha (na hřebeni)
  function hInfo(i) { const b = V.S.E.houses[i]; if (!b) return null; const P = b[9]; let gs = 0, n = 0, cx = 0, cz = 0, bl = -1, bm = null;
    for (let q = 0; q < P.length; q += 2) { gs += V.hs(P[q], P[q + 1]); n++; cx += P[q]; cz += P[q + 1]; const r = (q + 2) % P.length, l = Math.hypot(P[r] - P[q], P[r + 1] - P[q + 1]); if (l > bl) { bl = l; bm = [(P[q] + P[r]) / 2, (P[q + 1] + P[r + 1]) / 2] } }
    cx /= n; cz /= n; const gm = gs / n, rise = MB.roofRise(b), g = b[1] && b[1] !== 2 ? MB.roofTris(b, b[3]) : null; let rx = cx, rz = cz;
    if (g) { if (b[1] === 3) { let best = null; for (const p3 of g.R) if (!best || p3[1] > best[1]) best = p3; const F = g.F; rx = F.O[0]; rz = F.O[1]; if (best) { rx = rx * .4 + best[0] * .6; rz = rz * .4 + best[2] * .6 } } else { rx = g.F.O[0]; rz = g.F.O[1] } }
    return { b, gm, wh: b[3] - gm, rise, pitch: MB.roofPitch(b), wx: bm[0], wz: bm[1], rx, rz, top: b[3] + (b[1] === 3 && g ? rise * .6 : rise) } }
  function hHandles(i) { const m = hInfo(i); if (!m) return []; const H = [{ k: 'wh', x: m.wx, z: m.wz, y: m.b[3] }]; if (m.b[1]) H.push({ k: 'rf', x: m.rx, z: m.rz, y: m.top + .6 }); return H }
  function hHandle(ox, oy) { const S = V.S, i = S.sel.i, R = S.tp ? 26 : 14; for (const q of hHandles(i)) { const p = proj(q.x, q.y, q.z); if (p && Math.hypot(p[0] - ox, p[1] - oy) < R) { const m = hInfo(i); V.bd = { k: q.k, i, c: S.api.modBegin('houses', i), m, x: q.x, z: q.z, y0: q.y, sx: ox, sy: oy, go: !S.tp, house: true }; return true } } return false }
  function vertY(d, ox, oy) { const r = rayAt(ox, oy), cp = V.cam.position, nx = cp.x - Lx(d.x), nz = cp.z - Lz(d.z), nl = Math.hypot(nx, nz) || 1, ux = nx / nl, uz = nz / nl, den = r.direction.x * ux + r.direction.z * uz; if (Math.abs(den) < 1e-4) return null;
    const t = ((Lx(d.x) - r.origin.x) * ux + (Lz(d.z) - r.origin.z) * uz) / den; return t < 0 ? null : r.origin.y + r.direction.y * t + V.y0 }
  function hdMove(ox, oy) { const S = V.S, d = V.bd, b = S.E.houses[d.i]; if (!b) return; if (!d.go) { if (Math.hypot(ox - d.sx, oy - d.sy) < 8) return; d.go = true } const yw = vertY(d, ox, oy); if (yw == null) return; const m = d.m;
    if (d.k === 'wh') { const wh = clamp(Math.round((m.wh + yw - d.y0) * 10) / 10, 2, 60); d.v = wh; S.api.houseSet(d.i, { wh }) }
    else { const run = m.rise > .05 ? m.rise / Math.max(.05, Math.tan(m.pitch * PI / 180)) : 4, rise = Math.max(.2, m.rise + yw - d.y0), a = clamp(Math.round(Math.atan2(rise, run) * 180 / PI), 3, 70); d.v = a; S.api.houseSet(d.i, { rf: Object.assign({}, b[12] || {}, { a }) }) }
    if (S.m3) changed([{ col: 'houses' }]); req() }
  function hdEnd() { const S = V.S, d = V.bd; V.bd = null; const b = S.E.houses[d.i]; if (b && JSON.stringify(d.c.before) !== JSON.stringify(b)) { S.api.commit([S.api.modEnd(d.c)]); S.api.toast(d.k === 'wh' ? 'Výška zdí ' + String(d.v).replace('.', ',') + ' m.' : 'Sklon střechy ' + d.v + '°, hřeben ' + MB.roofRise(b).toFixed(1).replace('.', ',') + ' m nad zdmi.', 2200) } S.api.panel(); req() }

  // ================================================================ stavba scény (vrstvy)
  function imgData(img) { if (IMG && IMG.src === img.src) return IMG; const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d'); g.drawImage(img, 0, 0); IMG = { src: img.src, w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; return IMG }
  function disposeO(o) { o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) { const L = Array.isArray(q.material) ? q.material : [q.material]; for (const m of L) { if (m._keep) continue; if (m.map && !m.map._keep) m.map.dispose(); m.dispose() } } }) }
  function layer(k) { const o = V.G[k]; if (o) { V.sc.remove(o); disposeO(o) } V.pk = V.pk.filter(m => m.userData.ly !== k); if (V.hid && LYK[V.hid.k] === k) V.hid = null; const g = new THREE.Group(); g.userData.ly = k; V.G[k] = g; V.sc.add(g); return g }
  const LYK = { house: 'house', obj: 'veg', park: 'park', bld: 'bld', ford: 'ford' };
  const pkAdd = (m, ly, e) => { m.userData.ly = ly; if (typeof e === 'function') m.userData.ent = e; else m.userData.e = e; V.pk.push(m) };
  // výpočet výšek cest v okolí a pomocné indexy
  function compute() { const S = V.S, D = S.D, E = S.E, R = V.R, cx = V.c[0], cz = V.c[1];
    V.hs = MB.terrain(D); V.y0 = V.hs(cx, cz); const AR = [cx - R - 90, cz - R - 90, cx + R + 90, cz + R + 90], pv = V.pv = MB.preview(D, E, AR);
    const inR = V.inR = (x, z, m) => Math.abs(x - cx) < R + (m || 0) && Math.abs(z - cz) < R + (m || 0);
    const SEG = [], SH = new Map(), sk = (a, b) => a * 65536 + b, CS = 12;
    const BRall = pv.BRr.concat(pv.BRm).map((b, k) => { const L = Math.hypot(b[3] - b[0], b[4] - b[1]) || 1; return { b, ax: b[0], az: b[1], ux: (b[3] - b[0]) / L, uz: (b[4] - b[1]) / L, L, hw: b[6] / 2 + 1, mi: k >= pv.BRr.length ? pv.BRmI[k - pv.BRr.length] : -1 } });
    const onBr = (x, z, tx, tz) => { const l = Math.hypot(tx, tz) || 1; for (const q of BRall) { const dx = x - q.ax, dz = z - q.az, t = dx * q.ux + dz * q.uz; if (t < 1 || t > q.L - 1) continue; if (Math.abs(-dx * q.uz + dz * q.ux) >= q.hw) continue; if (Math.abs((tx * q.ux + tz * q.uz) / l) < .7) continue; return true } return false };
    pv.items.forEach((it, ii) => { const o = pv.off[ii], P = it.P; for (let i = 0; i < P.length - 1; i++) { const ax = P[i][0], az = P[i][1], bx = P[i + 1][0], bz = P[i + 1][1]; if (!inR((ax + bx) / 2, (az + bz) / 2, 60)) continue;
      const s = { ax, az, bx, bz, ay: pv.Y[o + i], by: pv.Y[o + i + 1], hw: Math.max(it.hw(i), it.hw(i + 1)), br: onBr((ax + bx) / 2, (az + bz) / 2, bx - ax, bz - az), farm: !!(it.farm || it.gar) }; SEG.push(s);
      for (let u = Math.floor((Math.min(ax, bx) - 14) / CS); u <= Math.floor((Math.max(ax, bx) + 14) / CS); u++)for (let v = Math.floor((Math.min(az, bz) - 14) / CS); v <= Math.floor((Math.max(az, bz) + 14) / CS); v++) { const k = sk(u + 32768, v + 32768); let l = SH.get(k); if (!l) SH.set(k, l = []); l.push(s) } } });
    V.SEG = SEG; V.BRall = BRall;
    V.segQ = (x, z, s) => { const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1e-9; let t = ((x - s.ax) * dx + (z - s.az) * dz) / L2; const ov = t < 0 ? -t : t > 1 ? t - 1 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return [Math.hypot(s.ax + dx * t - x, s.az + dz * t - z), t, ov * Math.sqrt(L2)] };
    V.nearSeg = (x, z) => SH.get(sk(Math.floor(x / CS) + 32768, Math.floor(z / CS) + 32768)) || [];
    V.onRoad = (x, z, m) => { for (const s of V.nearSeg(x, z)) if (!s.br && V.segQ(x, z, s)[0] < s.hw + (m || 0)) return true; return false };
    V.PKi = pv.PK.map((p, i) => p ? [p, i] : null).filter(Boolean); V.SBi = (pv.SB || []).map((b, i) => b ? [b, i] : null).filter(Boolean);
  }
  // --- terén: mřížka 3 m (telefon 4 m), dorovnaný k cestám, parkoviště v rovině, brody propadlé; barvy z podkladu a namalovaného povrchu; okolí hrubší mřížkou
  function terV(x, z, out) { const S = V.S, E = S.E, D = S.D; let h = V.hs(x, z), aw = 0, at = 0, wm = 0;
    for (const s of V.nearSeg(x, z)) { if (s.br) continue; const [d, t, ov] = V.segQ(x, z, s), R0 = s.hw + (s.farm ? 1.5 : 3), w = (d <= R0 ? 1 : 1 - sm((d - R0) / 5)) * (ov <= 0 ? 1 : 1 - sm(ov / (R0 + 1))); if (w <= 0) continue; at += w * (s.ay + (s.by - s.ay) * t); aw += w; if (w > wm) wm = w }
    if (aw > 0) h = h * (1 - wm) + at / aw * wm;
    for (const [p] of V.PKi) { const l = MB.parkL(p, x, z), dd = Math.hypot(Math.max(0, Math.abs(l[0]) - p[3] / 2), Math.max(0, Math.abs(l[1]) - p[4] / 2)); if (dd > 8) continue; const w = dd <= 2 ? 1 : 1 - sm((dd - 2) / 6); h += (p[7] + p[8] * (x - p[0]) + p[9] * (z - p[1]) - h) * w }
    if (V.SBi && window.STAVBY) for (const [b] of V.SBi) { const pd = STAVBY.pad(b), l = MB.parkL(b, x, z), dd = Math.hypot(Math.max(0, l[0] < pd[0] ? pd[0] - l[0] : l[0] - pd[1]), Math.max(0, l[1] < pd[2] ? pd[2] - l[1] : l[1] - pd[3])); const sp = Math.min(20, Math.max(6, Math.abs(h - b[7]) * 4)); if (dd > 2 + sp) continue; const w = dd <= 2 ? 1 : 1 - sm((dd - 2) / sp); h += (b[7] + (b[5] === 'shop' ? .12 : 0) - h) * w }
    let [r, g, b] = baseC(x, z); const G = E.pnt; if (G) { const gi = Math.round((x - G.x0) / G.c), gj = Math.round((z - G.z0) / G.c), q = gi >= 0 && gj >= 0 && gi < G.nw && gj < G.nh ? G.a[gj * G.nw + gi] : 0; if (q && V.PCOL[q]) [r, g, b] = V.PCOL[q] }
    for (const f of E.ford) { const e = MB.fordE(f, x, z); if (e > 1.8) continue; const rim = sm((1.8 - e) / .8); h -= f[5] * sm((1 - e) / .55) + .1 * rim; r = r * (1 - .7 * rim) + .063 * rim; g = g * (1 - .7 * rim) + .042 * rim; b = b * (1 - .7 * rim) + .021 * rim }
    out[0] = h; out[1] = r * .92; out[2] = g * .92; out[3] = b * .92; return out }
  function baseC(x, z) { const im = V.im, T = V.S.D.tex || { x0: -1750, x1: 1750, z0: -1300, z1: 1300 }; if (!im) return [.42, .5, .3];
    const u = Math.max(0, Math.min(im.w - 1, Math.floor((x - T.x0) / (T.x1 - T.x0) * im.w))), v = Math.max(0, Math.min(im.h - 1, Math.floor((z - T.z0) / (T.z1 - T.z0) * im.h))), o = (v * im.w + u) * 4; return [Math.pow(im.d[o] / 255, 2.2), Math.pow(im.d[o + 1] / 255, 2.2), Math.pow(im.d[o + 2] / 255, 2.2)] }
  function bTer() { const S = V.S, R = V.R, cx = V.c[0], cz = V.c[1], g = layer('ter'), st = S.ph ? 4 : 3, n = Math.ceil(2 * R / st) + 1;
    V.im = S.img ? imgData(S.img) : null; V.PCOL = MB.PNT.map(q => q && lin(parseInt(q.col.slice(1), 16)));
    const pos = new Float32Array(n * n * 3), cl = new Float32Array(n * n * 3), H = new Float32Array(n * n), idx = new Uint32Array((n - 1) * (n - 1) * 6), o4 = [0, 0, 0, 0];
    for (let j = 0; j < n; j++)for (let i = 0; i < n; i++) { const x = cx - R + i * st, z = cz - R + j * st, k = j * n + i; terV(x, z, o4); H[k] = o4[0] - V.y0; pos[k * 3] = x - cx; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = z - cz; cl[k * 3] = o4[1]; cl[k * 3 + 1] = o4[2]; cl[k * 3 + 2] = o4[3] }
    let q = 0; for (let j = 0; j < n - 1; j++)for (let i = 0; i < n - 1; i++) { const p = j * n + i; idx[q++] = p; idx[q++] = p + n; idx[q++] = p + 1; idx[q++] = p + 1; idx[q++] = p + n; idx[q++] = p + n + 1 }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cl, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; g.add(m);
    V.T = { st, n, H, geo, pos, cl };
    // širší okolí (hrubá mřížka 20 m, o kus níž, ať nepřekrývá podrobný terén)
    { const R2 = R * 2.4, s2 = 20, n2 = Math.ceil(2 * R2 / s2) + 1, P = new Float32Array(n2 * n2 * 3), C = new Float32Array(n2 * n2 * 3), I = [];
      for (let j = 0; j < n2; j++)for (let i = 0; i < n2; i++) { const x = cx - R2 + i * s2, z = cz - R2 + j * s2, k = j * n2 + i, c = baseC(x, z), inn = Math.abs(x - cx) < R - 4 && Math.abs(z - cz) < R - 4; P[k * 3] = x - cx; P[k * 3 + 1] = V.hs(x, z) - V.y0 - (inn ? 3 : .8); P[k * 3 + 2] = z - cz; C[k * 3] = c[0] * .85; C[k * 3 + 1] = c[1] * .85; C[k * 3 + 2] = c[2] * .85 }
      for (let j = 0; j < n2 - 1; j++)for (let i = 0; i < n2 - 1; i++) { const p = j * n2 + i; I.push(p, p + n2, p + 1, p + 1, p + n2, p + n2 + 1) }
      const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(P, 3)); g2.setAttribute('color', new THREE.BufferAttribute(C, 3)); g2.setIndex(I); g2.computeVertexNormals(); g.add(new THREE.Mesh(g2, new THREE.MeshLambertMaterial({ vertexColors: true }))) }
  }
  // živá úprava terénu při tahu štětcem (cesty se přepočítají po puštění)
  function terLive(bb, colorsOnly) { const T = V.T; if (!T) return; const R = V.R, cx = V.c[0], cz = V.c[1], st = T.st, n = T.n, o4 = [0, 0, 0, 0];
    const i0 = Math.max(0, Math.floor((bb[0] - cx + R) / st)), i1 = Math.min(n - 1, Math.ceil((bb[2] - cx + R) / st)), j0 = Math.max(0, Math.floor((bb[1] - cz + R) / st)), j1 = Math.min(n - 1, Math.ceil((bb[3] - cz + R) / st)); if (i0 > i1 || j0 > j1) return;
    for (let j = j0; j <= j1; j++)for (let i = i0; i <= i1; i++) { const k = j * n + i, x = cx - R + i * st, z = cz - R + j * st; terV(x, z, o4); if (!colorsOnly) { T.H[k] = o4[0] - V.y0; T.pos[k * 3 + 1] = T.H[k] } T.cl[k * 3] = o4[1]; T.cl[k * 3 + 1] = o4[2]; T.cl[k * 3 + 2] = o4[3] }
    T.geo.attributes.color.needsUpdate = true; if (!colorsOnly) { T.geo.attributes.position.needsUpdate = true; T.geo.computeVertexNormals() } }
  // --- silnice, chodníky, polní cesty
  function bRib() { const S = V.S, E = S.E, pv = V.pv, g = layer('rib'), cx = V.c[0], cz = V.c[1], y0 = V.y0, A = { p: [], c: [] };
    const quad = (a, b, c2, d, co) => { for (const q of [a, b, c2, a, c2, d]) { A.p.push(q[0], q[1], q[2]); A.c.push(co[0], co[1], co[2]) } };
    const ribbon = (P, Y, w0, w1, dy, co) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, ya = Y[i] - y0 + dy, yb = Y[i + 1] - y0 + dy, f = v => typeof v === 'function', wa0 = f(w0) ? w0(i) : w0, wb0 = f(w0) ? w0(i + 1) : w0, wa1 = f(w1) ? w1(i) : w1, wb1 = f(w1) ? w1(i + 1) : w1;
      quad([a[0] + nx * wa0 - cx, ya, a[1] + nz * wa0 - cz], [a[0] + nx * wa1 - cx, ya, a[1] + nz * wa1 - cz], [b[0] + nx * wb1 - cx, yb, b[1] + nz * wb1 - cz], [b[0] + nx * wb0 - cx, yb, b[1] + nz * wb0 - cz], co) } };
    const C1 = lin(0x434448), C3 = lin(0x66625b), CSW = lin(0xa8a59c), CFp = lin(0x8a6a45), CFo = lin(0xa08c68), CFm = lin(0x4f3520), CL = lin(0xe9e7de);
    pv.items.forEach((it, ii) => { const o = pv.off[ii], P = it.P; if (!P.some(p => V.inR(p[0], p[1], 20))) return; const Y = P.map((p, i) => pv.Y[o + i]);
      if (it.road) { const r = it.road; ribbon(P, Y, i => -r.HW[i], i => r.HW[i], .07, r.cls === 3 ? C3 : C1);
        if (r.SW.some(v => v > .3)) { ribbon(P, Y, i => r.HW[i], i => r.HW[i] + r.SW[i], .2, CSW); ribbon(P, Y, i => -r.HW[i] - r.SW[i], i => -r.HW[i], .2, CSW) }
        if (r.cls < 3) { let s = 0; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); if ((s / 3 | 0) % 2 === 0) ribbon([P[i], P[i + 1]], [Y[i], Y[i + 1]], -.08, .08, .085, CL); s += l } } }
      else if (it.farm) { const w = MB.fhw(it.farm.e || it.farm), Pr = [], Yr = []; const flush = () => { if (Pr.length > 1) ribbon(Pr, Yr, -w, w, .05, it.farm.t === 'o' ? CFo : it.farm.t === 'm' ? CFm : CFp); Pr.length = Yr.length = 0 };
        P.forEach((p, i) => { if (E.ford.some(f => MB.fordE(f, p[0], p[1]) < 1.05)) flush(); else { Pr.push(p); Yr.push(Y[i]) } }); flush() }
      else ribbon(P, Y, -1.6, 1.6, .05, CFp) });
    if (A.p.length) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3)); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.receiveShadow = true; g.add(m) } }
  // --- řeka a rybníky
  function bWater() { const S = V.S, D = S.D, E = S.E, g = layer('wat'), cx = V.c[0], cz = V.c[1], y0 = V.y0, Wp = [], RVS = MB.watRivers(D, E);
    for (const RV of RVS) { const P = RV.P, mg = RV.t === 'p' ? .35 : 1.2; for (let i = 0; i < P.length - 1; i++) { const ax = P[i][0], az = P[i][1], bx = P[i + 1][0], bz = P[i + 1][1]; if (!V.inR(ax, az, 60) && !V.inR(bx, bz, 60)) continue;
      const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, wa = RV.hw[i] + mg, wb = RV.hw[i + 1] + mg, ya = RV.lv[i] - y0 - .05, yb = RV.lv[i + 1] - y0 - .05;
      for (const q of [[ax + nx * wa, ya, az + nz * wa], [ax - nx * wa, ya, az - nz * wa], [bx - nx * wb, yb, bz - nz * wb], [ax + nx * wa, ya, az + nz * wa], [bx - nx * wb, yb, bz - nz * wb], [bx + nx * wb, yb, bz + nz * wb]]) Wp.push(q[0] - cx, q[1], q[2] - cz) } }
    const wm = new THREE.MeshPhongMaterial({ color: 0x3a7fa5, shininess: 80, transparent: true, opacity: .88, side: THREE.DoubleSide });
    if (Wp.length) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(Wp, 3)); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, wm)) }
    const LK = E && E.wat ? E.wat.filter(w => w.t === 'l' && w.S && w.S.length >= 3 && w.lv != null).map(w => [w.S.flat(), w.lv]) : (D.w || []).filter(w => !w[0]).map(w => [w[1], w[2][0]]);
    for (const [Pp, lv] of LK) { let ok = false; for (let i = 0; i < Pp.length; i += 2)if (V.inR(Pp[i], Pp[i + 1], 40)) ok = true; if (!ok) continue; const pts = []; for (let i = 0; i < Pp.length; i += 2)pts.push(new THREE.Vector2(Pp[i] - cx, -(Pp[i + 1] - cz)));
      try { const geo = new THREE.ShapeGeometry(new THREE.Shape(pts)); geo.rotateX(-PI / 2); geo.translate(0, lv - y0 + .1, 0); g.add(new THREE.Mesh(geo, wm.clone())) } catch (e) { } } }
  // --- brody: kalná voda
  function bFord() { const S = V.S, E = S.E, g = layer('ford'), cx = V.c[0], cz = V.c[1]; V.fM = [];
    E.ford.forEach((f, fi) => { if (!V.inR(f[0], f[1], 40)) return; const geo = new THREE.CircleGeometry(1, 36), a = geo.attributes.position, ca = Math.cos(f[2]), sa = Math.sin(f[2]);
      for (let i = 0; i < a.count; i++) { const u = a.getX(i) * f[3] / 2 * .86, v = a.getY(i) * f[4] / 2 * .86, x = f[0] + u * ca - v * sa, z = f[1] + u * sa + v * ca; a.setXYZ(i, x - cx, V.hs(x, z) - V.y0 - .05, z - cz) }
      geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: 0x5e4d36, shininess: 60, transparent: true, opacity: .85, side: THREE.DoubleSide })); g.add(m); pkAdd(m, 'ford', { k: 'ford', i: fi }); V.fM[fi] = [m] }) }
  // --- stavby z editoru (stavby.js): stejný vzhled jako ve hře, supermarket jako jednoduchá budova
  function bBld() { const g = layer('bld'), cx = V.c[0], cz = V.c[1], y0 = V.y0; V.bM = []; if (!window.STAVBY || !V.SBi) return;
    for (const [b, bi] of V.SBi) { if (!V.inR(b[0], b[1], 60)) continue; const sub = new THREE.Group(); sub.position.set(-cx, -y0, -cz); g.add(sub);
      try { const W = STAVBY.prep([b], 0); W.colliders(() => ({ cy: 0 })); STAVBY.decor(THREE, sub, W, { MOB: V.mob, preview: true }) } catch (e) { console.warn('stavba 3D', e) }
      const L2 = []; sub.traverse(m => { if (m.isMesh) { pkAdd(m, 'bld', { k: 'bld', i: bi }); L2.push(m) } }); V.bM[bi] = L2 } }
  // --- parkoviště (textura se stáními) a lampy
  function bPark() { const g = layer('park'), cx = V.c[0], cz = V.c[1], y0 = V.y0; V.pM = [];
    for (const [p, pi] of V.PKi) { if (!V.inR(p[0], p[1], 40)) continue; const L = p[3], Wd = p[4], ppm = Math.min(8, 900 / Math.max(L, Wd)), cvs = document.createElement('canvas'); cvs.width = Math.ceil(L * ppm); cvs.height = Math.ceil(Wd * ppm); const g2 = cvs.getContext('2d');
      g2.fillStyle = '#3d3e41'; g2.fillRect(0, 0, cvs.width, cvs.height); g2.strokeStyle = 'rgba(236,234,226,.92)'; g2.lineWidth = Math.max(1.5, .12 * ppm); const lay = MB.parkLay(p), pp = (x, z) => { const l = MB.parkL(p, x, z); return [(l[0] + L / 2) * ppm, (l[1] + Wd / 2) * ppm] };
      for (const q of lay.lines) { const a = pp(q[0], q[1]), b = pp(q[2], q[3]); g2.beginPath(); g2.moveTo(a[0], a[1]); g2.lineTo(b[0], b[1]); g2.stroke() }
      const t = new THREE.CanvasTexture(cvs); t.flipY = false; t.encoding = THREE.sRGBEncoding; const K = MB.parkCorners(p), uv = [[0, 0], [1, 0], [1, 1], [0, 1]], P2 = [], U2 = [];
      for (const i of [0, 2, 1, 0, 3, 2]) { const k = K[i]; P2.push(k[0] - cx, p[7] + p[8] * (k[0] - p[0]) + p[9] * (k[1] - p[1]) - y0 + .05, k[1] - cz); U2.push(...uv[i]) }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U2, 2)); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; g.add(m); pkAdd(m, 'park', { k: 'park', i: pi });
      const L2 = [m]; for (const l of lay.lamps) L2.push(...lamp(g, l[0], l[1], 'park', { k: 'park', i: pi })); V.pM[pi] = L2 } }
  function lamp(g, x, z, ly, e) { const y = gL(x - V.c[0], z - V.c[1]), p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 5.2, 6), M(0x3b3e41)); p.position.set(x - V.c[0], y + 2.6, z - V.c[1]); g.add(p);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, .3), M(0xfff4d8)); hd.position.set(x - V.c[0], y + 5.1, z - V.c[1]); g.add(hd); if (e) { pkAdd(p, ly, e); pkAdd(hd, ly, e) } return [p, hd] }
  // --- mosty (paluba, zábradlí, pilíře mimo silnice pod mostem, opěry, oblouky)
  function bBr() { const g0 = layer('br'), cx = V.c[0], cz = V.c[1], y0 = V.y0;
    const conc = M(0xa9a59c), rl = M(0x6f767d), stl = M(0x4f6f8a), stone = M(0x8d8275), wood = M(0x6e5034);
    for (const q of V.BRall) { const b = q.b; if (!V.inR((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, 60)) continue;
      const L = q.L + 5, ax = b[0] - q.ux * 2.5, az = b[1] - q.uz * 2.5, sl = (b[5] - b[2]) / q.L, ay = b[2] - sl * 2.5, by = b[5] + sl * 2.5, St = b[9] || 0, Wd = b[6] + 1.8, e = q.mi >= 0 ? { k: 'mbr', i: q.mi } : null;
      const g = new THREE.Group(), mx = ax + q.ux * L / 2, mz = az + q.uz * L / 2, yt = (ay + by) / 2; g.position.set(mx - cx, yt - y0, mz - cz); g.rotation.y = -Math.atan2(q.uz, q.ux); g.rotation.z = Math.atan2(by - ay, L); g0.add(g);
      const bx = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); if (e) pkAdd(o, 'br', e) }, dm = St === 3 ? stone : St === 4 ? wood : conc;
      bx(L, St === 3 ? 1.3 : .9, Wd, 0, St === 3 ? -.67 : -.47, 0, dm);
      for (const s of [-1, 1]) { if (St === 3) bx(L, .95, .5, 0, .42, s * (Wd / 2 - .22), stone); else { bx(L, .08, .08, 0, 1.05, s * (Wd / 2 - .1), St === 4 ? wood : rl); for (let x = -L / 2 + .5; x <= L / 2 - .4; x += 2)bx(.1, 1.1, .1, x, .5, s * (Wd / 2 - .1), St === 4 ? wood : rl) } }
      const bed = b[8] - 2.6, np = L > 45 ? Math.floor(L / 16) : L > 20 ? 2 : L > 11 ? 1 : 0, piers = [];
      const blocked = t => { for (const nn of [-Wd / 2 + .6, 0, Wd / 2 - .6]) for (const a2 of [-1, 0, 1]) { const x = ax + q.ux * (t + a2 * .9) - q.uz * nn, z = az + q.uz * (t + a2 * .9) + q.ux * nn; for (const s2 of V.nearSeg(x, z)) { if (V.segQ(x, z, s2)[0] > s2.hw + .4) continue; const dx = s2.bx - s2.ax, dz = s2.bz - s2.az, l = Math.hypot(dx, dz) || 1; if (Math.abs((dx * q.ux + dz * q.uz) / l) < .7) return true } } return false };
      for (let k2 = 1; k2 <= np; k2++) { const t0 = L * k2 / (np + 1); for (const o of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, 8, -8]) { const t = t0 + o; if (t < 3 || t > L - 3 || piers.some(p => Math.abs(p - t) < 4)) continue; if (!blocked(t)) { piers.push(t); break } } }
      for (const t of piers) { const hh = (ay + (by - ay) * t / L) - .9 - bed; if (hh > .5) bx(St === 3 ? 2.2 : 1.2, hh, Wd - 1, t - L / 2, -.9 - hh / 2, 0, St === 4 ? wood : St === 3 ? stone : conc) }
      for (const s of [-1, 1]) { const gyy = V.hs(mx + q.ux * s * L / 2, mz + q.uz * s * L / 2) - yt, hh = Math.max(1, -gyy + 2.5); bx(1.6, hh, Wd + 1.5, s * (L / 2 - .4), -.9 - hh / 2 + .5, 0, St === 3 ? stone : conc) }
      if (((St === 0 && b[7]) || St === 2) && L > (St === 2 ? 8 : 12)) { const hA = Math.min(St === 2 ? 9 : 7, L * .22); for (const s of [-1, 1]) { const pts = []; for (let k2 = 0; k2 <= 16; k2++) { const t = k2 / 16; pts.push(new THREE.Vector3(-L / 2 + 1 + t * (L - 2), hA * 4 * t * (1 - t) + .2, s * (Wd / 2 + .15))) }
        const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .32, 6), stl); tb.castShadow = true; g.add(tb); if (e) pkAdd(tb, 'br', e) } } } }
  // --- domy: stěny a střechy do dvou geometrií; u každého domu se pamatuje rozsah vrcholů (výběr paprskem, schování při tažení)
  function bHouse() { const S = V.S, E = S.E, g = layer('house'), cx = V.c[0], cz = V.c[1], y0 = V.y0, hs = V.hs, WAL = { p: [], c: [], st: [], id: [] }, ROF = { p: [], c: [], st: [], id: [] };
    const push = (Acc, geo, co) => { const gg = geo.index ? geo.toNonIndexed() : geo, a = gg.attributes.position; for (let i = 0; i < a.count; i++) { Acc.p.push(a.getX(i), a.getY(i), a.getZ(i)); Acc.c.push(co[0], co[1], co[2]) } };
    const boxAt = (Acc, x, z, ux, uz, w, d, ya, yb, co) => { const geo = new THREE.BoxGeometry(w, yb - ya, d); geo.rotateY(-Math.atan2(uz, ux)); geo.translate(x - cx, (ya + yb) / 2 - y0, z - cz); push(Acc, geo, co) };
    const tri = (Acc, a, b2, c2, co) => { for (const q of [a, b2, c2]) { Acc.p.push(...q); Acc.c.push(...co) } };
    const shp = r => { const a = []; for (let i = 0; i < r.length; i += 2)a.push(new THREE.Vector2(r[i] - cx, -(r[i + 1] - cz))); return a };
    const mark = (Acc, hi) => { Acc.st.push(Acc.p.length / 3); Acc.id.push(hi) };
    E.houses.forEach((b, hi) => { const p = b[9]; let ok = false; for (let i = 0; i < p.length; i += 2)if (V.inR(p[i], p[i + 1], 10)) { ok = true; break } if (!ok) return;
      mark(WAL, hi); mark(ROF, hi);
      const [, rt, yb0, yt, rh, wc, rc, ins, box] = b; let yb = yb0, gs = 0, gn = 0; for (let i = 0; i < p.length; i += 2) { const gq = hs(p[i], p[i + 1]); gs += gq; gn++; if (gq - .5 < yb) yb = gq - .5 } const gm = gs / gn, Wc = lin(wc), Rc = lin(rc);
      let sh; try { sh = new THREE.Shape(shp(p)); for (const hl of b[10] || []) sh.holes.push(new THREE.Path(shp(hl))) } catch (e) { return }
      try { const geo = new THREE.ExtrudeGeometry(sh, { depth: yt - yb, bevelEnabled: false }); geo.rotateX(-PI / 2); geo.translate(0, yb - y0, 0); push(WAL, geo, Wc) } catch (e) { }
      if (rt === 0 || (rt === 2 && !(rh > 0))) { try { const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-PI / 2); geo.translate(0, yt - y0 + .02, 0); push(ROF, geo, Rc.map(v => v * .9)) } catch (e) { } }
      else if (rt === 2) { try { const geo = new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelThickness: rh, bevelSize: ins, bevelOffset: -ins, bevelSegments: 1 }); geo.rotateX(-PI / 2); geo.translate(0, yt - y0 - .05, 0); push(ROF, geo, Rc) } catch (e) { } }
      else if ((rt === 1 || rt === 3 || rt === 4) && box) { const G = MB.roofTris(b, yt), F = G.F, L3 = p3 => [p3[0] - cx, p3[1] - y0, p3[2] - cz];   // sedlová, pultová, stanová (sklon a hřeben z editoru)
        for (let k = 0; k < G.R.length; k += 3) tri(ROF, L3(G.R[k]), L3(G.R[k + 1]), L3(G.R[k + 2]), Rc); for (let k = 0; k < G.W.length; k += 3) tri(WAL, L3(G.W[k]), L3(G.W[k + 1]), L3(G.W[k + 2]), Wc);
        if (rt === 1 && (b[11] === 'dom' || b[11] === 'dvg')) boxAt(WAL, F.O[0] + F.ux * F.L * .22 + F.vx * F.Wd * .12, F.O[1] + F.uz * F.L * .22 + F.vz * F.Wd * .12, F.ux, F.uz, .7, .7, yt + G.rise * .4, G.top + .9, lin(0x8a4c3a)) }
      if (b[11] && box) preX(b, box, yt, gm, (...a) => boxAt(WAL, ...a)) });
    V.hR = { W: WAL, R: ROF };
    for (const Acc of [WAL, ROF]) { if (!Acc.p.length) continue; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(Acc.p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(Acc.c, 3)); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; g.add(m); Acc.geo = geo; Acc.p = null; Acc.c = null;
      const st = Acc.st, id = Acc.id; pkAdd(m, 'house', h => { const v = h.faceIndex * 3; let lo = 0, hi = st.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (st[mid] <= v) lo = mid; else hi = mid - 1 } return id[lo] != null ? { k: 'house', i: id[lo] } : null }) } }
  function frame4(box) { const P4 = [0, 1, 2, 3].map(i => [box[i * 2], box[i * 2 + 1]]); let [Aa, B, Cc, Dd] = P4; if (Math.hypot(B[0] - Aa[0], B[1] - Aa[1]) < Math.hypot(Cc[0] - B[0], Cc[1] - B[1]))[Aa, B, Cc, Dd] = [B, Cc, Dd, Aa];
    const L = Math.hypot(B[0] - Aa[0], B[1] - Aa[1]), Wd = Math.hypot(Dd[0] - Aa[0], Dd[1] - Aa[1]); return { L, Wd, ux: (B[0] - Aa[0]) / L, uz: (B[1] - Aa[1]) / L, vx: (Dd[0] - Aa[0]) / Wd, vz: (Dd[1] - Aa[1]) / Wd, O: [(Aa[0] + Cc[0]) / 2, (Aa[1] + Cc[1]) / 2] } }
  function preX(b, box, y1, gm, bA) { const pre = b[11], { L, Wd, ux, uz, vx, vz, O } = frame4(box); let s = 1, bd = 1e9;
    for (const sg of V.SEG) { if (sg.farm) continue; const d = Math.hypot(sg.ax - O[0], sg.az - O[1]); if (d < bd) { bd = d; s = ((sg.ax - O[0]) * vx + (sg.az - O[1]) * vz) >= 0 ? 1 : -1 } }
    const at = (u, v) => [O[0] + ux * u + vx * v, O[1] + uz * u + vz * v], bU = (u, v, w, d, ya, yb, co) => { const p = at(u, v); bA(p[0], p[1], ux, uz, w, d, ya, yb, co) }, fw = s * Wd / 2;
    const cS = lin(0xb9b4aa), cP = lin(0x7f8b96), cD = lin(0x5a4636), cC = lin(0x9a9690), cG = lin(0x6d6f72), cO = lin(0xe0dcd2);
    const door = (u, w) => bU(u, fw + s * .04, w, .1, gm + .05, gm + 2.35, cD), canopy = (u, w, d, y) => bU(u, fw + s * d / 2, w, d, y, y + .16, cC);
    if (pre === 'pan') { const n2 = Math.max(1, Math.round((y1 - gm - .6) / 2.8)), m = Math.max(1, Math.floor((L - 6) / 6)); for (let k = 1; k < n2; k++) { const yb = gm + .35 + 2.8 * k; for (let q = 0; q < m; q++) { const u = -(m - 1) * 3 + q * 6; if (Math.abs(u) < 2.2) continue; bU(u, fw + s * .65, 2.8, 1.3, yb, yb + .16, cS); bU(u, fw + s * 1.27, 2.8, .07, yb + .16, yb + 1.05, cP) } } door(0, 1.8); canopy(0, 3.4, 1.7, gm + 2.75) }
    else if (pre === 'dvg') { for (const u of [-L / 4, L / 4]) { door(u, 1.1); canopy(u, 2, 1.2, gm + 2.55) } const p = at(L / 2 + .04, 0); bA(p[0], p[1], vx, vz, 2.7, .1, gm + .05, gm + 2.3, cG) }
    else if (pre === 'dom') { door(0, 1.05); canopy(0, 2.8, 1.9, gm + 2.55); for (const e of [-1, 1]) bU(e * 1.25, fw + s * 1.75, .14, .14, gm, gm + 2.55, cO) } }
  // --- ploty (mezery tam, kde vede cesta)
  function bFen() { const S = V.S, E = S.E, g = layer('fen'), cx = V.c[0], cz = V.c[1], FC = [0x8a6a44, 0x22352a, 0x2f5a27, 0xbab4a8, 0x9aa3a8, 0xb9b4aa], byS = [[], [], [], [], [], []];
    E.fen.forEach((f, fi) => { const st2 = Math.max(0, Math.min(5, f[0] | 0)), hh = f[1] || MB.FEN[st2].h; for (const q of MB.fenPanels(f)) { if (!V.inR(q[0], q[1], 8)) continue; const tx = Math.cos(q[2]), tz = -Math.sin(q[2]); let gap = false; for (const s2 of [-.45, 0, .45]) if (V.onRoad(q[0] + tx * q[3] * s2, q[1] + tz * q[3] * s2, .3)) { gap = true; break } if (!gap) byS[st2].push([q[0], q[1], q[2], q[3], hh, fi]) } });
    const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc3 = new THREE.Vector3(), pv3 = new THREE.Vector3();
    byS.forEach((L, k) => { if (!L.length) return; const geo = new THREE.BoxGeometry(1, 1, k === 2 ? .8 : k === 5 ? .12 : .06); geo.translate(0, .5, 0);
      const mat = k === 4 ? new THREE.MeshLambertMaterial({ color: FC[k], transparent: true, opacity: .55 }) : M(FC[k]), im = new THREE.InstancedMesh(geo, mat, L.length), ids = L.map(f => f[5]);
      L.forEach((f, i) => { qq.setFromAxisAngle(up, f[2]); pv3.set(f[0] - cx, gL(f[0] - cx, f[1] - cz) - .05, f[1] - cz); sc3.set(f[3], f[4], 1); m4.compose(pv3, qq, sc3); im.setMatrixAt(i, m4) }); im.castShadow = k !== 4; g.add(im); pkAdd(im, 'fen', h => h.instanceId != null ? { k: 'fen', i: ids[h.instanceId] } : null);
      if (k === 4 || k === 5 || k < 2) { const pg = new THREE.BoxGeometry(k === 5 ? .2 : .08, 1, k === 5 ? .2 : .08); pg.translate(.5, .5, 0); const pm = new THREE.InstancedMesh(pg, M(k === 4 ? 0x8f989d : k === 5 ? 0xa9a49a : 0x3b3e41), L.length);
        L.forEach((f, i) => { qq.setFromAxisAngle(up, f[2]); pv3.set(f[0] - cx, gL(f[0] - cx, f[1] - cz) - .05, f[1] - cz); sc3.set(f[3], f[4] * (k === 4 ? 1.15 : 1.05), 1); m4.compose(pv3, qq, sc3); pm.setMatrixAt(i, m4) }); g.add(pm) } }) }
  // --- stromy, keře, lampy a objekty z editoru (vybírají se) + lesní stromy z mapy
  function bVeg() { const S = V.S, E = S.E, D = S.D, g = layer('veg'), cx = V.c[0], cz = V.c[1]; V.oM = []; V.tI = [];
    const TR = [], PN = [], FO = [], OB = [];
    E.objs.forEach((o, oi) => { if (!V.inR(o[1], o[2], 3)) return; if (o[0] === 'tree' || o[0] === 'bush') TR.push([o[1], o[2], (o[4] || 1) * (o[0] === 'bush' ? .45 : 1), oi]); else if (o[0] === 'pine') PN.push([o[1], o[2], o[4] || 1, oi]); else if (o[0] === 'lamp') V.oM[oi] = lamp(g, o[1], o[2], 'veg', { k: 'obj', i: oi }); else OB.push([o, oi]) });
    for (const t of D.f || []) { if (!V.inR(t[0], t[1], 3) || V.onRoad(t[0], t[1], 2)) continue; let bad = false; for (const [p] of V.PKi) { const l = MB.parkL(p, t[0], t[1]); if (Math.abs(l[0]) < p[3] / 2 + 2 && Math.abs(l[1]) < p[4] / 2 + 2) { bad = true; break } } if (!bad) FO.push([t[0], t[1], .9 + (Math.abs(Math.sin(t[0] * 12.9 + t[1] * 78.2)) * .6)]) }
    const inst = (geo, mat, L, pick) => { if (!L.length) return; const im = new THREE.InstancedMesh(geo, mat, L.length), m4 = new THREE.Matrix4(); L.forEach((t, i) => { m4.makeScale(t[2], t[2], t[2]); m4.setPosition(t[0] - cx, gL(t[0] - cx, t[1] - cz) - .1, t[1] - cz); im.setMatrixAt(i, m4); if (pick) (V.tI[t[3]] = V.tI[t[3]] || []).push([im, i]) }); im.castShadow = true; g.add(im);
      if (pick) pkAdd(im, 'veg', h => h.instanceId != null ? { k: 'obj', i: L[h.instanceId][3] } : null) };
    const crown = new THREE.SphereGeometry(2.6, 8, 6); crown.translate(0, 5, 0); const trunk = new THREE.CylinderGeometry(.18, .25, 3, 6); trunk.translate(0, 1.5, 0); const cone = new THREE.ConeGeometry(2.2, 7.5, 7); cone.translate(0, 5.2, 0); const ptr = new THREE.CylinderGeometry(.15, .2, 1.8, 6); ptr.translate(0, .9, 0);
    inst(crown, M(0x4a7a34), TR, 1); inst(trunk, M(0x5b4632), TR, 1); inst(cone, M(0x2e5a34), PN, 1); inst(ptr, M(0x4b3a2a), PN, 1); inst(cone.clone(), M(0x2e5a34), FO); inst(ptr.clone(), M(0x4b3a2a), FO);
    for (const [o, oi] of OB) { const C = MB.OBJ[o[0]] && MB.OBJ[o[0]].col, s = o[4] || 1; let m;
      if (o[0] === 'cone') { m = new THREE.Mesh(new THREE.ConeGeometry(.2 * s, .7 * s, 8), M(0xff6a1a)); m.position.set(o[1] - cx, gL(o[1] - cx, o[2] - cz) + .35 * s, o[2] - cz) }
      else { if (!C) continue; m = new THREE.Mesh(new THREE.BoxGeometry(2 * C[0] * s, C[2] * s, 2 * C[1] * s), M(o[0] === 'car' ? 0x8a1f1f : o[0] === 'stop' ? 0x5d7fa3 : o[0] === 'container' ? 0x3f6b45 : 0xb0a58f)); m.position.set(o[1] - cx, gL(o[1] - cx, o[2] - cz) + C[2] * s / 2, o[2] - cz); m.rotation.y = o[3] || 0 }
      m.castShadow = true; g.add(m); pkAdd(m, 'veg', { k: 'obj', i: oi }); V.oM[oi] = [m] } }
  function sunUpd() { const R = V.R, s = V.sun, sh = s.shadow.camera; s.position.set(-R * .6, R * 1.1, -R * .4); s.target.position.set(0, 0, 0); s.target.updateMatrixWorld(); sh.left = sh.bottom = -R; sh.right = sh.top = R; sh.near = 10; sh.far = R * 4; sh.updateProjectionMatrix(); V.sc.fog.near = R * 1.25; V.sc.fog.far = R * 3.2 }

  // ---------------------------------------------------------------- přestavba
  const ALL = ['pv', 'ter', 'rib', 'wat', 'ford', 'park', 'bld', 'br', 'house', 'fen', 'veg'];
  function buildNow(set) { const S = V.S; if (!S || !S.E) return; const t0 = performance.now();
    const tm = V.tm = {}, run = (k, f) => { if (!set.has(k)) return; const t = performance.now(); f(); tm[k] = Math.round(performance.now() - t) };
    run('pv', compute); run('ter', bTer); if (set.has('pnt') && !set.has('ter')) terLive([V.c[0] - V.R, V.c[1] - V.R, V.c[0] + V.R, V.c[1] + V.R], true);
    run('rib', bRib); run('wat', bWater); run('ford', bFord); run('park', bPark); run('bld', bBld); run('br', bBr); run('house', bHouse); run('fen', bFen); run('veg', bVeg);
    V.ms = Math.round(performance.now() - t0); req() }
  function rebuild(set, center) { if (!V.need) V.need = new Set(); for (const k of set) V.need.add(k); if (center) V.nc = center; clearTimeout(V.rt);
    V.rt = setTimeout(() => { if (!V.need || !V.on) return; chip(V.nc ? '⏳ Stavím okolí…' : '⏳ Stavím 3D…');
      setTimeout(() => { const s = V.need; V.need = null; if (!s || !V.on) { chip(null); return } if (V.nc) { V.c = V.nc; V.nc = null; V.T = null; ALL.forEach(k => s.add(k)) } try { buildNow(s); if (s.has('pv')) { sunUpd(); tgtY() } } catch (e) { console.error(e); V.U.toast('3D se nepodařilo postavit: ' + e.message, 6000) } chip(null); req() }, 16) }, 0) }
  function chip(t) { V.chip.textContent = t || ''; V.chip.style.display = t ? 'block' : 'none' }
  // posun po mapě: když se cíl kamery vzdálí od středu postaveného okolí, okolí se postaví znovu kolem cíle
  function streamChk(delay) { clearTimeout(V.st); V.st = setTimeout(() => { if (!V.on || !V.c) return; if (Math.hypot(V.tw[0] - V.c[0], V.tw[1] - V.c[1]) > V.R * .38) rebuild([], [V.tw[0], V.tw[1]]) }, delay || 60) }
  // změna v editoru → vrstvy k přestavbě
  function changed(ch) { if (!V || !V.on || !V.c) return; if (!ch) { rebuild(ALL); return } const s = new Set();
    for (const c of ch) { if (c.op === 'ter') ALL.forEach(k => s.add(k)); else if (c.op === 'pnt') s.add('pnt'); else if (c.col === 'houses') s.add('house'); else if (c.col === 'objs') s.add('veg'); else if (c.col === 'fen') s.add('fen'); else if (c.col === 'races' || c.col === 'sqa') continue; else ALL.forEach(k => s.add(k)) }
    if (s.size) rebuild(s) }

  // ================================================================ překryv: výběr, úchyty, rozkreslené, štětec, „duch“ taženého prvku
  function mkTex() { const T = {}, mk = (k, f, sz) => { const c = document.createElement('canvas'); c.width = c.height = sz || 64; f(c.getContext('2d'), c.width); const t = new THREE.CanvasTexture(c); t._keep = true; const m = new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, sizeAttenuation: false, transparent: true }); m._keep = true; T[k] = m };
    const sq = col => (g, s) => { g.fillStyle = '#0b0d10'; g.fillRect(s * .14, s * .14, s * .72, s * .72); g.fillStyle = col; g.fillRect(s * .24, s * .24, s * .52, s * .52) };
    const ci = (col, rr) => (g, s) => { g.fillStyle = '#0b0d10'; g.beginPath(); g.arc(s / 2, s / 2, s * (rr || .38), 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(s / 2, s / 2, s * (rr || .38) - s * .1, 0, 7); g.fill() };
    mk('sq', sq('#ffffff')); mk('sqOn', sq('#f2b632')); mk('ci', ci('#ffffff', .3)); mk('rot', ci('#27e0d0'));
    mk('up', (g, s) => { ci('#e07a2e', .42)(g, s); g.fillStyle = '#fff'; g.font = 'bold ' + (s * .55) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('↕', s / 2, s / 2 + s * .03) });
    mk('rmp', (g, s) => { g.fillStyle = '#0b0d10'; g.beginPath(); g.moveTo(s / 2, s * .06); g.lineTo(s * .94, s / 2); g.lineTo(s / 2, s * .94); g.lineTo(s * .06, s / 2); g.fill(); g.fillStyle = '#e07a2e'; g.beginPath(); g.moveTo(s / 2, s * .2); g.lineTo(s * .8, s / 2); g.lineTo(s / 2, s * .8); g.lineTo(s * .2, s / 2); g.fill() });
    T.line = new THREE.LineBasicMaterial({ color: 0x27e0d0, depthTest: false, transparent: true }); T.line._keep = true; T.lineO = new THREE.LineBasicMaterial({ color: 0xe07a2e, depthTest: false, transparent: true }); T.lineO._keep = true; T.lineY = new THREE.LineBasicMaterial({ color: 0xf2b632, depthTest: false, transparent: true }); T.lineY._keep = true;
    T.ghost = new THREE.MeshBasicMaterial({ color: 0x27e0d0, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide }); T.ghost._keep = true;
    T.hl = new THREE.MeshBasicMaterial({ color: 0x27e0d0, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); T.hl._keep = true;
    return T }
  function ovClear() { const o = V.ov; for (let i = o.children.length - 1; i >= 0; i--) { const c = o.children[i]; o.remove(c); if (c.geometry && !c.isSprite) c.geometry.dispose(); if (c.material && !c.material._keep) { if (c.material.map) c.material.map.dispose(); c.material.dispose() } } }
  function overlay() { const S = V.S, E = S.E, T = V.tex, O = V.ov, cx = V.c[0], cz = V.c[1], y0 = V.y0, H = V.cv.clientHeight || 600, PXS = (S.ph ? 21 : 13) * 2 * TF / H; ovClear();
    const P3 = (x, z, yw) => new THREE.Vector3(x - cx, (yw != null ? yw : hY(x, z)) - y0, z - cz);
    const spr = (m, x, z, yw, k) => { const s = new THREE.Sprite(m); s.position.copy(P3(x, z, yw)); s.scale.setScalar(PXS * (k || 1)); s.renderOrder = 12; O.add(s) };
    const line = (pts, m, closed) => { if (pts.length < 2) return; const geo = new THREE.BufferGeometry().setFromPoints(closed ? pts.concat([pts[0]]) : pts), l = new THREE.Line(geo, m); l.renderOrder = 11; O.add(l) };
    const drape = (P, dy, m, closed) => { const pts = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (i === P.length - 1 && !closed) { pts.push(P3(a[0], a[1], gW(a[0], a[1]) + dy)); break } const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; pts.push(P3(x, z, gW(x, z) + dy)) } } line(pts, m, closed) };
    const circ = (x, z, r, m) => { const P = []; for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * PI; P.push([x + Math.cos(a) * r, z + Math.sin(a) * r]) } drape(P, .3, m, true) };
    const pairs = F => { const P = []; for (let q = 0; q < F.length; q += 2)P.push([F[q], F[q + 1]]); return P };
    const sel = S.sel, so = sel && S.api.ent(sel), d = S.drag, ghost = d && d.go && d.c && /^(hm|hv|om|pm|rot)$/.test(d.k);
    // schovat původní tvar taženého prvku (nový tvar ukazuje duch)
    const want = ghost ? { k: d.c.col === 'houses' ? 'house' : d.c.col === 'objs' ? 'obj' : d.c.col, i: d.c.i } : null;
    if (want) { if (!(V.hid && want.k === V.hid.k && want.i === V.hid.i)) { unhide(); hide(want) } } else if (V.hid && !V.need) unhide();
    const pend = !want && V.hid && V.need && sel && (sel.k === V.hid.k) && sel.i === V.hid.i;   // puštěno, vrstva se teprve přestaví: duch zůstává
    if (so) { const k = sel.k;
      if (k === 'road' || k === 'farm') { const P = S.api.dens(so), hw = k === 'road' ? MB.rhw(so) + (so.sw ? MB.rsw(so) : 0) : MB.fhw(so); ribbonHL(P, hw); drape(P, .4, T.line); for (let j = 0; j < so.S.length - 1; j++)spr(T.ci, (so.S[j][0] + so.S[j + 1][0]) / 2, (so.S[j][1] + so.S[j + 1][1]) / 2, null, .8); so.S.forEach((p, j) => spr(sel.v === j ? T.sqOn : T.sq, p[0], p[1])) }
      if (k === 'house') { houseGhost(so, ghost || pend); const P = pairs(so[9]); for (let q = 0; q < P.length; q++) { const a = P[q], b = P[(q + 1) % P.length]; spr(T.ci, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, null, .8) } P.forEach((p, q) => spr(sel.v === q ? T.sqOn : T.sq, p[0], p[1])); rotH(spr, line, P3);
        const m = hInfo(sel.i); if (m && !ghost) { const HH = hHandles(sel.i), pp = HH.map(q => proj(q.x, q.y, q.z)), close = HH.length > 1 && pp[0] && pp[1] && Math.hypot(pp[0][0] - pp[1][0], pp[0][1] - pp[1][1]) < (S.ph ? 150 : 120);
          const fm = v => v.toFixed(1).replace('.', ','), lw = 'zdi ' + fm(m.wh) + ' m', lr = m.pitch.toFixed(0) + '° · ' + fm(m.rise) + ' m';
          HH.forEach((q, k) => { line([P3(q.x, q.z, q.y - (q.k === 'wh' ? Math.min(2.5, m.wh * .4) : .6)), P3(q.x, q.z, q.y + .4)], T.lineO); spr(T.up, q.x, q.z, q.y, 1.6);
            if (!close) txt(q.k === 'wh' ? lw : lr, q.x, q.z, q.y + Math.max(2.2, V.S.m3.mpp * 30)); else if (k === HH.length - 1) txt(lw + ' · ' + lr, q.x, q.z, q.y + Math.max(2.2, V.S.m3.mpp * 30)) }) } }
      if (k === 'wat') { const P = so.S, cl = so.t === 'l'; if (cl) drape(P, .35, T.line, true); else { const dn = MB.watDense(so); ribbonHL(dn.P, Math.max(1.2, dn.hw.reduce((a, b) => a + b, 0) / (dn.hw.length || 1))); drape(dn.P, .4, T.line) }
        const nn = cl ? P.length : P.length - 1; for (let j = 0; j < nn; j++) { const q = P[(j + 1) % P.length]; spr(T.ci, (P[j][0] + q[0]) / 2, (P[j][1] + q[1]) / 2, null, .8) } P.forEach((p, j) => spr(sel.v === j ? T.sqOn : T.sq, p[0], p[1])) }
      if (k === 'fen') { const P = pairs(so[2]), hh = so[1] || MB.FEN[so[0] | 0].h; drape(P, .3, T.line); drape(P, hh, T.line); for (let q = 0; q < P.length - 1; q++)spr(T.ci, (P[q][0] + P[q + 1][0]) / 2, (P[q][1] + P[q + 1][1]) / 2, null, .8); P.forEach((p, q) => spr(sel.v === q ? T.sqOn : T.sq, p[0], p[1])) }
      if (k === 'obj') { const r = so[0] === 'tree' || so[0] === 'pine' ? 2.6 * (so[4] || 1) : Math.max(1, ((MB.OBJ[so[0]] && MB.OBJ[so[0]].col) || [.6, .6])[0] * (so[4] || 1) + .6); circ(so[1], so[2], r, T.line); if (ghost || pend) objGhost(so, P3); rotH(spr, line, P3) }
      if (k === 'bld' && window.STAVBY) { drape(STAVBY.corners(so), .4, T.line, true); drape(STAVBY.corners(so, STAVBY.pad(so)), .2, T.line, true); rotH(spr, line, P3) }
      if (k === 'park') { const K = MB.parkCorners(so); drape(K, .35, T.line, true); if (ghost) for (const q of MB.parkLay(so).lines) drape([[q[0], q[1]], [q[2], q[3]]], .3, T.line); rotH(spr, line, P3) }
      if (k === 'ford') { const P = []; for (let a = 0; a < 48; a++) { const t = a / 48 * 2 * PI, u = Math.cos(t) * so[3] / 2, v = Math.sin(t) * so[4] / 2, ca = Math.cos(so[2]), sa = Math.sin(so[2]); P.push([so[0] + u * ca - v * sa, so[1] + u * sa + v * ca]) } drape(P, .3, T.line, true); rotH(spr, line, P3) }
      if (k === 'mbr') { const m = mbrInfo(sel.i); if (m) { const b = m.b; line([P3(b[0], b[1], m.ya + .4), P3(b[2], b[3], m.yb + .4)], T.lineO); spr(T.sq, b[0], b[1], bry(sel.i, 0) || null); spr(T.sq, b[2], b[3], bry(sel.i, 2) || null);
        for (const q of bHandles(sel.i)) { if (q.k === 'h') { line([P3(q.x, q.z, m.my + .4), P3(q.x, q.z, q.y)], T.lineO); spr(T.up, q.x, q.z, q.y, 1.7); txt((m.h > 0 ? '↑ ' + String(m.h).replace('.', ',') + ' m' : 'rovně'), q.x, q.z, q.y + Math.max(2.8, V.S.m3.mpp * 34)) } else { const e = q.k === 'r0' ? [b[0], b[1]] : [b[2], b[3]]; drape([[q.x, q.z], e], .3, T.lineO); spr(T.rmp, q.x, q.z, q.y, 1.4) } }
        if (V.bd && V.bd.k !== 'h') { const q = bHandles(sel.i).find(h => h.k === V.bd.k); if (q) txt('náběh ' + (V.bd.k === 'r0' ? m.r0 : m.r1) + ' m', q.x, q.z, q.y + 3) } } } }
    // rozkreslené
    const dr = S.draw, ms = S.snap ? [S.snap[0], S.snap[1]] : S.mouse;
    if (dr && (dr.k === 'road' || dr.k === 'fen') && dr.P.length) { const P = dr.P.concat(ms ? [ms] : []); drape(P, .45, dr.k === 'road' ? T.lineY : T.line); if (dr.k === 'road' && P.length > 1) ribbonHL(P, typeof S.rcls === 'string' ? (S.rcls === 'o' ? 2.4 : 2) : MB.CLS[S.rcls].hw); dr.P.forEach(p => spr(T.sq, p[0], p[1])) }
    if (dr && dr.k === 'wat' && dr.P.length) { const P = dr.P.concat(ms ? [ms] : []); drape(P, .45, T.line); if (P.length > 1) ribbonHL(P, S.wW != null ? S.wW : (MB.WAT[dr.t] || MB.WAT.r).hw); dr.P.forEach(p => spr(T.sq, p[0], p[1])) }
    if (dr && dr.k === 'wpoly' && dr.P.length) { const P = dr.P.concat(S.mouse ? [S.mouse] : []); drape(P, .4, T.line, P.length > 2); dr.P.forEach(p => spr(T.sq, p[0], p[1])) }
    if (dr && dr.k === 'poly' && dr.P.length) { const P = dr.P.concat(S.mouse ? [S.mouse] : []); drape(P, .4, T.line, P.length > 2); dr.P.forEach(p => spr(T.sq, p[0], p[1])) }
    if (dr && dr.k === 'rect' && dr.b) { const a = dr.a, b = dr.b; drape([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], .4, T.line, true) }
    if (dr && dr.k === 'bridge' && dr.a) { const m2 = ms; spr(T.sq, dr.a[0], dr.a[1]); if (m2) line([P3(dr.a[0], dr.a[1], gW(dr.a[0], dr.a[1]) + .6), P3(m2[0], m2[1], gW(m2[0], m2[1]) + .6)], T.lineO) }
    if (S.snap && (S.tool === 'road' || S.tool === 'bridge' || S.tool === 'fence' || (d && /rv|fv/.test(d.k)))) circ(S.snap[0], S.snap[1], Math.max(1.2, V.S.m3.mpp * (S.ph ? 14 : 9)), T.line);
    if (S.tool === 'ter' && S.tmode !== 'ford' && S.mouse) { const m = S.tmode === 'paint' ? new THREE.LineBasicMaterial({ color: MB.PNT[S.pval] ? MB.PNT[S.pval].col : '#fff', depthTest: false, transparent: true }) : T.lineY; circ(S.mouse[0], S.mouse[1], S.brR, m); circ(S.mouse[0], S.mouse[1], S.brR * .5, m) }
    if (S.tp && d && d.go && /rv|hv|mv|fv/.test(d.k) && S.mouse) circ(S.mouse[0], S.mouse[1], Math.max(1.5, V.S.m3.mpp * 26), T.lineY) }
  function ribbonHL(P, hw) { const cx = V.c[0], cz = V.c[1], A = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * hw, nz = (b[0] - a[0]) / l * hw, ya = gW(a[0], a[1]) - V.y0 + .3, yb = gW(b[0], b[1]) - V.y0 + .3;
      A.push(a[0] + nx - cx, ya, a[1] + nz - cz, a[0] - nx - cx, ya, a[1] - nz - cz, b[0] - nx - cx, yb, b[1] - nz - cz, a[0] + nx - cx, ya, a[1] + nz - cz, b[0] - nx - cx, yb, b[1] - nz - cz, b[0] + nx - cx, yb, b[1] + nz - cz) }
    if (!A.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); const m = new THREE.Mesh(geo, V.tex.hl); m.renderOrder = 9; V.ov.add(m) }
  function rotH(spr, line, P3) { const rh = V.S.api.rotHandle(); if (!rh) return; line([P3(rh[2], rh[3]), P3(rh[0], rh[1])], V.tex.line); spr(V.tex.rot, rh[0], rh[1]) }
  function houseGhost(b, fill) { const cx = V.c[0], cz = V.c[1], P = b[9], shp = r => { const a = []; for (let i = 0; i < r.length; i += 2)a.push(new THREE.Vector2(r[i] - cx, -(r[i + 1] - cz))); return a }; let yb = 1e9; for (let i = 0; i < P.length; i += 2)yb = Math.min(yb, gW(P[i], P[i + 1]) - .3); const yt = Math.max(yb + 2.5, b[3] + (b[1] ? (b[4] || 0) * .6 : 0));
    try { const sh = new THREE.Shape(shp(P)); for (const hl of b[10] || []) sh.holes.push(new THREE.Path(shp(hl))); const geo = new THREE.ExtrudeGeometry(sh, { depth: yt - yb, bevelEnabled: false }); geo.rotateX(-PI / 2); geo.translate(0, yb - V.y0, 0);
      if (fill) { const m = new THREE.Mesh(geo, V.tex.ghost); m.renderOrder = 9; V.ov.add(m) } const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), V.tex.line); e.renderOrder = 11; V.ov.add(e); if (!fill) geo.dispose() } catch (e) { } }
  function objGhost(o, P3) { const C = (MB.OBJ[o[0]] && MB.OBJ[o[0]].col) || [.6, .6, 1.2], s = o[4] || 1, tr = o[0] === 'tree' || o[0] === 'pine' || o[0] === 'bush', geo = tr ? new THREE.SphereGeometry(2.4 * s * (o[0] === 'bush' ? .45 : 1), 10, 8) : new THREE.BoxGeometry(2 * C[0] * s, C[2] * s, 2 * C[1] * s), m = new THREE.Mesh(geo, V.tex.ghost);
    m.position.copy(P3(o[1], o[2], gW(o[1], o[2]) + (tr ? 4.5 * s : C[2] * s / 2))); m.rotation.y = o[3] || 0; m.renderOrder = 9; V.ov.add(m) }
  const TXC = new Map();
  function txt(t, x, z, yw) { let m = TXC.get(t); if (!m) { const c = document.createElement('canvas'), g0 = c.getContext('2d'); g0.font = 'bold 34px system-ui'; const tw = Math.ceil(g0.measureText(t).width), cw = Math.max(128, Math.min(1024, Math.pow(2, Math.ceil(Math.log2(tw + 34))))); c.width = cw; c.height = 64; const g = c.getContext('2d'); g.font = 'bold 34px system-ui'; const w = Math.min(cw - 6, tw + 26); g.fillStyle = 'rgba(11,13,16,.86)'; g.beginPath(); g.roundRect ? g.roundRect((cw - w) / 2, 6, w, 52, 14) : g.rect((cw - w) / 2, 6, w, 52); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, cw / 2, 33);
      const tx = new THREE.CanvasTexture(c); tx._keep = true; m = new THREE.SpriteMaterial({ map: tx, depthTest: false, depthWrite: false, sizeAttenuation: false, transparent: true }); m._keep = true; TXC.set(t, m); if (TXC.size > 60) { const [k0, m0] = TXC.entries().next().value; m0.map.dispose(); m0.dispose(); TXC.delete(k0) } }
    const s = new THREE.Sprite(m), H = V.cv.clientHeight || 600, k = (V.S.ph ? 30 : 22) * 2 * TF / H; s.position.set(x - V.c[0], yw - V.y0, z - V.c[1]); s.scale.set(k * m.map.image.width / 64, k, 1); s.renderOrder = 13; V.ov.add(s) }
  // schování původního prvku během tažení
  function hide(w) { const L = w.k === 'house' ? null : w.k === 'obj' ? V.oM && V.oM[w.i] : w.k === 'park' ? V.pM && V.pM[w.i] : w.k === 'bld' ? V.bM && V.bM[w.i] : w.k === 'ford' ? V.fM && V.fM[w.i] : null;
    if (w.k === 'house' && V.hR) { const sv = []; for (const Acc of [V.hR.W, V.hR.R]) { if (!Acc.geo) continue; const k = Acc.id.indexOf(w.i); if (k < 0) continue; const s0 = Acc.st[k], s1 = k + 1 < Acc.st.length ? Acc.st[k + 1] : Acc.geo.attributes.position.count, a = Acc.geo.attributes.position; const ys = new Float32Array(s1 - s0); for (let v = s0; v < s1; v++) { ys[v - s0] = a.getY(v); a.setY(v, -9999) } a.needsUpdate = true; sv.push([a, s0, ys]) } V.hid = { k: w.k, i: w.i, sv }; return }
    if (w.k === 'obj' && V.tI && V.tI[w.i]) { const sv = []; for (const [im, ii] of V.tI[w.i]) { const m4 = new THREE.Matrix4(); im.getMatrixAt(ii, m4); sv.push([im, ii, m4.clone()]); m4.makeScale(0, 0, 0); im.setMatrixAt(ii, m4); im.instanceMatrix.needsUpdate = true } V.hid = { k: w.k, i: w.i, im: sv }; return }
    if (L) { L.forEach(m => m.visible = false); V.hid = { k: w.k, i: w.i, L } } }
  function unhide() { const h = V.hid; V.hid = null; if (!h) return; if (h.sv) for (const [a, s0, ys] of h.sv) { for (let v = 0; v < ys.length; v++)a.setY(s0 + v, ys[v]); a.needsUpdate = true } if (h.im) for (const [im, ii, m4] of h.im) { im.setMatrixAt(ii, m4); im.instanceMatrix.needsUpdate = true } if (h.L) h.L.forEach(m => m.visible = true) }

  // ================================================================ snímek
  function frame() { if (!V.on || !V.c) return; const S = V.S;
    if (V.sv && (Math.abs(S.v.cx - V.sv[0]) > .01 || Math.abs(S.v.cz - V.sv[1]) > .01)) { V.tw = [S.v.cx, S.v.cz]; tgtY(); V.sv = [S.v.cx, S.v.cz]; streamChk(30) }   // 2D akce posunula pohled (hledání, další zúžení…)
    if (S.stroke && S.stroke.bb) terLive(S.stroke.bb, S.stroke.mode === 'paint');
    camUpd(); if (V.ovd) { V.ovd = false; try { overlay() } catch (e) { console.warn('3D překryv', e) } }
    V.rd.render(V.sc, V.cam) }

  // ================================================================ veřejné rozhraní
  function enter(S, U) { if (!V) init(); V.S = S; V.U = U; V.on = true; V.R = S.ph ? 180 : 260; document.body.classList.add('m3');
    S.m3 = { mpp: .3, pick, pan, nearPx, req, changed, size, bry, look, ensure, pose, suspend, resume };
    V.tw = [S.v.cx, S.v.cz]; V.sv = [S.v.cx, S.v.cz]; const vis = (V.host.clientHeight || 600) / Math.max(.05, S.v.k); V.dist = clamp(vis / (2 * TF) * .75, 25, V.R * .9); if (V.dist0 == null) { V.yaw = 0; V.pit = .9 }
    V.c = [Math.round(S.v.cx), Math.round(S.v.cz)]; V.hs = MB.terrain(S.D); V.y0 = V.hs(V.c[0], V.c[1]); V.T = null; tgtY(); size(); cmpUpd();
    chip('⏳ Stavím 3D…'); return new Promise(res => setTimeout(() => { try { buildNow(new Set(ALL)); sunUpd(); tgtY() } catch (e) { console.error(e); U.toast('3D se nepodařilo postavit: ' + e.message, 6000) } chip(null); req(); res(V.ms) }, 20)) }
  function exit() { if (!V) return; V.on = false; V.keys.clear(); clearTimeout(V.rt); clearTimeout(V.st); unhide(); for (const k in V.G) { V.sc.remove(V.G[k]); disposeO(V.G[k]) } V.G = {}; V.pk = []; ovClear(); V.T = null; V.pv = null; V.c = null;
    const S = V.S; if (S) { const vis = 2 * TF * V.dist / .75; S.v.cx = V.tw[0]; S.v.cz = V.tw[1]; S.v.k = clamp((V.host.clientHeight || 600) / vis, .05, 14); S.m3 = null } V.dist0 = V.dist; document.body.classList.remove('m3'); V.rd.renderLists.dispose() }
  // na jízdu: uvolnit scénu (paměť telefonu), po návratu postavit znovu kolem auta
  function suspend() { if (!V || !V.on) return; clearTimeout(V.rt); unhide(); for (const k in V.G) { V.sc.remove(V.G[k]); disposeO(V.G[k]) } V.G = {}; V.pk = []; ovClear(); V.T = null; V.c = null; V.rd.renderLists.dispose() }
  function resume(x, z, yaw) { if (!V || !V.on) return; if (x != null) { V.tw = [x, z]; V.yaw = yaw != null ? yaw : V.yaw; V.pit = Math.min(V.pit, .62); V.dist = Math.min(V.dist, 70) } syncS(); V.c = [Math.round(V.tw[0]), Math.round(V.tw[1])]; V.hs = MB.terrain(V.S.D); V.y0 = V.hs(V.c[0], V.c[1]); tgtY(); rebuild(ALL) }
  // vybraný prvek nesmí zůstat pod panelem (telefon): posunout pohled, ať je ve viditelné části nad panelem / vedle něj
  function ensure(x, z, visB, visR) { if (!V || !V.c) return; camUpd(); const p = proj(x, gW(x, z) + 1, z), w = V.cv.clientWidth;
    if (p && p[1] > 40 && p[1] < visB - 70 && p[0] > 24 && p[0] < visR - 24) return;
    const h = hitTer(visR / 2, visB * .42) || hitPlane(visR / 2, visB * .42, V.ty); if (!h) { look(x, z); return } const q = W(h); V.tw[0] += x - q[0]; V.tw[1] += z - q[2]; tgtY(); syncS(); req(); streamChk(200) }
  function look(x, z, yaw) { V.tw = [x, z]; if (yaw != null) V.yaw = yaw; tgtY(); syncS(); cmpUpd(); req(); streamChk(30) }
  // pohled pro jízdu: cíl kamery a směr pohledu (dopředu = od kamery k cíli)
  function pose() { return { x: V.tw[0], z: V.tw[1], fx: -Math.sin(V.yaw), fz: -Math.cos(V.yaw) } }
  window.MAP3D = { enter, exit, get V() { return V } };
})();
