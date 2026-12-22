// HOF-ONE – nahrané zvuky motorů přes ElevenLabs Sound Effects (stejný klíč jako hlasy vysílačky)
//   GET /api/sfx/info               → { on, cfg, ready, total, busy, err, model, sets: { <sada>: [{ k, id, ref, loop, g }] } }
//   GET /api/sfx/a/<id>.mp3         → mp3 z mezipaměti <data>/sfx/<cfg>/; když chybí, vygeneruje ho (jen zvuky ze sfx/sets.json, nikdo si přes server nic jiného nenechá vyrobit)
//   při startu se na pozadí předgenerují všechny zvuky ze sfx/sets.json
// Nastavení: ELEVENLABS_API_KEY (klíč musí mít povolené „Sound Effects“), SFX_MODEL = pořadí modelů (výchozí eleven_text_to_sound_v3,eleven_text_to_sound_v2)
// Změna promptu nebo modelu = nová složka mezipaměti.
'use strict';
const fs = require('fs'), path = require('path'), https = require('https'), crypto = require('crypto');

module.exports = function (o) {
  const KEY = (process.env.ELEVENLABS_API_KEY || '').trim();
  const MODELS = (process.env.SFX_MODEL || 'eleven_text_to_sound_v3,eleven_text_to_sound_v2').split(',').map(s => s.trim()).filter(Boolean);
  let SETS = {}; try { SETS = JSON.parse(fs.readFileSync(path.join(o.root, 'sfx', 'sets.json'), 'utf8')); } catch (e) { }
  const CFG = crypto.createHash('sha1').update(JSON.stringify({ m: MODELS, s: SETS })).digest('hex').slice(0, 10);
  const DIR = path.join(o.dataDir, 'sfx', 'm' + crypto.createHash('sha1').update(MODELS.join(',')).digest('hex').slice(0, 8));   // id zvuku už obsahuje hash promptu → nové sady nepřegenerují staré
  const ITEMS = new Map(), PUB = {};
  for (const sk in SETS) {
    PUB[sk] = [];
    for (const it of (SETS[sk].items || [])) {
      const id = crypto.createHash('sha1').update(sk + '|' + it.k + '|' + it.p + '|' + (it.d || '') + '|' + !!it.loop).digest('hex').slice(0, 14);
      ITEMS.set(id, Object.assign({ set: sk }, it)); PUB[sk].push({ k: it.k, id, ref: it.ref || 0, loop: !!it.loop, g: it.g || 1 });
    }
  }
  const st = { busy: false, err: '', dead: false, deadAt: 0, model: '', done: 0, fail: 0 }, bad = new Set(), inflight = new Map();
  if (KEY) try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) { }
  const file = id => path.join(DIR, id + '.mp3');
  // klíč bez oprávnění / bez kreditu: po 10 min se zkusí znovu (stačí povolit Sound Effects u klíče, restart není potřeba)
  const dead = () => { if (st.dead && Date.now() - st.deadAt > 10 * 60e3) { st.dead = false; st.err = ''; } return st.dead; };

  function post(model, it) {
    return new Promise((ok, no) => {
      const body = { text: it.p, model_id: model, prompt_influence: it.pi != null ? it.pi : .45 };
      if (it.d) body.duration_seconds = it.d; if (it.loop) body.loop = true;
      const data = Buffer.from(JSON.stringify(body));
      const rq = https.request({ hostname: 'api.elevenlabs.io', path: '/v1/sound-generation?output_format=mp3_44100_128', method: 'POST', timeout: 60000,
        headers: { 'xi-api-key': KEY, 'content-type': 'application/json', accept: 'audio/mpeg', 'content-length': data.length } }, r => {
        const ch = []; r.on('data', c => ch.push(c)); r.on('end', () => { const b = Buffer.concat(ch); if (r.statusCode === 200 && b.length > 1000) ok(b); else no({ code: r.statusCode, msg: b.toString('utf8').slice(0, 300) }); });
      });
      rq.on('timeout', () => rq.destroy(new Error('timeout'))); rq.on('error', e => no({ code: 0, msg: String(e.message || e) })); rq.end(data);
    });
  }
  async function synth(it) {
    let last = null;
    for (const m of MODELS) {
      if (bad.has(m)) continue;
      try { const b = await post(m, it); st.model = m; return b; }
      catch (e) {
        last = e;
        if (e.code === 401 || e.code === 402 || e.code === 429) { st.err = e.code + ' ' + e.msg; if (e.code !== 429) { st.dead = true; st.deadAt = Date.now(); } throw e; }
        if ((e.code === 400 || e.code === 404 || e.code === 422) && /model|loop/i.test(e.msg)) { bad.add(m); continue; }
      }
    }
    st.err = last ? (last.code + ' ' + last.msg) : 'no model'; throw last || new Error('no model');
  }
  function get(id) {
    const f = file(id); if (fs.existsSync(f)) return Promise.resolve(f);
    const it = ITEMS.get(id); if (!it || !KEY || dead()) return Promise.reject(new Error('off'));
    if (inflight.has(id)) return inflight.get(id);
    const p = synth(it).then(b => { fs.writeFileSync(f + '.tmp', b); fs.renameSync(f + '.tmp', f); st.done++; return f; }).finally(() => inflight.delete(id));
    inflight.set(id, p); return p;
  }
  async function pregen() {
    if (!KEY || st.busy) return; st.busy = true;
    try { for (const id of ITEMS.keys()) { if (dead()) break; if (fs.existsSync(file(id))) continue; try { await get(id); } catch (e) { st.fail++; if (e && e.code === 429) await new Promise(r => setTimeout(r, 20000)); } await new Promise(r => setTimeout(r, 400)); } }
    finally { st.busy = false; }
  }
  if (KEY) { setTimeout(() => pregen().catch(() => { }), 3000); setInterval(() => { if (ready() < ITEMS.size) pregen().catch(() => { }); }, 11 * 60e3).unref(); }
  function ready() { let n = 0; for (const id of ITEMS.keys()) if (fs.existsSync(file(id))) n++; return n; }

  async function handle(req, res, parts) {
    if (parts[2] === 'info') return o.json(res, 200, { on: !!KEY && !dead(), cfg: CFG, ready: ready(), total: ITEMS.size, busy: st.busy, err: st.err ? st.err.slice(0, 200) : '', model: st.model, sets: PUB });
    if (parts[2] === 'a' && parts[3] && req.method === 'GET') {
      const id = parts[3].replace(/\.mp3$/, '');
      if (!ITEMS.has(id)) { res.writeHead(404); res.end(); return; }
      if (o.limited && o.limited(o.ip(req) + '/s', 300)) { res.writeHead(429); res.end(); return; }
      let f; try { f = await get(id); } catch (e) { res.writeHead(404, { 'cache-control': 'no-store' }); res.end(); return; }
      fs.readFile(f, (err, b) => { if (err) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': b.length, 'cache-control': 'public, max-age=31536000, immutable' }); res.end(b); });
      return;
    }
    o.json(res, 404, { error: 'unknown' });
  }
  return { handle, st };
};
