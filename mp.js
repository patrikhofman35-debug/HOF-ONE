// HOF-ONE multiplayer: přátelé, pozvánky a závodní session (max 4 hráči na trati)
//   * přátelé se ukládají do db.friends (přežijí restart), session a pozvánky jsou jen v paměti
//   * každý přihlášený hráč má jeden živý kanál (SSE)  /api/mp/stream?t=<lístek>  – server mu posílá celý jeho stav
//   * závod: hostitel spustí odpočet, všichni startují ve stejný okamžik (serverový čas), po dojetí posílají celkový čas
//   * polohy aut v session jdou přes WebSocket  /api/mp/ws?t=<lístek>  – server je jen přeposílá ostatním členům session
//     (soupeři jsou normální auta s kolizemi; každý klient počítá srážky se soupeři u sebe).
'use strict';
const crypto = require('crypto');

module.exports = function mp(ctx) {
  const { db, saveSoon, json, body, limited, userOf, slug } = ctx;
  if (!db.friends) db.friends = Object.create(null);
  if (!Array.isArray(db.chat)) db.chat = [];                      // chat na hlavní stránce: posledních 100 zpráv (ukládá se do db.json, živý kanál)
  const CHAT_MAX = 100, CHAT_LEN = 200, chatLast = new Map();
  // trvalý archiv chatu: každá zpráva navždy, po řádcích do <data>/chat-archive.jsonl (vedle db.json, tj. na disku /data);
  // každá zpráva nese verzi hry (v), která na serveru běžela, když byla napsaná
  const fs = require('fs'), path = require('path');
  const VER = (() => { try { const m = /HOF_VERSION\s*=\s*'([^']+)'/.exec(fs.readFileSync(path.join(__dirname, 'version.js'), 'utf8')); return m ? m[1] : ''; } catch (e) { return ''; } })();
  const ARCH = path.join(ctx.dataDir || path.join(__dirname, 'data'), 'chat-archive.jsonl');
  const chatAll = [];
  try { for (const l of fs.readFileSync(ARCH, 'utf8').split('\n')) { if (!l.trim()) continue; try { const m = JSON.parse(l); if (m && m.id) chatAll.push(m); } catch (e) { } } }
  catch (e) { if (e.code === 'ENOENT') { try { fs.mkdirSync(path.dirname(ARCH), { recursive: true }); if (db.chat.length) fs.writeFileSync(ARCH, db.chat.map(m => JSON.stringify(m)).join('\n') + '\n'); for (const m of db.chat) chatAll.push(m); } catch (x) { console.warn('chat archiv:', x.message); } } else console.warn('chat archiv:', e.message); }
  { const ids = new Set(chatAll.map(m => m.id)), miss = db.chat.filter(m => m && m.id && !ids.has(m.id)); if (miss.length) { for (const m of miss) chatAll.push(m); try { fs.appendFileSync(ARCH, miss.map(m => JSON.stringify(m)).join('\n') + '\n'); } catch (e) { } } }
  let archQ = Promise.resolve();
  function archAdd(m) { chatAll.push(m); const line = JSON.stringify(m) + '\n'; archQ = archQ.then(() => fs.promises.appendFile(ARCH, line)).catch(e => console.warn('chat archiv:', e.message)); }

  const MAX_MEMBERS = 4, MAX_LOBBY = 10, MAX_SESS = 200, MAX_FRIENDS = 200, MAX_REQ = 100;
  const MAPS = ['okruh', 'rally', 'hill', 'trial'];                  // letiště nemá závod
  const ONE_RUN = { hill: 1, trial: 1 };                            // hillclimb a trial = jeden výjezd
  const FREE_MAP = 'hill';                                          // společná volná jízda jen na Hillclimbu
  const COUNTDOWN_MS = 6000, FINISH_WAIT_MS = 4 * 60000, LEAVE_GRACE_MS = 60000, INVITE_TTL = 15 * 60000;
  const SECRET = process.env.MP_SECRET || crypto.randomBytes(32).toString('hex');
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const nickOf = s => (has(db.users, s) && db.users[s].nick) || s;
  const cleanTxt = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  // popis auta pro vykreslení u soupeřů: jméno vozu z garáže, kit, barva, rozměry, hmotnost
  const num = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  function cleanCv(c) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
    const d = Array.isArray(c.d) ? c.d.slice(0, 3).map(x => Math.round(num(x, .5, 12, 3) * 100) / 100) : [4.4, 1.9, 1.4];
    while (d.length < 3) d.push(1.5);
    const bx = Array.isArray(c.b) && c.b.length === 6 ? c.b.map((x, i) => Math.round(num(x, i < 3 ? -8 : .2, i < 3 ? 8 : 6, i < 3 ? 0 : 1) * 1000) / 1000) : null;   // kolizní kvádr v rámu auta: střed + poloviny
    // vzhledové úpravy z dílny (lak, disky, spoiler, skla, světla, neon, plamen) – jen známé klíče a krátké hodnoty
    let v = null; if (c.v && typeof c.v === 'object' && !Array.isArray(c.v)) { for (const k of ['fin', 'rim', 'rh', 'wing', 'tint', 'light', 'neon', 'flame']) { const x = c.v[k]; if (typeof x === 'string' && /^[a-z0-9-]{1,8}$/.test(x)) (v = v || {})[k] = x; } if (typeof c.v.rimm === 'string' && /^[a-z0-9][a-z0-9-]{2,40}$/.test(c.v.rimm)) (v = v || {}).rimm = c.v.rimm; }
    return { n: cleanTxt(c.n, 60), k: Math.round(num(c.k, 0, 9, 0)), p: Math.round(num(c.p, 0, 0xffffff, 0x808080)), m: Math.round(num(c.m, 300, 9000, 1400)), d, b: bx, v };
  }
  const fr = s => { if (!has(db.friends, s)) db.friends[s] = { f: [], rq: [] }; return db.friends[s]; };
  const frGet = s => has(db.friends, s) ? db.friends[s] : { f: [], rq: [] };

  // ---------------------------------------------------------- lístek pro živý kanál (EventSource neumí poslat hlavičku)
  const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url').slice(0, 32);
  const ticketFor = u => { const exp = Date.now() + 12 * 3600e3, p = u + '.' + exp; return p + '.' + sign(p); };
  function ticketUser(t) {
    const m = /^([a-z0-9-]{1,24})\.(\d{10,16})\.([A-Za-z0-9_-]{32})$/.exec(String(t || '')); if (!m) return null;
    if (+m[2] < Date.now()) return null;
    const a = Buffer.from(sign(m[1] + '.' + m[2])), b = Buffer.from(m[3]);
    return a.length === b.length && crypto.timingSafeEqual(a, b) && has(db.users, m[1]) ? m[1] : null;
  }

  // ---------------------------------------------------------- stav v paměti
  const subs = new Map();            // slug -> Set(res)
  const lastSeen = new Map();        // slug -> čas, kdy naposledy zavřel kanál (pro odchod ze session)
  const sessions = new Map();        // id -> session
  const memberOf = new Map();        // slug -> id session
  const invites = new Map();         // slug -> [{ sid, from, at }]
  const online = s => (subs.get(s) || new Set()).size > 0;

  function newSession(host, o) {
    let id; do { id = crypto.randomBytes(4).toString('hex'); } while (sessions.has(id));
    const s = { id, name: cleanTxt(o.name, 32) || ('Závod hráče ' + nickOf(host)), host, mode: modeOf(o.mode), map: MAPS.includes(o.map) ? o.map : 'okruh', laps: 3, pub: o.pub !== false,
      state: 'lobby', startAt: 0, endAt: 0, firstFin: 0, race: 0, members: new Map(), at: Date.now() };
    if (s.mode === 'free') s.map = FREE_MAP; if (isLobby(s)) s.map = 'mesto'; if (isCoop(s)) s.map = 'pursuit'; s.swap = false; setLaps(s, o.laps); sessions.set(id, s); return s;
  }
  // režimy: race = závod, free = volná jízda (jen Hillclimb), scrap = Scrapmatch (závod, ve kterém vyhraje i ten, kdo vyřadí všechny soupeře)
  const modeOf = x => x === 'lobby' ? 'lobby' : x === 'free' ? 'free' : x === 'scrap' ? 'scrap' : x === 'mhunt' ? 'mhunt' : x === 'mesc' ? 'mesc' : 'race';
  // mise pro 2 hráče (vždy Rallye Pursuit, max 2): mhunt = pilot + střelec Mi-28, mesc = řidič jeepu + kulometčík; role A (pilot / řidič) má hostitel, „swap“ je prohodí
  const isCoop = s => s.mode === 'mhunt' || s.mode === 'mesc';
  const isLobby = s => s.mode === 'lobby';      // Město: stálá společná volná jízda pro 10 hráčů (připojení jedním tlačítkem z hlavní nabídky)
  const maxOf = s => isCoop(s) ? 2 : isLobby(s) ? MAX_LOBBY : MAX_MEMBERS;
  const isScrap = s => s.mode === 'scrap';
  // Scrapmatch: zůstal-li v závodě jediný nevyřazený jezdec, vyhrává hned (vyřazení = zničený motor / utržená kola, hlásí to jezdec sám, nebo odchod)
  function checkScrap(s) {
    if (!isScrap(s) || s.state !== 'race') return;
    const racers = [...s.members.values()].filter(m => m.racing); if (racers.length < 2) return;
    const alive = racers.filter(m => !m.fin && !m.dnf && !m.wreck && !m.left);
    if (alive.length > 1) return;
    if (alive.length === 1) alive[0].win = 'ko';
    for (const m of racers) if (!m.fin && !m.wreck && m !== alive[0]) m.dnf = true;
    s.state = 'done'; s.endAt = Date.now();
  }
  function setLaps(s, n) { n = Math.round(+n || 3); s.laps = ONE_RUN[s.map] || isFree(s) || isCoop(s) ? 1 : Math.max(1, Math.min(20, n)); }
  const isFree = s => s.mode === 'free' || s.mode === 'lobby';
  function addMember(s, u) {
    s.members.set(u, { slug: u, ready: true, auto: false, car: '', cv: null, grid: -1, fin: null, dnf: false, wreck: null, win: '', racing: false, at: Date.now() });
    memberOf.set(u, s.id); dropInvite(u, s.id);
  }
  function removeMember(s, u, why) {
    const m = s.members.get(u); if (!m) return;
    if (s.state === 'countdown' || s.state === 'race') { if (m.racing && !m.fin) { m.dnf = true; m.left = true; } }
    if (s.state === 'lobby' || s.state === 'done' || !m.racing || isFree(s)) s.members.delete(u);
    memberOf.delete(u);
    if (s.host === u) { const next = [...s.members.values()].find(x => !x.left); if (next) s.host = next.slug; }
    if (![...s.members.values()].some(x => !x.left)) { sessions.delete(s.id); for (const x of s.members.keys()) if (memberOf.get(x) === s.id) memberOf.delete(x); }
    else checkEnd(s);
    touchSession(s); touch(u);
  }
  function dropInvite(u, sid) { const l = invites.get(u); if (!l) return; const n = l.filter(i => i.sid !== sid); if (n.length) invites.set(u, n); else invites.delete(u); }
  function checkEnd(s) {
    if (s.state !== 'race' && s.state !== 'countdown') return;
    const racers = [...s.members.values()].filter(m => m.racing);
    if (racers.length && racers.every(m => m.fin || m.dnf || m.wreck)) { s.state = 'done'; s.endAt = Date.now(); return; }
    checkScrap(s);
  }
  function tick() {                  // časové přechody: odpočet -> závod, čekání na pomalé, odpojení hráči
    const t = Date.now();
    for (const s of sessions.values()) {
      let ch = false;
      if (s.state === 'countdown' && t >= s.startAt) { s.state = 'race'; ch = true; }
      if (s.state === 'race' && s.firstFin && t - s.firstFin > FINISH_WAIT_MS) { for (const m of s.members.values()) if (m.racing && !m.fin) m.dnf = true; s.state = 'done'; s.endAt = t; ch = true; }
      if (s.state === 'race' && t - s.startAt > (isFree(s) ? 6 * 3600e3 : 60 * 60000)) { for (const m of s.members.values()) if (m.racing && !m.fin) m.dnf = true; s.state = 'done'; s.endAt = t; ch = true; }
      for (const m of [...s.members.values()]) if (!m.left && !online(m.slug) && t - (lastSeen.get(m.slug) || m.at) > LEAVE_GRACE_MS) { removeMember(s, m.slug, 'offline'); ch = true; }
      if (s.state === 'done') for (const m of [...s.members.values()]) if (m.left) s.members.delete(m.slug);
      if (ch) touchSession(s);
    }
    for (const [u, l] of invites) { const n = l.filter(i => t - i.at < INVITE_TTL && sessions.has(i.sid)); if (n.length !== l.length) { if (n.length) invites.set(u, n); else invites.delete(u); touch(u); } }
  }
  setInterval(tick, 500).unref();

  // ---------------------------------------------------------- co vidí jeden hráč
  function sessView(s) {
    const order = [...s.members.values()].sort((a, b) => (!!b.win - !!a.win) || ((a.fin && b.fin) ? a.fin.score - b.fin.score : a.fin ? -1 : b.fin ? 1 : (!!a.wreck - !!b.wreck) || (a.dnf - b.dnf) || (a.at - b.at)));
    return { id: s.id, name: s.name, host: s.host, hostNick: nickOf(s.host), mode: s.mode, map: s.map, laps: s.laps, pub: s.pub, state: s.state, startAt: s.startAt, race: s.race, swap: !!s.swap,
      max: maxOf(s), members: order.map(m => ({ slug: m.slug, nick: nickOf(m.slug), ready: m.ready, auto: !!m.auto, car: m.car, cv: m.cv, grid: m.grid, fin: m.fin, dnf: m.dnf, left: !!m.left, racing: m.racing, on: online(m.slug), win: m.win || '', wreck: m.wreck ? { at: m.wreck.at, by: m.wreck.by ? nickOf(m.wreck.by) : '' } : null })) };
  }
  const lobbyItem = s => ({ id: s.id, name: s.name, hostNick: nickOf(s.host), mode: s.mode, map: s.map, laps: s.laps, n: [...s.members.values()].filter(m => !m.left).length, max: maxOf(s), state: s.state });
  function stateFor(u) {
    const F = frGet(u), sid = memberOf.get(u), s = sid && sessions.get(sid);
    const friends = F.f.filter(x => has(db.users, x)).map(x => { const xs = sessions.get(memberOf.get(x)); return { slug: x, nick: nickOf(x), on: online(x), sess: xs ? { id: xs.id, name: xs.name, state: xs.state, pub: xs.pub, n: xs.members.size } : null }; })
      .sort((a, b) => (b.on - a.on) || a.nick.localeCompare(b.nick, 'cs'));
    const reqOut = Object.keys(db.friends).filter(x => db.friends[x].rq.includes(u)).map(x => ({ slug: x, nick: nickOf(x) }));
    return { t: Date.now(), me: { slug: u, nick: nickOf(u) }, friends, reqIn: F.rq.filter(x => has(db.users, x)).map(x => ({ slug: x, nick: nickOf(x) })), reqOut,
      invites: (invites.get(u) || []).filter(i => sessions.has(i.sid)).map(i => { const x = sessions.get(i.sid); return { sid: i.sid, name: x.name, from: nickOf(i.from), mode: x.mode, map: x.map, laps: x.laps, n: x.members.size, state: x.state }; }),
      sess: s ? sessView(s) : null,
      lobby: [...sessions.values()].filter(x => x.pub && x.state !== 'done').sort((a, b) => b.at - a.at).slice(0, 40).map(lobbyItem) };
  }

  // ---------------------------------------------------------- rozesílání změn (sloučené po 120 ms)
  const dirty = new Set(); let allDirty = false, flushT = null;
  function touch(u) { dirty.add(u); sched(); }
  function touchSession(s) { for (const u of s.members.keys()) dirty.add(u); allDirty = true; for (const u of friendsOfMembers(s)) dirty.add(u); sched(); }
  const friendsOfMembers = s => { const out = new Set(); for (const u of s.members.keys()) for (const f of frGet(u).f) out.add(f); return out; };
  function touchFriends(u) { touch(u); for (const f of frGet(u).f) dirty.add(f); sched(); }
  function sched() { if (!flushT) flushT = setTimeout(flush, 120); }
  function flush() {
    flushT = null; const list = allDirty ? [...subs.keys()] : [...dirty]; dirty.clear(); allDirty = false;     // seznam veřejných session vidí všichni
    for (const u of list) { const set = subs.get(u); if (!set || !set.size) continue; const msg = 'data: ' + JSON.stringify(stateFor(u)) + '\n\n'; for (const r of set) { try { r.write(msg); } catch (e) { } } }
  }
  setInterval(() => { for (const set of subs.values()) for (const r of set) { try { r.write(': ping\n\n'); } catch (e) { } } }, 20000).unref();

  // ---------------------------------------------------------- HTTP
  async function handle(req, res, parts, url, ip, openStream, sse) {
    const act = parts[2];
    if (act === 'stream' && req.method === 'GET') {
      const u = ticketUser(url.searchParams.get('t')); if (!u) return json(res, 401, { error: 'ticket' });
      if (!openStream(req, res, () => { const set = subs.get(u); if (set) { set.delete(res); if (!set.size) { subs.delete(u); lastSeen.set(u, Date.now()); touchFriends(u); } } })) return;
      sse(req, res); let set = subs.get(u); const was = !!(set && set.size); if (!set) subs.set(u, set = new Set()); set.add(res);
      res.write('data: ' + JSON.stringify(stateFor(u)) + '\n\n'); res.write('data: ' + JSON.stringify({ chat: db.chat.slice(-60), hist: 1 }) + '\n\n'); if (!was) touchFriends(u); return;
    }
    if (req.method !== 'POST') return json(res, 405, { error: 'method' });
    const me = userOf(req); if (!me) return json(res, 401, { error: 'auth', msg: 'Pro multiplayer se přihlas přezdívkou.' });
    if (limited(ip + '/mp', 80)) return json(res, 429, { error: 'rate', msg: 'Moc požadavků, zpomal.' });
    let d = {}; try { d = (await body(req, 4000)) || {}; } catch (e) { return json(res, 400, { error: 'doc' }); }
    if (typeof d !== 'object' || Array.isArray(d)) d = {};
    const err = (msg, code, x) => json(res, code || 400, Object.assign({ error: 'mp', msg }, x || {}));
    const ok = (o) => json(res, 200, Object.assign({ ok: 1 }, o || {}));
    const mySess = () => { const s = sessions.get(memberOf.get(me)); return s && s.members.has(me) ? s : null; };

    switch (act) {
      case 'ticket': return ok({ ticket: ticketFor(me), t: Date.now() });

      // ---- přátelé
      case 'friend-add': {
        const x = slug(cleanTxt(d.nick, 16)); if (!x || x === 'x' || !has(db.users, x)) return err('Hráč s touhle přezdívkou neexistuje (musí se aspoň jednou přihlásit).', 404);
        if (x === me) return err('Sám sebe si do přátel přidat nemůžeš.');
        const A = fr(me), B = fr(x);
        if (A.f.includes(x)) return err(nickOf(x) + ' už je mezi přáteli.');
        if (A.rq.includes(x)) { A.rq = A.rq.filter(y => y !== x); A.f.push(x); if (!B.f.includes(me)) B.f.push(me); saveSoon(); touchFriends(me); touchFriends(x); return ok({ msg: 'Teď jste s ' + nickOf(x) + ' přátelé.' }); }
        if (B.rq.includes(me)) return err('Žádost už čeká na potvrzení.');
        if (B.rq.length >= MAX_REQ || A.f.length >= MAX_FRIENDS) return err('Seznam je plný.');
        B.rq.push(me); saveSoon(); touch(me); touch(x); return ok({ msg: 'Žádost o přátelství odeslána hráči ' + nickOf(x) + '.' });
      }
      case 'friend-accept': case 'friend-decline': {
        const x = String(d.slug || ''), A = fr(me); if (!A.rq.includes(x)) return err('Žádost už neplatí.');
        A.rq = A.rq.filter(y => y !== x);
        if (act === 'friend-accept' && has(db.users, x)) { if (!A.f.includes(x)) A.f.push(x); const B = fr(x); if (!B.f.includes(me)) B.f.push(me); }
        saveSoon(); touchFriends(me); touchFriends(x); return ok();
      }
      case 'friend-remove': {
        const x = String(d.slug || ''); const A = fr(me); A.f = A.f.filter(y => y !== x); A.rq = A.rq.filter(y => y !== x);
        if (has(db.friends, x)) { const B = db.friends[x]; B.f = B.f.filter(y => y !== me); B.rq = B.rq.filter(y => y !== me); }
        saveSoon(); touch(me); touch(x); return ok();
      }

      // ---- session
      case 'sess-create': {
        const cur = mySess(); if (cur) removeMember(cur, me, 'switch');
        if (sessions.size >= MAX_SESS) return err('Teď běží moc session, zkus to za chvíli.', 503);
        const s = newSession(me, d); addMember(s, me); s.members.get(me).ready = true; touchSession(s); return ok({ id: s.id });   // hostitel s mapou, kterou vybral, souhlasí
      }
      case 'sess-join': {
        const s = sessions.get(String(d.id || '')); if (!s) return err('Session už neexistuje.', 404);
        if (s.members.has(me) && !s.members.get(me).left) return ok({ id: s.id });
        const invited = (invites.get(me) || []).some(i => i.sid === s.id), friendOfHost = frGet(s.host).f.includes(me);
        if (!s.pub && !invited && !friendOfHost) return err('Tahle session je soukromá – potřebuješ pozvánku.', 403);
        if ([...s.members.values()].filter(m => !m.left).length >= maxOf(s)) return err(isCoop(s) ? 'Mise pro 2 hráče je plná.' : isLobby(s) ? 'Lobby města je plné (10 hráčů) – zkus to za chvíli.' : 'Session je plná – na trati můžou být max ' + MAX_MEMBERS + ' hráči.', 409);
        if (!isFree(s) && (s.state === 'countdown' || s.state === 'race')) return err('Závod právě běží – připoj se, až skončí.', 409);
        const cur = mySess(); if (cur && cur !== s) removeMember(cur, me, 'switch');
        addMember(s, me);
        if (isFree(s) && (s.state === 'countdown' || s.state === 'race')) {         // do běžící volné jízdy rovnou na trať (volné místo na roštu)
          const used = new Set([...s.members.values()].filter(m => m.racing && !m.left).map(m => m.grid)); let g = 0; while (used.has(g)) g++;
          const m = s.members.get(me); m.racing = true; m.ready = true; m.grid = g;
        }
        touchSession(s); return ok({ id: s.id });
      }
      case 'lobby-join': {          // Město: připojit se do lobby s volným místem (nebo založit nové), rovnou na mapu
        const cur = mySess(), act = x => [...x.members.values()].filter(m => !m.left).length;
        let s = [...sessions.values()].find(x => isLobby(x) && x.state === 'race' && (x === cur || act(x) < maxOf(x)));
        if (cur && cur === s) return ok({ id: s.id });
        if (cur) removeMember(cur, me, 'switch');
        if (!s) { if (sessions.size >= MAX_SESS) return err('Teď běží moc session, zkus to za chvíli.', 503); s = newSession(me, { mode: 'lobby', name: 'Broumov · lobby', pub: true }); s.state = 'race'; s.startAt = Date.now(); s.race = 1; }
        addMember(s, me); const used = new Set([...s.members.values()].filter(m => m.racing && !m.left).map(m => m.grid)); let g = 0; while (used.has(g)) g++;
        const m = s.members.get(me); m.racing = true; m.ready = true; m.grid = g; if (d.car != null) m.car = cleanTxt(d.car, 40);
        touchSession(s); return ok({ id: s.id });
      }
      case 'sess-leave': { const s = mySess(); if (s) removeMember(s, me, 'leave'); return ok(); }
      case 'sess-set': {
        const s = mySess(); if (!s) return err('Nejsi v žádné session.'); if (s.host !== me) return err('Nastavení mění jen hostitel.', 403);
        if (isLobby(s)) return err('Lobby města se nenastavuje – je pro všechny.', 409);
        if (s.state === 'countdown' || s.state === 'race') return err('Během závodu nastavení měnit nejde.', 409);
        const oldMap = s.map, oldMode = s.mode;
        if (d.name != null) s.name = cleanTxt(d.name, 32) || s.name;
        if (d.mode != null) s.mode = modeOf(d.mode);
        if (d.map != null && MAPS.includes(d.map)) s.map = d.map;
        if (isFree(s)) s.map = FREE_MAP;
        if (isCoop(s)) { s.map = 'pursuit'; if ([...s.members.values()].filter(m => !m.left).length > 2) { s.mode = oldMode; s.map = oldMap; return err('Mise pro 2 hráče – v session jsou víc než 2 hráči.', 409); } } else if (s.map === 'pursuit') s.map = 'okruh';
        if (d.swap != null) s.swap = !!d.swap;
        if (d.laps != null || d.map != null || d.mode != null) setLaps(s, d.laps != null ? d.laps : s.laps);
        if (d.pub != null) s.pub = !!d.pub;
        const chg = (d.map != null && d.map !== oldMap) || (d.mode != null && modeOf(d.mode) !== oldMode);
        if (chg) for (const m of s.members.values()) m.ready = m.slug === me || !!m.auto;     // změna mapy / režimu = ostatní znovu odsouhlasí (kdo má „souhlasit automaticky“, ten ne)
        touchSession(s); return ok();
      }
      case 'sess-ready': {
        const s = mySess(); if (!s) return err('Nejsi v žádné session.'); const m = s.members.get(me);
        if (d.ready != null) m.ready = !!d.ready; if (d.auto != null) { m.auto = !!d.auto; if (m.auto) m.ready = true; } if (d.car != null) m.car = cleanTxt(d.car, 40); if (d.cv !== undefined) m.cv = cleanCv(d.cv);
        touchSession(s); return ok();
      }
      case 'sess-kick': {
        const s = mySess(); if (!s || s.host !== me) return err('Vyhazovat může jen hostitel.', 403);
        const x = String(d.slug || ''); if (x === me || !s.members.has(x)) return err('Hráč v session není.');
        removeMember(s, x, 'kick'); return ok();
      }
      case 'sess-start': {
        const s = mySess(); if (!s || s.host !== me) return err('Závod spouští hostitel.', 403);
        if (s.state === 'countdown' || s.state === 'race') return err('Závod už běží.', 409);
        const notOk = [...s.members.values()].filter(m => !m.left && online(m.slug) && !m.ready && m.slug !== me).map(m => nickOf(m.slug));
        if (notOk.length && !d.force) return err('Mapu ještě neodsouhlasil' + (notOk.length > 1 ? 'i' : '') + ': ' + notOk.join(', ') + '.', 409, { wait: notOk });
        // kdo neodsouhlasil (start „i tak“), je jen divák; souhlas s mapou platí i pro další závody na stejné mapě
        let g = 0; for (const m of [...s.members.values()].sort((a, b) => a.at - b.at)) { if (m.left) { s.members.delete(m.slug); continue; } m.fin = null; m.dnf = false; m.wreck = null; m.win = ''; m.racing = online(m.slug) && (m.ready || m.slug === me); m.grid = m.racing ? g++ : -1; }
        if (![...s.members.values()].some(m => m.racing)) return err('Nikdo není online.');
        s.state = 'countdown'; s.startAt = Date.now() + COUNTDOWN_MS; s.firstFin = 0; s.race++; touchSession(s); return ok({ startAt: s.startAt });
      }
      case 'sess-finish': {
        const s = mySess(); if (!s) return err('Nejsi v žádné session.'); const m = s.members.get(me);
        if (isFree(s)) return ok();
        if (!m.racing || (s.state !== 'race' && s.state !== 'countdown') || (d.race != null && +d.race !== s.race)) return err('Tenhle závod už skončil.', 409);
        if (m.fin || m.dnf || m.wreck) return ok();
        if (d.dnf) { m.dnf = true; }
        else {
          const total = +d.total, inv = Math.max(0, Math.min(99, Math.round(+d.inv || 0))), pen = inv * 30;
          const wall = (Date.now() - s.startAt) / 1000 + 5;                       // čas nesmí být kratší, než kolik reálně uběhlo (+ rezerva)
          if (!(total > 1 && total < 7200) || total > wall + 600) return err('Neplatný čas.');
          m.fin = { t: Math.round(total * 1000) / 1000, inv, score: Math.round((total + pen) * 1000) / 1000, at: Date.now() };
          if (!s.firstFin) s.firstFin = Date.now();
          if (isScrap(s)) {                 // Scrapmatch: první v cíli vyhrává, závod končí
            m.win = 'fin'; for (const x of s.members.values()) if (x.racing && !x.fin && !x.wreck) x.dnf = true;
            s.state = 'done'; s.endAt = Date.now();
          }
        }
        checkEnd(s); touchSession(s); return ok();
      }
      case 'sess-wreck': {                  // Scrapmatch: moje auto je zničené (hlásí klient sám), by = kdo mě naposledy trefil
        const s = mySess(); if (!s) return err('Nejsi v žádné session.'); const m = s.members.get(me);
        if (!isScrap(s) || s.state !== 'race' || !m.racing || m.fin || m.dnf || m.wreck || (d.race != null && +d.race !== s.race)) return ok();
        const by = String(d.by || ''); m.wreck = { at: Date.now(), by: by !== me && s.members.has(by) ? by : '' };
        checkScrap(s); touchSession(s); return ok();
      }
      case 'sess-lobby': {        // hostitel vrátí session z výsledků zpátky do přípravy
        const s = mySess(); if (!s || s.host !== me) return err('Jen hostitel.', 403); if (s.state !== 'done' && !(isFree(s) && (s.state === 'race' || s.state === 'countdown'))) return ok();
        s.state = 'lobby'; for (const m of [...s.members.values()]) { if (m.left) { s.members.delete(m.slug); continue; } m.fin = null; m.dnf = false; m.racing = false; m.ready = m.slug === s.host; } touchSession(s); return ok();
      }
      case 'invite': {
        const s = mySess(); if (!s) return err('Nejdřív založ session nebo se do nějaké připoj.');
        const x = String(d.slug || ''); if (!frGet(me).f.includes(x)) return err('Pozvat můžeš jen přátele.', 403);
        if (s.members.has(x) && !s.members.get(x).left) return err(nickOf(x) + ' už v session je.');
        const l = (invites.get(x) || []).filter(i => i.sid !== s.id); l.push({ sid: s.id, from: me, at: Date.now() }); invites.set(x, l.slice(-10));
        touch(x); return ok({ msg: 'Pozvánka odeslána hráči ' + nickOf(x) + (online(x) ? '.' : ' (teď není online, uvidí ji po přihlášení).') });
      }
      case 'chat': {                  // jednoduchý chat pro všechny přihlášené: max 200 znaků, 1 zpráva / 1,5 s, 10 zpráv / 30 s
        const txt = String(d.txt == null ? '' : d.txt).replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, CHAT_LEN);   // < > nechat – klient vše escapuje
        if (!txt) return err('Prázdná zpráva.');
        const t = Date.now(), h = (chatLast.get(me) || []).filter(x => t - x < 30000);
        if (h.length && t - h[h.length - 1] < 1500) return err('Pomaleji – další zprávu za chvilku.', 429);
        if (h.length >= 10) return err('Moc zpráv – chvilku počkej.', 429);
        h.push(t); chatLast.set(me, h);
        const msg = { id: crypto.randomBytes(5).toString('hex'), u: me, n: nickOf(me), txt, at: t, v: VER };
        archAdd(msg); db.chat.push(msg); if (db.chat.length > CHAT_MAX) db.chat.splice(0, db.chat.length - CHAT_MAX); saveSoon();
        const out = 'data: ' + JSON.stringify({ chat: [msg] }) + '\n\n';
        for (const set of subs.values()) for (const r of set) { try { r.write(out); } catch (e) { } }
        return ok();
      }
      case 'chat-archive': {            // archiv chatu po stránkách: {before: index (výchozí = konec), n} -> {msgs, start, total}
        const total = chatAll.length, end = Math.max(0, Math.min(total, d.before == null ? total : Math.floor(+d.before) || 0)), n = Math.max(1, Math.min(500, Math.floor(+d.n) || 300)), start = Math.max(0, end - n);
        return ok({ msgs: chatAll.slice(start, end), start, total });
      }
      case 'invite-decline': { dropInvite(me, String(d.sid || '')); touch(me); return ok(); }
    }
    return json(res, 404, { error: 'unknown' });
  }
  // ---------------------------------------------------------- WebSocket: polohy aut v session (bez knihoven, jen textové rámce)
  const wsOf = new Map();            // slug -> Set(ws)
  const WS_MAX = 12288;              // max délka jedné zprávy (poloha ~200 B, tvar poškozeného auta až ~11 kB)
  function wsSend(ws, str) {
    if (ws.dead) return; const p = Buffer.from(str), n = p.length;
    const h = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : null; if (!h) return;
    if (ws.sock.writableLength > 64 * 1024) return;             // pomalý klient: zahodit (další stav přijde za 50 ms)
    try { ws.sock.write(Buffer.concat([h, p])); } catch (e) { }
  }
  function wsClose(ws) { if (ws.dead) return; ws.dead = true; try { ws.sock.end(Buffer.from([0x88, 0])); } catch (e) { } try { ws.sock.destroy(); } catch (e) { }
    const set = wsOf.get(ws.u); if (set) { set.delete(ws); if (!set.size) wsOf.delete(ws.u); } }
  function wsMsg(ws, txt) {
    const t = Date.now(); if (t - ws.win > 1000) { ws.win = t; ws.cnt = 0; } if (++ws.cnt > 45) return;   // max ~45 zpráv/s
    if (txt.length > WS_MAX || txt[0] !== '[') return;
    try { if (!Array.isArray(JSON.parse(txt))) return; } catch (e) { return; }
    const s = sessions.get(memberOf.get(ws.u)); if (!s || !s.members.has(ws.u)) return;
    const out = '["' + ws.u + '",' + txt + ']';
    for (const x of s.members.keys()) if (x !== ws.u) { const set = wsOf.get(x); if (set) for (const o of set) wsSend(o, out); }
  }
  function upgrade(req, sock, url) {
    const u = ticketUser(url.searchParams.get('t')), key = String(req.headers['sec-websocket-key'] || '');
    if (!u || !/^[A-Za-z0-9+/=]{16,40}$/.test(key) || String(req.headers.upgrade || '').toLowerCase() !== 'websocket') { try { sock.end('HTTP/1.1 401 Unauthorized\r\nconnection: close\r\n\r\n'); } catch (e) { } return; }
    const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
    try { sock.setNoDelay(true); sock.setTimeout(0); } catch (e) { }
    const ws = { u, sock, buf: Buffer.alloc(0), win: 0, cnt: 0, dead: false, seen: Date.now() };
    let set = wsOf.get(u); if (!set) wsOf.set(u, set = new Set()); if (set.size >= 4) wsClose([...set][0]); set.add(ws);
    sock.on('data', d => {
      ws.seen = Date.now(); ws.buf = ws.buf.length ? Buffer.concat([ws.buf, d]) : d;
      for (;;) {
        const b = ws.buf; if (b.length < 2) return;
        const fin = b[0] & 0x80, op = b[0] & 15, masked = b[1] & 0x80; let len = b[1] & 127, o = 2;
        if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); o = 4; } else if (len === 127) { wsClose(ws); return; }
        if (!masked || len > WS_MAX || !fin) { wsClose(ws); return; }
        if (b.length < o + 4 + len) return;
        const mk = b.slice(o, o + 4), p = Buffer.from(b.slice(o + 4, o + 4 + len)); for (let i = 0; i < len; i++) p[i] ^= mk[i & 3];
        ws.buf = b.slice(o + 4 + len);
        if (op === 8) { wsClose(ws); return; }
        if (op === 9) { try { sock.write(Buffer.concat([Buffer.from([0x8a, p.length]), p])); } catch (e) { } continue; }
        if (op === 1) wsMsg(ws, p.toString('utf8'));
      }
    });
    sock.on('error', () => wsClose(ws)); sock.on('close', () => wsClose(ws)); sock.on('end', () => wsClose(ws));
    wsSend(ws, '["",{"hi":1,"t":' + Date.now() + '}]');
  }
  setInterval(() => { const t = Date.now(); for (const set of wsOf.values()) for (const ws of set) { if (t - ws.seen > 30000) wsClose(ws); else try { ws.sock.write(Buffer.from([0x89, 0])); } catch (e) { } } }, 15000).unref();

  return { handle, upgrade, sessionOf: u => memberOf.get(u) || null };
};
