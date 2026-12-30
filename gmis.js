// HOF-ONE – Globemaster C-17 na letišti v Broumově: odlet na speciální misi (cut scéna).
// Hráč zajede po rampě do nákladového prostoru, v panelu vybere misi (kariéra → gmFly) a pak:
//   0–3,4 s   záběr zezadu: rampa a horní dveře se zavírají, auto zmizí uvnitř
//   3,4–4 s   střih (tma) – letadlo stojí na začátku ranveje, nos na sever
//   4–10,6 s  boční záběr ze země: motory na plný tah, rozjezd, kolem 10. s odlepení
//   10,6–15,6 s sledovací záběr zezdola zezadu, letadlo stoupá a zatáčí; zatmívání → spustí se mise (cb)
// Po střihu se letadlo vrátí na své stání s otevřenou rampou (svět Broumova zůstává v paměti).
var GMIS = (function () {
  'use strict';
  const S = { cine: false, t: 0, cb: null, e: null, M: null, p0: null, P: null, shot: -1, cs: null, snd: null, fov0: 60, hid: false, started: false };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) };
  const RCL = .672, DCL = .555;   // rampa / horní dveře zavřené (stejně jako v misi převoz)
  function ui(on) {
    try { rd.domElement.classList.add('glc') } catch (e) { }
    document.body.classList.toggle('cine', on);
    let b = document.getElementById('evbars'); if (on && !b) { b = document.createElement('div'); b.id = 'evbars'; b.innerHTML = '<i></i><i></i>'; document.body.appendChild(b) }
    let f = document.getElementById('evfade'); if (!f) { f = document.createElement('div'); f.id = 'evfade'; document.body.appendChild(f) } if (!on) f.style.opacity = 0
  }
  const fade = a => { const f = document.getElementById('evfade'); if (f) f.style.opacity = a };
  // bod v souřadnicích letadla (x dopředu k nosu, z doprava, y nahoru) → svět
  function w(lx, lz, ly, o) { const P = S.P, c = Math.cos(P.yaw), s = Math.sin(P.yaw); o = o || [0, 0, 0]; o[0] = P.x + lx * c + lz * s; o[1] = P.y + (ly || 0); o[2] = P.z - lx * s + lz * c; return o }
  function carVis(v) { try { if (typeof carGroup !== 'undefined' && carGroup) carGroup.visible = v } catch (e) { } try { if (R && R.mesh) R.mesh.visible = v } catch (e) { } }
  // spustí odlet; false = vystavený C-17 tu není (mise se pak spustí hned)
  function fly(cb) {
    const W = typeof WORLD !== 'undefined' ? WORLD : null; if (S.cine || !W || !W.AIR || !W.AIR.ex || !R || !R.sim) return false;
    const e = W.AIR.ex.find(q => q.k === 'c17' && q.c17m); if (!e) return false;
    const M = e.c17m, A = W.AIR; S.e = e; S.M = M; S.A = A; S.cb = cb; S.t = 0; S.shot = -1; S.cs = null; S.hid = false; S.started = false;
    S.p0 = { x: M.g.position.x, y: M.g.position.y, z: M.g.position.z, rx: M.g.rotation.x, ry: M.g.rotation.y, rz: M.g.rotation.z, ramp: M.ramp ? M.ramp.rotation.z : 0, door: M.door ? M.door.rotation.z : 0 };
    S.P = { x: M.g.position.x, y: M.g.position.y, z: M.g.position.z, yaw: e.yaw, v: 0, pit: 0, roll: 0, vy: 0 };
    try { S.fov0 = cam.fov } catch (e) { }
    S.cine = true; ui(true);
    try { if (typeof toast === 'function') toast('✈ Globemaster: rampa se zavírá, letíme na misi') } catch (e) { }
    return true
  }
  function snd(on, thr) {
    if (typeof AU === 'undefined' || !AU || !AU.ac || !AU.nb) return; const ac = AU.ac;
    if (on && !S.snd) {
      try {
        const n = ac.createBufferSource(); n.buffer = AU.nb; n.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 600; bp.Q.value = .6; const g = ac.createGain(); g.gain.value = 0; n.connect(bp); bp.connect(g);
        const o1 = ac.createOscillator(), o2 = ac.createOscillator(); o1.type = 'sawtooth'; o2.type = 'triangle'; o1.frequency.value = 1800; o2.frequency.value = 2700; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000; const og = ac.createGain(); og.gain.value = .045;
        o1.connect(lp); o2.connect(lp); lp.connect(og); og.connect(g); g.connect(AU.mg || ac.destination); n.start(); o1.start(); o2.start(); S.snd = { n, o1, o2, g, bp }
      } catch (e) { }
    } else if (!on && S.snd) { const q = S.snd; S.snd = null; try { q.g.gain.setTargetAtTime(0, ac.currentTime, .5); setTimeout(() => { try { q.n.stop(); q.o1.stop(); q.o2.stop() } catch (e) { } }, 2500) } catch (e) { } }
    if (on && S.snd) { try { const t = ac.currentTime, P = S.P, d = Math.hypot(cam.position.x - P.x, cam.position.y - P.y, cam.position.z - P.z), vol = AU.muted ? 0 : (.25 + .75 * thr) * Math.min(1, 140 / (d + 40));
        S.snd.g.gain.setTargetAtTime(vol, t, .2); S.snd.o1.frequency.setTargetAtTime(1500 + 1500 * thr, t, .5); S.snd.o2.frequency.setTargetAtTime(2400 + 2100 * thr, t, .5); S.snd.bp.frequency.setTargetAtTime(450 + 750 * thr, t, .5) } catch (e) { } }
  }
  function tick(dt) {
    if (!S.cine) return; dt = Math.min(dt, .05); S.t += dt; const t = S.t, M = S.M, P = S.P, A = S.A;
    // rampa a dveře se zavírají
    const cl = ease((t - .5) / 2.6); if (M.ramp) M.ramp.rotation.z = S.p0.ramp - RCL * cl; if (M.door) M.door.rotation.z = S.p0.door - DCL * cl;
    if (t > 2.2 && !S.hid) { S.hid = true; carVis(false) }
    if (t > 3 && t < 4) fade(clamp((t - 3) / .4, 0, 1) * (t < 3.6 ? 1 : clamp((4 - t) / .4, 0, 1)));
    if (t > 3.6 && !S.started) {   // střih: začátek ranveje, nos na sever
      S.started = true; P.x = A.x; P.z = A.z + A.L / 2 - 90; P.y = S.p0.y; P.yaw = Math.PI / 2; P.v = 0; P.pit = 0; S.cs = null
    }
    let thr = t < 1.2 ? 0 : t < 4 ? .35 : clamp((t - 4) / 1.5, .35, 1);
    if (S.started && t > 4.6) {
      P.v = Math.min(88, P.v + 7.2 * dt); const fx = Math.cos(P.yaw), fz = -Math.sin(P.yaw); P.x += fx * P.v * dt; P.z += fz * P.v * dt;
      if (P.v > 40) P.pit = Math.min(.2, P.pit + dt * .12); P.vy = P.v * Math.sin(P.pit); P.y += P.vy * dt;
      if (t > 12) { P.roll = Math.min(.3, P.roll + dt * .1); P.yaw += P.roll * .14 * dt }
    }
    M.g.position.set(P.x, P.y, P.z); M.g.rotation.set(P.roll, P.yaw, P.pit, 'YZX');
    try { if (M.fm) M.fm.opacity = thr * .5; for (const f of (M.g.userData.fl || [])) { const k = .7 + thr * .6 + Math.random() * .2; f.scale.set(k, 1, 1) } } catch (e) { }
    snd(true, thr);
    if (t > 14.2) fade(clamp((t - 14.2) / 1.2, 0, 1));
    if (t > 15.6) finish()
  }
  function finish() {
    const M = S.M, p = S.p0; S.cine = false; snd(false);
    try { M.g.position.set(p.x, p.y, p.z); M.g.rotation.set(p.rx, p.ry, p.rz); if (M.ramp) M.ramp.rotation.z = p.ramp; if (M.door) M.door.rotation.z = p.door; if (M.fm) M.fm.opacity = 0 } catch (e) { }
    try { cam.fov = S.fov0; cam.updateProjectionMatrix() } catch (e) { }
    carVis(true); ui(false); fade(1); const f = document.getElementById('evfade'); setTimeout(() => { if (f && !S.cine) f.style.opacity = 0 }, 1600);
    const cb = S.cb; S.cb = null; if (cb) try { cb() } catch (e) { console.warn('mise z Globemasteru', e) }
  }
  // kamera během cut scény (updateCamera): camP / camT / fov, _v = střed stínů
  function camSet(dt, v) {
    if (!S.cine) return false; const t = S.t, P = S.P, o = [0, 0, 0], g = [0, 0, 0]; const sh = t < 3.6 ? 0 : t < 10.6 ? 1 : 2; if (sh !== S.shot) { S.shot = sh; S.cs = null }
    if (sh === 0) { w(-40, 6, 4.2, o); w(-4, 0, 2.6, g); cam.fov = 40 }
    else if (sh === 1) { if (!S.cs) { const A = S.A; S.cs = [A.x - 46, P.y + 2.2, A.z + A.L / 2 - 90 - 95] } o[0] = S.cs[0]; o[1] = S.cs[1]; o[2] = S.cs[2]; w(0, 0, 4, g); cam.fov = t < 8 ? 34 : Math.max(26, 34 + (t - 8) * 4) }
    else { const fx = Math.cos(P.yaw), fz = -Math.sin(P.yaw); o[0] = P.x - fx * 80 + fz * 14; o[1] = P.y - 7 + Math.min(10, (t - 10.6) * 2.2); o[2] = P.z - fz * 80 - fx * 14; w(10, 0, 3, g); cam.fov = 44 }
    camP.set(o[0], o[1], o[2]); camT.set(g[0], g[1], g[2]); v.set(g[0], g[1], g[2]); return true
  }
  return { fly, tick, camSet, get cine() { return S.cine }, state: () => S }
})();
