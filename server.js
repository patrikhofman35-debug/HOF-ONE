#!/usr/bin/env node
// HOF-ONE Race Team Sim – malý server bez závislostí (stačí Node.js 16+)
//   * servíruje hru (index.html, config.js, models/, lib/)
//   * sdílený žebříček časů, duchové a historie kol  (/api/db/…)
//   * živé zobrazení ostatních hráčů na trati          (/api/room/…)
//   * přihlášení přezdívkou (/api/auth/…), přátelé, pozvánky a závodní session (/api/mp/…, viz mp.js)
// Spuštění:  node server.js            (port 8080)      nebo   PORT=3000 node server.js
// Data se ukládají do data/db.json (zálohuj ho jako obyčejný soubor).
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const PORT = +process.env.PORT || +process.argv[2] || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const DATA = process.env.HOF_DATA || path.join(ROOT, 'data', 'db.json');

// ------------------------------------------------------------ úložiště
const LIM = { laps: { docs: 5000, bytes: 20e3 }, ghosts: { docs: 800, bytes: 900e3 }, hist: { docs: 5000, bytes: 120e3 } };
let db = { laps: Object.create(null), ghosts: Object.create(null), hist: Object.create(null), users: Object.create(null), friends: Object.create(null), career: Object.create(null) };
try {
  const j = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  for (const c of [...Object.keys(LIM), 'users', 'friends', 'career']) if (j && j[c] && typeof j[c] === 'object') for (const k of Object.keys(j[c])) db[c][k] = j[c][k];
  if (j && Array.isArray(j.chat)) db.chat = j.chat;
  if (j && j.home && typeof j.home === 'object') db.home = j.home;
  if (j && j.sr71 && typeof j.sr71 === 'object') db.sr71 = j.sr71;
  if (j && j.c17x && typeof j.c17x === 'object') db.c17x = j.c17x;
  if (j && j.cars && typeof j.cars === 'object') { db.cars = Object.create(null); for (const k of Object.keys(j.cars)) db.cars[k] = j.cars[k]; }
  if (j && j.wheels && typeof j.wheels === 'object') { db.wheels = Object.create(null); for (const k of Object.keys(j.wheels)) db.wheels[k] = j.wheels[k]; }   // disky do obchodu (metadata; modely v <data>/wheels/)   // komunitní auta z editoru (metadata; modely leží v <data>/cars/)                // chat (posledních 100 zpráv) – dřív se po restartu ztrácel
  console.log('Načteno z', DATA, '–', Object.keys(db.laps).length, 'časů');
} catch (e) { if (e.code !== 'ENOENT') console.warn('Data se nepodařilo načíst:', e.message); }
let saveT = null;
function saveSoon() {
  if (saveT) return;
  saveT = setTimeout(() => {
    saveT = null;
    try { fs.mkdirSync(path.dirname(DATA), { recursive: true }); const tmp = DATA + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, DATA); }
    catch (e) { console.warn('Uložení selhalo:', e.message); }
  }, 1500);
}
function flushNow() { if (saveT) { clearTimeout(saveT); saveT = null; } try { fs.mkdirSync(path.dirname(DATA), { recursive: true }); fs.writeFileSync(DATA, JSON.stringify(db)); } catch (e) { } }
process.on('SIGINT', () => { flushNow(); process.exit(0); });
process.on('SIGTERM', () => { flushNow(); process.exit(0); });

// ------------------------------------------------------------ pomocné
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream' };
const gzCache = new Map();
function sendFile(req, res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('404'); return; }
    const ext = path.extname(file).toLowerCase(), type = MIME[ext] || 'application/octet-stream';
    const fw = file.replace(/\\/g, '/'), h = { 'content-type': type, 'cache-control': /\/media\//.test(fw) ? 'public, max-age=604800, immutable' : /\/models\/|\/lib\//.test(fw) ? 'public, max-age=86400' : 'no-cache' };
    // video (načítací obrazovka): rozsahy bajtů – Safari bez nich video nepřehraje
    if (/^video\//.test(type)) { h['accept-ranges'] = 'bytes'; const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      if (m && (m[1] || m[2])) { let a = m[1] ? +m[1] : Math.max(0, st.size - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
        if (a >= st.size || a > b) { res.writeHead(416, { 'content-range': 'bytes */' + st.size }); res.end(); return; }
        h['content-range'] = 'bytes ' + a + '-' + b + '/' + st.size; h['content-length'] = b - a + 1; res.writeHead(206, h); fs.createReadStream(file, { start: a, end: b }).pipe(res); return; } }
    const gz = /gzip/.test(req.headers['accept-encoding'] || '') && /\.(html|js|txt|json|css|svg)$/.test(ext) && st.size > 1024;
    if (!gz) { h['content-length'] = st.size; res.writeHead(200, h); fs.createReadStream(file).pipe(res); return; }
    const key = file + ':' + st.mtimeMs;
    let buf = gzCache.get(key);
    if (!buf) { try { buf = zlib.gzipSync(fs.readFileSync(file), { level: 6 }); } catch (e) { res.writeHead(500); res.end(); return; } gzCache.set(key, buf); }
    h['content-encoding'] = 'gzip'; h['content-length'] = buf.length; h['vary'] = 'accept-encoding'; res.writeHead(200, h); res.end(buf);
  });
}
const BLOCK = /(^|\/)(\.|server\.js|mp\.js|voice\.js|sfx\.js|career\.js(?!on)|Dockerfile|fly\.toml|FLY\.md|RAILWAY\.md|gitignore\.txt|data\/|tools\/|node_modules\/|README|package)/i;
function serveStatic(req, res, urlPath) {
  let p = decodeURIComponent(urlPath.split('?')[0]);
  if (p === '/' || p === '' || p === '/editor' || p === '/editor/') p = '/index.html';   // /editor = hra v režimu editoru modelů
  if (p === '/mapa' || p === '/mapa/') p = '/mapa.html';                                    // /mapa = editor mapy Broumova (jen admin)
  const rel = path.normalize(p).replace(/^([/\\])+/, '');
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || BLOCK.test(rel.replace(/\\/g, '/'))) { res.writeHead(404); res.end('404'); return; }
  sendFile(req, res, file);
}
function json(res, code, obj) { const s = JSON.stringify(obj); res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(s) }); res.end(s); }
function body(req, max) {
  return new Promise((ok, no) => {
    let n = 0, over = false; const ch = [];
    req.on('data', c => { n += c.length; if (over) return; if (n > max) { over = true; ch.length = 0; no(new Error('big')); } else ch.push(c); });
    req.on('end', () => { if (over) return; try { ok(JSON.parse(Buffer.concat(ch).toString('utf8') || 'null')); } catch (e) { no(e); } });
    req.on('error', no);
  });
}
const ipOf = req => (process.env.TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '') || req.socket.remoteAddress || '?';
// jednoduchý limit zápisů: 120 požadavků / 10 s na IP
const rl = new Map();
function limited(ip, cap) { const t = Date.now(), r = rl.get(ip) || { t, n: 0 }; if (t - r.t > 10000) { r.t = t; r.n = 0; } r.n++; rl.set(ip, r); return r.n > cap; }
setInterval(() => { const t = Date.now(); for (const [k, r] of rl) if (t - r.t > 30000) rl.delete(k); }, 30000).unref();
// veřejná tabulka: stejná pravidla jako ve hře (jméno + auto + čas 3 s … 2 h), navíc rozumné délky; cokoli jiného server odmítne
const okLap = d => typeof d.name === 'string' && d.name.length > 0 && d.name.length <= 80 && typeof d.car === 'string' && d.car.length > 0 && d.car.length <= 120 &&
  typeof d.best === 'number' && isFinite(d.best) && d.best > 3 && d.best < 7200;
const okId = s => typeof s === 'string' && s.length > 0 && s.length <= 200 && s !== '__proto__' && s !== 'constructor' && s !== 'prototype';

// ------------------------------------------------------------ přejmenovaná auta (staré časy se převedou na nové názvy)
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'x';
const RENAMES = [['Jeep Cherokee XJ 1989', 'Bizon XJ 1989'], ['Jeep Cherokee XJ (zjednodušený)', 'Bizon XJ (zjednodušený)'], ['Pagani Zonda', 'Zefiro V12'],
  ['Lexus LFA Widebody', 'Raijin V10 Widebody'], ['Lexus LFA', 'Raijin V10'], ['Bugatti Chiron', 'Tempesta W16'], ['Ferrari F430', 'Rosso V8'],
  ['Fiesta R5 Rally', 'Strada R5 Rally'], ['Rallye Special WRC', 'Rallye Special RX'], ['Aston Martin DB9', 'Albion GT9']];
function renameCar(car) { if (typeof car !== 'string') return car; for (const [o, n] of RENAMES) if (car === o || car.startsWith(o + ' ')) return n + car.slice(o.length); return car; }
(function migrateCars() {
  let moved = 0;
  for (const c of ['laps', 'hist']) for (const id of Object.keys(db[c])) {
    const d = db[c][id]; if (!d || typeof d !== 'object' || typeof d.car !== 'string') continue;
    const car = renameCar(d.car); if (car === d.car) continue;
    const nid = slug(d.name) + '~' + slug(car); d.car = car; delete db[c][id];
    if (!(nid in db[c]) || (c === 'laps' && db[c][nid].best > d.best)) db[c][nid] = d;
    if (c === 'laps' && db.ghosts[id]) { if (!(nid in db.ghosts)) db.ghosts[nid] = db.ghosts[id]; delete db.ghosts[id]; }
    moved++;
  }
  if (moved) { console.log('Přejmenovaná auta: převedeno', moved, 'záznamů'); saveSoon(); }
})();

// ------------------------------------------------------------ hráči: přihlášení přezdívkou (+ volitelný PIN)
// Přezdívka patří tomu, kdo si ji založil: dostane tajný token (uložený v prohlížeči). Bez tokenu nebo PINu nikdo jiný
// pod jeho přezdívkou časy nezapíše ani nesmaže. PIN slouží k přihlášení z jiného zařízení.
const crypto = require('crypto');
const MAX_USERS = 5000, MAX_TOKENS = 12;
const ADMIN_KEY = process.env.ADMIN_KEY || '';
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const cleanNick = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
const pinHash = (u, pin) => sha(u.salt + '|' + String(pin));
function sameHex(a, b) { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); }
function userOf(req) {                 // hlavička  x-hof-auth: <slug přezdívky>:<token>
  const h = String(req.headers['x-hof-auth'] || ''), i = h.indexOf(':'); if (i < 1) return null;
  const s = h.slice(0, i), t = h.slice(i + 1), u = db.users[s];
  if (!u || !t || !Object.prototype.hasOwnProperty.call(db.users, s)) return null;
  const th = sha(t); return u.toks.some(x => sameHex(x, th)) ? s : null;
}
const isAdmin = req => !!ADMIN_KEY && sameHex(sha(req.headers['x-hof-admin'] || ''), sha(ADMIN_KEY));
// kdo smí zapsat / smazat dokument: id je vždy  <slug hráče>~<slug auta>
const ownerOfId = id => String(id).split('~')[0];
function newToken(u) { const t = crypto.randomBytes(24).toString('base64url'); u.toks.push(sha(t)); if (u.toks.length > MAX_TOKENS) u.toks.splice(0, u.toks.length - MAX_TOKENS); return t; }
async function auth(req, res, what, ip) {
  if (limited(ip + '/a', 20)) return json(res, 429, { error: 'rate', msg: 'Moc pokusů, chvilku počkej.' });
  let d; try { d = await body(req, 2000); } catch (e) { return json(res, 400, { error: 'doc' }); }
  if (!d || typeof d !== 'object') return json(res, 400, { error: 'doc' });
  const nick = cleanNick(d.nick), s = slug(nick), pin = d.pin == null ? '' : String(d.pin).trim();
  if (what === 'login') {
    if (nick.length < 2 || s === 'x' || s.length < 2) return json(res, 400, { error: 'nick', msg: 'Přezdívka musí mít aspoň 2 písmena nebo číslice.' });
    if (pin && (pin.length < 4 || pin.length > 40)) return json(res, 400, { error: 'pin', msg: 'PIN musí mít 4 až 40 znaků.' });
    if (s === '__proto__' || s === 'constructor' || s === 'prototype') return json(res, 400, { error: 'nick', msg: 'Tuhle přezdívku použít nejde.' });
    let u = Object.prototype.hasOwnProperty.call(db.users, s) ? db.users[s] : null;
    if (!u) {
      if (Object.keys(db.users).length >= MAX_USERS) return json(res, 507, { error: 'full', msg: 'Hráčů je už moc.' });
      u = db.users[s] = { nick, salt: crypto.randomBytes(12).toString('hex'), pin: null, toks: [], at: Date.now() };
      if (pin) u.pin = pinHash(u, pin);
      const token = newToken(u); saveSoon();
      return json(res, 200, { ok: 1, nick: u.nick, slug: s, token, hasPin: !!u.pin, created: 1 });
    }
    const t = d.token ? sha(d.token) : '';
    if (t && u.toks.some(x => sameHex(x, t))) return json(res, 200, { ok: 1, nick: u.nick, slug: s, token: d.token, hasPin: !!u.pin });
    if (!u.pin) return json(res, 409, { error: 'taken', msg: 'Přezdívka „' + u.nick + '“ už je obsazená. Vyber si jinou.' });
    if (!pin) return json(res, 401, { error: 'needpin', msg: 'Přezdívka „' + u.nick + '“ je chráněná PINem – zadej ho.' });
    if (!sameHex(pinHash(u, pin), u.pin)) return json(res, 401, { error: 'badpin', msg: 'Špatný PIN.' });
    const token = newToken(u); saveSoon();
    return json(res, 200, { ok: 1, nick: u.nick, slug: s, token, hasPin: true });
  }
  if (what === 'pin') {                // nastavení / změna PINu (jen přihlášený hráč)
    const me = userOf(req); if (!me) return json(res, 401, { error: 'auth', msg: 'Nejsi přihlášený.' });
    if (pin.length < 4 || pin.length > 40) return json(res, 400, { error: 'pin', msg: 'PIN musí mít 4 až 40 znaků.' });
    db.users[me].pin = pinHash(db.users[me], pin); saveSoon(); return json(res, 200, { ok: 1, hasPin: true });
  }
  if (what === 'logout') { const me = userOf(req); if (me) { const t = sha(String(req.headers['x-hof-auth']).slice(me.length + 1)); db.users[me].toks = db.users[me].toks.filter(x => !sameHex(x, t)); saveSoon(); } return json(res, 200, { ok: 1 }); }
  return json(res, 404, { error: 'unknown' });
}

// ------------------------------------------------------------ SSE
function sse(req, res) {
  res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'connection': 'keep-alive', 'x-accel-buffering': 'no' });
  res.write('retry: 2000\n\n');
}
const dbSubs = { laps: new Set(), ghosts: new Set(), hist: new Set() };
const dbTimers = {};
function snapshot(c) { return JSON.stringify({ docs: Object.keys(db[c]).map(id => ({ id, data: db[c][id] })) }); }
function dbChanged(c) {
  if (dbTimers[c] || !dbSubs[c].size) return;
  dbTimers[c] = setTimeout(() => { dbTimers[c] = null; const s = 'data: ' + snapshot(c) + '\n\n'; for (const r of dbSubs[c]) { try { r.write(s); } catch (e) { } } }, 120);
}
const peers = new Map();            // id -> { presence, seen }
const roomSubs = new Set();         // { res, id }
let roomDirty = false;
function roomMsgFor(id, list) { return 'data: ' + JSON.stringify({ peers: list.map(p => ({ peer: p.peer, kind: 'viewer', sameTab: p.peer === id, presence: p.presence })) }) + '\n\n'; }
function roomFlush() {
  if (!roomDirty) return; roomDirty = false;
  const list = []; for (const [peer, v] of peers) list.push({ peer, presence: v.presence });
  for (const c of roomSubs) { try { c.res.write(roomMsgFor(c.id, list)); } catch (e) { } }
}
setInterval(roomFlush, 100).unref();
setInterval(() => {                 // zapomeň hráče, kteří 12 s nic neposlali
  const t = Date.now(); for (const [k, v] of peers) if (t - v.seen > 12000) { peers.delete(k); roomDirty = true; }
  for (const c of roomSubs) { try { c.res.write(': ping\n\n'); } catch (e) { } }
}, 5000).unref();
const streams = new Map();          // ip -> počet otevřených streamů
function openStream(req, res, onClose) {
  const ip = ipOf(req), n = streams.get(ip) || 0;
  if (n >= 24) { res.writeHead(429); res.end(); return false; }
  streams.set(ip, n + 1);
  req.on('close', () => { streams.set(ip, Math.max(0, (streams.get(ip) || 1) - 1)); onClose(); });
  return true;
}

// ------------------------------------------------------------ multiplayer (přátelé, pozvánky, session)
const MP = require('./mp.js')({ db, saveSoon, json, body, limited, userOf, slug, dataDir: path.dirname(DATA) });
const VOICE = require('./voice.js')({ root: ROOT, dataDir: path.dirname(DATA), json, limited, ip: req => ipOf(req) });   // hlasy vysílačky (ElevenLabs)
const CAREER = require('./career.js')({ root: ROOT, db, save: saveSoon, json, limited, body, userOf });   // kariéra: peníze, auta, úpravy, závody
const SFXS = require('./sfx.js')({ root: ROOT, dataDir: path.dirname(DATA), json, limited, ip: req => ipOf(req) });   // nahrané zvuky motorů (ElevenLabs Sound Effects)

// ------------------------------------------------------------ mapa Broumova z editoru (/mapa): koncept, zveřejněná verze, starší verze
//   GET  /api/map/broumov            zveřejněná mapa (404 = hra použije maps/broumov.json)
//   GET  /api/map/broumov/draft      koncept (admin; bez konceptu zveřejněná)
//   POST /api/map/broumov/draft      uložit koncept (admin)
//   POST /api/map/broumov/publish    koncept → zveřejněná (předchozí zveřejněná se uloží jako verze)
//   GET  /api/map/broumov/versions   seznam verzí (admin)          POST /api/map/broumov/revert {id}  verze → zveřejněná i koncept
const MAPDIR = path.join(path.dirname(DATA), 'maps');
const mapFile = n => path.join(MAPDIR, 'broumov.' + n + '.json');
function mapVersions() { try { return fs.readdirSync(MAPDIR).map(f => /^broumov\.v(\d+)\.json$/.exec(f)).filter(Boolean).map(m => +m[1]).sort((a, b) => b - a) } catch (e) { return [] } }
async function mapApi(req, res, parts, ip) {
  if (parts[2] !== 'broumov') return json(res, 404, { error: 'map' });
  const op = parts[3] || '';
  if (!op && req.method === 'GET') { const f = mapFile('pub'); return fs.existsSync(f) ? sendFile(req, res, f) : json(res, 404, { error: 'none' }) }
  if (!isAdmin(req)) return json(res, 403, { error: 'admin', msg: 'Editor mapy je jen pro admina – zadej admin klíč.' });
  if (limited(ip + '/map', 30)) return json(res, 429, { error: 'rate', msg: 'Moc požadavků, chvilku počkej.' });
  try { fs.mkdirSync(MAPDIR, { recursive: true }) } catch (e) { }
  if (op === 'draft' && req.method === 'GET') { for (const n of ['draft', 'pub']) { const f = mapFile(n); if (fs.existsSync(f)) { res.setHeader('x-map', n); return sendFile(req, res, f) } } return json(res, 404, { error: 'none' }) }
  if (op === 'draft' && req.method === 'POST') {
    let d; try { d = await body(req, 16e6) } catch (e) { return json(res, 413, { error: 'size', msg: 'Mapa je moc velká.' }) }
    if (!d || typeof d !== 'object' || !Array.isArray(d.roads) || !Array.isArray(d.b) || !d.hgrid) return json(res, 400, { error: 'doc', msg: 'Neplatná data mapy.' });
    d.savedAt = Date.now(); const f = mapFile('draft'), tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(d)); fs.renameSync(tmp, f);
    return json(res, 200, { ok: 1, at: d.savedAt });
  }
  if (op === 'publish' && req.method === 'POST') {
    const df = mapFile('draft'); if (!fs.existsSync(df)) return json(res, 400, { error: 'nodraft', msg: 'Nejdřív ulož koncept.' });
    const pf = mapFile('pub'); if (fs.existsSync(pf)) { const v = Date.now(); fs.copyFileSync(pf, mapFile('v' + v)); for (const o of mapVersions().slice(10)) try { fs.unlinkSync(mapFile('v' + o)) } catch (e) { } }
    fs.copyFileSync(df, pf + '.tmp'); fs.renameSync(pf + '.tmp', pf); return json(res, 200, { ok: 1, at: Date.now() });
  }
  if (op === 'versions' && req.method === 'GET') {
    const st = n => { try { const s = fs.statSync(mapFile(n)); return { at: s.mtimeMs, size: s.size } } catch (e) { return null } };
    return json(res, 200, { pub: st('pub'), draft: st('draft'), versions: mapVersions().map(v => ({ id: v, at: v, size: (st('v' + v) || {}).size || 0 })) });
  }
  if (op === 'revert' && req.method === 'POST') {
    let d; try { d = await body(req, 200) } catch (e) { return json(res, 400, { error: 'doc' }) }
    const id = d && String(d.id || ''); const src = id === 'orig' ? null : mapFile('v' + id.replace(/\D/g, ''));
    if (id === 'orig') { for (const n of ['pub', 'draft']) try { fs.unlinkSync(mapFile(n)) } catch (e) { } return json(res, 200, { ok: 1, orig: 1 }) }
    if (!fs.existsSync(src)) return json(res, 404, { error: 'version' });
    const pf = mapFile('pub'); if (fs.existsSync(pf)) fs.copyFileSync(pf, mapFile('v' + Date.now()));
    fs.copyFileSync(src, pf); fs.copyFileSync(src, mapFile('draft')); return json(res, 200, { ok: 1 });
  }
  return json(res, 405, { error: 'method' });
}

// ------------------------------------------------------------ komunitní auta z editoru modelů (/editor)
// metadata v db.cars, samotný model (OKM1 v base64) jako soubor <data>/cars/<id>.txt; ukládá přihlášený hráč (max 5 aut), maže autor nebo admin
const CARS_DIR = path.join(path.dirname(DATA), 'cars'), CAR_MAX = 16e6, CARS_PER_USER = 5, CARS_MAX = 400;
if (!db.cars) db.cars = Object.create(null);
const carId = s => /^[a-z0-9][a-z0-9-]{2,40}$/.test(String(s));
const carPub = (id, c) => ({ id, name: c.name, owner: c.owner, ownerNick: c.ownerNick, cfg: c.cfg, at: c.at, size: c.size, base: c.base || null, override: c.override || null, v: c.v || 1 });
async function cars(req, res, parts, ip) {
  const id = parts[2];
  if (req.method === 'GET' && !id) return json(res, 200, { cars: Object.keys(db.cars).map(k => carPub(k, db.cars[k])).sort((a, b) => a.at - b.at) });
  if (id && !carId(id)) return json(res, 400, { error: 'id' });
  if (req.method === 'GET' && parts[3] === 'model') {
    const c = db.cars[id]; if (!c) return json(res, 404, { error: 'none' });
    const f = path.join(CARS_DIR, id + '.txt');
    return fs.stat(f, (err, st) => { if (err) return json(res, 404, { error: 'file' });
      const gz = /gzip/.test(req.headers['accept-encoding'] || ''), h = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache', etag: '"' + (c.v || 1) + '-' + st.size + '"' };
      if (req.headers['if-none-match'] === h.etag) { res.writeHead(304, h); return res.end(); }
      if (!gz) { h['content-length'] = st.size; res.writeHead(200, h); return fs.createReadStream(f).pipe(res); }
      h['content-encoding'] = 'gzip'; h.vary = 'accept-encoding'; res.writeHead(200, h); fs.createReadStream(f).pipe(zlib.createGzip({ level: 4 })).pipe(res); });
  }
  if (req.method === 'GET') { const c = db.cars[id]; return c ? json(res, 200, carPub(id, c)) : json(res, 404, { error: 'none' }); }
  const me = userOf(req), adm = isAdmin(req);
  if (!adm) return json(res, 403, { error: 'admin', msg: 'Editor aut je jen pro admina – zadej admin klíč.' });   // editor zamčený pro admina
  if (limited(ip + '/c', 10)) return json(res, 429, { error: 'rate', msg: 'Moc požadavků, chvilku počkej.' });
  if (req.method === 'DELETE') {
    const c = db.cars[id]; if (!c) return json(res, 200, { ok: 1 });
    if (!adm && c.owner !== me) return json(res, 403, { error: 'owner', msg: 'Smazat může jen autor auta.' });
    delete db.cars[id]; try { fs.unlinkSync(path.join(CARS_DIR, id + '.txt')); } catch (e) { } saveSoon(); return json(res, 200, { ok: 1 });
  }
  if (req.method !== 'PUT' && req.method !== 'POST') return json(res, 405, { error: 'method' });
  let d; try { d = await body(req, CAR_MAX + 60000); } catch (e) { return json(res, 413, { error: 'big', msg: 'Model je moc velký (max 16 MB) – zmenši počet trojúhelníků.' }); }
  if (!d || typeof d !== 'object' || typeof d.model !== 'string' || !d.cfg || typeof d.cfg !== 'object') return json(res, 400, { error: 'doc' });
  const model = d.model.replace(/\s+/g, '');
  if (model.length > CAR_MAX || !/^[A-Za-z0-9+/=]+$/.test(model)) return json(res, 400, { error: 'model', msg: 'Neplatný model.' });
  try { if (Buffer.from(model.slice(0, 8), 'base64').toString('latin1', 0, 4) !== 'OKM1') throw 0; } catch (e) { return json(res, 400, { error: 'model', msg: 'Model není ve formátu hry (OKM1).' }); }
  const name = cleanNick(String(d.name || '').slice(0, 40)).slice(0, 16) || 'Auto';
  const cfgS = JSON.stringify(d.cfg); if (cfgS.length > 8000) return json(res, 400, { error: 'cfg' });
  let cid = id, old = cid ? db.cars[cid] : null;
  // admin: úprava vestavěného auta přímo ve hře (override) – jedna úprava na vestavěné auto, přepisuje se
  const ovr = adm && typeof d.override === 'string' && d.override.trim() ? d.override.trim().slice(0, 60) : null;
  if (ovr) { const ex = Object.keys(db.cars).find(k => db.cars[k].override === ovr); if (ex) { cid = ex; old = db.cars[ex]; } else if (!old || old.override !== ovr) { old = null; const b = 'ovr-' + (slug(ovr).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'auto'); cid = b; let n = 2; while (db.cars[cid]) cid = b + '-' + n++; } }
  else if (old && old.override) { old = null; cid = null; }                      // uložit jako kopii, override nepřepisovat
  if (old && !adm && old.owner !== me) { old = null; cid = null; }               // cizí auto: uloží se jako kopie
  if (!old && !ovr) {
    const mine = Object.keys(db.cars).filter(k => db.cars[k].owner === me).length;
    if (!adm && mine >= CARS_PER_USER) return json(res, 403, { error: 'limit', msg: 'Můžeš mít nejvýš ' + CARS_PER_USER + ' aut. Nejdřív nějaké smaž.' });
    if (Object.keys(db.cars).length >= CARS_MAX) return json(res, 507, { error: 'full', msg: 'Úložiště aut je plné.' });
    const base = slug(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'auto';
    cid = base.length >= 3 ? base : base + '-car'; let n = 2; while (db.cars[cid]) cid = base + '-' + n++;
  }
  try { fs.mkdirSync(CARS_DIR, { recursive: true }); const f = path.join(CARS_DIR, cid + '.txt'); fs.writeFileSync(f + '.tmp', model); fs.renameSync(f + '.tmp', f); }
  catch (e) { return json(res, 500, { error: 'disk', msg: 'Model se nepodařilo uložit.' }); }
  const owner = old ? old.owner : (me || 'admin');
  db.cars[cid] = { name, owner, ownerNick: old ? old.ownerNick : (me && db.users[me] ? db.users[me].nick : 'admin'), cfg: JSON.parse(cfgS), at: old ? old.at : Date.now(), size: model.length, base: d.base ? String(d.base).slice(0, 60) : (old && old.base) || null, override: ovr || null, v: (old ? old.v || 1 : 0) + 1 };
  saveSoon(); return json(res, 200, Object.assign({ ok: 1 }, carPub(cid, db.cars[cid])));
}

// ------------------------------------------------------------ disky do obchodu (editor modelů → záložka Disky): model disku z Tripa, cena v Dílně
// metadata v db.wheels, model (JSON: hi/lo úroveň, Int16 vrcholy, barvy, trojúhelníky v base64) v <data>/wheels/<id>.json, náhled <id>.png|webp
//   GET /api/wheels → { wheels:[{id,name,price,v,spec,at,tris}] }   GET /api/wheels/<id>/model   GET /api/wheels/<id>/thumb
//   PUT /api/wheels[/<id>] {name, price, spec, model:{hi,lo}, thumb:dataURL}  (jen admin)   DELETE /api/wheels/<id> (jen admin)
const WHEELS_DIR = path.join(path.dirname(DATA), 'wheels'), WHEEL_MAX = 3e6, WHEELS_MAX = 200;
if (!db.wheels) db.wheels = Object.create(null);
const wheelPub = (id, w) => ({ id, name: w.name, price: w.price, v: w.v || 1, spec: w.spec || {}, at: w.at, tris: w.tris || 0, th: w.th || '' });
const b64ok = s => typeof s === 'string' && s.length < WHEEL_MAX && /^[A-Za-z0-9+/=]*$/.test(s);
async function wheels(req, res, parts, ip) {
  const id = parts[2];
  if (req.method === 'GET' && !id) return json(res, 200, { wheels: Object.keys(db.wheels).map(k => wheelPub(k, db.wheels[k])).sort((a, b) => a.price - b.price || a.at - b.at) });
  if (id && !carId(id)) return json(res, 400, { error: 'id' });
  if (req.method === 'GET' && (parts[3] === 'model' || parts[3] === 'thumb')) {
    const w = db.wheels[id]; if (!w) return json(res, 404, { error: 'none' });
    const th = parts[3] === 'thumb', f = path.join(WHEELS_DIR, id + (th ? '.' + (w.th || 'png') : '.json'));
    return fs.stat(f, (err, st) => { if (err) return json(res, 404, { error: 'file' });
      const h = { 'content-type': th ? (w.th === 'webp' ? 'image/webp' : 'image/png') : 'application/json', 'cache-control': 'public, max-age=86400', etag: '"' + (w.v || 1) + '-' + st.size + '"' };
      if (req.headers['if-none-match'] === h.etag) { res.writeHead(304, h); return res.end(); }
      if (th || !/gzip/.test(req.headers['accept-encoding'] || '')) { h['content-length'] = st.size; res.writeHead(200, h); return fs.createReadStream(f).pipe(res); }
      h['content-encoding'] = 'gzip'; h.vary = 'accept-encoding'; res.writeHead(200, h); fs.createReadStream(f).pipe(zlib.createGzip({ level: 6 })).pipe(res); });
  }
  if (req.method === 'GET') { const w = db.wheels[id]; return w ? json(res, 200, wheelPub(id, w)) : json(res, 404, { error: 'none' }); }
  if (!isAdmin(req)) return json(res, 403, { error: 'admin', msg: 'Disky do obchodu přidává jen admin – zadej admin klíč.' });
  if (limited(ip + '/w', 20)) return json(res, 429, { error: 'rate', msg: 'Moc požadavků, chvilku počkej.' });
  if (req.method === 'DELETE') {
    if (db.wheels[id]) { const w = db.wheels[id]; delete db.wheels[id]; for (const x of ['.json', '.png', '.webp']) try { fs.unlinkSync(path.join(WHEELS_DIR, id + x)); } catch (e) { } void w; saveSoon(); }
    return json(res, 200, { ok: 1 });
  }
  if (req.method !== 'PUT' && req.method !== 'POST') return json(res, 405, { error: 'method' });
  let d; try { d = await body(req, WHEEL_MAX * 2.2); } catch (e) { return json(res, 413, { error: 'big', msg: 'Model disku je moc velký – zmenši počet trojúhelníků.' }); }
  if (!d || typeof d !== 'object' || !d.model || typeof d.model !== 'object') return json(res, 400, { error: 'doc' });
  const lv = {}; let tris = 0;
  for (const L of ['hi', 'lo']) {
    const q = d.model[L]; if (!q) continue;
    if (!b64ok(q.P) || !b64ok(q.C) || !b64ok(q.T) || (q.K != null && !b64ok(q.K))) return json(res, 400, { error: 'model', msg: 'Neplatný model disku.' });
    const nP = Buffer.byteLength(q.P, 'base64'), nC = Buffer.byteLength(q.C, 'base64'), nT = Buffer.byteLength(q.T, 'base64'), w32 = !!q.T32;
    if (!nP || nP % 6 || nC !== nP / 2 || nT % (w32 ? 12 : 6)) return json(res, 400, { error: 'model', msg: 'Model disku je poškozený.' });
    const nt = nT / (w32 ? 12 : 6); if (nt > 60000) return json(res, 400, { error: 'model', msg: 'Disk má moc trojúhelníků (max 60 000).' });
    lv[L] = { P: q.P, C: q.C, T: q.T, T32: w32 ? 1 : 0, K: typeof q.K === 'string' ? q.K : undefined, g: Math.max(0, Math.min(nt, +q.g || nt)) }; if (L === 'hi') tris = nt;
  }
  if (!lv.hi) return json(res, 400, { error: 'model', msg: 'Chybí model disku.' });
  const sp = d.spec && typeof d.spec === 'object' ? d.spec : {}, num = (x, a, b, def) => { x = +x; return isFinite(x) ? Math.max(a, Math.min(b, x)) : def; };
  const spec = { a: num(sp.a, .05, 3, .45), mt: num(sp.mt, 0, 1, .8), ro: num(sp.ro, .02, 1, .3) };
  // tvar disku, průměr v palcích, pneumatika a návrh disku z editoru (vše volitelné)
  { const opt = (k, a, b, def) => { if (sp[k] == null) return; const v = num(sp[k], a, b, def); if (v !== def) spec[k] = v; };
    opt('dish', 0, 1, 0); opt('lip', 0, .35, 0); opt('cs', .5, 1.6, 1); opt('sp', .4, 1.7, 1); opt('dz', .6, 1.6, 1); opt('sp0', -7, 7, 0); opt('rf', .8, 1.2, 1); opt('wf', .7, 1.3, 1); opt('bd', 0, .05, 0);   // usazení pneu vůči disku
    if (sp.spN) { const v = Math.round(num(sp.spN, 0, 16, 0)); if (v >= 3) spec.spN = v; } if (sp.in) { const v = Math.round(num(sp.in, 0, 26, 0)); if (v >= 12) spec.in = v; }
    const hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined;
    if (sp.ty && typeof sp.ty === 'object') { const t = sp.ty, o = { sh: t.sh === 's' || t.sh === 'b' ? t.sh : 'n' }, tx = String(t.tx == null ? '' : t.tx).replace(/[\u0000-\u001f\u007f<>\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 28);
      if (tx) o.tx = tx; if (hex(t.tc)) o.tc = hex(t.tc); const ws = Math.round(num(t.ws, 0, 3, 0)); if (ws) o.ws = ws; if (hex(t.wc)) o.wc = hex(t.wc); if (o.sh !== 'n' || o.tx || o.ws) spec.ty = o; }
    if (sp.ds && typeof sp.ds === 'object') { const q = sp.ds, ST = ['str', 'spl', 'y', 'mesh', 'tur', 'dish']; spec.ds = { n: Math.round(num(q.n, 3, 12, 5)), st: ST.includes(q.st) ? q.st : 'str', w: num(q.w, .3, 2, 1), t: num(q.t, .4, 2, 1), tw: num(q.tw, 0, 1, 0), cap: num(q.cap, .14, .34, .22), b: Math.round(num(q.b, 4, 6, 5)), c: hex(q.c) || '#c9ccd0' }; } }
  const name = cleanNick(String(d.name || '').slice(0, 40)).slice(0, 24) || 'Disk', price = Math.round(num(d.price, 0, 5e6, 15000) / 100) * 100;
  let wid = id, old = wid ? db.wheels[wid] : null;
  if (!old) {
    if (Object.keys(db.wheels).length >= WHEELS_MAX) return json(res, 507, { error: 'full', msg: 'Úložiště disků je plné.' });
    const base = slug(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'disk';
    wid = base.length >= 3 ? base : base + '-disk'; let n = 2; while (db.wheels[wid]) wid = base + '-' + n++;
  }
  let th = old ? old.th || '' : '';
  try {
    fs.mkdirSync(WHEELS_DIR, { recursive: true });
    const f = path.join(WHEELS_DIR, wid + '.json'); fs.writeFileSync(f + '.tmp', JSON.stringify({ v: 1, spec, hi: lv.hi, lo: lv.lo })); fs.renameSync(f + '.tmp', f);
    const m = typeof d.thumb === 'string' && d.thumb.length < 400000 && /^data:image\/(png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(d.thumb);
    if (m) { for (const x of ['.png', '.webp']) try { fs.unlinkSync(path.join(WHEELS_DIR, wid + x)); } catch (e) { } fs.writeFileSync(path.join(WHEELS_DIR, wid + '.' + m[1]), Buffer.from(m[2], 'base64')); th = m[1]; }
  } catch (e) { return json(res, 500, { error: 'disk', msg: 'Disk se nepodařilo uložit.' }); }
  db.wheels[wid] = { name, price, spec, at: old ? old.at : Date.now(), v: (old ? (old.v || 1) : 0) + 1, tris, th };
  saveSoon(); return json(res, 200, Object.assign({ ok: 1 }, wheelPub(wid, db.wheels[wid])));
}

// ------------------------------------------------------------ SR-71 Blackbird: událost serveru na letišti Broumov
//   Server ji spouští nepravidelně (30–80 min po konci předchozí), admin ji může spustit nebo zrušit kdykoli.
//   Celý průběh si každý klient spočítá z času začátku t0: 12 min příprava (vrata hangáru, tahač, cisterna, posádka, startovací vozík, start motorů,
//   pojíždění) → vzlet → průlet nad městem → návrat, přistání s padákem → zpět do hangáru. LEN = délka celé akce (s rezervou).
//   GET /api/sr71 → { t: čas serveru, cur: { id, t0, by } | null, next, len };  POST /api/sr71 { act: 'start' | 'stop' } (jen admin)
const SR71 = { LEN: 1800, MIN: 30 * 60e3, MAX: 80 * 60e3, TO: 720 };
const srRnd = (a, b) => Math.round(a + Math.random() * (b - a));
// dráhu a jižní pojezd používá Globemaster C-17 podle hodin (cyklus 20 min, airshow.js): přílet 80–135 s, odlet 756–850 s. Začátek akce se posune
// o pár sekund až minut, aby SR-71 od vyjetí na pojezd (−85 s) do odlepení (+25 s) měl dráhu volnou a vzlétl přesně 12 min po začátku.
const SR_BUSY = [[80, 135], [756, 850]];
function srFree(T) { for (let d = -85; d <= 25; d += 5) { const c = (((T + d) % 1200) + 1200) % 1200; for (const w of SR_BUSY) if (c >= w[0] && c <= w[1]) return false; } return true; }
function srT0(t) { let t0 = Math.round((t + 4000) / 1000) * 1000; for (let k = 0; k < 200 && !srFree(t0 / 1000 + SR71.TO); k++) t0 += 5000; return t0; }
function srNow() { const t = Date.now(); let s = db.sr71; if (!s || typeof s !== 'object') s = db.sr71 = { cur: null, next: t + srRnd(8 * 60e3, 25 * 60e3), n: 0 };
  if (s.cur && t > s.cur.t0 + SR71.LEN * 1000) { s.cur = null; saveSoon(); } if (!s.next) s.next = t + srRnd(SR71.MIN, SR71.MAX); return s; }
function srStart(by) { const s = srNow(), t = Date.now(); s.n = (s.n || 0) + 1; s.cur = { id: s.n, t0: srT0(t), by }; s.next = s.cur.t0 + SR71.LEN * 1000 + srRnd(SR71.MIN, SR71.MAX); saveSoon(); return s; }
setInterval(() => { const s = srNow(); if (s.cur || Date.now() < s.next) return; const c = db.c17x && db.c17x.cur; if (c && Date.now() < c.t0 + 1800e3) { s.next = Date.now() + 10 * 60e3; return; } srStart('server'); }, 15000).unref();   // ne zároveň s havárií C-17
const srPub = adm => { const s = srNow(), o = { t: Date.now(), cur: s.cur, len: SR71.LEN }; if (adm) o.next = s.next; return o; };   // kdy přijde další akce, ví jen admin
async function sr71(req, res, ip) {
  if (req.method === 'GET') { if (limited(ip + '/sr', 120)) return json(res, 429, { error: 'rate' }); return json(res, 200, srPub(isAdmin(req))); }
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  if (!isAdmin(req)) return json(res, 403, { error: 'admin' });
  let d; try { d = await body(req, 500); } catch (e) { return json(res, 400, { error: 'doc' }); }
  const s = srNow();
  if (d && d.act === 'start') { if (s.cur && !d.force) return json(res, 409, Object.assign({ error: 'běží' }, srPub(1))); srStart('admin'); return json(res, 200, srPub(1)); }
  if (d && d.act === 'stop') { s.cur = null; s.next = Date.now() + srRnd(SR71.MIN, SR71.MAX); saveSoon(); return json(res, 200, srPub(1)); }
  return json(res, 400, { error: 'act' });
}

// ------------------------------------------------------------ havárie Globemasteru C-17 v Broumově (událost serveru)
//   Server ji spouští nepravidelně (40–100 min po konci předchozí, ne zároveň s akcí SR-71), admin kdykoli. Pošle t0 a seed: z něj si každý hráč stejně
//   spočítá místo dopadu (airshow.js). Kdo první dojede k vraku, dostane 10 000 Kč do kariéry – rozhoduje první platný claim po dopadu.
//   GET /api/c17x → { t, cur: { id, t0, seed, by, win: {nick, at} | null } | null, len, next (jen admin) };  POST { act: start | stop | claim, id }
const CX = { LEN: 1800, MIN: 40 * 60e3, MAX: 100 * 60e3, TI: 30, PRIZE: 10000 };
function cxNow() { const t = Date.now(); let s = db.c17x; if (!s || typeof s !== 'object') s = db.c17x = { cur: null, next: t + srRnd(15 * 60e3, 35 * 60e3), n: 0 };
  if (s.cur && t > s.cur.t0 + CX.LEN * 1000) { s.cur = null; saveSoon(); } if (!s.next) s.next = t + srRnd(CX.MIN, CX.MAX); return s; }
function cxStart(by) { const s = cxNow(), t = Date.now(); s.n = (s.n || 0) + 1; s.cur = { id: s.n, t0: Math.round((t + 3000) / 1000) * 1000, seed: (Math.random() * 4294967295) >>> 0, by, win: null }; s.next = s.cur.t0 + CX.LEN * 1000 + srRnd(CX.MIN, CX.MAX); saveSoon(); return s; }
setInterval(() => { const s = cxNow(); if (s.cur || Date.now() < s.next) return; const sr = srNow(); if (sr.cur && Date.now() < sr.cur.t0 + SR71.LEN * 1000) { s.next = Date.now() + 10 * 60e3; return; } cxStart('server'); }, 15000).unref();
const cxPub = adm => { const s = cxNow(), o = { t: Date.now(), cur: s.cur, len: CX.LEN, prize: CX.PRIZE }; if (adm) o.next = s.next; return o; };
async function c17x(req, res, ip) {
  if (req.method === 'GET') { if (limited(ip + '/cx', 120)) return json(res, 429, { error: 'rate' }); return json(res, 200, cxPub(isAdmin(req))); }
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  let d; try { d = await body(req, 500); } catch (e) { return json(res, 400, { error: 'doc' }); }
  const s = cxNow();
  if (d && d.act === 'claim') {   // první u vraku: po dopadu, jen jednou za akci
    if (limited(ip + '/cxc', 8)) return json(res, 429, { error: 'rate' });
    const c = s.cur; if (!c || d.id !== c.id) return json(res, 404, Object.assign({ error: 'žádná akce' }, cxPub()));
    if (Date.now() < c.t0 + CX.TI * 1000) return json(res, 425, Object.assign({ error: 'ještě nespadl' }, cxPub()));
    if (c.win) return json(res, 409, Object.assign({ error: 'už má vítěze' }, cxPub()));
    const me = userOf(req), nick = me && db.users[me] ? (db.users[me].nick || me) : String(d.nick || 'Host').replace(/[<>]/g, '').slice(0, 24) || 'Host';
    c.win = { nick, slug: me || null, at: Date.now() }; let p = null; if (me) try { p = CAREER.credit(me, CX.PRIZE, 'c17x'); } catch (e) { }
    saveSoon(); return json(res, 200, Object.assign({ ok: 1, you: 1, prize: CX.PRIZE, money: p ? p.money : null }, cxPub()));
  }
  if (!isAdmin(req)) return json(res, 403, { error: 'admin' });
  if (d && d.act === 'start') { if (s.cur && !d.force) return json(res, 409, Object.assign({ error: 'běží' }, cxPub(1))); cxStart('admin'); return json(res, 200, cxPub(1)); }
  if (d && d.act === 'stop') { s.cur = null; s.next = Date.now() + srRnd(CX.MIN, CX.MAX); saveSoon(); return json(res, 200, cxPub(1)); }
  return json(res, 400, { error: 'act' });
}

// ------------------------------------------------------------ API
// diagnostika z prohlížeče (zaseknuté načítání, chyby JS na telefonech) → řádek CLOG v logu serveru (Railway); nejvýš 12 záznamů za 10 min z jedné adresy
const CLOGL = new Map();
async function clog(req, res, ip) {
  const t = Date.now(), r = CLOGL.get(ip) || { t, n: 0 }; if (t - r.t > 600000) { r.t = t; r.n = 0; } r.n++; CLOGL.set(ip, r);
  if (CLOGL.size > 5000) CLOGL.clear();
  let b = null; try { b = await body(req, 16000); } catch (e) { return json(res, 400, { error: 'body' }); }
  if (r.n <= 12 && b && typeof b === 'object') { const ipH = require('crypto').createHash('sha256').update(String(ip)).digest('hex').slice(0, 8); try { console.log('CLOG ' + JSON.stringify({ ip: ipH, at: new Date(t).toISOString(), d: b }).slice(0, 9000)); } catch (e) { } }
  return json(res, 200, { ok: 1 });
}
async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);      // ['api', …]
  const ip = ipOf(req);
  if (parts[1] === 'ping') return json(res, 200, { ok: 1, v: 3, auth: 1, mp: 1 });
  if (parts[1] === 'clog' && req.method === 'POST') return clog(req, res, ip);
  if (parts[1] === 'auth' && req.method === 'POST') return auth(req, res, parts[2], ip);
  if (parts[1] === 'mp') return MP.handle(req, res, parts, url, ip, openStream, sse);
  if (parts[1] === 'cars') return cars(req, res, parts, ip);
  if (parts[1] === 'wheels') return wheels(req, res, parts, ip);
  if (parts[1] === 'voice') return VOICE.handle(req, res, parts, url);
  if (parts[1] === 'sfx') return SFXS.handle(req, res, parts, url);
  if (parts[1] === 'career') return CAREER.handle(req, res, parts, url);
  if (parts[1] === 'map') return mapApi(req, res, parts, ip);
  if (parts[1] === 'sr71') return sr71(req, res, ip);
  if (parts[1] === 'c17x') return c17x(req, res, ip);
  if (parts[1] === 'home') {   // dům tvůrce v Broumově: auta vystavená v garáži (číst může každý, měnit jen admin)
    if (req.method === 'GET') return json(res, 200, { cars: (db.home && db.home.cars) || [] });
    if (req.method === 'POST') {
      if (!isAdmin(req)) return json(res, 403, { error: 'admin' });
      let d; try { d = await body(req, 2000); } catch (e) { return json(res, 400, { error: 'doc' }); }
      const L = Array.isArray(d && d.cars) ? d.cars.slice(0, 4).map(x => typeof x === 'string' ? x.slice(0, 60) : '') : null;
      if (!L) return json(res, 400, { error: 'cars' });
      db.home = { cars: L, at: Date.now() }; saveSoon(); return json(res, 200, { ok: 1, cars: L });
    }
    return json(res, 405, { error: 'method' });
  }
  if (parts[1] === 'admin' && req.method === 'GET') { if (limited(ip + '/a', 10)) return json(res, 429, { error: 'rate' }); return json(res, 200, { admin: isAdmin(req), set: !!ADMIN_KEY }); }   // ověření admin klíče (hlavička x-hof-admin)
  if (parts[1] === 'db' && LIM[parts[2]]) {
    const c = parts[2];
    if (parts[3] === 'stream' && req.method === 'GET') {
      if (!openStream(req, res, () => dbSubs[c].delete(res))) return;
      sse(req, res); dbSubs[c].add(res); res.write('data: ' + snapshot(c) + '\n\n'); return;
    }
    const id = parts.slice(3).join('/');
    if (!okId(id)) return json(res, 400, { error: 'id' });
    if (req.method === 'GET') { const d = db[c][id]; return json(res, 200, d === undefined ? { exists: false } : { exists: true, data: d }); }
    if (limited(ip, 120)) return json(res, 429, { error: 'rate' });
    // zapisovat a mazat smí jen přihlášený majitel přezdívky (nebo admin s ADMIN_KEY)
    const me = userOf(req), adm = isAdmin(req);
    if ((req.method === 'PUT' || req.method === 'DELETE') && !adm && (!me || ownerOfId(id) !== me))
      return json(res, me ? 403 : 401, { error: me ? 'owner' : 'auth', msg: me ? 'Cizí záznam' : 'Přihlas se přezdívkou' });
    if (req.method === 'PUT') {
      let d; try { d = await body(req, LIM[c].bytes); } catch (e) { return json(res, 413, { error: 'size' }); }
      if (!d || typeof d !== 'object' || Array.isArray(d)) return json(res, 400, { error: 'doc' });
      if (c === 'laps' && !okLap(d)) return json(res, 400, { error: 'lap' });
      if ((c === 'laps' || c === 'hist') && !adm && slug(d.name) !== me) return json(res, 403, { error: 'owner' });
      if (!(id in db[c]) && Object.keys(db[c]).length >= LIM[c].docs) return json(res, 507, { error: 'full' });
      db[c][id] = d; saveSoon(); dbChanged(c); return json(res, 200, { ok: 1 });
    }
    if (req.method === 'DELETE') { if (id in db[c]) { delete db[c][id]; saveSoon(); dbChanged(c); } return json(res, 200, { ok: 1 }); }
    return json(res, 405, { error: 'method' });
  }
  if (parts[1] === 'room') {
    if (parts[2] === 'stream' && req.method === 'GET') {
      const id = String(url.searchParams.get('id') || '').slice(0, 64); if (!okId(id)) return json(res, 400, { error: 'id' });
      const c = { res, id };
      if (!openStream(req, res, () => {            // spojení spadlo (zavřená záložka): po 3 s grace pauze hráče odeber
        roomSubs.delete(c);
        setTimeout(() => { for (const x of roomSubs) if (x.id === id) return; if (peers.delete(id)) roomDirty = true; }, 3000).unref();
      })) return;
      sse(req, res); roomSubs.add(c);
      const list = []; for (const [peer, v] of peers) list.push({ peer, presence: v.presence }); res.write(roomMsgFor(id, list)); return;
    }
    if (parts[2] === 'presence' && req.method === 'POST') {
      if (limited(ip + '/r', 400)) return json(res, 429, { error: 'rate' });
      let d; try { d = await body(req, 4000); } catch (e) { return json(res, 413, { error: 'size' }); }
      if (!d || !okId(d.id) || d.id.length > 64 || !d.presence || typeof d.presence !== 'object') return json(res, 400, { error: 'doc' });
      peers.set(d.id, { presence: d.presence, seen: Date.now() }); roomDirty = true; return json(res, 200, { ok: 1 });
    }
    if (parts[2] === 'leave' && req.method === 'POST') {
      let d = null; try { d = await body(req, 500); } catch (e) { }
      if (d && okId(d.id) && peers.delete(d.id)) roomDirty = true; return json(res, 200, { ok: 1 });
    }
  }
  json(res, 404, { error: 'unknown' });
}

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
    res.setHeader('permissions-policy', 'camera=(), microphone=(), geolocation=()');
    if (url.pathname === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }); res.end('ok'); return; }   // kontrola zdraví pro Fly / load balancer
    if (url.pathname.startsWith('/api/')) { api(req, res, url).catch(e => { try { json(res, 500, { error: 'server' }); } catch (x) { } }); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
    serveStatic(req, res, url.pathname);
  } catch (e) { try { res.writeHead(400); res.end(); } catch (x) { } }
});
server.on('upgrade', (req, sock) => {                // WebSocket pro polohy aut v multiplayer session
  sock.on('error', () => { });
  try { const url = new URL(req.url, 'http://x'); if (url.pathname === '/api/mp/ws') return MP.upgrade(req, sock, url); } catch (e) { }
  try { sock.end('HTTP/1.1 404 Not Found\r\nconnection: close\r\n\r\n'); } catch (e) { }
});
server.listen(PORT, HOST, () => console.log('HOF-ONE běží na http://' + (HOST === '0.0.0.0' ? 'localhost' : HOST) + ':' + PORT + '  (Ctrl+C = konec)'));
