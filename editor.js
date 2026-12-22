// HOF-ONE – editor modelů aut (www.hof-one.com/editor)
// Běží uvnitř hry (index.html) – sdílí THREE, materiály (makeMat), dekodér modelů (decodeModel), fyziku (buildVehicle) a přihlášení přezdívkou.
// Postup: Otevřít (auto ze hry / komunitní / soubor .fbx .glb .gltf .obj .zip) → Tvar (otočení, délka) → Kola (vyznačit válce, vyříznout)
//         → (u importu) Převést do hry (zjednodušení QEM po dílech) → Materiály / Barvy → Jízda → Vyzkoušet / Uložit do hry.
(function(){
'use strict';
if(!/^\/editor\/?$/.test(location.pathname))return;
const $=id=>document.getElementById(id);
const MN=['paint','glass','tire','rim_alloy','headlight','taillight','plastic_black','carbon_fiber','interior_cabin','amber_lens','trim_grey','metal_exhaust','reverse_light'];
const MNAME={paint:'Lak',glass:'Sklo',tire:'Pneumatika',rim_alloy:'Disk kola',headlight:'Přední světlo',taillight:'Zadní světlo',plastic_black:'Černý plast',carbon_fiber:'Karbon',interior_cabin:'Interiér',amber_lens:'Blinkr (oranžový)',trim_grey:'Chrom / lišty',metal_exhaust:'Výfuk (kov)',reverse_light:'Couvací světlo'};
const KD={paint:[.7,.7,.7],glass:[.05,.07,.09],tire:[.05,.05,.05],rim_alloy:[.75,.77,.8],headlight:[.9,.92,.95],taillight:[.6,.05,.06],plastic_black:[.045,.045,.05],carbon_fiber:[.06,.06,.068],interior_cabin:[.17,.16,.15],amber_lens:[.95,.5,.04],trim_grey:[.3,.3,.32],metal_exhaust:[.6,.6,.62],reverse_light:[.92,.93,.95]};
const MAPC={paint:0xd04050,glass:0x3aa0ff,tire:0x222222,rim_alloy:0xc8c8c8,headlight:0xffff66,taillight:0xff00cc,plastic_black:0x555555,carbon_fiber:0x7a5cff,interior_cabin:0xb08850,amber_lens:0xff9900,trim_grey:0xe0e0e0,metal_exhaust:0x40d0a0,reverse_light:0x66ffee};
const LMATS=['headlight','taillight','reverse_light','amber_lens'];   // světla (záložka Světla a výfuky)
const PARTS=['body','wheel_fl','wheel_fr','wheel_rl','wheel_rr'],PNAME=['Karoserie','Kolo vpředu vlevo','Kolo vpředu vpravo','Kolo vzadu vlevo','Kolo vzadu vpravo'],PSHORT=['Karoserie','Přední levé','Přední pravé','Zadní levé','Zadní pravé'];
const ED=window.ED={open:true};
const TOUCH=(()=>{try{return matchMedia('(pointer:coarse)').matches||/#touch/.test(location.hash)}catch(e){return false}})();
// ---------------------------------------------------------------- stav modelu
// P: polohy vrcholů (x dopředu, y nahoru od země, z do strany; levá kola z<0), C: barvy vrcholů sRGB 0..1,
// T: trojúhelníky, tm: materiál (index do mats), tp: díl (0 karoserie, 1..4 kola), del: smazané
const M={P:null,C:null,T:null,tm:null,tp:null,del:null,mats:MN.slice(),name:'Nové auto',cfg:null,src:null,commId:null,base:null,raw:null,dirty:false,wheels:[null,null,null,null]};
const U={stack:[],redo:[]};
let three=null;   // scéna editoru
const st={lp:'off',prim:'box',pp:null,sstr:.4,inv:false,exhDir:'auto',exhSym:true,psym:true,hl:true,tool:'orbit',mat:'glass',color:'#d01020',radius:.08,tol:.12,strength:1,mirror:true,view:'real',wheelSel:0,busy:false};

// ---------------------------------------------------------------- UI
const css=`
#ed{position:fixed;inset:0;z-index:9000;background:#0d1116;color:#dfe6ee;font:13px/1.35 system-ui,Segoe UI,Roboto,sans-serif;display:flex;flex-direction:column}
#ed.off{display:none}
#ed button{font:inherit;color:#e8eef5;background:#1d2631;border:1px solid #33414f;border-radius:7px;padding:6px 10px;cursor:pointer}
#ed button:hover{background:#26323f}#ed button.on{background:#ffb41f;color:#231700;border-color:transparent}#ed button.pri{background:#2f7df6;border-color:transparent}#ed button.pri:hover{background:#4a8ff8}
#ed button:disabled{opacity:.45;cursor:default}
#ed input,#ed select{font:inherit;color:#e8eef5;background:#141b23;border:1px solid #33414f;border-radius:6px;padding:4px 6px}
#ed input[type=range]{padding:0;width:120px}#ed input[type=color]{padding:0;width:42px;height:28px}
#edTop{display:flex;gap:8px;align-items:center;padding:8px 10px;border-bottom:1px solid #222c36;background:#111820;flex-wrap:wrap}
#edTop b.t{font-size:15px;margin-right:6px}#edTop .sp{flex:1}
#edName{width:170px}
#edMain{flex:1;display:flex;min-height:0}
#edSide{width:330px;overflow:auto;border-right:1px solid #222c36;background:#10161d;padding:0 0 30px}
#edTabs{display:flex;flex-wrap:wrap;gap:4px;padding:8px;position:sticky;top:0;background:#10161d;z-index:2;border-bottom:1px solid #1d2630}
#edTabs button{padding:5px 8px}
.edP{padding:10px 12px;display:none}.edP.on{display:block}
.edP h4{margin:12px 0 6px;font-size:13px;color:#ffd24a}
.edP .row{display:flex;gap:6px;align-items:center;margin:6px 0;flex-wrap:wrap}
.edP .row label{min-width:112px;color:#aab6c3}
.edP .note{color:#8d9aa8;font-size:12px;margin:6px 0}
.edP .grid{display:grid;grid-template-columns:1fr 1fr;gap:5px}
.edP .seg{display:inline-flex;gap:3px;flex-wrap:wrap}.edP .seg button{padding:4px 8px}
.edP .mb{display:flex;align-items:center;gap:6px;text-align:left}
.edP .mb i{width:12px;height:12px;border-radius:3px;display:inline-block;flex:none}
.edList{display:flex;flex-direction:column;gap:4px;max-height:260px;overflow:auto}
.edList button{text-align:left}
#edView{flex:1;position:relative;min-width:0}
#edCv{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
#edHud{position:absolute;left:10px;bottom:10px;background:rgba(10,14,19,.78);padding:6px 10px;border-radius:8px;color:#c9d3dd;pointer-events:none;max-width:70%}
#edMsg{cursor:pointer;z-index:5;position:absolute;left:50%;top:58px;transform:translateX(-50%);background:rgba(10,14,19,.9);padding:8px 14px;border-radius:9px;display:none;max-width:80%;text-align:center}
#edMsg.on{display:block}
#edBusy{position:absolute;inset:0;background:rgba(5,8,11,.6);display:none;align-items:center;justify-content:center;font-size:15px;text-align:center;padding:20px}
#edBusy.on{display:flex}
#edVb{position:absolute;right:10px;top:10px;display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;max-width:60%}
#edBack{position:fixed;left:12px;top:12px;z-index:9001;display:none;font:600 14px system-ui;background:#ffb41f;color:#231700;border:0;border-radius:9px;padding:9px 14px;cursor:pointer;box-shadow:0 3px 12px rgba(0,0,0,.4)}
#edBack.on{display:block}
#edLogin{display:none;gap:6px;flex-wrap:wrap;align-items:center}
#edQuick{position:absolute;right:10px;bottom:12px;display:none;font-size:15px;padding:10px 14px!important;border-radius:22px!important;box-shadow:0 3px 12px rgba(0,0,0,.45);z-index:3}
#edFold{display:none}
#edLock{position:fixed;inset:0;z-index:9100;background:#0d1116;color:#dfe6ee;font:15px/1.45 system-ui,Segoe UI,Roboto,sans-serif;display:flex;align-items:center;justify-content:center;padding:20px}
#edLock .bx{background:#141b23;border:1px solid #2a3542;border-radius:14px;padding:22px;max-width:360px;width:100%;text-align:center}
#edLock h2{margin:0 0 8px;font-size:20px}#edLock p{color:#9fb0c0;margin:0 0 14px;font-size:14px}
#edLock input{width:100%;box-sizing:border-box;font:16px system-ui;color:#e8eef5;background:#0f151c;border:1px solid #33414f;border-radius:9px;padding:11px 12px;margin-bottom:10px}
#edLock button{width:100%;font:600 15px system-ui;border:0;border-radius:9px;padding:12px;margin-top:6px;cursor:pointer;background:#2f7df6;color:#fff}
#edLock button.sec{background:#1d2631;color:#dfe6ee;border:1px solid #33414f}#edLock .err{color:#ff7b7b;min-height:20px;font-size:14px}
@media (max-width:820px){
 #edMain{flex-direction:column-reverse}#edSide{width:auto;height:46%;border-right:0;border-top:1px solid #222c36;transition:height .2s}#edView{min-height:0;flex:1}
 #ed.fold #edSide{height:52px;overflow:hidden}
 #edFold{display:inline-block;position:sticky;left:0;z-index:1;box-shadow:4px 0 8px #10161d}
 #edTop{flex-wrap:nowrap;overflow-x:auto;gap:5px;padding:6px 8px;scrollbar-width:none}#edTop button{padding:8px 10px!important}#edTop::-webkit-scrollbar{display:none}
 #edTop b.t{display:none}#edName{width:auto;min-width:70px;flex:1 1 90px}#edTop .sp{flex:0 0 2px}#edTop button{flex:none;white-space:nowrap}
 #edTop .lbl{display:none}
 #edTabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}#edTabs::-webkit-scrollbar{display:none}#edTabs button{flex:none;white-space:nowrap}
 #edVb{left:8px;right:8px;top:8px;max-width:none;flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;scrollbar-width:none}#edVb::-webkit-scrollbar{display:none}#edVb button{flex:none;padding:6px 9px}
 #edHud{left:8px;bottom:8px;max-width:calc(100% - 150px);font-size:12px;padding:5px 8px}
 #edMsg{top:52px;max-width:92%}
 .edP .row label{min-width:0;flex:1 1 100%}
 .edP .row input[type=range]{flex:1;width:auto;min-width:140px}
 .edList{max-height:none}
}
@media (pointer:coarse){
 #ed{font-size:14px}
 #ed button{padding:9px 12px;min-height:40px}
 #ed input,#ed select{font-size:16px;padding:7px 8px}   /* iOS nepřibližuje stránku při psaní */
 #ed input[type=range]{height:32px}#ed input[type=checkbox]{width:22px;height:22px;vertical-align:middle}
 #ed input[type=color]{width:52px;height:38px}
 #edQuick.on{display:block}
}
@media (max-height:500px) and (min-width:600px){
 #edMain{flex-direction:row}#edSide{width:300px;height:auto;border-top:0;border-right:1px solid #222c36}#ed.fold #edSide{height:auto;width:56px;padding:0}#ed.fold .edP,#ed.fold #edTabs button:not(#edFold){display:none}
 #edTop{padding:4px 8px}#ed button{min-height:34px;padding:5px 10px}#edFold{display:inline-block}#edTop b.t{display:none}
}
`;
const html=`
<div id="edTop"><b class="t">🛠 Editor modelů</b><input id="edName" maxlength="16" placeholder="Název auta">
 <button id="edUndo" title="Zpět (Ctrl+Z)">↶</button><button id="edRedo" title="Znovu (Ctrl+Y)">↷</button>
 <span class="sp"></span><span id="edWho"></span>
 <button id="edDrive" class="pri" title="Vyzkoušet jízdu">▶<span class="lbl"> Vyzkoušet jízdu</span></button><button id="edSave" class="pri" title="Uložit do hry">💾<span class="lbl"> Uložit do hry</span></button><button id="edExit" title="Do hry">✕<span class="lbl"> Do hry</span></button></div>
<div id="edMain"><div id="edSide"><div id="edTabs"></div>
 <div class="edP" data-t="open"><h4>Auto ze hry</h4><div class="edList" id="edBuilt"></div>
  <h4>Komunitní auta</h4><div class="edList" id="edComm"><div class="note">Načítám…</div></div>
  <h4>Nový model ze souboru</h4><div class="note">.fbx, .glb, .gltf, .obj (+ .mtl a textury) nebo .zip (třeba export z Tripo). Textury se zapečou do barev vrcholů.</div>
  <div class="row"><input type="file" id="edFile" multiple accept=".fbx,.glb,.gltf,.obj,.mtl,.zip,.bin,.png,.jpg,.jpeg,.webp"></div></div>
 <div class="edP" data-t="shape"><h4>Natočení</h4><div class="note">Šipka v náhledu ukazuje předek auta. Auto musí stát koly na zemi (y = 0) a předkem doprava (+x).</div>
  <div class="grid"><button data-x="rotY">⟳ Otočit o 90°</button><button data-x="flipX">⇆ Předek ↔ zadek</button><button data-x="flipY">⇅ Vzhůru nohama</button><button data-x="flipZ">⇄ Zrcadlit stranu</button><button data-x="rotZp">Naklonit čumák ↑ 1°</button><button data-x="rotZm">Naklonit čumák ↓ 1°</button><button data-x="ground">Postavit na zem</button><button data-x="center">Vycentrovat</button></div>
  <h4>Rozměry</h4><div class="row"><label>Délka auta (m)</label><input id="edLen" type="number" step="0.01" min="2" max="9" style="width:80px"><button data-x="len">Použít</button></div>
  <div class="note" id="edDims"></div>
  <h4>Mazání kusů</h4><div class="note">Nástroj „Smazat kus“: klikni na oddělený kus (podstavec, stín pod autem, lidi…) a zmizí celý. „Mazací štětec“ maže plochy pod kurzorem.</div>
  <div class="grid"><button data-tool="delpart">✂ Smazat kus</button><button data-tool="delbrush">🧽 Mazací štětec</button></div>
  <div class="row"><label>Velikost štětce</label><input type="range" class="edRad" min="1" max="60" step="1"><output class="edRadO"></output></div></div>
 <div class="edP" data-t="wheels"><div class="note">Vyber kolo a klikni do středu kola (na náboj) v náhledu. Poloměr a šířka se odhadnou – dolaď posuvníky. Válec ukazuje, co se odřízne jako kolo.</div>
  <div class="row"><button id="edAutoW" class="pri">🔎 Rozpoznat kola automaticky</button></div>
  <div class="grid" id="edWsel"></div>
  <div class="row"><label><input type="checkbox" id="edMirror" checked> zrcadlit na druhou stranu</label></div>
  <div class="row"><label>Poloměr (cm)</label><input type="range" id="edWR" min="15" max="70" step="0.5"><output id="edWRo"></output></div>
  <div class="row"><label>Šířka (cm)</label><input type="range" id="edWW" min="8" max="60" step="0.5"><output id="edWWo"></output></div>
  <div class="row"><label>Vnitřní hrana (cm)</label><input type="range" id="edWI" min="0" max="110" step="0.5"><output id="edWIo"></output></div>
  <div class="row"><label>Posun dopředu (cm)</label><input type="range" id="edWX" min="-30" max="30" step="0.5"><output id="edWXo"></output></div>
  <div class="row"><label>Posun nahoru (cm)</label><input type="range" id="edWY" min="-20" max="20" step="0.5"><output id="edWYo"></output></div>
  <div class="row"><button id="edCut" class="pri">Vyříznout kola</button><button id="edUncut">Vrátit kola do karoserie</button></div>
  <div class="note" id="edWinfo"></div>
  <div id="edConvBox"><h4>Převod do hry</h4><div class="note" id="edConvN"></div>
   <div class="row"><label>Karoserie (trojúh.)</label><select id="edQB"><option value="60000">60 000 (rychlé)</option><option value="100000" selected>100 000</option><option value="125000">125 000 (detail)</option></select></div>
   <div class="row"><label>Každé kolo</label><select id="edQW"><option value="8000">8 000</option><option value="20000" selected>20 000</option><option value="35000">35 000 (detail)</option></select></div>
   <div class="row"><button id="edConv" class="pri">Převést do hry</button></div></div></div>
 <div class="edP" data-t="mats"><div class="note">Vyber materiál a maluj štětcem, nebo kliknutím „kbelíkem“ obarvi celou souvislou plochu podobné barvy (okno, světlo…).</div>
  <div class="grid" id="edMats"></div>
  <div class="grid" style="margin-top:8px"><button data-tool="mbrush">🖌 Štětec</button><button data-tool="mfill">🪣 Kbelík</button><button data-tool="mpick">💧 Zjistit materiál</button><button data-tool="orbit">✋ Jen otáčet</button></div>
  <div class="row"><label>Velikost štětce</label><input type="range" class="edRad" min="1" max="60" step="1"><output class="edRadO"></output></div>
  <div class="row"><label>Tolerance kbelíku</label><input type="range" id="edTol" min="2" max="50" step="1"><output id="edTolO"></output></div>
  <div class="row"><label><input type="checkbox" id="edSym" checked> malovat souměrně (obě strany)</label></div>
  <div class="row"><label><input type="checkbox" id="edHl" checked> zvýraznit vybraný materiál (blikání)</label></div>
  <div class="row"><button id="edAuto">Automaticky odhadnout materiály</button></div></div>
 <div class="edP" data-t="colors"><h4>Barva laku</h4><div class="row"><label>Lak</label><input type="color" id="edPaint"><span class="note">mění barvu všeho s materiálem Lak</span></div>
  <h4>Malování barvou</h4><div class="row"><label>Barva</label><input type="color" id="edCol" value="#d01020"><button data-tool="cpick">💧 Kapátko</button></div>
  <div class="grid"><button data-tool="cbrush">🖌 Štětec</button><button data-tool="cfill">🪣 Kbelík</button></div>
  <div class="row"><label>Velikost štětce</label><input type="range" class="edRad" min="1" max="60" step="1"><output class="edRadO"></output></div>
  <div class="row"><label>Síla</label><input type="range" id="edStr" min="5" max="100" step="5"><output id="edStrO"></output></div></div>
 <div class="edP" data-t="fx"><h4>Světla</h4><div class="note">Vyznač světla štětcem nebo kbelíkem. Ve hře pak svítí přesně ta plocha, kterou označíš – reflektory a zadní záře se umístí do středu vyznačených světel. Zrušit světlo = přemalovat ho jiným materiálem (záložka Materiály).</div>
  <div class="grid" id="edLmats"></div>
  <div class="grid" style="margin-top:6px"><button data-tool="mbrush">🖌 Štětec</button><button data-tool="mfill">🪣 Kbelík</button></div>
  <div class="row"><label>Velikost štětce</label><input type="range" class="edRad" min="1" max="60" step="1"><output class="edRadO"></output></div>
  <div class="row"><label><input type="checkbox" id="edLx" checked> svítí celá vyznačená plocha (přesně)</label></div>
  <div class="row"><label>Náhled</label><span class="seg"><button data-lp="off">Den</button><button data-lp="night">Noc</button><button data-lp="brake">Brzda</button><button data-lp="rev">Couvání</button></span></div>
  <div class="note" id="edLinfo"></div>
  <h4>Výfuky a plameny</h4><div class="note">„Umístit výfuk“: klikni na koncovku výfuku – plamen vyletí přesně odtud. „Najít z materiálu“ vezme koncovky natřené materiálem Výfuk (kov).</div>
  <div class="grid"><button data-tool="exh">🔥 Umístit výfuk</button><button id="edExhAuto">🔎 Najít z materiálu</button><button id="edExhUndo">↶ Odebrat poslední</button><button id="edExhClr">✕ Smazat výfuky</button></div>
  <div class="row"><label>Směr plamene</label><select id="edExhDir"><option value="auto">automaticky</option><option value="back">dozadu</option><option value="side">do boku</option><option value="down">dolů</option><option value="up">nahoru</option></select></div>
  <div class="row"><label><input type="checkbox" id="edExhSym" checked> zrcadlit na druhou stranu</label></div>
  <div class="row"><label><input type="checkbox" id="edPops"> střílí plameny (řazení, omezovač, ubrání plynu)</label></div>
  <div class="row"><label>Síla plamene</label><input type="range" id="edFlk" min="50" max="300" step="10"><output id="edFlkO"></output></div>
  <div class="row"><label>Barva plamene</label><select id="edFlc"><option value="">oranžová</option><option value="violet">fialová</option></select><button id="edExhTest">🔥 Vyzkoušet</button></div>
  <div class="note" id="edExhInfo"></div></div>
 <div class="edP" data-t="parts"><h4>Přidat díl</h4><div class="note">Vyber tvar a klikni na místo na autě – díl se postaví na povrch. Uprav velikost, natočení a materiál, pak „Vložit do modelu“.</div>
  <div class="grid" id="edPrims"></div>
  <div class="row"><label>Materiál</label><select id="edPMat"></select><input type="color" id="edPCol" value="#202226"></div>
  <div class="row"><label>Délka (cm)</label><input type="range" id="edPL" min="2" max="320" step="1"><output id="edPLo"></output></div>
  <div class="row"><label>Šířka (cm)</label><input type="range" id="edPW" min="2" max="250" step="1"><output id="edPWo"></output></div>
  <div class="row"><label>Výška (cm)</label><input type="range" id="edPH" min="1" max="120" step="1"><output id="edPHo"></output></div>
  <div class="row"><label>Otočení (°)</label><input type="range" id="edPY" min="-180" max="180" step="1"><output id="edPYo"></output></div>
  <div class="row"><label>Náklon (°)</label><input type="range" id="edPP" min="-60" max="60" step="1"><output id="edPPo"></output></div>
  <div class="row"><label>Posun nahoru (cm)</label><input type="range" id="edPO" min="-40" max="40" step="1"><output id="edPOo"></output></div>
  <div class="row"><label><input type="checkbox" id="edPSym" checked> zrcadlit na druhou stranu</label></div>
  <div class="row"><button id="edPAdd" class="pri">Vložit do modelu</button><button id="edPCancel">Zrušit</button></div>
  <h4>Oprava povrchu</h4><div class="note">Štětce vyhladí hrbolatý nebo zubatý povrch, případně ho vytáhnou / zatlačí. Tlačítka opraví celý model najednou (Ctrl+Z vrátí).</div>
  <div class="grid"><button data-tool="smooth">〰 Vyhladit štětcem</button><button data-tool="inflate">⬆ Vytáhnout / zatlačit</button><button id="edHoles">🩹 Zalepit díry</button><button id="edClean">🧹 Odstranit drobné kusy</button><button id="edWeld">🔗 Spojit rozpojené hrany</button><button id="edFlat">▭ Vyrovnat plochu štětcem</button></div>
  <div class="row"><label>Velikost štětce</label><input type="range" class="edRad" min="1" max="60" step="1"><output class="edRadO"></output></div>
  <div class="row"><label>Síla</label><input type="range" id="edSStr" min="5" max="100" step="5"><output id="edSStrO"></output></div>
  <div class="row"><label><input type="checkbox" id="edInv"> zatlačit dovnitř (u Vytáhnout)</label></div></div>
 <div class="edP" data-t="drive"><div class="note">Jízdní vlastnosti. „Vyzkoušet jízdu“ auto hned postaví na trať.</div><div id="edCfg"></div></div>
</div>
<div id="edView"><canvas id="edCv"></canvas><div id="edVb"><button data-v="real" class="on">Vzhled</button><button data-v="mat">Mapa materiálů</button><button data-v="part">Díly</button><button data-cam="side">Bok</button><button data-cam="front">Předek</button><button data-cam="rear">Zadek</button><button data-cam="top">Shora</button><button data-cam="iso">3D</button></div>
 <div id="edHud"></div><button id="edQuick"></button><div id="edMsg"></div><div id="edBusy"><div id="edBusyT"></div></div></div></div>`;
const TABS=[['open','📂 Otevřít'],['shape','📐 Tvar'],['wheels','⚙ Kola'],['mats','🎨 Materiály'],['colors','🖍 Barvy'],['fx','💡 Světla a výfuky'],['parts','🧩 Díly a povrch'],['drive','🏁 Jízda']];

function ui(){
  const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
  const d=document.createElement('div');d.id='ed';d.innerHTML=html;document.body.appendChild(d);
  const bk=document.createElement('button');bk.id='edBack';bk.textContent='◀ Zpět do editoru';bk.onclick=backToEditor;document.body.appendChild(bk);
  const tb=$('edTabs');{const f=document.createElement('button');f.id='edFold';f.title='Skrýt / ukázat panel';f.textContent='▾';tb.appendChild(f)}for(const[k,n]of TABS){const b=document.createElement('button');b.textContent=n;b.dataset.tab=k;b.onclick=()=>tab(k);tb.appendChild(b)}
  const mg=$('edMats');for(const k of MN){const b=document.createElement('button');b.className='mb';b.dataset.mat=k;b.innerHTML='<i style="background:#'+MAPC[k].toString(16).padStart(6,'0')+'"></i>'+MNAME[k];b.onclick=()=>{st.mat=k;if(!/^m(brush|fill)$/.test(st.tool))setTool('mbrush');hlUpdate();syncUI()};mg.appendChild(b)}
  const ws=$('edWsel');for(let k=0;k<4;k++){const b=document.createElement('button');b.dataset.w=k;b.textContent=PSHORT[k+1];b.onclick=()=>{st.wheelSel=k;setTool('wheel');syncUI()};ws.appendChild(b)}
  d.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
  d.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>shapeOp(b.dataset.x));
  d.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{st.view=b.dataset.v;rebuildMesh();syncUI()});
  d.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>camTo(b.dataset.cam));
  d.querySelectorAll('.edRad').forEach(r=>r.oninput=()=>{st.radius=+r.value/100;syncUI()});
  $('edTol').oninput=e=>{st.tol=+e.target.value/100;syncUI()};
  $('edStr').oninput=e=>{st.strength=+e.target.value/100;syncUI()};
  $('edCol').oninput=e=>{st.color=e.target.value;brushColor()};
  $('edPaint').oninput=e=>{if(!M.cfg)return;M.cfg.paint=parseInt(e.target.value.slice(1),16);M.dirty=true;refreshMats()};
  $('edMirror').onchange=e=>{st.mirror=e.target.checked};
  $('edSym').onchange=e=>{st.sym=e.target.checked};st.sym=true;$('edHl').onchange=e=>{st.hl=e.target.checked;hlUpdate()};
  $('edName').oninput=e=>{M.name=e.target.value;M.dirty=true};
  $('edUndo').onclick=undo;$('edRedo').onclick=redo;
  $('edFold').onclick=()=>fold(!$('ed').classList.contains('fold'));
  $('edQuick').onclick=()=>{if(st.tool!=='orbit'){st.prevTool=st.tool;setTool('orbit')}else if(st.prevTool){const t=st.prevTool;st.prevTool=null;setTool(t)}};
  // na mobilu: po výběru nástroje / materiálu v panelu se panel nezavírá, ale klepnutí do náhledu panel nesbalí – to dělá tlačítko Panel
  $('edDrive').onclick=testDrive;$('edSave').onclick=save;$('edExit').onclick=()=>{if(M.dirty&&!confirm('Odejít z editoru? Neuložené změny se ztratí.'))return;location.href='/'};
  $('edFile').onchange=e=>importFiles([...e.target.files]);
  $('edAutoW').onclick=()=>{if(!M.T)return;snap();const n=autoWheels();wheelPanel();drawWheels();syncUI();msg(n?'Rozpoznáno '+n+' / 4 kola – zkontroluj válce a případně dolaď posuvníky nebo klikni do středu kola.':'Kola se nepodařilo rozpoznat – vyber kolo a klikni do jeho středu.',8000)};$('edCut').onclick=cutWheels;$('edUncut').onclick=uncutWheels;$('edConv').onclick=convert;
  $('edAuto').onclick=()=>{if(!M.T)return;snap();autoMats();rebuildMesh();msg('Materiály odhadnuty podle barev a polohy – oprav štětcem, co nesedí.')};
  for(const[id,f]of[['edWR','R'],['edWW','w'],['edWI','zi'],['edWX','dx'],['edWY','dy']])$(id).oninput=e=>wheelSlider(f,+e.target.value/100);
  window.addEventListener('keydown',e=>{if(!ED.open)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo()}},true);
  window.addEventListener('beforeunload',e=>{if(M.dirty){e.preventDefault();e.returnValue=''}});
  fxUI();tab('open');syncUI();who()}
function fold(f){$('ed').classList.toggle('fold',f);$('edFold').textContent=f?'▴':'▾'}
function tab(k){if(k!==st.tab||$('ed').classList.contains('fold'))fold(false);st.tab=k;st.prevTool=null;document.querySelectorAll('#edTabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===k));document.querySelectorAll('.edP').forEach(p=>p.classList.toggle('on',p.dataset.t===k));
  if(k==='drive')cfgForm();if(k==='wheels')wheelPanel();
  if(k==='fx'){if(!/^(mbrush|mfill|exh)$/.test(st.tool)||!LMATS.includes(st.mat)&&st.tool!=='exh'){if(!LMATS.includes(st.mat))st.mat='headlight';setTool('mbrush')}if(st.view!=='real'){st.view='real';rebuildMesh()}}
  if(k==='parts'){if(!/^(ppart|smooth|inflate|flat)$/.test(st.tool))setTool('ppart');if(st.view!=='real'){st.view='real';rebuildMesh()}}
  if(k!=='parts'&&st.pp){st.pp=null;drawPP()}
  if(k!=='fx'&&st.lp!=='off'){st.lp='off';lpApply()}if(three)drawExh();
  if(k==='mats'&&!/^m/.test(st.tool))setTool('mbrush');if(k==='colors'&&!/^c/.test(st.tool))setTool('cbrush');if(k==='open'||k==='drive')setTool('orbit');if(k==='wheels')setTool('wheel');if(k==='shape'&&!/^del/.test(st.tool))setTool('orbit');
  if(k==='mats'&&st.view==='real'){st.view='mat';rebuildMesh()}if(k==='colors'&&st.view!=='real'){st.view='real';rebuildMesh()}if(k==='wheels'&&st.view!=='part'){st.view='part';rebuildMesh()}
  if(three)drawWheels();syncUI()}
function setTool(t){st.tool=t;hlUpdate();syncUI();hud()}
function syncUI(){const d=$('ed');if(!d)return;
  d.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===st.tool));
  d.querySelectorAll('[data-mat]').forEach(b=>b.classList.toggle('on',b.dataset.mat===st.mat));
  d.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===st.view));
  d.querySelectorAll('[data-w]').forEach(b=>{const k=+b.dataset.w;b.classList.toggle('on',k===st.wheelSel&&st.tool==='wheel');b.textContent=PSHORT[k+1]+(M.wheels[k]?' ✓':'')});
  d.querySelectorAll('.edRad').forEach(r=>r.value=Math.round(st.radius*100));d.querySelectorAll('.edRadO').forEach(o=>o.textContent=Math.round(st.radius*100)+' cm');
  $('edTol').value=Math.round(st.tol*100);$('edTolO').textContent=Math.round(st.tol*100)+' %';$('edStr').value=Math.round(st.strength*100);$('edStrO').textContent=Math.round(st.strength*100)+' %';
  const has=!!M.T;['edDrive','edSave','edUndo','edRedo'].forEach(id=>$(id).disabled=!has||st.busy);$('edUndo').disabled=!U.stack.length||st.busy;$('edRedo').disabled=!U.redo.length||st.busy;
  $('edConvBox').style.display=M.raw?'block':'none';
  if($('edName').value!==M.name&&document.activeElement!==$('edName'))$('edName').value=M.name;
  if(M.cfg)$('edPaint').value='#'+((M.cfg.paint>>>0)||0xb3121c).toString(16).padStart(6,'0');
  fxSync();hud()}
function hud(){const h=$('edHud');if(!h)return;if(!M.T){h.textContent='Otevři auto ze hry nebo nahraj soubor (záložka Otevřít).';return}
  let n=0;for(let t=0;t<M.del.length;t++)if(!M.del[t])n++;
  const tips={orbit:'Levé tlačítko: otáčet · pravé: posun · kolečko: zoom',mbrush:'Maluješ materiál: '+MNAME[st.mat]+' (pravé tlačítko / Alt = otáčet)',mfill:'Kbelík: klikni na plochu → '+MNAME[st.mat],mpick:'Klikni na plochu – zjistí materiál',cbrush:'Maluješ barvou (pravé tlačítko = otáčet)',cfill:'Kbelík barvy: klikni na plochu',cpick:'Kapátko: klikni na plochu',wheel:'Klikni do středu kola: '+PNAME[st.wheelSel+1],delpart:'Klikni na kus, který chceš smazat',delbrush:'Mazací štětec (pravé tlačítko = otáčet)',exh:'Klikni na koncovku výfuku – odtud bude střílet plamen',ppart:st.pp?'Díl: uprav posuvníky a dej „Vložit do modelu“ (klik = přesunout)':'Klikni na místo, kam chceš díl postavit',smooth:'Vyhlazování povrchu (pravé tlačítko = otáčet)',inflate:'Vytahování / zatlačování povrchu (pravé tlačítko = otáčet)',flat:'Vyrovnání plochy (pravé tlačítko = otáčet)'};
  if(TOUCH)Object.assign(tips,{orbit:'1 prst: otáčet · 2 prsty: zoom a posun',mbrush:'Maluješ: '+MNAME[st.mat]+' · 2 prsty: otáčet a zoom',cbrush:'Maluješ barvou · 2 prsty: otáčet a zoom',delbrush:'Mazací štětec · 2 prsty: otáčet a zoom',mfill:'Klepni na plochu → '+MNAME[st.mat]+' · 2 prsty: otáčet',cfill:'Kbelík barvy: klepni na plochu',cpick:'Kapátko: klepni na plochu',mpick:'Klepni na plochu – zjistí materiál',wheel:'Klepni do středu kola: '+PNAME[st.wheelSel+1],delpart:'Klepni na kus, který chceš smazat',exh:'Klepni na koncovku výfuku',ppart:'Klepni na místo pro díl'});
  quick();
  h.textContent=(M.raw?'IMPORT – před uložením převeď do hry (záložka Kola) · ':'')+n.toLocaleString('cs')+' trojúhelníků · '+(tips[st.tool]||'')}
const TNAME={exh:'🔥 Výfuk',ppart:'🧩 Díl',smooth:'〰 Vyhladit',inflate:'⬆ Vytáhnout',flat:'▭ Vyrovnat',mbrush:'🖌 Malovat',cbrush:'🖌 Malovat',delbrush:'🧽 Mazat',mfill:'🪣 Kbelík',cfill:'🪣 Kbelík',mpick:'💧 Kapátko',cpick:'💧 Kapátko',wheel:'⚙ Kolo',delpart:'✂ Smazat kus'};
function quick(){const q=$('edQuick');if(!q)return;let t='';if(TOUCH&&M.T){if(st.tool!=='orbit')t='✋ Otáčet';else if(st.prevTool)t='↩ '+(TNAME[st.prevTool]||'Nástroj')}
  q.textContent=t;q.classList.toggle('on',!!t)}
function msg(s,ms){const e=$('edMsg');e.onclick=()=>e.classList.remove('on');e.textContent=s;e.classList.add('on');clearTimeout(msg.t);msg.t=setTimeout(()=>e.classList.remove('on'),ms||4200)}
function busy(s){st.busy=!!s;$('edBusy').classList.toggle('on',!!s);$('edBusyT').textContent=s||'';syncUI()}
const tick=()=>new Promise(r=>setTimeout(r,20));

// ---------------------------------------------------------------- 3D náhled
function initView(){const cv=$('edCv');const rd=new THREE.WebGLRenderer({canvas:cv,antialias:true});rd.setPixelRatio(Math.min(2,devicePixelRatio||1));rd.outputEncoding=THREE.sRGBEncoding;rd.toneMapping=THREE.ACESFilmicToneMapping;rd.toneMappingExposure=1.05;
  const sc=new THREE.Scene();sc.background=new THREE.Color(0x1a2029);
  const cam=new THREE.PerspectiveCamera(38,1,.02,200);
  const hemi=new THREE.HemisphereLight(0xe8f0ff,0x3a3530,.75);sc.add(hemi);const dl=new THREE.DirectionalLight(0xffffff,1.6);dl.position.set(4,7,3);sc.add(dl);const dl2=new THREE.DirectionalLight(0xbfd0ff,.5);dl2.position.set(-5,3,-4);sc.add(dl2);
  // odrazy: jednoduché studio (světlá obloha, tmavší zem s horizontem)
  try{const es=new THREE.Scene();const g=new THREE.SphereGeometry(50,32,16),cols=[];const pa=g.attributes.position;for(let i=0;i<pa.count;i++){const y=pa.getY(i)/50;const c=y>0?new THREE.Color().setHSL(.58,.25,.55+.4*y):new THREE.Color(.13,.12,.11);cols.push(c.r,c.g,c.b)}
    g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));es.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
    const box=new THREE.Mesh(new THREE.PlaneGeometry(20,6),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));box.position.set(0,25,0);box.rotation.x=Math.PI/2;es.add(box);
    const pm=new THREE.PMREMGenerator(rd);sc.environment=pm.fromScene(es,.02).texture}catch(e){}
  const grid=new THREE.GridHelper(12,24,0x3a4654,0x262f39);sc.add(grid);
  const arrow=new THREE.ArrowHelper(new THREE.Vector3(1,0,0),new THREE.Vector3(0,.01,0),1,0xffb41f,.25,.15);sc.add(arrow);
  const grp=new THREE.Group();sc.add(grp);const wg=new THREE.Group();sc.add(wg);
  const brush=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),new THREE.MeshBasicMaterial({color:0xffd24a,transparent:true,opacity:.22,depthWrite:false}));brush.visible=false;sc.add(brush);
  three={hemi,dl,dl2,xg:null,fx:[],rd,sc,cam,grp,wg,grid,arrow,brush,mesh:null,orb:{yaw:.7,pit:.25,dist:7,tx:0,ty:.6,tz:0},mats:{}};
  orbit(cv);
  const loop=()=>{requestAnimationFrame(loop);if(!ED.open)return;const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
    if(cv.width!==Math.floor(w*rd.getPixelRatio())||cv.height!==Math.floor(h*rd.getPixelRatio())){rd.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
    const o=three.orb;cam.position.set(o.tx+o.dist*Math.cos(o.pit)*Math.cos(o.yaw),o.ty+o.dist*Math.sin(o.pit),o.tz+o.dist*Math.cos(o.pit)*Math.sin(o.yaw));cam.lookAt(o.tx,o.ty,o.tz);
    if(three.hlMesh)three.hlMesh.material.opacity=.18+.42*(.5+.5*Math.sin(performance.now()/180));
    if(hlKey){const k=.3+.7*(.5+.5*Math.sin(performance.now()/180));for(const n in three.mats){const m=three.mats[n];if(m.userData&&m.userData.hl)m.emissiveIntensity=k*m.userData.hl}}
    fxTick();rd.render(sc,cam)};loop()}
function camTo(v){const o=three.orb,B=bbox();const L=B?Math.max(B.max[0]-B.min[0],2):4.5;o.tx=B?(B.min[0]+B.max[0])/2:0;o.ty=B?(B.max[1])*.45:.6;o.tz=0;o.dist=L*1.45;
  if(v==='side'){o.yaw=-Math.PI/2;o.pit=.04}else if(v==='front'){o.yaw=0;o.pit=.08;o.dist=L*.9}else if(v==='rear'){o.yaw=Math.PI;o.pit=.08;o.dist=L*.9}else if(v==='top'){o.yaw=-Math.PI/2;o.pit=1.5}else{o.yaw=-.85;o.pit=.3}}
function orbit(cv){let drag=null;const pts=new Map();let two=null;
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  // dotyk: 1 prst = nástroj (otáčení / štětec / klik), 2 prsty = zoom + otáčení (u štětce) nebo zoom + posun (u otáčení)
  const twoInfo=()=>{const[p,q]=[...pts.values()];return{x:(p.x+q.x)/2,y:(p.y+q.y)/2,d:Math.hypot(p.x-q.x,p.y-q.y)||1}};
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size>=2){if(drag&&drag.mode==='paint')rebuildMesh(true);drag=null;two=Object.assign(twoInfo(),{rot:st.tool!=='orbit'});three.brush.visible=false;return}
    const paintTool=/^(mbrush|cbrush|delbrush|smooth|inflate|flat)$/.test(st.tool),clickTool=/^(mfill|mpick|cfill|cpick|wheel|delpart|exh|ppart)$/.test(st.tool);
    if(e.button===0&&!e.altKey&&M.T&&(paintTool||clickTool)){drag={mode:paintTool?'paint':'click',x:e.clientX,y:e.clientY,moved:0,touch:e.pointerType==='touch'};
      // na dotyku začni malovat až po malém pohybu / chvilce – druhý prst (zoom) pak nic nepokazí
      if(paintTool){if(drag.touch){drag.pend=e;drag.t0=performance.now()}else{snap();strokeAt(e)}}return}
    drag={mode:e.button===2||e.shiftKey?'pan':'rot',x:e.clientX,y:e.clientY,moved:0}});
  cv.addEventListener('pointermove',e=>{if(pts.has(e.pointerId))pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(two&&pts.size>=2){const n=twoInfo(),o=three.orb,dx=n.x-two.x,dy=n.y-two.y;o.dist=Math.max(.3,Math.min(40,o.dist*two.d/n.d));
      if(two.rot){o.yaw+=dx*.008;o.pit=Math.max(-1.45,Math.min(1.52,o.pit+dy*.008))}else panBy(dx,dy);
      two.x=n.x;two.y=n.y;two.d=n.d;return}
    if(e.pointerType!=='touch'||(drag&&drag.mode==='paint')){if(/^(mbrush|cbrush|delbrush|smooth|inflate|flat)$/.test(st.tool)&&M.T)brushCursor(e);else three.brush.visible=false}
    if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;const o=three.orb;
    if(drag.mode==='rot'){o.yaw+=dx*.008;o.pit=Math.max(-1.45,Math.min(1.52,o.pit+dy*.008))}
    else if(drag.mode==='pan')panBy(dx,dy);
    else if(drag.mode==='paint'){if(drag.pend){if(drag.moved<8&&performance.now()-drag.t0<120)return;snap();strokeAt(drag.pend);drag.pend=null}
      const now=performance.now();if(now-(drag.t||0)>30){drag.t=now;strokeAt(e)}}});
  const up=e=>{pts.delete(e.pointerId);if(two){if(pts.size<2)two=null;drag=null;return}
    if(drag&&drag.mode==='paint'&&drag.pend){snap();strokeAt(drag.pend);drag.pend=null}
    if(drag&&drag.mode==='click'&&drag.moved<(drag.touch?14:6))clickAt(e);if(drag&&drag.mode==='paint'){rebuildMesh(true);if(e.pointerType==='touch')three.brush.visible=false}drag=null};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);if(pts.size<2)two=null;if(drag&&drag.mode==='paint'&&!drag.pend)rebuildMesh(true);drag=null});
  cv.addEventListener('wheel',e=>{e.preventDefault();three.orb.dist=Math.max(.3,Math.min(40,three.orb.dist*Math.exp(e.deltaY*.0012)))},{passive:false})}
function panBy(dx,dy){const o=three.orb,s=o.dist*.0016,cy=Math.cos(o.yaw),sy=Math.sin(o.yaw);o.tx+=sy*dx*s;o.tz-=cy*dx*s;o.ty+=dy*s}
const rc=new THREE.Raycaster();
function pick(e){if(!three.mesh)return null;const cv=$('edCv'),r=cv.getBoundingClientRect();rc.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},three.cam);
  const h=rc.intersectObject(three.mesh,false)[0];if(!h)return null;return{p:h.point,t:three.triOf[h.faceIndex]}}
function brushCursor(e){const h=pick(e),b=three.brush;if(!h){b.visible=false;return}b.visible=true;b.position.copy(h.p);b.scale.setScalar(st.radius)}

// ---------------------------------------------------------------- stavba meshe pro náhled
let cen=null;  // těžiště trojúhelníků
function computeCen(){const T=M.T,P=M.P,n=T.length/3;cen=new Float32Array(n*3);for(let t=0;t<n;t++){const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3;for(let k=0;k<3;k++)cen[t*3+k]=(P[a+k]+P[b+k]+P[c+k])/3}}
function bbox(){if(!M.P)return null;const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],T=M.T,P=M.P;for(let t=0;t<M.del.length;t++){if(M.del[t])continue;for(let j=0;j<3;j++){const v=T[t*3+j]*3;for(let k=0;k<3;k++){const x=P[v+k];if(x<mn[k])mn[k]=x;if(x>mx[k])mx[k]=x}}}return{min:mn,max:mx}}
const srgb2lin=x=>Math.pow(x,2.2);
function paintBase(){let r=0,g=0,b=0,n=0;const T=M.T,C=M.C,pi=M.mats.indexOf('paint');for(let t=0;t<M.del.length;t++){if(M.del[t]||M.tm[t]!==pi)continue;for(let j=0;j<3;j++){const v=T[t*3+j]*3;r+=C[v];g+=C[v+1];b+=C[v+2];n++}}
  return n?[r/n,g/n,b/n]:[.6,.1,.12]}
// zvýraznění: při malování materiálu bliká vybraný materiál, v mapě materiálů jsou ostatní ztlumené
const hlOn=()=>st.hl&&/^m(brush|fill|pick)$/.test(st.tool)&&!!M.T;
let hlKey='';
function hlUpdate(){const k=hlOn()?st.mat+'|'+st.view:'';if(k!==hlKey){hlKey=k;if(three&&M.T)refreshMats()}brushColor()}
function brushColor(){if(!three)return;const b=three.brush.material;b.color.setHex(st.tool==='delbrush'?0xff3030:st.tool==='cbrush'?parseInt(st.color.slice(1),16):(MAPC[st.mat]!=null?MAPC[st.mat]:0xffd24a));b.opacity=st.tool==='delbrush'?.3:.35}
function matFor(name){const hl=hlOn(),sel=hl&&name===st.mat,dim=hl&&!sel&&st.view==='mat';const key=st.view+'|'+name+'|'+(M.cfg&&M.cfg.paint)+'|'+(sel?'S':dim?'D':'')+'|'+st.lp+'|'+(M.cfg&&M.cfg.lx?1:0);if(three.mats[key])return three.mats[key];let m;const cls=typeof matClass==='function'?matClass(name):'paint';
  if(st.view==='mat'){const c=new THREE.Color(MAPC[name]!=null?MAPC[name]:0x888888);if(dim)c.lerp(new THREE.Color(0x343a42),.84);m=new THREE.MeshLambertMaterial({color:c.convertSRGBToLinear(),side:THREE.DoubleSide})}
  else{try{const pb=paintBase().map(srgb2lin);m=makeMat(name,cls,{kd:KD[name]||[.6,.6,.6]},null,M.cfg?M.cfg.paint:null,pb,!!(M.cfg&&M.cfg.lx));m.vertexColors=true;if(cls==='light')m.emissiveIntensity=lpInt(m.userData)}catch(e){m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5})}
    if(m.transparent&&cls==='glass'){m=m.clone();m.opacity=Math.min(m.opacity,.55)}m.side=THREE.DoubleSide}
  if(sel&&st.view==='mat'){m=m.clone();m.emissive=new THREE.Color(MAPC[name]!=null?MAPC[name]:0xffd24a).convertSRGBToLinear();m.emissiveIntensity=.5;if(m.transparent)m.opacity=Math.max(m.opacity,.85);m.userData.hl=st.view==='mat'?.6:1.4}
  return three.mats[key]=m}
function refreshMats(){for(const k in three.mats)three.mats[k].dispose&&three.mats[k].dispose();three.mats={};rebuildMesh()}
function rebuildMesh(keepGeom){if(!three)return;const g0=three.mesh;
  if(!M.T){if(g0){three.grp.remove(g0);g0.geometry.dispose()}three.mesh=null;return}
  const T=M.T,n=M.del.length;let geo=g0&&keepGeom?g0.geometry:null;
  if(!geo){geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(M.P,3));const nrm=new Float32Array(M.P.length);geo.setAttribute('normal',new THREE.BufferAttribute(nrm,3))}
  else geo.attributes.position.needsUpdate=true;
  // barvy (lineární), v pohledu „díly“ obarvené podle dílu
  const nv=M.P.length/3;let ca=geo.attributes.color;if(!ca||ca.count!==nv){ca=new THREE.BufferAttribute(new Float32Array(nv*3),3);geo.setAttribute('color',ca)}const C=M.C,A=ca.array;
  if(st.view==='part'){A.fill(.55);const pc=[[.6,.62,.66],[1,.35,.2],[1,.75,.15],[.2,.6,1],[.3,1,.5]];for(let t=0;t<n;t++){if(M.del[t])continue;const c=pc[M.tp[t]]||pc[0];for(let j=0;j<3;j++){const v=T[t*3+j]*3;A[v]=c[0];A[v+1]=c[1];A[v+2]=c[2]}}}
  else for(let i=0;i<nv*3;i++)A[i]=srgb2lin(C[i]);ca.needsUpdate=true;
  // index po materiálech (skupiny)
  const by=new Map();for(let t=0;t<n;t++){if(M.del[t])continue;const k=st.view==='part'?0:M.tm[t];let a=by.get(k);if(!a)by.set(k,a=[]);a.push(t)}
  const idx=new Uint32Array(n*3),triOf=new Int32Array(n),mats=[];let o=0;geo.clearGroups();
  for(const[k,a]of by){const s=o;for(const t of a){idx[o*3]=T[t*3];idx[o*3+1]=T[t*3+1];idx[o*3+2]=T[t*3+2];triOf[o]=t;o++}geo.addGroup(s*3,(o-s)*3,mats.length);
    mats.push(st.view==='part'?new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}):matFor(M.mats[k]))}
  geo.setIndex(new THREE.BufferAttribute(idx.subarray(0,o*3),1));
  if(!keepGeom||!g0)geo.computeVertexNormals();geo.computeBoundingSphere();geo.computeBoundingBox();
  three.triOf=triOf;
  if(g0&&g0.geometry===geo){g0.material=mats}else{if(g0){three.grp.remove(g0);g0.geometry.dispose()}three.mesh=new THREE.Mesh(geo,mats);three.grp.add(three.mesh)}
  // zvýraznění vybraného materiálu ve vzhledu: blikající barevná vrstva přes plochy toho materiálu
  if(three.hlMesh){three.grp.remove(three.hlMesh);three.hlMesh.geometry.dispose();three.hlMesh=null}
  if(hlOn()&&st.view==='real'){const mi=M.mats.indexOf(st.mat),a=by.get(mi);if(a&&a.length){const hi=new Uint32Array(a.length*3);a.forEach((t,i)=>{hi[i*3]=T[t*3];hi[i*3+1]=T[t*3+1];hi[i*3+2]=T[t*3+2]});
    const hg=new THREE.BufferGeometry();hg.setAttribute('position',geo.attributes.position);hg.setIndex(new THREE.BufferAttribute(hi,1));hg.computeBoundingSphere();
    three.hlMesh=new THREE.Mesh(hg,new THREE.MeshBasicMaterial({color:new THREE.Color(MAPC[st.mat]!=null?MAPC[st.mat]:0xffd24a).convertSRGBToLinear(),transparent:true,opacity:.45,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,toneMapped:false}));three.hlMesh.raycast=()=>{};three.grp.add(three.hlMesh)}}
  drawWheels();drawExh();drawPP();hud()}

// ---------------------------------------------------------------- historie
function snap(){if(!M.T)return;U.stack.push({P:M.P.slice(),C:M.C.slice(),tm:M.tm.slice(),tp:M.tp.slice(),del:M.del.slice(),w:JSON.stringify(M.wheels),mats:M.mats.slice(),paint:M.cfg&&M.cfg.paint,xf:M.xf?M.xf.clone():null,T:M.T.slice(),exh:JSON.stringify(M.exh||[])});if(U.stack.length>25)U.stack.shift();U.redo.length=0;M.dirty=true;syncUI()}
function cur(){return{P:M.P,C:M.C,tm:M.tm,tp:M.tp,del:M.del,w:JSON.stringify(M.wheels),mats:M.mats,paint:M.cfg&&M.cfg.paint,xf:M.xf,T:M.T,exh:JSON.stringify(M.exh||[])}}
function restore(s){M.xf=s.xf;if(s.T)M.T=s.T;if(s.exh)M.exh=JSON.parse(s.exh);adj=null;M.P=s.P;M.C=s.C;M.tm=s.tm;M.tp=s.tp;M.del=s.del;M.wheels=JSON.parse(s.w);M.mats=s.mats;if(M.cfg&&s.paint!=null)M.cfg.paint=s.paint;computeCen();if(three.mesh){three.grp.remove(three.mesh);three.mesh.geometry.dispose();three.mesh=null}refreshMats();syncUI()}
function undo(){if(!U.stack.length)return;U.redo.push(cur());restore(U.stack.pop())}
function redo(){if(!U.redo.length)return;U.stack.push(cur());restore(U.redo.pop())}

// ---------------------------------------------------------------- nástroje
function trisNear(p,r){const out=[],r2=r*r,n=M.del.length;for(let t=0;t<n;t++){if(M.del[t])continue;const dx=cen[t*3]-p.x,dy=cen[t*3+1]-p.y,dz=cen[t*3+2]-p.z;if(dx*dx+dy*dy+dz*dz<r2)out.push(t)}return out}
function matIdx(name){let i=M.mats.indexOf(name);if(i<0){M.mats.push(name);i=M.mats.length-1}return i}
function strokeAt(e){const h=pick(e);if(!h)return;const pts=[h.p];if(st.sym&&st.tool!=='delbrush')pts.push(new THREE.Vector3(h.p.x,h.p.y,-h.p.z));
  if(/^(smooth|inflate|flat)$/.test(st.tool)){for(const p of pts)surfBrush(p);computeCen();rebuildMesh(true);return}
  if(st.tool==='mbrush'&&LMATS.includes(st.mat)&&M.cfg&&!M.cfg.lx){M.cfg.lx=true;fxSync()}
  for(const p of pts){const ts=trisNear(p,st.radius);
    if(st.tool==='mbrush'){const mi=matIdx(st.mat);for(const t of ts)M.tm[t]=mi}
    else if(st.tool==='delbrush'){for(const t of ts)M.del[t]=1}
    else if(st.tool==='cbrush'){const c=hexRgb(st.color),s=st.strength,seen=new Set(),r2=st.radius*st.radius;for(const t of ts)for(let j=0;j<3;j++){const v=M.T[t*3+j];if(seen.has(v))continue;seen.add(v);const dx=M.P[v*3]-p.x,dy=M.P[v*3+1]-p.y,dz=M.P[v*3+2]-p.z,f=s*Math.max(0,1-(dx*dx+dy*dy+dz*dz)/r2*.6);for(let k=0;k<3;k++)M.C[v*3+k]+=(c[k]-M.C[v*3+k])*f}}}
  rebuildMesh(true)}
const hexRgb=h=>{const n=parseInt(h.slice(1),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};
const rgbHex=c=>'#'+c.map(x=>Math.round(Math.max(0,Math.min(1,x))*255).toString(16).padStart(2,'0')).join('');
let adj=null;   // sousedství trojúhelníků (přes sdílené vrcholy)
function buildAdj(){const T=M.T,n=T.length/3,nv=M.P.length/3,cnt=new Int32Array(nv+1);for(let i=0;i<n*3;i++)cnt[T[i]+1]++;for(let i=0;i<nv;i++)cnt[i+1]+=cnt[i];const vt=new Int32Array(n*3),fill=cnt.slice();for(let t=0;t<n;t++)for(let j=0;j<3;j++)vt[fill[T[t*3+j]]++]=t;adj={s:cnt,vt}}
function flood(t0,ok){if(!adj)buildAdj();const n=M.del.length,seen=new Uint8Array(n),q=[t0],out=[];seen[t0]=1;
  while(q.length){const t=q.pop();out.push(t);for(let j=0;j<3;j++){const v=M.T[t*3+j];for(let k=adj.s[v];k<adj.s[v+1];k++){const u=adj.vt[k];if(seen[u]||M.del[u])continue;seen[u]=1;if(ok(u))q.push(u)}}if(out.length>2e6)break}return out}
const triCol=t=>{const c=[0,0,0];for(let j=0;j<3;j++){const v=M.T[t*3+j]*3;c[0]+=M.C[v]/3;c[1]+=M.C[v+1]/3;c[2]+=M.C[v+2]/3}return c};
const cdist=(a,b)=>Math.sqrt((a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2)/1.7;
function mirrorTri(t){const x=cen[t*3],y=cen[t*3+1],z=-cen[t*3+2];let best=-1,bd=1e9;const n=M.del.length;for(let u=0;u<n;u++){if(M.del[u])continue;const d=(cen[u*3]-x)**2+(cen[u*3+1]-y)**2+(cen[u*3+2]-z)**2;if(d<bd){bd=d;best=u}}return bd<.0009?best:-1}
function clickAt(e){const h=pick(e);if(!h&&st.tool!=='wheel')return;
  if(st.tool==='mpick'){msg('Materiál: '+(MNAME[M.mats[M.tm[h.t]]]||M.mats[M.tm[h.t]])+' · díl: '+PNAME[M.tp[h.t]]);st.mat=M.mats[M.tm[h.t]];syncUI();return}
  if(st.tool==='cpick'){st.color=rgbHex(triCol(h.t));$('edCol').value=st.color;msg('Barva '+st.color);return}
  if(st.tool==='mfill'||st.tool==='cfill'){snap();const seeds=[h.t];if(st.sym){const m=mirrorTri(h.t);if(m>=0&&m!==h.t)seeds.push(m)}let n=0;
    for(const s of seeds){const c0=triCol(s),m0=M.tm[s],p0=M.tp[s];const ts=flood(s,u=>M.tm[u]===m0&&M.tp[u]===p0&&cdist(triCol(u),c0)<st.tol);n+=ts.length;
      if(st.tool==='mfill'){const mi=matIdx(st.mat);for(const t of ts)M.tm[t]=mi;if(LMATS.includes(st.mat)&&M.cfg)M.cfg.lx=true}else{const c=hexRgb(st.color);for(const t of ts)for(let j=0;j<3;j++){const v=M.T[t*3+j]*3;M.C[v]=c[0];M.C[v+1]=c[1];M.C[v+2]=c[2]}}}
    rebuildMesh(true);msg((st.tool==='mfill'?'Materiál '+MNAME[st.mat]:'Barva')+': '+n.toLocaleString('cs')+' trojúhelníků');return}
  if(st.tool==='delpart'){snap();const ts=flood(h.t,()=>true);for(const t of ts)M.del[t]=1;rebuildMesh();msg('Smazáno '+ts.length.toLocaleString('cs')+' trojúhelníků (Ctrl+Z vrátí)');return}
  if(st.tool==='exh'&&h){exhPlace(h);return}
  if(st.tool==='ppart'&&h){ppPlace(h);return}
  if(st.tool==='wheel'&&h)placeWheel(h.p)}

// ---------------------------------------------------------------- tvar
function xform(f){snap();const P=M.P,v=new THREE.Vector3();
  // u importu si pamatujeme celkovou (afinní) transformaci – při převodu se použije na syrový model
  if(M.raw){const O=new THREE.Vector3(0,0,0);f(O);const X=new THREE.Vector3(1,0,0);f(X);const Y=new THREE.Vector3(0,1,0);f(Y);const Z=new THREE.Vector3(0,0,1);f(Z);
    const m=new THREE.Matrix4().set(X.x-O.x,Y.x-O.x,Z.x-O.x,O.x, X.y-O.y,Y.y-O.y,Z.y-O.y,O.y, X.z-O.z,Y.z-O.z,Z.z-O.z,O.z, 0,0,0,1);M.xf=(M.xf||new THREE.Matrix4()).premultiply(m)}for(let i=0;i<P.length;i+=3){v.set(P[i],P[i+1],P[i+2]);f(v);P[i]=v.x;P[i+1]=v.y;P[i+2]=v.z}
  for(const w of M.wheels)if(w){v.set(w.x,w.y,w.z);f(v);w.x=v.x;w.y=v.y;w.z=v.z}
  for(const e of(M.exh||[])){const a=new THREE.Vector3(...e.p),b=a.clone().add(new THREE.Vector3(...e.d));f(a);f(b);b.sub(a).normalize();e.p=[a.x,a.y,a.z];e.d=[b.x,b.y,b.z]}
  computeCen();adj=adj;rebuildMesh()}
function flipWinding(){const T=M.T;for(let t=0;t<T.length;t+=3){const a=T[t+1];T[t+1]=T[t+2];T[t+2]=a}}
function shapeOp(k){if(!M.T)return;const B=bbox();
  if(k==='rotY')xform(v=>{const x=v.x;v.x=-v.z;v.z=x});
  else if(k==='flipX'){xform(v=>{v.x=-v.x;v.z=-v.z});swapWheels([2,3,0,1])}
  else if(k==='flipY'){xform(v=>{v.y=-v.y;v.z=-v.z})}
  else if(k==='flipZ'){xform(v=>{v.z=-v.z});flipWinding();swapWheels([1,0,3,2])}
  else if(k==='rotZp'||k==='rotZm'){const a=(k==='rotZp'?1:-1)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);xform(v=>{const x=v.x,y=v.y;v.x=x*c-y*s;v.y=x*s+y*c})}
  else if(k==='ground'){const y0=B.min[1];xform(v=>{v.y-=y0})}
  else if(k==='center'){const cx=(B.min[0]+B.max[0])/2,cz=(B.min[2]+B.max[2])/2,y0=B.min[1];xform(v=>{v.x-=cx;v.z-=cz;v.y-=y0})}
  else if(k==='len'){const L=+$('edLen').value;if(!(L>1.5&&L<10))return msg('Zadej délku 1,5 až 10 m');const s=L/Math.max(1e-6,B.max[0]-B.min[0]);xform(v=>v.multiplyScalar(s));for(const w of M.wheels)if(w){w.R*=s;w.w*=s;w.zi*=s}if(M.cfg)M.cfg.L=L}
  const B2=bbox();if(M.cfg&&B2)M.cfg.L=Math.round((B2.max[0]-B2.min[0])*100)/100;dims()}
function swapWheels(perm){const w=M.wheels.slice();M.wheels=perm.map(i=>w[i]);const tp=M.tp;for(let t=0;t<tp.length;t++)if(tp[t])tp[t]=perm.indexOf(tp[t]-1)+1}
function dims(){const B=bbox();if(!B)return;$('edDims').textContent='Délka '+(B.max[0]-B.min[0]).toFixed(2)+' m · šířka '+(B.max[2]-B.min[2]).toFixed(2)+' m · výška '+(B.max[1]-B.min[1]).toFixed(2)+' m · nejnižší bod '+B.min[1].toFixed(2)+' m';$('edLen').value=(B.max[0]-B.min[0]).toFixed(2)}

// ---------------------------------------------------------------- kola
// kolo = válec: střed (x,y,z), poloměr R, šířka w, vnitřní hrana zi (|z| vnitřní strany); osa válce = z
function wheelFromParts(){const res=[null,null,null,null];for(let k=1;k<=4;k++){const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];let n=0;for(let t=0;t<M.tp.length;t++){if(M.del[t]||M.tp[t]!==k)continue;n++;for(let j=0;j<3;j++){const v=M.T[t*3+j]*3;for(let c=0;c<3;c++){const x=M.P[v+c];if(x<mn[c])mn[c]=x;if(x>mx[c])mx[c]=x}}}
  if(n<20)continue;const R=Math.max(mx[0]-mn[0],mx[1]-mn[1])/2,cz=(mn[2]+mx[2])/2;res[k-1]={x:(mn[0]+mx[0])/2,y:(mn[1]+mx[1])/2,z:cz,R,w:mx[2]-mn[2],zi:Math.min(Math.abs(mn[2]),Math.abs(mx[2]))}}return res}
// automatické rozpoznání kol: v každém rohu auta najdeme pneumatiku jako kružnici, která se dotýká země
// (spodní obrys auta v bočním pohledu u kola = R − √(R² − dx²)), šířku podle běhounu (vrcholy dál než 0,75 R od středu)
function autoWheels(){const B=bbox();if(!B)return 0;const P=M.P,n=P.length/3,L=B.max[0]-B.min[0],hw=Math.max(Math.abs(B.min[2]),Math.abs(B.max[2])),g0=B.min[1];
  const bw=.02,nb=Math.ceil(L/bw)+2,found=[null,null,null,null];
  for(let k=0;k<4;k++){const front=k<2,side=k&1?1:-1;
    // spodní obrys poloviny auta na té straně (jen vnější polovina šířky)
    const mn=new Float32Array(nb).fill(1e9);for(let i=0;i<n;i++){const z=P[i*3+2]*side;if(z<hw*.45)continue;const x=P[i*3];if(front?x<B.min[0]+L*.5:x>B.min[0]+L*.5)continue;const b=((x-B.min[0])/bw)|0,y=P[i*3+1]-g0;if(y<mn[b])mn[b]=y}
    // kandidáti středu: úseky, kde se auto dotýká země
    let q0=1e9;for(let c=0;c<nb;c++)if(mn[c]<q0)q0=mn[c];if(q0>.3)continue;for(let c=0;c<nb;c++)if(mn[c]<5)mn[c]-=q0;   // zem v tomhle rohu = nejnižší bod (spoiler může být níž než pneu jinde)
    let best=null;for(let c=0;c<nb;c++){if(mn[c]>.03)continue;const cx=B.min[0]+(c+.5)*bw;
      for(let R=.22;R<=.6;R+=.005){let e=0,m=0;for(let d=-Math.floor(R*.85/bw);d<=Math.floor(R*.85/bw);d++){const b=c+d;if(b<0||b>=nb||mn[b]>5)continue;const dx=d*bw,pred=R-Math.sqrt(R*R-dx*dx),o=mn[b];e+=Math.min(.06,Math.abs(o-pred));m++}
        if(m<10)continue;e/=m;const sc=e-R*.004;if(!best||sc<best.sc)best={sc,e,cx,R}}}
    if(!best||best.e>.052)continue;
    // zpřesnění středu: těžiště dotykového úseku kolem nalezeného středu
    let s0=0,s1=0;const c0=((best.cx-B.min[0])/bw)|0;for(let d=-Math.floor(best.R*.5/bw);d<=Math.floor(best.R*.5/bw);d++){const b=c0+d;if(b<0||b>=nb)continue;const dx=d*bw,pred=best.R-Math.sqrt(best.R*best.R-dx*dx);if(Math.abs(mn[b]-pred)<.02){s0++;s1+=b}}
    const cx=s0?B.min[0]+(s1/s0+.5)*bw:best.cx;let R=best.R,cy=g0+q0+R;
    // šířka: běhoun = vrcholy uvnitř válce ve vzdálenosti 0,75–1,05 R od osy
    // šířka z dolní části běhounu (pod nábojem karoserie není): vrcholy 0,8–1,05 R od osy a hlouběji než 0,55 R pod osou
    const zs=[];for(let i=0;i<n;i++){const z=P[i*3+2]*side;if(z<hw*.25)continue;const dx=P[i*3]-cx,dy=P[i*3+1]-cy,r=Math.sqrt(dx*dx+dy*dy);if(r>R*.8&&r<R*1.05&&dy<-R*.55&&Math.abs(dx)<R*.4)zs.push(z)}
    if(zs.length<12)continue;zs.sort((a,b)=>a-b);const zo=zs[Math.floor(zs.length*.985)];
    // vnitřní hrana: od vnějšku dovnitř po 1 cm, dokud běhoun pokračuje (mezera ≥ 3 cm = konec pneumatiky)
    let zi=zo;{const h=new Map();for(const z of zs){const b=Math.floor(z*100);h.set(b,(h.get(b)||0)+1)}let gap=0;for(let b=Math.floor(zo*100);b>Math.floor((zo-.5)*100);b--){if(h.get(b)){zi=b/100;gap=0}else if(++gap>=3)break}}
    zi=Math.max(zi,zo-.45);if(zo-zi<.1)zi=zo-.18;
    // poloměr podle výšky pneumatiky: svisle nad středem v pásu běhounu jde pneu souvisle od země nahoru, pak je mezera k podběhu
    {const g=g0+q0,h=new Uint16Array(160);let any=0;for(let i=0;i<n;i++){const z=P[i*3+2]*side;if(z<zi||z>zo)continue;if(Math.abs(P[i*3]-cx)>.06)continue;const b=Math.floor((P[i*3+1]-g)*100);if(b>=0&&b<160){h[b]++;any++}}
      if(any>20){let top=-1,gap=0,hit=false;for(let b=0;b<160;b++){if(h[b]){top=b;gap=0}else if(++gap>=3&&b>R*100*1.3){hit=true;break}}const Rt=(top+1)/200;if(hit&&Rt>R*.88&&Rt<R*1.18){R=Rt;cy=g+R}}}
    zi=Math.max(0,zi-.04);const zo2=zo+.015;   // rezerva: radši kousek podběhu ke kolu než kus pneumatiky v karoserii (ta by drhla o zem)
    found[k]={x:cx,y:cy,z:side*(zi+zo2)/2,R:R*1.02,w:zo2-zi,zi}}
  // souměrnost: levé a pravé kolo stejné (průměr), když jsou nalezená obě
  for(const[a,b]of[[0,1],[2,3]]){const A=found[a],Bw=found[b];if(A&&Bw&&Math.abs(A.x-Bw.x)<.15&&Math.abs(A.R-Bw.R)<.05){const x=(A.x+Bw.x)/2,R=(A.R+Bw.R)/2,w=(A.w+Bw.w)/2,zi=(A.zi+Bw.zi)/2;for(const[W,sg]of[[A,-1],[Bw,1]]){W.x=x;W.R=R;W.y=(A.y-A.R+Bw.y-Bw.R)/2+R;W.w=w;W.zi=zi;W.z=sg*(zi+w/2)}}
    else if(A&&!Bw)found[b]={x:A.x,y:A.y,z:-A.z,R:A.R,w:A.w,zi:A.zi};else if(Bw&&!A)found[a]={x:Bw.x,y:Bw.y,z:-Bw.z,R:Bw.R,w:Bw.w,zi:Bw.zi}}
  let cnt=0;found.forEach((w,k)=>{if(w){M.wheels[k]=w;cnt++}});return cnt}
function placeWheel(p){snap();const k=st.wheelSel,side=k&1?1:-1,B=bbox();
  // odhad: kolo stojí na zemi → poloměr = výška středu nad nejnižším bodem v okolí kola
  let ymin=1e9;const P=M.P;for(let i=0;i<P.length;i+=3){if(Math.abs(P[i]-p.x)<.45&&Math.sign(P[i+2]||side)===side&&P[i+1]<ymin)ymin=P[i+1]}
  if(ymin>p.y)ymin=B.min[1];const R=Math.max(.15,Math.min(.7,p.y-ymin));
  let zmin=1e9,zmax=-1e9;for(let i=0;i<P.length;i+=3){const dx=P[i]-p.x,dy=P[i+1]-p.y;if(dx*dx+dy*dy<R*R*.8&&P[i+2]*side>.25){const az=Math.abs(P[i+2]);if(az<zmin)zmin=az;if(az>zmax)zmax=az}}
  let zo=Math.max(Math.abs(p.z),zmax>0?zmax:Math.abs(p.z)),zi=zmin<1e8?Math.max(zmin,zo-.45):zo-.25;
  M.wheels[k]={x:p.x,y:ymin+R,z:side*(zi+zo)/2,R,w:zo-zi,zi};
  if(st.mirror){const m=k^1,w=M.wheels[k];M.wheels[m]={x:w.x,y:w.y,z:-w.z,R:w.R,w:w.w,zi:w.zi}}
  // další kolo na řadě
  const nx=[0,1,2,3].find(i=>!M.wheels[i]);if(nx!=null)st.wheelSel=nx;
  wheelPanel();drawWheels();syncUI();msg('Kolo umístěno – dolaď poloměr a šířku, pak „Vyříznout kola“')}
function wheelSlider(f,val){const w=M.wheels[st.wheelSel];if(!w)return;if(!wheelSlider.snapT||performance.now()-wheelSlider.snapT>1500)snap();wheelSlider.snapT=performance.now();
  const apply=(w,sg)=>{if(f==='R'){w.y+=val-w.R;w.R=val}else if(f==='w'){w.w=val;w.z=Math.sign(w.z||sg)*(w.zi+val/2)}else if(f==='zi'){w.zi=val;w.z=Math.sign(w.z||sg)*(val+w.w/2)}else if(f==='dx'){w.x=(w.x0!=null?w.x0:w.x0=w.x)+val}else if(f==='dy'){w.y=(w.y0!=null?w.y0:w.y0=w.y)+val}};
  apply(w,st.wheelSel&1?1:-1);if(st.mirror){const m=M.wheels[st.wheelSel^1];if(m){apply(m,st.wheelSel&1?-1:1);if(f==='dx'||f==='dy'){m.x=w.x;m.y=w.y}}}
  wheelPanel();drawWheels()}
function wheelPanel(){const w=M.wheels[st.wheelSel],set=(id,v)=>{$(id).value=v*100;$(id+'o').textContent=Math.round(v*100)+' cm'};
  if(w){set('edWR',w.R);set('edWW',w.w);set('edWI',w.zi);set('edWX',w.x0!=null?w.x-w.x0:0);set('edWY',w.y0!=null?w.y-w.y0:0)}
  const n=M.wheels.filter(Boolean).length,cutN=[1,2,3,4].map(k=>{let c=0;for(let t=0;t<M.tp.length;t++)if(!M.del[t]&&M.tp[t]===k)c++;return c});
  $('edWinfo').textContent=n+' / 4 kola vyznačena · vyříznuto: '+cutN.map((c,i)=>PNAME[i+1].replace('Kolo ','')+' '+c.toLocaleString('cs')).join(', ');
  if(M.raw)$('edConvN').textContent='Model má '+M.raw.nT.toLocaleString('cs')+' trojúhelníků. Převod ho zjednoduší po dílech (karoserie a každé kolo zvlášť), takže kola zůstanou detailní. Před převodem vyřízni kola a nastav natočení a délku – po převodu už to jde jen hrubě.'}
function drawWheels(){const g=three.wg;while(g.children.length){const c=g.children.pop();c.geometry.dispose()}
  if(st.tab!=='wheels')return;
  M.wheels.forEach((w,k)=>{if(!w)return;const geo=new THREE.CylinderGeometry(w.R,w.R,w.w,32,1,true);geo.rotateX(Math.PI/2);
    const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:k===st.wheelSel?0xffb41f:0x2fa0ff,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false}));m.position.set(w.x,w.y,w.z);g.add(m);
    const e=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:k===st.wheelSel?0xffd24a:0x7cc4ff}));e.position.copy(m.position);g.add(e)})}
function inWheel(w,x,y,z,f){const dx=x-w.x,dy=y-w.y;if(dx*dx+dy*dy>w.R*w.R*f*f)return false;const az=Math.abs(z);return Math.sign(z)===Math.sign(w.z)&&az>=w.zi-.005&&az<=w.zi+w.w+.005}
function cutWheels(){if(!M.T)return;if(M.wheels.filter(Boolean).length<4)return msg('Nejdřív vyznač všechna 4 kola');snap();let n=0;
  for(let t=0;t<M.tp.length;t++){if(M.del[t])continue;const x=cen[t*3],y=cen[t*3+1],z=cen[t*3+2];let k=0;for(let i=0;i<4;i++)if(inWheel(M.wheels[i],x,y,z,1.02)){k=i+1;break}if(M.tp[t]!==k){M.tp[t]=k;n++}}
  if(M.raw)cutRaw();wheelPanel();rebuildMesh(true);syncUI();msg('Kola vyříznuta ('+n.toLocaleString('cs')+' trojúhelníků přesunuto). Zkontroluj v pohledu Díly.')}
function uncutWheels(){if(!M.T)return;snap();for(let t=0;t<M.tp.length;t++)M.tp[t]=0;if(M.raw)M.raw.tp.fill(0);wheelPanel();rebuildMesh(true)}

// ---------------------------------------------------------------- import souborů
const CDN='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';
function loadScript(u){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>no(new Error('nelze načíst '+u));document.head.appendChild(s)})}
async function need(kind){if(!window.fflate)await loadScript(CDN+'libs/fflate.min.js');
  if(kind==='fbx'&&!THREE.FBXLoader){try{await loadScript(CDN+'curves/NURBSUtils.js');await loadScript(CDN+'curves/NURBSCurve.js')}catch(e){}await loadScript(CDN+'loaders/FBXLoader.js')}
  if(kind==='gltf'&&!THREE.GLTFLoader)await loadScript(CDN+'loaders/GLTFLoader.js');
  if(kind==='obj'&&!THREE.OBJLoader){await loadScript(CDN+'loaders/OBJLoader.js');await loadScript(CDN+'loaders/MTLLoader.js')}}
async function importFiles(files){if(!files.length)return;if(M.dirty&&M.T&&!confirm('Otevřít nový model? Neuložené změny se ztratí.'))return;
  busy('Čtu soubory…');try{
    let ents=[];for(const f of files)ents.push({name:f.name,buf:null,file:f});
    for(const e of ents)if(!e.buf)e.buf=await e.file.arrayBuffer();
    // .zip (i když má jinou příponu – Tripo posílá zip pojmenovaný .fbx): rozbalit
    for(const e of ents.slice()){const h=new Uint8Array(e.buf,0,Math.min(4,e.buf.byteLength));if(h[0]===0x50&&h[1]===0x4b&&h[2]===3&&h[3]===4){busy('Rozbaluji '+e.name+'…');await need();await tick();const z=fflate.unzipSync(new Uint8Array(e.buf));ents=ents.filter(x=>x!==e);e.buf=null;
      for(const n in z)if(!/\/$/.test(n)&&!/__MACOSX/.test(n))ents.push({name:n,buf:z[n].buffer.slice(z[n].byteOffset,z[n].byteOffset+z[n].byteLength)})}}
    const main=ents.find(e=>/\.(glb|gltf)$/i.test(e.name))||ents.find(e=>/\.fbx$/i.test(e.name))||ents.find(e=>/\.obj$/i.test(e.name));
    if(!main)throw new Error('nenašel jsem .fbx, .glb, .gltf ani .obj');
    const urls={};for(const e of ents){const b=e.name.split('/').pop().toLowerCase();urls[b]=URL.createObjectURL(new Blob([e.buf]))}
    const mgr=new THREE.LoadingManager();mgr.setURLModifier(u=>{if(/^(blob|data):/.test(u))return u;const b=decodeURIComponent(u.split(/[\\/]/).pop().split('?')[0]).toLowerCase();return urls[b]||u});
    busy('Načítám '+main.name+' …');await tick();
    let root;
    if(/\.fbx$/i.test(main.name)){await need('fbx');root=new THREE.FBXLoader(mgr).parse(main.buf,'')}
    else if(/\.(glb|gltf)$/i.test(main.name)){await need('gltf');root=await new Promise((ok,no)=>new THREE.GLTFLoader(mgr).parse(/\.glb$/i.test(main.name)?main.buf:new TextDecoder().decode(main.buf),'',g=>ok(g.scene),no))}
    else{await need('obj');const mt=ents.find(e=>/\.mtl$/i.test(e.name));const ol=new THREE.OBJLoader(mgr);if(mt){const ml=new THREE.MTLLoader(mgr);const mc=ml.parse(new TextDecoder().decode(mt.buf),'');mc.preload();ol.setMaterials(mc)}root=ol.parse(new TextDecoder().decode(main.buf))}
    busy('Čekám na textury…');await waitTex(root);
    busy('Zapékám textury do barev…');await tick();
    const raw=await flatten(root);
    if(!raw.nT)throw new Error('model neobsahuje žádné plochy');
    busy('Svařuji vrcholy…');await tick();
    const w=await worker('weld',{P:raw.P,C:raw.C,T:raw.T,A:raw.A,cell:.0025*raw.scale},[raw.P.buffer,raw.C.buffer,raw.T.buffer,raw.A.buffer]);
    M.raw={P:w.P,C:w.C,T:w.T,A:w.A,nT:w.T.length/3,matNames:raw.matNames,tp:new Uint8Array(w.T.length/3)};
    autoOrient(M.raw);
    busy('Připravuji náhled…');await tick();
    const prev=await worker('simplify',{P:M.raw.P.slice(),T:M.raw.T.slice(),A:new Int32Array(M.raw.nT).map((_,i)=>i),target:Math.min(M.raw.nT,180000)});
    setFromRaw(prev,main.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').slice(0,16));
    for(const u in urls)URL.revokeObjectURL(urls[u]);
    const nw=autoWheels();busy('');tab(nw===4?'wheels':'shape');msg('Model načten ('+M.raw.nT.toLocaleString('cs')+' trojúhelníků). '+(nw===4?'Kola rozpoznána automaticky – zkontroluj modré válce, případně dolaď posuvníky (nebo klikni do středu kola). Když je auto špatně natočené, oprav to v záložce Tvar a dej „Rozpoznat kola automaticky“.':'Zkontroluj natočení (šipka = předek) a délku, pak vyznač kola'+(nw?' ('+nw+' / 4 rozpoznáno)':'')+'.'),12000)
  }catch(e){console.error(e);busy('');msg('Import se nepovedl: '+(e.message||e),8000)}}
function waitTex(root){const ims=[];root.traverse(o=>{if(!o.isMesh)return;for(const m of[].concat(o.material||[]))if(m&&m.map&&m.map.image==null)ims.push(m.map)});
  return new Promise(ok=>{const t0=Date.now();const chk=()=>{if(ims.every(t=>t.image&&(t.image.complete!==false))||Date.now()-t0>15000)ok();else setTimeout(chk,150)};chk()})}
// celý model → jedno pole trojúhelníků v metrech; barvy z textury (vzorek v UV), z barvy materiálu nebo z barev vrcholů
async function flatten(root){root.updateMatrixWorld(true);const meshes=[];root.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.attributes.position)meshes.push(o)});
  let nT=0;for(const o of meshes){const g=o.geometry;nT+=(g.index?g.index.count:g.attributes.position.count)/3|0}
  if(nT>9e6)throw new Error('model má '+(nT/1e6).toFixed(1)+' mil. trojúhelníků – to je na prohlížeč moc (max 9 mil.)');
  const P=new Float32Array(nT*9),C=new Float32Array(nT*9),T=new Uint32Array(nT*3),A=new Int32Array(nT);const matNames=[],texCache=new Map(),v=new THREE.Vector3();let o3=0,ti=0;
  const texData=tex=>{if(!tex||!tex.image)return null;if(texCache.has(tex))return texCache.get(tex);let d=null;try{const im=tex.image,w=im.width||im.videoWidth,h=im.height||im.videoHeight;if(w&&h){const s=Math.min(1,2048/Math.max(w,h)),cw=Math.max(1,w*s|0),ch=Math.max(1,h*s|0);const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;const x=cv.getContext('2d');x.drawImage(im,0,0,cw,ch);d={w:cw,h:ch,a:x.getImageData(0,0,cw,ch).data,flip:tex.flipY!==false,rep:tex.wrapS===THREE.RepeatWrapping}}}catch(e){d=null}texCache.set(tex,d);return d};
  for(const o of meshes){const g=o.geometry,pa=g.attributes.position,uv=g.attributes.uv,ca=g.attributes.color,ix=g.index,mats=[].concat(o.material||[]),groups=g.groups&&g.groups.length?g.groups:[{start:0,count:ix?ix.count:pa.count,materialIndex:0}];
    for(const gr of groups){const mat=mats[gr.materialIndex||0]||mats[0]||{};const nm=(mat.name||o.name||'mat');let mi=matNames.indexOf(nm);if(mi<0){matNames.push(nm);mi=matNames.length-1}
      const td=texData(mat.map),base=mat.color?[mat.color.r,mat.color.g,mat.color.b]:[.7,.7,.7];
      for(let i=gr.start;i+2<gr.start+gr.count;i+=3){for(let j=0;j<3;j++){const vi=ix?ix.getX(i+j):i+j;v.fromBufferAttribute(pa,vi).applyMatrix4(o.matrixWorld);P[o3]=v.x;P[o3+1]=v.y;P[o3+2]=v.z;
          let r=base[0],gg=base[1],b=base[2];
          if(td&&uv){let u=uv.getX(vi),w=uv.getY(vi);u-=Math.floor(u);w-=Math.floor(w);if(td.flip)w=1-w;const px=Math.min(td.w-1,u*td.w|0),py=Math.min(td.h-1,w*td.h|0),q=(py*td.w+px)*4;r=td.a[q]/255*base[0];gg=td.a[q+1]/255*base[1];b=td.a[q+2]/255*base[2]}
          else if(ca&&mat.vertexColors){r=Math.pow(ca.getX(vi),1/2.2);gg=Math.pow(ca.getY(vi),1/2.2);b=Math.pow(ca.getZ(vi),1/2.2)}
          C[o3]=r;C[o3+1]=gg;C[o3+2]=b;T[ti*3+j]=o3/3;o3+=3}A[ti]=mi;ti++}
      if(ti%200000<3)await tick()}}
  // měřítko: auto by mělo mít 2,5–7 m; jinak předpokládej centimetry/milimetry
  let mn=[1e30,1e30,1e30],mx=[-1e30,-1e30,-1e30];for(let i=0;i<ti*9;i+=3)for(let k=0;k<3;k++){if(P[i+k]<mn[k])mn[k]=P[i+k];if(P[i+k]>mx[k])mx[k]=P[i+k]}
  const ext=Math.max(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]);let s=1;if(ext>0&&(ext<2.5||ext>7))s=4.5/ext;if(s!==1)for(let i=0;i<ti*9;i++)P[i]*=s;
  return{P:P.subarray(0,ti*9),C:C.subarray(0,ti*9),T:T.subarray(0,ti*3),A:A.subarray(0,ti),nT:ti,matNames,scale:1}}
// natočení: nejdelší rozměr = délka (x), nejkratší = výška (y); vzhůru tam, kde je víc „váhy“ ploch dole (kola)
function autoOrient(R){const P=R.P,n=P.length/3;let mn=[1e30,1e30,1e30],mx=[-1e30,-1e30,-1e30];for(let i=0;i<n*3;i+=3)for(let k=0;k<3;k++){if(P[i+k]<mn[k])mn[k]=P[i+k];if(P[i+k]>mx[k])mx[k]=P[i+k]}
  const ex=[0,1,2].map(k=>mx[k]-mn[k]),ord=[0,1,2].sort((a,b)=>ex[b]-ex[a]),ax=ord[0],up=ord[2],sd=ord[1];
  const c=[0,1,2].map(k=>(mn[k]+mx[k])/2);const out=new Float32Array(P.length);
  for(let i=0;i<n;i++){const x=P[i*3+ax]-c[ax],y=P[i*3+up]-mn[up],z=P[i*3+sd]-c[sd];out[i*3]=x;out[i*3+1]=y;out[i*3+2]=z}
  // pravotočivost: pokud jsme osy prohodili lichou permutací, otoč pořadí vrcholů trojúhelníků
  const perm=[ax,up,sd],par=(perm[0]===0?0:1)+(perm[1]===1?0:1)+(perm[2]===2?0:1);const odd=!((ax===0&&up===1&&sd===2)||(ax===1&&up===2&&sd===0)||(ax===2&&up===0&&sd===1));
  if(odd)for(let i=0;i<n;i++)out[i*3+2]=-out[i*3+2];
  R.P=out}
function setFromRaw(prev,name){M.P=prev.P;M.T=prev.T;const n=M.T.length/3;M.C=new Float32Array(M.P.length);const vmap=prev.vmap;for(let i=0;i<M.P.length/3;i++){const o=vmap[i]*3;M.C[i*3]=M.raw.C[o];M.C[i*3+1]=M.raw.C[o+1];M.C[i*3+2]=M.raw.C[o+2]}
  M.tm=new Uint8Array(n);M.tp=new Uint8Array(n);M.del=new Uint8Array(n);M.rawOf=prev.A;M.xf=null;M.mats=MN.slice();M.wheels=[null,null,null,null];M.name=name||'Nové auto';M.commId=null;M.base=null;
  M.cfg=Object.assign({},DEF_CFG,{name:M.name});M.exh=[];U.stack.length=0;U.redo.length=0;adj=null;computeCen();autoMats();
  // materiály z názvů v souboru (glass, tire, light…), pokud tam jsou
  const cls=M.raw.matNames.map(nm=>stdFromName(nm));for(let t=0;t<n;t++){const s=cls[M.raw.A[M.rawOf[t]]];if(s)M.tm[t]=M.mats.indexOf(s)}
  M.dirty=true;rebuildMesh();camTo('iso');dims();syncUI()}
function stdFromName(nm){const n=String(nm).toLowerCase();if(/glass|window|windshield|sklo/.test(n))return 'glass';if(/tire|tyre|rubber|pneu/.test(n))return 'tire';if(/rim|wheel|disk/.test(n))return 'rim_alloy';if(/tail|rear.?light|brake/.test(n))return 'taillight';if(/head|lamp|light/.test(n))return 'headlight';if(/chrome|trim/.test(n))return 'trim_grey';if(/carbon/.test(n))return 'carbon_fiber';if(/interior|seat|cabin/.test(n))return 'interior_cabin';if(/exhaust/.test(n))return 'metal_exhaust';if(/plastic|black|grill/.test(n))return 'plastic_black';if(/paint|body|car.?paint/.test(n))return 'paint';return null}
// kola z náhledu → syrový model (podle těžiště trojúhelníků)
function cutRaw(){const R=M.raw,P=R.P,T=R.T;for(let t=0;t<R.nT;t++){const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3,x=(P[a]+P[b]+P[c])/3,y=(P[a+1]+P[b+1]+P[c+1])/3,z=(P[a+2]+P[b+2]+P[c+2])/3;let k=0;for(let i=0;i<4;i++)if(M.wheels[i]&&inWheel(M.wheels[i],x,y,z,1.02)){k=i+1;break}R.tp[t]=k}}
// transformace náhledu se musí promítnout i do syrového modelu: uložíme matici z porovnání (náhled vzniká ze syrových vrcholů 1:1)
// převod: syrový model po dílech → QEM → herní model; materiály a barvy z náhledu se přenesou podle nejbližšího trojúhelníku
async function convert(){if(!M.raw)return;if(M.wheels.filter(Boolean).length<4&&!confirm('Kola nejsou vyznačená – auto pak nepojede. Převést i tak?'))return;
  busy('Převádím do hry…');await tick();
  try{const R=M.raw;applyRawXform();cutRaw();
    // smazané kusy z náhledu → smaž i v syrovém modelu (podle nejbližšího trojúhelníku náhledu)
    const keep=new Uint8Array(R.nT).fill(1);const grid=buildGrid();
    const goalB=+$('edQB').value,goalW=+$('edQW').value;const out={P:[],C:[],T:[],tm:[],tp:[]};let vo=0;
    const P=R.P,T=R.T;
    // přiřazení materiálu/barvy/smazání ze náhledu: nejbližší těžiště náhledu
    const rmat=new Uint8Array(R.nT),rdel=new Uint8Array(R.nT);for(let t=0;t<R.nT;t++){const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3;const q=grid.near((P[a]+P[b]+P[c])/3,(P[a+1]+P[b+1]+P[c+1])/3,(P[a+2]+P[b+2]+P[c+2])/3);if(q<0){rdel[t]=1;continue}rmat[t]=M.tm[q];rdel[t]=M.del[q]}
    for(let k=0;k<5;k++){busy('Převádím do hry… '+PNAME[k]);await tick();const sel=[];for(let t=0;t<R.nT;t++)if(R.tp[t]===k&&!rdel[t])sel.push(t);if(!sel.length)continue;
      const vm=new Map(),Pp=[],Tp=new Uint32Array(sel.length*3),Ap=new Int32Array(sel.length);sel.forEach((t,i)=>{for(let j=0;j<3;j++){const v=T[t*3+j];let nv=vm.get(v);if(nv==null){nv=Pp.length/3;vm.set(v,nv);Pp.push(P[v*3],P[v*3+1],P[v*3+2])}Tp[i*3+j]=nv}Ap[i]=t});
      const back=[...vm.keys()];const goal=k?goalW:goalB;
      const s=await worker('simplify',{P:new Float32Array(Pp),T:Tp,A:Ap,target:Math.min(goal,sel.length)});
      const nv=s.P.length/3;for(let i=0;i<nv;i++){out.P.push(s.P[i*3],s.P[i*3+1],s.P[i*3+2]);const o=back[s.vmap[i]]*3;out.C.push(R.C[o],R.C[o+1],R.C[o+2])}
      for(let i=0;i<s.T.length/3;i++){out.T.push(s.T[i*3]+vo,s.T[i*3+1]+vo,s.T[i*3+2]+vo);out.tm.push(rmat[s.A[i]]);out.tp.push(k)}vo+=nv}
    snap();M.P=new Float32Array(out.P);M.C=new Float32Array(out.C);M.T=new Uint32Array(out.T);M.tm=new Uint8Array(out.tm);M.tp=new Uint8Array(out.tp);M.del=new Uint8Array(M.tm.length);M.raw=null;M.rawOf=null;adj=null;computeCen();
    if(!M.tm.some(x=>x))autoMats();
    U.stack.length=0;U.redo.length=0;rebuildMesh();busy('');wheelPanel();tab('mats');msg('Hotovo: '+(M.T.length/3).toLocaleString('cs')+' trojúhelníků. Teď oprav materiály (sklo, světla…) a vyzkoušej jízdu.',7000)}
  catch(e){console.error(e);busy('');msg('Převod se nepovedl: '+(e.message||e),8000)}}
// natočení/měřítko provedené na náhledu přeneseme na syrový model: náhled = podmnožina syrových vrcholů (vmap), takže najdeme afinní transformaci ze 4 bodů
function applyRawXform(){const R=M.raw;if(!R||!M.xf)return;const e=M.xf.elements,P=R.P;
  for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2];P[i]=e[0]*x+e[4]*y+e[8]*z+e[12];P[i+1]=e[1]*x+e[5]*y+e[9]*z+e[13];P[i+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}
  if(M.xf.determinant()<0){const T=R.T;for(let t=0;t<T.length;t+=3){const a=T[t+1];T[t+1]=T[t+2];T[t+2]=a}}
  M.xf=null}
function inv4(m){const a=m.map(r=>r.slice());const I=[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]];for(let c=0;c<4;c++){let p=c;for(let r=c+1;r<4;r++)if(Math.abs(a[r][c])>Math.abs(a[p][c]))p=r;if(Math.abs(a[p][c])<1e-9)return null;[a[c],a[p]]=[a[p],a[c]];[I[c],I[p]]=[I[p],I[c]];const d=a[c][c];for(let k=0;k<4;k++){a[c][k]/=d;I[c][k]/=d}for(let r=0;r<4;r++)if(r!==c){const f=a[r][c];for(let k=0;k<4;k++){a[r][k]-=f*a[c][k];I[r][k]-=f*I[c][k]}}}
  // A x = B  →  x = A^-1 B ; vracíme A^-1 jako [řádek][sloupec]
  return I}
function buildGrid(){const n=M.del.length,cs=.05,map=new Map();const key=(x,y,z)=>((Math.floor(x/cs)*73856093)^(Math.floor(y/cs)*19349663)^(Math.floor(z/cs)*83492791));
  for(let t=0;t<n;t++){const k=key(cen[t*3],cen[t*3+1],cen[t*3+2]);let a=map.get(k);if(!a)map.set(k,a=[]);a.push(t)}
  return{near(x,y,z){let best=-1,bd=1e9;for(let r=0;r<4&&best<0;r++){for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){if(Math.max(Math.abs(i),Math.abs(j),Math.abs(k))!==r)continue;const a=map.get(key(x+i*cs,y+j*cs,z+k*cs));if(!a)continue;for(const t of a){const d=(cen[t*3]-x)**2+(cen[t*3+1]-y)**2+(cen[t*3+2]-z)**2;if(d<bd){bd=d;best=t}}}}return best}}}

// ---------------------------------------------------------------- automatický odhad materiálů (podle barev a polohy)
function autoMats(){const n=M.del.length,B=bbox();if(!B)return;const H=B.max[1]-B.min[1],pi=M.mats.indexOf('paint');
  // lak = nejčastější sytá barva karoserie
  const hist=new Map();for(let t=0;t<n;t++){if(M.del[t]||M.tp[t])continue;const c=triCol(t),mx=Math.max(...c),mn=Math.min(...c),sat=mx>0?(mx-mn)/mx:0;if(sat<.25||mx<.15)continue;const h=hue(c);const k=Math.round(h*24)%24;hist.set(k,(hist.get(k)||0)+1)}
  let ph=-1,pc=0;for(const[k,v]of hist)if(v>pc){pc=v;ph=k}
  for(let t=0;t<n;t++){if(M.del[t])continue;const c=triCol(t),mx=Math.max(...c),mn=Math.min(...c),sat=mx>0?(mx-mn)/mx:0,lum=.3*c[0]+.59*c[1]+.11*c[2],y=(cen[t*3+1]-B.min[1])/H;let m='paint';
    if(M.tp[t]){const w=M.wheels[M.tp[t]-1];let r=1;if(w){const dx=cen[t*3]-w.x,dy=cen[t*3+1]-w.y;r=Math.sqrt(dx*dx+dy*dy)/w.R}m=r>.72&&lum<.25?'tire':'rim_alloy'}
    else if(sat>=.25&&mx>=.15&&ph>=0&&Math.min(Math.abs(Math.round(hue(c)*24)%24-ph),24-Math.abs(Math.round(hue(c)*24)%24-ph))<=2)m='paint';
    else if(lum<.1)m=y>.55?'glass':'plastic_black';else if(lum>.6&&sat<.2)m='trim_grey';else if(sat<.25)m=y>.55&&lum<.3?'glass':'plastic_black';
    M.tm[t]=M.mats.indexOf(m)<0?pi:M.mats.indexOf(m)}}
function hue(c){const[r,g,b]=c,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;if(!d)return 0;let h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h/=6;return h<0?h+1:h}

// ---------------------------------------------------------------- otevření aut ze hry
const DEF_CFG={L:4.5,mass:1450,power:220,drive:'RWD',engine:'front',cdA:.7,fs:.55,eff:.8,mu:1.12,redline:7000,idle:850,sag:.08,zeta:.5,bump:.14,diff:'lsd',roll:3,paint:0xb3121c};
let OVR={};   // úpravy vestavěných aut uložené na serveru: jméno auta → {id, v, cfg}
function listBuilt(){const L=$('edBuilt');L.innerHTML='';
  if(ED.admin){const n=document.createElement('div');n.className='note';n.textContent='Jako admin můžeš úpravu uložit přímo do auta ve hře (změní se všem). ✏ = auto už je upravené, ↺ vrátí původní model.';L.appendChild(n)}
  (typeof BUILTIN!=='undefined'?BUILTIN:[]).forEach(b=>{if(!b.comm&&!(b.model||(b._orig&&b._orig.model)))return;const o=OVR[b.name],orig=b._orig||{model:b.model,cfg:b.cfg};const row=document.createElement('div');row.style.display='flex';row.style.gap='4px';
    const x=document.createElement('button');x.style.flex='1';x.textContent=b.name+(o?' ✏':'');x.title=o?'Upravené auto (otevře se poslední úprava)':'';
    x.onclick=()=>o?openUrl('/api/cars/'+o.id+'/model?v='+o.v,b.name,Object.assign({},orig.cfg,b.kits&&b.kits[0]?b.kits[0].cfg:{},o.cfg),{base:b.name,builtin:b.name,commId:ED.admin?o.id:null}):openUrl(orig.model,b.name,Object.assign({},orig.cfg,b.kits&&b.kits[0]?b.kits[0].cfg:{}),{base:b.name,builtin:b.name});row.appendChild(x);
    if(o&&ED.admin){const r=document.createElement('button');r.textContent='↺';r.title='Vrátit původní model auta ve hře';r.onclick=async()=>{if(!confirm('Vrátit auto „'+b.name+'“ do původní podoby? Tvoje úprava se smaže.'))return;const q=await fetch('/api/cars/'+o.id,{method:'DELETE',headers:authH()});if(q.ok){msg('Auto „'+b.name+'“ je zase původní.');listComm();if(typeof loadCommunityCars==='function')loadCommunityCars()}else msg('Nepovedlo se')};row.appendChild(r)}
    L.appendChild(row)})}
async function listComm(){const L=$('edComm');try{const r=await fetch('/api/cars',{cache:'no-store'});const j=await r.json();OVR={};for(const c of j.cars)if(c.override)OVR[c.override]={id:c.id,v:c.v,cfg:c.cfg};j.cars=j.cars.filter(c=>!c.override);listBuilt();L.innerHTML='';if(!j.cars.length){L.innerHTML='<div class="note">Zatím žádná – buď první!</div>';return}
  const me=window.HOFAUTH&&HOFAUTH.get();for(const c of j.cars){const row=document.createElement('div');row.style.display='flex';row.style.gap='4px';const x=document.createElement('button');x.style.flex='1';x.textContent=c.name+' · '+c.ownerNick;x.onclick=()=>openUrl('/api/cars/'+c.id+'/model?v='+c.v,c.name,c.cfg,{commId:ED.admin||(me&&me.slug===c.owner)?c.id:null,base:c.base});row.appendChild(x);
    if(ED.admin||(me&&me.slug===c.owner)){const d=document.createElement('button');d.textContent='🗑';d.title='Smazat';d.onclick=async()=>{if(!confirm('Smazat auto „'+c.name+'“ ze hry?'))return;const r=await fetch('/api/cars/'+c.id,{method:'DELETE',headers:authH()});if(r.ok){msg('Smazáno');listComm();if(typeof loadCommunityCars==='function')loadCommunityCars(true)}else msg('Smazat se nepovedlo')};row.appendChild(d)}L.appendChild(row)}}
  catch(e){L.innerHTML='<div class="note">Seznam se nepodařilo načíst.</div>'}}
async function openUrl(url,name,cfg,o){if(M.dirty&&M.T&&!confirm('Otevřít jiné auto? Neuložené změny se ztratí.'))return;busy('Stahuji model '+name+'…');
  try{const d=await loadModel(url);const m=d.mesh,h=d.hdr;const nv=m.V.length/3;M.P=new Float32Array(m.V);M.C=new Float32Array(nv*3);
    if(m.vc)for(let i=0;i<nv*3;i++)M.C[i]=Math.pow(m.vc[i],1/2.2);else M.C.fill(.7);
    const F=m.F,n=F.length;M.T=new Uint32Array(n*3);M.tm=new Uint8Array(n);M.tp=new Uint8Array(n);M.del=new Uint8Array(n);M.mats=MN.slice();M.vis=new Uint8Array(n);
    for(let t=0;t<n;t++){const f=F[t];M.T[t*3]=f.c[0][0];M.T[t*3+1]=f.c[1][0];M.T[t*3+2]=f.c[2][0];M.tm[t]=matIdx(f.mat);const pi=PARTS.indexOf(f.obj);M.tp[t]=pi>0?pi:0;M.vis[t]=f.vis?1:0;
      if(!m.vc){const kd=(d.mtl[f.mat]||{}).kd||[.7,.7,.7];for(let j=0;j<3;j++){const v=f.c[j][0]*3;M.C[v]=Math.pow(kd[0],1/2.2);M.C[v+1]=Math.pow(kd[1],1/2.2);M.C[v+2]=Math.pow(kd[2],1/2.2)}}}
    M.partNames=[...new Set(F.map(f=>f.obj))];M.raw=null;M.name=name.slice(0,16);M.commId=o&&o.commId||null;M.base=o&&o.base||null;M.builtin=o&&o.builtin||null;M.cfg=Object.assign({},DEF_CFG,cfg||{});delete M.cfg.name;delete M.cfg.tune;
    if(M.cfg.paint==null&&h.paint)M.cfg.paint=(h.paint[0]<<16)|(h.paint[1]<<8)|h.paint[2];
    // model mohl být uložený v jiném rámci (např. x od 0 do L) – pro editor ho vycentrujeme a postavíme na zem
    U.stack.length=0;U.redo.length=0;adj=null;computeCen();const B=bbox();const cx=(B.min[0]+B.max[0])/2,cz=(B.min[2]+B.max[2])/2,y0=B.min[1];for(let i=0;i<M.P.length;i+=3){M.P[i]-=cx;M.P[i+1]-=y0;M.P[i+2]-=cz}computeCen();
    M.wheels=wheelFromParts();exhFromCfg();M.dirty=false;refreshMats();camTo('iso');dims();busy('');tab('mats');msg(name+' otevřeno. Úpravy se uloží jako '+(M.commId?'nová verze tvého auta':'tvoje vlastní auto (originál zůstane)'),6000)}
  catch(e){console.error(e);busy('');msg('Otevření se nepovedlo: '+(e.message||e),7000)}}


// ---------------------------------------------------------------- světla, výfuky, díly, oprava povrchu
// náhled svícení – stejné jasy jako ve hře (updateLights): den / noc / brzda / couvání
function lpInt(ud){const n=st.lp!=='off';if(ud.rev)return st.lp==='rev'?2.6:.04;if(ud.tail)return st.lp==='brake'?3.2:n?1.1:.12;return n?2.4:.18}
function lpApply(){if(!three)return;const n=st.lp!=='off';three.hemi.intensity=n?.1:.75;three.dl.intensity=n?.12:1.6;three.dl2.intensity=n?.05:.5;three.sc.background.setHex(n?0x07090c:0x1a2029);if(three.env===undefined)three.env=three.sc.environment;three.sc.environment=n?null:three.env;three.rd.toneMappingExposure=n?1.25:1.05;refreshMats()}
function fxUI(){
  const lg=$('edLmats');for(const k of LMATS){const b=document.createElement('button');b.className='mb';b.dataset.mat=k;b.innerHTML='<i style="background:#'+MAPC[k].toString(16).padStart(6,'0')+'"></i>'+MNAME[k];b.onclick=()=>{st.mat=k;if(!/^m(brush|fill)$/.test(st.tool))setTool('mbrush');hlUpdate();syncUI()};lg.appendChild(b)}
  document.querySelectorAll('[data-lp]').forEach(b=>b.onclick=()=>{st.lp=b.dataset.lp;lpApply();syncUI()});
  $('edLx').onchange=e=>{if(!M.cfg)return;M.cfg.lx=e.target.checked;M.dirty=true;refreshMats()};
  $('edExhAuto').onclick=exhAuto;$('edExhClr').onclick=()=>{if(!M.T)return;snap();M.exh=[];drawExh();fxSync()};$('edExhUndo').onclick=()=>{if(!M.exh||!M.exh.length)return;snap();M.exh.pop();drawExh();fxSync()};
  $('edExhDir').onchange=e=>{st.exhDir=e.target.value};$('edExhSym').onchange=e=>{st.exhSym=e.target.checked};
  $('edPops').onchange=e=>{if(!M.cfg)return;M.cfg.pops=e.target.checked;M.dirty=true};
  $('edFlk').oninput=e=>{if(!M.cfg)return;M.cfg.flk=+e.target.value/100;if(Math.abs(M.cfg.flk-1)<.01)delete M.cfg.flk;M.dirty=true;fxSync()};
  $('edFlc').onchange=e=>{if(!M.cfg)return;if(e.target.value)M.cfg.flc=e.target.value;else delete M.cfg.flc;M.dirty=true};
  $('edExhTest').onclick=flameTest;
  const pg=$('edPrims');for(const[k,n]of PRIMS){const b=document.createElement('button');b.dataset.prim=k;b.textContent=n;b.onclick=()=>{st.prim=k;const d=PDEF[k];if(st.pp){st.pp.kind=k;Object.assign(st.pp,{L:d[0],W:d[1],H:d[2]});drawPP()}setTool('ppart');syncUI()};pg.appendChild(b)}
  const pm=$('edPMat');for(const k of MN){const o=document.createElement('option');o.value=k;o.textContent=MNAME[k];pm.appendChild(o)}pm.value='plastic_black';
  pm.onchange=()=>{const k=pm.value,c=KD[k]||[.5,.5,.5];$('edPCol').value=rgbHex(c.map(x=>Math.pow(x,1/2.2)));drawPP()};$('edPCol').oninput=()=>drawPP();
  for(const[id,f,sc]of[['edPL','L',.01],['edPW','W',.01],['edPH','H',.01],['edPY','yaw',1],['edPP','pit',1],['edPO','off',.01]])$(id).oninput=e=>{if(!st.pp)return;st.pp[f]=+e.target.value*sc;drawPP();fxSync()};
  $('edPSym').onchange=e=>{st.psym=e.target.checked;drawPP()};
  $('edPAdd').onclick=ppAdd;$('edPCancel').onclick=()=>{st.pp=null;drawPP();fxSync();hud()};
  $('edSStr').oninput=e=>{st.sstr=+e.target.value/100;fxSync()};$('edInv').onchange=e=>{st.inv=e.target.checked};
  $('edHoles').onclick=fillHoles;$('edClean').onclick=cleanMesh;$('edWeld').onclick=()=>{if(!M.T)return;if(M.raw)return msg('Nejdřív převeď import do hry (záložka Kola).');snap();const n=weld();rebuildMesh();msg('Spojeno '+n.toLocaleString('cs')+' zdvojených vrcholů – povrch je teď souvislý (vyhlazování a lepení děr fungují lépe).',7000)};
  $('edFlat').onclick=()=>setTool('flat')}
function fxSync(){if(!$('edLx'))return;const c=M.cfg||{};$('edLx').checked=!!c.lx;$('edPops').checked=c.pops!=null?!!c.pops:false;$('edFlk').value=Math.round((c.flk||1)*100);$('edFlkO').textContent=Math.round((c.flk||1)*100)+' %';$('edFlc').value=c.flc||'';
  document.querySelectorAll('[data-lp]').forEach(b=>b.classList.toggle('on',b.dataset.lp===st.lp));
  document.querySelectorAll('[data-prim]').forEach(b=>b.classList.toggle('on',b.dataset.prim===(st.pp?st.pp.kind:st.prim)));
  $('edSStr').value=Math.round(st.sstr*100);$('edSStrO').textContent=Math.round(st.sstr*100)+' %';
  const p=st.pp||Object.assign({kind:st.prim,yaw:0,pit:0,off:0},(([L,W,H])=>({L,W,H}))(PDEF[st.prim]));
  for(const[id,v,u]of[['edPL',p.L*100,' cm'],['edPW',p.W*100,' cm'],['edPH',p.H*100,' cm'],['edPY',p.yaw,'°'],['edPP',p.pit,'°'],['edPO',p.off*100,' cm']]){$(id).value=Math.round(v);$(id+'o').textContent=Math.round(v)+u;$(id).disabled=!st.pp}
  $('edPAdd').disabled=!st.pp;$('edPCancel').disabled=!st.pp;
  // přehled světel
  if(M.T){const cnt={};for(let t=0;t<M.del.length;t++){if(M.del[t])continue;const m=M.mats[M.tm[t]];if(LMATS.includes(m))cnt[m]=(cnt[m]||0)+1}
    $('edLinfo').textContent=LMATS.map(k=>MNAME[k]+': '+(cnt[k]||0).toLocaleString('cs')).join(' · ')+(c.lx?' · svítí přesně vyznačená plocha':' · svítí jen světlá místa vyznačené plochy');
    const n=(M.exh||[]).length;$('edExhInfo').textContent=n?'Výfuků: '+n+(c.pops?'':' · zapni „střílí plameny“, aby plameny šlehaly i při jízdě'):'Žádné výfuky – hra je odhadne podle rozměrů (dvě koncovky vzadu).'}}
// výfuky: M.exh = [{p:[x,y,z], d:[dx,dy,dz]}] v rámci editoru
function exhFromCfg(){M.exh=[];const c=M.cfg;if(!c||!Array.isArray(c.exh))return;const B=bbox();if(!B)return;
  for(const t of c.exh){if(!Array.isArray(t)||t.length<3)continue;const d=t.length>=6?[t[3],t[4],t[5]]:[-1,0,0],l=Math.hypot(...d)||1;M.exh.push({p:[t[0]+B.min[0],t[1]+B.min[1],t[2]],d:d.map(x=>x/l)})}delete c.exh}
function exhDirAt(p,mode){const B=bbox(),hw=Math.max(Math.abs(B.min[2]),Math.abs(B.max[2])),L=B.max[0]-B.min[0];
  if(mode==='back')return[-1,0,0];if(mode==='down')return[0,-1,0];if(mode==='up')return[0,1,0];if(mode==='side')return[0,0,p[2]<0?-1:1];
  return(Math.abs(p[2])>hw*.72&&p[0]>B.min[0]+L*.22)?[0,0,p[2]<0?-1:1]:[-1,0,0]}
function exhPlace(h){snap();if(!M.exh)M.exh=[];const p=[h.p.x,h.p.y,h.p.z],d=exhDirAt(p,st.exhDir);M.exh.push({p,d});
  if(st.exhSym&&Math.abs(p[2])>.03)M.exh.push({p:[p[0],p[1],-p[2]],d:[d[0],d[1],-d[2]]});
  if(M.cfg&&M.cfg.pops==null)M.cfg.pops=true;drawExh();fxSync();flameTest();msg('Výfuk přidán ('+M.exh.length+'). Plamen vyletí přesně odtud.',3500)}
function exhAuto(){if(!M.T)return;const mi=M.mats.indexOf('metal_exhaust');if(mi<0)return msg('Na modelu není materiál Výfuk (kov) – natři koncovky v záložce Materiály, nebo použij „Umístit výfuk“.',8000);
  const n=M.del.length,seen=new Uint8Array(n),out=[];for(let t=0;t<n;t++){if(seen[t]||M.del[t]||M.tm[t]!==mi)continue;const ts=flood(t,u=>M.tm[u]===mi);for(const u of ts)seen[u]=1;if(ts.length<3)continue;
    let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(const u of ts)for(let c=0;c<3;c++){mn[c]=Math.min(mn[c],cen[u*3+c]);mx[c]=Math.max(mx[c],cen[u*3+c])}
    const mid=[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2],d=exhDirAt(mid,st.exhDir);
    // koncovka = nejvzdálenější konec ve směru plamene (průměr bodů do 2,5 cm od kraje)
    let best=-1e9;for(const u of ts){const pr=cen[u*3]*d[0]+cen[u*3+1]*d[1]+cen[u*3+2]*d[2];if(pr>best)best=pr}
    let a=[0,0,0],k=0;for(const u of ts){const pr=cen[u*3]*d[0]+cen[u*3+1]*d[1]+cen[u*3+2]*d[2];if(pr>best-.025){a[0]+=cen[u*3];a[1]+=cen[u*3+1];a[2]+=cen[u*3+2];k++}}
    out.push({p:a.map(x=>x/k),d,sz:ts.length})}
  if(!out.length)return msg('Materiál Výfuk (kov) je jen na pár ploškách – koncovky se nepodařilo najít.',7000);
  out.sort((a,b)=>b.sz-a.sz);snap();M.exh=out.slice(0,8).map(e=>({p:e.p,d:e.d}));if(M.cfg&&M.cfg.pops==null)M.cfg.pops=true;drawExh();fxSync();flameTest();msg('Nalezeno výfuků: '+M.exh.length,4000)}
function drawExh(){if(!three)return;if(three.xg){three.sc.remove(three.xg);three.xg.traverse(o=>{if(o.geometry)o.geometry.dispose()})}const g=three.xg=new THREE.Group();three.sc.add(g);
  const show=st.tab==='fx'||st.tool==='exh';if(!show||!M.exh)return;
  const mat=new THREE.MeshBasicMaterial({color:0xff7a1a,depthTest:false,transparent:true,opacity:.9}),cg=new THREE.ConeGeometry(.035,.14,10),sg=new THREE.SphereGeometry(.028,10,8);cg.translate(0,.07,0);
  for(const e of M.exh){const s=new THREE.Mesh(sg,mat);s.position.set(...e.p);s.renderOrder=5;g.add(s);const c=new THREE.Mesh(cg,mat);c.position.set(...e.p);c.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...e.d));c.renderOrder=5;g.add(c)}}
// náhled plamene: jiskry a plamínky z koncovek (aditivní body)
let flTex=null;
function flameTest(){if(!three||!M.exh||!M.exh.length)return msg('Nejdřív umísti výfuk.');if(!flTex){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,200,120,.8)');g.addColorStop(1,'rgba(255,90,10,0)');x.fillStyle=g;x.fillRect(0,0,64,64);flTex=new THREE.CanvasTexture(c)}
  const fk=(M.cfg&&M.cfg.flk)||1,vio=M.cfg&&M.cfg.flc==='violet',N=M.exh.length*Math.round(40*fk),P=new Float32Array(N*3),V=new Float32Array(N*3),C=new Float32Array(N*3);
  let i=0;for(const e of M.exh)for(let j=0;j<Math.round(40*fk);j++,i++){P.set(e.p,i*3);const sp=(2+Math.random()*4)*fk;V[i*3]=e.d[0]*sp+(Math.random()-.5)*.8;V[i*3+1]=e.d[1]*sp+Math.random()*.5;V[i*3+2]=e.d[2]*sp+(Math.random()-.5)*.8;
    const core=j<12;const c=vio?(core?[.9,.7,1]:[.6,.15,1]):(core?[.45,.65,1]:[1,.45+Math.random()*.3,.1]);C.set(c,i*3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));
  const m=new THREE.PointsMaterial({size:.09*fk,map:flTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}),pts=new THREE.Points(g,m);three.sc.add(pts);three.fx.push({pts,V,t:0})}
function fxTick(){if(!three||!three.fx.length)return;const dt=1/60;for(let k=three.fx.length-1;k>=0;k--){const f=three.fx[k];f.t+=dt;const a=f.pts.geometry.attributes.position,P=a.array;for(let i=0;i<P.length;i++)P[i]+=f.V[i]*dt;a.needsUpdate=true;f.pts.material.opacity=Math.max(0,1-f.t/.55);f.pts.material.size*=1.02;
  if(f.t>.6){three.sc.remove(f.pts);f.pts.geometry.dispose();f.pts.material.dispose();three.fx.splice(k,1)}}}
// ---- díly: jednoduché tvary, které se vloží do modelu (karoserie) ----
const PRIMS=[['box','▭ Kvádr'],['cyl','⬭ Válec'],['pipe','◎ Trubka / koncovka'],['sphere','● Koule'],['wing','✈ Křídlo'],['plate','▬ Deska']];
const PDEF={box:[.4,.3,.15],cyl:[.4,.12,.12],pipe:[.2,.1,.1],sphere:[.2,.2,.2],wing:[.32,1.4,.25],plate:[.6,.5,.02]};
function primGeo(k,L,W,H){const P=[],T=[];const v=(x,y,z)=>{P.push(x,y,z);return P.length/3-1},q=(a,b,c,d)=>{T.push(a,b,c,a,c,d)};
  const box=(x0,x1,y0,y1,z0,z1)=>{const F=[[[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],[[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[x0,y0,z0]],[[x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0]],[[x0,y0,z1],[x0,y0,z0],[x1,y0,z0],[x1,y0,z1]],[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]]];
    for(const f of F){const i=f.map(p=>v(...p));q(i[0],i[1],i[2],i[3])}};
  const tube=(r1,r0,cy,cap)=>{const n=24,o=[],u=[],ky=H/W;for(let j=0;j<n;j++){const a=j/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);o.push([v(-L/2,cy+s*r1*ky,c*r1),v(L/2,cy+s*r1*ky,c*r1)]);if(r0>0)u.push([v(-L/2,cy+s*r0*ky,c*r0),v(L/2,cy+s*r0*ky,c*r0)])}
    for(let j=0;j<n;j++){const a=o[j],b=o[(j+1)%n];q(a[0],a[1],b[1],b[0]);if(r0>0){const c=u[j],d=u[(j+1)%n];q(c[0],d[0],d[1],c[1]);q(a[1],c[1],d[1],b[1]);q(a[0],b[0],d[0],c[0])}}
    if(cap&&!(r0>0)){const c0=v(-L/2,cy,0),c1=v(L/2,cy,0);for(let j=0;j<n;j++){const a=o[j],b=o[(j+1)%n];T.push(c0,a[0],b[0],c1,b[1],a[1])}}};
  if(k==='box'||k==='plate')box(-L/2,L/2,0,H,-W/2,W/2);
  else if(k==='cyl')tube(W/2,0,H/2,true);
  else if(k==='pipe')tube(W/2,W/2*.78,H/2,false);
  else if(k==='sphere'){const nu=24,nv=14,ix=[];for(let j=0;j<=nv;j++){const b=j/nv*Math.PI,row=[];for(let i=0;i<nu;i++){const a=i/nu*Math.PI*2;row.push(v(Math.cos(a)*Math.sin(b)*L/2,H/2+Math.cos(b)*H/2,Math.sin(a)*Math.sin(b)*W/2))}ix.push(row)}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=ix[j][i],b=ix[j][(i+1)%nu],c=ix[j+1][(i+1)%nu],d=ix[j+1][i];q(a,b,c,d)}}
  else if(k==='wing'){// profil křídla (tětiva L, rozpětí W), nahoře ve výšce H, dvě nožky a bočnice
    const th=Math.max(.02,L*.12),yb=H-th,N=10,top=[],bot=[];for(let i=0;i<=N;i++){const u=i/N,x=L/2-u*L,tk=th*(u<.3?Math.sqrt(u/.3):1-(u-.3)/.7*.75);top.push([x,yb+tk,0]);bot.push([x,yb+(u<.3?0:-tk*.05),0])}
    const ring=top.concat(bot.slice(1,-1).reverse()),nr=ring.length,A=ring.map(p=>v(p[0],p[1],-W/2)),Bq=ring.map(p=>v(p[0],p[1],W/2));for(let i=0;i<nr;i++){const j=(i+1)%nr;q(A[i],A[j],Bq[j],Bq[i])}
    const ca=v(0,yb+th*.4,-W/2),cb=v(0,yb+th*.4,W/2);for(let i=0;i<nr;i++){const j=(i+1)%nr;T.push(ca,A[j],A[i],cb,Bq[i],Bq[j])}
    for(const z of[-W/2,W/2])box(-L*.55,L*.55,yb-th*.8,H+th*1.2,z-.006,z+.006);
    for(const z of[-W*.3,W*.3])box(-L*.12,L*.12,0,yb+.01,z-.008,z+.008)}
  return{P,T}}
function ppPlace(h){if(M.raw)return msg('Nejdřív převeď import do hry (záložka Kola).');const d=PDEF[st.prim];if(!st.pp)st.pp={kind:st.prim,L:d[0],W:d[1],H:d[2],yaw:0,pit:0,off:0,col:null};st.pp.p=[h.p.x,h.p.y,h.p.z];drawPP();fxSync();hud()}
function ppMats(pp,mirror){const m=new THREE.Matrix4(),e=new THREE.Euler(0,(mirror?-1:1)*pp.yaw*Math.PI/180,pp.pit*Math.PI/180,'YZX');m.makeRotationFromEuler(e);m.setPosition(pp.p[0],pp.p[1]+pp.off,(mirror?-1:1)*pp.p[2]);return m}
function ppList(){const pp=st.pp;if(!pp||!pp.p)return[];const L=[ppMats(pp,false)];if(st.psym&&Math.abs(pp.p[2])>.02)L.push(ppMats(pp,true));return L}
function drawPP(){if(!three)return;if(three.pg){three.sc.remove(three.pg);three.pg.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material.dispose)o.material.dispose()})}three.pg=null;const pp=st.pp;if(!pp||!pp.p)return;
  const G=primGeo(pp.kind,pp.L,pp.W,pp.H),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(G.P,3));g.setIndex(G.T);g.computeVertexNormals();
  const c=new THREE.Color($('edPCol').value).convertSRGBToLinear(),mat=new THREE.MeshStandardMaterial({color:c,roughness:.45,metalness:.3,emissive:0xffb41f,emissiveIntensity:.12,side:THREE.DoubleSide});
  const grp=three.pg=new THREE.Group();for(const m of ppList()){const me=new THREE.Mesh(g,mat);me.matrixAutoUpdate=false;me.matrix.copy(m);grp.add(me)}three.sc.add(grp)}
// přidání trojúhelníků do modelu (karoserie): P místa, T indexy, barva (sRGB 0..1), materiál
function appendGeo(P,T,col,mat){const nv0=M.P.length/3,nt0=M.T.length/3,nv=P.length/3,nt=T.length/3;
  const P2=new Float32Array(M.P.length+P.length);P2.set(M.P);P2.set(P,M.P.length);const C2=new Float32Array(M.C.length+P.length);C2.set(M.C);for(let i=0;i<nv;i++)C2.set(col,(nv0+i)*3);
  const T2=new Uint32Array(M.T.length+T.length);T2.set(M.T);for(let i=0;i<T.length;i++)T2[M.T.length+i]=T[i]+nv0;
  const ext=(a,v)=>{const b=new a.constructor(a.length+nt);b.set(a);if(v)b.fill(v,a.length);return b};const mi=matIdx(mat);
  M.tm=ext(M.tm,mi);M.tp=ext(M.tp,0);M.del=ext(M.del,0);if(M.vis)M.vis=ext(M.vis,0);M.P=P2;M.C=C2;M.T=T2;adj=null;computeCen();return nt0}
function ppAdd(){const pp=st.pp;if(!pp||!pp.p||!M.T)return;snap();const G=primGeo(pp.kind,pp.L,pp.W,pp.H),col=hexRgb($('edPCol').value),mat=$('edPMat').value,v=new THREE.Vector3();let n=0;
  for(const m of ppList()){const P=new Float32Array(G.P.length);for(let i=0;i<G.P.length;i+=3){v.set(G.P[i],G.P[i+1],G.P[i+2]).applyMatrix4(m);P[i]=v.x;P[i+1]=v.y;P[i+2]=v.z}
    let T=G.T;if(m.determinant()<0){T=G.T.slice();for(let i=0;i<T.length;i+=3){const a=T[i+1];T[i+1]=T[i+2];T[i+2]=a}}appendGeo(P,T,col,mat);n+=T.length/3}
  if(LMATS.includes(mat)&&M.cfg)M.cfg.lx=true;st.pp=null;if(three.mesh){three.grp.remove(three.mesh);three.mesh.geometry.dispose();three.mesh=null}rebuildMesh();fxSync();msg('Díl vložen do modelu (+'+n+' trojúhelníků). Ctrl+Z vrátí.',5000)}
// ---- oprava povrchu: štětce pracují nad polohami (zdvojené vrcholy na švech se hýbou spolu) ----
const pkey=(x,y,z)=>Math.round(x*1000)+','+Math.round(y*1000)+','+Math.round(z*1000);
function surfBrush(p){if(M.raw)return;const ts=trisNear(p,st.radius*1.15);if(!ts.length)return;const T=M.T,P=M.P,r2=st.radius*st.radius,s=st.sstr;
  const K=new Map();const kOf=v=>{const k=pkey(P[v*3],P[v*3+1],P[v*3+2]);let o=K.get(k);if(!o)K.set(k,o={vs:[],ax:0,ay:0,az:0,n:0,nx:0,ny:0,nz:0});if(!o.vs.includes(v))o.vs.push(v);return o};
  let fx=0,fy=0,fz=0,ac=[0,0,0],an=0;
  for(const t of ts){const a=T[t*3],b=T[t*3+1],c=T[t*3+2],A=kOf(a),B=kOf(b),C=kOf(c);
    const ux=P[b*3]-P[a*3],uy=P[b*3+1]-P[a*3+1],uz=P[b*3+2]-P[a*3+2],wx=P[c*3]-P[a*3],wy=P[c*3+1]-P[a*3+1],wz=P[c*3+2]-P[a*3+2],nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;fx+=nx;fy+=ny;fz+=nz;
    ac[0]+=cen[t*3];ac[1]+=cen[t*3+1];ac[2]+=cen[t*3+2];an++;
    for(const[o,i,j]of[[A,b,c],[B,a,c],[C,a,b]]){o.ax+=P[i*3]+P[j*3];o.ay+=P[i*3+1]+P[j*3+1];o.az+=P[i*3+2]+P[j*3+2];o.n+=2;o.nx+=nx;o.ny+=ny;o.nz+=nz}}
  const fl=Math.hypot(fx,fy,fz)||1;fx/=fl;fy/=fl;fz/=fl;ac=ac.map(x=>x/Math.max(1,an));
  for(const o of K.values()){const v=o.vs[0],x=P[v*3],y=P[v*3+1],z=P[v*3+2],d2=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2;if(d2>r2)continue;const w=s*(1-d2/r2);let nx=x,ny=y,nz=z;
    if(st.tool==='smooth'&&o.n){nx+=(o.ax/o.n-x)*w*.8;ny+=(o.ay/o.n-y)*w*.8;nz+=(o.az/o.n-z)*w*.8}
    else if(st.tool==='inflate'){const l=Math.hypot(o.nx,o.ny,o.nz)||1,k=(st.inv?-1:1)*w*.004;nx+=o.nx/l*k;ny+=o.ny/l*k;nz+=o.nz/l*k}
    else if(st.tool==='flat'){const dd=(x-ac[0])*fx+(y-ac[1])*fy+(z-ac[2])*fz;nx-=fx*dd*w*.6;ny-=fy*dd*w*.6;nz-=fz*dd*w*.6}
    for(const u of o.vs){P[u*3]=nx;P[u*3+1]=ny;P[u*3+2]=nz}}}
// spojit vrcholy na stejném místě (do 1 mm) – indexy trojúhelníků přejdou na jeden vrchol
function weld(){const P=M.P,T=M.T,nv=P.length/3,map=new Map(),rep=new Int32Array(nv);let n=0;for(let v=0;v<nv;v++){const k=pkey(P[v*3],P[v*3+1],P[v*3+2]);const r=map.get(k);if(r==null){map.set(k,v);rep[v]=v}else{rep[v]=r;n++}}
  for(let i=0;i<T.length;i++)T[i]=rep[T[i]];adj=null;return n}
// zalepit díry: okrajové hrany (patří jen jednomu trojúhelníku) → smyčky → vějíř ze středu
function fillHoles(){if(!M.T)return;if(M.raw)return msg('Nejdřív převeď import do hry (záložka Kola).');snap();weld();const T=M.T,P=M.P,n=M.del.length,E=new Map();
  for(let t=0;t<n;t++){if(M.del[t])continue;for(let j=0;j<3;j++){const a=T[t*3+j],b=T[t*3+(j+1)%3];if(a===b)continue;const k=a<b?a+'_'+b:b+'_'+a,e=E.get(k);if(e)e.c++;else E.set(k,{a,b,t,c:1})}}
  const nx=new Map();for(const e of E.values())if(e.c===1)nx.set(e.a,e);   // okrajová hrana a→b (směr podle trojúhelníku)
  const used=new Set(),loops=[];for(const[a0,e0]of nx){if(used.has(a0))continue;const L=[];let a=a0,ok=false;for(let s=0;s<400;s++){const e=nx.get(a);if(!e||used.has(a))break;used.add(a);L.push(e);a=e.b;if(a===a0){ok=true;break}}if(ok&&L.length>=3)loops.push(L)}
  let filled=0,tris=0;const B=bbox(),Lm=Math.max(1.5,(B.max[0]-B.min[0])*.35);
  for(const L of loops){let per=0;for(const e of L)per+=Math.hypot(P[e.a*3]-P[e.b*3],P[e.a*3+1]-P[e.b*3+1],P[e.a*3+2]-P[e.b*3+2]);if(per>Lm||L.length>160)continue;
    let cx=0,cy=0,cz=0,cr=0,cg=0,cb=0;for(const e of L){cx+=P[e.a*3];cy+=P[e.a*3+1];cz+=P[e.a*3+2];cr+=M.C[e.a*3];cg+=M.C[e.a*3+1];cb+=M.C[e.a*3+2]}const k=L.length;
    const t0=L[0].t,ci=M.P.length/3,P2=new Float32Array(M.P.length+3);P2.set(M.P);P2.set([cx/k,cy/k,cz/k],M.P.length);const C2=new Float32Array(M.C.length+3);C2.set(M.C);C2.set([cr/k,cg/k,cb/k],M.C.length);M.P=P2;M.C=C2;
    const nt=k,Tx=new Uint32Array(nt*3);for(let i=0;i<nt;i++){Tx[i*3]=L[i].b;Tx[i*3+1]=L[i].a;Tx[i*3+2]=ci}
    const T3=new Uint32Array(M.T.length+Tx.length);T3.set(M.T);T3.set(Tx,M.T.length);const ext=(a,v)=>{const b=new a.constructor(a.length+nt);b.set(a);if(v)b.fill(v,a.length);return b};
    M.tm=ext(M.tm,M.tm[t0]);M.tp=ext(M.tp,M.tp[t0]);M.del=ext(M.del,0);if(M.vis)M.vis=ext(M.vis,0);M.T=T3;filled++;tris+=nt}
  adj=null;computeCen();if(three.mesh){three.grp.remove(three.mesh);three.mesh.geometry.dispose();three.mesh=null}rebuildMesh();
  msg(filled?'Zalepeno děr: '+filled+' (+'+tris+' trojúhelníků). Velké otvory (podvozek, okna bez skla) se nechávají.':'Žádné malé díry nenalezeny'+(loops.length?' (jen velké otvory – ty se nelepí)':'')+'.',7000)}
// odstranit vadné plochy (nulová plocha) a drobné oddělené kousky (< 24 trojúhelníků a menší než 6 cm)
function cleanMesh(){if(!M.T)return;if(M.raw)return msg('Nejdřív převeď import do hry (záložka Kola).');snap();const T=M.T,P=M.P,n=M.del.length;let bad=0,small=0;
  for(let t=0;t<n;t++){if(M.del[t])continue;const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],wx=P[c]-P[a],wy=P[c+1]-P[a+1],wz=P[c+2]-P[a+2];
    const ar=Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx);if(ar<1e-9){M.del[t]=1;bad++}}
  // souvislé kusy přes polohy vrcholů
  const K=new Map(),par=[];const kid=v=>{const k=pkey(P[v*3],P[v*3+1],P[v*3+2]);let i=K.get(k);if(i==null){i=par.length;par.push(i);K.set(k,i)}return i};
  const find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i};const tk=new Int32Array(n*3);
  for(let t=0;t<n;t++){if(M.del[t])continue;for(let j=0;j<3;j++)tk[t*3+j]=kid(T[t*3+j]);const r=find(tk[t*3]);for(let j=1;j<3;j++){const q=find(tk[t*3+j]);if(q!==r)par[q]=r}}
  const G=new Map();for(let t=0;t<n;t++){if(M.del[t])continue;const r=find(tk[t*3]);let g=G.get(r);if(!g)G.set(r,g={ts:[],mn:[1e9,1e9,1e9],mx:[-1e9,-1e9,-1e9]});g.ts.push(t);for(let c=0;c<3;c++){g.mn[c]=Math.min(g.mn[c],cen[t*3+c]);g.mx[c]=Math.max(g.mx[c],cen[t*3+c])}}
  for(const g of G.values()){if(g.ts.length>=24)continue;const d=Math.hypot(g.mx[0]-g.mn[0],g.mx[1]-g.mn[1],g.mx[2]-g.mn[2]);if(d>.06)continue;if(g.ts.some(t=>M.tp[t]))continue;for(const t of g.ts){M.del[t]=1;small++}}
  rebuildMesh();msg('Odstraněno: '+bad+' vadných plošek, '+small+' trojúhelníků drobných kousků.',6000)}
ED._t={M,st,get three(){return three},exhPlace,exhAuto,flameTest,lpApply,ppPlace,ppAdd,surfBrush,fillHoles,cleanMesh,weld,gameCfg:()=>gameCfg(),tab:k=>tab(k),setTool:t=>setTool(t),openUrl:(...a)=>openUrl(...a),testDrive:()=>testDrive(),bbox:()=>bbox(),encode:()=>encode()};   // pro testy
// ---------------------------------------------------------------- jízdní nastavení
const CFGF=[['mass','Hmotnost (kg)','n',600,4000,10],['power','Výkon (kW)','n',30,1200,5],['drive','Pohon','s',[['RWD','Zadní (RWD)'],['FWD','Přední (FWD)'],['AWD','4x4 (AWD)']]],['engine','Motor','s',[['front','Vpředu'],['mid','Uprostřed'],['rear','Vzadu']]],
  ['diff','Diferenciál','s',[['lsd','Samosvorný (LSD)'],['open','Otevřený'],['fixed','Pevný']]],['redline','Max. otáčky','n',3000,10000,100],['mu','Přilnavost pneu','n',.8,1.6,.01],['fs','Váha na přední nápravě','n',.3,.7,.01],['cdA','Odpor vzduchu (cdA)','n',.3,1.4,.01],
  ['sag','Měkkost pérování','n',.03,.25,.01],['roll','Náklon v zatáčce','n',1,9,.1],['dforce','Přítlak (aero)','n',0,2,.05],['snd','Zvuk motoru','s',[['','Podle výkonu'],['i6race','Řadový 6válec'],['r5turbo','5válec turbo'],['v8big','V8 velký'],['v8flat','V8 ploché'],['v10lfa','V10'],['zondar','V12'],['v16w','W16']]],['pops','Střely z výfuku','b']];
function cfgForm(){const B=$('edCfg');B.innerHTML='';if(!M.cfg){B.innerHTML='<div class="note">Nejdřív otevři auto.</div>';return}
  for(const[k,lab,t,a,b,s]of CFGF){const r=document.createElement('div');r.className='row';const l=document.createElement('label');l.textContent=lab;r.appendChild(l);let e;
    if(t==='s'){e=document.createElement('select');for(const[v,n]of a){const o=document.createElement('option');o.value=v;o.textContent=n;e.appendChild(o)}e.value=M.cfg[k]==null?'':M.cfg[k];e.onchange=()=>{if(e.value==='')delete M.cfg[k];else M.cfg[k]=e.value;M.dirty=true}}
    else if(t==='b'){e=document.createElement('input');e.type='checkbox';e.checked=!!M.cfg[k];e.onchange=()=>{M.cfg[k]=e.checked;M.dirty=true}}
    else{e=document.createElement('input');e.type='number';e.min=a;e.max=b;e.step=s;e.style.width='90px';e.value=M.cfg[k]!=null?M.cfg[k]:'';e.onchange=()=>{const v=+e.value;if(isFinite(v)){M.cfg[k]=Math.max(a,Math.min(b,v));e.value=M.cfg[k];M.dirty=true}}}
    r.appendChild(e);B.appendChild(r)}
  const n=document.createElement('div');n.className='note';n.textContent='Délka se bere z modelu ('+(M.cfg.L||'?')+' m). Ruční brzda drží zadní kola, pohon a výkon se projeví hned ve zkušební jízdě.';B.appendChild(n)}

// ---------------------------------------------------------------- kódování do formátu hry (OKM1)
function encode(){const n=M.del.length,parts=[];const groups=[[],[],[],[],[]];for(let t=0;t<n;t++)if(!M.del[t])groups[M.tp[t]].push(t);
  if(groups.slice(1).some(g=>!g.length))throw new Error('chybí vyříznutá kola (záložka Kola)');
  const usedMats=[...new Set(groups.flat().map(t=>M.mats[M.tm[t]]))],mIdx=new Map(usedMats.map((m,i)=>[m,i]));
  // díly, karoserie případně rozdělená po 65 000 vrcholech (16bitové indexy)
  const list=[];for(let k=0;k<5;k++){let g=groups[k];if(!k&&M.vis){const vis=g.filter(t=>M.vis[t]);if(vis.length){g=g.filter(t=>!M.vis[t]);list.push(['v_cabin',vis])}}
    let cur=[],vs=new Set(),part=0;for(const t of g){let add=0;for(let j=0;j<3;j++)if(!vs.has(M.T[t*3+j]))add++;if(vs.size+add>65000){list.push([k?PARTS[k]:(part?'body_'+(part+1):'body'),cur]);cur=[];vs=new Set();part++}cur.push(t);for(let j=0;j<3;j++)vs.add(M.T[t*3+j])}
    if(cur.length)list.push([k?PARTS[k]:(part?'body_'+(part+1):'body'),cur])}
  const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(const[,g]of list)for(const t of g)for(let j=0;j<3;j++){const v=M.T[t*3+j]*3;for(let c=0;c<3;c++){mn[c]=Math.min(mn[c],M.P[v+c]);mx[c]=Math.max(mx[c],M.P[v+c])}}
  const s=Math.max(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])/65535;const chunks=[];let off=0;const add=(u8,al)=>{const pad=(al-off%al)%al;if(pad){chunks.push(new Uint8Array(pad));off+=pad}const st=off;chunks.push(u8);off+=u8.length;return st};
  const pb=paintBase(),hdr={name:M.name,L:M.cfg.L,o:mn,s,paint:pb.map(x=>Math.round(x*255)),mats:usedMats.map(m=>({name:m,kd:KD[m]||[.6,.6,.6]})),parts:[]};
  for(const[name,g]of list){const vm=new Map(),V=[],C=[];const F=new Uint16Array(g.length*3),Mt=new Uint8Array(g.length);g.forEach((t,i)=>{for(let j=0;j<3;j++){const v=M.T[t*3+j];let q=vm.get(v);if(q==null){q=V.length/3;vm.set(v,q);V.push(M.P[v*3],M.P[v*3+1],M.P[v*3+2]);C.push(M.C[v*3],M.C[v*3+1],M.C[v*3+2])}F[i*3+j]=q}Mt[i]=mIdx.get(M.mats[M.tm[t]])});
    const nv=V.length/3,q=new Uint16Array(nv*3);for(let i=0;i<nv*3;i++)q[i]=Math.max(0,Math.min(65535,Math.round((V[i]-mn[i%3])/s)));const cb=new Uint8Array(nv*3);for(let i=0;i<nv*3;i++)cb[i]=Math.max(0,Math.min(255,Math.round(C[i]*255)));
    const e={name,nv,nt:g.length};e.V=add(new Uint8Array(q.buffer),4);e.B=add(new Uint8Array(nv).fill(204),1);e.F=add(new Uint8Array(F.buffer),4);e.M=add(Mt,1);e.C=add(cb,1);hdr.parts.push(e)}
  let js=JSON.stringify(hdr);const te=new TextEncoder();while((8+te.encode(js).length)%4)js+=' ';const jb=te.encode(js),buf=new Uint8Array(8+jb.length+off);buf.set([79,75,77,49]);new DataView(buf.buffer).setUint32(4,jb.length,true);buf.set(jb,8);let o=8+jb.length;for(const c of chunks){buf.set(c,o);o+=c.length}
  return buf}
function b64(u8){let s='';const CH=0x8000;for(let i=0;i<u8.length;i+=CH)s+=String.fromCharCode.apply(null,u8.subarray(i,i+CH));return btoa(s)}
function gameCfg(){const c=Object.assign({},M.cfg);const B=bbox();c.L=Math.round((B.max[0]-B.min[0])*100)/100;
  if(M.exh&&M.exh.length){const zc=(B.min[2]+B.max[2])/2,r=x=>Math.round(x*1000)/1000;c.exh=M.exh.map(e=>[r(e.p[0]-B.min[0]),r(e.p[1]-B.min[1]),r(e.p[2]-zc),r(e.d[0]),r(e.d[1]),r(e.d[2])])}else delete c.exh;if(!c.lx)delete c.lx;if(!c.idle)c.idle=850;if(c.vmax==null)delete c.vmax;return c}

// ---------------------------------------------------------------- zkušební jízda a uložení
let testIdx=-1;
async function testDrive(){if(!(await ready('jízdou')))return;busy('Stavím auto…');await tick();
  try{const buf=encode(),d=decodeModel(buf.buffer),cfg=gameCfg();cfg.name=M.name+' (zkouška)';
    const v={name:cfg.name,src:{mesh:d.mesh,mtlObj:d.mtl,tex:{}},cfg,edTest:true};
    if(testIdx>=0&&GAR.list[testIdx]&&GAR.list[testIdx].edTest)GAR.list[testIdx]=v;else{GAR.list.push(v);testIdx=GAR.list.length-1}
    // hra: přeskoč přihlašovací obrazovku i menu
    try{if(window.LG){if(LG.open)LG.hide();if(!LG.role&&LG.cb)LG.cb('guest')}}catch(e){}
    ED.open=false;$('ed').classList.add('off');$('edBack').classList.add('on');busy('');
    try{if(window.MENU&&MENU.open)MENU.hide()}catch(e){}
    selectVehicle(testIdx,false);setTimeout(()=>{try{if(window.MENU&&MENU.open)MENU.hide()}catch(e){};if(typeof toast==='function')toast('Zkušební jízda – zpět do editoru tlačítkem vlevo nahoře')},900)}
  catch(e){console.error(e);fail('Auto se nepodařilo postavit: '+(e.message||e))}}
function backToEditor(){ED.open=true;$('ed').classList.remove('off');$('edBack').classList.remove('on');try{paused=true;focusUI=true}catch(e){}}
function authH(){const h={};try{const a=JSON.parse(localStorage.getItem('hof.auth.v1')||'null');if(a&&a.token)h['x-hof-auth']=a.slug+':'+a.token}catch(e){}const k=adminKey();if(k)h['x-hof-admin']=k;return h}
// admin klíč (ADMIN_KEY na serveru): admin smí přepsat a smazat jakékoli komunitní auto a nemá limit 5 aut
function adminKey(){try{return localStorage.getItem('hof.adminkey')||''}catch(e){return''}}
async function adminLogin(){const k=prompt(ED.admin?'Admin klíč (prázdné = odhlásit admina):':'Zadej admin klíč:',ED.admin?adminKey():'');if(k==null)return;
  try{if(!k.trim()){localStorage.removeItem('hof.adminkey');ED.admin=false;return lock()}localStorage.setItem('hof.adminkey',k.trim())}catch(e){}
  await checkAdmin(true)}
async function checkAdmin(say){if(!adminKey()){ED.admin=false;return}try{const r=await fetch('/api/admin',{headers:authH(),cache:'no-store'});const j=await r.json();ED.admin=!!j.admin;
  if(!ED.admin){try{localStorage.removeItem('hof.adminkey')}catch(e){}if(say)msg('Špatný admin klíč')}else if(say)msg('Přihlášen jako admin 👑')}catch(e){ED.admin=false}who();listComm()}
// editor je jen pro admina: bez platného admin klíče zamykací obrazovka (server stejně uložení bez klíče odmítne)
function lock(err){let l=$('edLock');if(!l){l=document.createElement('div');l.id='edLock';document.body.appendChild(l)}
  l.innerHTML='<div class="bx"><h2>🔒 Editor aut</h2><p>Editor je jen pro admina. Zadej admin klíč.</p><input id="edLK" type="password" autocomplete="current-password" placeholder="Admin klíč"><div class="err" id="edLE"></div><button id="edLO">Odemknout</button><button class="sec" id="edLX">◀ Zpět do hry</button></div>';
  if(err)$('edLE').textContent=err;
  const go=async()=>{const k=$('edLK').value.trim();if(!k)return;$('edLO').disabled=true;$('edLE').textContent='Ověřuji…';try{localStorage.setItem('hof.adminkey',k)}catch(e){}
    await checkAdmin(false);if(ED.admin)unlock();else{$('edLO').disabled=false;$('edLE').textContent='Špatný klíč'}};
  $('edLO').onclick=go;$('edLK').onkeydown=e=>{if(e.key==='Enter')go()};$('edLX').onclick=()=>{location.href='/'};setTimeout(()=>{try{$('edLK').focus()}catch(e){}},50)}
function unlock(){const l=$('edLock');if(l)l.remove();ED.open=true;listBuilt();listComm();who();msg('Přihlášen jako admin 👑',2500)}
function who(){const e=$('edWho');if(!e)return;e.innerHTML='';const b=document.createElement('button');b.textContent='👑';b.title='Admin – změnit klíč / odhlásit';b.onclick=adminLogin;e.appendChild(b)}
// před uložením / jízdou: nepřevedený import se převede sám, chybějící kola se vysvětlí
async function ready(what){if(!M.T){msg('Nejdřív otevři auto nebo nahraj model (záložka Otevřít).',8000);tab('open');return false}
  if(M.raw){if(M.wheels.filter(Boolean).length<4){tab('wheels');msg('Před '+what+' vyznač 4 kola: vyber kolo, klikni do středu kola na modelu, pak „Vyříznout kola“.',12000);return false}
    cutWheels();await convert();if(M.raw)return false}
  const cnt=[1,2,3,4].map(k=>{let c=0;for(let t=0;t<M.tp.length;t++)if(!M.del[t]&&M.tp[t]===k)c++;return c});
  if(cnt.some(c=>!c)){if(M.wheels.filter(Boolean).length===4){cutWheels();if(![1,2,3,4].every(k=>M.tp.some((p,t)=>p===k&&!M.del[t]))){tab('wheels');msg('Ve válcích kol nejsou žádné plochy – zvětši poloměr / šířku kol a dej „Vyříznout kola“.',12000);return false}}
    else{tab('wheels');msg('Auto nemá vyříznutá 4 kola (chybí: '+cnt.map((c,i)=>c?null:PSHORT[i+1]).filter(Boolean).join(', ')+'). Vyznač je v záložce Kola a dej „Vyříznout kola“.',12000);return false}}
  return true}
function fail(t){busy('');msg(t,20000);try{alert(t)}catch(e){}}
async function save(){if(!(await ready('uložením')))return;const a=window.HOFAUTH&&HOFAUTH.get();if((!a||a.offline)&&!ED.admin){msg('Pro uložení se přihlas přezdívkou (vpravo nahoře – přezdívka, případně PIN, tlačítko Přihlásit).',15000);try{$('edLN').focus()}catch(e){}return}
  if(!M.name||M.name.length<2)return msg('Zadej název auta (vlevo nahoře)');
  busy('Ukládám…');await tick();
  try{const buf=encode();if(buf.length*4/3>15.8e6)throw new Error('model je moc velký ('+(buf.length/1e6).toFixed(1)+' MB, max 11 MB) – při převodu zvol menší počet trojúhelníků');
    let ovr=null,cid=M.commId;
    if(M.builtin&&ED.admin){busy('');const yes=confirm('Uložit úpravu přímo do auta „'+M.builtin+'“ ve hře? Změní se všem hráčům.\n\nOK = nahradit auto ve hře\nZrušit = uložit jako novou komunitní kopii');busy('Ukládám…');if(yes){ovr=M.builtin;cid=OVR[ovr]?OVR[ovr].id:null}else cid=null}
    const body=JSON.stringify({name:M.name,cfg:gameCfg(),model:b64(buf),base:M.base,override:ovr});
    const r=await fetch('/api/cars'+(cid?'/'+cid:''),{method:'PUT',headers:Object.assign({'content-type':'application/json'},authH()),body});const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.msg||('HTTP '+r.status));M.commId=j.id;M.dirty=false;busy('');if(j.override){M.builtin=j.override;msg('Uloženo do hry: auto „'+j.override+'“ má teď tvoji úpravu (u všech hráčů po obnovení stránky).',8000)}else{if(M.builtin){M.builtin=null}msg('Uloženo! „'+j.name+'“ je ve hře v kategorii Komunitní auta.'+(M.base&&!ED.admin?' (Vestavěné auto může přímo přepsat jen admin.)':''),8000)}listComm();if(typeof loadCommunityCars==='function')loadCommunityCars(true)}
  catch(e){console.error(e);fail('Uložení se nepovedlo: '+(e.message||e))}}

// ---------------------------------------------------------------- pracovní vlákno: svaření vrcholů a zjednodušení (QEM)
let W=null,wid=0;const wcb=new Map();
function worker(op,d,tr){if(!W){W=new Worker(URL.createObjectURL(new Blob(['('+WORKER.toString()+')()'],{type:'text/javascript'})));W.onmessage=e=>{const c=wcb.get(e.data.id);if(!c)return;if(e.data.prog!=null){if(st.busy)$('edBusyT').textContent=$('edBusyT').textContent.replace(/ \d+ %$/,'')+' '+Math.round(e.data.prog*100)+' %';return}wcb.delete(e.data.id);e.data.err?c.no(new Error(e.data.err)):c.ok(e.data.r)};W.onerror=e=>{for(const c of wcb.values())c.no(new Error(e.message||'worker'));wcb.clear();W=null}}
  const id=++wid;return new Promise((ok,no)=>{wcb.set(id,{ok,no});W.postMessage({id,op,d},tr||[])})}
function WORKER(){
  onmessage=e=>{const{id,op,d}=e.data;try{const prog=p=>postMessage({id,prog:p});let r;if(op==='weld')r=weld(d);else if(op==='simplify')r=simplify(d,prog);
      const tr=[];for(const k in r)if(r[k]&&r[k].buffer)tr.push(r[k].buffer);postMessage({id,r},tr)}catch(er){postMessage({id,err:String(er&&er.message||er)})}};
  // svaření: vrcholy ve stejné buňce mřížky = jeden vrchol (barva = průměr), degenerované a zdvojené trojúhelníky pryč
  function weld({P,C,T,A,cell}){const n=P.length/3,map=new Map(),id=new Int32Array(n),NP=[],NC=[],cnt=[];
    for(let i=0;i<n;i++){const k=Math.floor(P[i*3]/cell)+'_'+Math.floor(P[i*3+1]/cell)+'_'+Math.floor(P[i*3+2]/cell);let q=map.get(k);if(q==null){q=cnt.length;map.set(k,q);NP.push(0,0,0);NC.push(0,0,0);cnt.push(0)}id[i]=q;for(let j=0;j<3;j++){NP[q*3+j]+=P[i*3+j];NC[q*3+j]+=C[i*3+j]}cnt[q]++}
    const m=cnt.length,OP=new Float32Array(m*3),OC=new Float32Array(m*3);for(let q=0;q<m;q++)for(let j=0;j<3;j++){OP[q*3+j]=NP[q*3+j]/cnt[q];OC[q*3+j]=NC[q*3+j]/cnt[q]}
    const nt=T.length/3,OT=new Uint32Array(nt*3),OA=new Int32Array(nt),seen=new Set();let o=0;
    for(let t=0;t<nt;t++){const a=id[T[t*3]],b=id[T[t*3+1]],c=id[T[t*3+2]];if(a===b||b===c||a===c)continue;const s=[a,b,c].sort((x,y)=>x-y).join(',');if(seen.has(s))continue;seen.add(s);OT[o*3]=a;OT[o*3+1]=b;OT[o*3+2]=c;OA[o]=A[t];o++}
    return{P:OP,C:OC,T:OT.slice(0,o*3),A:OA.slice(0,o)}}
  // QEM (Garland–Heckbert, iterativní práh); A = atribut trojúhelníku (putuje s ním), vmap = původní index vrcholu
  function simplify({P,T,A,target},prog){const nv=P.length/3;let nt=T.length/3;const vp=new Float64Array(P),vq=new Float64Array(nv*10),vts=new Int32Array(nv),vtc=new Int32Array(nv),vb=new Uint8Array(nv);
    let tv=new Int32Array(T),te=new Float64Array(nt*4),tdel=new Uint8Array(nt),tdirty=new Uint8Array(nt),tn=new Float64Array(nt*3),ta=new Int32Array(A);
    let rid=new Int32Array(nt*6),rtv=new Int32Array(nt*6),rn=0;
    const pushR=(t,v)=>{if(rn>=rid.length){const a=new Int32Array(rid.length*2);a.set(rid);rid=a;const b=new Int32Array(rtv.length*2);b.set(rtv);rtv=b}rid[rn]=t;rtv[rn]=v;rn++};
    const q=new Float64Array(10);
    const vErr=(Q,o,x,y,z)=>Q[o]*x*x+2*Q[o+1]*x*y+2*Q[o+2]*x*z+2*Q[o+3]*x+Q[o+4]*y*y+2*Q[o+5]*y*z+2*Q[o+6]*y+Q[o+7]*z*z+2*Q[o+8]*z+Q[o+9];
    const det=(a11,a12,a13,a21,a22,a23,a31,a32,a33)=>q[a11]*q[a22]*q[a33]+q[a13]*q[a21]*q[a32]+q[a12]*q[a23]*q[a31]-q[a13]*q[a22]*q[a31]-q[a11]*q[a23]*q[a32]-q[a12]*q[a21]*q[a33];
    const R=[0,0,0];
    function calcErr(a,b){for(let i=0;i<10;i++)q[i]=vq[a*10+i]+vq[b*10+i];const bd=vb[a]&vb[b];const d=det(0,1,2,1,4,5,2,5,7);let e;
      if(d!==0&&!bd){R[0]=-1/d*det(1,2,3,4,5,6,5,7,8);R[1]=1/d*det(0,2,3,1,5,6,2,7,8);R[2]=-1/d*det(0,1,3,1,4,6,2,5,8);e=vErr(q,0,R[0],R[1],R[2])}
      else{const x1=vp[a*3],y1=vp[a*3+1],z1=vp[a*3+2],x2=vp[b*3],y2=vp[b*3+1],z2=vp[b*3+2],x3=(x1+x2)/2,y3=(y1+y2)/2,z3=(z1+z2)/2;const e1=vErr(q,0,x1,y1,z1),e2=vErr(q,0,x2,y2,z2),e3=vErr(q,0,x3,y3,z3);e=Math.min(e1,e2,e3);
        if(e1===e){R[0]=x1;R[1]=y1;R[2]=z1}else if(e2===e){R[0]=x2;R[1]=y2;R[2]=z2}else{R[0]=x3;R[1]=y3;R[2]=z3}}return e}
    function triErr(t){let p0,p1,p2;te[t*4]=calcErr(tv[t*3],tv[t*3+1]);te[t*4+1]=calcErr(tv[t*3+1],tv[t*3+2]);te[t*4+2]=calcErr(tv[t*3+2],tv[t*3]);te[t*4+3]=Math.min(te[t*4],te[t*4+1],te[t*4+2])}
    function compact(){let d=0;for(let t=0;t<nt;t++){if(tdel[t])continue;if(d!==t){tv[d*3]=tv[t*3];tv[d*3+1]=tv[t*3+1];tv[d*3+2]=tv[t*3+2];for(let k=0;k<4;k++)te[d*4+k]=te[t*4+k];tdirty[d]=tdirty[t];tn[d*3]=tn[t*3];tn[d*3+1]=tn[t*3+1];tn[d*3+2]=tn[t*3+2];ta[d]=ta[t]}tdel[d]=0;d++}nt=d}
    function updMesh(it){if(it>0)compact();vts.fill(0);vtc.fill(0);for(let t=0;t<nt;t++)for(let j=0;j<3;j++)vtc[tv[t*3+j]]++;let s=0;for(let v=0;v<nv;v++){vts[v]=s;s+=vtc[v];vtc[v]=0}
      if(rid.length<nt*3){rid=new Int32Array(nt*6);rtv=new Int32Array(nt*6)}rn=nt*3;for(let t=0;t<nt;t++)for(let j=0;j<3;j++){const v=tv[t*3+j],k=vts[v]+vtc[v];rid[k]=t;rtv[k]=j;vtc[v]++}
      if(it===0){// okrajové vrcholy (hrana jen v jednom trojúhelníku)
        const cnt=new Map();for(let v=0;v<nv;v++){cnt.clear();for(let k=vts[v];k<vts[v]+vtc[v];k++){const t=rid[k];for(let j=0;j<3;j++){const u=tv[t*3+j];cnt.set(u,(cnt.get(u)||0)+1)}}for(const[u,c]of cnt)if(c===1)vb[u]=1}
        vq.fill(0);for(let t=0;t<nt;t++){const a=tv[t*3]*3,b=tv[t*3+1]*3,c=tv[t*3+2]*3;let ux=vp[b]-vp[a],uy=vp[b+1]-vp[a+1],uz=vp[b+2]-vp[a+2],wx=vp[c]-vp[a],wy=vp[c+1]-vp[a+1],wz=vp[c+2]-vp[a+2];let nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;tn[t*3]=nx;tn[t*3+1]=ny;tn[t*3+2]=nz;
          const dd=-(nx*vp[a]+ny*vp[a+1]+nz*vp[a+2]),m=[nx*nx,nx*ny,nx*nz,nx*dd,ny*ny,ny*nz,ny*dd,nz*nz,nz*dd,dd*dd];for(let j=0;j<3;j++){const o=tv[t*3+j]*10;for(let i=0;i<10;i++)vq[o+i]+=m[i]}}
        for(let t=0;t<nt;t++)triErr(t)}}
    const del0=[],del1=[];
    function flipped(x,y,z,i0,i1,v0,del){for(let k=0;k<vtc[v0];k++){const r=vts[v0]+k,t=rid[r];if(tdel[t])continue;const s=rtv[r],id1=tv[t*3+(s+1)%3],id2=tv[t*3+(s+2)%3];if(id1===i1||id2===i1){del[k]=1;continue}
        let ax=vp[id1*3]-x,ay=vp[id1*3+1]-y,az=vp[id1*3+2]-z,bx=vp[id2*3]-x,by=vp[id2*3+1]-y,bz=vp[id2*3+2]-z;const la=Math.hypot(ax,ay,az)||1,lb=Math.hypot(bx,by,bz)||1;ax/=la;ay/=la;az/=la;bx/=lb;by/=lb;bz/=lb;
        if(Math.abs(ax*bx+ay*by+az*bz)>.999)return true;let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const ln=Math.hypot(nx,ny,nz)||1;del[k]=0;if((nx*tn[t*3]+ny*tn[t*3+1]+nz*tn[t*3+2])/ln<.2)return true}return false}
    let dc=0;
    function updTris(i0,v,del){for(let k=0;k<vtc[v];k++){const r=vts[v]+k,t=rid[r];if(tdel[t])continue;if(del[k]){tdel[t]=1;dc++;continue}tv[t*3+rtv[r]]=i0;tdirty[t]=1;triErr(t);pushR(t,rtv[r])}}
    const nt0=nt;
    for(let it=0;it<500;it++){if(nt0-dc<=target)break;if(it%5===0){updMesh(it);if(it%10===0)prog(Math.min(.99,(nt0-nt)/Math.max(1,nt0-target)))}tdirty.fill(0,0,nt);const th=1e-9*Math.pow(it+3,7);
      for(let t=0;t<nt;t++){if(te[t*4+3]>th||tdel[t]||tdirty[t])continue;for(let j=0;j<3;j++){if(te[t*4+j]>=th)continue;const i0=tv[t*3+j],i1=tv[t*3+(j+1)%3];if(vb[i0]!==vb[i1])continue;calcErr(i0,i1);const x=R[0],y=R[1],z=R[2];
          del0.length=vtc[i0];del1.length=vtc[i1];if(flipped(x,y,z,i0,i1,i0,del0))continue;if(flipped(x,y,z,i1,i0,i1,del1))continue;vp[i0*3]=x;vp[i0*3+1]=y;vp[i0*3+2]=z;for(let i=0;i<10;i++)vq[i0*10+i]+=vq[i1*10+i];
          const ts=rn;updTris(i0,i0,del0);updTris(i0,i1,del1);const tc=rn-ts;if(tc<=vtc[i0]){for(let k=0;k<tc;k++){rid[vts[i0]+k]=rid[ts+k];rtv[vts[i0]+k]=rtv[ts+k]}}else vts[i0]=ts;vtc[i0]=tc;break}
        if(nt0-dc<=target)break}}
    compact();const map=new Int32Array(nv).fill(-1),vmap=[],OP=[];let m=0;const OT=new Uint32Array(nt*3);for(let t=0;t<nt;t++)for(let j=0;j<3;j++){const v=tv[t*3+j];if(map[v]<0){map[v]=m++;vmap.push(v);OP.push(vp[v*3],vp[v*3+1],vp[v*3+2])}OT[t*3+j]=map[v]}
    return{P:new Float32Array(OP),T:OT,A:ta.slice(0,nt),vmap:new Int32Array(vmap)}}
}

// ---------------------------------------------------------------- start
function start(){ui();initView();if(!adminKey())lock();else{lock('');$('edLE').textContent='Ověřuji klíč…';checkAdmin(false).then(()=>{if(ED.admin)unlock();else lock(navigator.onLine===false?'Jsi offline':'Klíč už neplatí – zadej ho znovu')})}if(TOUCH)three.rd.setPixelRatio(Math.min(1.5,devicePixelRatio||1));try{paused=true;focusUI=true}catch(e){}
  // přihlašovací obrazovka hry v editoru nepřekáží (editor je nad ní); jméno pro uložení řeší editor sám
  setInterval(()=>{if(ED.open){try{paused=true;focusUI=true}catch(e){}}},1000)}
ED._v=()=>three;ED._M=M;ED._st=st;ED.autoWheels=autoWheels;ED.encode=encode;ED.openUrl=openUrl;ED.importFiles=importFiles;ED.worker=worker;ED.cutWheels=cutWheels;ED.convert=convert;ED.testDrive=testDrive;ED.placeWheel=placeWheel;ED.shapeOp=shapeOp;
if(document.readyState==='complete')start();else window.addEventListener('load',start);
})();
