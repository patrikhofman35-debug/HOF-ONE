// HOF-ONE – kariéra: peníze, vlastněná auta, úpravy, odemčené závody (jen přihlášení hráči; host hraje s lokálním profilem v prohlížeči)
//   GET  /api/career            → { p }            profil (nový hráč dostane startovní: peníze + auto podle career.json, teď Vlk Grizzly 4x4 – úvodní závod proti Lvu 508)
//   POST /api/career/buy  {car}         koupě auta (cena z career.json)
//   POST /api/career/up   {car, part}   další stupeň úpravy (cena podle ceny auta; stupeň, který už jednou koupil, je zdarma – p.upm = nejvyšší koupený stupeň)
//   POST /api/career/down {car, part}   o stupeň zpět (bez vrácení peněz, koupený stupeň zůstává a jde znovu zapnout zdarma)
//   POST /api/career/stock {car}        auto do sériového stavu: všechny úpravy výkonu na 0, vzhled původní (koupené zůstávají)
//   POST /api/career/sel  {car}         vybrané auto
//   POST /api/career/vis  {car, k, v}   vzhledová úprava (career.json → vis; k = 'rimm' = model disků z obchodu /api/wheels): koupí volbu, kterou ještě nemá, a nastaví ji; mezi koupenými se přepíná zdarma
//   POST /api/career/res  {ev, t, win}  výsledek závodu → odměna (medaile se počítá tady z času a „par“, opakování 20 %)
// Admin (x-hof-admin) má vše bez peněz – to řeší klient; server mu nic neodečítá.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = function (o) {
  let D = {}; try { D = JSON.parse(fs.readFileSync(path.join(o.root, 'career.json'), 'utf8')); } catch (e) { console.warn('career.json', e.message); }
  const EV = new Map((D.events || []).map(e => [e.id, e])), last = new Map();
  if (!o.db.career) o.db.career = Object.create(null);
  const fresh = () => ({ money: (D.start && D.start.money) || 10000, cars: [(D.start && D.start.car) || 'Lev 508 Kombi'], cur: (D.start && D.start.car) || 'Lev 508 Kombi', up: {}, ev: {}, earned: 0, at: Date.now() });
  const prof = me => { let p = o.db.career[me]; if (!p) { p = o.db.career[me] = fresh(); o.save(); }
    const sc = D.start && D.start.car; if (sc && !(p.ev.okruh_1 && p.ev.okruh_1.m) && !p.cars.includes(sc)) { p.cars.push(sc); p.cur = sc; o.save(); }   // úvodní závod se jede ve startovním autě
    return p; };
  const upCost = (car, lvl) => Math.round(Math.max(D.upMin || 3000, ((D.upPrice && D.upPrice[car]) || (D.cars && D.cars[car]) || D.upBase || 80000) * (D.upK || .06)) * lvl / 100) * 100;   // upPrice: cena úprav nezávislá na ceně auta (Raijin V10 – dřív startovní auto)
  const medalOf = (e, t, win) => {
    if (e.kind === 'win') return win ? 'g' : '';
    if (!(t > 0)) return '';
    if (e.par && t <= e.par[0]) return 'g'; if (e.par && t <= e.par[1]) return 's'; return 'b';
  };
  // nejvyšší koupený stupeň úprav auta (starší profily: podle současných stupňů)
  const upm = (p, car) => { const M = (p.upm = p.upm || {}), m = (M[car] = M[car] || {}), u = (p.up && p.up[car]) || {}; for (const k in u) if ((u[k] || 0) > (m[k] || 0)) m[k] = u[k]; return m; };
  const rank = { '': 0, b: 1, s: 2, g: 3 };
  // model disků (k = 'rimm'): volby podle disků v obchodě (editor → /api/wheels), cena z disku
  const rimOpts = () => ({ n: 'Model disků', o: [['', 'Původní', 0]].concat(Object.keys(o.db.wheels || {}).map(id => [id, o.db.wheels[id].name, o.db.wheels[id].price || 0])) });
  // speciální mise v Globemasteru (gm) se odemykají počtem medailí ze závodů Race Hubu (need)
  const medals = p => (D.events || []).filter(e => !e.gm && p.ev[e.id] && p.ev[e.id].m).length;
  function unlocked(p, e) { return (e.req || []).every(r => p.ev[r] && p.ev[r].m) && medals(p) >= (e.need || 0); }
  async function handle(req, res, parts) {
    const me = o.userOf(req); if (!me) return o.json(res, 401, { error: 'auth', msg: 'Kariéra se ukládá k přezdívce – přihlas se.' });
    const p = prof(me), act = parts[2] || '';
    if (req.method === 'GET' && !act) return o.json(res, 200, { p });
    if (req.method !== 'POST') return o.json(res, 405, { error: 'method' });
    if (o.limited(me + '/c', 40)) return o.json(res, 429, { error: 'rate' });
    let d; try { d = await o.body(req, 4000); } catch (e) { return o.json(res, 413, { error: 'size' }); }
    d = d || {};
    if (act === 'buy') {
      const car = String(d.car || ''); if (!D.cars || !(car in D.cars)) return o.json(res, 400, { error: 'car', msg: 'Tohle auto se neprodává.' });
      if (p.cars.includes(car)) return o.json(res, 200, { p });
      const price = D.cars[car]; if (p.money < price) return o.json(res, 402, { error: 'money', msg: 'Na tohle auto nemáš dost peněz.' });
      p.money -= price; p.cars.push(car); p.cur = car; o.save(); return o.json(res, 200, { p });
    }
    if (act === 'up') {
      const car = String(d.car || ''), part = String(d.part || ''), P = D.parts && D.parts[part];
      if (!P || !p.cars.includes(car)) return o.json(res, 400, { error: 'part' });
      const u = p.up[car] = p.up[car] || {}, m = upm(p, car), lv = (u[part] || 0) + 1; if (lv > P.max) return o.json(res, 400, { error: 'max', msg: 'Tahle úprava je už na maximu.' });
      const c = lv <= (m[part] || 0) ? 0 : upCost(car, lv); if (p.money < c) return o.json(res, 402, { error: 'money', msg: 'Na tuhle úpravu nemáš dost peněz.' });
      p.money -= c; u[part] = lv; m[part] = Math.max(m[part] || 0, lv); o.save(); return o.json(res, 200, { p, cost: c });
    }
    if (act === 'down') {
      const car = String(d.car || ''), part = String(d.part || ''), P = D.parts && D.parts[part];
      if (!P || !p.cars.includes(car)) return o.json(res, 400, { error: 'part' });
      const u = p.up[car] = p.up[car] || {}; upm(p, car); if (!(u[part] > 0)) return o.json(res, 200, { p });
      u[part]--; if (!u[part]) delete u[part]; o.save(); return o.json(res, 200, { p });
    }
    if (act === 'stock') {
      const car = String(d.car || ''); if (!p.cars.includes(car)) return o.json(res, 400, { error: 'car' });
      upm(p, car); p.up[car] = {}; if (p.vis && p.vis[car]) p.vis[car].cur = {}; o.save(); return o.json(res, 200, { p });
    }
    if (act === 'vis') {
      const car = String(d.car || ''), k = String(d.k || ''), v = String(d.v == null ? '' : d.v), V = k === 'rimm' ? rimOpts() : D.vis && D.vis[k];
      if (!V || !p.cars.includes(car)) return o.json(res, 400, { error: 'vis' });
      const opt = (V.o || []).find(q => q[0] === v); if (!opt) return o.json(res, 400, { error: 'opt' });
      const pv = (p.vis = p.vis || {}), cv = (pv[car] = pv[car] || { cur: {}, own: {} }), own = (cv.own[k] = cv.own[k] || []);
      if (opt[2] > 0 && !own.includes(v)) { if (p.money < opt[2]) return o.json(res, 402, { error: 'money', msg: 'Na tuhle úpravu nemáš dost peněz.' }); p.money -= opt[2]; own.push(v); }
      if (v) cv.cur[k] = v; else delete cv.cur[k]; o.save(); return o.json(res, 200, { p });
    }
    if (act === 'sel') { const car = String(d.car || ''); if (!p.cars.includes(car)) return o.json(res, 400, { error: 'car' }); p.cur = car; o.save(); return o.json(res, 200, { p }); }
    if (act === 'res') {
      const e = EV.get(String(d.ev || '')); if (!e) return o.json(res, 400, { error: 'ev' });
      if (!unlocked(p, e)) return o.json(res, 403, { error: 'locked', msg: 'Tenhle závod ještě nemáš odemčený.' });
      const now = Date.now(); if (now - (last.get(me) || 0) < 8000) return o.json(res, 429, { error: 'rate' }); last.set(me, now);
      const t = +d.t || 0; if (e.kind !== 'win' && e.par && t < e.par[0] * .55) return o.json(res, 400, { error: 'time', msg: 'Čas je nereálný.' });
      const m = medalOf(e, t, !!d.win); if (!m) return o.json(res, 200, { p, gain: 0, m: '' });
      const k = D.medal || { b: .5, s: .75, g: 1 }, prev = p.ev[e.id] || { m: '', best: 0, n: 0 };
      let gain = 0; if (rank[m] > rank[prev.m]) gain = Math.round(e.reward * ((k[m] || 1) - (k[prev.m] || 0)));
      gain += Math.round(e.reward * (k[m] || 1) * (prev.n ? (D.repeat || .2) : 0)); gain = Math.round(gain / 50) * 50;
      p.ev[e.id] = { m: rank[m] > rank[prev.m] ? m : prev.m, best: e.kind === 'win' ? 0 : (prev.best && prev.best < t ? prev.best : +t.toFixed(3)), n: (prev.n || 0) + 1 };
      p.money += gain; p.earned = (p.earned || 0) + gain; o.save(); return o.json(res, 200, { p, gain, m });
    }
    return o.json(res, 404, { error: 'unknown' });
  }
  // odměna z události (havárie C-17): připíše peníze přihlášenému hráči
  function credit(me, n, why) { const p = prof(me); p.money += n; p.earned = (p.earned || 0) + n; (p.gift || (p.gift = [])).push({ n, why, at: Date.now() }); if (p.gift.length > 20) p.gift.shift(); o.save(); return p; }
  return { handle, D, credit };
};
