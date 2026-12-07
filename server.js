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
let db = { laps: Object.create(null), ghosts: Object.create(null), hist: Object.create(null), users: Object.create(null), friends: Object.create(null) };
try {
  const j = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  for (const c of [...Object.keys(LIM), 'users', 'friends']) if (j && j[c] && typeof j[c] === 'object') for (const k of Object.keys(j[c])) db[c][k] = j[c][k];
  if (j && Array.isArray(j.chat)) db.chat = j.chat;                // chat (posledních 100 zpráv) – dřív se po restartu ztrácel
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
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream' };
const gzCache = new Map();
function sendFile(req, res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('404'); return; }
    const ext = path.extname(file).toLowerCase(), type = MIME[ext] || 'application/octet-stream';
    const h = { 'content-type': type, 'cache-control': /\/models\/|\/lib\//.test(file.replace(/\\/g, '/')) ? 'public, max-age=86400' : 'no-cache' };
    const gz = /gzip/.test(req.headers['accept-encoding'] || '') && /\.(html|js|txt|json|css|svg)$/.test(ext) && st.size > 1024;
    if (!gz) { h['content-length'] = st.size; res.writeHead(200, h); fs.createReadStream(file).pipe(res); return; }
    const key = file + ':' + st.mtimeMs;
    let buf = gzCache.get(key);
    if (!buf) { try { buf = zlib.gzipSync(fs.readFileSync(file), { level: 6 }); } catch (e) { res.writeHead(500); res.end(); return; } gzCache.set(key, buf); }
    h['content-encoding'] = 'gzip'; h['content-length'] = buf.length; h['vary'] = 'accept-encoding'; res.writeHead(200, h); res.end(buf);
  });
}
const BLOCK = /(^|\/)(\.|server\.js|mp\.js|Dockerfile|fly\.toml|FLY\.md|RAILWAY\.md|gitignore\.txt|data\/|tools\/|node_modules\/|README|package)/i;
function serveStatic(req, res, urlPath) {
  let p = decodeURIComponent(urlPath.split('?')[0]);
  if (p === '/' || p === '') p = '/index.html';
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

// ------------------------------------------------------------ API
async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);      // ['api', …]
  const ip = ipOf(req);
  if (parts[1] === 'ping') return json(res, 200, { ok: 1, v: 3, auth: 1, mp: 1 });
  if (parts[1] === 'auth' && req.method === 'POST') return auth(req, res, parts[2], ip);
  if (parts[1] === 'mp') return MP.handle(req, res, parts, url, ip, openStream, sse);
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
