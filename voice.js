// HOF-ONE – hlasy vysílačky přes ElevenLabs: stejný hlas na počítači i na telefonu (místo hlasu prohlížeče)
//   GET /api/voice/info                     → { on, cfg, ready, total, busy, err }
//   GET /api/voice/a/<id>.mp3?w=<mluvčí>&t=<věta>  → mp3 z mezipaměti <data>/voice/<cfg>/; když chybí, vygeneruje ho
//        (jen věty, které jsou doslova ve hře – index.html –, a jen známí mluvčí; nikdo jiný si přes server hlas nenechá číst)
//   při startu se na pozadí předgenerují všechny věty z voice/lines.json (seznam vytahuje tools/voice_lines.py z index.html)
// Nastavení (proměnné prostředí na Railway):
//   ELEVENLABS_API_KEY   klíč z elevenlabs.io (bez něj hra mluví hlasem prohlížeče jako dřív)
//   VOX_MEDVED, VOX_STRELEC, VOX_VELITEL   ID hlasů z knihovny ElevenLabs (výchozí české hlasy: Zdeněk – silný hluboký, Ondřej – drsnější dynamický, Jakub – hluboký klidný hlasatel)
//   VOX_MODEL            pořadí modelů k vyzkoušení (výchozí eleven_v4,eleven_v3,eleven_multilingual_v2)
// Změna hlasu nebo modelu = nová složka mezipaměti (staré soubory zůstanou ležet, nic se nemaže).
'use strict';
const fs = require('fs'), path = require('path'), https = require('https'), crypto = require('crypto');

module.exports = function (o) {
  const ROOT = o.root, BASE = path.join(o.dataDir, 'voice'), KEY = (process.env.ELEVENLABS_API_KEY || '').trim();
  const SPK = {
    MEDVED: { env: 'VOX_MEDVED', def: 'vP4R9CqQI4q0HlVrXJWj', set: { stability: .5, similarity_boost: .8, style: .65, use_speaker_boost: true } },
    STRELEC: { env: 'VOX_STRELEC', def: 'nCmK9bolkZa2wzrAjnEe', set: { stability: .5, similarity_boost: .8, style: .55, use_speaker_boost: true } },
    VELITEL: { env: 'VOX_VELITEL', def: 'bfy52CN42mIGk4Q8TZV5', set: { stability: .5, similarity_boost: .8, style: .2, use_speaker_boost: true } }
  };
  for (const k in SPK) SPK[k].voice = (process.env[SPK[k].env] || SPK[k].def).trim();
  const MODELS = (process.env.VOX_MODEL || 'eleven_v4,eleven_v3,eleven_multilingual_v2').split(',').map(s => s.trim()).filter(Boolean);
  const CFG = crypto.createHash('sha1').update(JSON.stringify({ m: MODELS, v: Object.keys(SPK).map(k => [k, SPK[k].voice, SPK[k].set]) })).digest('hex').slice(0, 10);
  const DIR = path.join(BASE, CFG);
  let SRC = ''; try { SRC = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); } catch (e) { }
  let LINES = []; try { LINES = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice', 'lines.json'), 'utf8')).filter(l => l && SPK[l.w] && typeof l.t === 'string'); } catch (e) { }
  const st = { busy: false, err: '', dead: false, done: 0, fail: 0, model: '' };
  const inflight = new Map(), badModel = new Set();
  if (KEY) try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) { }

  // stejný otisk jako ve hře (RADIO): FNV-1a 32 bitů z „mluvčí|věta“ + délka
  function vid(w, t) { const s = w + '|' + t; let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36) + '_' + s.length.toString(36); }
  const file = id => path.join(DIR, id + '.mp3');
  const allowed = (w, t) => !!(SPK[w] && t && t.length <= 320 && !/[<>]/.test(t) && SRC.includes(t));

  function post(model, voice, text, lang) {
    return new Promise((ok, no) => {
      const body = { text: model === 'eleven_multilingual_v2' ? text.replace(/\[[^\]]*\]\s*/g, '') : text, model_id: model, voice_settings: SPK[voice].set };
      if (lang) body.language_code = 'cs';
      const data = Buffer.from(JSON.stringify(body));
      const rq = https.request({ hostname: 'api.elevenlabs.io', path: '/v1/text-to-speech/' + encodeURIComponent(SPK[voice].voice) + '?output_format=mp3_44100_64', method: 'POST', timeout: 30000,
        headers: { 'xi-api-key': KEY, 'content-type': 'application/json', accept: 'audio/mpeg', 'content-length': data.length } }, r => {
        const ch = []; r.on('data', c => ch.push(c)); r.on('end', () => { const b = Buffer.concat(ch); if (r.statusCode === 200 && b.length > 500) ok(b); else no({ code: r.statusCode, msg: b.toString('utf8').slice(0, 300) }); });
      });
      rq.on('timeout', () => rq.destroy(new Error('timeout'))); rq.on('error', e => no({ code: 0, msg: String(e.message || e) })); rq.end(data);
    });
  }
  // zkusí modely popořadě (a s / bez language_code); 401/402/429 = konec (špatný klíč, došel kredit, limit)
  async function synth(w, t) {
    let last = null;
    for (const m of MODELS) {
      if (badModel.has(m)) continue;
      for (const lang of [true, false]) {
        try { const b = await post(m, w, t, lang); st.model = m; return b; }
        catch (e) {
          last = e;
          if (e.code === 401 || e.code === 402 || e.code === 429) { st.err = e.code + ' ' + e.msg; if (e.code !== 429) st.dead = true; throw e; }
          if (e.code === 400 && /language/i.test(e.msg) && lang) continue;
          if ((e.code === 400 || e.code === 404 || e.code === 422) && /model/i.test(e.msg)) { badModel.add(m); break; }
          if (e.code === 404 || e.code === 422) break;
        }
      }
    }
    st.err = last ? (last.code + ' ' + last.msg) : 'no model'; throw last || new Error('no model');
  }
  function get(w, t) {
    const id = vid(w, t), f = file(id);
    if (fs.existsSync(f)) return Promise.resolve(f);
    if (!KEY || st.dead) return Promise.reject(new Error('off'));
    if (inflight.has(id)) return inflight.get(id);
    const p = synth(w, t).then(b => { fs.writeFileSync(f + '.tmp', b); fs.renameSync(f + '.tmp', f); st.done++; return f; }).finally(() => inflight.delete(id));
    inflight.set(id, p); return p;
  }
  // předgenerování na pozadí (pomalu, jedna věta za druhou)
  async function pregen() {
    if (!KEY || st.busy) return; st.busy = true;
    try { for (const l of LINES) { if (st.dead) break; if (fs.existsSync(file(vid(l.w, l.t)))) continue; try { await get(l.w, l.t); } catch (e) { st.fail++; if (e && e.code === 429) await new Promise(r => setTimeout(r, 20000)); } await new Promise(r => setTimeout(r, 350)); } }
    finally { st.busy = false; }
  }
  if (KEY) setTimeout(() => pregen().catch(() => { }), 5000);
  function ready() { try { return fs.readdirSync(DIR).filter(n => n.endsWith('.mp3')).length; } catch (e) { return 0; } }

  async function handle(req, res, parts, url) {
    if (parts[2] === 'info') return o.json(res, 200, { on: !!KEY && !st.dead, cfg: CFG, ready: ready(), total: LINES.length, busy: st.busy, err: st.err ? st.err.slice(0, 160) : '', model: st.model });
    if (parts[2] === 'a' && parts[3] && req.method === 'GET') {
      const w = url.searchParams.get('w') || '', t = url.searchParams.get('t') || '';
      if (!allowed(w, t) || parts[3] !== vid(w, t) + '.mp3') { res.writeHead(404); res.end(); return; }
      if (o.limited && o.limited(o.ip(req) + '/v', 600)) { res.writeHead(429); res.end(); return; }
      let f; try { f = await get(w, t); } catch (e) { res.writeHead(404, { 'cache-control': 'no-store' }); res.end(); return; }
      fs.readFile(f, (err, b) => { if (err) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': b.length, 'cache-control': 'public, max-age=31536000, immutable' }); res.end(b); });
      return;
    }
    o.json(res, 404, { error: 'unknown' });
  }
  return { handle, vid, st };
};
