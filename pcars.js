// HOF-ONE – zaparkovaná auta v Broumově (Mírové náměstí, parkoviště Penny a Lidl, auta z editoru mapy): skutečné modely Lev 508 Kombi a Vlk Grizzly 4x4.
// Zdálky: instancované nízkopolygonové modely (models/lev508_lo.txt, models/grizzly_lo.txt) se statickou kolizí (kvádr z buildBroumov).
// Zblízka: když se k autu blíží hráč, místo modelu se na stejné místo postaví plné auto se stejnou fyzikou, poškozením a deformacemi jako hráčovo (SOFT):
// při nárazu se promáčkne, odsune, může přijít o kolo. Pomačkané auto zůstane pomačkané (spí, dokud se hráč nevrátí); až dojdou volná plná auta,
// nejvzdálenější pomačkané se vrátí do původního stavu. Deformace vidí jen hráč sám (v multiplayeru se neposílají).
// Hra: buildBroumov → W.PCSPOTS [{x, z, yaw, box}]; brmDecor → PCARS.init(W, G, MOB); hlavní smyčka → PCARS.frame(dt, alpha) (za applyPose hráče).
(function (root) {
  'use strict';
  const KINDS = [
    { key: 'lev508', lo: 'models/lev508_lo.txt', lo2: 'models/lev508_lo2.txt', name: 'Lev 508 Kombi' },
    { key: 'grizzly', lo: 'models/grizzly_lo.txt', lo2: 'models/grizzly_lo2.txt', name: 'Vlk Grizzly 4x4' }];
  const PAL = [0x1b1c1e, 0xa7adb3, 0xeeeeec, 0x1f3566, 0x8e1c1f, 0x2c4a37, 0x5f6368, 0xbfae86, 0x3d6ea8, 0x5a1a22, 0xcfc3a6, 0x34373b, 0xdedfe0, 0x2a2d31];
  const lin = h => [Math.pow(((h >> 16) & 255) / 255, 2.2), Math.pow(((h >> 8) & 255) / 255, 2.2), Math.pow((h & 255) / 255, 2.2)];
  const LUM = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  const STD = ['paint', 'glass', 'tire', 'rim_alloy', 'headlight', 'taillight', 'plastic_black', 'carbon_fiber', 'interior_cabin', 'amber_lens', 'trim_grey', 'metal_exhaust'];
  const Q = { W: null, G: null, mob: false, spots: [], clusters: [], lo: [], ready: false, gen: 0, pool: [[], []], building: [false, false], act: false, fr: 0,
    maxAwake: 3, maxPool: 3, nodes: 260, drawD: 420, nearD: 70 };
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a };

  // ---------- nízkopolygonový model (OKM1: hlavička JSON, díly s 16bitovými vrcholy, barvami a materiálem trojúhelníku) ----------
  async function loadLo(url) {
    const r = await fetch(url); if (!r.ok) throw new Error(url + ': HTTP ' + r.status);
    const s = atob((await r.text()).trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++)u[i] = s.charCodeAt(i);
    const buf = u.buffer, dv = new DataView(buf), jl = dv.getUint32(4, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl))), base = 8 + jl;
    // 4 skupiny = 4 kreslení na shluk a model: lak (barva instance), sklo, světla, zbytek (pneu, disky, plasty, interiér, lišty, výfuk)
    const GRP = ['paint', 'glass', 'light', 'rest'], gOf = m => m === 0 ? 0 : m === 1 ? 1 : (m === 4 || m === 5 || m === 9) ? 2 : 3;
    const by = GRP.map(() => ({ p: [], c: [], i: [] }));
    for (const p of h.parts) {
      const q = new Uint16Array(buf, base + p.V, p.nv * 3), ix = new Uint16Array(buf, base + p.F, p.nt * 3), mt = new Uint8Array(buf, base + p.M, p.nt), cc = new Uint8Array(buf, base + p.C, p.nv * 3);
      const map = GRP.map(() => new Map());
      for (let t = 0; t < p.nt; t++) {
        const m = gOf(Math.min(STD.length - 1, mt[t])), g = by[m], mp = map[m];
        for (let k = 0; k < 3; k++) {
          const v = ix[t * 3 + k]; let j = mp.get(v);
          if (j === undefined) { j = g.p.length / 3; mp.set(v, j); g.p.push(h.o[0] + q[v * 3] * h.s, h.o[1] + q[v * 3 + 1] * h.s, h.o[2] + q[v * 3 + 2] * h.s); g.c.push(Math.pow(cc[v * 3] / 255, 2.2), Math.pow(cc[v * 3 + 1] / 255, 2.2), Math.pow(cc[v * 3 + 2] / 255, 2.2)) }
          g.i.push(j)
        }
      }
    }
    // lak do šedé (jas k jasu základní barvy laku = 1): barvu auta pak dává přímo barva instance (zbarvení modrého laku poměrem barev dělalo z béžové zelenou)
    const pb = h.paint ? h.paint.map(x => Math.pow(x / 255, 2.2)) : [.5, .5, .5], lb = Math.max(.003, LUM(pb)), gp = by[0].c;
    for (let i = 0; i < gp.length; i += 3) { const l = Math.min(1.6, LUM([gp[i], gp[i + 1], gp[i + 2]]) / lb); gp[i] = gp[i + 1] = gp[i + 2] = l }
    const THREE = root.THREE, geos = [];
    by.forEach((g, m) => {
      if (!g.i.length) return; const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3));
      geo.setIndex(g.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(g.i, 1) : new THREE.Uint16BufferAttribute(g.i, 1)); geo.computeVertexNormals();
      geos.push({ m, name: GRP[m], geo, tris: g.i.length / 3 })
    });
    return { geos, pb, L: h.L }
  }
  function matFor(name) {
    const THREE = root.THREE;
    if (name === 'rest' || typeof makeMat !== 'function') return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .25, envMapIntensity: .9 });
    const cls = name === 'light' ? 'light' : name;   // makeMat: lak (bílý, barvu dává instance), tónované sklo, světla podle barvy vrcholů
    return makeMat(name === 'light' ? 'headlight' : name, cls, { kd: name === 'glass' ? [.05, .07, .09] : [.9, .9, .9], d: 1 }, null, null, true, false)
  }

  // ---------- místa ----------
  function hash(x, z) { let h = (Math.round(x * 10) * 73856093) ^ (Math.round(z * 10) * 19349663); h = (h ^ (h >>> 13)) * 1274126177; return (h ^ (h >>> 16)) >>> 0 }
  function poseMatrix(sp, m4) {
    const THREE = root.THREE, W = Q.W, g = W.ground(sp.x, sp.z), gx = W.gx || 0, gz = W.gz || 0;
    const n = new THREE.Vector3(-gx, 1, -gz).normalize(), f = new THREE.Vector3(Math.cos(sp.yaw), 0, -Math.sin(sp.yaw));
    f.addScaledVector(n, -f.dot(n)).normalize(); const z = new THREE.Vector3().crossVectors(f, n);
    m4.makeBasis(f, n, z); m4.setPosition(sp.x, g - .02, sp.z); sp.y = g; return m4
  }
  // instance: blízký model (7 tis. trojúhelníků) / vzdálený (2 tis.) / žádná (stojí tu plné auto). Instance se skládají za sebe a InstancedMesh.count
  // kreslí jen použité (skrytá instance by jinak pořád procházela vertex shaderem)
  function setInst(sp, on, far) { if (far == null) far = !!sp.far; if (sp.inst === on && sp.far === far) return; sp.inst = on; sp.far = far; sp.cl.dirty = true }
  function rebuild(c) {
    c.dirty = false; const col = rebuild.col || (rebuild.col = new root.THREE.Color());
    for (let k = 0; k < 2; k++) {
      const mn = c.ms[k], mf = c.mf[k]; if (!mn) continue; let a = 0, b = 0;
      for (const sp of c.sp) {
        if (sp.k !== k || !sp.inst) continue; const set = sp.far ? mf : mn, j = sp.far ? b++ : a++, cc = lin(sp.col);
        for (const im of set) { im.setMatrixAt(j, sp.m4); if (im.instanceColor) im.setColorAt(j, col.setRGB(cc[0], cc[1], cc[2])) }
      }
      for (const im of mn) { im.count = a; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true }
      for (const im of mf) { im.count = b; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true }
    }
  }
  function setBox(sp, on) { const b = sp.box; if (!b) return; if (on) { if (b._cy != null) { b.cy = b._cy; b._cy = null } } else if (b._cy == null) { b._cy = b.cy; b.cy = -1e4 } }

  // místo musí být volné: zem pod autem bez schodu (obrubník pěší zóny pod přídí ne; rovnoměrný sklon do 12 % ano) a žádný kvádr (zeď domu, sloup, jiné auto) v půdorysu.
  // Když se nevejde, posune se po své ose; když ani tak, zkusí se podélné stání (otočené o 90°); když nic, auto tam nebude.
  function fits(W, x, z, yaw, own) {
    const c = Math.cos(yaw), s = -Math.sin(yaw), A = [];
    for (let u = -2.45; u <= 2.46; u += .35) for (const v of [-1.27, -.6, 0, .6, 1.27]) {   // (šířka i se zrcátky)
      const px = x + c * u - s * v, pz = z + s * u + c * v, g = W.ground(px, pz); A.push([u, v, g]);
      const l = W.cell(px, pz); if (!l) continue;
      for (const i of l) { const b = W.boxes[i]; if (b === own || b.dyn || b.cy < -1000) continue; const dx = px - b.cx, dz = pz - b.cz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
        if (Math.abs(lx) < b.hx + .1 && Math.abs(lz) < b.hz + .1 && g + .25 < b.cy + b.hy && g + 1.4 > b.cy - b.hy) return false }
    }
    // rovina g = a + bu·u + bv·v nejmenšími čtverci (u, v jsou souměrné kolem nuly → přímo průměry)
    let m = 0, su = 0, sv = 0, uu = 0, vv = 0; for (const [u, v, g] of A) { m += g; su += g * u; sv += g * v; uu += u * u; vv += v * v } m /= A.length; const bu = su / uu, bv = sv / vv;
    let res = 0; for (const [u, v, g] of A) res = Math.max(res, Math.abs(g - (m + bu * u + bv * v)));
    return res < .07 && Math.abs(bu) < .12 && Math.abs(bv) < .1
  }
  function tryPose(W, sp, yaw) {
    const c = Math.cos(yaw), s = -Math.sin(yaw);
    for (const d of [0, -.35, .35, -.7, .7, -1.05, 1.05]) {
      const x = sp.x + c * d, z = sp.z + s * d; if (!fits(W, x, z, yaw, sp.box)) continue;
      sp.x = x; sp.z = z; sp.yaw = yaw;
      if (sp.box) { const b = sp.box; b.cx = x; b.cz = z; b.yaw = yaw; b.c = Math.cos(yaw); b.s = Math.sin(yaw) }
      return true
    }
    return false
  }

  // ---------- inicializace (brmDecor) ----------
  function init(W, G, MOB) {
    reset(true); const THREE = root.THREE; if (!THREE || !W || !W.PCSPOTS || !W.PCSPOTS.length) return;
    Q.W = W; Q.G = G; Q.mob = !!MOB; Q.gen++; const gen = Q.gen;
    Q.maxAwake = MOB ? 2 : 3; Q.maxPool = MOB ? 1 : 2; Q.nodes = MOB ? 200 : 260; Q.drawD = MOB ? 260 : 420; Q.nearD = MOB ? 40 : 70;
    Q.spots = W.PCSPOTS.map((s, i) => { const h = hash(s.x, s.z); return { x: s.x, z: s.z, yaw: s.yaw, box: s.box, k: (h >>> 3) & 1, col: PAL[(h >>> 5) % PAL.length], i, car: null, inst: true, need: 0, m4: new THREE.Matrix4() } });
    // 1. kolmo / jak stojí; 2. kdo se nevešel: podélně; kdo ani tak, zmizí (i s kolizí)
    const bad = []; for (const sp of Q.spots) { if (!tryPose(W, sp, sp.yaw)) { bad.push(sp); if (sp.box) { sp.cy0 = sp.box.cy; sp.box.cy = -1e4 } } }
    Q.dropped = 0; for (const sp of bad) { if (tryPose(W, sp, sp.yaw + Math.PI / 2)) { if (sp.box) sp.box.cy = sp.cy0 } else { sp.off = true; Q.dropped++ } }
    Q.spots = Q.spots.filter(sp => !sp.off); Q.spots.forEach((sp, i) => sp.i = i);
    // shluky po 150 m (vlastní skupina = vlastní ořez podle vzdálenosti a výhledu kamery)
    const cm = new Map(); for (const sp of Q.spots) { const key = Math.floor(sp.x / 150) + ',' + Math.floor(sp.z / 150); let c = cm.get(key); if (!c) { c = { sp: [], g: new THREE.Group(), ms: [null, null], mf: [null, null], cx: 0, cz: 0, r: 0 }; cm.set(key, c) } c.sp.push(sp); sp.cl = c }
    Q.clusters = [...cm.values()];
    for (const c of Q.clusters) {
      for (const sp of c.sp) { c.cx += sp.x; c.cz += sp.z } c.cx /= c.sp.length; c.cz /= c.sp.length;
      for (const sp of c.sp) c.r = Math.max(c.r, Math.hypot(sp.x - c.cx, sp.z - c.cz) + 4); c.cy = W.ground(c.cx, c.cz); G.add(c.g)
    }
    for (const sp of Q.spots) poseMatrix(sp, sp.m4);
    Promise.all(KINDS.map(k => loadLo(k.lo)).concat(KINDS.map(k => loadLo(k.lo2)))).then(all => {
      if (gen !== Q.gen) return; const los = all.slice(0, 2), fars = all.slice(2); Q.lo = los; const col = new THREE.Color(), mats = {};
      const mk = (geos, L, far) => geos.map(g => {
        const mt = mats[g.name] || (mats[g.name] = matFor(g.name)), im = new THREE.InstancedMesh(g.geo, mt, L.length); im.frustumCulled = false;
        im.castShadow = !far && (g.name === 'paint' || g.name === 'rest'); im.receiveShadow = false;
        if (g.name === 'paint') L.forEach((sp, j) => { const c = lin(sp.col); im.setColorAt(j, col.setRGB(c[0], c[1], c[2])) });
        return im });
      for (const c of Q.clusters) for (let k = 0; k < 2; k++) {
        const L = c.sp.filter(sp => sp.k === k); if (!L.length) continue; L.forEach((sp, j) => { sp.ii = j; sp.far = false });
        c.ms[k] = mk(los[k].geos, L, false); c.mf[k] = mk(fars[k].geos, L, true); for (const im of c.ms[k].concat(c.mf[k])) c.g.add(im)
      }
      for (const c of Q.clusters) rebuild(c);
      Q.ready = true;
      // plná auta se postaví hned při načítání mapy, jedno po druhém (stavba mřížky blokuje snímek), za jízdy se už žádné nestaví
      const order = MOB ? [0, 1] : [0, 1, 0, 1]; let oi = 0; Q.poolBusy = true;
      const next = () => { if (gen !== Q.gen || oi >= order.length) { if (gen === Q.gen) Q.poolBusy = false; return } const k = order[oi++]; grow(k, () => setTimeout(next, 250)) }; next()
    }).catch(e => console.warn('zaparkovaná auta', e))
  }

  // ---------- plná auta (SOFT) ----------
  function grow(k, done) {
    if (Q.building[k] || Q.pool[k].length >= Q.maxPool || typeof SOFT === 'undefined' || typeof SOFT.build !== 'function') { if (done) done(); return }
    const gen = Q.gen, n = Q.pool[k].length; Q.building[k] = true;
    SOFT.build(KINDS[k].key, { name: KINDS[k].name, maxNodes: Q.nodes, id: 'park-' + KINDS[k].key + '-' + n }).then(car => {
      Q.building[k] = false; if (gen === Q.gen && Q.W && Q.pool[k].indexOf(car) < 0) { car.own = 'park'; car.spot = null; car.k = k; Q.pool[k].push(car) } if (done) done()
    }).catch(e => { Q.building[k] = false; console.warn('zaparkované auto – stavba', e); if (done) done() })
  }
  // plné auto: lak do šedé stejně jako u modelu (barvy vrcholů r.vcS, ze kterých hra každý snímek skládá barvu s poškozením a špínou), barva laku = barva materiálu
  function greyPaint(r) {
    if (r._grey || !r.vcS || !r.mesh || !r.mesh.geometry || !r.mesh.geometry.index) return; const geo = r.mesh.geometry, idx = geo.index.array, vs = r.vcS, mats = Array.isArray(r.mesh.material) ? r.mesh.material : [r.mesh.material];
    const lb = Math.max(.003, r.vcm && r.vcm !== true ? LUM(r.vcm) : .2), done = new Uint8Array(vs.length / 3);
    for (const g of geo.groups) { const m = mats[g.materialIndex]; if (!m || !m.userData.paint) continue;
      for (let i = g.start; i < g.start + g.count && i < idx.length; i++) { const v = idx[i]; if (done[v]) continue; done[v] = 1; const q = v * 3, l = Math.min(1.6, LUM([vs[q], vs[q + 1], vs[q + 2]]) / lb); vs[q] = vs[q + 1] = vs[q + 2] = l } }
    r._grey = true
  }
  function paint(car, hex) {
    const r = car.r; if (!r || !r.mats) return; greyPaint(r); const c = lin(hex);
    r.mats.forEach(m => { if (m.userData.paint) { if (r._grey) m.color.setRGB(c[0], c[1], c[2]); else if (r.vcm && r.vcm !== true && typeof paintTint === 'function') m.color.copy(paintTint(hex, r.vcm)); m.needsUpdate = true } })
  }
  function hold(c) { c.inp.t = 0; c.inp.steer = 0; c.inp.hand = true }
  function bind(sp, car) {
    const W = Q.W, S = car.S; S.world = W; SOFT.attach(car, W);
    setBox(sp, false);
    // SOFT.place / spawn staví model od jeho počátku (u modelů hry je to záď, osa x od zádě): posun tak, aby střed auta (střed obrysu mřížky) byl na středu místa
    if (!car.c0) { const P0 = S.P0, NN = S.N || (S.veh && S.veh.N) || S.n; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < NN; i++) { const x = P0[i * 3], z = P0[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z } car.c0 = [(x0 + x1) / 2, (z0 + z1) / 2] }
    const c = Math.cos(sp.yaw), s = Math.sin(sp.yaw), ox = car.c0[0], oz = car.c0[1];
    SOFT.place(car, sp.x - (ox * c + oz * s), sp.z - (-ox * s + oz * c), sp.yaw);
    if (S.ign) S.ign.on = false; if (S.ctrl) S.ctrl.manual = false;
    car.inp = { t: 0, steer: 0, hand: true }; car.drive = hold; paint(car, sp.col);
    SOFT.show(car, true); SOFT.setOn(car, true); setInst(sp, false); rebuild(sp.cl);
    car.spot = sp; sp.car = car; sp.x0 = car.x; sp.z0 = car.z; sp.yaw0 = car.yaw; sp.d0 = 0; sp.t = 0; sp.dirty = false; sp.awake = true
  }
  function release(car) {
    const sp = car.spot; SOFT.setOn(car, false); SOFT.show(car, false); car.drive = null; car.spot = null;
    if (sp) { sp.car = null; sp.awake = false; sp.dirty = false; setBox(sp, true); setInst(sp, true); if (sp.cl.ms[sp.k]) rebuild(sp.cl) }
  }
  // pomačkané / odstrčené (proti stavu 0,8 s po postavení: usazení na pružinách a na svahu se nepočítá)
  function isDirty(sp, dt) {
    const c = sp.car; if (!c) return false; if (sp.dirty) return true;
    let d = 0; try { d = SOFT.damage(c) } catch (e) { }
    if (sp.t < .8) { sp.t += dt; if (sp.t >= .8) { sp.d0 = d; sp.x0 = c.x; sp.z0 = c.z; sp.yaw0 = c.yaw } if (d < .05 && c.imp < 20000) return false }
    if (d - sp.d0 > .015 || Math.hypot(c.x - sp.x0, c.z - sp.z0) > .3 || Math.abs(wrap(c.yaw - sp.yaw0)) > .06) sp.dirty = true;
    return sp.dirty
  }

  function reset(keepPool) {
    for (const L of Q.pool) for (const car of L) { try { release(car) } catch (e) { } }
    for (const sp of Q.spots) { sp.car = null; setBox(sp, true) }
    if (Q.act && typeof SOFT !== 'undefined') { try { SOFT.setActive(false, 'park') } catch (e) { } } Q.act = false;
    for (const c of Q.clusters) { if (c.g.parent) c.g.parent.remove(c.g) }
    Q.clusters = []; Q.spots = []; Q.ready = false; Q.W = null; if (!keepPool) Q.pool = [[], []]
  }

  // ---------- každý snímek ----------
  function frame(dt, alpha) {
    if (!Q.W) return;
    const W = Q.W, inMap = typeof WORLD !== 'undefined' && WORLD === W && typeof R !== 'undefined' && R && R.sim;
    if (!inMap) { if (Q.act || Q.spots.some(sp => sp.car)) { for (const L of Q.pool) for (const car of L) if (car.spot) release(car); if (Q.act) { SOFT.setActive(false, 'park'); Q.act = false } } return }
    Q.fr++;
    // ořez shluků (vzdálenost + výhled kamery)
    const camera = typeof cam !== 'undefined' ? cam : null;   // (kamera hry je globální „cam“)
    if (Q.fr % 6 === 1 && camera) {
      const cp = camera.position, fru = Q.fru || (Q.fru = new THREE.Frustum()), pm = Q.pm || (Q.pm = new THREE.Matrix4()), sph = Q.sph || (Q.sph = new THREE.Sphere());
      camera.updateMatrixWorld(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fru.setFromProjectionMatrix(pm);
      for (const c of Q.clusters) { const d = Math.hypot(cp.x - c.cx, cp.z - c.cz); sph.center.set(c.cx, c.cy + 1, c.cz); sph.radius = c.r + 3; c.g.visible = d < Q.drawD + c.r && fru.intersectsSphere(sph);
        if (c.g.visible && Q.ready) for (const sp of c.sp) { if (!sp.inst) continue; const far = Math.hypot(cp.x - sp.x, cp.z - sp.z) > Q.nearD * (sp.far ? .9 : 1); if (far !== sp.far) setInst(sp, true, far) } }
    }
    if (Q.ready) for (const c of Q.clusters) if (c.dirty) rebuild(c);
    if (!Q.ready || typeof SOFT === 'undefined') return;
    const S = R.sim, C = S.ctrl, P = S.P; let px = 0, pz = 0, n = 0; for (const w of S.wheels) { if (w.gone) continue; px += P[w.i * 3]; pz += P[w.i * 3 + 2]; n++ } if (!n) return; px /= n; pz /= n;
    const vx = C.vcm ? C.vcm[0] : 0, vz = C.vcm ? C.vcm[2] : 0, v2 = vx * vx + vz * vz, sp1 = Math.sqrt(v2);
    // kdo potřebuje plné auto: blízko, nebo hráč míří k autu (nejbližší přiblížení do 1,6 s)
    const cand = [];
    for (const sp of Q.spots) {
      const dx = sp.x - px, dz = sp.z - pz, d = Math.hypot(dx, dz); if (d > 60) { sp.need = 0; continue }
      let t = v2 > .5 ? (dx * vx + dz * vz) / v2 : 0; t = t < 0 ? 0 : t > 1.6 ? 1.6 : t; const cd = Math.hypot(dx - vx * t, dz - vz * t);
      const want = d < 8 || (cd < 6.5 && d < 8 + sp1 * 1.8); if (want) { sp.need = 1.5; cand.push([d < 8 ? d * .1 : t + cd * .05, sp]) } else if (sp.need > 0) sp.need -= dt
    }
    cand.sort((a, b) => a[0] - b[0]);
    let awake = 0; for (const L of Q.pool) for (const car of L) if (car.spot && car.on) awake++;
    for (const [, sp] of cand) {
      if (sp.car) { if (!sp.car.on && awake < Q.maxAwake) { SOFT.setOn(sp.car, true); sp.awake = true; awake++ } continue }
      if (awake >= Q.maxAwake) break;
      // místo zabírá jiné (odstrčené) plné auto: plné auto by se postavilo do něj – zůstane model se statickou kolizí
      let blocked = false; for (const L2 of Q.pool) for (const c2 of L2) if (c2.spot && c2.spot !== sp && Math.hypot(c2.x - sp.x, c2.z - sp.z) < 3.4) blocked = true;
      if (blocked) continue;
      const k = sp.k, L = Q.pool[k]; let car = L.find(c => !c.spot);
      if (!car) {
        // nejvzdálenější pomačkané / zaparkované plné auto daleko od hráče se uvolní
        let best = null, bd = 60; for (const c of L) { const s2 = c.spot; if (!s2 || s2.need > 0) continue; const d = Math.hypot(s2.x - px, s2.z - pz); if (d > bd) { bd = d; best = c } }
        if (best) { release(best); car = best }
      }
      if (car) { try { bind(sp, car); awake++ } catch (e) { console.warn('zaparkované auto', e); try { release(car) } catch (_) { } } }
      break   // nejvýš jedno nové plné auto za snímek (usazení na místě stojí pár ms)
    }
    // plná auta, která už nikdo nepotřebuje: nepomačkané se vrátí na model, pomačkané usne (zůstane, jak je, i bez kolize – před dalším přiblížením se probudí)
    for (const L of Q.pool) for (const car of L) {
      const sp = car.spot; if (!sp) continue;
      if (car.on) isDirty(sp, dt);
      if (sp.need <= 0 && car.on) { if (sp.dirty) { SOFT.setOn(car, false); sp.awake = false } else release(car) }
    }
    let any = false; for (const L of Q.pool) for (const car of L) if (car.spot && car.on) { any = true; break }
    if (any !== Q.act) { Q.act = any; SOFT.setActive(any, 'park') }
    if (any) { const p = SOFT.bindPlayer(S, R, W); if (p) SOFT.setOn(p, true); try { SOFT.render(dt, alpha == null ? 1 : alpha) } catch (e) { if (!root._pce) { root._pce = 1; console.warn('zaparkovaná auta – kreslení', e) } } }
  }

  // busy: plná auta se ještě stavějí (hra s odchodem z menu počká, ať se nestaví za jízdy)
  root.PCARS = { init, frame, reset, Q, KINDS, busy: () => !!(Q.poolBusy || Q.building[0] || Q.building[1]) };
})(typeof window !== 'undefined' ? window : globalThis);
