// HOF-ONE multiplayer: přátelé, pozvánky a závodní session (až 20 hráčů)
//   * přátelé se ukládají do db.friends (přežijí restart), session a pozvánky jsou jen v paměti
//   * každý přihlášený hráč má jeden živý kanál (SSE)  /api/mp/stream?t=<lístek>  – server mu posílá celý jeho stav
//   * závod: hostitel spustí odpočet, všichni startují ve stejný okamžik (serverový čas), po dojetí posílají celkový čas
// Polohy aut během závodu jdou dál přes /api/room (presence) – klient jen filtruje hráče ze stejné session.
'use strict';
const crypto = require('crypto');

module.exports = function mp(ctx) {
  const { db, saveSoon, json, body, limited, userOf, slug } = ctx;
  if (!db.friends) db.friends = Object.create(null);

  const MAX_MEMBERS = 20, MAX_SESS = 200, MAX_FRIENDS = 200, MAX_REQ = 100;
  const MAPS = ['okruh', 'rally', 'hill', 'trial'];                  // letiště nemá závod
  const ONE_RUN = { hill: 1, trial: 1 };                            // hillclimb a trial = jeden výjezd
  const COUNTDOWN_MS = 6000, FINISH_WAIT_MS = 4 * 60000, LEAVE_GRACE_MS = 60000, INVITE_TTL = 15 * 60000;
  const SECRET = process.env.MP_SECRET || crypto.randomBytes(32).toString('hex');
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const nickOf = s => (has(db.users, s) && db.users[s].nick) || s;
  const cleanTxt = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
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
    const s = { id, name: cleanTxt(o.name, 32) || ('Závod hráče ' + nickOf(host)), host, map: MAPS.includes(o.map) ? o.map : 'okruh', laps: 3, pub: o.pub !== false,
      state: 'lobby', startAt: 0, endAt: 0, firstFin: 0, race: 0, members: new Map(), at: Date.now() };
    setLaps(s, o.laps); sessions.set(id, s); return s;
  }
  function setLaps(s, n) { n = Math.round(+n || 3); s.laps = ONE_RUN[s.map] ? 1 : Math.max(1, Math.min(20, n)); }
  function addMember(s, u) {
    s.members.set(u, { slug: u, ready: false, car: '', fin: null, dnf: false, racing: false, at: Date.now() });
    memberOf.set(u, s.id); dropInvite(u, s.id);
  }
  function removeMember(s, u, why) {
    const m = s.members.get(u); if (!m) return;
    if (s.state === 'countdown' || s.state === 'race') { if (m.racing && !m.fin) { m.dnf = true; m.left = true; } }
    if (s.state === 'lobby' || s.state === 'done' || !m.racing) s.members.delete(u);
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
    if (racers.length && racers.every(m => m.fin || m.dnf)) { s.state = 'done'; s.endAt = Date.now(); }
  }
  function tick() {                  // časové přechody: odpočet -> závod, čekání na pomalé, odpojení hráči
    const t = Date.now();
    for (const s of sessions.values()) {
      let ch = false;
      if (s.state === 'countdown' && t >= s.startAt) { s.state = 'race'; ch = true; }
      if (s.state === 'race' && s.firstFin && t - s.firstFin > FINISH_WAIT_MS) { for (const m of s.members.values()) if (m.racing && !m.fin) m.dnf = true; s.state = 'done'; s.endAt = t; ch = true; }
      if (s.state === 'race' && t - s.startAt > 60 * 60000) { for (const m of s.members.values()) if (m.racing && !m.fin) m.dnf = true; s.state = 'done'; s.endAt = t; ch = true; }
      for (const m of [...s.members.values()]) if (!m.left && !online(m.slug) && t - (lastSeen.get(m.slug) || m.at) > LEAVE_GRACE_MS) { removeMember(s, m.slug, 'offline'); ch = true; }
      if (s.state === 'done') for (const m of [...s.members.values()]) if (m.left) s.members.delete(m.slug);
      if (ch) touchSession(s);
    }
    for (const [u, l] of invites) { const n = l.filter(i => t - i.at < INVITE_TTL && sessions.has(i.sid)); if (n.length !== l.length) { if (n.length) invites.set(u, n); else invites.delete(u); touch(u); } }
  }
  setInterval(tick, 500).unref();

  // ---------------------------------------------------------- co vidí jeden hráč
  function sessView(s) {
    const order = [...s.members.values()].sort((a, b) => (a.fin && b.fin) ? a.fin.score - b.fin.score : a.fin ? -1 : b.fin ? 1 : (a.dnf - b.dnf) || (a.at - b.at));
    return { id: s.id, name: s.name, host: s.host, hostNick: nickOf(s.host), map: s.map, laps: s.laps, pub: s.pub, state: s.state, startAt: s.startAt, race: s.race,
      max: MAX_MEMBERS, members: order.map(m => ({ slug: m.slug, nick: nickOf(m.slug), ready: m.ready, car: m.car, fin: m.fin, dnf: m.dnf, left: !!m.left, racing: m.racing, on: online(m.slug) })) };
  }
  const lobbyItem = s => ({ id: s.id, name: s.name, hostNick: nickOf(s.host), map: s.map, laps: s.laps, n: [...s.members.values()].filter(m => !m.left).length, max: MAX_MEMBERS, state: s.state });
  function stateFor(u) {
    const F = frGet(u), sid = memberOf.get(u), s = sid && sessions.get(sid);
    const friends = F.f.filter(x => has(db.users, x)).map(x => { const xs = sessions.get(memberOf.get(x)); return { slug: x, nick: nickOf(x), on: online(x), sess: xs ? { id: xs.id, name: xs.name, state: xs.state, pub: xs.pub, n: xs.members.size } : null }; })
      .sort((a, b) => (b.on - a.on) || a.nick.localeCompare(b.nick, 'cs'));
    const reqOut = Object.keys(db.friends).filter(x => db.friends[x].rq.includes(u)).map(x => ({ slug: x, nick: nickOf(x) }));
    return { t: Date.now(), me: { slug: u, nick: nickOf(u) }, friends, reqIn: F.rq.filter(x => has(db.users, x)).map(x => ({ slug: x, nick: nickOf(x) })), reqOut,
      invites: (invites.get(u) || []).filter(i => sessions.has(i.sid)).map(i => { const x = sessions.get(i.sid); return { sid: i.sid, name: x.name, from: nickOf(i.from), map: x.map, laps: x.laps, n: x.members.size, state: x.state }; }),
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
      res.write('data: ' + JSON.stringify(stateFor(u)) + '\n\n'); if (!was) touchFriends(u); return;
    }
    if (req.method !== 'POST') return json(res, 405, { error: 'method' });
    const me = userOf(req); if (!me) return json(res, 401, { error: 'auth', msg: 'Pro multiplayer se přihlas přezdívkou.' });
    if (limited(ip + '/mp', 80)) return json(res, 429, { error: 'rate', msg: 'Moc požadavků, zpomal.' });
    let d = {}; try { d = (await body(req, 4000)) || {}; } catch (e) { return json(res, 400, { error: 'doc' }); }
    if (typeof d !== 'object' || Array.isArray(d)) d = {};
    const err = (msg, code) => json(res, code || 400, { error: 'mp', msg });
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
        const s = newSession(me, d); addMember(s, me); touchSession(s); return ok({ id: s.id });
      }
      case 'sess-join': {
        const s = sessions.get(String(d.id || '')); if (!s) return err('Session už neexistuje.', 404);
        if (s.members.has(me) && !s.members.get(me).left) return ok({ id: s.id });
        const invited = (invites.get(me) || []).some(i => i.sid === s.id), friendOfHost = frGet(s.host).f.includes(me);
        if (!s.pub && !invited && !friendOfHost) return err('Tahle session je soukromá – potřebuješ pozvánku.', 403);
        if ([...s.members.values()].filter(m => !m.left).length >= MAX_MEMBERS) return err('Session je plná (' + MAX_MEMBERS + ' hráčů).', 409);
        if (s.state === 'countdown' || s.state === 'race') return err('Závod právě běží – připoj se, až skončí.', 409);
        const cur = mySess(); if (cur && cur !== s) removeMember(cur, me, 'switch');
        addMember(s, me); touchSession(s); return ok({ id: s.id });
      }
      case 'sess-leave': { const s = mySess(); if (s) removeMember(s, me, 'leave'); return ok(); }
      case 'sess-set': {
        const s = mySess(); if (!s) return err('Nejsi v žádné session.'); if (s.host !== me) return err('Nastavení mění jen hostitel.', 403);
        if (s.state === 'countdown' || s.state === 'race') return err('Během závodu nastavení měnit nejde.', 409);
        if (d.name != null) s.name = cleanTxt(d.name, 32) || s.name;
        if (d.map != null && MAPS.includes(d.map)) s.map = d.map;
        if (d.laps != null || d.map != null) setLaps(s, d.laps != null ? d.laps : s.laps);
        if (d.pub != null) s.pub = !!d.pub;
        for (const m of s.members.values()) m.ready = false;
        touchSession(s); return ok();
      }
      case 'sess-ready': {
        const s = mySess(); if (!s) return err('Nejsi v žádné session.'); const m = s.members.get(me);
        if (d.ready != null) m.ready = !!d.ready; if (d.car != null) m.car = cleanTxt(d.car, 40);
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
        for (const m of [...s.members.values()]) { if (m.left) { s.members.delete(m.slug); continue; } m.fin = null; m.dnf = false; m.racing = online(m.slug); m.ready = false; }
        if (![...s.members.values()].some(m => m.racing)) return err('Nikdo není online.');
        s.state = 'countdown'; s.startAt = Date.now() + COUNTDOWN_MS; s.firstFin = 0; s.race++; touchSession(s); return ok({ startAt: s.startAt });
      }
      case 'sess-finish': {
        const s = mySess(); if (!s) return err('Nejsi v žádné session.'); const m = s.members.get(me);
        if (!m.racing || (s.state !== 'race' && s.state !== 'countdown') || (d.race != null && +d.race !== s.race)) return err('Tenhle závod už skončil.', 409);
        if (m.fin || m.dnf) return ok();
        if (d.dnf) { m.dnf = true; }
        else {
          const total = +d.total, inv = Math.max(0, Math.min(99, Math.round(+d.inv || 0))), pen = inv * 30;
          const wall = (Date.now() - s.startAt) / 1000 + 5;                       // čas nesmí být kratší, než kolik reálně uběhlo (+ rezerva)
          if (!(total > 1 && total < 7200) || total > wall + 600) return err('Neplatný čas.');
          m.fin = { t: Math.round(total * 1000) / 1000, inv, score: Math.round((total + pen) * 1000) / 1000, at: Date.now() };
          if (!s.firstFin) s.firstFin = Date.now();
        }
        checkEnd(s); touchSession(s); return ok();
      }
      case 'sess-lobby': {        // hostitel vrátí session z výsledků zpátky do přípravy
        const s = mySess(); if (!s || s.host !== me) return err('Jen hostitel.', 403); if (s.state !== 'done') return ok();
        s.state = 'lobby'; for (const m of s.members.values()) { m.fin = null; m.dnf = false; m.racing = false; m.ready = false; } touchSession(s); return ok();
      }
      case 'invite': {
        const s = mySess(); if (!s) return err('Nejdřív založ session nebo se do nějaké připoj.');
        const x = String(d.slug || ''); if (!frGet(me).f.includes(x)) return err('Pozvat můžeš jen přátele.', 403);
        if (s.members.has(x) && !s.members.get(x).left) return err(nickOf(x) + ' už v session je.');
        const l = (invites.get(x) || []).filter(i => i.sid !== s.id); l.push({ sid: s.id, from: me, at: Date.now() }); invites.set(x, l.slice(-10));
        touch(x); return ok({ msg: 'Pozvánka odeslána hráči ' + nickOf(x) + (online(x) ? '.' : ' (teď není online, uvidí ji po přihlášení).') });
      }
      case 'invite-decline': { dropInvite(me, String(d.sid || '')); touch(me); return ok(); }
    }
    return json(res, 404, { error: 'unknown' });
  }
  return { handle, sessionOf: u => memberOf.get(u) || null };
};
