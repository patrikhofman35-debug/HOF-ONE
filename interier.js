// HOF-ONE – interiér na míru pro každé auto: 16 volantů, 20 sad budíků (od ručičkových po digitální), 20 řadicích pák,
// 6 typů sedaček a 8 druhů čalounění. Volí se v editoru aut (záložka Okna a interiér); výchozí „automaticky“ vybere hra podle auta
// (rally, terénní, veterán, luxusní, supersport, běžné auto) a jména – každé auto tak dostane trochu jiný interiér.
// Používá pomocníky ze hry: intRBox, intT, IntAcc (index.html). Nastavení v cfg: intSw, intGa, intSh, intSe, intUp (id varianty).
'use strict';
(function () {
  const W = [['k3', 'Klasický tříramenný'], ['k4', 'Čtyřramenný'], ['k2', 'Dvouramenný (80. léta)'], ['sport', 'Sportovní se zploštělým spodkem'], ['gt', 'GT s karbonem a pádly'],
    ['rally', 'Rally – hluboká miska, semiš'], ['race', 'Závodní (formule) s displejem'], ['yoke', 'Řidítka (yoke)'], ['wood', 'Dřevěný věnec, hliníková ramena'], ['banjo', 'Veterán – drátěná ramena'],
    ['truck', 'Velký čtyřramenný (nákladní)'], ['lux', 'Luxusní dvouramenný s dřevem'], ['mono', 'Jednoramenný'], ['off', 'Terénní polstrovaný'], ['drift', 'Drift – malá hluboká miska'], ['multi', 'Moderní multifunkční']];
  const G = [['sport2', 'Sportovní – dva černé budíky'], ['classic3', 'Klasické – tři budíky'], ['vintage', 'Veterán – krémové s chromem'], ['white', 'Bílé sportovní'], ['race', 'Závodní – velký otáčkoměr'],
    ['rally', 'Rally – otáčkoměr a malé budíky'], ['luxury', 'Luxusní – šampaň s chromem'], ['carbon', 'Karbon s červenou'], ['truck', 'Nákladní – šest budíků'], ['muscle', 'Muscle car – oranžové číslice'],
    ['strip', 'Retro páskový tachometr'], ['blue', 'Modře podsvícené'], ['offroad', 'Terénní s kompasem'], ['hybrid', 'Ručička a displej'], ['gt', 'GT – ručička v displeji'],
    ['digblue', 'Digitální modrý (oblouky)'], ['digsport', 'Digitální sportovní (červený)'], ['digmin', 'Digitální minimalistický'], ['lcd80', 'LCD 80. let (zelený)'], ['racedash', 'Závodní displej s kontrolkami']];
  const S = [['ball', 'Klasická koule'], ['leather', 'Kožená hlavice s měchem'], ['short', 'Krátká sportovní (hliník)'], ['gate', 'Otevřená kulisa s chromem'], ['seq', 'Sekvenční rally'],
    ['tbar', 'Automat T-páka (PRND)'], ['rotary', 'Otočný volič'], ['joy', 'Joystick (elektronický)'], ['buttons', 'Tlačítka PRND'], ['column', 'Páka pod volantem'],
    ['truck', 'Dlouhá nákladní páka'], ['wood', 'Dřevěná hlavice (veterán)'], ['cue', 'Bílá koule'], ['mushroom', 'Hříbek (hot rod)'], ['crystal', 'Křišťálová hlavice'],
    ['chrome', 'Chromový automat s kulisou'], ['paddle', 'Jen pádla (karbonová konzole)'], ['offroad', 'Páka + reduktor'], ['dogleg', 'Závodní s pojistkou zpátečky'], ['rallyhb', 'Sekvenční + hydraulická ruční brzda']];
  const SE = [['comfort', 'Pohodlné'], ['sport', 'Sportovní s boky'], ['bucket', 'Skořepinové závodní'], ['classic', 'Klasické ploché'], ['luxury', 'Luxusní polstrované'], ['offroad', 'Terénní s vysokým opěradlem']];
  const UP = [['leather', 'Hladká kůže'], ['quilt', 'Prošívaná kůže (kosočtverce)'], ['perf', 'Perforovaná kůže'], ['alcantara', 'Alcantara'], ['cloth', 'Látka'], ['tartan', 'Kostka (tartan)'], ['stripe', 'Závodní pruhy'], ['pepita', 'Kohoutí stopa (pepito)']];

  // ---- automatická volba podle auta ----
  const hash = s => { let h = 2166136261; for (const c of String(s || '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 };
  function kind(cfg) {
    const n = String(cfg.name || ''), p = +cfg.power || 150, m = +cfg.mass || 1500;
    if (/rally|rallye|\br5\b|wrc|special/i.test(n)) return 'rally';
    if (/baja|truck|trophy|jeep|\bxj\b|grizzly|4x4|army|armádn|expedi/i.test(n)) return 'off';
    if (/19[5-8]\d|veter|classic|retro|tatran/i.test(n)) return 'classic';
    if (/crewe|albion|gt9|w12|lux/i.test(n) || (m > 2000 && p > 300)) return 'lux';
    if (p / m > .22 || /v10|v12|w16|hyper|gtr|gt-x|kestrel|zefiro|raijin|falke|toro|tempesta|rosso/i.test(n)) return 'super';
    return 'road'
  }
  const AUTO = {
    rally: { w: ['rally', 'drift', 'race'], g: ['rally', 'racedash', 'race'], s: ['seq', 'rallyhb', 'dogleg'], se: 'bucket', u: ['alcantara', 'stripe'], c: [0x1d1e22, 0x1e5fd0] },
    off: { w: ['off', 'truck', 'k4'], g: ['offroad', 'truck', 'classic3'], s: ['offroad', 'truck', 'ball'], se: 'offroad', u: ['cloth', 'leather'], c: [0x3a3b36, 0x9a7a40] },
    classic: { w: ['banjo', 'wood', 'k2'], g: ['vintage', 'strip', 'classic3'], s: ['wood', 'cue', 'mushroom'], se: 'classic', u: ['tartan', 'pepita', 'cloth'], c: [0x6b3d22, 0xd9c9a0] },
    lux: { w: ['lux', 'multi', 'wood'], g: ['luxury', 'hybrid', 'digmin'], s: ['rotary', 'crystal', 'chrome'], se: 'luxury', u: ['quilt', 'perf', 'leather'], c: [0xc29a6b, 0x5a3a22] },
    super: { w: ['gt', 'sport', 'race'], g: ['carbon', 'digsport', 'gt', 'white'], s: ['paddle', 'gate', 'short'], se: 'sport', u: ['alcantara', 'perf', 'stripe'], c: [0x18181b, 0xc81d25] },
    road: { w: ['k3', 'multi', 'k4', 'sport'], g: ['sport2', 'hybrid', 'digblue', 'blue'], s: ['leather', 'tbar', 'joy', 'ball'], se: 'comfort', u: ['leather', 'cloth', 'perf'], c: [0x2b2c30, 0x8a1c22] }
  };
  function auto(cfg) {
    const k = kind(cfg || {}), A = AUTO[k], h = hash((cfg && cfg.name) || k), pk = (L, s) => L[(h >>> s) % L.length];
    return { kind: k, w: pk(A.w, 0), g: pk(A.g, 3), s: pk(A.s, 7), se: A.se, u: pk(A.u, 11), c: A.c }
  }
  const has = (L, id) => L.some(q => q[0] === id);
  function pick(cfg) {
    cfg = cfg || {}; const a = auto(cfg);
    return { kind: a.kind, w: has(W, cfg.intSw) ? cfg.intSw : a.w, g: has(G, cfg.intGa) ? cfg.intGa : a.g, s: has(S, cfg.intSh) ? cfg.intSh : a.s, se: has(SE, cfg.intSe) ? cfg.intSe : a.se, u: has(UP, cfg.intUp) ? cfg.intUp : a.u,
      cSeat: cfg.intC != null ? cfg.intC : a.c[0], cAcc: cfg.intA != null ? cfg.intA : a.c[1] }
  }

  // ---- pomocníci geometrie ----
  const V = (x, y, z) => new THREE.Vector3(x, y, z), Y1 = V(0, 1, 0);
  function segM(a, b) { const d = V(b.x - a.x, b.y - a.y, b.z - a.z), l = d.length() || 1e-4, q = new THREE.Quaternion().setFromUnitVectors(Y1, d.clone().divideScalar(l)); return { m: new THREE.Matrix4().compose(V((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), q, V(1, 1, 1)), l } }
  function rod(acc, a, b, r, col, n) { const s = segM(a, b); acc.add(new THREE.CylinderGeometry(r, r, s.l, n || 8), s.m, col) }
  function bar(acc, a, b, w, t, col) { const s = segM(a, b); acc.add(intRBox(w, s.l, t, Math.min(w, t) * .35, 1), s.m, col) }
  function cyl(r0, r1, h, n) { const g = new THREE.CylinderGeometry(r0, r1, h, n || 16); g.rotateX(Math.PI / 2); return g }   // osa z
  const M0 = () => new THREE.Matrix4();
  function tube(pts, r, closed, n, rad) { const c = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], p[2] || 0)), closed, 'centripetal'); return new THREE.TubeGeometry(c, n || 64, r, rad || 10, closed) }
  function ringPts(R, flat, n) { const o = []; for (let i = 0; i < (n || 40); i++) { const a = i / (n || 40) * Math.PI * 2; let x = Math.cos(a) * R, y = Math.sin(a) * R; if (flat && y < -R * flat) { y = -R * flat; x *= 1.04 } o.push([x, y, 0]) } return o }
  function arcTorus(acc, R, t, a0, a1, col, seg) { const g = new THREE.TorusGeometry(R, t, 10, seg || 24, a1 - a0); g.rotateZ(a0); acc.add(g, M0(), col) }

  // ---- volanty (lokálně: věnec v rovině XY, +z k řidiči, +y nahoru) ----
  const BLK = 0x141416, SUEDE = 0x2a2a2d, WOOD = 0x7a4a22, CARB = 0x232428, ALU = 0xb9bdc2, CHR = 0xd8dce0, RED = 0xc8402a, YEL = 0xf2c230;
  function spoke(acc, a, r0, r1, w, t, col, z0, z1) { bar(acc, V(Math.cos(a) * r0, Math.sin(a) * r0, z0 || 0), V(Math.cos(a) * r1, Math.sin(a) * r1, z1 || 0), w, t, col) }
  function hub(acc, r, pad, col, padCol) { acc.add(cyl(r, r * 1.12, .05, 18), intT(0, 0, -.01), col); if (pad) acc.add(intRBox(pad[0], pad[1], .035, .03, 2), intT(0, -.005, .02), padCol || 0x1e1f22) }
  function mark(acc, R, col, z) { acc.add(intRBox(.022, .032, .012, .004, 1), intT(0, R, z || .012), col) }
  function paddles(acc, R) { for (const s of [-1, 1]) acc.add(intRBox(.06, .11, .006, .003, 1), intT(s * R * .62, .02, -.045, 0, 0, s * -.25), ALU) }
  function wheel(SW, id, mob) {
    const seg = mob ? 24 : 48;
    switch (id) {
      case 'k4': SW.add(new THREE.TorusGeometry(.19, .016, 10, seg), M0(), BLK); hub(SW, .06, [.12, .12]); for (const a of [.12, .88, 1.3, 1.7]) spoke(SW, a * Math.PI, .06, .185, .035, .016, 0x3a3d42); break;
      case 'k2': SW.add(new THREE.TorusGeometry(.19, .015, 10, seg), M0(), BLK); hub(SW, .055, [.17, .09]); for (const a of [0, Math.PI]) spoke(SW, a, .07, .185, .05, .014, 0x2b2d31); break;
      case 'sport': SW.add(tube(ringPts(.178, .78), .02, true, seg, 10), M0(), BLK); hub(SW, .058, [.12, .1]); for (const a of [0, Math.PI]) spoke(SW, a, .06, .175, .035, .016, 0x3a3d42); spoke(SW, -Math.PI / 2, .06, .14, .05, .016, 0x3a3d42); mark(SW, .178, RED); break;
      case 'gt': SW.add(tube(ringPts(.172, .74), .019, true, seg, 10), M0(), SUEDE); arcTorus(SW, .172, .0195, Math.PI * .28, Math.PI * .72, CARB, 12); hub(SW, .056, [.11, .09]); for (const a of [0, Math.PI]) spoke(SW, a, .058, .17, .03, .016, CARB); spoke(SW, -Math.PI / 2, .058, .13, .045, .016, CARB); paddles(SW, .172); mark(SW, .172, RED); break;
      case 'rally': SW.add(new THREE.TorusGeometry(.175, .02, 10, seg), M0(), SUEDE); for (const a of [0, Math.PI, -Math.PI / 2]) spoke(SW, a, .045, .172, .038, .006, 0x111214, -.075, 0); SW.add(cyl(.045, .05, .03, 16), intT(0, 0, -.08), 0x111214); SW.add(cyl(.028, .028, .012, 14), intT(0, 0, -.06), RED); mark(SW, .175, YEL, .014); break;
      case 'race': { SW.add(tube([[-.15, .07], [.15, .07], [.16, -.02], [.12, -.075], [-.12, -.075], [-.16, -.02]], .015, true, seg, 8), M0(), CARB); for (const s of [-1, 1]) SW.add(cyl(.024, .024, .13, 12).rotateX(Math.PI / 2), intT(s * .15, -.005, 0), SUEDE);
        SW.add(intRBox(.22, .11, .03, .01, 1), intT(0, 0, -.005), CARB); SW.add(intRBox(.1, .045, .006, .002, 1), intT(0, .02, .012), 0x0a4058); const bc = [RED, YEL, 0x2b8be0, 0x36c05a, 0xf08a24, 0xe6e6e6]; bc.forEach((c, i) => SW.add(cyl(.009, .009, .01, 10), intT(-.07 + (i % 3) * .07 * (i < 3 ? 1 : 1), i < 3 ? -.028 : -.05, .014), c)); paddles(SW, .2); break }
      case 'yoke': { SW.add(tube([[-.17, .06], [-.175, -.02], [-.12, -.08], [0, -.09], [.12, -.08], [.175, -.02], [.17, .06]], .019, false, seg, 10), M0(), BLK); for (const s of [-1, 1]) SW.add(new THREE.SphereGeometry(.02, 10, 8), intT(s * .17, .06, 0), BLK);
        for (const s of [-1, 1]) spoke(SW, s > 0 ? -.2 : Math.PI + .2, .05, .16, .04, .016, 0x2b2d31); hub(SW, .055, [.13, .09]); break }
      case 'wood': SW.add(new THREE.TorusGeometry(.19, .015, 10, seg), M0(), WOOD); for (const a of [0, Math.PI, -Math.PI / 2]) { spoke(SW, a, .05, .185, .04, .006, ALU); for (const f of [.45, .7]) SW.add(cyl(.008, .008, .008, 10), intT(Math.cos(a) * .185 * f, Math.sin(a) * .185 * f, .004), 0x1a1a1a) } SW.add(cyl(.04, .04, .03, 18), intT(0, 0, .004), BLK); break;
      case 'banjo': { SW.add(new THREE.TorusGeometry(.205, .009, 8, seg), M0(), 0xe8dcc0); SW.add(cyl(.035, .04, .04, 16), intT(0, 0, -.01), CHR); for (const a0 of [Math.PI / 2, Math.PI * 7 / 6, -Math.PI / 6]) for (let i = 0; i < 4; i++) { const a = a0 - .12 + i * .08; rod(SW, V(Math.cos(a0) * .03, Math.sin(a0) * .03, -.01), V(Math.cos(a) * .2, Math.sin(a) * .2, 0), .0022, CHR, 5) } SW.add(cyl(.022, .022, .01, 14), intT(0, 0, .012), 0x2a2a2a); break }
      case 'truck': SW.add(new THREE.TorusGeometry(.225, .016, 10, seg), M0(), 0x1b1c1e); SW.add(cyl(.07, .075, .05, 18), intT(0, 0, -.01), 0x25272a); for (const a of [.25, .75, 1.25, 1.75]) spoke(SW, a * Math.PI, .07, .22, .02, .012, 0x2b2d31); break;
      case 'lux': SW.add(new THREE.TorusGeometry(.19, .017, 10, seg), M0(), 0x2a201a); arcTorus(SW, .19, .0175, Math.PI * .25, Math.PI * .75, WOOD, 14); arcTorus(SW, .19, .0175, Math.PI * 1.3, Math.PI * 1.7, WOOD, 12); hub(SW, .06, [.15, .11], 0x2a201a, 0x2a201a); for (const a of [-.15, Math.PI + .15]) spoke(SW, a, .07, .185, .06, .015, 0x2a201a); SW.add(intRBox(.05, .012, .01, .004, 1), intT(0, -.03, .04), CHR); break;
      case 'mono': SW.add(new THREE.TorusGeometry(.19, .016, 10, seg), M0(), BLK); SW.add(cyl(.065, .07, .05, 18), intT(0, 0, -.01), 0x1e1f22); spoke(SW, -Math.PI / 2, .06, .185, .07, .016, 0x2b2d31); SW.add(intRBox(.11, .07, .03, .025, 2), intT(0, .005, .02), 0x1e1f22); break;
      case 'off': SW.add(new THREE.TorusGeometry(.2, .023, 10, seg), M0(), 0x3a3b3e); SW.add(cyl(.08, .085, .06, 18), intT(0, 0, -.005), 0x2a2b2e); SW.add(intRBox(.14, .13, .045, .04, 2), intT(0, 0, .02), 0x333437); for (const a of [.15, .85, 1.3, 1.7]) spoke(SW, a * Math.PI, .07, .195, .04, .02, 0x2a2b2e); break;
      case 'drift': { SW.add(new THREE.TorusGeometry(.16, .021, 10, seg), M0(), SUEDE); for (const a of [0, Math.PI, -Math.PI / 2]) spoke(SW, a, .04, .157, .032, .006, 0x131315, -.085, 0); SW.add(cyl(.042, .046, .03, 16), intT(0, 0, -.09), 0x131315); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; SW.add(cyl(.005, .005, .012, 8), intT(Math.cos(a) * .032, Math.sin(a) * .032, -.07), CHR) } SW.add(cyl(.026, .026, .012, 14), intT(0, 0, -.068), 0xd02a2a); break }
      case 'multi': SW.add(tube(ringPts(.185, .86), .018, true, seg, 10), M0(), BLK); hub(SW, .058, [.13, .1]); for (const a of [0, Math.PI]) { spoke(SW, a, .06, .18, .05, .016, 0x2b2d31); for (let i = 0; i < 3; i++) SW.add(cyl(.007, .007, .008, 8), intT(Math.cos(a) * (.09 + i * .022), .008, .012), [0xe6e6e6, 0x9ad0ff, 0xe6e6e6][i]) } spoke(SW, -Math.PI / 2, .06, .15, .04, .016, 0x2b2d31); SW.add(intRBox(.07, .012, .01, .004, 1), intT(0, -.035, .04), CHR); break;
      default: { SW.add(new THREE.TorusGeometry(.185, .017, mob ? 7 : 10, mob ? 24 : 40), M0(), BLK); SW.add(cyl(.06, .07, .05, 14), intT(0, 0, -.01), 0x1a1b1d); SW.add(intRBox(.13, .1, .035, .03, mob ? 2 : 3), intT(0, -.005, .02), 0x1e1f22);
        for (const a of [0, Math.PI, -Math.PI / 2]) SW.add(intRBox(.13, .03, .016, .008, 1), intT(Math.cos(a) * .11, Math.sin(a) * .11, 0, 0, 0, a), 0x4c5056); mark(SW, .185, RED) }
    }
  }

  // ---- budíky: plátno 512 × 208 na ploše .36 × .146 m ----
  const CW = 512, CH = 208, PW = .36, PH = .146, TEX = {};
  function canvas() { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return c }
  function texOf(c) { const t = new THREE.CanvasTexture(c); try { t.encoding = THREE.sRGBEncoding } catch (e) { } t.anisotropy = 4; return t }
  // ručičkový budík; o: {face:[c0,c1], ring, bezel (chrom), tick, num, red (0..1), max, step, lab, div (dělitel čísel), a0, sw, font, fine}
  function dial(g, cx, cy, r, o) {
    const a0 = o.a0 != null ? o.a0 : Math.PI * .75, sw = o.sw != null ? o.sw : Math.PI * 1.5;
    if (o.bezel) { const gb = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r); gb.addColorStop(0, '#f4f6f8'); gb.addColorStop(.5, '#7d838a'); gb.addColorStop(1, '#e8ebee'); g.fillStyle = gb; g.beginPath(); g.arc(cx, cy, r + 6, 0, 7); g.fill() }
    const gr = g.createRadialGradient(cx, cy - r * .3, r * .1, cx, cy, r); gr.addColorStop(0, o.face[0]); gr.addColorStop(1, o.face[1]); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    if (o.ring) { g.strokeStyle = o.ring; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r - 1.5, 0, 7); g.stroke() }
    if (o.red != null) { g.strokeStyle = o.redc || '#d0202a'; g.lineWidth = Math.max(4, r * .07); g.beginPath(); g.arc(cx, cy, r * .9, a0 + sw * o.red, a0 + sw); g.stroke() }
    if (o.max) {
      const n = Math.round(o.max / o.step), sub = o.fine ? 4 : 2; for (let i = 0; i <= n * sub; i++) {
        const a = a0 + sw * i / (n * sub), big = i % sub === 0, r0 = r * (big ? .8 : .86); g.strokeStyle = big ? o.tick : (o.tick2 || o.tick); g.lineWidth = big ? Math.max(2, r * .03) : Math.max(1, r * .016);
        g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r * .94, cy + Math.sin(a) * r * .94); g.stroke();
        if (big && r > 40) { g.fillStyle = o.num; g.font = (o.font || '600 ') + Math.round(r * .17) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(Math.round(i / sub * o.step / (o.div || 1))), cx + Math.cos(a) * r * .64, cy + Math.sin(a) * r * .64) }
      }
    }
    if (o.lab) { g.fillStyle = o.labc || o.num; g.font = '500 ' + Math.round(r * .13) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(o.lab, cx, cy + r * .45) }
  }
  function smallDial(g, cx, cy, r, o, lab) { dial(g, cx, cy, r, Object.assign({}, o, { max: 4, step: 1, num: 'rgba(0,0,0,0)', lab: null, red: o.redSmall })); g.fillStyle = o.num; g.font = '600 ' + Math.round(r * .32) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, cx, cy + r * .45) }
  // jehly: [{k, x, y, r (px), a0, sw, col, len}] – k = rpm | kmh | fuel | temp | oil | turbo | volt
  const BL = { face: ['#1c1f24', '#0a0b0d'], ring: '#5a6068', tick: '#f2f4f6', tick2: '#9aa2ac', num: '#e9edf1' };
  function analog(id, rl, vmax) {
    const c = canvas(), g = c.getContext('2d'), tm = Math.ceil(rl / 1000) + 1, st = vmax > 200 ? 40 : 20, red = rl / (tm * 1000), N = [], A0 = Math.PI * .75, SW = Math.PI * 1.5;
    const need = (k, x, y, r, col, a0, sw, len) => N.push({ k, x, y, r, col: col || 0xff6a1a, a0: a0 != null ? a0 : A0, sw: sw != null ? sw : SW, len: len || .82 });
    const two = (o, nc) => { dial(g, 128, 104, 96, Object.assign({}, o, { max: tm * 1000, step: 1000, div: 1000, lab: 'x1000', red })); dial(g, 384, 104, 96, Object.assign({}, o, { max: vmax, step: st, lab: 'km/h' })); need('rpm', 128, 104, 96, nc); need('kmh', 384, 104, 96, nc) };
    const bg = col => { g.fillStyle = col; g.fillRect(0, 0, CW, CH) };
    switch (id) {
      case 'classic3': bg('#07080a'); dial(g, 256, 104, 98, Object.assign({}, BL, { max: vmax, step: st, lab: 'km/h' })); need('kmh', 256, 104, 98); dial(g, 92, 112, 76, Object.assign({}, BL, { max: tm * 1000, step: 1000, div: 1000, lab: 'x1000', red })); need('rpm', 92, 112, 76);
        smallDial(g, 422, 70, 46, BL, 'PALIVO'); need('fuel', 422, 70, 46, 0xff6a1a, Math.PI * .75, Math.PI * 1.5); smallDial(g, 422, 160, 40, Object.assign({}, BL, { redSmall: .8 }), '°C'); need('temp', 422, 160, 40); break;
      case 'vintage': { bg('#1a1410'); const o = { face: ['#f3ead2', '#d9cba6'], bezel: 1, tick: '#1b1b1b', num: '#1b1b1b', font: '500 ' }; two(o, 0x111111); g.fillStyle = '#c9b98e'; g.beginPath(); g.arc(256, 40, 26, 0, 7); g.fill(); g.strokeStyle = '#8a8170'; g.lineWidth = 3; g.stroke(); break }
      case 'white': bg('#050506'); two({ face: ['#ffffff', '#e4e6ea'], ring: '#9aa0a8', tick: '#111', tick2: '#555', num: '#111' }, 0xe01e1e); break;
      case 'race': { bg('#060607'); dial(g, 256, 112, 100, { face: ['#fafafa', '#dcdfe3'], ring: '#c8102e', tick: '#111', num: '#111', max: tm * 1000, step: 1000, div: 1000, lab: 'RPM x1000', red, a0: Math.PI * .7, sw: Math.PI * 1.6 }); need('rpm', 256, 112, 100, 0xff3010, Math.PI * .7, Math.PI * 1.6);
        for (let i = 0; i < 10; i++) { g.fillStyle = i < 6 ? '#1f8f2f' : i < 8 ? '#c9a21c' : '#b0141c'; g.beginPath(); g.arc(150 + i * 23.5, 12, 7, 0, 7); g.fill() } g.fillStyle = '#0d1116'; g.fillRect(400, 80, 92, 50); g.strokeStyle = '#2b3743'; g.strokeRect(400, 80, 92, 50); break }
      case 'rally': { bg('#08090a'); dial(g, 256, 104, 98, Object.assign({}, BL, { max: tm * 1000, step: 1000, div: 1000, lab: 'x1000', red, face: ['#20242a', '#0c0d10'] })); need('rpm', 256, 104, 98, 0xffd21a); smallDial(g, 80, 70, 50, BL, 'TURBO'); need('turbo', 80, 70, 50, 0xffd21a); smallDial(g, 80, 160, 40, BL, 'OLEJ'); need('oil', 80, 160, 40, 0xffd21a); smallDial(g, 432, 70, 50, BL, '°C'); need('temp', 432, 70, 50, 0xffd21a);
        dial(g, 432, 160, 40, Object.assign({}, BL, { max: vmax, step: vmax > 200 ? 80 : 40 })); need('kmh', 432, 160, 40, 0xffd21a); break }
      case 'luxury': bg('#120e0a'); two({ face: ['#efe2c4', '#c9b38a'], bezel: 1, tick: '#3a2a1a', tick2: '#6a5640', num: '#2a1e12', fine: 1, font: '400 ', redc: '#8a1a14' }, 0x1a1a1a); break;
      case 'carbon': { const p = 8; for (let y = 0; y < CH; y += p) for (let x = 0; x < CW; x += p) { g.fillStyle = ((x + y) / p) % 2 ? '#1b1c1e' : '#26272a'; g.fillRect(x, y, p, p) } two({ face: ['#18191c', '#08090a'], ring: '#c8102e', tick: '#fff', tick2: '#b0b4ba', num: '#fff', redc: '#ff1a1a' }, 0xff2010); break }
      case 'truck': { bg('#0b0c0d'); dial(g, 100, 92, 84, Object.assign({}, BL, { max: tm * 1000, step: 1000, div: 1000, lab: 'x1000', red })); need('rpm', 100, 92, 84); dial(g, 412, 92, 84, Object.assign({}, BL, { max: vmax, step: st, lab: 'km/h' })); need('kmh', 412, 92, 84);
        [['fuel', 'PALIVO'], ['temp', '°C'], ['oil', 'OLEJ'], ['volt', 'V']].forEach(([k, l], i) => { const x = 214 + (i % 2) * 84, y = i < 2 ? 56 : 150; smallDial(g, x, y, 36, BL, l); need(k, x, y, 36) }); break }
      case 'muscle': { bg('#050505'); const o = { face: ['#101010', '#020202'], ring: '#7a7a7a', tick: '#ff9a1a', tick2: '#a06020', num: '#ff9a1a', font: '700 ' }; dial(g, 150, 100, 92, Object.assign({}, o, { max: vmax, step: st, lab: 'km/h' })); need('kmh', 150, 100, 92, 0xffffff); dial(g, 362, 100, 92, Object.assign({}, o, { max: tm * 1000, step: 1000, div: 1000, lab: 'x1000', red })); need('rpm', 362, 100, 92, 0xffffff);
        for (const [x, l, k] of [[18, 'OIL', 'oil'], [494, 'TEMP', 'temp']]) { smallDial(g, x + (x < 100 ? 20 : -20), 180, 22, o, l); need(k, x + (x < 100 ? 20 : -20), 180, 22, 0xffffff) } break }
      case 'strip': { bg('#14110d'); g.fillStyle = '#e9dfc4'; g.fillRect(30, 50, 452, 70); g.strokeStyle = '#8a8170'; g.lineWidth = 4; g.strokeRect(30, 50, 452, 70); g.fillStyle = '#1a1a1a'; g.font = '600 18px system-ui,sans-serif'; g.textAlign = 'center';
        const n = Math.round(vmax / st); for (let i = 0; i <= n; i++) { const x = 46 + 420 * i / n; g.fillRect(x - 1, 54, 2, 18); g.fillText(String(i * st), x, 92) } g.font = '500 14px system-ui,sans-serif'; g.fillText('km/h', 256, 114);
        N.push({ k: 'kmh', lin: 1, x: 46, y: 64, w: 420, col: 0xd0281a }); smallDial(g, 120, 168, 32, Object.assign({}, BL, { face: ['#e9dfc4', '#d2c59e'], tick: '#111', num: '#111' }), 'PALIVO'); need('fuel', 120, 168, 32, 0xd0281a); smallDial(g, 392, 168, 32, Object.assign({}, BL, { face: ['#e9dfc4', '#d2c59e'], tick: '#111', num: '#111' }), '°C'); need('temp', 392, 168, 32, 0xd0281a); break }
      case 'blue': bg('#02060c'); two({ face: ['#0a1a2c', '#020812'], ring: '#2a6ab0', tick: '#7ec8ff', tick2: '#3a7ab8', num: '#9fd6ff', redc: '#ff3a3a' }, 0xff4a2a); break;
      case 'offroad': { bg('#0b0c0a'); const o = Object.assign({}, BL, { face: ['#24261f', '#0e0f0b'], tick: '#e8e4c8', num: '#e8e4c8' }); dial(g, 110, 104, 92, Object.assign({}, o, { max: tm * 1000, step: 1000, div: 1000, lab: 'x1000', red })); need('rpm', 110, 104, 92, 0xffa020); dial(g, 402, 104, 92, Object.assign({}, o, { max: vmax, step: st, lab: 'km/h' })); need('kmh', 402, 104, 92, 0xffa020);
        dial(g, 256, 70, 46, Object.assign({}, o, { max: 0 })); g.fillStyle = '#e8e4c8'; g.font = '700 18px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; [['S', 0, -30], ['J', 0, 30], ['Z', -30, 0], ['V', 30, 0]].forEach(([t, dx, dy]) => g.fillText(t, 256 + dx, 70 + dy)); need('compass', 256, 70, 46, 0xd02020, 0, Math.PI * 2, .7);
        smallDial(g, 256, 160, 38, o, '°C'); need('temp', 256, 160, 38, 0xffa020); break }
      default: bg('#07080a'); two(BL, 0xff6a1a); g.fillStyle = '#10161c'; g.fillRect(222, 150, 68, 30); g.strokeStyle = '#2b3743'; g.strokeRect(222, 150, 68, 30)
    }
    return { c, N, tm, vmax }
  }
  // digitální (a hybridní) displeje – překreslují se za jízdy (~11× za s)
  const DIG = { hybrid: 1, gt: 1, digblue: 1, digsport: 1, digmin: 1, lcd80: 1, racedash: 1 };
  function digDraw(id, g, s, tm, vmax) {
    const rl = s.red || 7000, f = Math.min(1, s.rpm / (tm * 1000)), kmh = Math.round(s.kmh), gear = s.gear > 0 ? String(s.gear) : s.gear < 0 ? 'R' : 'N', txt = (t, x, y, sz, col, w, al) => { g.fillStyle = col; g.font = (w || 700) + ' ' + sz + 'px system-ui,sans-serif'; g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y) };
    switch (id) {
      case 'hybrid': { g.fillStyle = '#0a0d12'; g.fillRect(180, 40, 152, 128); g.strokeStyle = '#2a3a4a'; g.lineWidth = 2; g.strokeRect(180, 40, 152, 128); txt(String(kmh), 256, 92, 48, '#e8f2ff'); txt('km/h', 256, 126, 15, '#7d93a8', 500); txt(gear, 256, 152, 20, '#ffb02a'); break }
      case 'gt': { g.fillStyle = '#05070a'; g.fillRect(0, 0, CW, CH); const gr = g.createLinearGradient(0, 0, 0, CH); gr.addColorStop(0, '#101820'); gr.addColorStop(1, '#030507'); g.fillStyle = gr; g.fillRect(14, 8, CW - 28, CH - 16);
        g.strokeStyle = '#ff2a1a'; g.lineWidth = 8; g.beginPath(); g.arc(256, 112, 92, Math.PI * .75 + Math.PI * 1.5 * (rl / (tm * 1000)), Math.PI * 2.25); g.stroke(); txt(gear, 256, 112, 54, '#fff'); txt(kmh + ' km/h', 256, 172, 18, '#a8c4dc', 600);
        txt('NAVIGACE', 70, 40, 13, '#5a7a94', 600); g.strokeStyle = 'rgba(80,180,230,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 170); g.bezierCurveTo(60, 100, 100, 160, 130, 70); g.stroke(); txt('ECO', 440, 40, 13, '#5a7a94', 600); g.fillStyle = '#2a6ab0'; g.fillRect(400, 60, 80 * Math.min(1, s.thr || 0), 8); break }
      case 'digblue': { g.fillStyle = '#020610'; g.fillRect(0, 0, CW, CH); const arc = (cx, v, col, lab, val) => { g.lineWidth = 12; g.strokeStyle = '#0d2238'; g.beginPath(); g.arc(cx, 110, 80, Math.PI * .8, Math.PI * 2.2); g.stroke(); g.strokeStyle = col; g.beginPath(); g.arc(cx, 110, 80, Math.PI * .8, Math.PI * .8 + Math.PI * 1.4 * Math.max(.001, v)); g.stroke(); txt(val, cx, 104, 40, '#e6f4ff'); txt(lab, cx, 140, 14, '#5aa8e8', 600) };
        arc(130, f, f > rl / (tm * 1000) ? '#ff3a3a' : '#2aa8ff', 'ot/min', String(Math.round(s.rpm / 100) * 100)); arc(382, Math.min(1, s.kmh / vmax), '#2aa8ff', 'km/h', String(kmh)); txt(gear, 256, 60, 34, '#ffb02a'); txt('D', 256, 150, 14, '#3a6a90', 600); break }
      case 'digsport': { g.fillStyle = '#090202'; g.fillRect(0, 0, CW, CH); const n = 30; for (let i = 0; i < n; i++) { const on = i / n < f, x = 30 + i * 15.3, h = 20 + i * 1.6; g.fillStyle = on ? (i / n > rl / (tm * 1000) ? '#ff2020' : i / n > .6 ? '#ff8a20' : '#ff3a3a') : '#2a0c0c'; g.fillRect(x, 70 - h, 11, h) }
        txt(gear, 256, 130, 70, '#fff'); txt(String(kmh), 110, 140, 44, '#ff4a3a'); txt('km/h', 110, 176, 14, '#a05050', 600); txt(String(Math.round(s.rpm)), 400, 140, 34, '#ffd0c0'); txt('ot/min', 400, 176, 14, '#a05050', 600); break }
      case 'digmin': { g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH); txt(String(kmh), 256, 96, 76, '#f2f2f2', 300); txt('km/h', 256, 146, 15, '#8a8a8a', 400); g.fillStyle = '#222'; g.fillRect(80, 172, 352, 4); g.fillStyle = f > rl / (tm * 1000) ? '#e84040' : '#f2f2f2'; g.fillRect(80, 172, 352 * f, 4); txt(gear, 440, 96, 30, '#bfbfbf', 400); break }
      case 'lcd80': { g.fillStyle = '#0a1408'; g.fillRect(0, 0, CW, CH); g.fillStyle = '#0f220c'; g.fillRect(20, 20, CW - 40, CH - 40); const n = 24; for (let i = 0; i < n; i++) { g.fillStyle = i / n < f ? (i > n * .8 ? '#ff8a2a' : '#7dff5a') : '#16320f'; g.fillRect(40 + i * 18, 40, 13, 34) }
        txt(String(kmh).padStart(3, ' '), 160, 132, 64, '#7dff5a', 700); txt('KM/H', 160, 172, 14, '#4aa83a', 700); txt(gear, 380, 128, 48, '#ffb02a', 700); txt('RPM x100 ' + Math.round(s.rpm / 100), 380, 172, 13, '#4aa83a', 700); break }
      case 'racedash': { g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH); const n = 15; for (let i = 0; i < n; i++) { const th = (i + 1) / n, on = f >= th * (rl / (tm * 1000)) * .98 + .02; g.fillStyle = on ? (i < 5 ? '#20e040' : i < 10 ? '#ff2020' : '#3a6aff') : '#121212'; g.beginPath(); g.arc(46 + i * 30, 18, 9, 0, 7); g.fill() }
        g.strokeStyle = '#333'; g.lineWidth = 2; g.strokeRect(186, 40, 140, 150); txt(gear, 256, 115, 96, '#ffe02a'); txt(String(kmh), 90, 90, 40, '#fff'); txt('km/h', 90, 124, 13, '#888', 600); txt(String(Math.round(s.rpm)), 422, 90, 30, '#fff'); txt('ot/min', 422, 124, 13, '#888', 600);
        txt('TC 3', 90, 170, 16, '#3ad0ff', 700); txt('ABS 2', 422, 170, 16, '#3ad0ff', 700); break }
    }
  }
  function gauges(gf, gid, gb, vmax) {
    const rl = gb.redline || 6500, isDig = !!DIG[gid];
    let base = null, tm = Math.ceil(rl / 1000) + 1;
    if (!isDig || gid === 'hybrid') { const k = gid + '|' + rl + '|' + vmax; if (!TEX[k]) { const a = analog(gid === 'hybrid' ? 'hy' : gid, rl, vmax); if (gid === 'hybrid') { const g = a.c.getContext('2d'); g.fillStyle = '#07080a'; g.fillRect(176, 0, 160, CH) } TEX[k] = { t: texOf(a.c), N: a.N, tm: a.tm, vmax: a.vmax, c: a.c } } base = TEX[k]; tm = base.tm }
    const mats = [], nd = [];
    let face, dig = null;
    if (isDig) {
      const c = canvas(), g = c.getContext('2d'), t = texOf(c), bc = base && base.c;
      const draw = s => { if (bc) g.drawImage(bc, 0, 0); else { g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH) } digDraw(gid, g, s, tm, vmax); t.needsUpdate = true };
      draw({ rpm: 0, kmh: 0, gear: 0, red: rl, thr: 0 }); const fm = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); mats.push(fm); face = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), fm); dig = { draw, tex: t }
    } else { const fm = new THREE.MeshBasicMaterial({ map: base.t, toneMapped: false }); mats.push(fm); face = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), fm) }
    gf.add(face);
    if (base) for (const n of base.N) {
      const col = n.col, nm = new THREE.MeshBasicMaterial({ color: col, toneMapped: false }); mats.push(nm);
      if (n.lin) { const m = new THREE.Mesh(new THREE.BoxGeometry(.003, .022, .002), nm); const px = (n.x / CW - .5) * PW, py = (.5 - n.y / CH) * PH; m.position.set(px, py, .003); m.userData = { k: n.k, lin: 1, x0: px, len: n.w / CW * PW }; gf.add(m); nd.push(m); continue }
      const pv = new THREE.Group(), px = (n.x / CW - .5) * PW, py = (.5 - n.y / CH) * PH, L = n.r / CW * PW * n.len; pv.position.set(px, py, .003);
      const ng = new THREE.BoxGeometry(L, Math.max(.0022, L * .06), .002); ng.translate(L * .4, 0, 0); pv.add(new THREE.Mesh(ng, nm));
      const cap = new THREE.Mesh(new THREE.CircleGeometry(Math.max(.004, L * .14), 10), new THREE.MeshBasicMaterial({ color: 0x202226 })); cap.position.z = .002; pv.add(cap); mats.push(cap.material);
      pv.userData = { k: n.k, a0: -n.a0, sw: n.sw }; pv.rotation.z = -n.a0; gf.add(pv); nd.push(pv)
    }
    return { nd, GT: { tm, vmax }, dig, mats, face }
  }
  // hodnota ručičky 0..1
  function val(k, s, GT, t) {
    switch (k) {
      case 'rpm': return Math.min(1.02, s.rpm / (GT.tm * 1000)); case 'kmh': return Math.min(1.02, s.kmh / GT.vmax);
      case 'fuel': return .72; case 'temp': return Math.min(.55, .2 + t / 240); case 'oil': return .35 + .4 * Math.min(1, s.rpm / (GT.tm * 1000));
      case 'turbo': return Math.max(0, (s.thr || 0) * Math.min(1, s.rpm / (GT.tm * 700))); case 'volt': return .58 + (s.rpm > 300 ? .06 : 0); case 'compass': return s.hd || 0; default: return 0
    }
  }

  // ---- řadicí páky (x,y = místo páky na tunelu, z = 0 střed) ----
  function shifter(A, id, o) {
    const { x, y, SW, swX, swY, zd } = o, K = 0x0d0d0e, P = 0x1a1b1d;
    const lever = (h, r, tilt, top, tc) => { const g = new THREE.CylinderGeometry(r * .8, r, h, 8); A.add(g, intT(x, y + h / 2, 0, 0, 0, tilt || .15), CHR); if (top) A.add(top, intT(x - Math.sin(tilt || .15) * h, y + h, 0), tc) };
    const plate = (w, d, col) => A.add(intRBox(w, .02, d, .008, 1), intT(x, y + .01, 0), col || K);
    const boot = (h, col) => { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(.05 * (1 - t) + .012 + .006 * Math.sin(t * 18), t * h)) } A.add(new THREE.LatheGeometry(pts, 12), intT(x, y, 0), col || 0x111112) };
    switch (id) {
      case 'leather': plate(.1, .1); boot(.07); lever(.13, .008, .12, new THREE.SphereGeometry(.028, 12, 9).scale(1, 1.25, 1), 0x2a1a12); break;
      case 'short': plate(.08, .08, 0x222428); boot(.04, 0x111112); lever(.08, .009, .05, new THREE.CylinderGeometry(.022, .018, .05, 14), ALU); break;
      case 'gate': { A.add(intRBox(.13, .012, .1, .004, 1), intT(x, y + .012, 0), CHR); for (const dz of [-.03, 0, .03]) A.add(intRBox(.11, .014, .007, .002, 1), intT(x, y + .016, dz), 0x111); for (const dx of [-.04, 0, .04]) A.add(intRBox(.007, .014, .07, .002, 1), intT(x + dx, y + .016, 0), 0x111); lever(.12, .007, .0, new THREE.SphereGeometry(.024, 14, 10), 0x111111); break }
      case 'seq': plate(.12, .07, 0x202124); A.add(intRBox(.03, .2, .02, .006, 1), intT(x - .02, y + .1, 0, 0, 0, .2), ALU); A.add(intRBox(.11, .025, .03, .01, 1), intT(x - .06, y + .2, 0), 0x111); break;
      case 'tbar': { plate(.12, .16, 0x1c1d20); A.add(intRBox(.11, .005, .02, .002, 1), intT(x, y + .021, .05), 0x2b2d31); const s = 'PRND'; for (let i = 0; i < 4; i++) A.add(intRBox(.012, .004, .012, .002, 1), intT(x + .04 - i * .025, y + .023, .05), i === 3 ? 0xe0e0e0 : 0x666a70);
        A.add(new THREE.CylinderGeometry(.01, .012, .1, 8), intT(x, y + .06, 0), 0x2a2b2e); A.add(intRBox(.03, .05, .09, .015, 2), intT(x, y + .12, 0), 0x18191b); A.add(intRBox(.012, .014, .02, .004, 1), intT(x - .012, y + .13, -.035), 0x9a9ea4); break }
      case 'rotary': plate(.14, .14, 0x1c1d20); A.add(cyl(.04, .042, .03, 28).rotateX(Math.PI / 2), intT(x, y + .035, 0), CHR); A.add(cyl(.032, .032, .006, 28).rotateX(Math.PI / 2), intT(x, y + .052, 0), 0x0f1012); for (let i = 0; i < 4; i++) A.add(intRBox(.008, .004, .008, .002, 1), intT(x + Math.cos(i * .5 - .75) * .055, y + .022, Math.sin(i * .5 - .75) * .055), i === 3 ? 0xff5a3a : 0x9a9ea4); break;
      case 'joy': plate(.12, .1, 0x1c1d20); A.add(intRBox(.07, .06, .05, .022, 2), intT(x, y + .05, 0, 0, 0, .25), 0x1a1b1d); A.add(intRBox(.06, .008, .04, .004, 1), intT(x + .01, y + .085, 0, 0, 0, .25), CHR); A.add(intRBox(.012, .01, .012, .003, 1), intT(x + .03, y + .07, -.04), 0x2a2b2e); break;
      case 'buttons': plate(.16, .08, 0x1c1d20); for (let i = 0; i < 4; i++) A.add(intRBox(.028, .012, .028, .006, 1), intT(x + .045 - i * .032, y + .024, 0), i === 3 ? 0x3a8ae0 : 0x2a2b2e); break;
      case 'column': { plate(.14, .12, 0x1c1d20); A.add(intRBox(.08, .01, .06, .005, 1), intT(x, y + .022, 0), 0x2a2b2e); if (swX != null) { A.add(new THREE.CylinderGeometry(.007, .007, .14, 8).rotateX(Math.PI / 2), intT(swX + .03, swY - .02, zd + Math.sign(zd || 1) * -.09, 0, -.4, 0), 0x1a1b1d); A.add(new THREE.SphereGeometry(.014, 10, 8), intT(swX + .03, swY - .02, zd + Math.sign(zd || 1) * -.15), 0x1a1b1d) } break }
      case 'truck': plate(.12, .12); boot(.1); lever(.32, .011, .25, new THREE.SphereGeometry(.032, 12, 10), 0x111111); break;
      case 'wood': plate(.1, .1, 0x2a1a12); boot(.05, 0x2a1a12); lever(.24, .008, .2, new THREE.SphereGeometry(.03, 14, 10).scale(1, 1.1, 1), WOOD); break;
      case 'cue': plate(.09, .09); boot(.05); lever(.12, .008, .1, new THREE.SphereGeometry(.03, 16, 12), 0xf2f2ee); break;
      case 'mushroom': plate(.09, .09, CHR); lever(.14, .008, .08, new THREE.SphereGeometry(.035, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xb01818); break;
      case 'crystal': plate(.12, .14, 0x1c1d20); lever(.05, .012, 0, new THREE.OctahedronGeometry(.032, 1).scale(1, 1.25, 1), 0xd8eeff); break;
      case 'chrome': { A.add(intRBox(.2, .012, .07, .004, 1), intT(x, y + .012, 0), CHR); A.add(intRBox(.16, .014, .01, .002, 1), intT(x, y + .016, 0), 0x111); lever(.14, .008, .1, new THREE.SphereGeometry(.024, 12, 9).scale(1, .8, 1.5), CHR); break }
      case 'paddle': { A.add(intRBox(.18, .015, .12, .006, 1), intT(x, y + .01, 0), CARB); A.add(cyl(.018, .018, .012, 16).rotateX(Math.PI / 2), intT(x + .04, y + .022, 0), 0xc81818); for (let i = 0; i < 3; i++) A.add(intRBox(.02, .008, .02, .004, 1), intT(x - .02 - i * .03, y + .02, 0), 0x2a2b2e); if (SW && o.wid !== 'gt' && o.wid !== 'race') paddles(SW, .18); break }
      case 'offroad': plate(.14, .12); boot(.07); lever(.22, .009, .18, new THREE.SphereGeometry(.028, 12, 9), 0x111111); A.add(new THREE.CylinderGeometry(.006, .007, .16, 8), intT(x - .06, y + .08, .05, 0, 0, .1), CHR); A.add(new THREE.SphereGeometry(.02, 10, 8), intT(x - .07, y + .16, .05), 0xb02020); break;
      case 'dogleg': plate(.1, .1); boot(.05); lever(.15, .008, .1, new THREE.CylinderGeometry(.02, .02, .06, 14), 0x111111); A.add(cyl(.016, .016, .012, 14).rotateX(Math.PI / 2), intT(x - .012, y + .1, 0), CHR); break;
      case 'rallyhb': plate(.12, .07, 0x202124); A.add(intRBox(.03, .2, .02, .006, 1), intT(x - .02, y + .1, .03, 0, 0, .2), ALU); A.add(intRBox(.11, .025, .03, .01, 1), intT(x - .06, y + .2, .03), 0x111); A.add(intRBox(.025, .33, .025, .008, 1), intT(x - .13, y + .16, .07, 0, 0, -.15), 0xd02020); A.add(intRBox(.04, .1, .035, .012, 1), intT(x - .105, y + .33, .07, 0, 0, -.15), 0x111); break;
      default: A.add(intRBox(.07, .02, .07, .008, 1), intT(x, y + .01, 0), K); A.add(new THREE.CylinderGeometry(.008, .01, .15, 8), intT(x, y + .07, 0, 0, 0, .18), 0x5d6168); A.add(new THREE.SphereGeometry(.026, 12, 9), intT(x - .01, y + .15, 0), 0x17181a)
    }
  }

  // ---- čalounění: textura vzoru (opakuje se), UV podle polohy ----
  function UAcc() { this.p = []; this.n = []; this.u = []; this.i = []; this.nv = 0 }
  UAcc.prototype.add = function (geo, m4, sc) {
    if (geo.index == null) geo = geo; const P = geo.attributes.position, N = geo.attributes.normal, o = this.nv, v = new THREE.Vector3(), nn = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m4), s = sc || 9;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m4); nn.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.p.push(v.x, v.y, v.z); this.n.push(nn.x, nn.y, nn.z);
      const ax = Math.abs(nn.x), ay = Math.abs(nn.y), az = Math.abs(nn.z); if (ax >= ay && ax >= az) this.u.push(v.z * s, v.y * s); else if (ay >= az) this.u.push(v.x * s, v.z * s); else this.u.push(v.x * s, v.y * s)
    }
    const I = geo.index; if (I) for (let i = 0; i < I.count; i++) this.i.push(I.getX(i) + o); else for (let i = 0; i < P.count; i++) this.i.push(i + o); this.nv += P.count; geo.dispose()
  };
  UAcc.prototype.geo = function () { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.nv < 65000 ? new THREE.Uint16BufferAttribute(this.i, 1) : new THREE.Uint32BufferAttribute(this.i, 1)); return g };
  const hex = c => '#' + ((c >>> 0) & 0xffffff).toString(16).padStart(6, '0'), mix = (c, t, k) => { const a = new THREE.Color(c), b = new THREE.Color(t); return '#' + a.lerp(b, k).getHexString() };
  function upTex(id, cS, cA) {
    const k = 'up|' + id + '|' + cS + '|' + cA; if (TEX[k]) return TEX[k]; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), b = document.createElement('canvas'); b.width = b.height = n; const h = b.getContext('2d');
    const S = hex(cS), A = hex(cA), D = mix(cS, 0x000000, .35), L = mix(cS, 0xffffff, .18); g.fillStyle = S; g.fillRect(0, 0, n, n); h.fillStyle = '#808080'; h.fillRect(0, 0, n, n);
    const noise = (a, sz) => { for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(Math.random() * n, Math.random() * n, sz, sz) } };
    let rough = .6, bump = 0;
    switch (id) {
      case 'quilt': { noise(.04, 2); const s = 64; g.strokeStyle = A; g.lineWidth = 2; g.setLineDash([5, 4]); h.strokeStyle = '#202020'; h.lineWidth = 6; for (let i = -n; i <= 2 * n; i += s) { for (const ctx of [g, h]) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + n, n); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i, n); ctx.lineTo(i + n, 0); ctx.stroke() } } g.setLineDash([]); rough = .5; bump = .012; break }
      case 'perf': { noise(.03, 2); for (let y = 6; y < n; y += 12) for (let x = (y / 12) % 2 ? 12 : 6; x < n; x += 12) { g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); h.fillStyle = '#303030'; h.beginPath(); h.arc(x, y, 2.4, 0, 7); h.fill() } rough = .55; bump = .004; break }
      case 'alcantara': noise(.06, 1); noise(.05, 3); rough = .97; break;
      case 'cloth': { for (let y = 0; y < n; y += 4) { g.fillStyle = y % 8 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.06)'; g.fillRect(0, y, n, 2) } for (let x = 0; x < n; x += 4) { g.fillStyle = x % 8 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.05)'; g.fillRect(x, 0, 2, n) } rough = .93; break }
      case 'tartan': { const bands = [[0, 40, D], [56, 16, A], [100, 50, D], [170, 10, L], [200, 30, A]]; g.globalAlpha = .55; for (const [o, w, col] of bands) { g.fillStyle = col; g.fillRect(o, 0, w, n); g.fillRect(0, o, n, w) } g.globalAlpha = 1; for (let y = 0; y < n; y += 3) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, y, n, 1) } rough = .92; break }
      case 'stripe': { noise(.04, 2); g.fillStyle = A; g.fillRect(96, 0, 24, n); g.fillRect(136, 0, 24, n); rough = .7; break }
      case 'pepita': { const s = 32; for (let y = 0; y < n; y += s) for (let x = 0; x < n; x += s) { g.fillStyle = L; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s / 2, y); g.lineTo(x + s, y + s / 2); g.lineTo(x + s, y + s); g.lineTo(x + s / 2, y + s / 2); g.lineTo(x + s / 2, y + s); g.lineTo(x, y + s / 2); g.closePath(); g.fill() } rough = .92; break }
      default: noise(.035, 2); rough = .55
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; try { t.encoding = THREE.sRGBEncoding } catch (e) { } t.anisotropy = 4;
    let bt = null; if (bump) { bt = new THREE.CanvasTexture(b); bt.wrapS = bt.wrapT = THREE.RepeatWrapping }
    return TEX[k] = { t, bt, rough, bump }
  }
  function upMat(id, cS, cA) { const T = upTex(id, cS, cA), m = new THREE.MeshStandardMaterial({ map: T.t, roughness: T.rough, metalness: 0, envMapIntensity: .35 }); if (T.bt) { m.bumpMap = T.bt; m.bumpScale = T.bump } return m }

  // ---- sedačky: čalouněné díly do UA (textura), rám a kolejnice do A ----
  function seat(A, UA, st, x, y, z, w, rear, cAcc, sg) {
    const rc = st === 'bucket' ? .22 : st === 'classic' ? .28 : .33, cs = Math.cos(rc), sn = Math.sin(rc), up = (g, m) => UA.add(g, m), P = 0x232428;
    const th = st === 'luxury' ? .14 : st === 'classic' ? .085 : .11, bh = rear ? .56 : st === 'bucket' || st === 'offroad' ? .78 : st === 'classic' ? .52 : .62;
    up(intRBox(.5, th, w, .035, sg), intT(x + .2, y - .05 + (th - .11) / 2, z, 0, 0, .07));   // sedák
    const bol = !rear && st !== 'classic', bolH = st === 'sport' || st === 'bucket' ? .13 : st === 'luxury' ? .1 : .09, bolW = st === 'sport' || st === 'bucket' ? .09 : .08;
    if (bol) for (const s of [-1, 1]) up(intRBox(.44, bolH, bolW, .035, sg), intT(x + .19, y + .0 + (bolH - .09) / 2, z + s * (w / 2 - bolW / 2), 0, 0, .07));
    const bx = x - .08 - sn * bh / 2, by = y + cs * bh / 2 + .01;
    if (st === 'bucket') { A.add(intRBox(.05, bh, w + .04, .02, 1), intT(bx - .04, by, z, 0, 0, rc), CARB); for (const s of [-1, 1]) A.add(intRBox(.16, bh * .9, .03, .012, 1), intT(bx + .03, by, z + s * (w / 2 + .01), 0, 0, rc), CARB); up(intRBox(.06, bh * .95, w * .8, .03, sg), intT(bx + .02, by, z, 0, 0, rc));
      for (const s of [-1, 1]) A.add(intRBox(.06, .05, .04, .01, 1), intT(bx - .01 - sn * bh * .42, by + cs * bh * .42, z + s * .08, 0, 0, rc), 0x050505) }   // otvory pro pásy
    else { up(intRBox(st === 'luxury' ? .15 : .12, bh, w, .04, sg), intT(bx, by, z, 0, 0, rc)); A.add(intRBox(.02, bh * .62, w * .42, .008, 1), intT(bx + (st === 'luxury' ? .08 : .062) * cs, by - .03, z, 0, 0, rc), cAcc) }
    if (!rear && (st === 'sport' || st === 'offroad' || st === 'luxury' || st === 'comfort')) for (const s of [-1, 1]) up(intRBox(.11, bh * .8, .075, .035, sg), intT(bx + .03, by - .02, z + s * (w / 2 - .035), 0, 0, rc));
    const tx = bx - sn * (bh / 2 + .11), ty = by + cs * (bh / 2 + .11);
    if (st !== 'bucket' && st !== 'offroad') { if (st !== 'classic' || rear) { up(intRBox(.1, .17, rear ? .24 : st === 'luxury' ? .3 : .26, .045, sg), intT(tx + .01, ty, z, 0, 0, rc)); for (const s of [-1, 1]) A.add(intRBox(.012, .06, .012, .004, 1), intT(tx + .02, ty - .11, z + s * .07, 0, 0, rc), 0x5d6168) } }
    A.add(intRBox(.36, .12, w * .8, .02, 1), intT(x + .17, y - .15, z), P)
  }

  window.INTV = { W, G, S, SE, U: UP, auto, pick, kind, wheel, gauges, val, shifter, seat, UAcc, upMat, DIG };
})();
