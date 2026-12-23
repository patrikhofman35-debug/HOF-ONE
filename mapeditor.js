// HOF-ONE – editor mapy Broumova (/mapa, jen admin). Silnice ve 3 třídách, mosty, domy, objekty; koncept → zveřejnění do hry.
(function () {
  'use strict';
  const MB = window.MAPB, $ = id => document.getElementById(id), cv = $('cv'), ctx = cv.getContext('2d');
  const S = { D: null, E: null, hs: null, img: null, key: '', dirty: false, src: '', v: { cx: -300, cz: -50, k: .35 }, tool: 'sel', sel: null, hist: [], fut: [], conf: [], ci: -1,
    rcls: 2, rsw: true, otype: 'lamp', osize: 1, hmode: 'rect', hfl: 2, hrt: 2, draw: null, drag: null, snap: null, mouse: null,
    lay: { bg: 1, houses: 1, roads: 1, objs: 1, trees: 1, river: 1, labels: 1, sites: 1 }, ph: false, sh: 'min', tp: false };
  const OBJI = { tree: '🌳', pine: '🌲', bush: '🌿', lamp: '💡', bench: '🪑', bin: '🗑', stop: '🚏', sign: '🚫', hydrant: '🧯', cone: '🔶', barrier: '🚧', car: '🚗', container: '📦', statue: '🗿' };
  const HT = { 5: 'Rodinný / bytový dům', 6: 'Veřejná budova', 7: 'Garáž / hala' }, HCOL = { 5: '#d8c6a6', 6: '#cfa3a0', 7: '#9aa2ac' };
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
  const dens = r => r._d || (r._d = MB.densify(r.S, 2));
  const setDirty = () => { S.dirty = true; status() };

  // ---------------------------------------------------------------- historie (zpět / znovu)
  const clone = (col, a) => a == null ? null : col === 'roads' ? Object.assign({ cls: a.cls, sw: a.sw, z19: a.z19, S: a.S.map(p => p.slice()) }, a.bv ? { bv: JSON.parse(JSON.stringify(a.bv)) } : {}) : JSON.parse(JSON.stringify(a));
  function commit(ch) { if (!ch.length) return; S.hist.push(ch); if (S.hist.length > 80) S.hist.shift(); S.fut = []; setDirty() }
  function applyCh(ch, dir) {
    const L = dir < 0 ? ch.slice().reverse() : ch;
    for (const c of L) { const A = S.E[c.col];
      if (c.op === 'mod') A[c.i] = clone(c.col, dir < 0 ? c.before : c.after);
      else if (c.op === 'add') { if (dir < 0) A.splice(c.i, 1); else A.splice(c.i, 0, clone(c.col, c.after)) }
      else if (c.op === 'del') { if (dir < 0) A.splice(c.i, 0, clone(c.col, c.before)); else A.splice(c.i, 1) } }
  }
  function undo() { const ch = S.hist.pop(); if (!ch) return; applyCh(ch, -1); S.fut.push(ch); S.sel = null; setDirty(); panel(); draw() }
  function redo() { const ch = S.fut.pop(); if (!ch) return; applyCh(ch, 1); S.hist.push(ch); S.sel = null; setDirty(); panel(); draw() }
  const modBegin = (col, i) => ({ col, i, op: 'mod', before: clone(col, S.E[col][i]) });
  const modEnd = c => { c.after = clone(c.col, S.E[c.col][c.i]); return c };
  function addEnt(col, val) { S.E[col].push(val); const i = S.E[col].length - 1; commit([{ col, i, op: 'add', after: clone(col, val) }]); return i }
  function delEnt(col, i) { const b = clone(col, S.E[col][i]); S.E[col].splice(i, 1); commit([{ col, i, op: 'del', before: b }]) }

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
    S.D = d; S.hs = MB.terrain(d); S.E = MB.toEdit(d); S.hist = []; S.fut = []; S.sel = null; S.dirty = false; S.conf = [];
    if (!S.img) await new Promise(res => { const im = new Image(); im.onload = () => { S.img = im; res() }; im.onerror = res; im.src = 'maps/broumov-ground.jpg' });
    busy(null); status(); panel(); draw();
  }
  function status() {
    const E = S.E; if (!E) return;
    $('st').textContent = 'Zdroj: ' + S.src + (S.dirty ? ' · neuložené změny' : ' · uloženo') + (S.D && S.D.savedAt ? ' · ' + new Date(S.D.savedAt).toLocaleString('cs-CZ') : '');
    const c = [1, 2, 3].map(k => E.roads.filter(r => r.cls === k).length);
    $('bcnt').innerHTML = `silnice <b>${E.roads.length}</b> (1. tř. ${c[0]} · vedlejší ${c[1]} · uličky ${c[2]}) · domy <b>${E.houses.length}</b> · objekty <b>${E.objs.length}</b> · mosty ručně <b>${E.mbr.length}</b>`;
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
  function selCenter(s) { const E = S.E; if (!s) return null;
    if (s.k === 'road' && E.roads[s.i]) { const P = dens(E.roads[s.i]); return P[P.length >> 1] }
    if (s.k === 'house' && E.houses[s.i]) return cent(E.houses[s.i][9]);
    if (s.k === 'obj' && E.objs[s.i]) return [E.objs[s.i][1], E.objs[s.i][2]];
    if (s.k === 'mbr' && E.mbr[s.i]) { const b = E.mbr[s.i]; return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] } return null }
  // vybraný prvek nesmí zůstat pod panelem
  function ensureVisible(x, z) { if (!S.ph) return; const [sx, sy] = w2s(x, z);
    if (!isLand()) { const visB = H - Math.max(0, sheetPx(S.sh) - 56); if (sy < 36 || sy > visB - 90) S.v.cz = z - (visB * .42 - H / 2) / S.v.k; if (sx < 24 || sx > W - 24) S.v.cx = x }
    else { const visR = W - (S.sh === 'min' ? 0 : $('side').offsetWidth); if (sx < 24 || sx > visR - 36) S.v.cx = x - (visR / 2 - W / 2) / S.v.k; if (sy < 24 || sy > H - 24 || (S.sh === 'min' && sy < 70 && sx > W - $('side').offsetWidth)) S.v.cz = z } draw() }
  function selChanged(prev, p) { if (!S.ph) return; const same = prev && p && prev.k === p.k && prev.i === p.i; if (same) return;
    if (p) { if (S.sh === 'min') setSheet('mid'); const c = selCenter(p); if (c) ensureVisible(c[0], c[1]) } else setSheet('min') }
  function splitRoadAt(s) { const E = S.E, r = E.roads[s.i]; if (!r || s.v == null || s.v <= 0 || s.v >= r.S.length - 1) return; const a = r.S.slice(0, s.v + 1), b = r.S.slice(s.v), c = modBegin('roads', s.i); r.S = a; r._d = null; const ch = [modEnd(c)]; E.roads.push(Object.assign({ cls: r.cls, sw: r.sw, z19: r.z19, S: b }, r.bv ? { bv: JSON.parse(JSON.stringify(r.bv)) } : {})); ch.push({ col: 'roads', i: E.roads.length - 1, op: 'add', after: clone('roads', E.roads[E.roads.length - 1]) }); commit(ch); S.sel = { k: 'road', i: s.i }; panel(); draw(); toast('Silnice rozdělená na dvě.') }
  function dupSel() { const s = S.sel, E = S.E; if (!s) return;
    if (s.k === 'house' && E.houses[s.i]) { const b = E.houses[s.i], o = 8, i = addEnt('houses', MB.house(S.hs, movePts(b[9], o, o), { t: b[0], rt: b[1], floors: MB.floorsOf(b, S.hs), wc: b[5], rc: b[6], holes: (b[10] || []).map(h => movePts(h, o, o)) })); S.sel = { k: 'house', i }; panel(); draw(); toast('Kopie domu je o 8 m vedle – přetáhni ji na místo.') }
    else if (s.k === 'obj' && E.objs[s.i]) { const q = E.objs[s.i].slice(); q[1] += 4; const i = addEnt('objs', q); S.sel = { k: 'obj', i }; panel(); draw() } }
  function fabUpd() { const f = $('fab'); if (!S.ph || !S.E) { f.classList.remove('on'); f._sig = ''; return }
    const d = S.draw, s = S.sel, E = S.E, L = [];
    if (d && d.k === 'road') L.push(['↶ Bod', () => { d.P.pop(); draw() }, '', !d.P.length], ['✕ Zrušit', cancelDraw, 'bad'], ['✓ Hotovo', finishRoad, 'pri', d.P.length < 2]);
    else if (d && d.k === 'poly') L.push(['↶ Roh', () => { d.P.pop(); draw() }, '', !d.P.length], ['✕ Zrušit', cancelDraw, 'bad'], ['✓ Hotovo', finishPoly, 'pri', d.P.length < 3]);
    else if (d && d.k === 'bridge') L.push(['✕ Zrušit most', cancelDraw, 'bad']);
    else if (s && s.k === 'road' && E.roads[s.i] && s.v != null) { const n = E.roads[s.i].S.length; L.push(['🗑 Bod', delSel, 'bad', n <= 2]); if (s.v > 0 && s.v < n - 1) L.push(['✂ Rozdělit', () => splitRoadAt(s)]); L.push(['✕', () => { s.v = null; panel(); draw() }]) }
    else if (s && s.k === 'house' && E.houses[s.i] && s.v != null) L.push(['🗑 Roh', delSel, 'bad', E.houses[s.i][9].length <= 6], ['✕', () => { s.v = null; draw() }]);
    else if (s && ((s.k === 'road' && E.roads[s.i]) || (s.k === 'house' && E.houses[s.i]) || (s.k === 'obj' && E.objs[s.i]) || (s.k === 'mbr' && E.mbr[s.i]))) { L.push(['🗑 Smazat', delSel, 'bad']); if (s.k === 'house' || s.k === 'obj') L.push(['⧉ Kopie', dupSel]); L.push(['✕', () => { const prev = S.sel; S.sel = null; panel(); selChanged(prev, null); draw() }]) }
    const sig = L.map(b => b[0] + (b[3] ? '0' : '1')).join('|'); f.classList.toggle('on', L.length > 0); if (sig === f._sig) return; f._sig = sig; f.innerHTML = '';
    for (const [t, fn, c, dis] of L) { const b = document.createElement('button'); b.textContent = t; if (c) b.className = c; b.disabled = !!dis; b.onclick = e => { e.stopPropagation(); fn(); f._sig = ''; fabUpd() }; f.appendChild(b) } }
  const hx = (desk, ph) => S.ph ? ph : desk;

  // ---------------------------------------------------------------- kreslení
  function resize() { layoutMode(); dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; setSheet(S.sh, true); drawNow(); fabUpd() }
  function polyPath(P, closed) { ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++)ctx.lineTo(P[i][0], P[i][1]); if (closed) ctx.closePath() }
  let rq = 0;
  function draw() { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; drawNow(); fabUpd() }) }
  function drawNow() {
    if (!S.E) return; const k = S.v.k, D = S.D, E = S.E, L = S.lay, px = 1 / k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#0e1114'; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (W / 2 - S.v.cx * k), dpr * (H / 2 - S.v.cz * k));
    const [vx0, vz0] = s2w(0, 0), [vx1, vz1] = s2w(W, H), vis = (x0, z0, x1, z1) => x1 > vx0 - 20 && x0 < vx1 + 20 && z1 > vz0 - 20 && z0 < vz1 + 20;
    if (L.bg && S.img) { const T = D.tex || { x0: -1750, x1: 1750, z0: -1300, z1: 1300 }; ctx.imageSmoothingEnabled = k < 2; ctx.globalAlpha = .85; ctx.drawImage(S.img, T.x0, T.z0, T.x1 - T.x0, T.z1 - T.z0); ctx.globalAlpha = 1 }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // řeka
    if (L.river && D.river) { const p = D.river.p, hw = D.river.hw; ctx.strokeStyle = '#3f86c9'; for (let i = 0; i < (p.length >> 1) - 1; i++) { ctx.lineWidth = 2 * hw[i]; ctx.beginPath(); ctx.moveTo(p[2 * i], p[2 * i + 1]); ctx.lineTo(p[2 * i + 2], p[2 * i + 3]); ctx.stroke() } }
    // polňačky
    if (L.roads) { ctx.strokeStyle = '#8c6a3f'; ctx.setLineDash([6, 4]); for (const f of D.farm) { const q = f[1]; ctx.lineWidth = f[0] === 'p' ? 4 : 4.8; ctx.beginPath(); ctx.moveTo(q[0], q[1]); for (let i = 3; i < q.length; i += 3)ctx.lineTo(q[i], q[i + 1]); ctx.stroke() } ctx.setLineDash([]) }
    // chráněná místa (dům tvůrce, parkovací dům, Race Hub, Dílna, Autosalon, letiště)
    if (L.sites) { ctx.strokeStyle = 'rgba(39,224,208,.7)'; ctx.lineWidth = 1.5 * px; ctx.setLineDash([8 * px, 6 * px]);
      const Hm = D.home; if (Hm) { const w = (u, v) => [Hm.ox + Hm.dx * u + Hm.nx * v, Hm.oz + Hm.dz * u + Hm.nz * v]; polyPath([w(-27.5, -.5), w(27.5, -.5), w(27.5, 48.5), w(-27.5, 48.5)], true); ctx.stroke() }
      if (D.ga) ctx.strokeRect(D.ga.x - 3, D.ga.z - 3, 77, 40); for (const b of D.drv || []) if (b.lot) ctx.strokeRect(b.lot.x0, b.lot.z0, b.lot.x1 - b.lot.x0, b.lot.z1 - b.lot.z0); if (D.air) ctx.strokeRect(D.air.x - 300, D.air.z - 200, 212, 390); ctx.setLineDash([]) }
    // domy
    if (L.houses) E.houses.forEach((b, i) => { const P = b[9]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let q = 0; q < P.length; q += 2) { if (P[q] < x0) x0 = P[q]; if (P[q] > x1) x1 = P[q]; if (P[q + 1] < z0) z0 = P[q + 1]; if (P[q + 1] > z1) z1 = P[q + 1] } if (!vis(x0, z0, x1, z1)) return;
      ctx.beginPath(); ctx.moveTo(P[0], P[1]); for (let q = 2; q < P.length; q += 2)ctx.lineTo(P[q], P[q + 1]); ctx.closePath(); for (const h of b[10] || []) { ctx.moveTo(h[0], h[1]); for (let q = 2; q < h.length; q += 2)ctx.lineTo(h[q], h[q + 1]); ctx.closePath() }
      ctx.fillStyle = HCOL[b[0]] || HCOL[5]; ctx.globalAlpha = .9; ctx.fill('evenodd'); ctx.globalAlpha = 1; ctx.strokeStyle = '#3a2f25'; ctx.lineWidth = 1 * px; ctx.stroke();
      if (k > 1.2) { const c = cent(P); ctx.fillStyle = hexs(b[6]); ctx.beginPath(); ctx.arc(c[0], c[1], 1.2, 0, 7); ctx.fill() } });
    // silnice: chodníky, obrys, vozovka
    if (L.roads) {
      const RD = E.roads.map((r, i) => { const P = dens(r); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1] } return vis(x0 - 10, z0 - 10, x1 + 10, z1 + 10) ? i : -1 }).filter(i => i >= 0);
      for (const i of RD) { const r = E.roads[i], hw = MB.rhw(r), sw = MB.rsw(r); if (r.sw && sw) { ctx.strokeStyle = '#c9c4b8'; ctx.lineWidth = 2 * (hw + sw); polyPath(dens(r)); ctx.stroke() } }
      for (const i of RD) { const r = E.roads[i]; ctx.strokeStyle = S.sel && S.sel.k === 'road' && S.sel.i === i ? '#27e0d0' : '#26292d'; ctx.lineWidth = 2 * MB.rhw(r) + Math.max(.6, 2.5 * px); polyPath(dens(r)); ctx.stroke() }
      for (const c of [3, 2, 1]) for (const i of RD) { const r = E.roads[i]; if (r.cls !== c) continue; const C = MB.CLS[c]; ctx.strokeStyle = C.col; ctx.lineWidth = 2 * MB.rhw(r); polyPath(dens(r)); ctx.stroke(); if (r.bv && r.bv.med) { ctx.strokeStyle = '#5f9a4a'; ctx.lineWidth = 2 * r.bv.med; polyPath(dens(r)); ctx.stroke() } }
      if (k > 1.5) { ctx.strokeStyle = 'rgba(40,40,40,.45)'; ctx.lineWidth = .15; ctx.setLineDash([3, 3]); for (const i of RD) { const r = E.roads[i]; if (r.cls === 3) continue; polyPath(dens(r)); ctx.stroke() } ctx.setLineDash([]) }
      // mosty: automatické (nad vodou, z posledního výpočtu) a ručně přidané
      for (const b of D.bridges || []) { ctx.strokeStyle = 'rgba(120,84,50,.95)'; ctx.lineWidth = b[6] + 1.2; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[3], b[4]); ctx.stroke(); ctx.strokeStyle = '#d7d2c8'; ctx.lineWidth = b[6] - .6; ctx.stroke(); ctx.lineCap = 'round' }
      E.mbr.forEach((b, i) => { const on = S.sel && S.sel.k === 'mbr' && S.sel.i === i; ctx.strokeStyle = on ? '#27e0d0' : '#e07a2e'; ctx.lineWidth = 9; ctx.lineCap = 'butt'; ctx.setLineDash([2, 1.2]); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[2], b[3]); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'round' });
    }
    // objekty
    if (L.objs || L.trees) { const sh = k > 1.4; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      E.objs.forEach((o, i) => { const tr = o[0] === 'tree' || o[0] === 'pine'; if (tr ? !L.trees : !L.objs) return; if (!vis(o[1] - 3, o[2] - 3, o[1] + 3, o[2] + 3)) return; const on = S.sel && S.sel.k === 'obj' && S.sel.i === i, s = o[4] || 1;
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
    const sel = S.sel; ctx.lineWidth = 1.5 * px;
    const hnd = (x, z, on, round) => { const r = (S.ph ? 8 : 5) * px; ctx.fillStyle = on ? '#f2b632' : '#fff'; ctx.strokeStyle = '#0b0d10'; ctx.beginPath(); if (round) ctx.arc(x, z, r * .8, 0, 7); else ctx.rect(x - r, z - r, 2 * r, 2 * r); ctx.fill(); ctx.stroke() };
    if (sel && sel.k === 'road' && E.roads[sel.i]) { const P = E.roads[sel.i].S; for (let j = 0; j < P.length - 1; j++)hnd((P[j][0] + P[j + 1][0]) / 2, (P[j][1] + P[j + 1][1]) / 2, false, true); P.forEach((p, j) => hnd(p[0], p[1], sel.v === j)) }
    if (sel && sel.k === 'house' && E.houses[sel.i]) { const P = E.houses[sel.i][9]; ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2.5 * px; ctx.beginPath(); ctx.moveTo(P[0], P[1]); for (let q = 2; q < P.length; q += 2)ctx.lineTo(P[q], P[q + 1]); ctx.closePath(); ctx.stroke();
      for (let q = 0; q < P.length; q += 2)hnd(P[q], P[q + 1], sel.v === q >> 1); const rh = rotHandle(); if (rh) { ctx.strokeStyle = '#27e0d0'; ctx.beginPath(); ctx.moveTo(rh[2], rh[3]); ctx.lineTo(rh[0], rh[1]); ctx.stroke(); hnd(rh[0], rh[1], false, true) } }
    if (sel && sel.k === 'obj' && E.objs[sel.i]) { const rh = rotHandle(); if (rh) { ctx.strokeStyle = '#27e0d0'; ctx.beginPath(); ctx.moveTo(rh[2], rh[3]); ctx.lineTo(rh[0], rh[1]); ctx.stroke(); hnd(rh[0], rh[1], false, true) } }
    if (sel && sel.k === 'mbr' && E.mbr[sel.i]) { const b = E.mbr[sel.i]; hnd(b[0], b[1]); hnd(b[2], b[3]) }
    // rozkreslené
    const dr = S.draw;
    if (dr && dr.k === 'road' && dr.P.length) { const C = MB.CLS[S.rcls], P = dr.P.concat(S.mouse ? [S.snap ? [S.snap[0], S.snap[1]] : S.mouse] : []); ctx.globalAlpha = .75; ctx.strokeStyle = C.col; ctx.lineWidth = 2 * C.hw; polyPath(P); ctx.stroke(); ctx.globalAlpha = 1; P.forEach(p => hnd(p[0], p[1])) }
    if (dr && dr.k === 'rect' && dr.b) { const [a, b] = [dr.a, dr.b]; ctx.fillStyle = 'rgba(216,198,166,.6)'; ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); ctx.fill(); ctx.stroke() }
    if (dr && dr.k === 'poly' && dr.P.length) { const P = dr.P.concat(S.mouse ? [S.mouse] : []); ctx.fillStyle = 'rgba(216,198,166,.6)'; ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2 * px; polyPath(P, true); ctx.fill(); ctx.stroke(); dr.P.forEach(p => hnd(p[0], p[1])) }
    if (dr && dr.k === 'bridge' && dr.a) { const m = S.snap || S.mouse; ctx.strokeStyle = '#e07a2e'; ctx.lineWidth = 9; ctx.lineCap = 'butt'; ctx.globalAlpha = .7; ctx.beginPath(); ctx.moveTo(dr.a[0], dr.a[1]); if (m) ctx.lineTo(m[0], m[1]); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineCap = 'round'; hnd(dr.a[0], dr.a[1]) }
    if (S.snap && (S.tool === 'road' || S.tool === 'bridge' || (S.drag && S.drag.k === 'rv'))) { ctx.strokeStyle = '#27e0d0'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(S.snap[0], S.snap[1], (S.ph ? 14 : 8) * px, 0, 7); ctx.stroke() }
    // tažený bod na dotyku: kroužek kolem, ať je vidět i pod prstem
    if (S.tp && S.drag && S.drag.go && /rv|hv|mv/.test(S.drag.k) && S.mouse) { ctx.strokeStyle = 'rgba(242,182,50,.9)'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.arc(S.mouse[0], S.mouse[1], 26 * px, 0, 7); ctx.stroke() }
    // měřítko
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const m = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(v => v * k > 70) || 1000; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(10, H - 30, m * k + 50, 22); ctx.fillStyle = '#fff'; ctx.fillRect(16, H - 16, m * k, 3); ctx.font = '12px system-ui'; ctx.textAlign = 'left'; ctx.fillText(m + ' m', 22 + m * k, H - 13);
  }
  // úchyt otáčení vybraného domu / objektu: [x, z, cx, cz]
  function rotHandle() {
    const s = S.sel, px = 1 / S.v.k; if (!s) return null;
    if (s.k === 'house') { const b = S.E.houses[s.i]; if (!b) return null; const c = cent(b[9]); let mz = 1e9; for (let q = 1; q < b[9].length; q += 2)mz = Math.min(mz, b[9][q]); return [c[0], mz - (S.ph ? 40 : 26) * px, c[0], c[1]] }
    if (s.k === 'obj') { const o = S.E.objs[s.i]; if (!o || o[0] === 'tree' || o[0] === 'pine' || o[0] === 'bush') return null; const a = o[3] || 0, r = Math.max(2.2, (S.ph ? 48 : 34) * px); return [o[1] + Math.cos(a) * r, o[2] - Math.sin(a) * r, o[1], o[2]] }
    return null;
  }

  // ---------------------------------------------------------------- výběr a přichytávání
  function pick(x, z) {
    const px = (S.tp ? 2.2 : 1) / S.v.k, E = S.E;
    if (S.lay.objs || S.lay.trees) { let best = null; E.objs.forEach((o, i) => { const tr = o[0] === 'tree' || o[0] === 'pine'; if (tr ? !S.lay.trees : !S.lay.objs) return; const d = Math.hypot(o[1] - x, o[2] - z), r = tr ? 2.2 * (o[4] || 1) : Math.max(1, 7 * px); if (d < r && (!best || d < best[0])) best = [d, i] }); if (best && !(E.objs[best[1]][0] === 'tree' || E.objs[best[1]][0] === 'pine')) return { k: 'obj', i: best[1] }; var tb = best }
    for (let i = E.mbr.length - 1; i >= 0; i--) { const b = E.mbr[i]; if (segD(x, z, b[0], b[1], b[2], b[3])[0] < Math.max(5, 6 * px)) return { k: 'mbr', i } }
    if (S.lay.roads) { let best = null; E.roads.forEach((r, i) => { const P = dens(r), hw = Math.max(MB.rhw(r), 5 * px); for (let j = 0; j < P.length - 1; j++) { const d = segD(x, z, P[j][0], P[j][1], P[j + 1][0], P[j + 1][1])[0]; if (d < hw && (!best || d < best[0])) best = [d, i] } }); if (best) return { k: 'road', i: best[1] } }
    if (S.lay.houses) for (let i = E.houses.length - 1; i >= 0; i--) if (MB.inPoly(x, z, E.houses[i][9])) return { k: 'house', i };
    if (tb) return { k: 'obj', i: tb[1] };
    return null;
  }
  // nejbližší bod na ose jiné silnice (konce mají přednost)
  function snapAt(x, z, skip) {
    const R = Math.max(3, (S.tp ? 24 : 12) / S.v.k); let best = null;
    S.E.roads.forEach((r, i) => { if (i === skip) return; const P = r.S; for (const e of [P[0], P[P.length - 1]]) { const d = Math.hypot(e[0] - x, e[1] - z); if (d < R * 1.3 && (!best || d - 2 < best[2])) best = [e[0], e[1], d - 2, i, true] }
      const Q = dens(r); for (let j = 0; j < Q.length - 1; j++) { const s = segD(x, z, Q[j][0], Q[j][1], Q[j + 1][0], Q[j + 1][1]); if (s[0] < R && (!best || s[0] < best[2])) best = [s[2], s[3], s[0], i, false] } });
    return best;
  }

  // ---------------------------------------------------------------- domy: změny
  function houseRebuild(i, o) {
    const b = S.E.houses[i], fl = o.floors != null ? o.floors : MB.floorsOf(b, S.hs);
    S.E.houses[i] = MB.house(S.hs, o.P || b[9], { t: o.t != null ? o.t : b[0], rt: o.rt != null ? o.rt : b[1], floors: fl, wc: o.wc != null ? o.wc : b[5], rc: o.rc != null ? o.rc : b[6], holes: o.holes || b[10] });
  }
  const movePts = (P, dx, dz) => P.map((v, q) => q & 1 ? v + dz : v + dx);
  const rotPts = (P, c, a) => { const co = Math.cos(a), si = Math.sin(a), o = []; for (let q = 0; q < P.length; q += 2) { const x = P[q] - c[0], z = P[q + 1] - c[1]; o.push(c[0] + x * co - z * si, c[1] + x * si + z * co) } return o };

  // ---------------------------------------------------------------- ovládání myší / dotykem
  const ptrs = new Map(); let pinch = null, lastTap = 0, lastXY = null;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // rozdělané tažení zpět (druhý prst = přiblížení, ne úprava)
  function revertDrag() { const d = S.drag; S.drag = null; S.snap = null;
    if (d && d.c) { S.E[d.c.col][d.c.i] = clone(d.c.col, d.c.before); if (d.c.col === 'roads') S.E.roads[d.c.i]._d = null }
    if (S.draw && S.draw.k === 'rect') S.draw = null }
  cv.addEventListener('pointerdown', e => {
    if (e.isPrimary && ptrs.size) { ptrs.clear(); pinch = null }   // první prst nového gesta: staré (ztracené) dotyky pryč
    try { cv.setPointerCapture(e.pointerId) } catch (er) { } ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); S.tp = e.pointerType !== 'mouse';
    if (ptrs.size === 2) { revertDrag(); const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, k: S.v.k, c: s2w((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; draw(); return }
    if (ptrs.size > 2) return;
    const [x, z] = s2w(e.offsetX, e.offsetY), px = 1 / S.v.k, T = S.tp ? 2.4 : 1;
    if (e.button === 1 || e.button === 2 || S.space) { if (e.button === 2 && S.draw) { cancelDraw(); return } S.drag = { k: 'pan', sx: e.offsetX, sz: e.offsetY, cx: S.v.cx, cz: S.v.cz, go: true }; return }
    const t = S.tool, sel = S.sel, E = S.E, at = { sx: e.offsetX, sz: e.offsetY, go: !S.tp };
    if (t === 'sel') {
      const near = (ax, az) => Math.hypot(ax - x, az - z) < 9 * px * T;
      if (sel && sel.k === 'road' && E.roads[sel.i]) { const P = E.roads[sel.i].S;
        for (let j = 0; j < P.length; j++)if (near(P[j][0], P[j][1])) { if (e.altKey && P.length > 2) { const c = modBegin('roads', sel.i); P.splice(j, 1); E.roads[sel.i]._d = null; commit([modEnd(c)]); draw(); return } sel.v = j; S.drag = Object.assign(at, { k: 'rv', c: modBegin('roads', sel.i), j }); panel(); draw(); return }
        for (let j = 0; j < P.length - 1; j++)if (near((P[j][0] + P[j + 1][0]) / 2, (P[j][1] + P[j + 1][1]) / 2)) { const c = modBegin('roads', sel.i); P.splice(j + 1, 0, [(P[j][0] + P[j + 1][0]) / 2, (P[j][1] + P[j + 1][1]) / 2]); E.roads[sel.i]._d = null; sel.v = j + 1; S.drag = Object.assign(at, { k: 'rv', c, j: j + 1, ins: true }); draw(); return } }
      if (sel && (sel.k === 'house' || sel.k === 'obj')) { const rh = rotHandle(); if (rh && near(rh[0], rh[1])) { S.drag = Object.assign(at, { k: 'rot', c: modBegin(sel.k === 'house' ? 'houses' : 'objs', sel.i), a0: Math.atan2(z - rh[3], x - rh[2]), cen: [rh[2], rh[3]], P0: sel.k === 'house' ? E.houses[sel.i][9].slice() : null, H0: sel.k === 'house' ? (E.houses[sel.i][10] || []).map(h => h.slice()) : null, y0: sel.k === 'obj' ? (E.objs[sel.i][3] || 0) : 0 }); return } }
      if (sel && sel.k === 'house' && E.houses[sel.i]) { const P = E.houses[sel.i][9]; for (let q = 0; q < P.length; q += 2)if (near(P[q], P[q + 1])) { if (e.altKey && P.length > 6) { const c = modBegin('houses', sel.i); const NP = P.slice(); NP.splice(q, 2); houseRebuild(sel.i, { P: NP }); commit([modEnd(c)]); draw(); return } sel.v = q >> 1; S.drag = Object.assign(at, { k: 'hv', c: modBegin('houses', sel.i), q }); panel(); draw(); return } }
      if (sel && sel.k === 'mbr' && E.mbr[sel.i]) { const b = E.mbr[sel.i]; for (const e2 of [0, 2]) if (near(b[e2], b[e2 + 1])) { S.drag = Object.assign(at, { k: 'mv', c: modBegin('mbr', sel.i), e: e2 }); return } }
      const prev = S.sel, p = pick(x, z);
      // dotyk: nový výběr až po ťuknutí; tažení mimo vybraný prvek posouvá mapu (ať se při posouvání nic omylem nepřesune)
      if (S.tp && !(p && prev && p.k === prev.k && p.i === prev.i && (p.k === 'house' || p.k === 'obj'))) { S.drag = { k: 'pan', sx: e.offsetX, sz: e.offsetY, cx: S.v.cx, cz: S.v.cz, go: true, mx: 0, tap: { x, z, ox: e.offsetX, oy: e.offsetY, t0: Date.now(), sel: 1 } }; return }
      S.sel = p; panel(); selChanged(prev, p);
      if (p && p.k === 'obj') S.drag = Object.assign(at, { k: 'om', c: modBegin('objs', p.i), x, z, o0: E.objs[p.i].slice() });
      else if (p && p.k === 'house') S.drag = Object.assign(at, { k: 'hm', c: modBegin('houses', p.i), x, z, P0: E.houses[p.i][9].slice(), H0: (E.houses[p.i][10] || []).map(h => h.slice()), moved: false });
      else if (!p) S.drag = { k: 'pan', sx: e.offsetX, sz: e.offsetY, cx: S.v.cx, cz: S.v.cz, go: true };
      draw(); return;
    }
    // ostatní nástroje: na dotyku až po ťuknutí (tažení jedním prstem posouvá mapu), obdélník domu se táhne hned
    if (S.tp && !(t === 'house' && S.hmode === 'rect')) { S.drag = { k: 'pan', sx: e.offsetX, sz: e.offsetY, cx: S.v.cx, cz: S.v.cz, go: true, mx: 0, tap: { x, z, ox: e.offsetX, oy: e.offsetY, t0: Date.now() } }; return }
    toolAct(x, z, e.offsetX, e.offsetY);
  });
  function toolAct(x, z, ox, oy) {
    const t = S.tool, tapD = lastXY ? Math.hypot(ox - lastXY[0], oy - lastXY[1]) : 1e9; lastXY = [ox, oy];
    if (t === 'road') { const now = Date.now(), dbl = now - lastTap < 350 && tapD < 8 * (S.tp ? 3 : 1); lastTap = now; const sp = snapAt(x, z, -1), p = sp ? [sp[0], sp[1]] : [x, z];
      if (!S.draw) { S.draw = { k: 'road', P: [] }; if (S.ph) setSheet('min') }
      if (dbl && S.draw.P.length >= 2) { finishRoad(); return }
      const L = S.draw.P[S.draw.P.length - 1]; if (!L || Math.hypot(L[0] - p[0], L[1] - p[1]) > .8) S.draw.P.push(p); S.snap = S.tp ? sp : S.snap; draw(); return }
    if (t === 'bridge') { const sp = snapAt(x, z, -1); if (!sp) { toast((S.ph ? 'Ťukni' : 'Most klikni') + ' na osu silnice (začátek a konec mostu).'); return }
      if (!S.draw) { S.draw = { k: 'bridge', a: [sp[0], sp[1]], ri: sp[3] }; if (S.ph) setSheet('min'); draw(); return }
      const a = S.draw.a; if (Math.hypot(sp[0] - a[0], sp[1] - a[1]) < 6) { toast('Most musí mít aspoň 6 m.'); return }
      const i = addEnt('mbr', [a[0], a[1], sp[0], sp[1]]); S.draw = null; S.sel = { k: 'mbr', i }; panel(); draw(); toast('Most přidán. Silnice nad ním vede rovně mezi konci mostu.'); return }
    if (t === 'house') { if (S.hmode === 'rect') { S.draw = { k: 'rect', a: [x, z], b: null }; if (S.ph) setSheet('min'); return }
      const now = Date.now(), dbl = now - lastTap < 350 && tapD < 8 * (S.tp ? 3 : 1); lastTap = now; if (!S.draw) { S.draw = { k: 'poly', P: [] }; if (S.ph) setSheet('min') }
      if (dbl && S.draw.P.length >= 3) { finishPoly(); return } S.draw.P.push([x, z]); draw(); return }
    if (t === 'obj') { const yaw = 0, i = addEnt('objs', [S.otype, x, z, yaw, S.osize]); S.sel = { k: 'obj', i }; panel(); draw(); return }
  }
  cv.addEventListener('pointermove', e => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); S.v.k = Math.max(.05, Math.min(14, pinch.k * d / pinch.d)); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; S.v.cx = pinch.c[0] - (m[0] - W / 2) / S.v.k; S.v.cz = pinch.c[1] - (m[1] - H / 2) / S.v.k; draw(); return }
    if (pinch) return;
    const [x, z] = s2w(e.offsetX, e.offsetY);
    if (!S.tp || ptrs.has(e.pointerId)) S.mouse = [x, z];
    $('bx').textContent = x.toFixed(1); $('bz').textContent = z.toFixed(1); $('by').textContent = S.hs ? S.hs(x, z).toFixed(1) : '–';
    const d = S.drag, E = S.E;
    if (d) {
      if (!d.go) { if (Math.hypot(e.offsetX - d.sx, e.offsetY - d.sz) < 9) return; d.go = true }
      if (d.k === 'pan') { S.v.cx = d.cx - (e.offsetX - d.sx) / S.v.k; S.v.cz = d.cz - (e.offsetY - d.sz) / S.v.k; if (d.tap) d.mx = Math.max(d.mx, Math.hypot(e.offsetX - d.sx, e.offsetY - d.sz)) }
      else if (d.k === 'rv') { const r = E.roads[d.c.i], end = d.j === 0 || d.j === r.S.length - 1, sp = end ? snapAt(x, z, d.c.i) : null; S.snap = sp; r.S[d.j] = sp ? [sp[0], sp[1]] : [x, z]; r._d = null }
      else if (d.k === 'om') { const o = E.objs[d.c.i]; o[1] = d.o0[1] + x - d.x; o[2] = d.o0[2] + z - d.z }
      else if (d.k === 'hm') { const b = E.houses[d.c.i], dx = x - d.x, dz = z - d.z; if (Math.hypot(dx, dz) > .05) d.moved = true; b[9] = movePts(d.P0, dx, dz); b[10] = d.H0.map(h => movePts(h, dx, dz)) }
      else if (d.k === 'hv') { const b = E.houses[d.c.i]; b[9][d.q] = x; b[9][d.q + 1] = z }
      else if (d.k === 'mv') { const b = E.mbr[d.c.i], sp = snapAt(x, z, -1); S.snap = sp; b[d.e] = sp ? sp[0] : x; b[d.e + 1] = sp ? sp[1] : z }
      else if (d.k === 'rot') { const a = Math.atan2(z - d.cen[1], x - d.cen[0]) - d.a0;
        if (S.sel.k === 'house') { const b = E.houses[d.c.i]; b[9] = rotPts(d.P0, d.cen, a); b[10] = d.H0.map(h => rotPts(h, d.cen, a)) } else { E.objs[d.c.i][3] = d.y0 - a } }
      draw(); return }
    if (S.draw && (S.draw.k === 'rect') && e.buttons) S.draw.b = [x, z];
    if (!S.tp && (S.tool === 'road' || S.tool === 'bridge')) S.snap = snapAt(x, z, -1); else if (!S.tp) S.snap = null;
    if (S.draw || S.snap) draw();
  });
  const up = e => {
    ptrs.delete(e.pointerId); if (pinch) { if (ptrs.size < 2) pinch = null; if (S.tp) S.mouse = null; draw(); return }
    const d = S.drag; S.drag = null; if (!(S.tp && d && d.k === 'pan' && d.tap)) S.snap = null;
    if (d) {
      if (d.k === 'pan') { if (d.tap && (d.mx || 0) < 10 && Date.now() - d.tap.t0 < 900) { if (d.tap.sel) { const prev = S.sel, p = pick(d.tap.x, d.tap.z); S.sel = p; panel(); selChanged(prev, p) } else toolAct(d.tap.x, d.tap.z, d.tap.ox, d.tap.oy) } if (S.tp) S.mouse = null; draw(); return }
      if (d.ins && !d.go) { S.E.roads[d.c.i] = clone('roads', d.c.before); S.E.roads[d.c.i]._d = null; if (S.sel) S.sel.v = null; panel(); draw(); return }
      if (!d.go) { if (S.tp) S.mouse = null; panel(); draw(); return }
      const fl0 = d.c && d.c.col === 'houses' ? MB.floorsOf(d.c.before, S.hs) : 0, same = () => JSON.stringify(d.c.before) === JSON.stringify(clone(d.c.col, S.E[d.c.col][d.c.i]));
      if (d.k === 'rv' || d.k === 'om' || d.k === 'mv') { if (!same()) commit([modEnd(d.c)]) }
      else if (d.k === 'hm') { if (d.moved) { houseRebuild(d.c.i, { floors: fl0 }); commit([modEnd(d.c)]) } }
      else if (d.k === 'hv' || d.k === 'rot') { if (!same()) { if (d.c.col === 'houses') houseRebuild(d.c.i, { floors: fl0 }); commit([modEnd(d.c)]) } }
      if (S.tp) S.mouse = null; panel(); draw(); return }
    if (S.draw && S.draw.k === 'rect') { const a = S.draw.a, b = S.draw.b; S.draw = null; if (b && Math.abs(b[0] - a[0]) >= 3 && Math.abs(b[1] - a[1]) >= 3) { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]); newHouse([x0, z0, x1, z0, x1, z1, x0, z1]) } else toast('Dům natáhni tažením (aspoň 3 × 3 m).'); draw() }
    if (S.tp) S.mouse = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = s2w(e.offsetX, e.offsetY); S.v.k = Math.max(.05, Math.min(14, S.v.k * Math.exp(-e.deltaY * .0015))); S.v.cx = x - (e.offsetX - W / 2) / S.v.k; S.v.cz = z - (e.offsetY - H / 2) / S.v.k; draw() }, { passive: false });
  cv.addEventListener('dblclick', e => { if (S.tp) return; if (S.tool === 'road' && S.draw && S.draw.P.length >= 2) finishRoad(); else if (S.tool === 'house' && S.draw && S.draw.k === 'poly' && S.draw.P.length >= 3) finishPoly() });

  function finishRoad() { const P = S.draw.P; S.draw = null; if (P.length < 2 || MB.len(P) < 4) { toast('Silnice musí mít aspoň 4 m.'); draw(); return } const i = addEnt('roads', { cls: S.rcls, sw: S.rsw && S.rcls < 3, z19: false, S: P }); S.sel = { k: 'road', i }; panel(); if (S.ph) { setSheet('mid'); const c = selCenter(S.sel); if (c) ensureVisible(c[0], c[1]) } draw(); toast('Silnice přidána. Konce přichycené na jinou silnici tvoří křižovatku.') }
  function finishPoly() { const P = S.draw.P; S.draw = null; if (P.length < 3) return; newHouse(P.flat()) }
  function newHouse(P) { if (Math.abs(MB.area(P)) < 9) { toast('Dům je moc malý.'); return } const wc = MB.WALLC[Math.floor(Math.random() * MB.WALLC.length)], rc = MB.ROOFC[Math.floor(Math.random() * 3)];
    const i = addEnt('houses', MB.house(S.hs, P, { t: 5, rt: S.hrt, floors: S.hfl, wc, rc })); S.sel = { k: 'house', i }; panel(); if (S.ph) { setSheet('mid'); const c = cent(S.E.houses[i][9]); ensureVisible(c[0], c[1]) } draw() }
  function cancelDraw() { S.draw = null; S.snap = null; draw() }
  function delSel() { const s = S.sel; if (!s) return;
    if (s.k === 'road' && s.v != null && S.E.roads[s.i].S.length > 2) { const c = modBegin('roads', s.i); S.E.roads[s.i].S.splice(s.v, 1); S.E.roads[s.i]._d = null; commit([modEnd(c)]); s.v = null; draw(); return }
    if (s.k === 'house' && s.v != null && S.E.houses[s.i][9].length > 6) { const c = modBegin('houses', s.i), NP = S.E.houses[s.i][9].slice(); NP.splice(s.v * 2, 2); houseRebuild(s.i, { P: NP }); commit([modEnd(c)]); s.v = null; draw(); return }
    delEnt({ road: 'roads', house: 'houses', obj: 'objs', mbr: 'mbr' }[s.k], s.i); S.sel = null; panel(); draw() }

  // ---------------------------------------------------------------- klávesnice
  window.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || $('mod').style.display === 'flex') return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return }
    if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); save(); return }
    if (k === ' ') { S.space = true; cv.style.cursor = 'grab'; e.preventDefault(); return }
    if (k === 'escape') { if (S.draw) cancelDraw(); else { S.sel = null; panel(); draw() } return }
    if (k === 'enter') { if (S.draw && S.draw.k === 'road') finishRoad(); else if (S.draw && S.draw.k === 'poly') finishPoly(); return }
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); delSel(); return }
    const tm = { v: 'sel', r: 'road', b: 'bridge', h: 'house', o: 'obj' }; if (tm[k] && !e.ctrlKey && !e.metaKey) setTool(tm[k]);
  });
  window.addEventListener('keyup', e => { if (e.key === ' ') { S.space = false; cv.style.cursor = 'crosshair' } });

  // ---------------------------------------------------------------- panel vpravo
  function setTool(t) { const ch = S.tool !== t; S.tool = t; S.draw = null; S.snap = null; if (t !== 'sel') S.sel = null; document.querySelectorAll('.tl[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); panel(); if (S.ph && ch) setSheet(t === 'obj' || t === 'house' || t === 'road' ? 'mid' : 'min'); draw() }
  const seg = (opts, cur, cb) => { const d = document.createElement('div'); d.className = 'seg'; for (const [v, t] of opts) { const b = document.createElement('button'); b.textContent = t; if (v === cur) b.className = 'on'; b.onclick = () => cb(v); d.appendChild(b) } return d };
  const row = (lab, el) => { const d = document.createElement('div'); d.className = 'row'; const l = document.createElement('label'); l.textContent = lab; d.appendChild(l); if (typeof el === 'string') { const s = document.createElement('div'); s.innerHTML = el; d.appendChild(s) } else d.appendChild(el); return d };
  const btn = (t, cb, cls) => { const b = document.createElement('button'); b.className = 'btn ' + (cls || ''); b.textContent = t; b.onclick = cb; b.style.marginTop = '8px'; return b };
  const swatch = (list, cur, cb) => { const d = document.createElement('div'); d.className = 'sw'; for (const c of list) { const i = document.createElement('i'); i.style.background = hexs(c); if (c === cur) i.className = 'on'; i.onclick = () => cb(c); d.appendChild(i) } return d };
  const h = (tag, txt, cls) => { const e = document.createElement(tag); if (txt != null) e.innerHTML = txt; if (cls) e.className = cls; return e };
  function panel() { panelBody(); if (S.ph) sheetHead(); fabUpd() }
  function panelBody() {
    const P = $('side'); P.innerHTML = ''; if (!S.E) return; const s = S.sel, E = S.E;
    if (s && s.k === 'road' && E.roads[s.i]) { const r = E.roads[s.i];
      P.append(h('h2', '🛣 Silnice'), row('Třída', seg([[1, '1. třída'], [2, 'Vedlejší'], [3, 'Ulička']], r.cls, v => { const c = modBegin('roads', s.i); r.cls = v; if (v === 3) r.sw = false; commit([modEnd(c)]); panel(); draw() })));
      const cb = h('input'); cb.type = 'checkbox'; cb.checked = r.sw && r.cls < 3; cb.disabled = r.cls === 3; cb.onchange = () => { const c = modBegin('roads', s.i); r.sw = cb.checked; commit([modEnd(c)]); draw() }; P.append(row('Chodníky', cb));
      const rhw = MB.rhw(r), rsw = MB.rsw(r); if (r.bv) P.append(row('Typ', r.bv.rb ? 'kruhový objezd' : 'bulvár se středním pásem ' + (2 * (r.bv.med || 0)).toFixed(1) + ' m')); P.append(row('Šířka', `${(2 * rhw).toFixed(1)} m${r.sw && rsw ? ' + chodníky 2 × ' + rsw + ' m' : ''}`), row('Délka', MB.len(dens(r)).toFixed(0) + ' m'), row('Body', String(r.S.length)));
      P.append(h('div', hx('Táhni čtvercové body, kruhový bod mezi nimi přidá nový. <kbd>Alt</kbd>+klik nebo <kbd>Delete</kbd> smaže vybraný bod. Konec silnice se přichytí na jinou silnici.', 'Táhni čtvercové body prstem, tažením kruhového bodu mezi nimi přidáš nový. Ťukni na bod a dole ho tlačítkem 🗑 Bod smažeš nebo ✂ silnici rozdělíš. Konec silnice se přichytí na jinou silnici.'), 'hint'));
      if (s.v != null && s.v > 0 && s.v < r.S.length - 1) P.append(btn('✂ Rozdělit silnici v bodě', () => splitRoadAt(s)));
      P.append(btn('🗑 Smazat silnici', () => delSel())); return }
    if (s && s.k === 'house' && E.houses[s.i]) { const b = E.houses[s.i], fl = MB.floorsOf(b, S.hs), ch = o => { const c = modBegin('houses', s.i); houseRebuild(s.i, o); commit([modEnd(c)]); panel(); draw() };
      P.append(h('h2', '🏠 Dům'), row('Druh', seg([[5, 'Dům'], [6, 'Veřejná'], [7, 'Garáž / hala']], b[0], v => ch({ t: v }))));
      const n = h('input'); n.type = 'number'; n.min = 1; n.max = 12; n.value = fl; n.onchange = () => ch({ floors: Math.max(1, Math.min(12, +n.value || 1)) });
      const dn = btn('−', () => ch({ floors: Math.max(1, fl - 1) })), upb = btn('+', () => ch({ floors: Math.min(12, fl + 1) })); dn.style.marginTop = upb.style.marginTop = '0'; const fw = h('div'); fw.style.display = 'flex'; fw.style.gap = '6px'; fw.append(dn, n, upb); P.append(row('Patra', fw));
      P.append(row('Střecha', seg([[0, 'Plochá'], [1, 'Sedlová'], [2, 'Valbová']], b[1], v => ch({ rt: v }))), row('Fasáda', swatch(MB.WALLC, b[5], v => ch({ wc: v }))), row('Střecha', swatch(MB.ROOFC, b[6], v => ch({ rc: v }))));
      P.append(row('Výška', `${MB.wallH(fl).toFixed(1)} m zdi + ${b[4]} m střecha`), row('Plocha', Math.abs(MB.area(b[9])).toFixed(0) + ' m²'));
      P.append(h('div', hx('Táhni dům pro přesun, kruhový úchyt nad domem ho otočí, rohy tvar. <kbd>Alt</kbd>+klik na roh ho smaže.', 'Vybraný dům táhni prstem, kruhový úchyt nad ním ho otočí, rohy mění tvar. Ťukni na roh a 🗑 Roh ho smaže. ⧉ Kopie postaví stejný dům vedle.'), 'hint'), btn('⧉ Kopie domu', () => dupSel()), btn('🗑 Smazat dům', () => delSel())); return }
    if (s && s.k === 'obj' && E.objs[s.i]) { const o = E.objs[s.i], ch = f => { const c = modBegin('objs', s.i); f(o); commit([modEnd(c)]); draw() };
      P.append(h('h2', (OBJI[o[0]] || '') + ' ' + (MB.OBJ[o[0]] ? MB.OBJ[o[0]].n : o[0])));
      const sel = h('select'); for (const k in MB.OBJ) { const op = h('option', OBJI[k] + ' ' + MB.OBJ[k].n); op.value = k; if (k === o[0]) op.selected = true; sel.appendChild(op) } sel.onchange = () => { ch(o => o[0] = sel.value); panel() }; P.append(row('Druh', sel));
      const ro = h('input'); ro.type = 'range'; ro.min = -180; ro.max = 180; ro.value = Math.round((o[3] || 0) * 180 / Math.PI); ro.oninput = () => { o[3] = ro.value * Math.PI / 180; draw() }; ro.onchange = () => { const c = { col: 'objs', i: s.i, op: 'mod', before: clone('objs', o) }; c.before[3] = ro._v0 != null ? ro._v0 : c.before[3]; commit([modEnd(c)]) }; ro.onpointerdown = () => ro._v0 = o[3] || 0; P.append(row('Otočení', ro));
      const sz = h('input'); sz.type = 'range'; sz.min = 50; sz.max = 200; sz.value = Math.round((o[4] || 1) * 100); sz.oninput = () => { o[4] = sz.value / 100; draw() }; sz.onpointerdown = () => sz._v0 = o[4] || 1; sz.onchange = () => { const c = { col: 'objs', i: s.i, op: 'mod', before: clone('objs', o) }; c.before[4] = sz._v0 != null ? sz._v0 : c.before[4]; commit([modEnd(c)]) }; P.append(row('Velikost', sz));
      P.append(h('div', hx('Táhni objekt pro přesun, kruhový úchyt ho otočí.', 'Vybraný objekt táhni prstem, kruhový úchyt ho otočí.'), 'hint')); if (S.tool === 'obj') P.append(btn('🌳 Postavit jiný objekt', () => { const prev = S.sel; S.sel = null; panel(); if (S.ph) setSheet('mid'); draw() })); P.append(btn('⧉ Kopie objektu', () => dupSel()), btn('🗑 Smazat objekt', () => delSel())); return }
    if (s && s.k === 'mbr' && E.mbr[s.i]) { const b = E.mbr[s.i]; P.append(h('h2', '🌉 Most'), row('Délka', Math.hypot(b[2] - b[0], b[3] - b[1]).toFixed(0) + ' m'), h('div', 'Silnice vede po mostě rovně z jednoho konce na druhý a pod mostem nesplývá s jinými cestami. Konce mostu jdou táhnout.', 'hint'), btn('🗑 Smazat most', () => delSel())); return }
    // nástroje
    const t = S.tool;
    if (t === 'road') { P.append(h('h2', '🛣 Nová silnice'), row('Třída', seg([[1, '1. třída'], [2, 'Vedlejší'], [3, 'Ulička']], S.rcls, v => { S.rcls = v; panel() })));
      const cb = h('input'); cb.type = 'checkbox'; cb.checked = S.rsw && S.rcls < 3; cb.disabled = S.rcls === 3; cb.onchange = () => { S.rsw = cb.checked }; P.append(row('Chodníky', cb));
      P.append(h('div', hx('Klikáním přidávej body, dvojklik nebo <kbd>Enter</kbd> silnici dokončí, <kbd>Esc</kbd> zruší. Body se přichytí na osu nebo konec jiné silnice (tyrkysový kroužek) a vznikne křižovatka. Rohy se samy zaoblí. Přes řeku vznikne most sám.', 'Ťukáním přidávej body, dole ✓ Hotovo silnici dokončí, ↶ Bod vrátí poslední bod, ✕ zruší. Body se přichytí na osu nebo konec jiné silnice (tyrkysový kroužek) a vznikne křižovatka. Rohy se samy zaoblí, přes řeku vznikne most sám. Mapu posouváš tažením jedním prstem, přibližuješ dvěma.'), 'hint'));
      P.append(h('h3', 'Třídy silnic'), h('div', [1, 2, 3].map(k => `<div class="row"><i style="display:inline-block;width:28px;height:10px;border-radius:3px;background:${MB.CLS[k].col}"></i> ${MB.CLS[k].name} – ${(2 * MB.CLS[k].hw).toFixed(1)} m${MB.CLS[k].sw ? ', chodníky ' + MB.CLS[k].sw + ' m' : ''}</div>`).join(''), 'hint')); return }
    if (t === 'bridge') { P.append(h('h2', '🌉 Most'), h('div', (S.ph ? 'Ťukni' : 'Klikni') + ' na osu silnice na začátku mostu a pak na konci. Přes řeku Stěnavu vznikají mosty samy, tímhle přidáš most kdekoli jinde (přes údolí, nad jinou silnicí).', 'hint')); return }
    if (t === 'house') { P.append(h('h2', '🏠 Nový dům'), row('Tvar', seg([['rect', 'Obdélník'], ['poly', 'Mnohoúhelník']], S.hmode, v => { S.hmode = v; S.draw = null; panel() })));
      const n = h('input'); n.type = 'number'; n.min = 1; n.max = 12; n.value = S.hfl; n.onchange = () => S.hfl = Math.max(1, Math.min(12, +n.value || 1)); P.append(row('Patra', n), row('Střecha', seg([[0, 'Plochá'], [1, 'Sedlová'], [2, 'Valbová']], S.hrt, v => { S.hrt = v; panel() })));
      P.append(h('div', S.hmode === 'rect' ? hx('Natáhni obdélník tažením. Pak ho nástrojem Výběr otočíš a upravíš.', 'Natáhni obdélník tažením prstu (mapu tu posouváš dvěma prsty). Pak ho nástrojem Výběr otočíš a upravíš.') : hx('Klikáním přidávej rohy, dvojklik nebo <kbd>Enter</kbd> dům uzavře.', 'Ťukáním přidávej rohy, dole ✓ Hotovo dům uzavře.'), 'hint')); return }
    if (t === 'obj') { P.append(h('h2', '🌳 Objekty')); const g = h('div', null, 'pal'); for (const k in MB.OBJ) { const b = h('button', OBJI[k] + ' ' + MB.OBJ[k].n); if (k === S.otype) b.className = 'on'; b.onclick = () => { S.otype = k; panel() }; g.appendChild(b) } P.append(g);
      const sz = h('input'); sz.type = 'range'; sz.min = 50; sz.max = 200; sz.value = S.osize * 100; sz.oninput = () => S.osize = sz.value / 100; P.append(row('Velikost', sz), h('div', (S.ph ? 'Ťukni' : 'Klikni') + ' do mapy a objekt se postaví. Stromy na silnici hra vynechá. Otočení nastavíš po výběru.', 'hint')); return }
    // výběr bez vybraného prvku
    P.append(h('h2', '🖱 Výběr'), h('div', hx('Klikni na silnici, dům, most nebo objekt a uprav ho vpravo. Tažení prázdné mapy ji posouvá, kolečko přibližuje (na dotyku dva prsty). <kbd>Mezerník</kbd> + tažení posouvá i nad prvky.<br><br>Zkratky: <kbd>V</kbd> výběr · <kbd>R</kbd> silnice · <kbd>B</kbd> most · <kbd>H</kbd> dům · <kbd>O</kbd> objekt · <kbd>Delete</kbd> smazat · <kbd>Ctrl+Z</kbd> zpět · <kbd>Ctrl+S</kbd> uložit', 'Ťukni na silnici, dům, most nebo objekt a uprav ho v tomhle panelu. Tažením jedním prstem posouváš mapu, dvěma prsty přibližuješ. Vybraný dům nebo objekt pak přetáhneš prstem. Panel zvětšíš tažením nebo ťuknutím na jeho horní okraj. 🔍 najde ulici nebo místo.'), 'hint'));
    P.append(h('h3', 'Vrstvy')); const lay = h('div', null, 'lay'); for (const [k, n] of [['bg', 'Podklad (barvy terénu)'], ['roads', 'Silnice a polňačky'], ['houses', 'Domy'], ['objs', 'Objekty'], ['trees', 'Stromy'], ['river', 'Řeka'], ['labels', 'Popisky'], ['sites', 'Herní místa (nezastavovat)']]) { const l = h('label'), c = h('input'); c.type = 'checkbox'; c.checked = !!S.lay[k]; c.onchange = () => { S.lay[k] = c.checked ? 1 : 0; draw() }; l.append(c, document.createTextNode(n)); lay.appendChild(l) } P.append(lay);
    P.append(h('h3', 'Jak se změny dostanou do hry'), h('div', S.ph ? '💾 <b>Uložit</b> spočítá výšky silnic, mosty a zúžení u domů a uloží rozpracovanou mapu na server. V menu ⋯: 🚗 <b>Vyzkoušet ve hře</b> otevře hru s konceptem (jen pro tebe), 🌍 <b>Zveřejnit</b> udělá z konceptu mapu pro všechny hráče, 🕘 <b>Verze</b> vrátí dřívější mapu.' : '💾 <b>Uložit koncept</b> spočítá výšky silnic, mosty a zúžení u domů a uloží rozpracovanou mapu na server. 🚗 <b>Vyzkoušet ve hře</b> otevře hru s konceptem (jen pro tebe). 🌍 <b>Zveřejnit</b> udělá z konceptu mapu pro všechny hráče, předchozí verze jde vrátit v 🕘 Verze.', 'hint'));
  }

  // ---------------------------------------------------------------- uložení, zveřejnění, verze
  async function save(quiet) {
    if (!S.E) return false; busy('Počítám výšky silnic, mosty a zúžení u domů…'); await tick();
    let st; try { st = MB.build(S.D, S.E) } catch (e) { busy(null); toast('Výpočet selhal: ' + e.message, 6000); console.error(e); return false }
    S.conf = st.conflicts.map(c => ({ x: c.x, z: c.z, ri: c.ri, k: c.k })); S.ci = -1;
    busy('Ukládám koncept…');
    try { const r = await api('/api/map/broumov/draft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(S.D) }); const j = await r.json().catch(() => ({}));
      busy(null); if (!r.ok) { if (r.status === 403) { await askKey('Admin klíč nesedí. Zadej ho znovu.'); return save(quiet) } toast('Uložení selhalo: ' + (j.msg || r.status), 6000); return false }
      S.D.savedAt = j.at; S.src = 'koncept'; S.dirty = false; status(); draw(); if (!quiet) toast(`Koncept uložen · silnic ${st.roads}, mostů ${st.bridges}, zúžení u domů ${st.conflicts.length} · výpočet ${(st.ms / 1000).toFixed(1)} s`, 4500); return true }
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
  function fitAll() { S.v.cx = 0; S.v.cz = 0; S.v.k = Math.min(W / 3600, H / 2700); draw() }
  // hledání ulice / místa
  function findPlace() { const D = S.D, L = [], seen = new Set(), add = (n, p, t) => { const k = n + '|' + t + '|' + Math.round(p[0] / 150) + ',' + Math.round(p[1] / 150); if (seen.has(k)) return; seen.add(k); L.push([n, p, t]) };
    for (const q of D.st || []) add(q[0], q[1], 'ulice'); for (const q of D.poi || []) add(q[0], q[1], 'místo'); for (const q of D.game || []) add(q[0], q[1], 've hře');
    L.sort((a, b) => a[0].localeCompare(b[0], 'cs'));
    modal(`<h2>🔍 Najít ulici nebo místo</h2><input id="fIn" placeholder="např. Spořilovská, náměstí, Race Hub…" autocomplete="off" enterkeyhint="search"><div class="fres" id="fRes"></div><div style="text-align:right;margin-top:10px"><button class="btn" id="fClose">Zavřít</button></div>`);
    const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const go = l => { S.v.cx = l[1][0]; S.v.cz = l[1][1]; S.v.k = Math.max(S.v.k, 2.2); modal(null); if (S.ph) ensureVisible(l[1][0], l[1][1]); draw(); toast('📍 ' + l[0]) };
    const show = () => { const q = norm($('fIn').value.trim()), R = L.filter(l => !q || norm(l[0]).includes(q)).slice(0, 80);
      $('fRes').innerHTML = R.map(l => `<button data-i="${L.indexOf(l)}">${esc(l[0])}<small>${l[2]}</small></button>`).join('') || '<div class="hint" style="padding:10px 0">Nic nenalezeno.</div>';
      $('fRes').querySelectorAll('button').forEach(b => b.onclick = () => go(L[+b.dataset.i])) };
    $('fIn').oninput = show; $('fIn').onkeydown = e => { if (e.key === 'Enter') { const b = $('fRes').querySelector('button'); if (b) b.click() } }; $('fClose').onclick = () => modal(null); show(); if (!S.ph) setTimeout(() => $('fIn').focus(), 50) }
  const LAYN = [['bg', 'Podklad (barvy terénu)'], ['roads', 'Silnice a polňačky'], ['houses', 'Domy'], ['objs', 'Objekty'], ['trees', 'Stromy'], ['river', 'Řeka'], ['labels', 'Popisky'], ['sites', 'Herní místa (nezastavovat)']];
  function layersDlg() { modal(`<h2>🗂 Vrstvy mapy</h2><div class="lay" id="lyL"></div><div style="text-align:right;margin-top:10px"><button class="btn" id="lyC">Hotovo</button></div>`);
    const box = $('lyL'); for (const [k, n] of LAYN) { const l = h('label'), c = h('input'); c.type = 'checkbox'; c.checked = !!S.lay[k]; c.onchange = () => { S.lay[k] = c.checked ? 1 : 0; draw() }; l.append(c, document.createTextNode(n)); box.appendChild(l) } $('lyC').onclick = () => { modal(null); panel() } }
  function helpDlg() { modal(`<h2>❓ Ovládání na telefonu</h2><div class="hint" style="font-size:14px;line-height:1.55">
    <b>Mapa:</b> tažení jedním prstem posouvá, dvěma prsty přibližuješ a posouváš. 🔍 najde ulici nebo místo, ⋯ → ⤢ ukáže celou mapu.<br>
    <b>Výběr:</b> ťukni na silnici, dům, most nebo objekt. Vlastnosti jsou v panelu dole – zvětšíš ho tažením nebo ťuknutím na horní okraj. Vybraný dům nebo objekt přetáhneš prstem, kruhový úchyt ho otočí.<br>
    <b>Silnice:</b> body táhni prstem, tažení kruhového bodu mezi nimi přidá nový. Ťukni na bod a dole 🗑 Bod / ✂ Rozdělit.<br>
    <b>Nová silnice:</b> nástroj 🛣, ťukáním přidávej body, ✓ Hotovo dokončí, ↶ Bod vrátí poslední.<br>
    <b>Nový dům:</b> nástroj 🏠, obdélník natáhni prstem (mapu tu posouváš dvěma prsty), mnohoúhelník ťukáním a ✓ Hotovo.<br>
    <b>Objekty:</b> nástroj 🌳, vyber druh v panelu a ťukej do mapy.<br>
    <b>Most:</b> nástroj 🌉, ťukni na silnici na začátku a na konci mostu.<br>
    <b>Zpět / znovu:</b> ↶ ↷ nahoře. <b>Uložit</b> spočítá výšky a mosty a uloží koncept; v ⋯ je Vyzkoušet ve hře, Zveřejnit a Verze.</div>
    <div style="text-align:right;margin-top:12px"><button class="btn" id="hC">Rozumím</button></div>`); $('hC').onclick = () => modal(null) }
  function menu() { modal(`<h2>🗺 Editor mapy Broumova</h2><div class="mlist">
    <button data-a="try"><i>🚗</i><span>Vyzkoušet ve hře<small>Uloží koncept a otevře s ním hru (jen pro tebe)</small></span></button>
    <button data-a="pub"><i>🌍</i><span>Zveřejnit<small>Koncept se stane mapou pro všechny hráče</small></span></button>
    <button data-a="ver"><i>🕘</i><span>Verze<small>Vrátit dřívější zveřejněnou nebo původní mapu</small></span></button>
    <button data-a="find"><i>🔍</i><span>Najít ulici nebo místo</span></button>
    <button data-a="lay"><i>🗂</i><span>Vrstvy mapy<small>Podklad, domy, silnice, objekty, popisky…</small></span></button>
    <button data-a="fit"><i>⤢</i><span>Celá mapa</span></button>
    ${S.conf.length ? `<button data-a="cf"><i>⚠</i><span>Zúžení u domů (${S.conf.length})<small>Ukázat další místo, kde se silnice u domu zužuje</small></span></button>` : ''}
    <button data-a="help"><i>❓</i><span>Ovládání</span></button>
    <button data-a="game"><i>🏁</i><span>Zpět do hry${S.dirty ? '<small>Neuložené změny se ztratí – nejdřív Uložit</small>' : ''}</span></button></div>
    <div style="text-align:right;margin-top:8px"><button class="btn" id="mC">Zavřít</button></div>`);
    $('mC').onclick = () => modal(null);
    const A = { try: tryGame, pub: pubAsk, ver: verDlg, find: findPlace, lay: layersDlg, fit: fitAll, cf: cfNext, help: helpDlg, game: () => { location.href = '/' } };
    $('modBox').querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (!['pub', 'ver', 'find', 'lay', 'help'].includes(a)) modal(null); A[a]() }) }
  $('bTry').onclick = tryGame; $('bPub').onclick = pubAsk; $('bVer').onclick = verDlg; $('bFind').onclick = findPlace; $('bMore').onclick = menu; $('cfChip').onclick = cfNext;
  $('bFit').onclick = fitAll;
  document.querySelectorAll('.tl[data-t]').forEach(b => b.onclick = () => setTool(b.dataset.t));
  { const N = { sel: 'Výběr', road: 'Silnice', bridge: 'Most', house: 'Dům', obj: 'Objekt' }; document.querySelectorAll('.tl[data-t]').forEach(b => { const s = document.createElement('small'); s.textContent = N[b.dataset.t]; b.appendChild(s) }); const f = document.createElement('small'); f.textContent = 'Celá'; $('bFit').appendChild(f) }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = '' } });
  window.MAPED = S;   // pro testy

  (async () => {
    resize(); try { S.key = localStorage.getItem('hof.adminkey') || '' } catch (e) { }
    if (!S.key || !(await checkKey(S.key))) await askKey();
    await load();
  })();
})();
