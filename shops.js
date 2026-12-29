// HOF-ONE – obchody v Broumově (Penny U Dolní brány, Lidl na Komenského) podle D.shops z mapy.
// Půdorys a parkoviště z ZABAGED (ČÚZK), podlaha a parkoviště v rovině (maps/broumov.json). Budova se vjezdem: automatické dveře
// otevřené na šířku auta, uvnitř regály, chladicí vitríny, pokladny, bedny s ovocem; venku přístřešek s vozíky.
// Hra: buildBroumov → SHOPS.prep(D), SHOPS.inside (terén pod obchodem chráněný), SHOPS.colliders(BOX, Y0); brmDecor → SHOPS.build({THREE, G, Y0}); minimapa SHOPS.mini.
(function (root) {
  'use strict';
  const S = { list: [] };
  const pip = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c };
  const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) };
  // obchod: místní souřadnice (a podél osy u, b napříč osou v) → svět
  function prepOne(d) {
    const s = Object.assign({}, d), O = d.O, u = d.u, v = d.v, W = (a, b) => [O[0] + u[0] * a + v[0] * b, O[1] + u[1] * a + v[1] * b];
    s.W = W; s.P = d.Pl.map(p => W(p[0], p[1])); s.R = d.roof.map(p => W(p[0], p[1]));
    let ar = 0; for (let i = 0; i < s.P.length; i++) { const a = s.P[i], b = s.P[(i + 1) % s.P.length]; ar += a[0] * b[1] - b[0] * a[1] } s.cw = ar < 0;
    s.bmax = Math.max(...d.Pl.map(p => p[1])); s.h = b => d.h0 + (d.h1 - d.h0) * Math.max(0, Math.min(1, b / (s.bmax || 1)));
    s.yaw = Math.atan2(-u[1], u[0]);   // otočení three.js: místní osa x → u
    const xs = s.R.map(p => p[0]).concat(s.P.map(p => p[0])), zs = s.R.map(p => p[1]).concat(s.P.map(p => p[1]));
    s.bb = [Math.min(...xs) - 2, Math.min(...zs) - 2, Math.max(...xs) + 2, Math.max(...zs) + 2];
    // hrany: kusy stěny (zeď / sklo / dveře) po délce hrany
    s.E = d.Pl.map((p, i) => { const q = d.Pl[(i + 1) % d.Pl.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), cut = [];
      if (d.door[0] === i) cut.push([d.door[1], d.door[2], 'd']); for (const g of d.glass) if (g[0] === i) cut.push([g[1], g[2], 'g']);
      cut.sort((a, b) => a[0] - b[0]); const pcs = []; let t = 0;
      for (const [a, b, k] of cut) { if (a > t + .05) pcs.push([t, a, 'w']); if (k === 'g' && d.door[0] === i) { const da = d.door[1], db = d.door[2]; if (da > a && da < b) { pcs.push([Math.max(a, t), da, 'g'], [da, Math.min(db, b), 'd']); if (db < b) pcs.push([db, b, 'g']); t = Math.max(t, b); continue } }
        if (k === 'd' && b <= t) continue; if (b > t) pcs.push([Math.max(a, t), b, k]); t = Math.max(t, b) }
      if (t < L - .05) pcs.push([t, L, 'w']);
      return { a: s.P[i], b: s.P[(i + 1) % s.P.length], L, pcs } });
    return s;
  }
  S.prep = D => { S.list = (D.shops || []).map(prepOne); return S.list };
  S.inside = (x, z, m) => { for (const s of S.list) { if (x < s.bb[0] || x > s.bb[2] || z < s.bb[1] || z > s.bb[3]) continue; if (pip(x, z, s.P)) return s; if (m) for (let i = 0; i < s.P.length; i++)if (segD(x, z, s.P[i], s.P[(i + 1) % s.P.length]) < m) return s } return null };
  S.near = (x, z, m) => { for (const s of S.list) { if (x < s.bb[0] - m || x > s.bb[2] + m || z < s.bb[1] - m || z > s.bb[3] + m) continue; for (let i = 0; i < s.P.length; i++)if (segD(x, z, s.P[i], s.P[(i + 1) % s.P.length]) < m) return true } return false };
  S.nearDoor = (x, z, m) => { for (const s of S.list) { const E = s.E[s.door[0]], t = (s.door[1] + s.door[2]) / 2, k = t / E.L, dx = E.a[0] + (E.b[0] - E.a[0]) * k - x, dz = E.a[1] + (E.b[1] - E.a[1]) * k - z; if (dx * dx + dz * dz < m * m) return true } return false };
  // místní obdélník [a0, a1, b0, b1] → střed a půl rozměry ve světě
  const rect = (s, a0, a1, b0, b1) => { const c = s.W((a0 + a1) / 2, (b0 + b1) / 2); return { cx: c[0], cz: c[1], hu: Math.abs(a1 - a0) / 2, hv: Math.abs(b1 - b0) / 2 } };
  const edgePt = (s, e, t) => { const E = s.E[e], k = t / E.L; return [E.a[0] + (E.b[0] - E.a[0]) * k, E.a[1] + (E.b[1] - E.a[1]) * k] };

  // ---------------------------------------------------------------- kolize
  S.colliders = (BOX, Y0) => { let n = 0;
    for (const s of S.list) { const yf = s.y - Y0;
      for (const E of s.E) { const ux = (E.b[0] - E.a[0]) / E.L, uz = (E.b[1] - E.a[1]) / E.L, yaw = Math.atan2(-uz, ux);
        for (const [t0, t1, k] of E.pcs) { if (k === 'd') continue; const m = (t0 + t1) / 2, L = t1 - t0, cx = E.a[0] + ux * m, cz = E.a[1] + uz * m, h = s.h(mid(s, E, m));
          BOX(cx, yf + h / 2, cz, L / 2 + .1, h / 2, .2, yaw); n++ } }
      for (const w of s.inner) { const A = s.W(w[0], w[1]), B = s.W(w[2], w[3]), L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, h = s.h((w[1] + w[3]) / 2);
        BOX((A[0] + B[0]) / 2, yf + h / 2, (A[1] + B[1]) / 2, L / 2, h / 2, .15, Math.atan2(-uz, ux)); n++ }
      const box = (a0, a1, b0, b1, h) => { const r = rect(s, a0, a1, b0, b1); BOX(r.cx, yf + h / 2, r.cz, r.hu, h / 2, r.hv, s.yaw); n++ };
      for (const q of s.shelves) box(q[0], q[1], q[2], q[3], q[4]); for (const q of s.fr) box(q[0], q[1], q[2], q[3], 2.0); for (const q of s.till) box(q[0], q[1], q[2], q[3], 1.0);
      for (const c of s.crate) box(c[0] - .6, c[0] + .6, c[1] - .6, c[1] + .6, .85);
      for (const c of s.cols) { const p = s.W(c[0], c[1]); BOX(p[0], yf + s.h(c[1]) / 2, p[1], .2, s.h(c[1]) / 2, .2, 0); n++ }
      if (s.corral) { const k = s.corral, r = rect(s, k[0] - 2.4, k[0] + 2.4, k[1] - .9, k[1] + .9); BOX(r.cx, yf + 1.1, r.cz, r.hu, 1.1, r.hv, s.yaw); n++ } }
    return n };
  // výška stěny v bodě hrany (b místní souřadnice bodu)
  function mid(s, E, t) { const k = t / E.L, x = E.a[0] + (E.b[0] - E.a[0]) * k, z = E.a[1] + (E.b[1] - E.a[1]) * k, dx = x - s.O[0], dz = z - s.O[1]; return dx * s.v[0] + dz * s.v[1] }

  // ---------------------------------------------------------------- vzhled
  S.build = function (o) {
    const THREE = o.THREE, G = o.G, Y0 = o.Y0, out = new THREE.Group(); G.add(out);
    const tex = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping } return t };
    const M = (c, x) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .7, metalness: .05 }, x || {}));
    const lit = (c, k, x) => M(c, Object.assign({ emissive: c, emissiveIntensity: k }, x || {}));   // vnitřek: jako osvětlený zářivkami i ve stínu střechy
    const add = (geo, mat, x, y, z, ry, sh) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.castShadow = sh !== false; m.receiveShadow = true; out.add(m); return m };
    // stěna: vnější plocha s obkladem, vnitřní bílá, horní hrana (UV podle rozměru, sdílené materiály → slučují se)
    const plane = (w, h, mat, x, y, z, ry, sx, sy) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++)uv.setXY(i, uv.getX(i) * w / (sx || 4), uv.getY(i) * h / (sy || 4)); const m = add(g, mat, x, y, z, ry); return m };
    const slab = (cx, cz, yaw, nx, nz, L, y0, y1) => { const h = y1 - y0, ym = (y0 + y1) / 2;
      plane(L, h, mClad, cx + nx * .18, ym, cz + nz * .18, Math.atan2(nx, nz)); plane(L, h, mIn, cx - nx * .18, ym, cz - nz * .18, Math.atan2(-nx, -nz)).castShadow = false;
      const t = add(new THREE.BoxGeometry(L, .06, .36), mRoof, cx, y1 - .03, cz, yaw, false) };
    // společné textury
    const CLAD = tex(256, 256, (c, w, h) => { c.fillStyle = '#c9ccce'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(x, 0, 2, h); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x + 2, 0, 2, h) } c.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 400; i++)c.fillRect(Math.random() * w, Math.random() * h, 2, 2) }, 1);
    const FLOOR = tex(256, 256, (c, w, h) => { c.fillStyle = '#d9d6cf'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,76,70,.35)'; c.lineWidth = 2; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke() } for (let i = 0; i < 900; i++) { const v = 190 + Math.random() * 40 | 0; c.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 6) + ',.4)'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2) } }, 1);
    const PROD = tex(512, 256, (c, w, h) => { c.fillStyle = '#e9e6df'; c.fillRect(0, 0, w, h); const pal = ['#d8342c', '#f2b705', '#2c6fb5', '#2f9e4f', '#f08a24', '#7a3fa0', '#ffffff', '#1d1d1f', '#e5d3a1', '#c2185b', '#00897b', '#8d6e63'];
      for (let r = 0; r < 4; r++) { const y0 = r * h / 4; c.fillStyle = '#9ea3a8'; c.fillRect(0, y0 + h / 4 - 8, w, 8); let x = 2; while (x < w) { const bw = 10 + Math.random() * 18, bh = h / 4 - 14 - Math.random() * 18; c.fillStyle = pal[Math.random() * pal.length | 0]; c.fillRect(x, y0 + h / 4 - 8 - bh, bw - 2, bh); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 2, y0 + h / 4 - 8 - bh + 3, bw - 6, 3); x += bw } } }, 1);
    const FRUIT = p => tex(128, 128, (c, w, h) => { c.fillStyle = '#7a5a36'; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.fillStyle = p; c.beginPath(); c.arc(6 + Math.random() * (w - 12), 6 + Math.random() * (h - 12), 7 + Math.random() * 3, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(4 + Math.random() * (w - 8), 4 + Math.random() * (h - 8), 2, 0, 7); c.fill() } });
    const mClad = M(0xffffff, { map: CLAD, roughness: .55, metalness: .25 }), mIn = lit(0xf3f1ec, .38, { roughness: .9 }), mPlinth = M(0x3a3d41, { roughness: .8 });
    const mGlass = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, transparent: true, opacity: .32, roughness: .05, metalness: .6, depthWrite: false, side: THREE.DoubleSide });
    const mFrame = M(0x2b2f33, { metalness: .6, roughness: .4 }), mRoof = M(0x55595e, { roughness: .9 }), mCeil = lit(0xeeeeea, .45, { roughness: .9, side: THREE.DoubleSide });
    const mLight = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), mMetal = lit(0xb7bcc2, .25, { metalness: .5, roughness: .45 }), mProd = lit(0xffffff, .3, { map: PROD, roughness: .8 });
    PROD.wrapS = PROD.wrapT = THREE.RepeatWrapping; const mFruit = ['#e53935', '#fdd835', '#43a047', '#fb8c00', '#8e24aa'].map(p => lit(0xffffff, .3, { map: FRUIT(p) })); const mFridge = lit(0xdff1fb, .55, { roughness: .2, metalness: .3 }), mBelt = M(0x151515, { roughness: .6 }), mTill = lit(0x4a4f56, .2, { roughness: .6 }), mWood = lit(0x9c7448, .25, { roughness: .85 });
    for (const s of S.list) { const yf = s.y - Y0, sg = s.cw ? 1 : -1;
      // ---- stěny po hranách půdorysu: zeď (obklad), sklo (výloha, nad ní atika), dveře (otvor, nad ním nadpraží)
      for (const E of s.E) { const ux = (E.b[0] - E.a[0]) / E.L, uz = (E.b[1] - E.a[1]) / E.L, yaw = Math.atan2(-uz, ux), nx = -uz * sg, nz = ux * sg;   // n = ven
        for (const [t0, t1, k] of E.pcs) { const L = t1 - t0; if (L < .05) continue; const m = (t0 + t1) / 2, cx = E.a[0] + ux * m, cz = E.a[1] + uz * m, h = s.h(mid(s, E, m)) + .02;
          if (k === 'w') { slab(cx, cz, yaw, nx, nz, L, yf, yf + h); add(new THREE.BoxGeometry(L + .02, .45, .4), mPlinth, cx, yf + .22, cz, yaw, false) }
          else { const top = k === 'd' ? 3.0 : 3.4; slab(cx, cz, yaw, nx, nz, L, yf + top, yf + h);
            add(new THREE.BoxGeometry(L, .12, .3), mFrame, cx, yf + top - .06, cz, yaw, false);
            if (k === 'g') { add(new THREE.BoxGeometry(L, top - .35, .05), mGlass, cx, yf + .35 + (top - .35) / 2, cz, yaw, false); add(new THREE.BoxGeometry(L, .35, .3), mPlinth, cx, yf + .17, cz, yaw, false);
              for (let q = 0; q <= Math.round(L / 2.2); q++) { const t = t0 + q * L / Math.max(1, Math.round(L / 2.2)), px = E.a[0] + ux * t, pz = E.a[1] + uz * t; add(new THREE.BoxGeometry(.09, top, .14), mFrame, px, yf + top / 2, pz, yaw, false) } }
            else { for (const t of [t0, t1]) { const px = E.a[0] + ux * t, pz = E.a[1] + uz * t; add(new THREE.BoxGeometry(.16, top, .3), mFrame, px, yf + top / 2, pz, yaw, false) }
              // otevřená automatická posuvná křídla zajetá za ostění (vně)
              for (const [tt, sgn] of [[t0, -1], [t1, 1]]) { const px = E.a[0] + ux * (tt + sgn * .6) + nx * .3, pz = E.a[1] + uz * (tt + sgn * .6) + nz * .3; add(new THREE.BoxGeometry(1.2, top - .1, .04), mGlass, px, yf + (top - .1) / 2, pz, yaw, false) }
              const mat = add(new THREE.PlaneGeometry(L, 2.4), M(0x2a2a2a, { roughness: 1 }), cx - nx * 1.0, yf + .135, cz - nz * 1.0, 0, false); mat.rotation.x = -Math.PI / 2; mat.rotation.z = yaw } } } }
      for (const w of s.inner) { const A = s.W(w[0], w[1]), B = s.W(w[2], w[3]), L = Math.hypot(B[0] - A[0], B[1] - A[1]), h = s.h((w[1] + w[3]) / 2); add(new THREE.BoxGeometry(L, h, .25), mIn, (A[0] + B[0]) / 2, yf + h / 2, (A[1] + B[1]) / 2, Math.atan2(-(B[1] - A[1]), B[0] - A[0])) }
      // ---- střecha nad půdorysem (u Lidlu pultová, stoupá k výloze) a strop uvnitř, kolem atika
      { const loc = s.roof, tri = THREE.ShapeUtils.triangulateShape(loc.map(p => new THREE.Vector2(p[0], p[1])), []), top = [], bot = [];
        const vtx = (A, p, dy) => { const w = s.W(p[0], p[1]); A.push(w[0], yf + s.h(p[1]) + dy, w[1]) };
        for (const t of tri) for (const i of t) { vtx(top, loc[i], .5); vtx(bot, loc[i], .02) }
        const g1 = new THREE.BufferGeometry(); g1.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); g1.computeVertexNormals(); const r1 = new THREE.Mesh(g1, new THREE.MeshStandardMaterial({ color: 0x55595e, roughness: .95, side: THREE.DoubleSide })); r1.castShadow = true; r1.receiveShadow = true; out.add(r1);
        const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(bot, 3)); g2.computeVertexNormals(); const r2 = new THREE.Mesh(g2, mCeil); r2.receiveShadow = false; out.add(r2);
        const fas = []; for (let i = 0; i < loc.length; i++) { const a = loc[i], b = loc[(i + 1) % loc.length], A = s.W(a[0], a[1]), B = s.W(b[0], b[1]), ha = yf + s.h(a[1]), hb = yf + s.h(b[1]);
          fas.push(A[0], ha - .1, A[1], B[0], hb - .1, B[1], B[0], hb + .9, B[1], A[0], ha - .1, A[1], B[0], hb + .9, B[1], A[0], ha + .9, A[1]) }
        const g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.Float32BufferAttribute(fas, 3)); g3.computeVertexNormals(); const r3 = new THREE.Mesh(g3, new THREE.MeshStandardMaterial({ color: 0x3e4247, roughness: .6, metalness: .3, side: THREE.DoubleSide })); r3.castShadow = true; out.add(r3) }
      // ---- podlaha (dlažba), světla na stropě
      { const sh = new THREE.Shape(s.Pl.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ShapeGeometry(sh), pa = g.attributes.position, uv = g.attributes.uv;
        for (let i = 0; i < pa.count; i++) { const a = pa.getX(i), b = pa.getY(i), w = s.W(a, b); uv.setXY(i, a / 2.4, b / 2.4); pa.setXYZ(i, w[0], yf + .12, w[1]) } g.computeVertexNormals();
        const ft = FLOOR.clone(); ft.needsUpdate = true; const fm = new THREE.Mesh(g, lit(0xffffff, .35, { map: ft, roughness: .35, metalness: .05, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); fm.receiveShadow = true; out.add(fm) }
      { const a0 = Math.min(...s.Pl.map(p => p[0])) + 2, a1 = Math.max(...s.Pl.map(p => p[0])) - 2; for (let a = a0; a <= a1; a += 4.8)for (let b = 3; b < s.bmax - 1; b += 5) { const w = s.W(a, b); if (!pip(w[0], w[1], s.P)) continue; add(new THREE.BoxGeometry(3.2, .06, .3), mLight, w[0], yf + s.h(b) - .08, w[1], s.yaw, false) } }
      // ---- regály se zbožím, vitríny, pokladny, bedny s ovocem
      const box = (a0, a1, b0, b1, y0, h, mat) => { const r = rect(s, a0, a1, b0, b1); return add(new THREE.BoxGeometry(r.hu * 2, h, r.hv * 2), mat, r.cx, yf + .12 + y0 + h / 2, r.cz, s.yaw) };
      for (const q of s.shelves) { const along = (q[1] - q[0]) > (q[3] - q[2]), pm = mProd.clone(); pm.map = PROD.clone(); pm.map.needsUpdate = true; pm.map.repeat.set(Math.max(1, (along ? q[1] - q[0] : q[3] - q[2]) / 3), 1);
        box(q[0] + .04, q[1] - .04, q[2] + .04, q[3] - .04, .05, q[4], mMetal); box(q[0] - .05, q[1] + .05, q[2] - .05, q[3] + .05, q[4] + .05, .08, mMetal);
        { const la = along ? q[1] - q[0] : q[3] - q[2], c = s.W((q[0] + q[1]) / 2, (q[2] + q[3]) / 2), half = (along ? q[3] - q[2] : q[1] - q[0]) / 2 + .005, ax = along ? s.v : s.u;
          for (const sg2 of [1, -1]) { const nx2 = ax[0] * sg2, nz2 = ax[1] * sg2; const pmm = plane(la, q[4], mProd, c[0] + nx2 * half, yf + .12 + .05 + q[4] / 2, c[1] + nz2 * half, Math.atan2(nx2, nz2), 3, q[4]); pmm.castShadow = false } } }
      for (const q of s.fr) { box(q[0], q[1], q[2], q[3], 0, 2.0, mFridge); box(q[0] - .05, q[1] + .05, q[2] - .05, q[3] + .05, 2.0, .3, mTill) }
      for (const q of s.till) { box(q[0], q[1], q[2], q[3], 0, .9, mTill); box(q[0] + .1, q[1] - .1, q[2] + .3, q[3] - .9, .9, .03, mBelt); const r = rect(s, q[0], q[1], q[3] - .7, q[3] - .1); add(new THREE.BoxGeometry(.4, .35, .4), mFrame, r.cx, yf + 1.08, r.cz, s.yaw, false);
        const p = s.W((q[0] + q[1]) / 2, q[3] - .4); add(new THREE.CylinderGeometry(.03, .03, 1.2, 6), mFrame, p[0], yf + 1.5, p[1], 0, false); add(new THREE.BoxGeometry(.3, .3, .3), lit(0x2c9e4f, .9), p[0], yf + 2.2, p[1], 0, false) }
      s.crate.forEach((c, ci) => { box(c[0] - .6, c[0] + .6, c[1] - .6, c[1] + .6, 0, .75, mWood); box(c[0] - .55, c[0] + .55, c[1] - .55, c[1] + .55, .75, .1, mFruit[ci % mFruit.length]) });
      // ---- sloupy přístřešku před vchodem
      for (const c of s.cols) { const p = s.W(c[0], c[1]), h = s.h(c[1]); add(new THREE.CylinderGeometry(.18, .18, h, 10), mFrame, p[0], yf + h / 2, p[1]) }
      // ---- nápis na fasádě (jen název obchodu obyčejným písmem)
      for (const [e, t, w] of s.sign) { const E = s.E[e]; if (!E) continue; const ux = (E.b[0] - E.a[0]) / E.L, uz = (E.b[1] - E.a[1]) / E.L, nx = -uz * sg, nz = ux * sg, p = edgePt(s, e, t), h = s.h(mid(s, E, t)), hh = Math.min(1.6, w / 4.5);
        const nt = tex(1024, 256, (c, W2, H2) => { c.fillStyle = '#f7f7f4'; c.fillRect(0, 0, W2, H2); c.fillStyle = '#c9ccce'; c.fillRect(0, H2 - 14, W2, 14); c.fillStyle = s.col || (s.id === 'penny' ? '#c8102e' : '#0b3c8c'); c.font = '900 170px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s.n, W2 / 2, H2 / 2 + 4) });
        const pl = add(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: nt, toneMapped: false }), p[0] + nx * .22, yf + h - hh / 2 - .25, p[1] + nz * .22, 0, false); pl.lookAt(p[0] + nx * 5, yf + h - hh / 2 - .25, p[1] + nz * 5) }
      // ---- přístřešek s vozíky
      if (s.corral) { const k = s.corral, c = s.W(k[0], k[1]); const g = new THREE.Group(); g.position.set(c[0], yf, c[1]); g.rotation.y = s.yaw + (k[2] || 0); out.add(g);
        const gp = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m };
        for (const x of [-2.4, 2.4]) for (const z of [-.9, .9]) gp(new THREE.CylinderGeometry(.05, .05, 2.3, 6), mFrame, x, 1.15, z);
        gp(new THREE.BoxGeometry(5.1, .06, 2.1), new THREE.MeshStandardMaterial({ color: 0xbfd6e2, transparent: true, opacity: .5, roughness: .1, metalness: .3 }), 0, 2.3, 0);
        for (const z of [-.6, .6]) gp(new THREE.BoxGeometry(4.8, .04, .04), mMetal, 0, .8, z);
        const cart = S._cart || (S._cart = S.cartGeo(THREE, mMetal, mFrame)); for (let i = 0; i < 8; i++) { const cc = cart.clone(); cc.position.set(-2.0 + i * .45, 0, 0); g.add(cc) } } }
    // sloučit drobné díly se stejným materiálem do jedné geometrie (méně vykreslovacích volání)
    { out.updateMatrixWorld(true); const inv = out.matrixWorld.clone().invert(), byM = new Map(), all = []; out.traverse(m => { if (m.isMesh && !Array.isArray(m.material) && !m.material.transparent) all.push(m) }); for (const m of all) { let l = byM.get(m.material); if (!l) byM.set(m.material, l = []); l.push(m) }
      for (const [mat, L] of byM) { if (L.length < 3) continue; const P = [], N = [], U = []; let sh = false;
        for (const m of L) { const mw4 = inv.clone().multiply(m.matrixWorld); let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(mw4); const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
          for (let i = 0; i < pa.count; i++) { P.push(pa.getX(i), pa.getY(i), pa.getZ(i)); N.push(na.getX(i), na.getY(i), na.getZ(i)); if (ua) U.push(ua.getX(i), ua.getY(i)); else U.push(0, 0) } sh = sh || m.castShadow; if (m.parent) m.parent.remove(m) }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        const mm = new THREE.Mesh(g, mat); mm.castShadow = sh; mm.receiveShadow = true; out.add(mm) } }
    return { group: out };
  };
  // nákupní vozík (stejný tvar používá i hra pro objekty 'cart'): koš z drátěných stěn, rukojeť, kolečka
  S.cartGeo = function (THREE, mWire, mDark) {
    const g = new THREE.Group(), wt = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#d7dbe0'; x.lineWidth = 3; for (let i = 0; i <= 64; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(64, i); x.stroke() } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t })();
    const mw = new THREE.MeshStandardMaterial({ map: wt, alphaTest: .3, metalness: .6, roughness: .35, side: THREE.DoubleSide });
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o };
    add(new THREE.BoxGeometry(.9, .5, .55), mw, 0, .78, 0); add(new THREE.BoxGeometry(.9, .03, .55), mWire, 0, .53, 0); add(new THREE.BoxGeometry(.8, .02, .5), mWire, 0, .22, 0);
    add(new THREE.CylinderGeometry(.025, .025, .58, 6), mDark, -.52, 1.07, 0).rotation.x = Math.PI / 2;
    for (const x of [-.38, .38]) for (const z of [-.22, .22]) { add(new THREE.CylinderGeometry(.06, .06, .04, 10), mDark, x, .06, z).rotation.x = Math.PI / 2; add(new THREE.BoxGeometry(.03, .5, .03), mWire, x, .32, z) }
    return g;
  };
  // minimapa: půdorysy obchodů a nápis
  S.mini = (g, X, Z, s) => { for (const sh of S.list) { g.fillStyle = 'rgba(205,200,190,.98)'; g.beginPath(); sh.P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[1]))); g.closePath(); g.fill();
      g.strokeStyle = sh.col || (sh.id === 'penny' ? '#c8102e' : '#0b3c8c'); g.lineWidth = Math.max(1, s * 1.2); g.stroke() } };
  if (typeof module !== 'undefined' && module.exports) module.exports = S; else root.SHOPS = S;
})(typeof window !== 'undefined' ? window : globalThis);
