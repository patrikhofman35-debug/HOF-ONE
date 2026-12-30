// HOF-ONE – editor mapy Broumova (/mapa, jen admin). Silnice ve 3 třídách a polní cesty, mosty (i nadjezdy s náběhy), domy (i předlohy), objekty,
// parkoviště, ploty, úpravy terénu (štětec, povrch, brody); 3D náhled (map3d.js); koncept → zveřejnění do hry.
(function () {
  'use strict';
  const MB = window.MAPB, $ = id => document.getElementById(id), cv = $('cv'), ctx = cv.getContext('2d');
  const S = { D: null, E: null, hs: null, img: null, key: '', dirty: false, src: '', v: { cx: -300, cz: -50, k: .35 }, tool: 'sel', sel: null, hist: [], fut: [], conf: [], ci: -1, ever: 0, bver: -1,
    rcls: 2, rsw: true, otype: 'lamp', osize: 1, sqm: 'a', sqt: 'ko', sqh: 0, qa: null, qv: null, sqo: 'fountain', hmode: 'dom', hfl: 2, hrt: 2, draw: null, drag: null, snap: null, mouse: null,
    fst: 1, fh: null, pmode: 0, plamp: true, wt: 'r', wW: null, wD: null, tmode: 'up', brR: 14, brK: .5, pval: 2, stroke: null, noRoad: [],
    rs: null, rv: null, rapp: false, rent: false, rgv: 0, rfr: false, rsn: null, shk: false,
    lay: { bg: 1, houses: 1, roads: 1, objs: 1, trees: 1, river: 1, labels: 1, sites: 1, park: 1, bld: 1, fence: 1, relief: 0, paint: 1 }, ph: false, sh: 'min', tp: false };
  const OBJI = { tree: '🌳', pine: '🌲', bush: '🌿', lamp: '💡', bench: '🪑', bin: '🗑', stop: '🚏', sign: '🚫', hydrant: '🧯', cone: '🔶', barrier: '🚧', car: '🚗', container: '📦', cart: '🛒', statue: '🗿', fountain: '⛲', fountain8: '⛲', fountain3: '⛲', column: '🏛', lamp2: '🏮', planter: '🪴', cafe: '☕' };
  const HT = { 5: 'Rodinný / bytový dům', 6: 'Veřejná budova', 7: 'Garáž / hala' }, HCOL = { 5: '#d8c6a6', 6: '#cfa3a0', 7: '#9aa2ac' };
  const CK = { road: 'roads', farm: 'farm', house: 'houses', obj: 'objs', mbr: 'mbr', park: 'park', bld: 'bld', fen: 'fen', ford: 'ford', wat: 'wat' };
  const KN = { road: 'Silnice', farm: 'Polní cesta', house: 'Dům', obj: 'Objekt', mbr: 'Most', park: 'Parkoviště', bld: 'Stavba', fen: 'Plot', ford: 'Brod', wat: 'Voda' };
  const FARMN = { p: 'Polní cesta', o: 'Šotolinová cesta', m: 'Bahenní cesta' }, FARMC = { p: '#9a7444', o: '#b8a27a', m: '#5b3d22' };
  const TMODE = [['up', '⬆ Zvednout'], ['down', '⬇ Snížit'], ['flat', '▬ Srovnat'], ['smooth', '≈ Vyhladit'], ['paint', '🎨 Povrch'], ['ford', '🟤 Brod']];
  const hexs = n => '#' + n.toString(16).padStart(6, '0');
  let dpr = 1, W = 0, H = 0;

  // ---------------------------------------------------------------- pomocné
  const toast = (t, ms) => { const e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', ms || 2600) };
  const busy = t => { $('busy').style.display = t ? 'flex' : 'none'; if (t) $('busyT').textContent = t };
  const tick = () => new Promise(r => setTimeout(r, 30));
  const api = (u, o) => fetch(u, Object.assign({ cache: 'no-store' }, o || {}, { headers: Object.assign({ 'x-hof-admin': S.key }, (o && o.headers) || {}) }));
  const w2s = (x, z) => [(x - S.v.cx) * S.v.k + W / 2, (z - S.v.cz) * S.v.k + H / 2];
  const s2w = (sx, sz) => [(sx - W / 2) / S.v.k + S.v.cx, (sz - H / 2) / S.v.k + S.v.cz];
  const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9; let t = ((x - ax) * dx + (z - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; return [Math.hypot(ax + dx * t - x, az + dz * t - z), t, ax + dx * t, az + dz * t] };
  const cent = P => { let x = 0, z = 0; const n = P.length >> 1; for (let i = 0; i < n; i++) { x += P[2 * i]; z += P[2 * i + 1] } return [x / n, z / n] };
  const dens = r => r._d || (r._d = r.P0 || MB.densify(r.S, 2));
  // voda: hustá osa (mezipaměť mimo objekt, ať se neukládá ani nekopíruje do historie)
  const WD = new WeakMap(), wd = w => { let c = WD.get(w); if (!c) { c = MB.watDense(w); WD.set(w, c) } return c };
  const wNew = () => S.wW != null ? S.wW : (MB.WAT[S.wt] || MB.WAT.r).hw || 1.5;
  const setDirty = () => { S.dirty = true; S.ever++; status() };
  const sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t) };
  const isLine = k => k === 'road' || k === 'farm';
  const mpp = () => S.m3 ? S.m3.mpp : 1 / S.v.k;   // metry na pixel (ve 3D v místě ukazatele)

  // ---------------------------------------------------------------- historie (zpět / znovu); terén a povrch jako rozdíly
  const clone = (col, a) => a == null ? null : col === 'roads' ? Object.assign({ cls: a.cls, sw: a.sw, z19: a.z19, S: a.S.map(p => p.slice()) }, a.bv ? { bv: JSON.parse(JSON.stringify(a.bv)) } : {})
    : col === 'farm' ? Object.assign({ t: a.t, S: a.S.map(p => p.slice()) }, a.P0 ? { P0: a.P0 } : {}, a.o ? { o: Object.assign({}, a.o) } : {}) : JSON.parse(JSON.stringify(a));
  const rgBump = ch => { if (ch.some(c => c.col === 'roads' || c.col === 'farm' || c.col === 'houses')) S.rgv++ };   // síť silnic pro trasy se přepočítá
  function commit(ch) { if (!ch.length) return; rgBump(ch); S.hist.push(ch); if (S.hist.length > 80) S.hist.shift(); S.fut = []; setDirty(); if (S.m3) S.m3.changed(ch) }
  function applyCh(ch, dir) {
    const L = dir < 0 ? ch.slice().reverse() : ch;
    for (const c of L) {
      if (c.op === 'ter') { const f = MB.hf(S.D), v = dir < 0 ? c.b : c.a; for (let i = 0; i < c.idx.length; i++)f[c.idx[i]] = v[i]; S.D._hfDirty = true; reliefUpd(c.bb); continue }
      if (c.op === 'pnt') { const a = S.E.pnt.a, v = dir < 0 ? c.b : c.a; for (let i = 0; i < c.idx.length; i++)a[c.idx[i]] = v[i]; paintUpd(c.bb); continue }
      const A = S.E[c.col];
      if (c.op === 'mod') A[c.i] = clone(c.col, dir < 0 ? c.before : c.after);
      else if (c.op === 'add') { if (dir < 0) A.splice(c.i, 1); else A.splice(c.i, 0, clone(c.col, c.after)) }
      else if (c.op === 'del') { if (dir < 0) A.splice(c.i, 0, clone(c.col, c.before)); else A.splice(c.i, 1) } }
  }
  function undo() { const ch = S.hist.pop(); if (!ch) return; applyCh(ch, -1); rgBump(ch); S.fut.push(ch); S.sel = null; setDirty(); if (S.m3) S.m3.changed(ch); panel(); draw() }
  function redo() { const ch = S.fut.pop(); if (!ch) return; applyCh(ch, 1); rgBump(ch); S.hist.push(ch); S.sel = null; setDirty(); if (S.m3) S.m3.changed(ch); panel(); draw() }
  const modBegin = (col, i) => ({ col, i, op: 'mod', before: clone(col, S.E[col][i]) });
  const modEnd = c => { c.after = clone(c.col, S.E[c.col][c.i]); return c };
  // změna koryta: terén z MB.watApply do mřížky a do historie
  const terOp = t => ({ op: 'ter', idx: t.idx, b: t.b, a: t.a, bb: [t.bb[0] - 8, t.bb[1] - 8, t.bb[2] + 8, t.bb[3] + 8] });
  function terApply(t) { if (!t.idx.length) return; const f = MB.hf(S.D); for (let q = 0; q < t.idx.length; q++)f[t.idx[q]] = t.a[q]; S.D._hfDirty = true; reliefUpd([t.bb[0] - 8, t.bb[1] - 8, t.bb[2] + 8, t.bb[3] + 8]) }
  function watCommit(c) { const w = S.E.wat[c.i]; WD.delete(w); const t = MB.watApply(S.D, S.E.wat, [c.before], [w]); terApply(t); const ch = [modEnd(c)]; if (t.idx.length) ch.push(terOp(t)); commit(ch); panel(); draw() }
  function addEnt(col, val) { S.E[col].push(val); const i = S.E[col].length - 1; commit([{ col, i, op: 'add', after: clone(col, val) }]); return i }
  function delEnt(col, i) { const b = clone(col, S.E[col][i]); S.E[col].splice(i, 1); commit([{ col, i, op: 'del', before: b }]) }
  const ent = s => s && CK[s.k] && S.E[CK[s.k]] ? S.E[CK[s.k]][s.i] : null;

  // ---------------------------------------------------------------- načtení
  async function checkKey(k) { try { const r = await fetch('/api/admin', { headers: { 'x-hof-admin': k }, cache: 'no-store' }); const j = await r.json(); return !!j.admin } catch (e) { return false } }
  function askKey(msg) {
    return new Promise(res => { modal(`<h2>🔑 Admin klíč</h2><div class="hint">${msg || 'Editor mapy je jen pro admina. Zadej admin klíč serveru (stejný jako v editoru aut). Uloží se jen v tomto prohlížeči.'}</div>
      <input type="password" id="kIn" placeholder="admin klíč" autocomplete="off"><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn pri" id="kOk">Pokračovat</button></div>`);
      const go = async () => { const k = $('kIn').value.trim(); if (!k) return; if (await checkKey(k)) { try { localStorage.setItem('hof.adminkey', k) } catch (e) { } S.key = k; modal(null); res(k) } else { $('kIn').value = ''; $('kIn').placeholder = 'Klíč nesedí, zkus znovu'; } };
      $('kOk').onclick = go; $('kIn').onkeydown = e => { if (e.key === 'Enter') go() }; setTimeout(() => $('kIn').focus(), 50) });
  }
  async function load() {
    busy('Načítám mapu…'); let d = null;
    try { const r = await api('/api/map/broumov/draft'); if (r.ok) { d = await r.json(); S.src = r.headers.get('x-map') === 'draft' ? 'koncept' : 'zveřejněná mapa' } } catch (e) { }
    if (!d) { const r = await fetch('maps/broumov.json?v=' + Date.now()); d = await r.json(); S.src = 'mapa ze hry' }
    S.D = d; S.hs = MB.terrain(d); S.E = MB.toEdit(d); S.hist = []; S.fut = []; S.sel = null; S.dirty = false; S.conf = []; S.ever = 0; S.bver = 0; S.noRoad = [];
    S.relC = null; S.pntC = null;
    if (!S.img) await new Promise(res => { const im = new Image(); im.onload = () => { S.img = im; res() }; im.onerror = res; im.src = 'maps/broumov-ground.jpg' });
    busy(null); status(); panel(); if (S.m3) S.m3.changed(null); draw();
  }
  function status() {
    const E = S.E; if (!E) return;
    $('st').textContent = 'Zdroj: ' + S.src + (S.dirty ? ' · neuložené změny' : ' · uloženo') + (S.D && S.D.savedAt ? ' · ' + new Date(S.D.savedAt).toLocaleString('cs-CZ') : '');
    const c = [1, 2, 3].map(k => E.roads.filter(r => r.cls === k).length);
    $('bcnt').innerHTML = `silnice <b>${E.roads.length}</b> (1. tř. ${c[0]} · vedlejší ${c[1]} · uličky ${c[2]}) · polní cesty <b>${E.farm.length}</b> · domy <b>${E.houses.length}</b> · objekty <b>${E.objs.length}</b> · mosty ručně <b>${E.mbr.length}</b> · parkoviště <b>${E.park.length}</b> · stavby <b>${(E.bld || []).length}</b> · ploty <b>${E.fen.length}</b> · brody <b>${E.ford.length}</b> · voda <b>${(E.wat || []).length}</b>`;
    $('bcf').innerHTML = S.conf.length ? `<a id="cfA">⚠ zúžení u domů: ${S.conf.length}</a>` : '';
    const a = $('cfA'); if (a) a.onclick = cfNext;
    const cc = $('cfChip'); cc.classList.toggle('on', S.conf.length > 0); cc.textContent = '⚠ ' + S.conf.length;
    $('bSave').classList.toggle('dirty', !!S.dirty);
    $('bUndo').disabled = !S.hist.length; $('bRedo').disabled = !S.fut.length;
  }

  function cfNext() { if (!S.conf.length) return; S.ci = (S.ci + 1) % S.conf.length; const c = S.conf[S.ci]; S.v.cx = c.x; S.v.cz = c.z; S.v.k = Math.max(S.v.k, 3); const prev = S.sel; if (c.ri < S.E.roads.length) S.sel = { k: 'road', i: c.ri }; panel(); selChanged(prev, S.sel); draw(); toast(`Zúžení ${S.ci + 1}/${S.conf.length}: ${c.k} se tu u domu zužuje. Posuň silnici nebo dům, nebo nech zúžení.`) }
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

  // ---------------------------------------------------------------- telefon: rozvržení, vysouvací panel, plovoucí tlačítka
  const isPhone = () => /[?&]phone=1/.test(location.search) || (matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) < 600);
  function layoutMode() { const ph = isPhone(), land = ph && innerWidth > innerHeight, ch = ph !== S.ph; S.ph = ph; document.body.classList.toggle('ph', ph); document.body.classList.toggle('land', land); if (ch && S.E) panel() }
  const isLand = () => document.body.classList.contains('land');
  function sheetPx(st) { const top = $('top').offsetHeight, tb = isLand() ? 0 : $('tools').offsetHeight, avail = innerHeight - top - tb; return st === 'min' ? 56 : st === 'mid' ? Math.round(avail * (isLand() ? .62 : .46)) : Math.round(avail - (isLand() ? 8 : 10)) }
  function setSheet(st, quiet) { S.sh = st; const P = $('side'); if (!S.ph) { P.style.removeProperty('--sh'); P.classList.remove('smin'); fabPos(0); return }
    P.style.setProperty('--sh', sheetPx(st) + 'px'); P.classList.toggle('smin', st === 'min'); fabPos(sheetPx(st)); if (st === 'min') P.scrollTop = 0; const c = P.querySelector('.chev'); if (c) c.textContent = st === 'min' ? '▲' : st === 'max' ? '▼' : '▲' }
  function fabPos(hh) { const f = $('fab'); if (!S.ph || isLand()) { f.style.bottom = ''; f.style.visibility = ''; return } f.style.bottom = `calc(var(--tb) + ${hh + 12}px)`; f.style.visibility = hh > sheetPx('mid') + 40 ? 'hidden' : '' }
  function sheetHead() { const P = $('side'), h2 = P.querySelector('h2'), hd = document.createElement('div'); hd.className = 'shd'; if (h2) hd.appendChild(h2); const ch = document.createElement('button'); ch.className = 'chev'; ch.setAttribute('aria-label', 'Zvětšit / zmenšit panel'); hd.appendChild(ch); P.insertBefore(hd, P.firstChild); setSheet(S.sh, true);
    let st = null;
    hd.onpointerdown = e => { st = { y: e.clientY, x: e.clientX, h: P.offsetHeight, mv: false }; try { hd.setPointerCapture(e.pointerId) } catch (er) { } P.style.transition = 'none' };
    hd.onpointermove = e => { if (!st) return; const dy = e.clientY - st.y; if (!st.mv && Math.abs(dy) < 6) return; st.mv = true; P.classList.remove('smin'); const hh = Math.max(56, Math.min(sheetPx('max'), st.h + (isLand() ? dy : -dy))); P.style.setProperty('--sh', hh + 'px'); fabPos(hh) };
    hd.onpointerup = hd.onpointercancel = () => { if (!st) return; P.style.transition = ''; const mv = st.mv, hh = P.offsetHeight; st = null;
      if (!mv) { setSheet(S.sh === 'min' ? 'mid' : S.sh === 'mid' ? 'max' : 'min'); return }
      setSheet(['min', 'mid', 'max'].map(k => [Math.abs(sheetPx(k) - hh), k]).sort((a, b) => a[0] - b[0])[0][1]) } }
  function selCenter(s) { const E = S.E, o = ent(s); if (!o) return null;
    if (isLine(s.k)) { const P = dens(o); return P[P.length >> 1] }
    if (s.k === 'house') return cent(o[9]);
    if (s.k === 'obj' || s.k === 'park' || s.k === 'ford' || s.k === 'bld') return s.k === 'obj' ? [o[1], o[2]] : [o[0], o[1]];
    if (s.k === 'fen') return cent(o[2]);
    if (s.k === 'mbr') return [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2];
    if (s.k === 'wat') { if (o.t === 'l') return cent(o.S.flat()); const P = wd(o).P; return P[P.length >> 1] } return null }
  // vybraný prvek nesmí zůstat pod panelem
  function ensureVisible(x, z) { if (!S.ph) return;
    if (S.m3) { const land = isLand(); S.m3.ensure(x, z, land ? H : H - Math.max(0, sheetPx(S.sh) - 56), land ? W - (S.sh === 'min' ? 0 : $('side').offsetWidth) : W); return }
    const [sx, sy] = w2s(x, z);
    if (!isLand()) { const visB = H - Math.max(0, sheetPx(S.sh) - 56); if (sy < 36 || sy > visB - 90) S.v.cz = z - (visB * .42 - H / 2) / S.v.k; if (sx < 24 || sx > W - 24) S.v.cx = x }
    else { const visR = W - (S.sh === 'min' ? 0 : $('side').offsetWidth); if (sx < 24 || sx > visR - 36) S.v.cx = x - (visR / 2 - W / 2) / S.v.k; if (sy < 24 || sy > H - 24 || (S.sh === 'min' && sy < 70 && sx > W - $('side').offsetWidth)) S.v.cz = z } draw() }
  function selChanged(prev, p) { if (!S.ph) return; const same = prev && p && prev.k === p.k && prev.i === p.i; if (same) return;
    if (p) { if (S.sh === 'min') setSheet('mid'); const c = selCenter(p); if (c) ensureVisible(c[0], c[1]) } else setSheet('min') }
  function splitRoadAt(s) { const col = CK[s.k], E = S.E, r = E[col][s.i]; if (!r || s.v == null || s.v <= 0 || s.v >= r.S.length - 1) return; const a = r.S.slice(0, s.v + 1), b = r.S.slice(s.v), c = modBegin(col, s.i); r.S = a; delete r.P0; r._d = null; const ch = [modEnd(c)];
    E[col].push(col === 'roads' ? Object.assign({ cls: r.cls, sw: r.sw, z19: r.z19, S: b }, r.bv ? { bv: JSON.parse(JSON.stringify(r.bv)) } : {}) : Object.assign({ t: r.t, S: b }, r.o ? { o: Object.assign({}, r.o) } : {})); ch.push({ col, i: E[col].length - 1, op: 'add', after: clone(col, E[col][E[col].length - 1]) }); commit(ch); S.sel = { k: s.k, i: s.i }; panel(); draw(); toast((s.k === 'farm' ? 'Cesta' : 'Silnice') + ' rozdělená na dvě.') }
  function dupSel() { const s = S.sel, E = S.E; if (!s) return;
    if (s.k === 'house' && E.houses[s.i]) { const b = E.houses[s.i], o = 8, i = addEnt('houses', MB.house(S.hs, movePts(b[9], o, o), { t: b[0], rt: b[1], wh: MB.wallOf(b, S.hs), wc: b[5], rc: b[6], holes: (b[10] || []).map(h => movePts(h, o, o)), pre: b[11], rf: b[12] || null, x: b[13] ? JSON.parse(JSON.stringify(b[13])) : null })); S.sel = { k: 'house', i }; panel(); draw(); toast('Kopie domu je o 8 m vedle – přetáhni ji na místo.') }
    else if (s.k === 'obj' && E.objs[s.i]) { const q = E.objs[s.i].slice(); q[1] += 4; const i = addEnt('objs', q); S.sel = { k: 'obj', i }; panel(); draw() }
    else if (s.k === 'bld' && E.bld[s.i]) { const q = JSON.parse(JSON.stringify(E.bld[s.i])), n = [Math.cos(q[2]), Math.sin(q[2])], d = q[3] + 2; q[0] += n[0] * d; q[1] += n[1] * d; const i = addEnt('bld', q); S.sel = { k: 'bld', i }; panel(); draw(); toast('Kopie stavby je hned vedle.') }
    else if (s.k === 'park' && E.park[s.i]) { const q = E.park[s.i].slice(), n = [-Math.sin(q[2]), Math.cos(q[2])], d = q[4] + 4; q[0] += n[0] * d; q[1] += n[1] * d; const i = addEnt('park', q); S.sel = { k: 'park', i }; panel(); draw(); toast('Kopie parkoviště je hned vedle.') } }
  function fabUpd() { const f = $('fab'); if (!S.ph || !S.E) { f.classList.remove('on'); f._sig = ''; return }
    const d = S.draw, s = S.sel, E = S.E, L = [], o = ent(s);
    if (d && (d.k === 'road' || d.k === 'fen')) L.push(['↶ Bod', () => { d.P.pop(); draw() }, '', !d.P.length], ['✕ Zrušit', cancelDraw, 'bad'], ['✓ Hotovo', d.k === 'fen' ? finishFence : finishRoad, 'pri', d.P.length < 2]);
    else if (d && d.k === 'poly') L.push(['↶ Roh', () => { d.P.pop(); draw() }, '', !d.P.length], ['✕ Zrušit', cancelDraw, 'bad'], ['✓ Hotovo', finishPoly, 'pri', d.P.length < 3]);
    else if (d && (d.k === 'wat' || d.k === 'wpoly')) L.push(['↶ Bod', () => { d.P.pop(); draw() }, '', !d.P.length], ['✕ Zrušit', cancelDraw, 'bad'], ['✓ Hotovo', finishWat, 'pri', d.P.length < (d.k === 'wpoly' ? 3 : 2)]);
    else if (o && s.k === 'wat' && s.v != null) L.push(['🗑 Bod', delSel, 'bad', o.S.length <= (o.t === 'l' ? 3 : 2)], ['✕', () => { s.v = null; panel(); draw() }]);
    else if (d && d.k === 'bridge') L.push(['✕ Zrušit most', cancelDraw, 'bad']);
    else if (d && d.k === 'race') L.push(['↶ Bod', () => { d.P.pop(); if (!d.P.length) S.draw = null; panel(); draw() }, '', !d.P.length], ['✕', cancelDraw, 'bad'], ['⟳ Okruh', () => { d.loop = true; finishRace() }, '', d.P.length < 3], ['✓ Hotovo', finishRace, 'pri', d.P.length < 2]);
    else if (d && d.k === 'sqa') L.push(['↶ Roh', () => { d.P.pop(); if (!d.P.length) S.draw = null; panel(); draw() }, '', !d.P.length], ['✕', cancelDraw, 'bad'], ['✓ Hotovo', finishSq, 'pri', d.P.length < 3]);
    else if (S.tool === 'sq' && S.qa != null && S.qv != null && E.sqa[S.qa]) L.push(['🗑 Roh', sqDelV, 'bad', E.sqa[S.qa].S.length <= 3], ['✕', () => { S.qv = null; panel(); draw() }]);
    else if (S.tool === 'race' && S.rs != null && S.rv != null && E.races[S.rs]) L.push(['🗑 Bod', raceDelPt, 'bad', E.races[S.rs].P.length <= rMin(E.races[S.rs])], ['✕', () => { S.rv = null; panel(); draw() }]);
    else if (o && isLine(s.k) && s.v != null) { const n = o.S.length; L.push(['🗑 Bod', delSel, 'bad', n <= 2]); if (s.v > 0 && s.v < n - 1) L.push(['✂ Rozdělit', () => splitRoadAt(s)]); L.push(['✕', () => { s.v = null; panel(); draw() }]) }
    else if (o && s.k === 'house' && s.v != null) L.push(['🗑 Roh', delSel, 'bad', o[9].length <= 6], ['✕', () => { s.v = null; draw() }]);
    else if (o && s.k === 'fen' && s.v != null) L.push(['🗑 Bod', delSel, 'bad', o[2].length <= 4], ['✕', () => { s.v = null; draw() }]);
    else if (o) { L.push(['🗑 Smazat', delSel, 'bad']); if (s.k === 'house' || s.k === 'obj' || s.k === 'park' || s.k === 'bld') L.push(['⧉ Kopie', dupSel]); if (!S.m3 && (s.k === 'mbr' || s.k === 'park' || s.k === 'house' || s.k === 'bld')) L.push(['🧊 3D', () => open3D(selCenter(s))]); L.push(['✕', () => { const prev = S.sel; S.sel = null; panel(); selChanged(prev, null); draw() }]) }
    const sig = L.map(b => b[0] + (b[3] ? '0' : '1')).join('|'); f.classList.toggle('on', L.length > 0); if (sig === f._sig) return; f._sig = sig; f.innerHTML = '';
    for (const [t, fn, c, dis] of L) { const b = document.createElement('button'); b.textContent = t; if (c) b.className = c; b.disabled = !!dis; b.onclick = e => { e.stopPropagation(); fn(); f._sig = ''; fabUpd() }; f.appendChild(b) } }
  const hx = (desk, ph) => S.ph ? ph : desk;

  // ---------------------------------------------------------------- reliéf terénu a namalovaný povrch (obrázky nad mapou, po tahu štětcem se přepočítá jen kus)
  function reliefC() { if (S.relC) return S.relC; const g = S.D.hgrid, c = document.createElement('canvas'); c.width = g.nx; c.height = g.nz; S.relC = c; reliefUpd(null); return c }
  function reliefUpd(bb) { if (!S.relC) return; const g = S.D.hgrid, f = MB.hf(S.D), nx = g.nx, nz = g.nz, cs = g.cell;
    let i0 = 0, i1 = nx - 1, j0 = 0, j1 = nz - 1; if (bb) { i0 = Math.max(0, Math.floor((bb[0] - g.x0) / cs) - 2); i1 = Math.min(nx - 1, Math.ceil((bb[2] - g.x0) / cs) + 2); j0 = Math.max(0, Math.floor((bb[1] - g.z0) / cs) - 2); j1 = Math.min(nz - 1, Math.ceil((bb[3] - g.z0) / cs) + 2) }
    if (i1 < i0 || j1 < j0) return; const w = i1 - i0 + 1, h = j1 - j0 + 1, c2 = S.relC.getContext('2d'), im = c2.createImageData(w, h), d = im.data, lx = -.5, ly = .74, lz = -.45;
    for (let j = j0; j <= j1; j++)for (let i = i0; i <= i1; i++) { const k = j * nx + i, gx = (f[j * nx + Math.min(nx - 1, i + 1)] - f[j * nx + Math.max(0, i - 1)]) / (2 * cs), gz = (f[Math.min(nz - 1, j + 1) * nx + i] - f[Math.max(0, j - 1) * nx + i]) / (2 * cs), l = Math.hypot(gx, 1, gz);
      const s = (-gx * lx + ly - gz * lz) / l - ly, o = ((j - j0) * w + (i - i0)) * 4; if (s < 0) { d[o] = d[o + 1] = d[o + 2] = 0; d[o + 3] = Math.min(190, -s * 900) } else { d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = Math.min(105, s * 650) } }
    c2.putImageData(im, i0, j0) }
  const PCOL = MB.PNT.map(q => q && [parseInt(q.col.slice(1, 3), 16), parseInt(q.col.slice(3, 5), 16), parseInt(q.col.slice(5, 7), 16)]);
  function paintC() { if (S.pntC) return S.pntC; const G = S.E.pnt, c = document.createElement('canvas'); c.width = G.nw; c.height = G.nh; S.pntC = c; paintUpd(null); return c }
  function paintUpd(bb) { if (!S.pntC) return; const G = S.E.pnt;
    let i0 = 0, i1 = G.nw - 1, j0 = 0, j1 = G.nh - 1; if (bb) { i0 = Math.max(0, Math.floor((bb[0] - G.x0) / G.c) - 1); i1 = Math.min(G.nw - 1, Math.ceil((bb[2] - G.x0) / G.c) + 1); j0 = Math.max(0, Math.floor((bb[1] - G.z0) / G.c) - 1); j1 = Math.min(G.nh - 1, Math.ceil((bb[3] - G.z0) / G.c) + 1) }
    if (i1 < i0 || j1 < j0) return; const w = i1 - i0 + 1, h = j1 - j0 + 1, c2 = S.pntC.getContext('2d'), im = c2.createImageData(w, h), d = im.data;
    for (let j = j0; j <= j1; j++)for (let i = i0; i <= i1; i++) { const v = G.a[j * G.nw + i], o = ((j - j0) * w + (i - i0)) * 4; if (v && PCOL[v]) { d[o] = PCOL[v][0]; d[o + 1] = PCOL[v][1]; d[o + 2] = PCOL[v][2]; d[o + 3] = 175 } }
    c2.putImageData(im, i0, j0) }

  // ---------------------------------------------------------------- kreslení
  function resize() { layoutMode(); dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; setSheet(S.sh, true); if (S.m3) S.m3.size(); else drawNow(); fabUpd() }
  function polyPath(P, closed) { ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++)ctx.lineTo(P[i][0], P[i][1]); if (closed) ctx.closePath() }
  const flatPath = (P, closed) => { ctx.beginPath(); ctx.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2)ctx.lineTo(P[i], P[i + 1]); if (closed) ctx.closePath() };
  let rq = 0;
  function draw() { if (S.m3) { S.m3.req(); fabUpd(); return } if (rq) return; rq = requestAnimationFrame(() => { rq = 0; drawNow(); fabUpd() }) }
  const isSel = (k, i) => S.sel && S.sel.k === k && S.sel.i === i;
  function drawNow() {
    if (!S.E) return; const k = S.v.k, D = S.D, E = S.E, L = S.lay, px = 1 / k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#0e1114'; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (W / 2 - S.v.cx * k), dpr * (H / 2 - S.v.cz * k));
    const [vx0, vz0] = s2w(0, 0), [vx1, vz1] = s2w(W, H), vis = (x0, z0, x1, z1) => x1 > vx0 - 20 && x0 < vx1 + 20 && z1 > vz0 - 20 && z0 < vz1 + 20;
    if (L.bg && S.img) { const T = D.tex || { x0: -1750, x1: 1750, z0: -1300, z1: 1300 }; ctx.imageSmoothingEnabled = k < 2; ctx.globalAlpha = .85; ctx.drawImage(S.img, T.x0, T.z0, T.x1 - T.x0, T.z1 - T.z0); ctx.globalAlpha = 1 }
    if (L.relief || S.tool === 'ter') { const g = D.hgrid; ctx.imageSmoothingEnabled = true; ctx.drawImage(reliefC(), g.x0 - g.cell / 2, g.z0 - g.cell / 2, g.nx * g.cell, g.nz * g.cell) }
    if (L.paint) { const G = E.pnt; ctx.imageSmoothingEnabled = k < 1.2; ctx.drawImage(paintC(), G.x0 - G.c / 2, G.z0 - G.c / 2, G.nw * G.c, G.nh * G.c) }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // řeka
    if (L.river) E.wat.forEach((w, i) => { const on = isSel('wat', i), T = MB.WAT[w.t] || MB.WAT.r;
      if (w.t === 'l') { if (!w.S || w.S.length < 3) return; polyPath(w.S, true); ctx.fillStyle = 'rgba(63,134,201,.88)'; ctx.fill(); ctx.strokeStyle = on ? '#27e0d0' : '#2a5f8f'; ctx.lineWidth = (on ? 2.5 : 1) * px; ctx.stroke(); return }
      const dn = wd(w), P = dn.P; if (P.length < 2) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1] } if (!vis(x0 - 20, z0 - 20, x1 + 20, z1 + 20)) return;
      ctx.strokeStyle = T.col; for (let j = 0; j < P.length - 1; j++) { ctx.lineWidth = Math.max(2 * dn.hw[j], 1.5 * px); ctx.beginPath(); ctx.moveTo(P[j][0], P[j][1]); ctx.lineTo(P[j + 1][0], P[j + 1][1]); ctx.stroke() }
      if (on) { ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2 * px; polyPath(P); ctx.stroke() }
      // šipky po proudu
      if (k > .45) { ctx.strokeStyle = 'rgba(235,245,255,.8)'; ctx.lineWidth = Math.max(.25, 1.5 * px); const st = Math.max(40, 120 * px); let acc = st / 2;
        for (let j = 0; j < P.length - 1; j++) { const sl = Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]); acc += sl; if (acc < st) continue; acc = 0; const ux = (P[j + 1][0] - P[j][0]) / (sl || 1), uz = (P[j + 1][1] - P[j][1]) / (sl || 1), a = Math.max(1.2, Math.min(dn.hw[j] * .8, 7 * px)), cx = P[j][0], cz = P[j][1];
          ctx.beginPath(); ctx.moveTo(cx - ux * a - uz * a, cz - uz * a + ux * a); ctx.lineTo(cx, cz); ctx.lineTo(cx - ux * a + uz * a, cz - uz * a - ux * a); ctx.stroke() } } });
    // brody
    E.ford.forEach((f, i) => { if (!vis(f[0] - f[3], f[1] - f[3], f[0] + f[3], f[1] + f[3])) return; ctx.save(); ctx.translate(f[0], f[1]); ctx.rotate(f[2]);
      ctx.fillStyle = 'rgba(92,72,48,.85)'; ctx.beginPath(); ctx.ellipse(0, 0, f[3] / 2 * 1.3, f[4] / 2 * 1.3, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(96,120,128,.9)'; ctx.beginPath(); ctx.ellipse(0, 0, f[3] / 2 * .86, f[4] / 2 * .86, 0, 0, 7); ctx.fill();
      if (isSel('ford', i)) { ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2.5 * px; ctx.beginPath(); ctx.ellipse(0, 0, f[3] / 2 * 1.3, f[4] / 2 * 1.3, 0, 0, 7); ctx.stroke() } ctx.restore() });
    // parkoviště
    if (L.park) E.park.forEach((p, i) => { const K = MB.parkCorners(p); if (!vis(Math.min(...K.map(q => q[0])), Math.min(...K.map(q => q[1])), Math.max(...K.map(q => q[0])), Math.max(...K.map(q => q[1])))) return;
      polyPath(K, true); ctx.fillStyle = '#4a4b4f'; ctx.fill(); ctx.strokeStyle = isSel('park', i) ? '#27e0d0' : '#2c2d30'; ctx.lineWidth = (isSel('park', i) ? 2.5 : 1) * px; ctx.stroke();
      if (k > .7) { const lay = MB.parkLay(p); ctx.strokeStyle = 'rgba(240,238,230,.85)'; ctx.lineWidth = Math.max(.12, .8 * px); ctx.lineCap = 'butt'; ctx.beginPath(); for (const q of lay.lines) { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[2], q[3]) } ctx.stroke(); ctx.lineCap = 'round';
        ctx.fillStyle = '#f2d26b'; for (const l of lay.lamps) { ctx.beginPath(); ctx.arc(l[0], l[1], Math.max(.35, 2.5 * px), 0, 7); ctx.fill() } }
      if (k > 1.3) { ctx.fillStyle = '#e9eef5'; ctx.font = 'bold ' + Math.min(p[4] * .5, 22 * px) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('P', p[0], p[1]) } });
    // plochy náměstí (nástroj 🏛): obkreslený tvar s povrchem, vyvýšené mají světlý obrubník
    (E.sqa || []).forEach((a, i) => { const P = a.S; if (!P || P.length < 3) return; const q = MB.SQA[a.t] || MB.SQA.ko, on = S.tool === 'sq' && S.qa === i;
      ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let j = 1; j < P.length; j++)ctx.lineTo(P[j][0], P[j][1]); ctx.closePath(); ctx.fillStyle = q.col; ctx.globalAlpha = .93; ctx.fill(); ctx.globalAlpha = 1;
      if (k > .9 && (a.t === 'za' || a.t === 'ko')) { ctx.save(); ctx.clip(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]) }
        if (a.t === 'za') { const F = ['#d8344f', '#f0cf4a', '#e07ab8', '#f4f1ea']; let n = 0; for (let z = z0; z < z1; z += 1.1)for (let x = x0 + (n & 1) * .55; x < x1; x += 1.1) { ctx.fillStyle = F[n++ % 4]; ctx.fillRect(x, z, .35, .35) } }
        else { ctx.strokeStyle = 'rgba(60,58,55,.35)'; ctx.lineWidth = .06; ctx.beginPath(); for (let z = z0; z < z1; z += .6) { ctx.moveTo(x0, z); ctx.lineTo(x1, z) } ctx.stroke() } ctx.restore() }
      ctx.strokeStyle = on ? '#27e0d0' : a.h > 0 ? '#ece6d8' : 'rgba(0,0,0,.35)'; ctx.lineWidth = (on ? 2.5 : a.h > 0 ? 2 : 1) * px; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let j = 1; j < P.length; j++)ctx.lineTo(P[j][0], P[j][1]); ctx.closePath(); ctx.stroke() });
    // polní cesty
    if (L.roads) { ctx.setLineDash([6, 4]); E.farm.forEach((f, i) => { const P = dens(f); ctx.strokeStyle = isSel('farm', i) ? '#27e0d0' : FARMC[f.t] || FARMC.p; ctx.lineWidth = 2 * MB.fhw(f); polyPath(P); ctx.stroke() }); ctx.setLineDash([]) }
    // stavby (stavby.js)
    if (L.bld && window.STAVBY) (E.bld || []).forEach((b, i) => { const r = Math.hypot(b[3], b[4]) / 2 + 8; if (!vis(b[0] - r, b[1] - r, b[0] + r, b[1] + r)) return; try { STAVBY.draw2d(ctx, b, px, isSel('bld', i)) } catch (e) { } });
    // chráněná místa (dům tvůrce, parkovací dům, Race Hub, Dílna, Autosalon, letiště)
    if (L.sites) { ctx.strokeStyle = 'rgba(39,224,208,.7)'; ctx.lineWidth = 1.5 * px; ctx.setLineDash([8 * px, 6 * px]);
      const Hm = D.home; if (Hm) { const w = (u, v) => [Hm.ox + Hm.dx * u + Hm.nx * v, Hm.oz + Hm.dz * u + Hm.nz * v]; polyPath([w(-27.5, -.5), w(27.5, -.5), w(27.5, 48.5), w(-27.5, 48.5)], true); ctx.stroke() }
      if (D.ga) ctx.strokeRect(D.ga.x - 3, D.ga.z - 3, 77, 40); for (const b of D.drv || []) if (b.lot) ctx.strokeRect(b.lot.x0, b.lot.z0, b.lot.x1 - b.lot.x0, b.lot.z1 - b.lot.z0); if (D.air) ctx.strokeRect(D.air.x - 300, D.air.z - 200, 212, 390); ctx.setLineDash([]) }
    // domy
    if (L.houses) E.houses.forEach((b, i) => { const P = b[9]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let q = 0; q < P.length; q += 2) { if (P[q] < x0) x0 = P[q]; if (P[q] > x1) x1 = P[q]; if (P[q + 1] < z0) z0 = P[q + 1]; if (P[q + 1] > z1) z1 = P[q + 1] } if (!vis(x0, z0, x1, z1)) return;
      ctx.beginPath(); ctx.moveTo(P[0], P[1]); for (let q = 2; q < P.length; q += 2)ctx.lineTo(P[q], P[q + 1]); ctx.closePath(); for (const h of b[10] || []) { ctx.moveTo(h[0], h[1]); for (let q = 2; q < h.length; q += 2)ctx.lineTo(h[q], h[q + 1]); ctx.closePath() }
      ctx.fillStyle = HCOL[b[0]] || HCOL[5]; ctx.globalAlpha = .9; ctx.fill('evenodd'); ctx.globalAlpha = 1; ctx.strokeStyle = '#3a2f25'; ctx.lineWidth = 1 * px; ctx.stroke();
      if (k > 1.2) { const c = cent(P); ctx.fillStyle = hexs(b[6]); ctx.beginPath(); ctx.arc(c[0], c[1], 1.2, 0, 7); ctx.fill(); if (b[11] && MB.PRE[b[11]] && k > 2) { ctx.font = (14 * px) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(MB.PRE[b[11]].ic, c[0], c[1] - 16 * px) } } });
    // silnice: chodníky, obrys, vozovka
    if (L.roads) {
      const RD = E.roads.map((r, i) => { const P = dens(r); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1] } return vis(x0 - 10, z0 - 10, x1 + 10, z1 + 10) ? i : -1 }).filter(i => i >= 0);
      for (const i of RD) { const r = E.roads[i], hw = MB.rhw(r), sw = MB.rsw(r); if (r.sw && sw) { ctx.strokeStyle = '#c9c4b8'; ctx.lineWidth = 2 * (hw + sw); polyPath(dens(r)); ctx.stroke() } }
      for (const i of RD) { const r = E.roads[i]; ctx.strokeStyle = isSel('road', i) ? '#27e0d0' : '#26292d'; ctx.lineWidth = 2 * MB.rhw(r) + Math.max(.6, 2.5 * px); polyPath(dens(r)); ctx.stroke() }
      for (const c of [3, 2, 1]) for (const i of RD) { const r = E.roads[i]; if (r.cls !== c) continue; const C = MB.CLS[c]; ctx.strokeStyle = C.col; ctx.lineWidth = 2 * MB.rhw(r); polyPath(dens(r)); ctx.stroke(); if (r.bv && r.bv.med) { ctx.strokeStyle = '#5f9a4a'; ctx.lineWidth = 2 * r.bv.med; polyPath(dens(r)); ctx.stroke() } }
      if (k > 1.5) { ctx.strokeStyle = 'rgba(40,40,40,.45)'; ctx.lineWidth = .15; ctx.setLineDash([3, 3]); for (const i of RD) { const r = E.roads[i]; if (r.cls === 3) continue; polyPath(dens(r)); ctx.stroke() } ctx.setLineDash([]) }
      // mosty: automatické (nad vodou, z posledního výpočtu) a ručně přidané (vyvýšené mají čárkovaně náběhy)
      for (const b of D.bridges || []) { if (b[11] === 1) continue; ctx.strokeStyle = 'rgba(120,84,50,.95)'; ctx.lineWidth = b[6] + 1.2; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[3], b[4]); ctx.stroke(); ctx.strokeStyle = '#d7d2c8'; ctx.lineWidth = b[6] - .6; ctx.stroke(); ctx.lineCap = 'round' }
      E.mbr.forEach((b, i) => { const on = isSel('mbr', i), L0 = Math.hypot(b[2] - b[0], b[3] - b[1]) || 1, ux = (b[2] - b[0]) / L0, uz = (b[3] - b[1]) / L0; ctx.lineCap = 'butt';
        if (b[4] > 0) { const r0 = b[5] != null ? b[5] : MB.rampDef(b[4]), r1 = b[6] != null ? b[6] : MB.rampDef(b[4]); ctx.strokeStyle = on ? 'rgba(39,224,208,.45)' : 'rgba(224,122,46,.4)'; ctx.lineWidth = 7; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(b[0] - ux * r0, b[1] - uz * r0); ctx.lineTo(b[0], b[1]); ctx.moveTo(b[2], b[3]); ctx.lineTo(b[2] + ux * r1, b[3] + uz * r1); ctx.stroke() }
        ctx.strokeStyle = on ? '#27e0d0' : '#e07a2e'; ctx.lineWidth = 9; ctx.setLineDash([2, 1.2]); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[2], b[3]); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'round';
        if (k > 1 && b[4] > 0) { ctx.fillStyle = '#fff'; ctx.font = 'bold ' + (12 * px) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('↑' + b[4] + ' m', (b[0] + b[2]) / 2, (b[1] + b[3]) / 2) } });
    }
    // ploty
    if (L.fence) E.fen.forEach((f, i) => { const P = f[2]; if (P.length < 4) return; const st = MB.FEN[f[0]] || MB.FEN[0], on = isSel('fen', i); ctx.strokeStyle = on ? '#27e0d0' : st.col; ctx.lineWidth = Math.max(f[0] === 2 ? .9 : .35, (on ? 3.5 : 2.2) * px); if (f[0] === 4) ctx.setLineDash([3 * px, 2 * px]); flatPath(P); ctx.stroke(); ctx.setLineDash([]) });
    // objekty
    if (L.objs || L.trees) { const sh = k > 1.4; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      E.objs.forEach((o, i) => { const tr = o[0] === 'tree' || o[0] === 'pine'; if (tr ? !L.trees : !L.objs) return; if (!vis(o[1] - 3, o[2] - 3, o[1] + 3, o[2] + 3)) return; const on = isSel('obj', i), s = o[4] || 1;
        if (tr) { ctx.fillStyle = o[0] === 'pine' ? 'rgba(38,92,52,.85)' : 'rgba(70,128,58,.8)'; ctx.beginPath(); ctx.arc(o[1], o[2], 2.2 * s, 0, 7); ctx.fill(); if (on) { ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2 * px; ctx.stroke() } return }
        const r = Math.max(.9 * s, 5 * px); ctx.fillStyle = on ? '#27e0d0' : 'rgba(20,23,28,.85)'; ctx.beginPath(); ctx.arc(o[1], o[2], r, 0, 7); ctx.fill(); ctx.strokeStyle = '#f2b632'; ctx.lineWidth = 1.5 * px; ctx.stroke();
        const a = o[3] || 0; ctx.beginPath(); ctx.moveTo(o[1], o[2]); ctx.lineTo(o[1] + Math.cos(a) * r * 1.6, o[2] - Math.sin(a) * r * 1.6); ctx.stroke();
        if (sh) { ctx.font = (r * 1.25) + 'px sans-serif'; ctx.fillText(OBJI[o[0]] || '?', o[1], o[2] + r * .05) } }) }
    // popisky ulic a míst
    if (L.labels && k > .6) { ctx.font = (12 * px) + 'px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3 * px; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.fillStyle = '#fff';
      for (const s of D.st || []) { if (!vis(s[1][0] - 50, s[1][1] - 10, s[1][0] + 50, s[1][1] + 10)) continue; ctx.strokeText(s[0], s[1][0], s[1][1]); ctx.fillText(s[0], s[1][0], s[1][1]) }
      ctx.fillStyle = '#9ff3ea'; for (const p of (D.poi || []).concat(D.game || [])) { ctx.strokeText(p[0], p[1][0], p[1][1] - 6 * px); ctx.fillText(p[0], p[1][0], p[1][1] - 6 * px) } }
    // zúžení u domů (z posledního výpočtu)
    if (S.conf.length) { ctx.strokeStyle = '#ff5a4f'; ctx.lineWidth = 2 * px; for (const c of S.conf) { if (!vis(c.x - 5, c.z - 5, c.x + 5, c.z + 5)) continue; ctx.beginPath(); ctx.arc(c.x, c.z, Math.max(3, 7 * px), 0, 7); ctx.stroke() } }
    // výběr a úchyty
    const sel = S.sel, so = ent(sel); ctx.lineWidth = 1.5 * px;
    const hnd = (x, z, on, round) => { const r = (S.ph ? 8 : 5) * px; ctx.fillStyle = on ? '#f2b632' : '#fff'; ctx.strokeStyle = '#0b0d10'; ctx.beginPath(); if (round) ctx.arc(x, z, r * .8, 0, 7); else ctx.rect(x - r, z - r, 2 * r, 2 * r); ctx.fill(); ctx.stroke() };
    const rotH = () => { const rh = rotHandle(); if (rh) { ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 1.5 * px; ctx.beginPath(); ctx.moveTo(rh[2], rh[3]); ctx.lineTo(rh[0], rh[1]); ctx.stroke(); hnd(rh[0], rh[1], false, true) } };
    if (so && isLine(sel.k)) { const P = so.S; for (let j = 0; j < P.length - 1; j++)hnd((P[j][0] + P[j + 1][0]) / 2, (P[j][1] + P[j + 1][1]) / 2, false, true); P.forEach((p, j) => hnd(p[0], p[1], sel.v === j)) }
    if (so && sel.k === 'house') { const P = so[9]; ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2.5 * px; flatPath(P, true); ctx.stroke();
      if (window.STAVBY && STAVBY.hxAny(STAVBY.hx(so))) { const lay = hxLay(so); if (lay) { ctx.strokeStyle = '#f2b632'; ctx.lineWidth = 4 * px; ctx.beginPath(); ctx.moveTo(lay.ax + lay.nx * .8, lay.az + lay.nz * .8); ctx.lineTo(lay.bx + lay.nx * .8, lay.bz + lay.nz * .8); ctx.stroke() } }
      const G = MB.roofTris(so, 0); if (G) { const F = G.F, at = (u, v) => [F.O[0] + F.ux * u + F.vx * v, F.O[1] + F.uz * u + F.vz * v]; ctx.strokeStyle = hexs(so[6]); ctx.lineWidth = 2 * px; ctx.setLineDash([5 * px, 3 * px]); ctx.beginPath();
        if (so[1] === 1) { const a = at(-F.L / 2, 0), b = at(F.L / 2, 0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]) } else if (so[1] === 4) { const c = at(0, 0); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = at(u * F.L / 2, v * F.Wd / 2); ctx.moveTo(c[0], c[1]); ctx.lineTo(q[0], q[1]) } } else { const f = (so[12] && so[12].f) ? -1 : 1, a = at(-F.L / 2, f * F.Wd / 2), b = at(F.L / 2, f * F.Wd / 2), m = at(0, 0), t = at(0, f * F.Wd * .4); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(m[0], m[1]); ctx.lineTo(t[0], t[1]) }
        ctx.stroke(); ctx.setLineDash([]) }
      for (let q = 0; q < P.length; q += 2) { const r = (q + 2) % P.length; hnd((P[q] + P[r]) / 2, (P[q + 1] + P[r + 1]) / 2, false, true) } for (let q = 0; q < P.length; q += 2)hnd(P[q], P[q + 1], sel.v === q >> 1); rotH() }
    if (so && sel.k === 'fen') { const P = so[2]; for (let q = 0; q + 3 < P.length; q += 2)hnd((P[q] + P[q + 2]) / 2, (P[q + 1] + P[q + 3]) / 2, false, true); for (let q = 0; q < P.length; q += 2)hnd(P[q], P[q + 1], sel.v === q >> 1) }
    if (so && sel.k === 'wat') { const P = so.S, nn = so.t === 'l' ? P.length : P.length - 1; for (let j = 0; j < nn; j++) { const q = P[(j + 1) % P.length]; hnd((P[j][0] + q[0]) / 2, (P[j][1] + q[1]) / 2, false, true) } P.forEach((p, j) => hnd(p[0], p[1], sel.v === j)) }
    if (so && (sel.k === 'obj' || sel.k === 'park' || sel.k === 'ford' || sel.k === 'bld')) rotH();
    if (so && sel.k === 'mbr') { hnd(so[0], so[1]); hnd(so[2], so[3]) }
    if (S.tool === 'race') drawRaces(px, hnd);
    if (S.tool === 'sq' && S.qa != null && E.sqa && E.sqa[S.qa]) { const P = E.sqa[S.qa].S; for (let j = 0; j < P.length; j++) { const q = P[(j + 1) % P.length]; hnd((P[j][0] + q[0]) / 2, (P[j][1] + q[1]) / 2, false, true) } P.forEach((p, j) => hnd(p[0], p[1], S.qv === j)) }
    // rozkreslené
    const dr = S.draw;
    if (dr && dr.k === 'road' && dr.P.length) { const fm = typeof S.rcls === 'string', C = fm ? { col: FARMC[S.rcls], hw: MB.fhw({ t: S.rcls }) } : MB.CLS[S.rcls], P = dr.P.concat(S.mouse ? [S.snap ? [S.snap[0], S.snap[1]] : S.mouse] : []); ctx.globalAlpha = .75; ctx.strokeStyle = C.col; ctx.lineWidth = 2 * C.hw; polyPath(P); ctx.stroke(); ctx.globalAlpha = 1; P.forEach(p => hnd(p[0], p[1])) }
    if (dr && dr.k === 'fen' && dr.P.length) { const P = dr.P.concat(S.mouse ? [S.snap ? [S.snap[0], S.snap[1]] : S.mouse] : []); ctx.strokeStyle = (MB.FEN[S.fst] || MB.FEN[0]).col; ctx.lineWidth = Math.max(.5, 3 * px); polyPath(P); ctx.stroke(); P.forEach(p => hnd(p[0], p[1])) }
    if (dr && dr.k === 'wat' && dr.P.length) { const P = dr.P.concat(S.mouse ? [S.snap ? [S.snap[0], S.snap[1]] : S.mouse] : []); ctx.globalAlpha = .75; ctx.strokeStyle = (MB.WAT[dr.t] || MB.WAT.r).col; ctx.lineWidth = Math.max(2 * wNew(), 2 * px); polyPath(P); ctx.stroke(); ctx.globalAlpha = 1; dr.P.forEach(p => hnd(p[0], p[1])) }
    if (dr && dr.k === 'wpoly' && dr.P.length) { const P = dr.P.concat(S.mouse ? [S.mouse] : []); ctx.fillStyle = 'rgba(63,134,201,.55)'; ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2 * px; polyPath(P, true); ctx.fill(); ctx.stroke(); dr.P.forEach((p, q) => hnd(p[0], p[1], q === 0 && dr.P.length >= 3)) }
    if (dr && dr.k === 'rect' && dr.b) { const [a, b] = [dr.a, dr.b]; ctx.fillStyle = 'rgba(216,198,166,.6)'; ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); ctx.fill(); ctx.stroke() }
    if (dr && dr.k === 'poly' && dr.P.length) { const P = dr.P.concat(S.mouse ? [S.mouse] : []); ctx.fillStyle = 'rgba(216,198,166,.6)'; ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2 * px; polyPath(P, true); ctx.fill(); ctx.stroke(); dr.P.forEach(p => hnd(p[0], p[1])) }
    if (dr && dr.k === 'sqa' && dr.P.length) { const q = MB.SQA[S.sqt] || MB.SQA.ko, P = dr.P.concat(S.mouse ? [S.mouse] : []); ctx.fillStyle = q.col; ctx.globalAlpha = .6; ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2 * px; polyPath(P, true); ctx.fill(); ctx.globalAlpha = 1; ctx.stroke(); dr.P.forEach((p, j) => hnd(p[0], p[1], j === 0 && dr.P.length >= 3)) }
    if (dr && dr.k === 'bridge' && dr.a) { const m = S.snap || S.mouse; ctx.strokeStyle = '#e07a2e'; ctx.lineWidth = 9; ctx.lineCap = 'butt'; ctx.globalAlpha = .7; ctx.beginPath(); ctx.moveTo(dr.a[0], dr.a[1]); if (m) ctx.lineTo(m[0], m[1]); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineCap = 'round'; hnd(dr.a[0], dr.a[1]) }
    if (S.snap && (S.tool === 'road' || S.tool === 'bridge' || S.tool === 'fence' || S.tool === 'wat' || (S.drag && /rv|fv|wv/.test(S.drag.k)))) { ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(S.snap[0], S.snap[1], (S.ph ? 14 : 8) * px, 0, 7); ctx.stroke() }
    // štětec terénu
    if (S.tool === 'ter' && S.tmode !== 'ford' && S.mouse) { ctx.strokeStyle = S.tmode === 'paint' ? (MB.PNT[S.pval] ? MB.PNT[S.pval].col : '#fff') : '#f2b632'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(S.mouse[0], S.mouse[1], S.brR, 0, 7); ctx.stroke(); ctx.globalAlpha = .35; ctx.beginPath(); ctx.arc(S.mouse[0], S.mouse[1], S.brR * .5, 0, 7); ctx.stroke(); ctx.globalAlpha = 1 }
    // tažený bod na dotyku: kroužek kolem, ať je vidět i pod prstem
    if (S.tp && S.drag && S.drag.go && /rv|hv|mv|fv|wv|gv|qv/.test(S.drag.k) && S.mouse) { ctx.strokeStyle = 'rgba(242,182,50,.9)'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(S.mouse[0], S.mouse[1], 26 * px, 0, 7); ctx.stroke() }
    // měřítko
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const m = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(v => v * k > 70) || 1000; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(10, H - 30, m * k + 50, 22); ctx.fillStyle = '#fff'; ctx.fillRect(16, H - 16, m * k, 3); ctx.font = '12px system-ui'; ctx.textAlign = 'left'; ctx.fillText(m + ' m', 22 + m * k, H - 13);
  }
  // úchyt otáčení vybraného prvku: [x, z, cx, cz]
  function rotHandle() {
    const s = S.sel, px = mpp(), o = ent(s); if (!o) return null;
    if (s.k === 'house') { const c = cent(o[9]); let mz = 1e9; for (let q = 1; q < o[9].length; q += 2)mz = Math.min(mz, o[9][q]); return [c[0], mz - (S.ph ? 40 : 26) * px, c[0], c[1]] }
    if (s.k === 'obj') { if (o[0] === 'tree' || o[0] === 'pine' || o[0] === 'bush') return null; const a = o[3] || 0, r = Math.max(2.2, (S.ph ? 48 : 34) * px); return [o[1] + Math.cos(a) * r, o[2] - Math.sin(a) * r, o[1], o[2]] }
    if (s.k === 'park' || s.k === 'ford' || s.k === 'bld') { const a = o[2], r = o[3] / 2 + (S.ph ? 40 : 26) * px; return [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r, o[0], o[1]] }
    return null;
  }

  // ---------------------------------------------------------------- výběr a přichytávání
  function pick(x, z) {
    const px = (S.tp ? 2.2 : 1) * mpp(), E = S.E; let tb = null;
    if (S.lay.objs || S.lay.trees) { let best = null; E.objs.forEach((o, i) => { const tr = o[0] === 'tree' || o[0] === 'pine'; if (tr ? !S.lay.trees : !S.lay.objs) return; const d = Math.hypot(o[1] - x, o[2] - z), r = tr ? 2.2 * (o[4] || 1) : Math.max(1, 7 * px); if (d < r && (!best || d < best[0])) best = [d, i] }); if (best && !(E.objs[best[1]][0] === 'tree' || E.objs[best[1]][0] === 'pine')) return { k: 'obj', i: best[1] }; tb = best }
    for (let i = E.mbr.length - 1; i >= 0; i--) { const b = E.mbr[i]; if (segD(x, z, b[0], b[1], b[2], b[3])[0] < Math.max(5, 6 * px)) return { k: 'mbr', i } }
    if (S.lay.fence) for (let i = E.fen.length - 1; i >= 0; i--) { const P = E.fen[i][2]; for (let q = 0; q + 3 < P.length; q += 2)if (segD(x, z, P[q], P[q + 1], P[q + 2], P[q + 3])[0] < Math.max(1.2, 7 * px)) return { k: 'fen', i } }
    if (S.lay.roads) { let best = null; E.roads.forEach((r, i) => { const P = dens(r), hw = Math.max(MB.rhw(r), 5 * px); for (let j = 0; j < P.length - 1; j++) { const d = segD(x, z, P[j][0], P[j][1], P[j + 1][0], P[j + 1][1])[0]; if (d < hw && (!best || d < best[0])) best = [d, i] } }); if (best) return { k: 'road', i: best[1] };
      E.farm.forEach((r, i) => { const P = dens(r), hw = Math.max(MB.fhw(r), 5 * px); for (let j = 0; j < P.length - 1; j++) { const d = segD(x, z, P[j][0], P[j][1], P[j + 1][0], P[j + 1][1])[0]; if (d < hw && (!best || d < best[0])) best = [d, i] } }); if (best) return { k: 'farm', i: best[1] } }
    for (let i = E.ford.length - 1; i >= 0; i--) if (MB.fordE(E.ford[i], x, z) < 1.3) return { k: 'ford', i };
    if (S.lay.bld && E.bld) for (let i = E.bld.length - 1; i >= 0; i--) { const b = E.bld[i], l = MB.parkL(b, x, z); if (Math.abs(l[0]) < b[3] / 2 + 1 && Math.abs(l[1]) < b[4] / 2 + 1) return { k: 'bld', i } }
    if (S.lay.park) for (let i = E.park.length - 1; i >= 0; i--) { const p = E.park[i], l = MB.parkL(p, x, z); if (Math.abs(l[0]) < p[3] / 2 && Math.abs(l[1]) < p[4] / 2) return { k: 'park', i } }
    if (S.lay.river) for (let i = E.wat.length - 1; i >= 0; i--) { const w = E.wat[i]; if (w.t === 'l') { if (w.S && w.S.length >= 3 && MB.inPoly(x, z, w.S.flat())) return { k: 'wat', i }; continue }
      const dn = wd(w), P = dn.P; for (let j = 0; j < P.length - 1; j++) if (segD(x, z, P[j][0], P[j][1], P[j + 1][0], P[j + 1][1])[0] < Math.max(dn.hw[j], 5 * px)) return { k: 'wat', i } }
    if (S.lay.houses) for (let i = E.houses.length - 1; i >= 0; i--) if (MB.inPoly(x, z, E.houses[i][9])) return { k: 'house', i };
    if (tb) return { k: 'obj', i: tb[1] };
    return null;
  }
  // nejbližší bod na ose jiné silnice nebo polní cesty (konce mají přednost); skip = [kolekce, index] taženého prvku
  function snapAt(x, z, skip) {
    const R = Math.max(3, (S.tp ? 24 : 12) * mpp()); let best = null;
    for (const col of ['roads', 'farm']) S.E[col].forEach((r, i) => { if (skip && skip[0] === col && skip[1] === i) return; const P = r.S; for (const e of [P[0], P[P.length - 1]]) { const d = Math.hypot(e[0] - x, e[1] - z); if (d < R * 1.3 && (!best || d - 2 < best[2])) best = [e[0], e[1], d - 2, i, true, col] }
      const Q = dens(r); for (let j = 0; j < Q.length - 1; j++) { const s = segD(x, z, Q[j][0], Q[j][1], Q[j + 1][0], Q[j + 1][1]); if (s[0] < R && (!best || s[0] < best[2])) best = [s[2], s[3], s[0], i, false, col] } });
    return best;
  }
  // konec potoka / řeky na ose jiného toku (soutok); skipI = index taženého toku
  function snapWat(x, z, skipI) { const R = Math.max(2, (S.tp ? 22 : 11) * mpp()); let best = null;
    S.E.wat.forEach((w, i) => { if (i === skipI || w.t === 'l') return; const P = wd(w).P; for (let j = 0; j < P.length - 1; j++) { const s = segD(x, z, P[j][0], P[j][1], P[j + 1][0], P[j + 1][1]); if (s[0] < R && (!best || s[0] < best[2])) best = [P[j][0] + (P[j + 1][0] - P[j][0]) * s[1], P[j][1] + (P[j + 1][1] - P[j][1]) * s[1], s[0]] } });
    return best }
  // body plotů (konce a rohy) – plot jde napojit nebo uzavřít
  function snapFen(x, z, skipI) { const R = Math.max(1.5, (S.tp ? 22 : 11) * mpp()); let best = null;
    S.E.fen.forEach((f, i) => { if (i === skipI) return; const P = f[2]; for (let q = 0; q < P.length; q += 2) { const d = Math.hypot(P[q] - x, P[q + 1] - z); if (d < R && (!best || d < best[2])) best = [P[q], P[q + 1], d] } });
    if (S.draw && S.draw.k === 'fen' && S.draw.P.length > 2) { const p = S.draw.P[0], d = Math.hypot(p[0] - x, p[1] - z); if (d < R && (!best || d < best[2])) best = [p[0], p[1], d, 'close'] }
    return best }
  // nejbližší silnice / cesta: směr a šířka (zarovnání domů, parkovišť a brodů)
  function nearRoad(x, z, R, onlyFarm) { let best = null;
    for (const col of onlyFarm ? ['farm', 'roads'] : ['roads', 'farm']) { S.E[col].forEach(r => { const P = dens(r), hw = col === 'roads' ? MB.rhw(r) + (r.sw ? MB.rsw(r) : 0) : MB.fhw(r); for (let j = 0; j < P.length - 1; j++) { const s = segD(x, z, P[j][0], P[j][1], P[j + 1][0], P[j + 1][1]); if (s[0] < R && (!best || s[0] < best.d)) { const L = Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) || 1; best = { d: s[0], px: s[2], pz: s[3], tx: (P[j + 1][0] - P[j][0]) / L, tz: (P[j + 1][1] - P[j][1]) / L, hw, col } } } }); if (onlyFarm && best) break }
    return best }
  // rozložení doplňků domu (stěna k silnici) – výpočet podle silnic je pomalejší, výsledek se pamatuje do změny domu
  const HXC = new WeakMap(), hxLay = b => { if (!window.STAVBY || !STAVBY.hx(b)) return null; const key = b[9].join(',') + '|' + JSON.stringify(b[13]); const c = HXC.get(b); if (c && c.k === key) return c.v;
    const v = STAVBY.houseLay(b, (x, z) => { const nr = nearRoad(x, z, 120); return nr ? nr.d : 1e9 }); HXC.set(b, { k: key, v }); return v };
  function placeAlong(x, z, half) { const nr = nearRoad(x, z, 45); if (!nr) return { x, z, a: 0 }; const a = Math.atan2(nr.tz, nr.tx), nx = -nr.tz, nz = nr.tx, o = (x - nr.px) * nx + (z - nr.pz) * nz, side = o < 0 ? -1 : 1, need = nr.hw + 2.5 + half;
    if (Math.abs(o) >= need) return { x, z, a }; return { x: nr.px + nx * side * need, z: nr.pz + nz * side * need, a } }

  // ---------------------------------------------------------------- domy: změny
  // dům znovu z půdorysu a vlastností; výška zdí zůstává (o.wh nebo o.floors ji změní), střecha si drží sklon a hřeben (o.rf)
  function houseRebuild(i, o) {
    const b = S.E.houses[i], wh = o.wh != null ? o.wh : o.floors != null ? MB.wallH(o.floors) : MB.wallOf(b, o.hs || S.hs);
    S.E.houses[i] = MB.house(S.hs, o.P || b[9], { t: o.t != null ? o.t : b[0], rt: o.rt != null ? o.rt : b[1], wh, wc: o.wc != null ? o.wc : b[5], rc: o.rc != null ? o.rc : b[6], holes: o.holes || b[10], pre: o.pre !== undefined ? o.pre : b[11], rf: o.rf !== undefined ? o.rf : b[12], x: o.x !== undefined ? o.x : b[13] });
  }
  const houseSet = (i, o) => { houseRebuild(i, o); draw() };   // živá změna bez zápisu do historie (3D úchyty)
  const movePts = (P, dx, dz) => P.map((v, q) => q & 1 ? v + dz : v + dx);
  const rotPts = (P, c, a) => { const co = Math.cos(a), si = Math.sin(a), o = []; for (let q = 0; q < P.length; q += 2) { const x = P[q] - c[0], z = P[q + 1] - c[1]; o.push(c[0] + x * co - z * si, c[1] + x * si + z * co) } return o };

  // ---------------------------------------------------------------- terén: štětec (zvednout, snížit, srovnat, vyhladit) a malování povrchu
  const tSamp = A => { const g = S.D.hgrid, nx = g.nx, nz = g.nz; return (x, z) => { let fx = (x - g.x0) / g.cell, fz = (z - g.z0) / g.cell; fx = fx < 0 ? 0 : fx > nx - 1.001 ? nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > nz - 1.001 ? nz - 1.001 : fz; const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * nx + i; return (A[k] * (1 - tx) + A[k + 1] * tx) * (1 - tz) + (A[k + nx] * (1 - tx) + A[k + nx + 1] * tx) * tz } };
  function strokeBegin(x, z) { const pm = S.tmode === 'paint'; S.stroke = { mode: S.tmode, bf: pm ? S.E.pnt.a.slice() : MB.hf(S.D).slice(), bb: [x, z, x, z], last: null, tgt: S.hs(x, z) }; strokeTo(x, z) }
  function strokeTo(x, z) { const st = S.stroke; if (!st) return; const Lp = st.last, step = Math.max(1.2, S.brR * .3);
    if (Lp) { const d = Math.hypot(x - Lp[0], z - Lp[1]); if (d < step) return; const n = Math.ceil(d / step); for (let i = 1; i <= n; i++)dab(Lp[0] + (x - Lp[0]) * i / n, Lp[1] + (z - Lp[1]) * i / n) } else dab(x, z);
    st.last = [x, z]; const bb = [x - S.brR - 6, z - S.brR - 6, x + S.brR + 6, z + S.brR + 6]; if (Lp) { bb[0] = Math.min(bb[0], Lp[0] - S.brR - 6); bb[1] = Math.min(bb[1], Lp[1] - S.brR - 6); bb[2] = Math.max(bb[2], Lp[0] + S.brR + 6); bb[3] = Math.max(bb[3], Lp[1] + S.brR + 6) }
    if (st.mode === 'paint') paintUpd(bb); else reliefUpd(bb); draw() }
  function dab(x, z) { const st = S.stroke, R = S.brR; st.bb[0] = Math.min(st.bb[0], x - R); st.bb[1] = Math.min(st.bb[1], z - R); st.bb[2] = Math.max(st.bb[2], x + R); st.bb[3] = Math.max(st.bb[3], z + R);
    if (st.mode === 'paint') { const G = S.E.pnt, i0 = Math.max(0, Math.floor((x - R - G.x0) / G.c)), i1 = Math.min(G.nw - 1, Math.ceil((x + R - G.x0) / G.c)), j0 = Math.max(0, Math.floor((z - R - G.z0) / G.c)), j1 = Math.min(G.nh - 1, Math.ceil((z + R - G.z0) / G.c));
      for (let j = j0; j <= j1; j++)for (let i = i0; i <= i1; i++)if (Math.hypot(G.x0 + i * G.c - x, G.z0 + j * G.c - z) <= R) G.a[j * G.nw + i] = S.pval; return }
    const g = S.D.hgrid, f = MB.hf(S.D), c = g.cell, nx = g.nx, i0 = Math.max(1, Math.floor((x - R - g.x0) / c)), i1 = Math.min(nx - 2, Math.ceil((x + R - g.x0) / c)), j0 = Math.max(1, Math.floor((z - R - g.z0) / c)), j1 = Math.min(g.nz - 2, Math.ceil((z + R - g.z0) / c)), K = S.brK;
    const sm0 = st.mode === 'smooth' ? f.slice(j0 * nx - nx, (j1 + 2) * nx) : null, o0 = j0 * nx - nx;
    for (let j = j0; j <= j1; j++)for (let i = i0; i <= i1; i++) { const d = Math.hypot(g.x0 + i * c - x, g.z0 + j * c - z); if (d > R) continue; const w = sm(1 - d / R) * K, k = j * nx + i;
      if (st.mode === 'up') f[k] += .45 * w; else if (st.mode === 'down') f[k] -= .45 * w; else if (st.mode === 'flat') f[k] += (st.tgt - f[k]) * Math.min(1, w * .9);
      else if (st.mode === 'smooth') { const q = k - o0, a = (sm0[q - 1] + sm0[q + 1] + sm0[q - nx] + sm0[q + nx] + sm0[q - nx - 1] + sm0[q - nx + 1] + sm0[q + nx - 1] + sm0[q + nx + 1]) / 8; f[k] += (a - f[k]) * Math.min(1, w * .9) } }
    S.D._hfDirty = true }
  function strokeEnd() { const st = S.stroke; S.stroke = null; if (!st) return; const pm = st.mode === 'paint', A = pm ? S.E.pnt.a : MB.hf(S.D), idx = [], bv = [], av = [];
    const G = pm ? S.E.pnt : null, g = S.D.hgrid, cs = pm ? G.c : g.cell, x0 = pm ? G.x0 : g.x0, z0 = pm ? G.z0 : g.z0, nw = pm ? G.nw : g.nx, nh = pm ? G.nh : g.nz;
    const i0 = Math.max(0, Math.floor((st.bb[0] - x0) / cs) - 1), i1 = Math.min(nw - 1, Math.ceil((st.bb[2] - x0) / cs) + 1), j0 = Math.max(0, Math.floor((st.bb[1] - z0) / cs) - 1), j1 = Math.min(nh - 1, Math.ceil((st.bb[3] - z0) / cs) + 1);
    for (let j = j0; j <= j1; j++)for (let i = i0; i <= i1; i++) { const k = j * nw + i; if (A[k] !== st.bf[k]) { idx.push(k); bv.push(st.bf[k]); av.push(A[k]) } }
    if (!idx.length) return; const ch = [pm ? { op: 'pnt', idx: Int32Array.from(idx), b: Uint8Array.from(bv), a: Uint8Array.from(av), bb: st.bb } : { op: 'ter', idx: Int32Array.from(idx), b: Float32Array.from(bv), a: Float32Array.from(av), bb: st.bb }];
    if (!pm) { const old = tSamp(st.bf), bb = st.bb; S.E.houses.forEach((b, i) => { const P = b[9]; let hit = false; for (let q = 0; q < P.length && !hit; q += 2)if (P[q] > bb[0] - 3 && P[q] < bb[2] + 3 && P[q + 1] > bb[1] - 3 && P[q + 1] < bb[3] + 3) hit = true; if (!hit) return;
      const c = modBegin('houses', i); houseRebuild(i, { wh: MB.wallOf(b, old) }); ch.push(modEnd(c)) }) }
    commit(ch); if (S.ph) S.mouse = null; draw() }
  function strokeCancel() { const st = S.stroke; S.stroke = null; if (!st) return; const A = st.mode === 'paint' ? S.E.pnt.a : MB.hf(S.D); A.set(st.bf); if (st.mode === 'paint') paintUpd(st.bb); else reliefUpd(st.bb) }

  // ---------------------------------------------------------------- ovládání myší / dotykem
  const ptrs = new Map(); let pinch = null, lastTap = 0, lastXY = null;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const brushOn = () => S.tool === 'ter' && S.tmode !== 'ford';
  // rozdělané tažení zpět (druhý prst = přiblížení, ne úprava)
  function revertDrag() { const d = S.drag; S.drag = null; S.snap = null;
    if (d && d.k === 'brush') strokeCancel();
    if (d && d.c) { S.E[d.c.col][d.c.i] = clone(d.c.col, d.c.before); const o = S.E[d.c.col][d.c.i]; if (o && (d.c.col === 'roads' || d.c.col === 'farm')) o._d = null }
    if (S.draw && S.draw.k === 'rect') S.draw = null }
  cv.addEventListener('pointerdown', e => {
    if (e.isPrimary && ptrs.size) { ptrs.clear(); pinch = null }   // první prst nového gesta: staré (ztracené) dotyky pryč
    try { cv.setPointerCapture(e.pointerId) } catch (er) { } ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); S.tp = e.pointerType !== 'mouse';
    if (ptrs.size === 2) { revertDrag(); const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, k: S.v.k, c: s2w((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; draw(); return }
    if (ptrs.size > 2) return;
    const [x, z] = s2w(e.offsetX, e.offsetY);
    if (e.button === 1 || e.button === 2 || S.space) { if (e.button === 2 && S.draw) { cancelDraw(); return } S.drag = { k: 'pan', sx: e.offsetX, sz: e.offsetY, cx: S.v.cx, cz: S.v.cz, go: true }; return }
    pDown(e, e.offsetX, e.offsetY, x, z) });
  // stisk na mapě (shora i ve 3D): ox, oy = bod na obrazovce, x, z = místo na zemi
  const selPick = (x, z, ox, oy) => S.m3 ? S.m3.pick(ox, oy, x, z) : pick(x, z);
  function pDown(e, ox, oy, x, z) {
    const px = mpp(), T = S.tp ? 2.4 : 1;
    const t = S.tool, sel = S.sel, E = S.E, at = { sx: ox, sz: oy, go: !S.tp }, so = ent(sel);
    if (brushOn()) { S.mouse = [x, z]; strokeBegin(x, z); S.drag = { k: 'brush', go: true }; return }
    if (t === 'sel') {
      const near = (ax, az, ay) => S.m3 ? S.m3.nearPx(ax, az, ay, ox, oy, 9 * T) : Math.hypot(ax - x, az - z) < 9 * px * T;
      if (so && isLine(sel.k)) { const col = CK[sel.k], P = so.S;
        for (let j = 0; j < P.length; j++)if (near(P[j][0], P[j][1])) { if (e.altKey && P.length > 2) { const c = modBegin(col, sel.i); P.splice(j, 1); delete so.P0; so._d = null; commit([modEnd(c)]); draw(); return } sel.v = j; S.drag = Object.assign(at, { k: 'rv', c: modBegin(col, sel.i), j }); panel(); draw(); return }
        for (let j = 0; j < P.length - 1; j++)if (near((P[j][0] + P[j + 1][0]) / 2, (P[j][1] + P[j + 1][1]) / 2)) { const c = modBegin(col, sel.i); P.splice(j + 1, 0, [(P[j][0] + P[j + 1][0]) / 2, (P[j][1] + P[j + 1][1]) / 2]); delete so.P0; so._d = null; sel.v = j + 1; S.drag = Object.assign(at, { k: 'rv', c, j: j + 1, ins: true }); draw(); return } }
      if (so && sel.k === 'fen') { const P = so[2];
        for (let q = 0; q < P.length; q += 2)if (near(P[q], P[q + 1])) { if (e.altKey && P.length > 4) { const c = modBegin('fen', sel.i); P.splice(q, 2); commit([modEnd(c)]); draw(); return } sel.v = q >> 1; S.drag = Object.assign(at, { k: 'fv', c: modBegin('fen', sel.i), q }); panel(); draw(); return }
        for (let q = 0; q + 3 < P.length; q += 2)if (near((P[q] + P[q + 2]) / 2, (P[q + 1] + P[q + 3]) / 2)) { const c = modBegin('fen', sel.i); P.splice(q + 2, 0, (P[q] + P[q + 2]) / 2, (P[q + 1] + P[q + 3]) / 2); sel.v = (q >> 1) + 1; S.drag = Object.assign(at, { k: 'fv', c, q: q + 2, ins: true }); draw(); return } }
      if (so && /house|obj|park|ford|bld/.test(sel.k)) { const rh = rotHandle(); if (rh && near(rh[0], rh[1])) { const col = CK[sel.k];
        S.drag = Object.assign(at, { k: 'rot', c: modBegin(col, sel.i), a0: Math.atan2(z - rh[3], x - rh[2]), cen: [rh[2], rh[3]], P0: sel.k === 'house' ? so[9].slice() : null, H0: sel.k === 'house' ? (so[10] || []).map(h => h.slice()) : null, y0: sel.k === 'obj' ? (so[3] || 0) : sel.k === 'house' ? 0 : so[2] }); return } }
      if (so && sel.k === 'house') { const P = so[9]; for (let q = 0; q < P.length; q += 2)if (near(P[q], P[q + 1])) { if (e.altKey && P.length > 6) { const c = modBegin('houses', sel.i); const NP = P.slice(); NP.splice(q, 2); houseRebuild(sel.i, { P: NP }); commit([modEnd(c)]); draw(); return } sel.v = q >> 1; S.drag = Object.assign(at, { k: 'hv', c: modBegin('houses', sel.i), q }); panel(); draw(); return }
        for (let q = 0; q < P.length; q += 2) { const r = (q + 2) % P.length; if (near((P[q] + P[r]) / 2, (P[q + 1] + P[r + 1]) / 2)) { const c = modBegin('houses', sel.i); P.splice(q + 2, 0, (P[q] + P[r]) / 2, (P[q + 1] + P[r + 1]) / 2); sel.v = (q >> 1) + 1; S.drag = Object.assign(at, { k: 'hv', c, q: q + 2, ins: true }); draw(); return } } }
      if (so && sel.k === 'wat') { const P = so.S, cl = so.t === 'l';
        for (let j = 0; j < P.length; j++)if (near(P[j][0], P[j][1])) { if (e.altKey && P.length > (cl ? 3 : 2)) { const c = modBegin('wat', sel.i); MB.watTouch(so); P.splice(j, 1); if (so.W) so.W.splice(j, 1); if (so.L) so.L.splice(j, 1); sel.v = null; watCommit(c); return } sel.v = j; S.drag = Object.assign(at, { k: 'wv', c: modBegin('wat', sel.i), j }); panel(); draw(); return }
        const nn = cl ? P.length : P.length - 1; for (let j = 0; j < nn; j++) { const q = P[(j + 1) % P.length]; if (near((P[j][0] + q[0]) / 2, (P[j][1] + q[1]) / 2)) { const c = modBegin('wat', sel.i); MB.watTouch(so); const j2 = (j + 1) % P.length;
          P.splice(j + 1, 0, [(P[j][0] + q[0]) / 2, (P[j][1] + q[1]) / 2]); if (so.W) so.W.splice(j + 1, 0, (so.W[j] + so.W[j2]) / 2); if (so.L) so.L.splice(j + 1, 0, (so.L[j] + so.L[j2]) / 2); WD.delete(so); sel.v = j + 1; S.drag = Object.assign(at, { k: 'wv', c, j: j + 1, ins: true }); draw(); return } } }
      if (so && sel.k === 'mbr') { for (const e2 of [0, 2]) if (near(so[e2], so[e2 + 1], S.m3 ? S.m3.bry(sel.i, e2) : null)) { S.drag = Object.assign(at, { k: 'mv', c: modBegin('mbr', sel.i), e: e2 }); return } }
      const prev = S.sel, p = selPick(x, z, ox, oy);
      // dotyk: nový výběr až po ťuknutí; tažení mimo vybraný prvek posouvá mapu (ať se při posouvání nic omylem nepřesune)
      const lake = p && p.k === 'wat' && E.wat[p.i] && E.wat[p.i].t === 'l', again = p && prev && p.k === prev.k && p.i === prev.i;
      if (S.tp && !(again && (/house|obj|park|ford|bld/.test(p.k) || lake))) { S.drag = { k: 'pan', sx: ox, sz: oy, cx: S.v.cx, cz: S.v.cz, go: true, mx: 0, tap: { x, z, ox, oy, t0: Date.now(), sel: 1 } }; return }
      S.sel = p; panel(); selChanged(prev, p);
      if (p && p.k === 'obj') S.drag = Object.assign(at, { k: 'om', c: modBegin('objs', p.i), x, z, o0: E.objs[p.i].slice() });
      else if (p && (p.k === 'park' || p.k === 'ford' || p.k === 'bld')) { const o = ent(p); S.drag = Object.assign(at, { k: 'pm', c: modBegin(CK[p.k], p.i), x, z, o0: o.slice() }) }
      else if (lake && again) S.drag = Object.assign(at, { k: 'wm', c: modBegin('wat', p.i), x, z, S0: E.wat[p.i].S.map(q => q.slice()) });
      else if (p && p.k === 'house') S.drag = Object.assign(at, { k: 'hm', c: modBegin('houses', p.i), x, z, P0: E.houses[p.i][9].slice(), H0: (E.houses[p.i][10] || []).map(h => h.slice()), moved: false });
      else if (!p) S.drag = { k: 'pan', sx: ox, sz: oy, cx: S.v.cx, cz: S.v.cz, go: true };
      draw(); return;
    }
    if (t === 'race' && racePDown(e, ox, oy, x, z, at)) return;
    if (t === 'sq' && sqPDown(e, ox, oy, x, z, at)) return;
    // ostatní nástroje: na dotyku až po ťuknutí (tažení jedním prstem posouvá mapu), obdélník domu se táhne hned
    if (S.tp && !(t === 'house' && S.hmode === 'rect')) { S.drag = { k: 'pan', sx: ox, sz: oy, cx: S.v.cx, cz: S.v.cz, go: true, mx: 0, tap: { x, z, ox, oy, t0: Date.now() } }; return }
    toolAct(x, z, ox, oy);
  }
  function toolAct(x, z, ox, oy) {
    const t = S.tool, tapD = lastXY ? Math.hypot(ox - lastXY[0], oy - lastXY[1]) : 1e9; lastXY = [ox, oy];
    const now = Date.now(), dbl = now - lastTap < 350 && tapD < 8 * (S.tp ? 3 : 1);
    if (t === 'road') { lastTap = now; const sp = snapAt(x, z, null), p = sp ? [sp[0], sp[1]] : [x, z];
      if (!S.draw) { S.draw = { k: 'road', P: [] }; if (S.ph) setSheet('min') }
      if (dbl && S.draw.P.length >= 2) { finishRoad(); return }
      const L = S.draw.P[S.draw.P.length - 1]; if (!L || Math.hypot(L[0] - p[0], L[1] - p[1]) > .8) S.draw.P.push(p); S.snap = S.tp ? sp : S.snap; draw(); return }
    if (t === 'fence') { lastTap = now; const sp = snapFen(x, z, -1), p = sp ? [sp[0], sp[1]] : [x, z];
      if (!S.draw) { S.draw = { k: 'fen', P: [] }; if (S.ph) setSheet('min') }
      if (dbl && S.draw.P.length >= 2) { finishFence(); return }
      if (sp && sp[3] === 'close') { S.draw.P.push(p); finishFence(); return }
      const L = S.draw.P[S.draw.P.length - 1]; if (!L || Math.hypot(L[0] - p[0], L[1] - p[1]) > .5) S.draw.P.push(p); draw(); return }
    if (t === 'bridge') { const sp = snapAt(x, z, null), p = sp ? [sp[0], sp[1]] : [x, z];
      if (!S.draw) { S.draw = { k: 'bridge', a: p, sa: sp }; if (S.ph) setSheet('min'); if (!sp) toast('Začátek mostu mimo silnici – silnice po mostě se doplní sama.'); draw(); return }
      const a = S.draw.a; if (Math.hypot(p[0] - a[0], p[1] - a[1]) < 6) { toast('Most musí mít aspoň 6 m.'); return }
      newBridge(a, p, S.draw.sa, sp); return }
    if (t === 'house') { if (S.hmode === 'rect') { S.draw = { k: 'rect', a: [x, z], b: null }; if (S.ph) setSheet('min'); return }
      if (MB.PRE[S.hmode]) { const pr = MB.PRE[S.hmode], q = placeAlong(x, z, pr.W / 2), i = addEnt('houses', MB.preHouse(S.hs, S.hmode, q.x, q.z, q.a)); S.sel = { k: 'house', i }; panel(); if (S.ph) setSheet('mid'); draw(); toast(pr.ic + ' ' + pr.n + ' postaven' + (S.hmode === 'pan' ? '' : '') + '. Táhni ho na místo, kruhový úchyt ho otočí.'); return }
      lastTap = now; if (!S.draw) { S.draw = { k: 'poly', P: [] }; if (S.ph) setSheet('min') }
      if (dbl && S.draw.P.length >= 3) { finishPoly(); return } S.draw.P.push([x, z]); draw(); return }
    if (t === 'wat') { lastTap = now; const pl = S.wt === 'l', sp = pl ? null : snapWat(x, z, -1), p = sp ? [sp[0], sp[1]] : [x, z];
      if (!S.draw) { S.draw = { k: pl ? 'wpoly' : 'wat', t: S.wt, P: [] }; if (S.ph) setSheet('min'); panel() }
      if (dbl && S.draw.P.length >= (pl ? 3 : 2)) { finishWat(); return }
      if (pl && S.draw.P.length >= 3 && Math.hypot(p[0] - S.draw.P[0][0], p[1] - S.draw.P[0][1]) < 10 * mpp() * (S.tp ? 2.2 : 1)) { finishWat(); return }   // klik na první roh rybník uzavře
      const Lp = S.draw.P[S.draw.P.length - 1]; if (!Lp || Math.hypot(Lp[0] - p[0], Lp[1] - p[1]) > 1) S.draw.P.push(p); S.snap = S.tp ? sp : S.snap; if (S.draw.P.length === 2 && !pl || S.draw.P.length === 3 && pl) panel(); draw(); return }
    if (t === 'race') { lastTap = now; raceAct(x, z, dbl); return }
    if (t === 'sq') { lastTap = now; sqAct(x, z, dbl); return }
    if (t === 'obj') { const yaw = 0, i = addEnt('objs', [S.otype, x, z, yaw, S.osize]); S.sel = { k: 'obj', i }; panel(); draw(); return }
    if (t === 'park') { const L = 32, Wd = 22, q = placeAlong(x, z, Wd / 2), i = addEnt('park', [Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10, Math.round(q.a * 1e4) / 1e4, L, Wd, S.pmode, S.plamp ? 1 : 0]); S.sel = { k: 'park', i }; panel(); if (S.ph) setSheet('mid'); draw(); toast('🅿 Parkoviště přidáno. Velikost a stání nastavíš v panelu, táhnutím ho posuneš.'); return }
    if (t === 'bld' && window.STAVBY) { const k = S.bk || 'gar', b = STAVBY.def(k); const q = placeAlong(x, z, b[4] / 2 + (k === 'shop' || k === 'ga' ? 6 : k === 'fuel' ? 0 : 5)); let a = q.a; const nr = nearRoad(q.x, q.z, 60);
      if (nr) { const l = MB.parkL([q.x, q.z, a], nr.px, nr.pz); if (l[1] > 0) a += Math.PI }   // přední strana (v < 0) k silnici
      b[0] = Math.round(q.x * 10) / 10; b[1] = Math.round(q.z * 10) / 10; b[2] = Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * 1e4) / 1e4; const i = addEnt('bld', b); S.sel = { k: 'bld', i }; panel(); if (S.ph) setSheet('mid'); draw();
      toast(STAVBY.K[k].ic + ' ' + STAVBY.K[k].n + ' postavená, vjezdem k silnici. Táhni ji na místo, kruhový úchyt ji otočí.'); return }
    if (t === 'ter' && S.tmode === 'ford') { const nr = nearRoad(x, z, 12, true), a = nr ? Math.atan2(nr.tz, nr.tx) : 0; if (nr && nr.col === 'farm') { x = nr.px; z = nr.pz }   // (na polní cestě: brod přímo na ní)
      const i = addEnt('ford', [Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(a * 1e4) / 1e4, 18, 9, .6]); S.sel = { k: 'ford', i }; panel(); if (S.ph) setSheet('mid'); draw(); toast('🟤 Brod přidán' + (nr && nr.d < 6 ? ' na cestě' : '') + '. Rozměry a hloubku nastavíš v panelu.'); return }
  }
  // nový most: když po ose nevede silnice, doplní se; když most přechází jinou silnici, je vyvýšený (nadjezd)
  function newBridge(a, b, sa, sb) { const E = S.E, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ch = [];
    const along = (x, z) => { for (const col of ['roads', 'farm']) for (const r of E[col]) { const P = dens(r); for (let j = 0; j < P.length - 1; j++) { const s = segD(x, z, P[j][0], P[j][1], P[j + 1][0], P[j + 1][1]); if (s[0] > 3) continue; const l = Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) || 1; if (Math.abs(((P[j + 1][0] - P[j][0]) * ux + (P[j + 1][1] - P[j][1]) * uz) / l) > .8) return true } } return false };
    const covered = [.2, .5, .8].every(t => along(a[0] + ux * L * t, a[1] + uz * L * t));
    // silnice napříč pod mostem (průsečík s osou mostu)
    let cross = null; for (const col of ['roads', 'farm']) E[col].forEach(r => { const P = dens(r); for (let j = 0; j < P.length - 1; j++) { const p = P[j], q = P[j + 1], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; if (Math.abs((dx * ux + dz * uz) / l) > .6) continue;
      const den = ux * dz - uz * dx; if (Math.abs(den) < 1e-6) continue; const t = ((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / den, s = ((p[0] - a[0]) * uz - (p[1] - a[1]) * ux) / den; if (s < 0 || s > 1 || t < 2 || t > L - 2) continue; const hw = col === 'roads' ? MB.rhw(r) + (r.sw ? MB.rsw(r) : 0) : 2.4; if (!cross || hw > cross.hw) cross = { t, hw, col } } });
    let msg = '';
    if (!covered) { const src = (sa && sa[5] === 'roads' && E.roads[sa[3]]) || (sb && sb[5] === 'roads' && E.roads[sb[3]]), cls = src ? src.cls : (typeof S.rcls === 'number' ? S.rcls : 2), sw = src ? src.sw : cls < 3;
      const r = lineAdd([a.slice(), b.slice()], 'roads', Q => ({ cls, sw, z19: false, S: Q }), (MB.CLS[cls] || MB.CLS[2]).hw, ch); msg = r.idx.length ? 'Silnice po mostě doplněná' + (r.mg.cut > 0 ? ' a napojená na silnici, která vede po části mostu' : '') + '. ' : '' }
    const h = cross ? 6.5 : 0; E.mbr.push([a[0], a[1], b[0], b[1], h, null, null, 0]); const i = E.mbr.length - 1; ch.push({ col: 'mbr', i, op: 'add', after: clone('mbr', E.mbr[i]) }); commit(ch);
    S.draw = null; S.sel = { k: 'mbr', i }; panel(); if (S.ph) setSheet('mid'); draw();
    if (cross) { const m = Math.min(cross.t, L - cross.t) - cross.hw; toast(msg + 'Nadjezd nad silnicí: paluba 6,5 m nad terénem, náběhy ' + MB.rampDef(h) + ' m.' + (m < 9 ? ' ⚠ Konec mostu je moc blízko silnice pod ním – prodluž most (aspoň 9 m za okraj).' : ''), 6500) }
    else toast(msg + 'Most přidán. Výšku a náběhy nastavíš v panelu.', 4000) }
  cv.addEventListener('pointermove', e => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); S.v.k = Math.max(.05, Math.min(14, pinch.k * d / pinch.d)); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; S.v.cx = pinch.c[0] - (m[0] - W / 2) / S.v.k; S.v.cz = pinch.c[1] - (m[1] - H / 2) / S.v.k; draw(); return }
    if (pinch) return;
    const [x, z] = s2w(e.offsetX, e.offsetY);
    pMove(e, e.offsetX, e.offsetY, x, z, ptrs.has(e.pointerId)) });
  const panMove = (d, ox, oy) => { if (S.m3) S.m3.pan(d, ox, oy); else { S.v.cx = d.cx - (ox - d.sx) / S.v.k; S.v.cz = d.cz - (oy - d.sz) / S.v.k } };
  function pMove(e, ox, oy, x, z, down) {
    if (!S.tp || down) S.mouse = [x, z];
    $('bx').textContent = x.toFixed(1); $('bz').textContent = z.toFixed(1); $('by').textContent = S.hs ? S.hs(x, z).toFixed(1) : '–';
    const d = S.drag, E = S.E;
    if (d) {
      if (!d.go) { if (Math.hypot(ox - d.sx, oy - d.sz) < 9) return; d.go = true }
      if (d.k === 'pan') { panMove(d, ox, oy); if (d.tap) d.mx = Math.max(d.mx, Math.hypot(ox - d.sx, oy - d.sz)) }
      else if (d.k === 'brush') { strokeTo(x, z); return }
      else if (d.k === 'rv') { const r = E[d.c.col][d.c.i], end = d.j === 0 || d.j === r.S.length - 1, sp = end ? snapAt(x, z, [d.c.col, d.c.i]) : null; S.snap = sp; r.S[d.j] = sp ? [sp[0], sp[1]] : [x, z]; delete r.P0; r._d = null }
      else if (d.k === 'wv') { const w = E.wat[d.c.i]; if (!d.t) { MB.watTouch(w); d.t = 1 } const end = w.t !== 'l' && (d.j === 0 || d.j === w.S.length - 1), sp = end ? snapWat(x, z, d.c.i) : null; S.snap = sp; w.S[d.j] = sp ? [sp[0], sp[1]] : [x, z]; WD.delete(w) }
      else if (d.k === 'wm') { const w = E.wat[d.c.i]; if (!d.t) { MB.watTouch(w); d.t = 1 } w.S = d.S0.map(q => [q[0] + x - d.x, q[1] + z - d.z]); WD.delete(w) }
      else if (d.k === 'fv') { const f = E.fen[d.c.i], sp = snapFen(x, z, d.c.i); S.snap = sp; f[2][d.q] = sp ? sp[0] : x; f[2][d.q + 1] = sp ? sp[1] : z }
      else if (d.k === 'gv') { const r = E.races[d.c.i]; if (r) { const q = rtSnap(x, z, r.fr); r.P[d.j] = isVia(r.P[d.j]) ? [q[0], q[1], 1] : q } }
      else if (d.k === 'qv') { const a = E.sqa[d.c.i]; if (a) a.S[d.j] = [r10(x), r10(z)] }
      else if (d.k === 'qm') { const a = E.sqa[d.c.i]; if (a) a.S = d.S0.map(q => [r10(q[0] + x - d.x), r10(q[1] + z - d.z)]) }
      else if (d.k === 'om') { const o = E.objs[d.c.i]; o[1] = d.o0[1] + x - d.x; o[2] = d.o0[2] + z - d.z }
      else if (d.k === 'pm') { const o = E[d.c.col][d.c.i]; o[0] = d.o0[0] + x - d.x; o[1] = d.o0[1] + z - d.z }
      else if (d.k === 'hm') { const b = E.houses[d.c.i], dx = x - d.x, dz = z - d.z; if (Math.hypot(dx, dz) > .05) d.moved = true; b[9] = movePts(d.P0, dx, dz); b[10] = d.H0.map(h => movePts(h, dx, dz)) }
      else if (d.k === 'hv') { const b = E.houses[d.c.i]; b[9][d.q] = x; b[9][d.q + 1] = z }
      else if (d.k === 'mv') { const b = E.mbr[d.c.i], sp = snapAt(x, z, null); S.snap = sp; b[d.e] = sp ? sp[0] : x; b[d.e + 1] = sp ? sp[1] : z }
      else if (d.k === 'rot') { const a = Math.atan2(z - d.cen[1], x - d.cen[0]) - d.a0;
        if (S.sel.k === 'house') { const b = E.houses[d.c.i]; b[9] = rotPts(d.P0, d.cen, a); b[10] = d.H0.map(h => rotPts(h, d.cen, a)) } else if (S.sel.k === 'obj') { E.objs[d.c.i][3] = d.y0 - a } else { E[d.c.col][d.c.i][2] = d.y0 + a } }
      draw(); return }
    if (S.draw && (S.draw.k === 'rect') && e.buttons) S.draw.b = [x, z];
    if (!S.tp && (S.tool === 'road' || S.tool === 'bridge')) S.snap = snapAt(x, z, null); else if (!S.tp && S.tool === 'fence') S.snap = snapFen(x, z, -1); else if (!S.tp && S.tool === 'wat' && S.wt !== 'l') S.snap = snapWat(x, z, -1); else if (!S.tp) S.snap = null;
    if (S.tool === 'race' && !S.tp) { const rr = S.rs != null && E.races[S.rs]; S.rsn = S.draw && S.draw.k === 'race' ? rtSnap(x, z, S.rfr) : S.rapp && rr ? rtSnap(x, z, rr.fr) : S.rent ? rtSnap(x, z, false) : null; if (S.rsn) draw() }
    if (S.draw || S.snap || S.tool === 'ter' || S.tool === 'wat') draw();
  }
  const up = e => {
    ptrs.delete(e.pointerId); if (pinch) { if (ptrs.size < 2) pinch = null; if (S.tp) S.mouse = null; draw(); return }
    pUp(e) };
  function pUp(e) {
    const d = S.drag; S.drag = null; if (!(S.tp && d && d.k === 'pan' && d.tap)) S.snap = null;
    if (d) {
      if (d.k === 'brush') { strokeEnd(); return }
      if (d.k === 'pan') { if (d.tap && (d.mx || 0) < 10 && Date.now() - d.tap.t0 < 900) { if (d.tap.sel) { const prev = S.sel, p = selPick(d.tap.x, d.tap.z, d.tap.ox, d.tap.oy); S.sel = p; panel(); selChanged(prev, p) } else toolAct(d.tap.x, d.tap.z, d.tap.ox, d.tap.oy) } if (S.tp) S.mouse = null; draw(); return }
      if (d.ins && !d.go) { S.E[d.c.col][d.c.i] = clone(d.c.col, d.c.before); const o = S.E[d.c.col][d.c.i]; if (o && o.S) o._d = null; if (o) WD.delete(o); if (S.sel) S.sel.v = null; if (d.k === 'qv') S.qv = null; panel(); draw(); return }
      if (!d.go) { if (S.tp) S.mouse = null; panel(); draw(); return }
      const wh0 = d.c && d.c.col === 'houses' ? MB.wallOf(d.c.before, S.hs) : 0, same = () => JSON.stringify(d.c.before) === JSON.stringify(clone(d.c.col, S.E[d.c.col][d.c.i]));
      if (d.k === 'wv' || d.k === 'wm') { if (!same()) watCommit(d.c) }
      else if (/rv|om|mv|fv|pm|gv|qv|qm/.test(d.k)) { if (!same()) commit([modEnd(d.c)]) }
      else if (d.k === 'hm') { if (d.moved) { houseRebuild(d.c.i, { wh: wh0 }); commit([modEnd(d.c)]) } }
      else if (d.k === 'hv' || d.k === 'rot') { if (!same()) { if (d.c.col === 'houses') houseRebuild(d.c.i, { wh: wh0 }); commit([modEnd(d.c)]) } }
      if (S.tp) S.mouse = null; panel(); draw(); return }
    if (S.draw && S.draw.k === 'rect') { const a = S.draw.a, b = S.draw.b; S.draw = null; if (b && Math.abs(b[0] - a[0]) >= 3 && Math.abs(b[1] - a[1]) >= 3) { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]); newHouse([x0, z0, x1, z0, x1, z1, x0, z1]) } else toast('Dům natáhni tažením (aspoň 3 × 3 m).'); draw() }
    if (S.tp) S.mouse = null;
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { if (!S.tp && S.tool === 'ter' && !S.drag) { S.mouse = null; draw() } });
  cv.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = s2w(e.offsetX, e.offsetY); S.v.k = Math.max(.05, Math.min(14, S.v.k * Math.exp(-e.deltaY * .0015))); S.v.cx = x - (e.offsetX - W / 2) / S.v.k; S.v.cz = z - (e.offsetY - H / 2) / S.v.k; draw() }, { passive: false });
  function onDbl() { if (S.tool === 'sq' && S.draw && S.draw.k === 'sqa' && S.draw.P.length >= 3) { finishSq(); return } if (S.tool === 'wat' && S.draw && S.draw.P.length >= (S.draw.k === 'wpoly' ? 3 : 2)) finishWat(); else if (S.tool === 'road' && S.draw && S.draw.P.length >= 2) finishRoad(); else if (S.tool === 'fence' && S.draw && S.draw.P.length >= 2) finishFence(); else if (S.tool === 'house' && S.draw && S.draw.k === 'poly' && S.draw.P.length >= 3) finishPoly(); else if (S.tool === 'race' && S.draw && S.draw.k === 'race' && S.draw.P.length >= 2) finishRace() }
  cv.addEventListener('dblclick', e => { if (S.tp) return; onDbl() });

  // ---------------------------------------------------------------- nová cesta přes existující: bez zdvojení, napojení do křižovatek
  // Souběh s existující cestou (do 20°, osy blíž než 0,6 × součet polovičních šířek, aspoň 6 m):
  //  · existující cesta leží celá pod novou (třeba silnice po mostě) → nová ji nahradí,
  //  · jinak se souběžný úsek z nové cesty vystřihne a konce se přichytí na osu té cesty → napojí se v křižovatce.
  // Silnice se kvůli polní cestě nestříhá (polní cestu celou pod sebou jen nahradí); polní cesta se stříhá i o silnice.
  const lineHw = (col, r) => col === 'roads' ? MB.rhw(r) : MB.fhw(r);
  function lineMerge(P, col, hwN) {
    const E = S.E, sP = [0]; for (let i = 1; i < P.length; i++)sP.push(sP[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = sP[sP.length - 1], out = { pieces: [], del: [], cut: 0 }; if (L < 1) { out.pieces.push(P); return out }
    const at = s => { let i = 0; while (i < P.length - 2 && sP[i + 1] < s) i++; const l = (sP[i + 1] - sP[i]) || 1e-9, u = (s - sP[i]) / l; return [P[i][0] + (P[i + 1][0] - P[i][0]) * u, P[i][1] + (P[i + 1][1] - P[i][1]) * u, (P[i + 1][0] - P[i][0]) / l, (P[i + 1][1] - P[i][1]) / l] };
    const n = Math.max(2, Math.ceil(L)), ds = L / n, Q = []; for (let k = 0; k <= n; k++)Q.push(at(k * ds));
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of Q) { x0 = Math.min(x0, q[0]); z0 = Math.min(z0, q[1]); x1 = Math.max(x1, q[0]); z1 = Math.max(z1, q[1]) }
    const T = []; for (const c of ['roads', 'farm']) E[c].forEach((r, i) => { const D = dens(r), hw = lineHw(c, r), tol = .6 * (hwN + hw); let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9; for (const p of D) { a0 = Math.min(a0, p[0]); b0 = Math.min(b0, p[1]); a1 = Math.max(a1, p[0]); b1 = Math.max(b1, p[1]) }
      if (a1 < x0 - tol || a0 > x1 + tol || b1 < z0 - tol || b0 > z1 + tol) return; T.push({ c, i, D, tol, trim: col === 'farm' || c === 'roads', canDel: c === col || (col === 'roads' && c === 'farm'), hits: 0 }) });
    // souběžné vzorky nové cesty (po ~1 m): nejbližší existující cesta a průmět na její osu
    const hit = Q.map(q => { let best = null; for (const t of T) { const D = t.D; for (let j = 0; j < D.length - 1; j++) { const s = segD(q[0], q[1], D[j][0], D[j][1], D[j + 1][0], D[j + 1][1]); if (s[0] > t.tol || (best && s[0] >= best.d)) continue;
      const l = Math.hypot(D[j + 1][0] - D[j][0], D[j + 1][1] - D[j][1]) || 1; if (Math.abs(((D[j + 1][0] - D[j][0]) * q[2] + (D[j + 1][1] - D[j][1]) * q[3]) / l) < .94) continue; best = { t, d: s[0], x: s[2], z: s[3] } } } if (best) best.t.hits++; return best });
    // existující cesta celá pod novou → smazat (nová ji nahradí)
    const polyD = (x, z) => { let m = 1e9; for (let i = 0; i < P.length - 1; i++)m = Math.min(m, segD(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1])[0]); return m };
    for (const t of T) if (t.canDel && t.hits >= 3 && t.D.every(p => polyD(p[0], p[1]) < t.tol)) { t.gone = true; out.del.push({ c: t.c, i: t.i }) }
    // souběžné úseky (aspoň 6 m) z nové cesty vystřihnout
    const cut = Q.map((q, k) => !!(hit[k] && hit[k].t.trim && !hit[k].t.gone));
    for (let k = 0; k <= n;) { if (!cut[k]) { k++; continue } let e = k; while (e < n && cut[e + 1]) e++; if ((e - k) * ds < 6 && !(k === 0 && e === n)) for (let m = k; m <= e; m++)cut[m] = false; else out.cut += (e - k) * ds; k = e + 1 }
    for (let k = 0; k <= n;) { if (cut[k]) { k++; continue } let e = k; while (e < n && !cut[e + 1]) e++;
      const sa = k * ds, sb = e * ds, A = k > 0 ? [hit[k - 1].x, hit[k - 1].z] : P[0].slice(), B = e < n ? [hit[e + 1].x, hit[e + 1].z] : P[P.length - 1].slice(), Pc = [A];
      for (let i = 1; i < P.length - 1; i++)if (sP[i] > sa + .5 && sP[i] < sb - .5) Pc.push(P[i].slice()); Pc.push(B);
      if (MB.len(Pc) >= 4) out.pieces.push(Pc); k = e + 1 }
    return out;
  }
  // kolikrát nová cesta přejde napříč jinou silnici (tam vznikne křižovatka; pod vyvýšeným mostem ne)
  function lineCrossings(P) { const E = S.E; let n = 0; const pts = [];
    const upper = (x, z) => E.mbr.some(b => b[4] > 0 && segD(x, z, b[0], b[1], b[2], b[3])[0] < 4.5);
    E.roads.forEach(r => { const D = dens(r); for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], la = Math.hypot(ux, uz); if (la < .1) continue;
      for (let j = 0; j < D.length - 1; j++) { const c = D[j], d = D[j + 1], vx = d[0] - c[0], vz = d[1] - c[1], lb = Math.hypot(vx, vz), den = ux * vz - uz * vx; if (lb < .1 || Math.abs(den) < .26 * la * lb) continue;
        const t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / den, u = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const x = a[0] + ux * t, z = a[1] + uz * t; if (upper(x, z) || pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 6)) continue;
        const hw = MB.rhw(r) + 1.5, e0 = D[0], e1 = D[D.length - 1], q0 = P[0], q1 = P[P.length - 1]; if (Math.hypot(x - e0[0], z - e0[1]) < hw || Math.hypot(x - e1[0], z - e1[1]) < hw || Math.hypot(x - q0[0], z - q0[1]) < hw || Math.hypot(x - q1[0], z - q1[1]) < hw) continue;
        pts.push([x, z]); n++ } } });
    return n }
  // přidá cestu (kusy z lineMerge) a smaže cesty, které nahradila – jedním krokem historie; vrací indexy nových kusů a zprávu
  function lineAdd(P, col, mk, hwN, ch) {
    const E = S.E, mg = lineMerge(P, col, hwN), del = mg.del.slice().sort((a, b) => a.c < b.c ? -1 : a.c > b.c ? 1 : b.i - a.i);
    let xs = 0; if (col === 'roads') for (const Pc of mg.pieces) xs += lineCrossings(Pc);
    for (const d of del) { ch.push({ col: d.c, i: d.i, op: 'del', before: clone(d.c, E[d.c][d.i]) }); E[d.c].splice(d.i, 1) }
    const idx = []; for (const Pc of mg.pieces) { E[col].push(mk(Pc)); const i = E[col].length - 1; idx.push(i); ch.push({ col, i, op: 'add', after: clone(col, E[col][i]) }) }
    const m = []; if (xs) m.push(xs === 1 ? 'Přechází jinou silnici – vznikne tam křižovatka.' : 'Přechází jiné silnice na ' + xs + ' místech – vzniknou tam křižovatky.');
    if (mg.cut > 0) m.push('Úsek po existující cestě (' + Math.round(mg.cut) + ' m) se nezdvojil, nová cesta se na ni napojila.');
    if (del.length) m.push(del.length === 1 ? 'Nahradila cestu, která pod ní celá ležela.' : 'Nahradila ' + del.length + ' cesty, které pod ní celé ležely.');
    return { idx, msg: m.join(' '), mg } }
  function finishRoad() { const P = S.draw.P; S.draw = null; if (P.length < 2 || MB.len(P) < 4) { toast('Cesta musí mít aspoň 4 m.'); draw(); return }
    const fm = typeof S.rcls === 'string', col = fm ? 'farm' : 'roads', k = fm ? 'farm' : 'road', mk = Q => fm ? { t: S.rcls, S: Q } : { cls: S.rcls, sw: S.rsw && S.rcls < 3, z19: false, S: Q };
    const ch = [], r = lineAdd(P, col, mk, fm ? MB.fhw({ t: S.rcls }) : (MB.CLS[S.rcls] || MB.CLS[2]).hw, ch);
    if (!r.idx.length) { S.sel = null; panel(); draw(); toast('Celá vede po existující cestě – nic nového se nepřidalo.', 4000); return }
    commit(ch); S.sel = { k, i: r.idx[0] }; panel(); if (S.ph) { setSheet('mid'); const c = selCenter(S.sel); if (c) ensureVisible(c[0], c[1]) } draw();
    toast((fm ? FARMN[S.rcls] + ' přidána' + (r.idx.length > 1 ? ' (' + r.idx.length + ' kusy)' : '') + '.' : 'Silnice přidána' + (r.idx.length > 1 ? ' (' + r.idx.length + ' kusy)' : '') + '. Konce přichycené na jinou silnici tvoří křižovatku.') + (r.msg ? ' ' + r.msg : ''), r.msg ? 6500 : 2600) }
  function finishWat() { const d = S.draw; S.draw = null; S.snap = null; if (!d) return; const pl = d.k === 'wpoly', P = d.P, T = MB.WAT[d.t] || MB.WAT.r;
    if (pl ? P.length < 3 || Math.abs(MB.area(P.flat())) < 30 : P.length < 2 || MB.len(P) < 8) { toast(pl ? 'Rybník musí mít aspoň 3 rohy a 30 m².' : 'Tok musí mít aspoň 8 m.'); panel(); draw(); return }
    const dd = Math.round((S.wD != null ? S.wD : T.d) * 10) / 10, w = pl ? { t: 'l', S: P, d: dd } : { t: d.t, S: P, W: P.map(() => wNew()), d: dd }, rev = MB.watOrient(S.D, w);
    busy('Hloubím koryto…'); S.E.wat.push(w); const i = S.E.wat.length - 1, t = MB.watApply(S.D, S.E.wat, [], [w]); terApply(t); busy(null);
    const ch = [{ col: 'wat', i, op: 'add', after: clone('wat', w) }]; if (t.idx.length) ch.push(terOp(t)); commit(ch);
    S.sel = { k: 'wat', i }; panel(); if (S.ph) setSheet('mid'); draw();
    toast(pl ? '🏞 Rybník přidán, hladina ' + (w.lv != null ? w.lv.toFixed(1) : '?') + ' m n. m. Dno je vyhloubené v terénu.' : T.ic + ' ' + T.n + ' přidán' + (d.t === 'r' ? 'a' : '') + (rev ? ' (proud teče od vyššího konce, směr jsem otočil)' : '') + '. Koryto je vyhloubené, mosty přes silnice se udělají při uložení.', 6000) }
  function finishFence() { const P = S.draw.P; S.draw = null; if (P.length < 2 || MB.len(P) < 2) { toast('Plot musí mít aspoň 2 m.'); draw(); return } const st = S.fst, h = S.fh != null ? S.fh : MB.FEN[st].h;
    const i = addEnt('fen', [st, h, P.flat().map(v => Math.round(v * 10) / 10)]); S.sel = { k: 'fen', i }; panel(); if (S.ph) setSheet('mid'); draw(); toast('Plot přidán (' + Math.round(MB.len(P)) + ' m). Kde ho kříží silnice nebo cesta, zůstane ve hře průjezd.') }
  function finishPoly() { const P = S.draw.P; S.draw = null; if (P.length < 3) return; newHouse(P.flat()) }
  function newHouse(P) { if (Math.abs(MB.area(P)) < 9) { toast('Dům je moc malý.'); return } const wc = MB.WALLC[Math.floor(Math.random() * MB.WALLC.length)], rc = MB.ROOFC[Math.floor(Math.random() * 3)];
    const i = addEnt('houses', MB.house(S.hs, P, { t: 5, rt: S.hrt, floors: S.hfl, wc, rc })); S.sel = { k: 'house', i }; panel(); if (S.ph) { setSheet('mid'); const c = cent(S.E.houses[i][9]); ensureVisible(c[0], c[1]) } draw() }
  function cancelDraw() { S.draw = null; S.snap = null; if (S.tool === 'wat' || S.tool === 'race' || S.tool === 'sq') panel(); draw() }

  // ---------------------------------------------------------------- závodní trasy (nástroj 🏁): start, kontrolní body, cíl; sprint nebo okruh na kola
  const kolP = n => n === 1 ? 'kolo' : n < 5 ? 'kola' : 'kol';
  const kmT = L => L >= 1000 ? (L / 1000).toFixed(2).replace('.', ',') + ' km' : Math.round(L) + ' m';
  // trasy po silnicích: síť ze silnic a polních cest (MB.rgBuild, přepočítá se po změně silnic, cest nebo domů), úsek mezi dvěma body = nejkratší cesta po síti (MB.rgLeg)
  const RT = { E: null, v: -1, G: null, lc: new Map() };
  function rtG() { const E = S.E; if (!E) return null; if (RT.G && RT.E === E && RT.v === S.rgv) return RT.G;
    const L = E.roads.map(r => ({ P: dens(r), hw: MB.rhw(r) + (r.sw ? MB.rsw(r) : 0) })).concat(E.farm.map(f => ({ P: dens(f), hw: MB.fhw(f) })));
    try { RT.G = MB.rgBuild(L, E.houses.map(b => b[9]), [S.D.mirq, S.D.malq].concat(S.D.plaza || [])) } catch (e) { console.warn('síť silnic', e); RT.G = null } RT.E = E; RT.v = S.rgv; RT.lc = new Map(); return RT.G }
  function rtLeg(a, b, free) { if (free) { const P = [[a[0], a[1]], [b[0], b[1]]]; return { P, road: false, L: MB.rgLen(P) } }
    const G = rtG(), k = a[0] + ',' + a[1] + '|' + b[0] + ',' + b[1]; let L = RT.lc.get(k);
    if (!L) { L = MB.rgLeg(G, a, b, 45); L.L = MB.rgLen(L.P); if (RT.lc.size > 3000) RT.lc.clear(); RT.lc.set(k, L) } return L }
  const rtLegs = r => { const P = r.P, n = r.t === 'o' ? P.length : P.length - 1, o = []; for (let j = 0; j < n; j++)o.push(rtLeg(P[j], P[(j + 1) % P.length], r.fr)); return o };
  const rLen = r => rtLegs(r).reduce((s, l) => s + l.L, 0);
  const r10 = v => Math.round(v * 10) / 10;
  // přichycení bodu na nejbližší silnici nebo polní cestu (Shift nebo vedení Rovně = bez přichycení)
  function rtSnap(x, z, free) { if (!free && !S.shk) { const G = rtG(), s = G && MB.rgSnap(G, x, z, Math.max(10, 16 * mpp() * (S.tp ? 1.8 : 1))); if (s) return [r10(s.x), r10(s.z)] } return [r10(x), r10(z)] }
  const isVia = p => !!(p && p[2]);
  const legMid = L => { const h = L.L / 2; let s = 0; for (let i = 1; i < L.P.length; i++) { const a = L.P[i - 1], b = L.P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s + l >= h) { const f = (h - s) / (l || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] } s += l } return L.P[L.P.length - 1] };
  const rEnds = r => { if (r.P.length) r.P[0] = r.P[0].slice(0, 2); if (r.t !== 'o' && r.P.length > 1) r.P[r.P.length - 1] = r.P[r.P.length - 1].slice(0, 2) };   // start a cíl jsou vždy brány
  const rCps = r => r.P.slice(1).filter(p => !isVia(p)).length + (r.t === 'o' ? 1 : 0);
  const rVia = r => r.P.filter(isVia).length;
  const rOff = r => r.fr ? 0 : rtLegs(r).filter(l => !l.road).length;
  const rMin = r => r.t === 'o' ? 3 : 2;
  function racePick(x, z) { const R = Math.max(8, 12 * mpp() * (S.tp ? 2 : 1)); let best = null, bd = R;
    S.E.races.forEach((r, i) => { for (const p of r.P) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; best = i } }
      for (const L of rtLegs(r)) for (let k = 0; k < L.P.length - 1; k++) { const a = L.P[k], b = L.P[k + 1], d = segD(x, z, a[0], a[1], b[0], b[1])[0]; if (d < bd) { bd = d; best = i } } });
    return best }
  function finishRace() { const d = S.draw; S.draw = null; S.snap = null; S.rsn = null; if (!d || d.k !== 'race') return; const loop = !!d.loop;
    if (d.P.length < (loop ? 3 : 2)) { toast(loop ? 'Okruh potřebuje aspoň 3 body.' : 'Trasa potřebuje aspoň start a cíl.'); panel(); draw(); return }
    const n = 'Trasa ' + (S.E.races.length + 1), id = Math.random().toString(36).slice(2, 8);
    const o = Object.assign({ id, n, t: loop ? 'o' : 's', l: 2, w: 14, P: d.P.map(p => [r10(p[0]), r10(p[1])]) }, S.rfr ? { fr: 1 } : {}); rEnds(o);
    const i = addEnt('races', o);
    S.rs = i; S.rv = null; S.rapp = false; panel(); if (S.ph) setSheet('mid'); draw();
    toast('🏁 ' + n + ' – ' + (loop ? 'okruh' : 'sprint') + ', ' + kmT(rLen(o)) + ', ' + rCps(o) + ' bran' + (rOff(o) ? ' · ⚠ ' + rOff(o) + '× mimo silnici (čárkovaně)' : '') + '. Pojmenuj ji v panelu. Do hry se dostane po uložení a zveřejnění mapy.', 6000) }
  function raceDelPt() { const r = S.rs != null && S.E.races[S.rs]; if (!r || S.rv == null) return; if (r.P.length <= rMin(r)) { toast('Trasa musí mít aspoň ' + rMin(r) + ' body.'); return }
    const c = modBegin('races', S.rs); r.P.splice(S.rv, 1); rEnds(r); commit([modEnd(c)]); S.rv = null; panel(); draw() }
  function newRace() { S.rs = null; S.rv = null; S.rapp = false; S.draw = { k: 'race', P: [] }; if (S.ph) setSheet('min'); panel(); draw(); toast((S.ph ? 'Ťukni' : 'Klikni') + ' na místo startu' + (S.rfr ? '' : ' – bod se přichytí na silnici') + '.') }
  function raceDel() { if (S.rs == null || !S.E.races[S.rs]) return; const n = S.E.races[S.rs].n; delEnt('races', S.rs); S.rs = null; S.rv = null; S.rapp = false; panel(); draw(); toast('🗑 Trasa „' + n + '“ smazána (↶ ji vrátí).') }
  function raceFocus(i) { const r = S.E.races[i]; if (!r) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const L of rtLegs(r)) for (const p of L.P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]) }
    if (x0 > x1) return; S.v.cx = (x0 + x1) / 2; S.v.cz = (z0 + z1) / 2; S.v.k = Math.max(.12, Math.min(3, Math.min(W / (x1 - x0 + 120), H / (z1 - z0 + 120)))) }
  // tažení bodu vybrané trasy (myš i dotyk hned, ať jde bod chytit prstem); kroužek uprostřed úseku přidá průjezdní bod (bez brány), kterým musí trasa vést
  function racePDown(e, ox, oy, x, z, at) { if (S.draw || S.rs == null) return false; const r = S.E.races[S.rs]; if (!r) return false;
    const T = S.tp ? 2.4 : 1, near = (ax, az) => Math.hypot(ax - x, az - z) < 9 * mpp() * T, P = r.P;
    for (let j = 0; j < P.length; j++)if (near(P[j][0], P[j][1])) { if (e.altKey) { S.rv = j; raceDelPt(); return true } S.rv = j; S.drag = Object.assign(at, { k: 'gv', c: modBegin('races', S.rs), j }); panel(); draw(); return true }
    const L = rtLegs(r);
    for (let j = 0; j < L.length; j++) { const m = legMid(L[j]); if (near(m[0], m[1])) { const c = modBegin('races', S.rs); P.splice(j + 1, 0, [r10(m[0]), r10(m[1]), 1]); S.rv = j + 1; S.drag = Object.assign(at, { k: 'gv', c, j: j + 1, ins: true }); draw(); return true } }
    return false }
  function raceAct(x, z, dbl) { const E = S.E, d = S.draw;
    if (d && d.k === 'race') { const P = d.P;
      if (dbl && P.length >= 2) { finishRace(); return }
      if (P.length >= 3 && Math.hypot(x - P[0][0], z - P[0][1]) < Math.max(10, 12 * mpp() * (S.tp ? 2.2 : 1))) { d.loop = true; finishRace(); return }   // klik na start = okruh
      const p = rtSnap(x, z, S.rfr), Lp = P[P.length - 1]; if (!Lp || Math.hypot(Lp[0] - p[0], Lp[1] - p[1]) > 3) P.push(p); panel(); draw(); return }
    if (S.rent && S.rs != null && E.races[S.rs]) { const p = rtSnap(x, z, false); chg('races', S.rs, r => { r.E = p }); S.rent = false; S.rsn = null; panel(); draw(); toast('📍 Místo vstupu do závodu nastaveno – tady hráči zastaví a dají Start, závod pak začne na startu.'); return }
    if (S.rapp && S.rs != null && E.races[S.rs]) { const r = E.races[S.rs], c = modBegin('races', S.rs); r.P.push(rtSnap(x, z, r.fr)); rEnds(r); commit([modEnd(c)]); S.rv = r.P.length - 1; panel(); draw(); return }
    const hit = racePick(x, z); if (hit != null) { S.rs = hit; S.rv = null; S.rapp = false; panel(); if (S.ph) setSheet('mid'); draw(); return }
    if (S.rs != null) { S.rs = null; S.rv = null; S.rapp = false; panel(); draw(); return }
    S.draw = { k: 'race', P: [rtSnap(x, z, S.rfr)] }; if (S.ph) setSheet('min'); panel(); draw() }
  function drawRaces(px, hnd) { const E = S.E; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lab = (t, x, z, sz, col) => { ctx.font = '700 ' + (sz * px) + 'px system-ui,sans-serif'; ctx.lineWidth = 3 * px; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(t, x, z); ctx.fillStyle = col || '#fff'; ctx.fillText(t, x, z) };
    const arrow = (x, z, ux, uz) => { const s = 6 * px; ctx.beginPath(); ctx.moveTo(x - ux * s - uz * s, z - uz * s + ux * s); ctx.lineTo(x + ux * s * .6, z + uz * s * .6); ctx.lineTo(x - ux * s + uz * s, z - uz * s - ux * s); ctx.stroke() };
    const line = Q => { ctx.beginPath(); ctx.moveTo(Q[0][0], Q[0][1]); for (let i = 1; i < Q.length; i++)ctx.lineTo(Q[i][0], Q[i][1]) };
    const arrows = Q => { const sp = 110 * px; let acc = sp * .5; for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; let t = acc; while (t < l) { arrow(a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l, (b[0] - a[0]) / l, (b[1] - a[1]) / l); t += sp } acc = t - l } };
    const one = (r, sel, prev) => { const P = r.P, loop = r.t === 'o' && !prev, w = r.w || 14; if (!P.length) return; const L = r.L || rtLegs(r);
      ctx.setLineDash([]); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = (sel ? 7 : 5.5) * px; for (const l of L) { line(l.P); ctx.stroke() }
      for (const l of L) { const off = !l.road && !r.fr; ctx.setLineDash(off ? [7 * px, 6 * px] : []); ctx.strokeStyle = off ? '#ff9a5a' : sel ? '#ff4fd8' : '#c58cff'; ctx.lineWidth = (sel ? 4 : 3) * px; line(l.P); ctx.stroke() }   // růžová: odliší se od žlutých hlavních silnic
      ctx.setLineDash([]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8 * px; for (const l of L) arrows(l.P);
      let k = 0; const nums = [];
      for (let j = 1; j < P.length; j++) { const fin = !loop && !prev && j === P.length - 1;
        if (isVia(P[j]) && !fin) { const s = 5 * px; ctx.beginPath(); ctx.moveTo(P[j][0], P[j][1] - s); ctx.lineTo(P[j][0] + s, P[j][1]); ctx.lineTo(P[j][0], P[j][1] + s); ctx.lineTo(P[j][0] - s, P[j][1]); ctx.closePath(); ctx.fillStyle = 'rgba(39,224,208,.35)'; ctx.fill(); ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 1.5 * px; ctx.stroke(); continue }
        k++; nums.push([fin ? 'CÍL' : String(k), j, fin]);
        ctx.beginPath(); ctx.arc(P[j][0], P[j][1], w, 0, 7); ctx.fillStyle = fin ? 'rgba(255,255,255,.22)' : 'rgba(39,224,208,.13)'; ctx.fill(); ctx.strokeStyle = fin ? '#fff' : 'rgba(39,224,208,.9)'; ctx.lineWidth = 1.5 * px; ctx.stroke() }
      ctx.beginPath(); ctx.arc(P[0][0], P[0][1], w, 0, 7); ctx.fillStyle = 'rgba(70,220,100,.25)'; ctx.fill(); ctx.strokeStyle = '#46dc64'; ctx.lineWidth = 2 * px; ctx.stroke();
      if (S.v.k > .18 || sel) { const oy = sel ? -15 * px : 0; for (const [t, j, fin] of nums) lab(t, P[j][0], P[j][1] + oy, fin ? 12 : 11, fin ? '#fff' : '#9ff3ea');
        lab(loop ? 'START / CÍL' : 'START', P[0][0], P[0][1] + oy, 12, '#7dff9a'); if (!prev) lab('🏁 ' + r.n, P[0][0], P[0][1] - w - 10 * px, 13, sel ? '#ff8ae6' : '#d9b8ff') } };
    E.races.forEach((r, i) => { const sel = i === S.rs; ctx.globalAlpha = S.rs == null || sel ? 1 : .45; one(r, sel);
      if (r.E) { const ex = r.E[0], ez = r.E[1]; ctx.setLineDash([6 * px, 5 * px]); ctx.strokeStyle = '#7dd6ff'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.moveTo(ex, ez); ctx.lineTo(r.P[0][0], r.P[0][1]); ctx.stroke(); ctx.beginPath(); ctx.arc(ex, ez, 9, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(125,214,255,.22)'; ctx.fill(); lab('📍 VSTUP', ex, ez, 12, '#bfeaff') } }); ctx.globalAlpha = 1;
    const rs = S.rs != null && E.races[S.rs]; if (rs && !S.draw) { for (const L of rtLegs(rs)) { const m = legMid(L); hnd(m[0], m[1], false, true) } rs.P.forEach((p, j) => hnd(p[0], p[1], S.rv === j)) }
    const d = S.draw; if (d && d.k === 'race' && d.P.length) { const Q = d.P.concat(S.rsn ? [S.rsn] : S.mouse ? [S.mouse] : []), Lg = []; for (let j = 0; j < Q.length - 1; j++)Lg.push(rtLeg(Q[j], Q[j + 1], S.rfr));
      one({ P: Q, t: 's', w: 14, n: 'nová trasa', L: Lg, fr: S.rfr }, true, true); d.P.forEach((p, q) => hnd(p[0], p[1], q === 0 && d.P.length >= 3)) }
    if (S.rsn && !S.tp && (S.draw && S.draw.k === 'race' || S.rapp || S.rent)) { ctx.beginPath(); ctx.arc(S.rsn[0], S.rsn[1], 6 * px, 0, 7); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * px; ctx.stroke(); ctx.beginPath(); ctx.arc(S.rsn[0], S.rsn[1], 2 * px, 0, 7); ctx.fillStyle = '#fff'; ctx.fill() }
    ctx.textBaseline = 'alphabetic' }
  // ---------------------------------------------------------------- 🏛 náměstí: plochy (kostky, dlažba, trávník, záhon…) a prvky (kašny, sloup, lampy, lavičky…)
  const SQO = ['fountain', 'fountain8', 'fountain3', 'column', 'statue', 'lamp2', 'lamp', 'bench', 'tree', 'planter', 'cafe', 'bin'];
  const sqArr = () => S.E.sqa || (S.E.sqa = []);
  const pipA = (x, z, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r } return r };
  const sqArea = P => { let A = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++)A += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return Math.abs(A / 2) };
  const sqHit = (x, z) => { const A = sqArr(); for (let i = A.length - 1; i >= 0; i--) { const P = A[i].S; if (P && P.length >= 3 && pipA(x, z, P)) return i } return -1 };
  const sqObjHit = (x, z) => { const T = S.tp ? 2.4 : 1; let bi = -1, bd = 1e9; S.E.objs.forEach((o, i) => { const d = Math.hypot(o[1] - x, o[2] - z), r = Math.max(1.3 * (o[4] || 1), 9 * mpp() * T); if (d < r && d < bd) { bd = d; bi = i } }); return bi };
  function sqPDown(e, ox, oy, x, z, at) { if (S.draw) return false; const T = S.tp ? 2.4 : 1, near = (ax, az) => Math.hypot(ax - x, az - z) < 9 * mpp() * T, E = S.E;
    if (S.sqm === 'o') { const so = ent(S.sel);
      if (so && S.sel.k === 'obj') { const rh = rotHandle(); if (rh && near(rh[0], rh[1])) { S.drag = Object.assign(at, { k: 'rot', c: modBegin('objs', S.sel.i), a0: Math.atan2(z - rh[3], x - rh[2]), cen: [rh[2], rh[3]], y0: so[3] || 0 }); return true } }
      const bi = sqObjHit(x, z); if (bi < 0) return false; if (S.tp && !(S.sel && S.sel.k === 'obj' && S.sel.i === bi)) return false;
      const prev = S.sel; S.sel = { k: 'obj', i: bi }; panel(); selChanged(prev, S.sel); S.drag = Object.assign(at, { k: 'om', c: modBegin('objs', bi), x, z, o0: E.objs[bi].slice() }); draw(); return true }
    const A = sqArr(), a = S.qa != null && A[S.qa]; if (!a) return false; const P = a.S;
    for (let j = 0; j < P.length; j++)if (near(P[j][0], P[j][1])) { if (e.altKey && P.length > 3) { S.qv = j; sqDelV(); return true } S.qv = j; S.drag = Object.assign(at, { k: 'qv', c: modBegin('sqa', S.qa), j }); panel(); draw(); return true }
    for (let j = 0; j < P.length; j++) { const q = P[(j + 1) % P.length], mx = (P[j][0] + q[0]) / 2, mz = (P[j][1] + q[1]) / 2; if (near(mx, mz)) { const c = modBegin('sqa', S.qa); P.splice(j + 1, 0, [r10(mx), r10(mz)]); S.qv = j + 1; S.drag = Object.assign(at, { k: 'qv', c, j: j + 1, ins: true }); draw(); return true } }
    if (!S.tp && sqHit(x, z) === S.qa) { S.drag = Object.assign(at, { k: 'qm', c: modBegin('sqa', S.qa), x, z, S0: P.map(q => q.slice()) }); return true }   // tažení celé plochy
    return false }
  function sqAct(x, z, dbl) { const d = S.draw;
    if (S.sqm === 'o') { const bi = sqObjHit(x, z); if (bi >= 0) { const prev = S.sel; S.sel = { k: 'obj', i: bi }; panel(); selChanged(prev, S.sel); draw(); return }
      const i = addEnt('objs', [S.sqo, r10(x), r10(z), 0, 1]); S.sel = { k: 'obj', i }; panel(); draw(); return }
    if (d && d.k === 'sqa') { const P = d.P; if (dbl && P.length >= 3) { finishSq(); return }
      if (P.length >= 3 && Math.hypot(x - P[0][0], z - P[0][1]) < 10 * mpp() * (S.tp ? 2.2 : 1)) { finishSq(); return }   // klik na první roh plochu uzavře
      const L = P[P.length - 1]; if (!L || Math.hypot(L[0] - x, L[1] - z) > .3) P.push([r10(x), r10(z)]); if (P.length === 3) panel(); draw(); return }
    const i = sqHit(x, z); if (i >= 0) { S.qa = i; S.qv = null; panel(); draw(); return }
    if (S.qa != null) { S.qa = null; S.qv = null; panel(); draw(); return }   // klik mimo plochy zruší výběr, další klik začne novou
    S.draw = { k: 'sqa', P: [[r10(x), r10(z)]] }; if (S.ph) setSheet('min'); panel(); draw() }
  function newSq() { S.qa = null; S.qv = null; S.sel = null; S.draw = { k: 'sqa', P: [] }; if (S.ph) setSheet('min'); panel(); draw(); toast((S.ph ? 'Ťukej' : 'Klikej') + ' rohy nové plochy.') }
  function finishSq() { const d = S.draw; S.draw = null; S.snap = null; if (!d || d.k !== 'sqa') return; if (d.P.length < 3) { panel(); draw(); return }
    sqArr(); const i = addEnt('sqa', { t: S.sqt, h: S.sqh, S: d.P.map(p => p.slice()) }); S.qa = i; S.qv = null; panel(); draw(); toast('✓ Plocha hotová – rohy jde táhnout, kroužek na hraně přidá roh.') }
  function sqDel() { if (S.qa == null || !sqArr()[S.qa]) return; delEnt('sqa', S.qa); S.qa = null; S.qv = null; panel(); draw(); toast('🗑 Plocha smazána (↶ ji vrátí).') }
  function sqDelV() { const a = S.qa != null && sqArr()[S.qa]; if (!a || S.qv == null || a.S.length <= 3) return; const c = modBegin('sqa', S.qa); a.S.splice(S.qv, 1); S.qv = null; commit([modEnd(c)]); panel(); draw() }
  function sqTop() { const A = sqArr(), i = S.qa; if (i == null || !A[i] || i === A.length - 1) return; const b = clone('sqa', A[i]); A.splice(i, 1); A.push(clone('sqa', b)); commit([{ col: 'sqa', i, op: 'del', before: b }, { col: 'sqa', i: A.length - 1, op: 'add', after: clone('sqa', b) }]); S.qa = A.length - 1; panel(); draw() }
  function sqDup() { const A = sqArr(), a = S.qa != null && A[S.qa]; if (!a) return; const i = addEnt('sqa', { t: a.t, h: a.h, S: a.S.map(p => [r10(p[0] + 4), r10(p[1] + 4)]) }); S.qa = i; S.qv = null; panel(); draw() }
  function sqPal(cur, cb) { const g = h('div', null, 'pal'); for (const k in MB.SQA) { const q = MB.SQA[k], b = h('button', `<i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${q.col};margin-right:6px"></i>${q.n}`); if (k === cur) b.className = 'on'; b.onclick = () => cb(k); g.appendChild(b) } return g }
  const sqHf = v => v ? v + ' cm, s obrubníkem' : 'v úrovni terénu';
  function sqOldRow(P) { P.append(h('h3', 'Původní náměstí'), chk('Zapnout', S.E.sqOld, v => { S.E.sqOld = v ? 1 : 0; setDirty(); draw() }), h('div', 'Vrátí automatické vyvýšené Mírové a Malé náměstí s trávníky a lipami, kostkovou silnici kolem Mírového a parkoviště s auty (jak bylo do verze 1.51). Kašny, Mariánský sloup a litinová lampa zůstávají vždy.', 'hint')) }
  function sqPanel(P) { const A = sqArr(), d = S.draw, a = S.qa != null ? A[S.qa] : null;
    P.append(h('h2', '🏛 Náměstí'), seg([['a', '▦ Plochy'], ['o', '⛲ Prvky']], S.sqm, v => { S.sqm = v; S.draw = null; S.qa = null; S.qv = null; S.sel = null; panel(); draw() }));
    if (S.sqm === 'o') { const g = h('div', null, 'pal'); for (const k of SQO) { if (!MB.OBJ[k]) continue; const b = h('button', (OBJI[k] || '') + ' ' + (k === 'tree' ? 'Lípa / strom' : MB.OBJ[k].n)); if (k === S.sqo) b.className = 'on'; b.onclick = () => { S.sqo = k; S.sel = null; panel(); draw() }; g.appendChild(b) }
      P.append(g, h('div', hx('Klikni do mapy a prvek se postaví. Klikem na postavený prvek ho vybereš – táhni ho, kruhový úchyt ho otočí, v panelu nastavíš velikost. Kašny mají tekoucí vodu.', 'Ťukni do mapy a prvek se postaví. Ťuknutím na postavený prvek ho vybereš – pak ho táhni prstem, kruhový úchyt ho otočí.'), 'hint')); sqOldRow(P); return }
    if (d && d.k === 'sqa') { const b = btn('✓ Uzavřít plochu', finishSq, 'pri'); b.disabled = d.P.length < 3;
      P.append(row('Povrch', (MB.SQA[S.sqt] || MB.SQA.ko).n + (S.sqh ? ' · ' + Math.round(S.sqh * 100) + ' cm' : '')), row('Rohy', String(d.P.length)), h('div', hx('Klikej rohy plochy. Klik na první roh, dvojklik nebo <kbd>Enter</kbd> plochu uzavře, <kbd>Delete</kbd> vrátí roh, <kbd>Esc</kbd> zruší.', 'Ťukej rohy plochy. Ťuknutí na první roh nebo ✓ Hotovo ji uzavře.'), 'hint'), b, btn('✕ Zrušit', cancelDraw)); return }
    if (a) { const ch = f => { const c = modBegin('sqa', S.qa); f(a); commit([modEnd(c)]); panel(); draw() };
      P.append(h('h3', 'Vybraná plocha · ' + Math.round(sqArea(a.S)).toLocaleString('cs-CZ') + ' m²'), sqPal(a.t, k => ch(a => a.t = k)), rng('Vyvýšení', 0, 40, 1, () => Math.round((a.h || 0) * 100), v => a.h = v / 100, sqHf, 'sqa', S.qa),
        h('div', hx('Čtverce jsou rohy (táhni je), kroužek uprostřed hrany přidá roh, <kbd>Alt</kbd>+klik nebo <kbd>Delete</kbd> roh smaže. Plochu přesuneš tažením. Plocha výš v seznamu se kreslí přes ty dřív nakreslené.', 'Čtverce jsou rohy – táhni je prstem, tažením kroužku na hraně přidáš roh. Ťuknutím na roh ho vybereš a 🗑 Roh ho smaže.'), 'hint'),
        btn('⬆ Navrch (přes ostatní plochy)', sqTop), btn('⧉ Kopie plochy', sqDup), btn('＋ Nová plocha', newSq), btn('🗑 Smazat plochu', sqDel, 'bad')); return }
    P.append(h('h3', 'Nová plocha'), sqPal(S.sqt, k => { S.sqt = k; panel() }), rng('Vyvýšení', 0, 40, 1, () => Math.round(S.sqh * 100), v => S.sqh = v / 100, sqHf),
      h('div', hx('Klikni mimo plochy a klikej rohy – vznikne plocha s vybraným povrchem (třeba dlažba celého náměstí, trávník nebo záhon uvnitř). Klikem na hotovou plochu ji vybereš. Vyvýšená plocha má obrubník a auto na ni vyjede jako na chodník.', 'Ťukni mimo plochy a ťukej rohy – vznikne plocha s vybraným povrchem. Ťuknutím na hotovou plochu ji vybereš.'), 'hint'), btn('＋ Nová plocha', newSq, 'pri'));
    if (A.length) P.append(row('Ploch na mapě', String(A.length)));
    sqOldRow(P) }
  function racePanel(P) { const E = S.E, d = S.draw, rs = S.rs != null ? E.races[S.rs] : null;
    const bar = (...b) => { const f = h('div'); f.style.display = 'flex'; f.style.flexWrap = 'wrap'; f.style.gap = '6px'; f.append(...b); return f };
    const vedeni = (v, fn) => row('Vedení', seg([['r', '🛣 Po silnicích'], ['f', '📏 Rovně']], v ? 'f' : 'r', fn));
    if (d && d.k === 'race') { let L = 0; for (let i = 1; i < d.P.length; i++)L += rtLeg(d.P[i - 1], d.P[i], S.rfr).L;
      P.append(h('h2', '🏁 Nová trasa'), h('div', hx('Klikej body trasy: první je <b>start</b>, další <b>brány</b> a poslední <b>cíl</b>. Body se přichytí na silnici a čára mezi nimi vede po silnicích a polních cestách nejkratší cestou (<kbd>Shift</kbd> = bod bez přichycení). Dvojklik nebo <kbd>Enter</kbd> trasu dokončí, <kbd>Esc</kbd> zruší. Klik zpátky na start (zelený kruh) ji uzavře do <b>okruhu</b>.', 'Ťukej body trasy: první je start, další brány, poslední cíl. Body se přichytí na silnici a trasa mezi nimi vede po silnicích. ✓ Hotovo ji dokončí, ťuknutí zpátky na start (zelený kruh) ji uzavře do okruhu.'), 'hint'));
      P.append(vedeni(S.rfr, v => { S.rfr = v === 'f'; panel(); draw() }), row('Bodů', String(d.P.length)), row('Délka', kmT(L)));
      const b1 = btn('✓ Hotovo – sprint', finishRace, 'pri'), b2 = btn('⟳ Uzavřít do okruhu', () => { d.loop = true; finishRace() }), b3 = btn('✕ Zrušit', cancelDraw); b1.disabled = d.P.length < 2; b2.disabled = d.P.length < 3; P.append(bar(b1, b2, b3)); return }
    if (rs) { const i = S.rs, len = rLen(rs), off = rOff(rs), nv = rVia(rs);
      P.append(h('h2', '🏁 ' + esc(rs.n)));
      const inp = h('input'); inp.type = 'text'; inp.maxLength = 40; inp.value = rs.n; inp.style.width = '100%'; inp.onchange = () => { const v = inp.value.trim().slice(0, 40); if (v && v !== rs.n) chg('races', i, r => { r.n = v }) }; P.append(row('Název', inp));
      P.append(row('Typ', seg([['s', 'Sprint'], ['o', 'Okruh na kola']], rs.t, v => { if (v === rs.t) return; if (v === 'o' && rs.P.length < 3) { toast('Okruh potřebuje aspoň 3 body.'); return } chg('races', i, r => { r.t = v; rEnds(r) }) })));
      P.append(vedeni(rs.fr, v => chg('races', i, r => { if (v === 'f') r.fr = 1; else delete r.fr })));
      if (rs.t === 'o') P.append(rng('Počet kol', 1, 20, 1, () => rs.l || 2, v => { S.E.races[i].l = v }, v => v + ' ' + kolP(v), 'races', i));
      P.append(rng('Šířka brány', 6, 30, 1, () => rs.w || 14, v => { S.E.races[i].w = v }, v => '⌀ ' + 2 * v + ' m', 'races', i));
      P.append(row('Délka', kmT(len) + (rs.t === 'o' && (rs.l || 2) > 1 ? ' · celkem ' + kmT(len * (rs.l || 2)) : '')), row('Brány', rCps(rs) + (rs.t === 'o' ? ' (poslední je start a cíl)' : ' (poslední je cíl)') + (nv ? ' · ' + nv + ' průjezdní ' + (nv === 1 ? 'bod' : nv < 5 ? 'body' : 'bodů') : '')));
      if (off) P.append(h('div', '⚠ ' + off + (off === 1 ? ' úsek vede' : off < 5 ? ' úseky vedou' : ' úseků vede') + ' mimo silnici (čárkovaně): bod je dál než 45 m od silnice, nebo k němu silnice nenavazuje. Ve hře tam auto jede volně, bez hlídání zkratek.', 'hint'));
      if (S.rv != null && rs.P[S.rv]) { const j = S.rv, end = j === 0 || (rs.t !== 'o' && j === rs.P.length - 1);
        if (end) P.append(row('Vybraný bod', j === 0 ? (rs.t === 'o' ? 'start a cíl' : 'start') : 'cíl'));
        else P.append(row('Vybraný bod', seg([['g', '🏁 Brána'], ['v', '◇ Jen průjezd']], isVia(rs.P[j]) ? 'v' : 'g', v => chg('races', i, r => { const p = r.P[j]; r.P[j] = v === 'v' ? [p[0], p[1], 1] : [p[0], p[1]] })))) }
      P.append(h('div', hx('Čára trasy vede po silnicích a polních cestách nejkratší cestou mezi body. Táhni bod jinam (přichytí se na silnici, <kbd>Shift</kbd> = bez přichycení). Kroužek uprostřed úseku přetáhni na silnici, kudy má trasa vést – vznikne <b>průjezdní bod</b> ◇ bez brány. <kbd>Alt</kbd>+klik nebo <kbd>Delete</kbd> smaže vybraný bod. Zelený kruh je start, bílý cíl, tyrkysové kruhy jsou brány. Ve hře hráče vedou šipky na silnici, trasa je na minimapě a zkratky mimo ni neplatí.', 'Čára trasy vede po silnicích nejkratší cestou mezi body. Táhni body prstem, kroužek uprostřed úseku přetáhni na silnici, kudy má trasa vést – vznikne průjezdní bod ◇ bez brány. Ve hře hráče vedou šipky na silnici a zkratky mimo trasu neplatí.'), 'hint'));
      const bDel = btn('🗑 Smazat bod', raceDelPt); bDel.disabled = S.rv == null || rs.P.length <= rMin(rs);
      P.append(row('Místo vstupu', rs.E ? '📍 vlastní (' + Math.round(Math.hypot(rs.E[0] - rs.P[0][0], rs.E[1] - rs.P[0][1])) + ' m od startu)' : 'na startu'));
      P.append(bar(btn(S.rent ? '✕ Zrušit výběr' : '📍 Místo vstupu do závodu', () => { S.rent = !S.rent; S.rapp = false; panel(); if (S.rent) toast((S.ph ? 'Ťukni' : 'Klikni') + ' do mapy, kde má být vstup do závodu (kruh, kde hráč zastaví a dá Start).') }, S.rent ? 'pri' : ''), ...(rs.E ? [btn('↺ Vstup na startu', () => chg('races', i, r => { delete r.E }))] : [])));
      P.append(bar(btn(S.rapp ? '✓ Konec přidávání' : '➕ Přidávat body na konec', () => { S.rapp = !S.rapp; S.rent = false; panel(); if (S.rapp) toast((S.ph ? 'Ťukáním' : 'Kliknutím') + ' do mapy přidáváš body na konec trasy.') }, S.rapp ? 'pri' : ''),
        btn('⇄ Obrátit směr', () => chg('races', i, r => { r.P = r.t === 'o' ? [r.P[0]].concat(r.P.slice(1).reverse()) : r.P.slice().reverse(); rEnds(r) })), bDel));
      P.append(bar(btn('🚗 Vyzkoušet trasu', () => drive(i), 'pri'), btn('🗑 Smazat trasu', raceDel), btn('➕ Nová trasa', newRace), btn('← Všechny trasy', () => { S.rs = null; S.rv = null; S.rapp = false; panel(); draw() })));
      P.append(h('div', '🚗 Vyzkoušet tě pustí do hry rovnou na start této trasy (i s neuloženými změnami). Hráčům se trasa ukáže po 💾 uložení a 🌍 zveřejnění mapy – v panelu 🏁 Závody a v Race Hubu.', 'hint')); return }
    P.append(h('h2', '🏁 Závodní trasy'), btn('➕ Nová trasa', newRace, 'pri'), h('div', hx('Klikni do mapy (nebo na ➕ Nová trasa) a začni novou trasu – první bod je start, další brány, dvojklik dá cíl. Body se přichytí na silnici a trasa mezi nimi vede po silnicích. Klik zpátky na start udělá okruh. Hotovou trasu vybereš kliknutím na ni nebo v seznamu.', 'Ťukni do mapy a začni novou trasu – první bod je start, další brány, ✓ Hotovo dá cíl. Trasa vede po silnicích. Ťuknutí zpátky na start udělá okruh. Hotovou trasu vybereš ťuknutím na ni nebo v seznamu.'), 'hint'));
    if (!E.races.length) P.append(h('div', 'Zatím tu není žádná vlastní trasa.', 'hint'));
    else { const g = h('div', null, 'pal'); E.races.forEach((r, i) => { const b = h('button', '🏁 ' + esc(r.n) + '<small style="display:block;color:var(--mu);font-size:11.5px">' + (r.t === 'o' ? 'okruh · ' + (r.l || 2) + ' ' + kolP(r.l || 2) : 'sprint') + ' · ' + kmT(rLen(r)) + ' · ' + rCps(r) + ' bran' + (r.fr ? ' · rovně' : '') + '</small>'); b.onclick = () => { S.rs = i; S.rv = null; S.rapp = false; raceFocus(i); panel(); draw() }; g.appendChild(b) }); P.append(g) }
    { const lb = h('label'), cb = h('input'); cb.type = 'checkbox'; cb.checked = !!S.D.raceOld; cb.onchange = () => { if (cb.checked) S.D.raceOld = 1; else delete S.D.raceOld; S.dirty = true; S.ever++; status(); toast(cb.checked ? 'Původní závody města se ve hře zase ukážou (brány, kruhy startů, panel Závody).' : 'Původní závody města se ve hře schovají – zůstanou jen tvoje trasy.') };
      lb.append(cb, document.createTextNode(' zobrazit původní závody města (Čtvrtka, Uličky, Rally okruh, Bahno, Trial) – jejich brány, kruhy startů a místa v panelu Závody')); lb.style.display = 'block'; lb.style.margin = '8px 0'; P.append(lb) }
    P.append(h('div', 'Hráči trasy najdou po 💾 uložení a 🌍 zveřejnění mapy v panelu 🏁 Závody ve hře a v Race Hubu. Rekordy se ukládají pro každé auto.', 'hint')) }
  function delSel() { const s = S.sel, o = ent(s); if (!o) return;
    if (s.k === 'wat') { if (s.v != null && o.S.length > (o.t === 'l' ? 3 : 2)) { const c = modBegin('wat', s.i); MB.watTouch(o); o.S.splice(s.v, 1); if (o.W) o.W.splice(s.v, 1); if (o.L) o.L.splice(s.v, 1); s.v = null; watCommit(c); return }
      const leg = !!(o.P0 || o.leg), b = clone('wat', o); S.E.wat.splice(s.i, 1); const t = MB.watApply(S.D, S.E.wat, [b], []); terApply(t); const ch = [{ col: 'wat', i: s.i, op: 'del', before: b }]; if (t.idx.length) ch.push(terOp(t)); commit(ch);
      S.sel = null; panel(); draw(); toast(leg ? 'Voda smazána. Původní koryto je vyryté přímo v terénu – zasyp ho nástrojem ⛰ Terén (Zvednout / Srovnat).' : 'Voda smazána, koryto je zasypané.', 6000); return }
    if (isLine(s.k) && s.v != null && o.S.length > 2) { const c = modBegin(CK[s.k], s.i); o.S.splice(s.v, 1); delete o.P0; o._d = null; commit([modEnd(c)]); s.v = null; draw(); return }
    if (s.k === 'house' && s.v != null && o[9].length > 6) { const c = modBegin('houses', s.i), NP = o[9].slice(); NP.splice(s.v * 2, 2); houseRebuild(s.i, { P: NP }); commit([modEnd(c)]); s.v = null; draw(); return }
    if (s.k === 'fen' && s.v != null && o[2].length > 4) { const c = modBegin('fen', s.i); o[2].splice(s.v * 2, 2); commit([modEnd(c)]); s.v = null; draw(); return }
    delEnt(CK[s.k], s.i); S.sel = null; panel(); draw() }

  // ---------------------------------------------------------------- klávesnice
  window.addEventListener('keydown', e => { if (e.key === 'Shift') S.shk = true }, true); window.addEventListener('keyup', e => { if (e.key === 'Shift') S.shk = false }, true); window.addEventListener('blur', () => { S.shk = false });   // Shift = bod trasy bez přichycení na silnici
  window.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || $('mod').style.display === 'flex' || $('drv')) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return }
    if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); save(); return }
    if (k === ' ') { S.space = true; cv.style.cursor = 'grab'; e.preventDefault(); return }
    if (k === 'escape') { if (S.draw) cancelDraw(); else { S.sel = null; if (S.tool === 'race') { S.rs = null; S.rv = null; S.rapp = false } if (S.tool === 'sq') { S.qa = null; S.qv = null } panel(); draw() } return }
    if (k === 'enter') { if (S.draw && (S.draw.k === 'wat' || S.draw.k === 'wpoly')) finishWat(); else if (S.draw && S.draw.k === 'road') finishRoad(); else if (S.draw && S.draw.k === 'fen') finishFence(); else if (S.draw && S.draw.k === 'poly') finishPoly(); else if (S.draw && S.draw.k === 'race') finishRace(); else if (S.draw && S.draw.k === 'sqa') finishSq(); return }
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); if (S.tool === 'race') { if (S.draw && S.draw.k === 'race') { S.draw.P.pop(); if (!S.draw.P.length) S.draw = null; panel(); draw() } else if (S.rv != null) raceDelPt(); else raceDel(); return }
      if (S.tool === 'sq' && !(S.sel && S.sel.k === 'obj')) { if (S.draw && S.draw.k === 'sqa') { S.draw.P.pop(); if (!S.draw.P.length) S.draw = null; panel(); draw() } else if (S.qv != null) sqDelV(); else if (S.qa != null) sqDel(); return } delSel(); return }
    if (k === '3' && !e.ctrlKey && !e.metaKey) { set3D(); return }
    if (S.tool === 'ter' && (k === '[' || k === ']')) { S.brR = Math.max(4, Math.min(60, S.brR + (k === ']' ? 2 : -2))); panel(); draw(); return }
    const tm = { v: 'sel', r: 'road', b: 'bridge', h: 'house', o: 'obj', p: 'park', g: 'bld', f: 'fence', t: 'ter', w: 'wat', z: 'race', n: 'sq' }; if (tm[k] && !e.ctrlKey && !e.metaKey) setTool(tm[k]);
  });
  window.addEventListener('keyup', e => { if (e.key === ' ') { S.space = false; cv.style.cursor = 'crosshair' } });

  // ---------------------------------------------------------------- panel vpravo
  function setTool(t) { const ch = S.tool !== t; if ((t === 'race' || t === 'sq') && S.m3) set3D(false); if (t !== 'sq') { S.qa = null; S.qv = null } if (t !== 'race') { S.rs = null; S.rv = null; S.rapp = false; S.rent = false } S.tool = t; S.draw = null; S.snap = null; if (t !== 'sel') S.sel = null; document.querySelectorAll('.tl[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); panel(); if (S.ph && ch) setSheet(t === 'bridge' || t === 'sel' ? 'min' : 'mid'); draw() }
  const seg = (opts, cur, cb) => { const d = document.createElement('div'); d.className = 'seg'; for (const [v, t] of opts) { const b = document.createElement('button'); b.textContent = t; if (v === cur) b.className = 'on'; b.onclick = () => cb(v); d.appendChild(b) } return d };
  const row = (lab, el) => { const d = document.createElement('div'); d.className = 'row'; const l = document.createElement('label'); l.textContent = lab; d.appendChild(l); if (typeof el === 'string') { const s = document.createElement('div'); s.innerHTML = el; d.appendChild(s) } else d.appendChild(el); return d };
  const btn = (t, cb, cls) => { const b = document.createElement('button'); b.className = 'btn ' + (cls || ''); b.textContent = t; b.onclick = cb; b.style.marginTop = '8px'; return b };
  const swatch = (list, cur, cb) => { const d = document.createElement('div'); d.className = 'sw'; for (const c of list) { const i = document.createElement('i'); i.style.background = hexs(c); if (c === cur) i.className = 'on'; i.onclick = () => cb(c); d.appendChild(i) } return d };
  const h = (tag, txt, cls) => { const e = document.createElement(tag); if (txt != null) e.innerHTML = txt; if (cls) e.className = cls; return e };
  // posuvník s hodnotou; u prvku mapy se změna zapíše do historie až po puštění
  const rng = (lab, min, max, step, get, set, fmt, col, i) => { const w = h('div', null, 'rg'), r = h('input'), v = h('span', fmt(get())); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = get(); let c = null;
    r.oninput = () => { if (col && !c) c = modBegin(col, i); set(+r.value); v.textContent = fmt(+r.value); draw() }; r.onchange = () => { if (c) { commit([modEnd(c)]); c = null } panel(); draw() }; w.append(r, v); return row(lab, w) };
  const chk = (lab, val, cb) => { const c = h('input'); c.type = 'checkbox'; c.checked = !!val; c.onchange = () => cb(c.checked); return row(lab, c) };
  const m1 = v => (Math.round(v * 10) / 10).toLocaleString('cs-CZ') + ' m';
  const chg = (col, i, f) => { const c = modBegin(col, i); f(S.E[col][i]); commit([modEnd(c)]); panel(); draw() };
  function panel() { panelBody(); if (S.ph) sheetHead(); fabUpd() }
  // boční profil mostu: terén pod osou, paluba, náběhy, silnice pod mostem
  function bridgeProfile(b) { const c = h('canvas', null, 'bprof'), dp = Math.min(2, window.devicePixelRatio || 1); c.width = 560 * dp; c.height = 170 * dp;
    setTimeout(() => { const g = c.getContext('2d'), Wc = c.width, Hc = c.height, L = Math.hypot(b[2] - b[0], b[3] - b[1]) || 1, ux = (b[2] - b[0]) / L, uz = (b[3] - b[1]) / L, hh = b[4] || 0, r0 = hh > 0 ? (b[5] != null ? b[5] : MB.rampDef(hh)) : 0, r1 = hh > 0 ? (b[6] != null ? b[6] : MB.rampDef(hh)) : 0;
      const ta = -Math.max(12, r0 + 8), tb = L + Math.max(12, r1 + 8), N = 120, T = [], Y = [], R = [], at = t => [b[0] + ux * t, b[1] + uz * t];
      let Hm = -1e9; for (let t = 0; t <= L; t += Math.max(.5, L / 40))Hm = Math.max(Hm, S.hs(...at(t))); const yA = S.hs(b[0], b[1]), yB = S.hs(b[2], b[3]), yf0 = S.hs(...at(-r0)), yf1 = S.hs(...at(L + r1));
      const dy = t => hh > 0 ? Math.max(Hm + hh, yA + (yB - yA) * t / L) : yA + (yB - yA) * t / L;
      for (let k = 0; k <= N; k++) { const t = ta + (tb - ta) * k / N, y = S.hs(...at(t)); T.push(t); Y.push(y); let r = null; if (t >= 0 && t <= L) r = dy(t); else if (hh > 0 && t < 0 && t > -r0) r = yf0 + (dy(0) - yf0) * sm(1 + t / r0); else if (hh > 0 && t > L && t < L + r1) r = yf1 + (dy(L) - yf1) * sm(1 - (t - L) / r1); R.push(r) }
      let lo = Math.min(...Y), hi = Math.max(...Y, ...R.filter(v => v != null)) + 1; if (hi - lo < 8) { const m = (hi + lo) / 2; lo = m - 4; hi = m + 4 } lo -= 1.5;
      const X = t => (t - ta) / (tb - ta) * Wc, Yp = y => Hc - (y - lo) / (hi - lo) * (Hc - 44 * dp) - 8 * dp;
      g.fillStyle = '#10141a'; g.fillRect(0, 0, Wc, Hc); g.fillStyle = '#4b6b3a'; g.beginPath(); g.moveTo(0, Hc); T.forEach((t, k) => g.lineTo(X(t), Yp(Y[k]))); g.lineTo(Wc, Hc); g.fill();
      // silnice pod mostem
      for (const col of ['roads', 'farm']) S.E[col].forEach(r => { if (r === undefined) return; const P = dens(r); for (let j = 0; j < P.length - 1; j++) { const p = P[j], q = P[j + 1], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; if (Math.abs((dx * ux + dz * uz) / l) > .6) continue; const den = ux * dz - uz * dx; if (Math.abs(den) < 1e-6) continue;
        const t = ((p[0] - b[0]) * dz - (p[1] - b[1]) * dx) / den, s = ((p[0] - b[0]) * uz - (p[1] - b[1]) * ux) / den; if (s < 0 || s > 1 || t < ta || t > tb) continue; const hw = col === 'roads' ? MB.rhw(r) + (r.sw ? MB.rsw(r) : 0) : 2.4, y = S.hs(...at(t));
        g.fillStyle = col === 'roads' ? '#e8e4da' : '#b8956a'; g.fillRect(X(t - hw), Yp(y) - 3 * dp, X(t + hw) - X(t - hw), 6 * dp) } });
      g.strokeStyle = '#f2b632'; g.lineWidth = 5 * dp; g.beginPath(); let on = false; T.forEach((t, k) => { if (R[k] == null) { on = false; return } if (!on) { g.moveTo(X(t), Yp(R[k])); on = true } else g.lineTo(X(t), Yp(R[k])) }); g.stroke();
      g.fillStyle = 'rgba(169,165,156,.95)'; g.fillRect(X(0), Yp(dy(0)), X(L) - X(0), 8 * dp);
      g.fillStyle = '#9aa3ad'; g.font = (22 * dp) + 'px system-ui'; g.textAlign = 'left'; g.fillText((tb - ta).toFixed(0) + ' m', 10 * dp, 28 * dp);
      if (hh > 0) { const cl = dy(L / 2) - .9 - S.hs(...at(L / 2)); g.textAlign = 'right'; g.fillStyle = '#f2b632'; g.fillText('pod mostem ~' + cl.toFixed(1).replace('.', ',') + ' m', Wc - 10 * dp, 28 * dp) } }, 0);
    return c }
  function panelBody() {
    const P = $('side'); P.innerHTML = ''; if (!S.E) return; const s = S.sel, E = S.E, o = ent(s);
    if (o && s.k === 'road') { const r = o;
      P.append(h('h2', '🛣 Silnice'), row('Třída', seg([[1, '1. třída'], [2, 'Vedlejší'], [3, 'Ulička']], r.cls, v => chg('roads', s.i, r => { r.cls = v; if (v === 3) r.sw = false }))));
      const cb = h('input'); cb.type = 'checkbox'; cb.checked = r.sw && r.cls < 3; cb.disabled = r.cls === 3; cb.onchange = () => { const c = modBegin('roads', s.i); r.sw = cb.checked; commit([modEnd(c)]); draw() }; P.append(row('Chodníky', cb));
      const rhw = MB.rhw(r), rsw = MB.rsw(r); if (r.bv) P.append(row('Typ', r.bv.rb ? 'kruhový objezd' : 'bulvár se středním pásem ' + (2 * (r.bv.med || 0)).toFixed(1) + ' m')); P.append(row('Šířka', `${(2 * rhw).toFixed(1)} m${r.sw && rsw ? ' + chodníky 2 × ' + rsw + ' m' : ''}`), row('Délka', MB.len(dens(r)).toFixed(0) + ' m'), row('Body', String(r.S.length)));
      P.append(h('div', hx('Táhni čtvercové body, kruhový bod mezi nimi přidá nový. <kbd>Alt</kbd>+klik nebo <kbd>Delete</kbd> smaže vybraný bod. Konec silnice se přichytí na jinou silnici.', 'Táhni čtvercové body prstem, tažením kruhového bodu mezi nimi přidáš nový. Ťukni na bod a dole ho tlačítkem 🗑 Bod smažeš nebo ✂ silnici rozdělíš. Konec silnice se přichytí na jinou silnici.'), 'hint'));
      if (s.v != null && s.v > 0 && s.v < r.S.length - 1) P.append(btn('✂ Rozdělit silnici v bodě', () => splitRoadAt(s)));
      P.append(btn('🗑 Smazat silnici', () => delSel())); return }
    if (o && s.k === 'farm') { const r = o;
      const fo = MB.fo(r), so = (k, v) => { r.o = Object.assign({}, r.o, { [k]: v }); const q = MB.foSave(r.t, r.o); if (q) r.o = q; else delete r.o; delete r._d };
      const pc = v => Math.round(v * 100) + ' %', fm = v => v.toFixed(1).replace('.', ',') + ' m';
      P.append(h('h2', (r.t === 'm' ? '🟤 ' : '🌾 ') + (FARMN[r.t] || 'Polní cesta')), row('Druh', seg([['p', 'Polní'], ['o', 'Šotolina'], ['m', 'Bahenní']], r.t, v => chg('farm', s.i, r => { const w = r.o && r.o.w; r.t = v; if (r.o) { const q = MB.foSave(v, w != null ? { w } : null); if (q) r.o = q; else delete r.o } }))));
      P.append(rng('Šířka', 2.5, 8, .1, () => fo.w, v => so('w', v), fm, 'farm', s.i));
      if (r.t !== 'm') P.append(chk('Tráva uprostřed', fo.g, v => chg('farm', s.i, () => so('g', v ? 1 : 0))));
      if (r.t === 'm') P.append(row('Hloubka bláta', seg([[1, 'Mělké'], [2, 'Střední'], [3, 'Hluboké']], fo.d, v => chg('farm', s.i, () => so('d', v)))),
        h('div', ['', 'Mělké – projede každé auto, jen to hází bláto.', 'Střední – osobák se brodí pomalu, z místa se může zahrabat.', 'Hluboké – slabší auto zapadne, chce to terénní auto s náhonem 4×4.'][fo.d], 'hint'));
      P.append(rng('Vyjeté koleje', 0, 1, .05, () => fo.r, v => so('r', v), pc, 'farm', s.i), rng('Hrboly a výmoly', 0, 1, .05, () => fo.b, v => so('b', v), pc, 'farm', s.i), rng('Louže', 0, 1, .05, () => fo.l, v => so('l', v), pc, 'farm', s.i));
      P.append(row('Délka', MB.len(dens(r)).toFixed(0) + ' m'), row('Body', String(r.S.length)));
      P.append(h('div', hx('Body táhni myší, kruhový bod mezi nimi přidá nový, <kbd>Delete</kbd> smaže vybraný bod. Bahenní brod přidáš nástrojem ⛰ Terén → Brod.', 'Body táhni prstem, tažením kruhového bodu přidáš nový. Bahenní brod přidáš nástrojem ⛰ Terén → 🟤 Brod.'), 'hint'));
      if (s.v != null && s.v > 0 && s.v < r.S.length - 1) P.append(btn('✂ Rozdělit cestu v bodě', () => splitRoadAt(s)));
      P.append(btn('🗑 Smazat cestu', () => delSel())); return }
    if (o && s.k === 'house') { const b = o, wh = MB.wallOf(b, S.hs), fl = MB.floorsOf(b, S.hs), rt = b[1], rf = b[12] || {}, pitch = MB.roofPitch(b), rise = MB.roofRise(b), F = MB.frameOf(b[8] || MB.minRect(b[9]).box, 0);
      const ch = q => { const c = modBegin('houses', s.i); houseRebuild(s.i, q); commit([modEnd(c)]); panel(); draw() }, cur = () => S.E.houses[s.i];
      // posuvník domu: mění dům živě z původního stavu, do historie jde jako jedna změna
      const hr = (lab, min, max, step, get, apply, fmt) => { const w = h('div', null, 'rg'), r = h('input'), v = h('span', fmt(get())); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = get(); let c = null;
        r.oninput = () => { if (!c) c = modBegin('houses', s.i); houseRebuild(s.i, apply(+r.value, c.before)); v.textContent = fmt(+r.value); if (S.m3) S.m3.changed([{ col: 'houses' }]); draw() };
        r.onchange = () => { if (c) { commit([modEnd(c)]); c = null } panel(); draw() }; w.append(r, v); return row(lab, w) };
      const tr = (B, f) => { const G = MB.frameOf(B[8], 0), m = P => { const o = []; for (let q = 0; q < P.length; q += 2) { const dx = P[q] - G.O[0], dz = P[q + 1] - G.O[1], u = dx * G.ux + dz * G.uz, v = dx * G.vx + dz * G.vz, [u2, v2] = f(u, v); o.push(G.O[0] + G.ux * u2 + G.vx * v2, G.O[1] + G.uz * u2 + G.vz * v2) } return o };
        return { P: m(B[9]), holes: (B[10] || []).map(m) } };
      P.append(h('h2', (b[11] && MB.PRE[b[11]] ? MB.PRE[b[11]].ic + ' ' + MB.PRE[b[11]].n : '🏠 Dům')), row('Druh', seg([[5, 'Dům'], [6, 'Veřejná'], [7, 'Garáž / hala']], b[0], v => ch({ t: v }))));
      // výška
      P.append(h('h3', 'Výška'));
      const n = h('input'); n.type = 'number'; n.min = 1; n.max = 15; n.value = fl; n.onchange = () => ch({ floors: Math.max(1, Math.min(15, +n.value || 1)) });
      const dn = btn('−', () => ch({ floors: Math.max(1, fl - 1) })), upb = btn('+', () => ch({ floors: Math.min(15, fl + 1) })); dn.style.marginTop = upb.style.marginTop = '0'; const fw = h('div'); fw.style.display = 'flex'; fw.style.gap = '6px'; fw.append(dn, n, upb); P.append(row('Patra', fw));
      P.append(hr('Výška zdí', 2, 45, .1, () => Math.round(wh * 10) / 10, v => ({ wh: v }), m1));
      // střecha
      P.append(h('h3', 'Střecha'), row('Tvar', seg(MB.RTN.map((t, k) => [k, t]), rt, v => ch({ rt: v }))));
      if (rt) { P.append(hr('Sklon', 3, 70, 1, () => Math.round(pitch), (v, B) => ({ rf: Object.assign({}, B[12] || {}, { a: v }) }), v => v + '° · ' + m1(MB.roofRise(cur())).replace(' m', '') + ' m'));
        if (rt === 1 || rt === 3) P.append(row('Hřeben', seg([[0, 'Podél delší'], [1, 'Napříč']], rf.r ? 1 : 0, v => ch({ rf: Object.assign({}, rf, { r: v }) }))));
        if (rt === 3) P.append(btn('⇄ Sklon na druhou stranu', () => ch({ rf: Object.assign({}, rf, { f: rf.f ? 0 : 1 }) })));
        if (rf.a != null) P.append(btn('Sklon podle velikosti domu', () => { const q = Object.assign({}, rf); delete q.a; ch({ rf: q }) })) }
      P.append(row('Fasáda', swatch(MB.WALLC, b[5], v => ch({ wc: v }))), row('Barva', swatch(MB.ROOFC, b[6], v => ch({ rc: v }))));
      P.append(row('Celkem', `${m1(wh)} zdi + ${m1(rise)} střecha = <b>${m1(wh + rise)}</b>`));
      // fasáda a přízemí (stavby.js): okna, balkony, vchod, výloha s nápisem, obchod, vjezd do domu
      if (window.STAVBY) { const X = b[13] && typeof b[13] === 'object' ? b[13] : {}, setX = f => { const nx = Object.assign({}, X); f(nx); for (const k of Object.keys(nx)) if (nx[k] === 0 || nx[k] === '' || nx[k] == null) delete nx[k]; ch({ x: Object.keys(nx).length ? nx : null }) };
        const lay = hxLay(b), SCN = STAVBY.SC.map(c => parseInt(c.slice(1), 16));
        P.append(h('h3', 'Fasáda a přízemí'), row('Okna', seg(STAVBY.WIN.map((n, k) => [k, n]), X.w || 0, v => setX(x => { x.w = v }))), chk('Balkony', X.bal, v => setX(x => { x.bal = v ? 1 : 0 })), chk('Vchod se stříškou', X.en, v => setX(x => { x.en = v ? 1 : 0 })));
        P.append(row('Výloha', seg([[0, 'Bez'], [1, 'Výloha'], [2, 'Obchod']], X.sf || 0, v => setX(x => { x.sf = v }))));
        if (X.sf) { const inp = h('input'); inp.type = 'text'; inp.maxLength = 22; inp.value = X.st || ''; inp.placeholder = X.sf === 2 ? 'OBCHOD' : 'VÝLOHA'; inp.onchange = () => setX(x => { x.st = inp.value.trim() }); P.append(row('Nápis', inp), row('Barva', swatch(SCN, SCN[X.sc || 0], v => setX(x => { x.sc = SCN.indexOf(v) })))) }
        P.append(row('Vjezd do domu', seg([[0, 'Bez'], [1, '1 auto'], [2, '2 auta']], X.gd || 0, v => setX(x => { x.gd = v }))));
        if (X.gd) P.append(row('Vrata', swatch(STAVBY.DC, STAVBY.DC[X.dc || 0], v => setX(x => { x.dc = STAVBY.DC.indexOf(v) }))));
        if (lay && lay.why) P.append(h('div', '⚠ ' + lay.why, 'hint'));
        if (STAVBY.hxAny(X)) { const n = b[9].length >> 1, e0 = lay ? lay.e : 0; P.append(row('Stěna', `${e0 + 1}. z ${n}${Number.isInteger(X.e) && X.e >= 0 ? '' : ' (k silnici)'}`), btn('↻ Výloha a vjezd na další stěnu', () => setX(x => { x.e = (e0 + 1) % n })));
          P.append(h('div', 'Výloha, vchod a vjezd jsou na stěně označené oranžovou čarou. Do vjezdu se ve hře dá vjet, vrata se otevřou, když přijedeš.', 'hint')) } }

      // tvar a natočení
      P.append(h('h3', 'Tvar a natočení'));
      const sh = h('div', null, 'seg'); for (const [k, t] of [['rect', '▭ Obdélník'], ['L', 'L'], ['T', 'T'], ['U', 'U']]) { const bb = h('button', t); bb.onclick = () => { const q = { P: MB.shapePts(b[8], k), holes: [] }; if (k !== 'rect' && (rt === 1 || rt === 3 || rt === 4)) q.rt = 2; ch(q); if (q.rt === 2) toast('Tvar ' + k + ': střecha je valbová, sedlová, pultová a stanová jdou jen na obdélník.', 3500) }; sh.appendChild(bb) } P.append(row('Půdorys', sh));
      P.append(hr('Délka', 3, 150, .5, () => Math.round(F.L * 2) / 2, (v, B) => { const G = MB.frameOf(B[8], 0), k = v / G.L; return tr(B, (u, w) => [u * k, w]) }, m1),
        hr('Šířka', 3, 80, .5, () => Math.round(F.Wd * 2) / 2, (v, B) => { const G = MB.frameOf(B[8], 0), k = v / G.Wd; return tr(B, (u, w) => [u, w * k]) }, m1),
        hr('Natočení', -180, 180, 1, () => Math.round(Math.atan2(F.uz, F.ux) * 180 / Math.PI), (v, B) => { const G = MB.frameOf(B[8], 0), a = v * Math.PI / 180 - Math.atan2(G.uz, G.ux); return { P: rotPts(B[9], G.O, a), holes: (B[10] || []).map(hl => rotPts(hl, G.O, a)) } }, v => v + '°'));
      P.append(row('Plocha', Math.abs(MB.area(b[9])).toFixed(0) + ' m² · rohů ' + (b[9].length / 2)));
      if (b[11] && MB.PRE[b[11]]) P.append(row('Doplňky', MB.PRE[b[11]].d), btn('Bez doplňků (obyčejný dům)', () => ch({ pre: null })));
      P.append(h('div', S.m3 ? hx('Ve 3D táhni oranžové úchyty ↕: na fasádě mění výšku zdí, na střeše sklon. Čtverce jsou rohy, kroužky uprostřed stěn přidají roh, <kbd>Alt</kbd>+klik roh smaže. Dům táhni pro přesun, tyrkysový kroužek ho otočí.', 'Ve 3D táhni prstem oranžové úchyty ↕: na fasádě mění výšku zdí, na střeše sklon. Čtverce jsou rohy, kroužek uprostřed stěny přidá roh. Dům táhni pro přesun, tyrkysový kroužek ho otočí.')
        : hx('Táhni dům pro přesun, kruhový úchyt nad domem ho otočí, čtverce jsou rohy a kroužky uprostřed stěn přidají roh. <kbd>Alt</kbd>+klik na roh ho smaže. Ve 🧊 3D jde výška zdí a sklon střechy táhnout úchyty.', 'Vybraný dům táhni prstem, kruhový úchyt nad ním ho otočí, čtverce jsou rohy, kroužek uprostřed stěny přidá roh. Ťukni na roh a 🗑 Roh ho smaže. Ve 🧊 3D jde výška a sklon střechy táhnout úchyty.'), 'hint'), btn('⧉ Kopie domu', () => dupSel()), (S.m3 ? '' : btn('🧊 Upravit ve 3D', () => open3D(selCenter(s)))), btn('🗑 Smazat dům', () => delSel())); return }
    if (o && s.k === 'obj') { const ch = f => { const c = modBegin('objs', s.i); f(o); commit([modEnd(c)]); draw() };
      P.append(h('h2', (OBJI[o[0]] || '') + ' ' + (MB.OBJ[o[0]] ? MB.OBJ[o[0]].n : o[0])));
      const sel = h('select'); for (const k in MB.OBJ) { const op = h('option', OBJI[k] + ' ' + MB.OBJ[k].n); op.value = k; if (k === o[0]) op.selected = true; sel.appendChild(op) } sel.onchange = () => { ch(o => o[0] = sel.value); panel() }; P.append(row('Druh', sel));
      P.append(rng('Otočení', -180, 180, 1, () => Math.round((o[3] || 0) * 180 / Math.PI), v => o[3] = v * Math.PI / 180, v => v + '°', 'objs', s.i), rng('Velikost', 50, 200, 1, () => Math.round((o[4] || 1) * 100), v => o[4] = v / 100, v => v + ' %', 'objs', s.i));
      P.append(h('div', hx('Táhni objekt pro přesun, kruhový úchyt ho otočí.', 'Vybraný objekt táhni prstem, kruhový úchyt ho otočí.'), 'hint')); if (S.tool === 'obj') P.append(btn('🌳 Postavit jiný objekt', () => { S.sel = null; panel(); if (S.ph) setSheet('mid'); draw() })); if (S.tool === 'sq') P.append(btn('🏛 Zpět k prvkům náměstí', () => { S.sel = null; panel(); if (S.ph) setSheet('mid'); draw() })); P.append(btn('⧉ Kopie objektu', () => dupSel()), btn('🗑 Smazat objekt', () => delSel())); return }
    if (o && s.k === 'mbr') { const b = o, L = Math.hypot(b[2] - b[0], b[3] - b[1]), hh = b[4] || 0;
      P.append(h('h2', '🌉 Most' + (hh > 0 ? ' · nadjezd' : '')), row('Délka', L.toFixed(0) + ' m'));
      P.append(rng('Výška paluby', 0, 15, .5, () => hh, v => { b[4] = v }, v => v ? m1(v) : 'rovně', 'mbr', s.i), h('div', hh > 0 ? 'Výška paluby nad nejvyšším terénem pod mostem.' : '0 = silnice vede po mostě rovně mezi konci.', 'hint'));
      if (hh > 0) { const d0 = MB.rampDef(hh); P.append(rng('Náběh začátek', 5, 150, 1, () => b[5] != null ? b[5] : d0, v => { b[5] = v }, v => v + ' m', 'mbr', s.i), rng('Náběh konec', 5, 150, 1, () => b[6] != null ? b[6] : d0, v => { b[6] = v }, v => v + ' m', 'mbr', s.i));
        if (b[5] != null || b[6] != null) P.append(btn('Náběhy podle výšky (' + d0 + ' m)', () => chg('mbr', s.i, b => { b[5] = b[6] = null }))) }
      P.append(row('Styl', seg(MB.BRS.map((n, k) => [k, n]), b[7] || 0, v => chg('mbr', s.i, b => { b[7] = v }))));
      P.append(h('h3', 'Profil'), bridgeProfile(b), h('div', hh > 0 ? 'Paluba vede vodorovně ve zvolené výšce nad nejvyšším terénem pod mostem, náběhy (oranžově) plynule klesají po silnici na terén. Silnice pod mostem napříč zůstane dole a pilíře se jí vyhnou.' : 'Silnice vede po mostě rovně z jednoho konce na druhý (přes údolí, potok). Pro nadjezd nad jinou silnicí nastav výšku paluby.', 'hint'));
      if (S.noRoad.includes(s.i)) P.append(h('div', '⚠ Po tomhle mostě při posledním uložení nevedla žádná silnice. Konce mostu přetáhni na osu silnice.', 'hint warnt'));
      P.append(h('div', S.m3 ? (S.ph ? 'Ve 3D táhni prstem oranžový úchyt ↕ nad mostem (výška paluby), ◆ na koncích náběhů (jejich délka) a čtverce na koncích mostu.' : 'Ve 3D táhni oranžový úchyt ↕ nad mostem nahoru a dolů (výška paluby), ◆ na koncích náběhů (jejich délka) a čtverce na koncích mostu (přichytí se na silnici).') : hx('Konce mostu jdou táhnout (přichytí se na silnici). Ve 🧊 3D jde táhnout i výška paluby a náběhy.', 'Konce mostu táhni prstem (přichytí se na silnici). Ve 🧊 3D jde táhnout i výška paluby a náběhy.'), 'hint'), S.m3 ? '' : btn('🧊 Upravit ve 3D', () => open3D(selCenter(s))), btn('🗑 Smazat most', () => delSel())); return }
    if (o && s.k === 'bld' && window.STAVBY) { const b = o, k = b[5], K = STAVBY.K[k] || { n: k, ic: '', d: '' }, q = STAVBY.opt(k, b[6]), SCN = STAVBY.SC.map(c => parseInt(c.slice(1), 16));
      const cb = f => chg('bld', s.i, b => { b[6] = Object.assign({}, b[6] || {}); f(b[6]); STAVBY.fit(b) });
      P.append(h('h2', K.ic + ' ' + K.n), h('div', K.d, 'hint'));
      if (k === 'gar' || k === 'rgar' || k === 'carp') P.append(row(k === 'rgar' ? 'Garáží' : 'Aut', seg((k === 'gar' ? [1, 2, 3] : k === 'carp' ? [1, 2, 3, 4] : [2, 3, 4, 5, 6, 8, 10, 12]).map(n => [n, String(n)]), q.n, v => cb(o => { o.n = v }))));
      if (k === 'gar') P.append(row('Střecha', seg([[0, 'Plochá'], [1, 'Sedlová']], q.r, v => cb(o => { o.r = v }))), row('Zdi', swatch(STAVBY.WC, STAVBY.WC[q.wc], v => cb(o => { o.wc = STAVBY.WC.indexOf(v) }))));
      if (k === 'gar' || k === 'rgar') P.append(row('Vrata', swatch(STAVBY.DC, STAVBY.DC[q.dc], v => cb(o => { o.dc = STAVBY.DC.indexOf(v) }))));
      if (k === 'rgar') P.append(chk('Každá vrata jinou barvou', q.mix, v => cb(o => { o.mix = v ? 1 : 0 })));
      if (k === 'carp') P.append(row('Střecha', seg([[0, 'Plochá'], [1, 'Pultová']], q.r, v => cb(o => { o.r = v }))), row('Materiál', seg(STAVBY.CM.map((n, i) => [i, n]), q.m, v => cb(o => { o.m = v }))));
      if (k === 'ga') P.append(row('Patra', seg([2, 3, 4, 5, 6].map(n => [n, String(n)]), q.f, v => cb(o => { o.f = v }))), h('div', 'Počet pater nad přízemím. Nejvyšší patro je otevřená střecha.', 'hint'));
      if (k === 'ga' || k === 'shop') { const mn = k === 'ga' ? [48, 96, 24, 48] : [30, 70, 18, 36]; P.append(rng('Délka', mn[0], mn[1], 1, () => b[3], v => { b[3] = v; STAVBY.fit(b) }, v => v + ' m', 'bld', s.i), rng('Šířka', mn[2], mn[3], 1, () => b[4], v => { b[4] = v; STAVBY.fit(b) }, v => v + ' m', 'bld', s.i)) }
      if (k === 'fuel') P.append(row('Stojany', seg([[1, '2'], [2, '4'], [3, '6']], q.n, v => cb(o => { o.n = v }))));
      if (k === 'heli') { P.append(row('Umístění', seg([[0, 'Na zemi'], [1, 'Na střeše budovy']], q.st, v => cb(o => { o.st = v }))));
        if (q.st) P.append(row('Patra budovy', seg([1, 2, 3, 4, 5, 6, 8].map(n => [n, String(n)]), q.f, v => cb(o => { o.f = v }))), h('div', 'Heliport stojí na ploché střeše budovy (' + (q.f * 3.4 + .6).toFixed(1).replace('.', ',') + ' m vysoké) se zábradlím, schodištěm a světly na rozích.', 'hint'));
        P.append(row('Vrtulník', seg(STAVBY.HK.map((n, i) => [i, n]), q.hk, v => cb(o => { o.hk = v }))), h('div', q.hk ? 'Vrtulník stojí na heliportu. Admin k němu přijede autem a nastoupí (F), létat může jen admin.' : 'Plocha s H, žlutým kruhem a zelenými světly. Přistát na ní může každý vrtulník.', 'hint'));
        P.append(rng('Velikost', q.st ? 20 : 12, q.st ? 34 : 30, 1, () => b[3], v => { b[3] = b[4] = v; STAVBY.fit(b) }, v => v + ' m', 'bld', s.i)) }
      if (k === 'shop' || k === 'fuel' || k === 'ga') { const inp = h('input'); inp.type = 'text'; inp.maxLength = k === 'fuel' ? 14 : 18; inp.value = q.nm; inp.onchange = () => cb(o => { o.nm = inp.value.trim() }); P.append(row('Nápis', inp)) }
      if (k === 'shop' || k === 'fuel') P.append(row('Barva', swatch(SCN, SCN[q.sc], v => cb(o => { o.sc = SCN.indexOf(v) }))));
      P.append(rng('Otočení', -180, 180, 1, () => Math.round(b[2] * 180 / Math.PI), v => { b[2] = v * Math.PI / 180 }, v => v + '°', 'bld', s.i), row('Rozměry', b[3].toFixed(1).replace('.', ',') + ' × ' + b[4].toFixed(1).replace('.', ',') + ' m'));
      P.append(h('div', hx('Táhni stavbu pro přesun, kruhový úchyt ji otočí. Tyrkysová čárka ukazuje vjezd (přední stranu). Ve hře je terén pod stavbou a před ní srovnaný do roviny.', 'Stavbu táhni prstem, kruhový úchyt ji otočí. Tyrkysová čárka ukazuje vjezd. Ve hře je terén pod stavbou srovnaný do roviny.'), 'hint'));
      P.append(btn('⧉ Kopie stavby', () => dupSel()), btn('🗑 Smazat stavbu', () => delSel())); return }
    if (o && s.k === 'park') { const p = o, lay = MB.parkLay(p);
      P.append(h('h2', '🅿 Parkoviště'), row('Stání', seg(MB.PARKM.map((n, k) => [k, n.replace(' stání', '')]), p[5] || 0, v => chg('park', s.i, p => { p[5] = v }))));
      P.append(rng('Délka', 8, 140, 1, () => p[3], v => p[3] = v, v => v + ' m', 'park', s.i), rng('Šířka', 6, 70, 1, () => p[4], v => p[4] = v, v => v + ' m', 'park', s.i), rng('Otočení', -180, 180, 1, () => Math.round(p[2] * 180 / Math.PI), v => p[2] = v * Math.PI / 180, v => v + '°', 'park', s.i));
      P.append(chk('Lampy', p[6], v => chg('park', s.i, p => { p[6] = v ? 1 : 0 })), row('Kapacita', '<b>' + lay.stalls.length + '</b> aut · ' + Math.round(p[3] * p[4]) + ' m²'));
      P.append(h('div', hx('Táhni parkoviště pro přesun, kruhový úchyt ho otočí. Ve hře je asfaltové, srovnané do roviny a navazuje na výšku silnice vedle.', 'Parkoviště táhni prstem, kruhový úchyt ho otočí. Ve hře je asfaltové, srovnané do roviny a navazuje na silnici vedle.'), 'hint'), btn('⧉ Kopie parkoviště', () => dupSel()), (S.m3 ? '' : btn('🧊 Upravit ve 3D', () => open3D(selCenter(s)))), btn('🗑 Smazat parkoviště', () => delSel())); return }
    if (o && s.k === 'fen') { const f = o, st = MB.FEN[f[0]] || MB.FEN[0], cl = f[2].length >= 6 && Math.hypot(f[2][0] - f[2][f[2].length - 2], f[2][1] - f[2][f[2].length - 1]) < .3;
      P.append(h('h2', '🚧 ' + st.n));
      const g = h('div', null, 'pal'); MB.FEN.forEach((q, k) => { const b = h('button', `<i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${q.col};margin-right:6px"></i>${q.n}`); if (k === f[0]) b.className = 'on'; b.onclick = () => chg('fen', s.i, f => { f[0] = k; f[1] = MB.FEN[k].h }); g.appendChild(b) }); P.append(g);
      P.append(rng('Výška', .5, 4, .05, () => f[1] || st.h, v => f[1] = v, m1, 'fen', s.i), row('Délka', Math.round(MB.len(Array.from({ length: f[2].length >> 1 }, (_, q) => [f[2][2 * q], f[2][2 * q + 1]]))) + ' m'));
      if (!cl && f[2].length >= 6) P.append(btn('⭕ Uzavřít plot dokola', () => chg('fen', s.i, f => { f[2].push(f[2][0], f[2][1]) })));
      P.append(h('div', hx('Body táhni, kruhový bod mezi nimi přidá nový, <kbd>Alt</kbd>+klik nebo <kbd>Delete</kbd> bod smaže. Kde plot kříží silnici nebo cestu, zůstane ve hře průjezd.', 'Body táhni prstem, tažením kruhového bodu přidáš nový. Kde plot kříží silnici nebo cestu, zůstane ve hře průjezd.'), 'hint'), btn('🗑 Smazat plot', () => delSel())); return }
    if (o && s.k === 'wat') { const w = o, T = MB.WAT[w.t] || MB.WAT.r, i = s.i, leg = !!(w.P0 || w.leg);
      // posuvník vody: živě mění tvar, koryto se přepočítá po puštění
      const wr = (lab, min, max, step, get, set, fmt) => { const g = h('div', null, 'rg'), r = h('input'), v = h('span', fmt(get())); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = get(); let c = null;
        r.oninput = () => { const ww = S.E.wat[i]; if (!c) { c = modBegin('wat', i); MB.watTouch(ww) } set(+r.value, ww); WD.delete(ww); v.textContent = fmt(+r.value); draw() };
        r.onchange = () => { if (c) { const cc = c; c = null; busy('Hloubím koryto…'); setTimeout(() => { watCommit(cc); busy(null) }, 20) } }; g.append(r, v); return row(lab, g) };
      const act = f => { const c = modBegin('wat', i); MB.watTouch(S.E.wat[i]); f(S.E.wat[i]); watCommit(c) };
      P.append(h('h2', T.ic + ' ' + (w.n ? esc(w.n) + ' · ' + T.n.toLowerCase() : T.n)));
      if (w.t !== 'l') { const W0 = w.P0 ? w.P0.hw : w.W, avg = W0.reduce((a, b) => a + b, 0) / W0.length, L = w.P0 ? w.P0.lv : w.L;
        P.append(row('Druh', seg([['r', '🌊 Řeka'], ['p', '💧 Potok']], w.t, v => act(x => { x.t = v }))));
        P.append(wr('Šířka toku', 1, 40, .5, () => Math.round(avg * 4) / 2, (v, x) => { const k = v / 2 / (avg || 1); x.W = x.W.map(q => Math.max(.4, Math.round(q * k * 10) / 10)) }, m1));
        if (s.v != null && w.W && w.W[s.v] != null) P.append(wr('Šířka v bodě ' + (s.v + 1), 1, 40, .5, () => Math.round(w.W[s.v] * 4) / 2, (v, x) => { x.W[s.v] = v / 2 }, m1));
        P.append(wr('Hloubka', .3, 5, .1, () => w.d != null ? w.d : T.d, (v, x) => { x.d = v }, m1));
        P.append(row('Délka', Math.round(MB.watLen(w)).toLocaleString('cs-CZ') + ' m')); if (L && L.length) P.append(row('Hladina', L[0].toFixed(1).replace('.', ',') + ' → ' + L[L.length - 1].toFixed(1).replace('.', ',') + ' m n. m.'));
        P.append(btn('⇄ Otočit směr toku', () => act(x => { x.S.reverse(); x.W.reverse(); x.L = null })));
        P.append(h('div', hx('Šipky ukazují směr proudu (hladina po proudu jen klesá). Táhni čtvercové body, kruhový bod mezi nimi přidá nový, <kbd>Alt</kbd>+klik nebo <kbd>Delete</kbd> smaže vybraný bod. Konec toku se přichytí na jinou řeku (soutok). Kde tok kříží silnici, udělá se při uložení most.', 'Šipky ukazují směr proudu. Body táhni prstem, tažením kruhového bodu přidáš nový. Konec toku se přichytí na jinou řeku. Kde tok kříží silnici, udělá se při uložení most.'), 'hint'));
      } else { const A = Math.abs(MB.area(w.S.flat())), lv = w.lv != null ? w.lv : 0;
        P.append(row('Plocha', Math.round(A).toLocaleString('cs-CZ') + ' m²'), wr('Hloubka', .5, 8, .1, () => w.d != null ? w.d : T.d, (v, x) => { x.d = v }, m1));
        P.append(chk('Hladina ručně', w.man, v => act(x => { x.man = v; if (!v) x.lv = null })));
        if (w.man) P.append(wr('Hladina', Math.floor(lv - 4), Math.ceil(lv + 2), .1, () => lv, (v, x) => { x.lv = v }, v => v.toFixed(1).replace('.', ',') + ' m n. m.')); else if (w.lv != null) P.append(row('Hladina', lv.toFixed(1).replace('.', ',') + ' m n. m. (podle nejnižšího břehu)'));
        P.append(h('div', hx('Táhni rohy, kruhový bod mezi nimi přidá nový roh, <kbd>Delete</kbd> smaže vybraný roh. Vybraný rybník přesuneš tažením.', 'Rohy táhni prstem, tažením kruhového bodu přidáš roh. Vybraný rybník posuneš tažením.'), 'hint')) }
      if (leg) P.append(h('div', 'Původní ' + (w.t === 'l' ? 'rybník má' : 'koryto Stěnavy má') + ' dno vyryté přímo v terénu. Po první úpravě se tvar koryta spočítá znovu; když vodu posuneš jinam, staré koryto zasyp nástrojem ⛰ Terén.', 'hint'));
      P.append(btn('🗑 Smazat ' + (w.t === 'l' ? 'rybník' : w.t === 'p' ? 'potok' : 'řeku'), () => delSel())); return }
    if (o && s.k === 'ford') { const f = o;
      P.append(h('h2', '🟤 Bahenní brod'), rng('Délka', 6, 60, 1, () => f[3], v => f[3] = v, v => v + ' m', 'ford', s.i), rng('Šířka', 4, 40, 1, () => f[4], v => f[4] = v, v => v + ' m', 'ford', s.i), rng('Hloubka', .2, 1.4, .05, () => f[5], v => f[5] = v, v => m1(v) + (v > 1 ? ' (jen pro offroad)' : ''), 'ford', s.i), rng('Otočení', -180, 180, 1, () => Math.round(f[2] * 180 / Math.PI), v => f[2] = v * Math.PI / 180, v => v + '°', 'ford', s.i));
      P.append(h('div', 'Kaluž s měkkým blátem a kalnou vodou. Polní cesta se v brodu přeruší, auto tu zapadá a cáká. Táhni brod pro přesun, kruhový úchyt ho otočí.', 'hint'), (S.m3 ? '' : btn('🧊 Upravit ve 3D', () => open3D(selCenter(s)))), btn('🗑 Smazat brod', () => delSel())); return }
    // nástroje
    const t = S.tool;
    if (t === 'road') { P.append(h('h2', '🛣 Nová silnice / cesta'), row('Druh', seg([[1, '1. třída'], [2, 'Vedlejší'], [3, 'Ulička'], ['p', 'Polní cesta'], ['o', 'Šotolina'], ['m', 'Bahenní cesta']], S.rcls, v => { S.rcls = v; panel() })));
      if (typeof S.rcls === 'number') { const cb = h('input'); cb.type = 'checkbox'; cb.checked = S.rsw && S.rcls < 3; cb.disabled = S.rcls === 3; cb.onchange = () => { S.rsw = cb.checked }; P.append(row('Chodníky', cb)) }
      P.append(h('div', hx('Klikáním přidávej body, dvojklik nebo <kbd>Enter</kbd> cestu dokončí, <kbd>Esc</kbd> zruší. Body se přichytí na osu nebo konec jiné silnice (tyrkysový kroužek) a vznikne křižovatka. Křižovatka vznikne i tam, kde cesta jinou silnici přejde (pod vyvýšeným mostem ne). Úsek nakreslený po existující cestě (třeba po mostě) se nezdvojí, nová cesta se na ni napojí. Rohy se samy zaoblí. Přes řeku vznikne most sám.', 'Ťukáním přidávej body, dole ✓ Hotovo cestu dokončí, ↶ Bod vrátí poslední bod, ✕ zruší. Body se přichytí na osu nebo konec jiné silnice (tyrkysový kroužek) a vznikne křižovatka, stejně jako tam, kde cesta jinou silnici přejde. Úsek po existující cestě (třeba po mostě) se nezdvojí, nová cesta se na ni napojí. Rohy se samy zaoblí, přes řeku vznikne most sám. Mapu posouváš tažením jedním prstem, přibližuješ dvěma.'), 'hint'));
      P.append(h('h3', 'Druhy'), h('div', [1, 2, 3].map(k => `<div class="row"><i style="display:inline-block;width:28px;height:10px;border-radius:3px;background:${MB.CLS[k].col}"></i> ${MB.CLS[k].name} – ${(2 * MB.CLS[k].hw).toFixed(1)} m${MB.CLS[k].sw ? ', chodníky ' + MB.CLS[k].sw + ' m' : ''}</div>`).join('') + `<div class="row"><i style="display:inline-block;width:28px;height:10px;border-radius:3px;background:${FARMC.p}"></i> Polní cesta (hlína) – 4 m</div><div class="row"><i style="display:inline-block;width:28px;height:10px;border-radius:3px;background:${FARMC.o}"></i> Šotolinová cesta – 4,8 m</div><div class="row"><i style="display:inline-block;width:28px;height:10px;border-radius:3px;background:${FARMC.m}"></i> Bahenní cesta – 5 m, hloubka bláta mělké / střední / hluboké</div><div class="row" style="color:var(--mu)">Šířku, vyjeté koleje, trávu uprostřed, hrboly, louže a hloubku bláta nastavíš u každé cesty zvlášť po kliknutí na ni.</div>`, 'hint')); return }
    if (t === 'bridge') { P.append(h('h2', '🌉 Most'), h('div', (S.ph ? 'Ťukni' : 'Klikni') + ' na začátek mostu a pak na konec – nejlépe na osu silnice (přichytí se). Když po ose mostu ještě nevede silnice, doplní se. Když most přechází jinou silnici, udělá se z něj nadjezd (paluba 6,5 m nad terénem, náběhy z obou stran). Výšku, náběhy a styl pak upravíš v panelu mostu.<br><br>Přes řeku Stěnavu vznikají mosty samy.', 'hint')); return }
    if (t === 'house') { P.append(h('h2', '🏠 Nový dům'));
      const g = h('div', null, 'pal'); for (const k in MB.PRE) { const q = MB.PRE[k], b = h('button', `${q.ic} ${q.n}<small style="display:block;color:var(--mu);font-size:11.5px">${q.L} × ${q.W} m · ${q.d}</small>`); if (S.hmode === k) b.className = 'on'; b.onclick = () => { S.hmode = k; S.draw = null; panel() }; g.appendChild(b) }
      for (const [k, n] of [['rect', '▭ Vlastní obdélník'], ['poly', '⬠ Vlastní tvar']]) { const b = h('button', n); if (S.hmode === k) b.className = 'on'; b.onclick = () => { S.hmode = k; S.draw = null; panel() }; g.appendChild(b) } P.append(g);
      if (S.hmode === 'rect' || S.hmode === 'poly') { const n = h('input'); n.type = 'number'; n.min = 1; n.max = 12; n.value = S.hfl; n.onchange = () => S.hfl = Math.max(1, Math.min(12, +n.value || 1)); P.append(row('Patra', n), row('Střecha', seg([[0, 'Plochá'], [1, 'Sedlová'], [2, 'Valbová']], S.hrt, v => { S.hrt = v; panel() }))) }
      P.append(h('div', MB.PRE[S.hmode] ? (S.ph ? 'Ťukni' : 'Klikni') + ' do mapy a dům se postaví – natočený podle nejbližší silnice a odsazený od ní. Pak ho táhni na místo, kruhový úchyt ho otočí.' : S.hmode === 'rect' ? hx('Natáhni obdélník tažením. Pak ho nástrojem Výběr otočíš a upravíš.', 'Natáhni obdélník tažením prstu (mapu tu posouváš dvěma prsty). Pak ho nástrojem Výběr otočíš a upravíš.') : hx('Klikáním přidávej rohy, dvojklik nebo <kbd>Enter</kbd> dům uzavře.', 'Ťukáním přidávej rohy, dole ✓ Hotovo dům uzavře.'), 'hint')); return }
    if (t === 'race') { racePanel(P); return }
    if (t === 'sq') { sqPanel(P); return }
    if (t === 'obj') { P.append(h('h2', '🌳 Objekty')); const g = h('div', null, 'pal'); for (const k in MB.OBJ) { const b = h('button', OBJI[k] + ' ' + MB.OBJ[k].n); if (k === S.otype) b.className = 'on'; b.onclick = () => { S.otype = k; panel() }; g.appendChild(b) } P.append(g);
      P.append(rng('Velikost', 50, 200, 1, () => S.osize * 100, v => S.osize = v / 100, v => v + ' %'), h('div', (S.ph ? 'Ťukni' : 'Klikni') + ' do mapy a objekt se postaví. Stromy na silnici hra vynechá. Otočení nastavíš po výběru.', 'hint')); return }
    if (t === 'bld' && window.STAVBY) { P.append(h('h2', '🏗 Nová stavba')); const g = h('div', null, 'pal');
      for (const k of STAVBY.ORDER) { const K = STAVBY.K[k], b = h('button', `${K.ic} ${K.n}<small style="display:block;color:var(--mu);font-size:11.5px">${K.d}</small>`); if ((S.bk || 'gar') === k) b.className = 'on'; b.onclick = () => { S.bk = k; panel() }; g.appendChild(b) }
      P.append(g, h('div', (S.ph ? 'Ťukni' : 'Klikni') + ' do mapy vedle silnice: stavba se natočí vjezdem k silnici. Počet aut, patra, nápis, barvy a otočení pak upravíš v panelu. Ve hře je terén pod stavbou srovnaný do roviny a do garáží, garážového domu i supermarketu se dá vjet autem.', 'hint')); return }
    if (t === 'park') { P.append(h('h2', '🅿 Nové parkoviště'), row('Stání', seg(MB.PARKM.map((n, k) => [k, n.replace(' stání', '')]), S.pmode, v => { S.pmode = v; panel() })), chk('Lampy', S.plamp, v => { S.plamp = v }));
      P.append(h('div', (S.ph ? 'Ťukni' : 'Klikni') + ' do mapy vedle silnice: parkoviště 32 × 22 m se natočí podle silnice. Velikost, stání a otočení pak upravíš v panelu. Ve hře je asfaltové s bílými čarami, terén pod ním se srovná do roviny.', 'hint')); return }
    if (t === 'fence') { P.append(h('h2', '🚧 Nový plot'));
      const g = h('div', null, 'pal'); MB.FEN.forEach((q, k) => { const b = h('button', `<i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${q.col};margin-right:6px"></i>${q.n}`); if (k === S.fst) b.className = 'on'; b.onclick = () => { S.fst = k; S.fh = null; panel() }; g.appendChild(b) }); P.append(g);
      P.append(rng('Výška', .5, 4, .05, () => S.fh != null ? S.fh : MB.FEN[S.fst].h, v => S.fh = v, m1));
      P.append(h('div', hx('Klikáním přidávej body plotu, dvojklik nebo <kbd>Enter</kbd> ho dokončí. Klik na první bod plot uzavře dokola. Kde plot kříží silnici nebo cestu, nechá ve hře průjezd.', 'Ťukáním přidávej body plotu, ✓ Hotovo ho dokončí. Ťuknutí na první bod plot uzavře dokola. Kde plot kříží silnici nebo cestu, nechá ve hře průjezd.'), 'hint')); return }
    if (t === 'wat') { const T = MB.WAT[S.wt] || MB.WAT.r, d = S.draw, pl = S.wt === 'l';
      P.append(h('h2', '💧 Voda'), row('Druh', seg([['r', '🌊 Řeka'], ['p', '💧 Potok'], ['l', '🏞 Rybník']], S.wt, v => { S.wt = v; S.wW = null; S.wD = null; S.draw = null; panel(); draw() })));
      if (!pl) P.append(rng('Šířka', 1, 40, .5, () => Math.round(wNew() * 4) / 2, v => { S.wW = v / 2 }, m1));
      P.append(rng('Hloubka', pl ? .5 : .3, pl ? 8 : 5, .1, () => S.wD != null ? S.wD : T.d, v => { S.wD = v }, m1));
      P.append(h('div', pl ? hx('Klikej rohy rybníka nebo jezera. Klik na první roh nebo dvojklik ho uzavře. Hladina se nastaví podle nejnižšího místa na břehu a dno se vyhloubí.', 'Ťukej rohy rybníka. Ťuknutí na první roh nebo ✓ Hotovo ho uzavře. Hladina se nastaví podle nejnižšího místa na břehu.')
        : hx('Klikej body toku od pramene po proudu (když začneš u ústí, směr se otočí sám). Dvojklik nebo <kbd>Enter</kbd> dokončí. Konec se přichytí na jinou řeku. Koryto se vyhloubí do terénu, hladina po proudu klesá.', 'Ťukej body toku od pramene po proudu, ✓ Hotovo dokončí. Konec se přichytí na jinou řeku. Koryto se vyhloubí do terénu.'), 'hint'));
      if (d && (d.k === 'wat' || d.k === 'wpoly')) { const f = h('div'); f.style.display = 'flex'; f.style.gap = '6px'; f.append(btn('✓ Hotovo', finishWat, 'pri'), btn('✕ Zrušit', cancelDraw)); P.append(f) }
      P.append(h('div', 'Na mapě je ' + S.E.wat.filter(w => w.t !== 'l').length + ' toků a ' + S.E.wat.filter(w => w.t === 'l').length + ' rybníků. Existující vodu upravíš nástrojem 🖱 Výběr.', 'hint')); return }
    if (t === 'ter') { P.append(h('h2', '⛰ Terén'), seg(TMODE, S.tmode, v => { S.tmode = v; panel(); draw() }));
      if (S.tmode === 'paint') { const g = h('div', null, 'pal'); MB.PNT.forEach((q, k) => { if (!q) return; const b = h('button', `<i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${q.col};margin-right:6px"></i>${q.n}`); if (k === S.pval) b.className = 'on'; b.onclick = () => { S.pval = k; panel(); draw() }; g.appendChild(b) });
        const er = h('button', '🧽 Guma (původní povrch)'); if (S.pval === 0) er.className = 'on'; er.onclick = () => { S.pval = 0; panel() }; g.appendChild(er); P.append(h('h3', 'Povrch'), g) }
      if (S.tmode !== 'ford') { P.append(rng('Štětec', 4, 60, 1, () => S.brR, v => S.brR = v, v => '⌀ ' + 2 * v + ' m')); if (S.tmode !== 'paint') P.append(rng('Síla', 10, 100, 5, () => Math.round(S.brK * 100), v => S.brK = v / 100, v => v + ' %')) }
      const HT2 = { up: 'Tahem zvedáš terén (víc tahů = víc).', down: 'Tahem snižuješ terén.', flat: 'Srovná terén na výšku místa, kde tah začneš – plocha pro stavbu nebo parkoviště.', smooth: 'Uhladí hrboly a ostré hrany.', paint: 'Tahem maluješ povrch: mění barvu terénu i jízdu (šotolina klouže, bahno je měkké a auto v něm zapadá).', ford: (S.ph ? 'Ťukni' : 'Klikni') + ' na polní cestu nebo do terénu a vznikne bahenní brod (kaluž s blátem). Natočí se podle cesty, rozměry a hloubku upravíš v panelu.' };
      P.append(h('div', HT2[S.tmode] + (S.tmode !== 'ford' ? hx(' Mapu posouváš mezerníkem + tažením nebo pravým tlačítkem, <kbd>[</kbd> <kbd>]</kbd> mění velikost štětce.', ' Mapu tu posouváš a přibližuješ dvěma prsty.') : '') + ' Domy na upraveném terénu se samy posadí. Výšky silnic se přepočítají při uložení.', 'hint')); return }
    // výběr bez vybraného prvku
    P.append(h('h2', '🖱 Výběr'), h('div', hx('Klikni na silnici, cestu, dům, most, parkoviště, plot, brod, řeku, rybník nebo objekt a uprav ho vpravo. ' + (S.m3 ? 'Tažení po zemi posouvá pohled, pravé tlačítko otáčí a naklání, kolečko přibližuje k ukazateli, <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> nebo šipky jedou pohledem, <kbd>Q</kbd> <kbd>E</kbd> otáčí. Když dojedeš dál, okolí se samo dostaví.' : 'Tažení prázdné mapy ji posouvá, kolečko přibližuje (na dotyku dva prsty). <kbd>Mezerník</kbd> + tažení posouvá i nad prvky.') + '<br><br>Zkratky: <kbd>V</kbd> výběr · <kbd>R</kbd> silnice · <kbd>B</kbd> most · <kbd>H</kbd> dům · <kbd>O</kbd> objekt · <kbd>P</kbd> parkoviště · <kbd>F</kbd> plot · <kbd>T</kbd> terén · <kbd>W</kbd> voda · <kbd>3</kbd> 2D / 3D · <kbd>Delete</kbd> smazat · <kbd>Ctrl+Z</kbd> zpět · <kbd>Ctrl+S</kbd> uložit', 'Ťukni na silnici, cestu, dům, most, parkoviště, plot, brod nebo objekt a uprav ho v tomhle panelu. ' + (S.m3 ? 'Ve 3D tažením jedním prstem posouváš pohled, dvěma prsty přibližuješ, otáčíš (otočením prstů) a nakláníš (oběma prsty nahoru a dolů). Vybraný dům, objekt, parkoviště nebo brod přetáhneš prstem.' : 'Tažením jedním prstem posouváš mapu, dvěma prsty přibližuješ. Vybraný dům, objekt, parkoviště nebo brod pak přetáhneš prstem. 🧊 nahoře přepne na úpravy ve 3D.')), 'hint'));
    P.append(h('h3', 'Vrstvy')); const lay = h('div', null, 'lay'); for (const [k, n] of LAYN) { const l = h('label'), c = h('input'); c.type = 'checkbox'; c.checked = !!S.lay[k]; c.onchange = () => { S.lay[k] = c.checked ? 1 : 0; draw() }; l.append(c, document.createTextNode(n)); lay.appendChild(l) } P.append(lay);
    P.append(h('h3', 'Jak se změny dostanou do hry'), h('div', S.ph ? '💾 <b>Uložit</b> spočítá výšky silnic, mosty a zúžení u domů a uloží rozpracovanou mapu na server. 🚗 nahoře tě pustí jezdit po mapě i s neuloženými změnami (start z místa, kam se díváš). V menu ⋯: 🌍 <b>Zveřejnit</b> udělá z konceptu mapu pro všechny hráče, 🕘 <b>Verze</b> vrátí dřívější mapu.' : '💾 <b>Uložit koncept</b> spočítá výšky silnic, mosty a zúžení u domů a uloží rozpracovanou mapu na server. 🚗 <b>Projet se</b> spustí jízdu po celé mapě i s neuloženými změnami, start z místa, kam se díváš (jen pro tebe). 🌍 <b>Zveřejnit</b> udělá z konceptu mapu pro všechny hráče, předchozí verze jde vrátit v 🕘 Verze.', 'hint'));
  }

  // ---------------------------------------------------------------- uložení, zveřejnění, verze
  async function save(quiet) {
    if (!S.E) return false; busy('Počítám výšky silnic, mosty a zúžení u domů…'); await tick();
    let st; try { S.E._rte = rtLegs; st = MB.build(S.D, S.E) } catch (e) { busy(null); toast('Výpočet selhal: ' + e.message, 6000); console.error(e); return false }
    S.conf = st.conflicts.map(c => ({ x: c.x, z: c.z, ri: c.ri, k: c.k })); S.ci = -1; S.noRoad = st.noRoad || []; S.bver = S.ever;
    busy('Ukládám koncept…');
    try { const r = await api('/api/map/broumov/draft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(S.D) }); const j = await r.json().catch(() => ({}));
      busy(null); if (!r.ok) { if (r.status === 403) { await askKey('Admin klíč nesedí. Zadej ho znovu.'); return save(quiet) } toast('Uložení selhalo: ' + (j.msg || r.status), 6000); return false }
      S.D.savedAt = j.at; S.src = 'koncept'; S.dirty = false; status(); panel(); draw(); if (!quiet) toast(`Koncept uložen · silnic ${st.roads}, mostů ${st.bridges}, zúžení u domů ${st.conflicts.length}${S.noRoad.length ? ' · ⚠ mostů bez silnice ' + S.noRoad.length : ''} · výpočet ${(st.ms / 1000).toFixed(1)} s`, 5000); return true }
    catch (e) { busy(null); toast('Uložení selhalo: ' + e.message, 6000); return false }
  }
  function modal(html) { const m = $('mod'); if (!html) { m.style.display = 'none'; return } $('modBox').innerHTML = html; m.style.display = 'flex' }
  $('mod').addEventListener('pointerdown', e => { if (e.target.id === 'mod' && S.key) modal(null) });
  $('bSave').onclick = () => save();
  $('bUndo').onclick = undo; $('bRedo').onclick = redo;
  // hra s konceptem: okno se otevře hned (jinak ho telefon zablokuje), adresa se nastaví po uložení
  async function tryGame() { let w = null; try { w = window.open('', '_blank') } catch (e) { }
    if (S.dirty || S.src !== 'koncept') { if (!(await save(true))) { try { if (w) w.close() } catch (e) { } return } }
    if (w && !w.closed) w.location.href = '/?mapdraft=1'; else location.href = '/?mapdraft=1' }
  function pubAsk() { modal(`<h2>🌍 Zveřejnit mapu?</h2><div class="hint">Koncept se stane mapou Broumova pro všechny hráče (projeví se při dalším načtení lobby). Současná zveřejněná mapa se uloží do Verzí a jde ji vrátit.</div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn" id="pNo">Zrušit</button><button class="btn warn" id="pYes">Zveřejnit</button></div>`);
    $('pNo').onclick = () => modal(null); $('pYes').onclick = async () => { modal(null); if (S.dirty || S.src !== 'koncept') { if (!(await save(true))) return } busy('Zveřejňuji…'); const r = await api('/api/map/broumov/publish', { method: 'POST' }); busy(null); const j = await r.json().catch(() => ({})); toast(r.ok ? 'Mapa zveřejněná. Hráči ji dostanou při dalším načtení Broumova.' : 'Zveřejnění selhalo: ' + (j.msg || r.status), 5000) } }
  async function verDlg() { const r = await api('/api/map/broumov/versions'); const j = await r.json().catch(() => ({})); const f = t => t ? new Date(t).toLocaleString('cs-CZ') : '–';
    modal(`<h2>🕘 Verze mapy</h2><div class="hint">Zveřejněná: <b>${j.pub ? f(j.pub.at) : 'žádná (hra používá původní mapu)'}</b><br>Koncept: <b>${j.draft ? f(j.draft.at) : 'žádný'}</b></div><h3 style="font-size:12px;color:var(--mu);margin:14px 0 4px">DŘÍVE ZVEŘEJNĚNÉ</h3>
      ${(j.versions || []).map(v => `<div class="vl"><span>${f(v.at)} · ${(v.size / 1e6).toFixed(1)} MB</span><button class="btn" data-v="${v.id}">Obnovit</button></div>`).join('') || '<div class="hint">Zatím žádné.</div>'}
      <div class="vl"><span>Původní mapa ze hry</span><button class="btn" data-v="orig">Obnovit</button></div><div style="text-align:right;margin-top:12px"><button class="btn" id="vClose">Zavřít</button></div>`);
    $('vClose').onclick = () => modal(null);
    $('modBox').querySelectorAll('[data-v]').forEach(b => b.onclick = async () => { if (S.dirty && !confirm('Neuložené změny se ztratí. Pokračovat?')) return; busy('Obnovuji…'); await api('/api/map/broumov/revert', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: b.dataset.v }) }); busy(null); modal(null); await load(); toast('Verze obnovená (zveřejněná i koncept).') }) }
  function fitAll() { if (S.m3) { set3D(false).then(fitAll); return } S.v.cx = 0; S.v.cz = 0; S.v.k = Math.min(W / 3600, H / 2700); draw() }
  // hledání ulice / místa
  function findPlace() { const D = S.D, L = [], seen = new Set(), add = (n, p, t) => { const k = n + '|' + t + '|' + Math.round(p[0] / 150) + ',' + Math.round(p[1] / 150); if (seen.has(k)) return; seen.add(k); L.push([n, p, t]) };
    for (const q of D.st || []) add(q[0], q[1], 'ulice'); for (const q of D.poi || []) add(q[0], q[1], 'místo'); for (const q of D.game || []) add(q[0], q[1], 've hře'); if (D.air) add('Letiště', [D.air.x - 200, D.air.z], 've hře');
    L.sort((a, b) => a[0].localeCompare(b[0], 'cs'));
    modal(`<h2>🔍 Najít ulici nebo místo</h2><input id="fIn" placeholder="např. Spořilovská, náměstí, Race Hub…" autocomplete="off" enterkeyhint="search"><div class="fres" id="fRes"></div><div style="text-align:right;margin-top:10px"><button class="btn" id="fClose">Zavřít</button></div>`);
    const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const go = l => { S.v.cx = l[1][0]; S.v.cz = l[1][1]; S.v.k = Math.max(S.v.k, 2.2); modal(null); if (S.ph) ensureVisible(l[1][0], l[1][1]); draw(); toast('📍 ' + l[0]) };
    const show = () => { const q = norm($('fIn').value.trim()), R = L.filter(l => !q || norm(l[0]).includes(q)).slice(0, 80);
      $('fRes').innerHTML = R.map(l => `<button data-i="${L.indexOf(l)}">${esc(l[0])}<small>${l[2]}</small></button>`).join('') || '<div class="hint" style="padding:10px 0">Nic nenalezeno.</div>';
      $('fRes').querySelectorAll('button').forEach(b => b.onclick = () => go(L[+b.dataset.i])) };
    $('fIn').oninput = show; $('fIn').onkeydown = e => { if (e.key === 'Enter') { const b = $('fRes').querySelector('button'); if (b) b.click() } }; $('fClose').onclick = () => modal(null); show(); if (!S.ph) setTimeout(() => $('fIn').focus(), 50) }
  const LAYN = [['bg', 'Podklad (barvy terénu)'], ['relief', 'Reliéf terénu (stínování)'], ['paint', 'Namalovaný povrch'], ['roads', 'Silnice a polní cesty'], ['houses', 'Domy'], ['park', 'Parkoviště'], ['bld', 'Stavby (garáže, obchody, …)'], ['fence', 'Ploty'], ['objs', 'Objekty'], ['trees', 'Stromy'], ['river', 'Voda (řeky, potoky, rybníky)'], ['labels', 'Popisky'], ['sites', 'Herní místa (nezastavovat)']];
  function layersDlg() { modal(`<h2>🗂 Vrstvy mapy</h2><div class="lay" id="lyL"></div><div style="text-align:right;margin-top:10px"><button class="btn" id="lyC">Hotovo</button></div>`);
    const box = $('lyL'); for (const [k, n] of LAYN) { const l = h('label'), c = h('input'); c.type = 'checkbox'; c.checked = !!S.lay[k]; c.onchange = () => { S.lay[k] = c.checked ? 1 : 0; draw() }; l.append(c, document.createTextNode(n)); box.appendChild(l) } $('lyC').onclick = () => { modal(null); panel() } }
  function helpDlg() { modal(`<h2>❓ Ovládání na telefonu</h2><div class="hint" style="font-size:14px;line-height:1.55">
    <b>Mapa:</b> tažení jedním prstem posouvá, dvěma prsty přibližuješ a posouváš. 🔍 najde ulici nebo místo, 🧊 ukáže okolí ve 3D, ⋯ → ⤢ ukáže celou mapu.<br>
    <b>Výběr:</b> ťukni na prvek. Vlastnosti jsou v panelu dole – zvětšíš ho tažením nebo ťuknutím na horní okraj. Vybraný dům, objekt, parkoviště nebo brod přetáhneš prstem, kruhový úchyt ho otočí.<br>
    <b>Silnice a polní cesty:</b> nástroj 🛣, ťukáním přidávej body, ✓ Hotovo dokončí. Body vybrané silnice táhni prstem.<br>
    <b>Most:</b> nástroj 🌉, ťukni na začátek a konec. Nad jinou silnicí vznikne nadjezd s náběhy; výšku, náběhy a styl nastavíš v panelu.<br>
    <b>Dům:</b> nástroj 🏠 – předloha (činžák, dvougenerační dům, domek) se postaví ťuknutím, vlastní obdélník natáhni prstem.<br>
    <b>Parkoviště:</b> nástroj 🅿, ťukni vedle silnice. <b>Plot:</b> nástroj 🚧, ťukáním body plotu.<br>
    <b>Terén:</b> nástroj ⛰ – jedním prstem kreslíš štětcem (zvednout, snížit, srovnat, vyhladit, povrch), mapu tu posouváš dvěma prsty. Brod přidáš ťuknutím.<br>
    <b>Zpět / znovu:</b> ↶ ↷ nahoře. <b>Uložit</b> spočítá výšky a mosty a uloží koncept; v ⋯ je Vyzkoušet ve hře, Zveřejnit a Verze.</div>
    <div style="text-align:right;margin-top:12px"><button class="btn" id="hC">Rozumím</button></div>`); $('hC').onclick = () => modal(null) }
  function menu() { modal(`<h2>🗺 Editor mapy Broumova</h2><div class="mlist">
    <button data-a="drv"><i>🚗</i><span>Projet se po mapě<small>Jízda po celé mapě i s neuloženými změnami, start ${S.m3 ? 'z místa 3D pohledu' : 'ze středu mapy'}</small></span></button>
    <button data-a="v3"><i>${S.m3 ? '🗺' : '🧊'}</i><span>${S.m3 ? 'Zpět na mapu shora' : 'Upravovat ve 3D'}<small>${S.m3 ? 'Přepnout na 2D' : 'Stejné nástroje v prostoru, okolí se staví podle toho, kam se díváš'}</small></span></button>
    <button data-a="try"><i>🏁</i><span>Otevřít hru s konceptem<small>Uloží koncept a otevře hru v nové kartě (jen pro tebe)</small></span></button>
    <button data-a="pub"><i>🌍</i><span>Zveřejnit<small>Koncept se stane mapou pro všechny hráče</small></span></button>
    <button data-a="ver"><i>🕘</i><span>Verze<small>Vrátit dřívější zveřejněnou nebo původní mapu</small></span></button>
    <button data-a="find"><i>🔍</i><span>Najít ulici nebo místo</span></button>
    <button data-a="lay"><i>🗂</i><span>Vrstvy mapy<small>Podklad, reliéf, domy, silnice, ploty, objekty…</small></span></button>
    <button data-a="fit"><i>⤢</i><span>Celá mapa</span></button>
    ${S.conf.length ? `<button data-a="cf"><i>⚠</i><span>Zúžení u domů (${S.conf.length})<small>Ukázat další místo, kde se silnice u domu zužuje</small></span></button>` : ''}
    <button data-a="help"><i>❓</i><span>Ovládání</span></button>
    <button data-a="game"><i>🏁</i><span>Zpět do hry${S.dirty ? '<small>Neuložené změny se ztratí – nejdřív Uložit</small>' : ''}</span></button></div>
    <div style="text-align:right;margin-top:8px"><button class="btn" id="mC">Zavřít</button></div>`);
    $('mC').onclick = () => modal(null);
    const A = { try: tryGame, drv: drive, v3: () => set3D(), pub: pubAsk, ver: verDlg, find: findPlace, lay: layersDlg, fit: fitAll, cf: cfNext, help: helpDlg, game: () => { location.href = '/' } };
    $('modBox').querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (!['pub', 'ver', 'find', 'lay', 'help'].includes(a)) modal(null); A[a]() }) }
  // ---------------------------------------------------------------- 3D: přepínač 2D / 3D (map3d.js, three.js se načte až teď)
  const loadJS = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s) });
  async function need3D() { if (!window.THREE) { busy('Načítám 3D…'); try { await loadJS('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js') } catch (e) { await loadJS('lib/three.min.js') } }
    if (!window.MAP3D) await loadJS('map3d.js?v=' + (window.HOF_VERSION || Date.now())); busy(null) }
  async function set3D(on) { if (!S.E || S.m3busy) return; on = on == null ? !S.m3 : !!on; if (on === !!S.m3) return; S.m3busy = true;
    try { if (on) { await need3D(); S.draw = null; S.snap = null; await window.MAP3D.enter(S, { toast, busy, tick }); if (S.sel) { const c = selCenter(S.sel); if (c) S.m3.look(c[0], c[1]) } toast(S.ph ? '🧊 3D: tažením prstem posouváš, dvěma prsty přibližuješ, otáčíš a nakláníš.' : '🧊 3D: tažením po zemi posouváš, pravým tlačítkem otáčíš a nakláníš, WASD jedeš pohledem.', 4500) }
      else { window.MAP3D.exit(); resize() } }
    catch (e) { busy(null); console.error(e); toast('3D se nepodařilo zapnout: ' + (e.message || e), 6000); try { if (S.m3) window.MAP3D.exit() } catch (er) { } }
    S.m3busy = false; b3dUpd(); panel(); draw() }
  function b3dUpd() { const b = $('b3d'); if (!b) return; b.innerHTML = S.m3 ? '🗺<span class="tx"> 2D</span>' : '🧊<span class="tx"> 3D</span>'; b.title = S.m3 ? 'Zpět na mapu shora (3)' : 'Upravovat ve 3D (3)'; b.classList.toggle('on', !!S.m3) }
  const open3D = c => set3D(true).then(() => { if (c && S.m3) S.m3.look(c[0], c[1]) });
  // ---------------------------------------------------------------- jízda po mapě přímo z editoru (hra v okně, s neuloženými změnami)
  async function drive(ri) { if (!S.E || $('drv')) return; const rc = typeof ri === 'number' && S.E.races[ri] ? S.E.races[ri] : null;
    let x, z, fx, fz; if (rc) { x = rc.P[0][0]; z = rc.P[0][1]; const Q = rtLegs(rc)[0].P; let q = Q[Q.length - 1]; for (const p of Q) if (Math.hypot(p[0] - x, p[1] - z) > 8) { q = p; break } const L = Math.hypot(q[0] - x, q[1] - z) || 1; fx = (q[0] - x) / L; fz = (q[1] - z) / L }   // směr startu podle trasy po silnici else if (S.m3) ({ x, z, fx, fz } = S.m3.pose()); else { const c = (S.sel && selCenter(S.sel)) || [S.v.cx, S.v.cz]; x = c[0]; z = c[1]; fx = 0; fz = -1 }
    // start na nejbližší silnici (do 30 m) v pravém pruhu, ve směru pohledu
    const nr = rc ? null : nearRoad(x, z, 30); if (nr) { let tx = nr.tx, tz = nr.tz; if (tx * fx + tz * fz < 0) { tx = -tx; tz = -tz } fx = tx; fz = tz; const o = nr.col === 'roads' ? Math.max(0, nr.hw - (nr.hw > 3 ? 3.2 : 1.6)) * .55 + .9 : 0; x = nr.px - fz * o; z = nr.pz + fx * o }
    busy('Připravuji mapu pro jízdu…'); await tick();
    let st; try { S.E._rte = rtLegs; st = MB.build(S.D, S.E) } catch (e) { busy(null); toast('Výpočet selhal: ' + e.message, 6000); console.error(e); return }
    S.conf = st.conflicts.map(c => ({ x: c.x, z: c.z, ri: c.ri, k: c.k })); S.ci = -1; S.noRoad = st.noRoad || []; S.bver = S.ever;
    let D2; try { D2 = structuredClone(S.D) } catch (e) { D2 = JSON.parse(JSON.stringify(S.D)) }
    busy(null); if (S.m3) S.m3.suspend();
    const o = document.createElement('div'); o.id = 'drv'; o.innerHTML = `<iframe allow="autoplay; fullscreen; gamepad" title="Jízda po mapě"></iframe><div class="dl" id="drvL">🚗 Stavím Broumov pro jízdu…<small>Mapa z editoru i s neuloženými změnami · jen pro tebe</small></div><button class="btn pri" id="drvX">✕ Zpět do editoru</button>`;
    document.body.appendChild(o); document.body.classList.add('drv');
    const fr = o.querySelector('iframe'), yaw = Math.atan2(-fz, fx);
    window.MAPED_DRIVE = { D: D2, ready: () => { const l = $('drvL'); if (l) l.remove(); try { fr.focus(); fr.contentWindow.focus() } catch (e) { } }, close: () => setTimeout(driveEnd, 0) };
    $('drvX').onclick = driveEnd; fr.onload = () => { const l = $('drvL'); if (l && fr.src !== 'about:blank') l.style.opacity = '0' };
    fr.src = '/?mapdraft=local&drive=' + x.toFixed(1) + ',' + z.toFixed(1) + ',' + yaw.toFixed(4) + (rc ? '&msr=u:' + encodeURIComponent(MB.racesOut([rc])[0].id) : '') + '&v=' + encodeURIComponent(window.HOF_VERSION || '');
  }
  function driveEnd() { const o = $('drv'); if (!o) return; const fr = o.querySelector('iframe'); let p = null;
    try { const w = fr.contentWindow; if (w && w.EDDRV) p = w.EDDRV.pose() } catch (e) { }
    try { fr.src = 'about:blank' } catch (e) { } o.remove(); document.body.classList.remove('drv'); delete window.MAPED_DRIVE;
    if (p && isFinite(p.x) && isFinite(p.z)) { S.v.cx = p.x; S.v.cz = p.z; const fl = Math.hypot(p.fx, p.fz) || 1; if (S.m3) S.m3.resume(p.x, p.z, Math.atan2(-p.fx / fl, -p.fz / fl)); else draw(); toast('Zpátky v editoru na místě, kde jsi zastavil.', 2600) }
    else { if (S.m3) S.m3.resume(); draw() } }
  $('bTry').onclick = drive; $('bPub').onclick = pubAsk; $('bVer').onclick = verDlg; $('bFind').onclick = findPlace; $('bMore').onclick = menu; $('cfChip').onclick = cfNext; $('b3d').onclick = () => set3D();
  $('bFit').onclick = fitAll;
  document.querySelectorAll('.tl[data-t]').forEach(b => b.onclick = () => setTool(b.dataset.t));
  { const N = { sel: 'Výběr', road: 'Silnice', bridge: 'Most', house: 'Dům', obj: 'Objekt', park: 'Parking', bld: 'Stavby', fence: 'Plot', ter: 'Terén', wat: 'Voda', race: 'Závody' }; document.querySelectorAll('.tl[data-t]').forEach(b => { const s = document.createElement('small'); s.textContent = N[b.dataset.t]; b.appendChild(s) }); const f = document.createElement('small'); f.textContent = 'Celá'; $('bFit').appendChild(f) }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = '' } });
  window.MAPED = S; S.api = { newSq, finishSq, sqAct, sqPDown, sqDel, sqTop, newRace, finishRace, raceAct, racePick, rtLegs, rtSnap, rtG, racePDown, setTool, toolAct, panel, draw, save, open3D, set3D, drive, driveEnd, undo, redo, strokeBegin, strokeTo, strokeEnd, pick,   // pro 3D a testy
    pDown, pMove, pUp, revertDrag, cancelDraw, dbl: onDbl, ent, dens, rotHandle, modBegin, modEnd, commit, toast, delSel, houseSet, houseRebuild };

  (async () => {
    resize(); try { S.key = localStorage.getItem('hof.adminkey') || '' } catch (e) { }
    if (!S.key || !(await checkKey(S.key))) await askKey();
    await load();
  })();
})();
