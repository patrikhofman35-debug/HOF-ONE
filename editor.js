// HOF-ONE – editor modelů aut (www.hof-one.com/editor)
// Běží uvnitř hry (index.html) – sdílí THREE, materiály (makeMat), dekodér modelů (decodeModel), fyziku (buildVehicle) a přihlášení přezdívkou.
// Postup: Otevřít (auto ze hry / komunitní / soubor .fbx .glb .gltf .obj .zip) → Tvar (otočení, délka) → Kola (vyznačit válce, vyříznout)
//         → (u importu) Převést do hry (zjednodušení QEM po dílech) → Materiály / Barvy → Jízda → Vyzkoušet / Uložit do hry.
(function(){
'use strict';
if(!/^\/editor\/?$/.test(location.pathname))return;
const $=id=>document.getElementById(id);
const MN=['paint','glass','tire','rim_alloy','headlight','taillight','plastic_black','carbon_fiber','interior_cabin','amber_lens','trim_grey','metal_exhaust','reverse_light'];
const MNAME={glass_layer:'Sklo – vrstva',mirror:'Zrcátko',paint:'Lak',glass:'Sklo',tire:'Pneumatika',rim_alloy:'Disk kola',headlight:'Přední světlo',taillight:'Zadní světlo',plastic_black:'Černý plast',carbon_fiber:'Karbon',interior_cabin:'Interiér',amber_lens:'Blinkr (oranžový)',trim_grey:'Chrom / lišty',metal_exhaust:'Výfuk (kov)',reverse_light:'Couvací světlo'};
const KD={paint:[.7,.7,.7],glass:[.05,.07,.09],tire:[.05,.05,.05],rim_alloy:[.75,.77,.8],headlight:[.9,.92,.95],taillight:[.6,.05,.06],plastic_black:[.045,.045,.05],carbon_fiber:[.06,.06,.068],interior_cabin:[.17,.16,.15],amber_lens:[.95,.5,.04],trim_grey:[.3,.3,.32],metal_exhaust:[.6,.6,.62],reverse_light:[.92,.93,.95]};
const MAPC={glass_layer:0x1f6fd6,mirror:0xf4f4ff,paint:0xd04050,glass:0x3aa0ff,tire:0x222222,rim_alloy:0xc8c8c8,headlight:0xffff66,taillight:0xff00cc,plastic_black:0x555555,carbon_fiber:0x7a5cff,interior_cabin:0xb08850,amber_lens:0xff9900,trim_grey:0xe0e0e0,metal_exhaust:0x40d0a0,reverse_light:0x66ffee};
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
const st={wsym:true,selSub:false,selSym:true,xsym:true,ksym:true,subLen:2,seamStop:true,isoGap:2,isoR:5,isoFlip:false,fpStr:50,fpAng:35,fpMat:true,fpKeep:true,lp:'off',prim:'box',pp:null,sstr:.4,inv:false,exhDir:'auto',exhSym:true,psym:true,hl:true,tool:'orbit',mat:'glass',color:'#d01020',radius:.08,tol:.12,strength:1,mirror:true,view:'real',wheelSel:0,busy:false};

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
#edOlDraw{display:none;margin-top:6px;padding:6px 8px;border:1px solid #2a3542;border-radius:8px}#edOlDraw.on{display:block}#edOlRows{display:none}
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
  <div id="edFitBox"><h4>Kola ve hře – rozměry a detail</h4><div class="note">Rozměry kol, se kterými auto jezdí ve hře (fyzika i vzhled) – platí pro všechna 4 kola. Disk z modelu se zvětší nebo zmenší, pneumatiku hra postaví podle profilu. V náhledu je nová velikost zeleně (obrys disku je odhad). Výsledek uvidíš přes ▶ Vyzkoušet jízdu.</div>
   <div class="row"><label>Průměr kola</label><input type="range" id="edFd" min="80" max="125" step="1"><output id="edFdo"></output></div>
   <div class="row"><label>Šířka kola</label><input type="range" id="edFw" min="70" max="140" step="1"><output id="edFwo"></output></div>
   <div class="row"><label>Profil pneu (výška boku)</label><input type="range" id="edFp" min="50" max="180" step="1"><output id="edFpo"></output></div>
   <div class="row"><label>Posun ven / dovnitř (cm)</label><input type="range" id="edFo" min="-6" max="10" step="0.5"><output id="edFoo"></output></div>
   <div class="row"><label><input type="checkbox" id="edFbr"> brzdový kotouč a třmen (u kol, která je v modelu nemají)</label></div>
   <div class="row"><label>Barva třmenu</label><input type="color" id="edFbc" value="#c4161c"></div>
   <div class="row"><label><input type="checkbox" id="edFsm"> vyhladit disk (zakulatí fazetky, ostré hrany nechá)</label></div>
   <div class="row"><button id="edFreset">Výchozí rozměry a detail</button></div></div>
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
  <div class="row"><label><input type="checkbox" id="edSeam2" checked> kbelík se zastaví na řezu (nůž je v záložce Modelování)</label></div>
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
  <div id="edOlDraw"><div class="note">Vlastní obrys: vyber rovinu a klikej body obrysu (Enter nebo klik na první bod = hotovo). Díl se vytáhne do tloušťky a přichytí na povrch auta.</div>
   <div class="row"><span class="seg"><button data-olp="side">Z boku</button><button data-olp="top">Shora</button><button data-olp="front">Zepředu</button></span><label style="min-width:0"><input type="checkbox" id="edOlSm"> hladký obrys</label></div>
   <div class="row"><button class="pri edPtsGo" id="edOgo">✓ Hotovo</button><button class="edPtsBk" id="edObk">↶ Bod</button><button class="edPtsBk" id="edOno">✕ Zrušit</button></div></div>
  <div class="row"><label>Materiál</label><select id="edPMat"></select><input type="color" id="edPCol" value="#202226"></div>
  <div id="edPrimRows"><div class="row"><label>Délka (cm)</label><input type="range" id="edPL" min="2" max="320" step="1"><output id="edPLo"></output></div>
  <div class="row"><label>Šířka (cm)</label><input type="range" id="edPW" min="2" max="250" step="1"><output id="edPWo"></output></div>
  <div class="row"><label>Výška (cm)</label><input type="range" id="edPH" min="1" max="120" step="1"><output id="edPHo"></output></div>
  <div class="row"><label>Otočení (°)</label><input type="range" id="edPY" min="-180" max="180" step="1"><output id="edPYo"></output></div>
  <div class="row"><label>Náklon (°)</label><input type="range" id="edPP" min="-60" max="60" step="1"><output id="edPPo"></output></div>
  <div class="row"><label>Posun nahoru (cm)</label><input type="range" id="edPO" min="-40" max="40" step="1"><output id="edPOo"></output></div>
  <div class="row"><label>Zaoblení hran (cm)</label><input type="range" id="edPR" min="0" max="10" step="0.1"><output id="edPRo"></output></div>
  <div class="row"><label>Ohnutí (°)</label><input type="range" id="edPBe" min="-180" max="180" step="1"><output id="edPBeo"></output><select id="edPBd"><option value="v">nahoru / dolů</option><option value="h">do strany</option></select></div>
  <div class="row"><label>Zúžení (%)</label><input type="range" id="edPTa" min="0" max="90" step="1"><output id="edPTao"></output></div>
  <div class="row"><label>Zkosení (°)</label><input type="range" id="edPSh" min="-60" max="60" step="1"><output id="edPSho"></output></div></div>
  <div id="edOlRows"><div class="row"><label>Tloušťka (cm)</label><input type="range" id="edOT" min="0.2" max="40" step="0.1"><output id="edOTo"></output></div>
  <div class="row"><label>Poloha (cm)</label><input type="range" id="edOP" min="-300" max="500" step="0.5"><output id="edOPo"></output></div>
  <div class="row"><label>Zaoblení (cm)</label><input type="range" id="edOR" min="0" max="5" step="0.1"><output id="edORo"></output></div>
  <div class="row"><label><input type="checkbox" id="edOSm"> hladký obrys</label></div></div>
  <div class="row"><label><input type="checkbox" id="edPSym" checked> zrcadlit na druhou stranu</label></div>
  <div class="row"><button id="edPAdd" class="pri">Vložit do modelu</button><button id="edPCancel">Zrušit</button></div>
  <h4>Oprava povrchu</h4><div class="note">Štětce vyhladí hrbolatý nebo zubatý povrch, případně ho vytáhnou / zatlačí. Tlačítka opraví celý model najednou (Ctrl+Z vrátí).</div>
  <div class="grid"><button data-tool="smooth">〰 Vyhladit štětcem</button><button data-tool="inflate">⬆ Vytáhnout / zatlačit</button><button id="edHoles">🩹 Zalepit díry</button><button id="edClean">🧹 Odstranit drobné kusy</button><button id="edWeld">🔗 Spojit rozpojené hrany</button><button id="edFlat">▭ Vyrovnat plochu štětcem</button></div>
  <div class="row"><label>Velikost štětce</label><input type="range" class="edRad" min="1" max="60" step="1"><output class="edRadO"></output></div>
  <div class="row"><label>Síla</label><input type="range" id="edSStr" min="5" max="100" step="5"><output id="edSStrO"></output></div>
  <div class="row"><label><input type="checkbox" id="edInv"> zatlačit dovnitř (u Vytáhnout)</label></div></div>
<div class="edP" data-t="model"><h4>Výběr ploch</h4><div class="note">Vyber plochy štětcem, kliknutím celý kus nebo souvislou plochu jednoho materiálu. Vybrané plochy svítí oranžově.</div>
  <div class="grid"><button data-tool="sel">🖌 Vybírat štětcem</button><button data-tool="selpart">🧩 Vybrat kus</button><button data-tool="selmat">🎨 Plocha materiálu</button><button data-tool="move">✋ Táhnout výběr</button></div>
  <div class="row"><span class="seg"><button data-ss="0">＋ Přidávat</button><button data-ss="1">－ Odebírat</button></span><label style="min-width:0"><input type="checkbox" id="edSelSym" checked> souměrně</label></div>
  <div class="row"><label>Velikost štětce</label><input type="range" class="edRad" min="1" max="60" step="1"><output class="edRadO"></output></div>
  <div class="grid"><button data-so="all">Vybrat vše</button><button data-so="none">Zrušit výběr</button><button data-so="inv">Obrátit výběr</button><button data-so="mirror">Doplnit druhou stranu</button><button data-so="grow">Zvětšit výběr</button><button data-so="shrink">Zmenšit výběr</button></div>
  <div class="row"><label>Celý materiál</label><select id="edSelMat"></select><button data-so="mat">Vybrat</button></div>
  <div class="note" id="edSelInfo"></div>
  <h4>Posun, otočení, měřítko, ohnutí</h4><div class="note">Posuvníky mění výběr naživo, „Použít“ změnu potvrdí. Souměrně = druhá strana auta se upraví zrcadlově. Měkký okraj táhne s sebou i okolí výběru.</div>
  <div class="row"><label>Posun dopředu (cm)</label><input type="range" id="edXtx" min="-100" max="100" step="0.5"><output id="edXtxo"></output></div>
  <div class="row"><label>Posun nahoru (cm)</label><input type="range" id="edXty" min="-100" max="100" step="0.5"><output id="edXtyo"></output></div>
  <div class="row"><label>Posun do strany (cm)</label><input type="range" id="edXtz" min="-100" max="100" step="0.5"><output id="edXtzo"></output></div>
  <div class="row"><label>Otočení kolem délky (°)</label><input type="range" id="edXrx" min="-180" max="180" step="1"><output id="edXrxo"></output></div>
  <div class="row"><label>Otočení svisle (°)</label><input type="range" id="edXry" min="-180" max="180" step="1"><output id="edXryo"></output></div>
  <div class="row"><label>Naklonění (°)</label><input type="range" id="edXrz" min="-180" max="180" step="1"><output id="edXrzo"></output></div>
  <div class="row"><label>Měřítko (%)</label><input type="range" id="edXs" min="10" max="300" step="1"><output id="edXso"></output></div>
  <div class="row"><label>Měřítko délka (%)</label><input type="range" id="edXsx" min="10" max="300" step="1"><output id="edXsxo"></output></div>
  <div class="row"><label>Měřítko výška (%)</label><input type="range" id="edXsy" min="10" max="300" step="1"><output id="edXsyo"></output></div>
  <div class="row"><label>Měřítko šířka (%)</label><input type="range" id="edXsz" min="10" max="300" step="1"><output id="edXszo"></output></div>
  <div class="row"><label>Ohnutí (°)</label><input type="range" id="edXb" min="-180" max="180" step="1"><output id="edXbo"></output></div>
  <div class="row"><label>Zúžení (%)</label><input type="range" id="edXtp" min="0" max="95" step="1"><output id="edXtpo"></output></div>
  <div class="row"><label>Měkký okraj (cm)</label><input type="range" id="edXsoft" min="0" max="60" step="1"><output id="edXsofto"></output></div>
  <div class="row"><label>Směr ohnutí</label><select id="edXbd"><option value="v">nahoru / dolů</option><option value="h">do strany</option></select></div>
  <div class="row"><label><input type="checkbox" id="edXsym" checked> souměrně (zrcadlově)</label></div>
  <div class="row"><button id="edXok" class="pri edNeedSel">✓ Použít</button><button id="edXno" class="edNeedSel">✕ Zrušit úpravu</button></div>
  <h4>Úpravy výběru</h4>
  <div class="row"><label>Vytáhnout o (cm)</label><input type="range" id="edXe" min="-30" max="30" step="0.5" value="3"><output id="edXeo"></output><button id="edXeGo" class="edNeedSel">⬆ Vytáhnout</button></div>
  <div class="grid"><button id="edSelDup" class="edNeedSel">⧉ Kopie výběru</button><button id="edSelDet" class="edNeedSel">✂ Oddělit od zbytku</button><button id="edSelSub" class="edNeedSel">▦ Jemně rozdělit výběr</button><button id="edSelDel" class="edNeedSel">🗑 Smazat výběr</button></div>
  <h4>Řez a dělení polygonů</h4><div class="note">Když jeden trojúhelník přesahuje přes hranu (půl skla, půl karoserie): nožem klikej body na povrchu podél hrany, Enter nebo „Řezat“ plochy rozdělí. Pak natři materiál – kbelík se na řezu zastaví. Jemné dělení zmenší velké trojúhelníky, aby šly malovat přesněji.</div>
  <div class="grid"><button data-tool="knife">🔪 Řez nožem</button><button data-tool="subdiv">▦ Jemně dělit štětcem</button></div>
  <div class="row"><button class="pri edPtsGo" id="edKgo">✓ Řezat</button><button class="edPtsBk" id="edKbk">↶ Bod</button><button class="edPtsBk" id="edKno">✕ Zrušit</button></div>
  <div class="row"><label><input type="checkbox" id="edKsym" checked> řezat a dělit souměrně (obě strany)</label></div>
  <div class="row"><label>Jemnost dělení (cm)</label><input type="range" id="edSubL" min="0.5" max="10" step="0.5"><output id="edSubLo"></output></div>
  <div class="row"><label><input type="checkbox" id="edSeam" checked> kbelík se zastaví na řezu</label></div>
  <h4>Prolínání ploch</h4><div class="note">Vyber plochu, která prostupuje jinou (třeba sklo, které leze skrz karoserii). „Vysunout“ ji posune nad okolní povrch, „Oříznout“ smaže její část pod povrchem. „Oddělit od zbytku“ ji odpojí, aby šla posunout samostatně.</div>
  <div class="row"><label>Mezera (mm)</label><input type="range" id="edIsoG" min="0" max="20" step="0.5"><output id="edIsoGo"></output></div>
  <div class="row"><label>Dosah (cm)</label><input type="range" id="edIsoR" min="1" max="30" step="1"><output id="edIsoRo"></output></div>
  <div class="grid"><button id="edIsoP" class="edNeedSel">⬆ Vysunout nad povrch</button><button id="edIsoT" class="edNeedSel">✂ Oříznout pod povrchem</button></div>
  <div class="row"><label><input type="checkbox" id="edIsoF"> obrátit stranu (model má otočené plochy)</label></div>
  <h4>Vyhlazení se zachováním hran</h4><div class="note">Vyhladí hrbolatý povrch, ale ostré hrany (lemy, spáry, hrany světel) a hranice materiálů zůstanou ostré.</div>
  <div class="grid"><button data-tool="smooth">〰 Vyhladit štětcem</button><button id="edFpSel" class="edNeedSel">〰 Vyhladit výběr</button><button id="edFpAll">〰 Vyhladit celou karoserii</button></div>
  <div class="row"><label>Síla</label><input type="range" id="edFpS" min="5" max="100" step="5"><output id="edFpSo"></output></div>
  <div class="row"><label>Ostrá hrana od (°)</label><input type="range" id="edFpA" min="10" max="80" step="1"><output id="edFpAo"></output></div>
  <div class="row"><label><input type="checkbox" id="edFpM" checked> drží hranice materiálů</label></div>
  <div class="row"><label><input type="checkbox" id="edFpK" checked> štětec drží ostré hrany</label></div></div>
 <div class="edP" data-t="rims"><div class="note">Disky, které si hráči koupí v Dílně (Disky → Model disků). Nahraj model kola z Tripa (editor z něj vezme jen disk), nebo navrhni vlastní disk z paprsků. Tvar disku, průměr v palcích a bok pneumatiky (nápis, pruh) se uloží s diskem; vzorek pneumatiky je dál podle typu pneumatik z Dílny. Bez průměru v palcích se disk sám přizpůsobí ráfku každého auta.</div>
  <h4>Disky v obchodě</h4><div class="edList" id="edRimList"><div class="note">Načítám…</div></div>
  <h4>Nový disk ze souboru</h4><div class="note">.zip / .fbx / .glb / .gltf / .obj (+ .mtl a textury) – celé kolo i samotný disk.</div>
  <div class="row"><input type="file" id="edRimFile" multiple accept=".fbx,.glb,.gltf,.obj,.mtl,.zip,.bin,.png,.jpg,.jpeg,.webp"></div>
  <h4>Vlastní disk z paprsků</h4><div class="note">Disk navržený v editoru, bez modelu ze souboru: počet a styl paprsků, šířka, tloušťka, zakřivení, střed a šrouby.</div>
  <div class="row"><button id="edRimDesign">✏ Navrhnout disk</button></div>
  <div id="edRimEd" style="display:none">
   <h4 id="edRimHd">Úprava disku</h4>
   <div id="edRimCutBox">
    <div class="row"><label>Osa kola</label><span class="seg"><button data-ra="0">X</button><button data-ra="1">Y</button><button data-ra="2">Z</button></span><button id="edRimFlip" title="Líc disku (paprsky) má být vidět zvenku">⇄ Otočit líc</button></div>
    <div class="row"><label>Hranice disku</label><input type="range" id="edRimCut" min="30" max="100" step="0.5"><output id="edRimCutO"></output><button id="edRimAuto" title="Odhadne, kde končí disk a začíná pneumatika">🔎 Odhadnout</button></div>
    <div class="row"><label>Ořez zevnitř</label><input type="range" id="edRimIn" min="0" max="85" step="1"><output id="edRimInO"></output></div>
    <div class="note">Hranice disku odřízne pneumatiku (ukazuje se červeně), ořez zevnitř odstraní brzdy a náboj z vnitřní strany.</div>
    <div class="row"><label style="min-width:0"><input type="checkbox" id="edRimShow" checked> ukázat odříznuté části</label></div>
    <div class="row"><label>Trojúhelníků</label><input type="range" id="edRimQ" min="1000" max="20000" step="500"><output id="edRimQO"></output></div>
    <div class="row"><label style="min-width:0"><input type="checkbox" id="edRimDk" checked> tmavé díly (šrouby, střed) nepřebarvovat barvou disků z Dílny</label></div>
    <div class="row"><button id="edRimPrep" class="pri">▶ Připravit pro hru</button><button id="edRimBack" style="display:none">✂ Zpět k ořezu</button></div>
   </div>
   <div id="edRimDsBox"><h4>Návrh disku</h4>
    <div class="row"><label>Paprsků</label><input type="range" id="edRimDn" min="3" max="12" step="1"><output id="edRimDnO"></output></div>
    <div class="row"><label>Styl</label><span class="seg" style="flex-wrap:wrap"><button data-rds="str">Rovné</button><button data-rds="spl">Dvojité</button><button data-rds="y">Y</button><button data-rds="mesh">Síťové</button><button data-rds="tur">Turbína</button><button data-rds="dish">Lopatky</button></span></div>
    <div class="row"><label>Šířka paprsků</label><input type="range" id="edRimDw" min="30" max="200" step="5"><output id="edRimDwO"></output></div>
    <div class="row"><label>Tloušťka</label><input type="range" id="edRimDt" min="40" max="200" step="5"><output id="edRimDtO"></output></div>
    <div class="row"><label>Zakřivení</label><input type="range" id="edRimDtw" min="0" max="100" step="1"><output id="edRimDtwO"></output></div>
    <div class="row"><label>Střed</label><input type="range" id="edRimDc" min="14" max="34" step="1"><output id="edRimDcO"></output></div>
    <div class="row"><label>Šroubů</label><span class="seg"><button data-rdb="4">4</button><button data-rdb="5">5</button><button data-rdb="6">6</button></span><label style="min-width:0;margin-left:8px">Barva</label><input type="color" id="edRimDcol"></div>
   </div>
   <div id="edRimShBox"><h4>Tvar disku</h4>
    <div class="row"><label>Prohloubení</label><input type="range" id="edRimSDish" min="0" max="100" step="1"><output id="edRimSDishO"></output></div>
    <div class="row"><label>Šířka límce</label><input type="range" id="edRimSLip" min="0" max="30" step="1"><output id="edRimSLipO"></output></div>
    <div class="row"><label>Velikost středu</label><input type="range" id="edRimSCs" min="60" max="150" step="1"><output id="edRimSCsO"></output></div>
    <div class="row"><label>Šířka paprsků</label><input type="range" id="edRimSSp" min="50" max="160" step="1"><output id="edRimSSpO"></output></div>
    <div class="row"><label>Počet paprsků</label><select id="edRimSN"></select><span class="note" id="edRimSNo" style="margin:0 0 0 6px"></span></div>
    <div class="row"><label>Hloubka líce</label><input type="range" id="edRimSDz" min="70" max="140" step="1"><output id="edRimSDzO"></output></div>
    <div class="note">Prohloubení posune střed disku dovnitř (konkávní disk), límec přidá leštěný okraj a paprsky zkrátí. Šířka paprsků zúží nebo rozšíří paprsky kolem jejich osy – funguje i na nahraném modelu (počet paprsků se pozná sám).</div>
    <div class="row"><button id="edRimSReset">↺ Původní tvar</button></div>
   </div>
   <div id="edRimTyBox"><h4>Pneumatika a rozměr</h4>
    <div class="row"><label>Průměr disku</label><select id="edRimInch"><option value="0">podle auta</option></select></div>
    <div class="note">Když je mezi pneumatikou a diskem mezera: zvětši disk, nebo přitáhni pneumatiku k disku. Šířka posune okraj disku k boku pneumatiky.</div>
    <div class="row"><label>Velikost disku v pneu</label><input type="range" id="edRimSRf" min="85" max="115" step="0.5"><output id="edRimSRfO"></output></div>
    <div class="row"><label>Pneu blíž k disku</label><input type="range" id="edRimSBd" min="0" max="40" step="1"><output id="edRimSBdO"></output></div>
    <div class="row"><label>Šířka disku v pneu</label><input type="range" id="edRimSWf" min="75" max="125" step="1"><output id="edRimSWfO"></output></div>
    <div class="row"><label>Bok pneumatiky</label><span class="seg"><button data-rts="n">Normální</button><button data-rts="s">Natažený</button><button data-rts="b">Balonový</button></span></div>
    <div class="row"><label>Nápis na boku</label><input id="edRimTx" maxlength="28" placeholder="bez nápisu" style="flex:1"></div>
    <div class="row"><label>Barva nápisu</label><span class="seg" id="edRimTc"></span></div>
    <div class="row"><label>Pruh na boku</label><select id="edRimWs"><option value="0">žádný</option><option value="1">tenký bílý</option><option value="2">bílý bok</option><option value="3">barevný</option></select><span class="seg" id="edRimWc" style="margin-left:6px"></span></div>
    <div class="note">Větší průměr disku = nižší bok pneumatiky (celé kolo zůstane stejně velké). Pneumatika s tímhle bokem a nápisem se nasadí s diskem v Dílně, vzorek běhounu dál podle typu pneumatik.</div>
   </div>
   <div class="row"><label>Kov</label><input type="range" id="edRimMt" min="0" max="100"><output id="edRimMtO"></output></div>
   <div class="row"><label>Drsnost</label><input type="range" id="edRimRo" min="2" max="100"><output id="edRimRoO"></output></div>
   <div class="row"><label>Náhled pneumatiky</label><select id="edRimTy"><option value="road">Silniční</option><option value="gravel">Šotolinové</option><option value="mud">Terénní</option><option value="trial">Trial</option><option value="slick">Slick</option></select></div>
   <div class="row"><label>Název</label><input id="edRimName" maxlength="24" placeholder="Název disku" style="flex:1"></div>
   <div class="row"><label>Cena (Kč)</label><input id="edRimPrice" type="number" min="0" max="5000000" step="500" style="width:110px"></div>
   <div class="row"><button id="edRimSave" class="pri">💾 Uložit do obchodu</button><button id="edRimClose">Zavřít</button></div>
  </div></div>
 <div class="edP" data-t="win"><h4>Okna</h4><div class="note">Sklo je průhledné – z kokpitu přes něj vidíš ven. „Najít okna“ označí tmavé hladké plochy nad linií oken jako sklo (Ctrl+Z vrátí). Když okno chybí nebo je špatně, obkresli ho: klikej body po obvodu okna, klik na první bod (nebo „Hotovo“) okno uzavře – plocha uvnitř se vyřízne a bude ze skla.</div>
  <div class="row"><button id="edWinAuto" class="pri">🔎 Najít okna automaticky</button></div>
  <div class="row"><label>Citlivost (tmavost)</label><input type="range" id="edWinThr" min="2" max="40" step="1"><output id="edWinThrO"></output></div>
  <div class="grid"><button data-tool="winpoly">✏ Přidat okno obrysem</button><button id="edWglass">🖌 Domalovat sklo</button><button id="edWpaint">🧽 Sklo zpět na lak</button></div>
  <div class="row"><button class="pri" id="edWgo">✓ Hotovo</button><button id="edWbk">↶ Bod</button><button id="edWno">✕ Zrušit</button></div>
  <div class="row"><label><input type="checkbox" id="edWsym" checked> souměrně (okno i na druhé straně)</label></div>
  <h4>Vrstvy: sklo a zrcátka</h4><div class="note">Obkresli obvod okna nebo plochy zrcátka – klikej body po povrchu, klik na první bod (nebo „Hotovo“) obrys uzavře. Těsně nad karoserií vznikne nová vrstva skla nebo zrcadla, karoserie pod ní zůstane. Zrcátko ve hře ukazuje, co je za autem. Souměrně = vrstva i na druhé straně.</div>
  <div class="grid"><button data-tool="lywin">🪟 Vrstva skla obrysem</button><button data-tool="lymir">🪞 Vrstva zrcátka obrysem</button></div>
  <div class="row"><label>Nad povrchem (mm)</label><input type="range" id="edLyD" min="1" max="12" step="0.5"><output id="edLyDo"></output></div>
  <div id="edLyList"></div>
  <h4>Okna, která přesahují</h4><div class="note">Sklo, které trčí z karoserie nebo jí prostupuje: „Zapustit“ ho posune o kousek dovnitř pod rám, „Oříznout“ smaže jeho část schovanou pod karoserií, „Vysunout“ ho dá těsně nad povrch.</div>
  <div class="row"><label>Posun (mm)</label><input type="range" id="edWinD" min="1" max="30" step="1"><output id="edWinDo"></output></div>
  <div class="grid"><button id="edWinIn">⬇ Zapustit skla dovnitř</button><button id="edWinTrim">✂ Oříznout přesahy skel</button><button id="edWinOut">⬆ Vysunout skla nad povrch</button></div>
  <h4>Interiér</h4><div class="note">Hra umí interiér vygenerovat (palubní deska s budíky, volant, sedačky, středový tunel, koberec). Auto s vlastním interiérem si ho nechá – tady to jde přepnout.</div>
  <div class="row"><label>Interiér</label><select id="edInt"><option value="">automaticky</option><option value="gen">vygenerovaný hrou</option><option value="model">z modelu</option><option value="off">žádný</option></select></div>
  <div class="note">Interiér na míru: „automaticky“ vybere hra podle auta (rally, terénní, veterán, luxusní, supersport, běžné). Změnu hned uvidíš v náhledu z kokpitu (👁 níž).</div>
  <div class="row"><label>Volant</label><select id="edIsw"></select></div>
  <div class="row"><label>Budíky</label><select id="edIga"></select></div>
  <div class="row"><label>Řadicí páka</label><select id="edIsh"></select></div>
  <div class="row"><label>Sedačky</label><select id="edIse"></select></div>
  <div class="row"><label>Čalounění</label><select id="edIup"></select></div>
  <div class="row"><button id="edIauto">↺ Vše automaticky</button></div>
  <div class="row"><label>Barva sedaček</label><input type="color" id="edIntC"><label style="min-width:0">prošití</label><input type="color" id="edIntA"></div>
  <div class="row"><label>Palubní deska</label><input type="color" id="edIntD"><button id="edIntDef">↺ Výchozí barvy</button></div>
  <h4>Kokpit kamera (oči řidiče)</h4><div class="note">V pohledu z kokpitu sedí kamera v očích řidiče a ve hře se při zatáčení rozhlíží. Zapni náhled a posuvníky ji dolaď (táhnutím myší se rozhlížíš) – ukládá se s autem.</div>
  <div class="row"><button id="edCk">👁 Náhled z kokpitu</button><button id="edCkAuto">↺ Automaticky</button></div>
  <div class="row"><label>Dopředu / dozadu (cm)</label><input type="range" id="edEx" min="-60" max="60" step="1"><output id="edExo"></output></div>
  <div class="row"><label>Výška (cm)</label><input type="range" id="edEy" min="-40" max="40" step="1"><output id="edEyo"></output></div>
  <div class="row"><label>Ke středu auta (cm)</label><input type="range" id="edEz" min="-30" max="30" step="1"><output id="edEzo"></output></div>
  <div class="note" id="edCkInfo"></div></div>
 <div class="edP" data-t="drive"><div class="note">Jízdní vlastnosti. „Vyzkoušet jízdu“ auto hned postaví na trať.</div><div id="edCfg"></div></div>
</div>
<div id="edView"><canvas id="edCv"></canvas><div id="edVb"><button data-v="real" class="on">Vzhled</button><button data-v="mat">Mapa materiálů</button><button data-v="part">Díly</button><button data-cam="side">Bok</button><button data-cam="front">Předek</button><button data-cam="rear">Zadek</button><button data-cam="top">Shora</button><button data-cam="iso">3D</button></div>
 <div id="edHud"></div><button id="edQuick"></button><div id="edMsg"></div><div id="edBusy"><div id="edBusyT"></div></div></div></div>`;
const TABS=[['open','📂 Otevřít'],['shape','📐 Tvar'],['wheels','⚙ Kola'],['mats','🎨 Materiály'],['colors','🖍 Barvy'],['fx','💡 Světla a výfuky'],['parts','🧩 Díly a povrch'],['model','✏ Modelování'],['win','🪟 Okna a interiér'],['drive','🏁 Jízda'],['rims','🛞 Disky do obchodu']];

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
  window.addEventListener('keydown',e=>{if(!ED.open)return;const ae=document.activeElement,inp=ae&&/^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)&&ae.type!=='range'&&ae.type!=='checkbox';
    if(!inp&&(st.tool==='knife'||st.tool==='outline'||st.tool==='winpoly'||st.tool==='lywin'||st.tool==='lymir')&&!e.ctrlKey&&!e.metaKey){if(e.key==='Enter'){e.preventDefault();ptsDone();return}if(e.key==='Backspace'){e.preventDefault();ptsBack();return}if(e.key==='Escape'){ptsCancel();return}}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo()}},true);
  window.addEventListener('beforeunload',e=>{if(M.dirty){e.preventDefault();e.returnValue=''}});
  winUI();wfitUI();
  fxUI();reUI();tab('open');syncUI();who()}
function fold(f){$('ed').classList.toggle('fold',f);$('edFold').textContent=f?'▴':'▾'}
function tab(k){if(k!==st.tab||$('ed').classList.contains('fold'))fold(false);st.tab=k;st.prevTool=null;document.querySelectorAll('#edTabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===k));document.querySelectorAll('.edP').forEach(p=>p.classList.toggle('on',p.dataset.t===k));
  if(k==='drive')cfgForm();if(k==='wheels')wheelPanel();if(k==='rims'){setTool('orbit');reEnter()}else reLeave();
  if(k==='fx'){if(!/^(mbrush|mfill|exh)$/.test(st.tool)||!LMATS.includes(st.mat)&&st.tool!=='exh'){if(!LMATS.includes(st.mat))st.mat='headlight';setTool('mbrush')}if(st.view!=='real'){st.view='real';rebuildMesh()}}
  if(k==='parts'){if(!/^(ppart|smooth|inflate|flat|outline)$/.test(st.tool))setTool('ppart');if(st.view!=='real'){st.view='real';rebuildMesh()}}
  if(k!=='parts'&&st.pp){st.pp=null;drawPP()}
  if(k!=='model'&&XS)xsEnd();if(k==='model'){if(!/^(sel|selpart|selmat|move|knife|subdiv|smooth|orbit)$/.test(st.tool))setTool('sel');if(st.view!=='real'){st.view='real';rebuildMesh()}}if(three)selDraw();
  if(k!=='fx'&&st.lp!=='off'){st.lp='off';lpApply()}if(three)drawExh();
  if(k==='win'){if(!/^(winpoly|lywin|lymir|mbrush|orbit)$/.test(st.tool))setTool('orbit');if(st.view!=='real'){st.view='real';rebuildMesh()}intSync()}else if(three&&three.ck)ckToggle(false);
  if(k==='mats'&&!/^m/.test(st.tool))setTool('mbrush');if(k==='colors'&&!/^c/.test(st.tool))setTool('cbrush');if(k==='open'||k==='drive')setTool('orbit');if(k==='wheels')setTool('wheel');if(k==='shape'&&!/^del/.test(st.tool))setTool('orbit');
  if(k==='mats'&&st.view==='real'){st.view='mat';rebuildMesh()}if(k==='colors'&&st.view!=='real'){st.view='real';rebuildMesh()}if(k==='wheels'&&st.view!=='part'){st.view='part';rebuildMesh()}
  if(three)drawWheels();syncUI()}
function setTool(t){if(XS&&!/^(move|orbit)$/.test(t))xsEnd();if(t!=='orbit'){if(t!=='knife'&&t!=='winpoly'&&t!=='lywin'&&t!=='lymir')KN.pts=[];if(t!=='outline')OL.pts=[]}st.tool=t;hlUpdate();syncUI();if(three)ptsDraw();hud();if($('edOlDraw'))$('edOlDraw').classList.toggle('on',t==='outline')}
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
  fxSync();wfitSync();msync();hud()}
function hud(){const h=$('edHud');if(!h)return;if(RE.on){h.textContent=reHud();return}if(!M.T){h.textContent='Otevři auto ze hry nebo nahraj soubor (záložka Otevřít).';return}
  let n=0;for(let t=0;t<M.del.length;t++)if(!M.del[t])n++;
  const tips={lywin:'Vrstva skla: klikej body po obvodu okna, klik na první bod nebo Enter uzavře · Backspace = bod zpět · Esc = zrušit',lymir:'Vrstva zrcátka: klikej body po obvodu skla zrcátka, klik na první bod nebo Enter uzavře · Backspace = bod zpět · Esc = zrušit',orbit:'Levé tlačítko: otáčet · pravé: posun · kolečko: zoom',mbrush:'Maluješ materiál: '+MNAME[st.mat]+' (pravé tlačítko / Alt = otáčet)',mfill:'Kbelík: klikni na plochu → '+MNAME[st.mat],mpick:'Klikni na plochu – zjistí materiál',cbrush:'Maluješ barvou (pravé tlačítko = otáčet)',cfill:'Kbelík barvy: klikni na plochu',cpick:'Kapátko: klikni na plochu',wheel:'Klikni do středu kola: '+PNAME[st.wheelSel+1],delpart:'Klikni na kus, který chceš smazat',delbrush:'Mazací štětec (pravé tlačítko = otáčet)',exh:'Klikni na koncovku výfuku – odtud bude střílet plamen',ppart:st.pp?'Díl: uprav posuvníky a dej „Vložit do modelu“ (klik = přesunout)':'Klikni na místo, kam chceš díl postavit',smooth:'Vyhlazování povrchu (pravé tlačítko = otáčet)',inflate:'Vytahování / zatlačování povrchu (pravé tlačítko = otáčet)',flat:'Vyrovnání plochy (pravé tlačítko = otáčet)'};
  Object.assign(tips,{sel:(st.selSub?'Odebíráš z výběru':'Vybíráš plochy')+' štětcem (pravé tlačítko / Alt = otáčet)',selpart:'Klikni na kus – '+(st.selSub?'odebere':'vybere')+' celý souvislý kus',selmat:'Klikni na plochu – '+(st.selSub?'odebere':'vybere')+' souvislou plochu stejného materiálu',move:'Táhni levým tlačítkem – posouvá výběr (pravé = posun pohledu, Alt = otáčet)',
    knife:'Řez: klikej body na povrchu ('+KN.pts.length+') · Enter / dvojklik = řezat · klik na první bod = uzavřít · Backspace = zpět · Esc = zrušit',subdiv:'Jemné dělení: přejeď štětcem přes velké trojúhelníky',outline:'Obrys: klikej body v rovině ('+OL.pts.length+') · Enter nebo klik na první bod = hotovo',smooth:'Vyhlazování'+(st.fpKeep?' (drží ostré hrany)':'')+' (pravé tlačítko = otáčet)'});
  if(TOUCH)Object.assign(tips,{sel:(st.selSub?'Odebíráš':'Vybíráš')+' prstem · 2 prsty: otáčet a zoom',selpart:'Klepni na kus',selmat:'Klepni na plochu materiálu',move:'Táhni prstem – posouvá výběr · 2 prsty: otáčet a zoom',knife:'Řez: klepej body ('+KN.pts.length+') · ✓ Řezat v panelu',subdiv:'Přejeď prstem přes velké trojúhelníky',outline:'Obrys: klepej body ('+OL.pts.length+') · ✓ Hotovo v panelu'});
  if(TOUCH)Object.assign(tips,{orbit:'1 prst: otáčet · 2 prsty: zoom a posun',mbrush:'Maluješ: '+MNAME[st.mat]+' · 2 prsty: otáčet a zoom',cbrush:'Maluješ barvou · 2 prsty: otáčet a zoom',delbrush:'Mazací štětec · 2 prsty: otáčet a zoom',mfill:'Klepni na plochu → '+MNAME[st.mat]+' · 2 prsty: otáčet',cfill:'Kbelík barvy: klepni na plochu',cpick:'Kapátko: klepni na plochu',mpick:'Klepni na plochu – zjistí materiál',wheel:'Klepni do středu kola: '+PNAME[st.wheelSel+1],delpart:'Klepni na kus, který chceš smazat',exh:'Klepni na koncovku výfuku',ppart:'Klepni na místo pro díl'});
  quick();
  h.textContent=(M.raw?'IMPORT – před uložením převeď do hry (záložka Kola) · ':'')+n.toLocaleString('cs')+' trojúhelníků · '+(tips[st.tool]||'')}
const TNAME={sel:'🖌 Výběr',selpart:'🧩 Kus',selmat:'🎨 Materiál',move:'✋ Táhnout výběr',knife:'🔪 Řez',subdiv:'▦ Dělit',outline:'✏ Obrys',exh:'🔥 Výfuk',ppart:'🧩 Díl',smooth:'〰 Vyhladit',inflate:'⬆ Vytáhnout',flat:'▭ Vyrovnat',mbrush:'🖌 Malovat',cbrush:'🖌 Malovat',delbrush:'🧽 Mazat',mfill:'🪣 Kbelík',cfill:'🪣 Kbelík',mpick:'💧 Kapátko',cpick:'💧 Kapátko',wheel:'⚙ Kolo',delpart:'✂ Smazat kus'};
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
    const o=three.orb,ck=three.ck;if(ck&&ck.eye){const e=ck.eye,cp=Math.cos(ck.pit);cam.position.copy(e);cam.lookAt(e.x+Math.cos(ck.yaw)*cp,e.y+Math.sin(ck.pit),e.z+Math.sin(ck.yaw)*cp);if(cam.fov!==ck.fov){cam.fov=ck.fov;cam.updateProjectionMatrix()}}
    else{cam.position.set(o.tx+o.dist*Math.cos(o.pit)*Math.cos(o.yaw),o.ty+o.dist*Math.sin(o.pit),o.tz+o.dist*Math.cos(o.pit)*Math.sin(o.yaw));cam.lookAt(o.tx,o.ty,o.tz);if(cam.fov!==38){cam.fov=38;cam.updateProjectionMatrix()}}
    if(three.hlMesh)three.hlMesh.material.opacity=.18+.42*(.5+.5*Math.sin(performance.now()/180));
    if(hlKey){const k=.3+.7*(.5+.5*Math.sin(performance.now()/180));for(const n in three.mats){const m=three.mats[n];if(m.userData&&m.userData.hl)m.emissiveIntensity=k*m.userData.hl}}
    fxTick();if(RE.on&&RE.sc&&RE.mode==='game'&&RE.g.children[0]&&!RE.hold)RE.g.children[0].rotation.z+=.004;rd.render(RE.on&&RE.sc?RE.sc:sc,cam)};loop()}
function camTo(v){const o=three.orb,B=bbox();const L=B?Math.max(B.max[0]-B.min[0],2):4.5;o.tx=B?(B.min[0]+B.max[0])/2:0;o.ty=B?(B.max[1])*.45:.6;o.tz=0;o.dist=L*1.45;
  if(v==='side'){o.yaw=-Math.PI/2;o.pit=.04}else if(v==='front'){o.yaw=0;o.pit=.08;o.dist=L*.9}else if(v==='rear'){o.yaw=Math.PI;o.pit=.08;o.dist=L*.9}else if(v==='top'){o.yaw=-Math.PI/2;o.pit=1.5}else{o.yaw=-.85;o.pit=.3}}
function orbit(cv){let drag=null;const pts=new Map();let two=null;
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  // dotyk: 1 prst = nástroj (otáčení / štětec / klik), 2 prsty = zoom + otáčení (u štětce) nebo zoom + posun (u otáčení)
  const twoInfo=()=>{const[p,q]=[...pts.values()];return{x:(p.x+q.x)/2,y:(p.y+q.y)/2,d:Math.hypot(p.x-q.x,p.y-q.y)||1}};
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size>=2){if(drag&&drag.mode==='paint')strokeEnd();drag=null;two=Object.assign(twoInfo(),{rot:st.tool!=='orbit'});three.brush.visible=false;return}
    const paintTool=PAINT_RE.test(st.tool),clickTool=/^(mfill|mpick|cfill|cpick|wheel|delpart|exh|ppart|knife|winpoly|lywin|lymir|outline|selpart|selmat)$/.test(st.tool);
    if(e.button===0&&!e.altKey&&M.T&&st.tool==='move'){if(!selList().length){msg('Nejdřív vyber plochy (štětec, kus nebo materiál).');return}drag={mode:'move',x:e.clientX,y:e.clientY,moved:0,touch:e.pointerType==='touch'};return}
    if(e.button===0&&!e.altKey&&M.T&&(paintTool||clickTool)){drag={mode:paintTool?'paint':'click',x:e.clientX,y:e.clientY,moved:0,touch:e.pointerType==='touch'};
      // na dotyku začni malovat až po malém pohybu / chvilce – druhý prst (zoom) pak nic nepokazí
      if(paintTool){if(drag.touch){drag.pend=e;drag.t0=performance.now()}else{strokeStart();strokeAt(e)}}return}
    drag={mode:e.button===2||e.shiftKey?'pan':'rot',x:e.clientX,y:e.clientY,moved:0}});
  cv.addEventListener('pointermove',e=>{if(pts.has(e.pointerId))pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(two&&pts.size>=2){const n=twoInfo(),o=three.orb,dx=n.x-two.x,dy=n.y-two.y;o.dist=Math.max(.3,Math.min(40,o.dist*two.d/n.d));
      if(two.rot){o.yaw+=dx*.008;o.pit=Math.max(-1.45,Math.min(1.52,o.pit+dy*.008))}else panBy(dx,dy);
      two.x=n.x;two.y=n.y;two.d=n.d;return}
    if(e.pointerType!=='touch'||(drag&&drag.mode==='paint')){if(PAINT_RE.test(st.tool)&&M.T)brushCursor(e);else three.brush.visible=false}
    if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;const o=three.orb;
    if(drag.mode==='rot'){if(three.ck){three.ck.yaw+=dx*.005;three.ck.pit=Math.max(-1.2,Math.min(1.2,three.ck.pit-dy*.005))}else{o.yaw+=dx*.008;o.pit=Math.max(-1.45,Math.min(1.52,o.pit+dy*.008))}}
    else if(drag.mode==='pan')panBy(dx,dy);
    else if(drag.mode==='move')moveDrag(dx,dy);
    else if(drag.mode==='paint'){if(drag.pend){if(drag.moved<8&&performance.now()-drag.t0<120)return;strokeStart();strokeAt(drag.pend);drag.pend=null}
      const now=performance.now();if(now-(drag.t||0)>30){drag.t=now;strokeAt(e)}}});
  const up=e=>{pts.delete(e.pointerId);if(two){if(pts.size<2)two=null;drag=null;return}
    if(drag&&drag.mode==='paint'&&drag.pend){strokeStart();strokeAt(drag.pend);drag.pend=null}
    if(drag&&drag.mode==='click'&&drag.moved<(drag.touch?14:6))clickAt(e);if(drag&&drag.mode==='paint'){strokeEnd();if(e.pointerType==='touch')three.brush.visible=false}if(drag&&drag.mode==='move')rebuildMesh(true);drag=null};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);if(pts.size<2)two=null;if(drag&&drag.mode==='paint'&&!drag.pend)strokeEnd();drag=null});
  cv.addEventListener('wheel',e=>{e.preventDefault();if(three.ck){three.ck.fov=Math.max(35,Math.min(100,three.ck.fov*Math.exp(e.deltaY*.0008)));return}three.orb.dist=Math.max(.3,Math.min(40,three.orb.dist*Math.exp(e.deltaY*.0012)))},{passive:false})}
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
  drawWheels();drawExh();drawPP();selDraw();if(three.ck)ckMats();hud()}

// ---------------------------------------------------------------- historie
function snap(){if(!M.T)return;U.stack.push({P:M.P.slice(),C:M.C.slice(),tm:M.tm.slice(),tp:M.tp.slice(),del:M.del.slice(),w:JSON.stringify(M.wheels),mats:M.mats.slice(),paint:M.cfg&&M.cfg.paint,xf:M.xf?M.xf.clone():null,T:M.T.slice(),exh:JSON.stringify(M.exh||[]),sel:M.sel?M.sel.slice():null,seam:M.seam?[...M.seam]:null,vis:M.vis?M.vis.slice():null});if(U.stack.length>25)U.stack.shift();U.redo.length=0;M.dirty=true;syncUI()}
function cur(){return{P:M.P,C:M.C,tm:M.tm,tp:M.tp,del:M.del,w:JSON.stringify(M.wheels),mats:M.mats,paint:M.cfg&&M.cfg.paint,xf:M.xf,T:M.T,exh:JSON.stringify(M.exh||[]),sel:M.sel,seam:M.seam?[...M.seam]:null,vis:M.vis}}
function restore(s){M.xf=s.xf;M.sel=s.sel&&s.sel.length===s.tm.length?s.sel:null;M.seam=s.seam?new Set(s.seam):null;if(s.vis!==undefined)M.vis=s.vis&&s.vis.length===s.tm.length?s.vis:M.vis&&M.vis.length===s.tm.length?M.vis:null;if(s.T)M.T=s.T;if(s.exh)M.exh=JSON.parse(s.exh);adj=null;M.P=s.P;M.C=s.C;M.tm=s.tm;M.tp=s.tp;M.del=s.del;M.wheels=JSON.parse(s.w);M.mats=s.mats;if(M.cfg&&s.paint!=null)M.cfg.paint=s.paint;computeCen();if(three.mesh){three.grp.remove(three.mesh);three.mesh.geometry.dispose();three.mesh=null}refreshMats();syncUI()}
function undo(){if(XS){XS=null;Object.assign(XP,XP0);xsUI()}if(!U.stack.length)return;U.redo.push(cur());restore(U.stack.pop())}
function redo(){if(XS){XS=null;Object.assign(XP,XP0);xsUI()}if(!U.redo.length)return;U.stack.push(cur());restore(U.redo.pop())}

// ---------------------------------------------------------------- nástroje
function trisNear(p,r){const out=[],r2=r*r,n=M.del.length;for(let t=0;t<n;t++){if(M.del[t])continue;const dx=cen[t*3]-p.x,dy=cen[t*3+1]-p.y,dz=cen[t*3+2]-p.z;if(dx*dx+dy*dy+dz*dz<r2)out.push(t)}return out}
function matIdx(name){let i=M.mats.indexOf(name);if(i<0){M.mats.push(name);i=M.mats.length-1}return i}
const PAINT_RE=/^(mbrush|cbrush|delbrush|smooth|inflate|flat|sel|subdiv)$/;
// začátek a konec tahu štětcem (výběr se do historie neukládá, dělení mění síť → na konci nová geometrie)
function strokeStart(){if(st.tool==='sel'){xsEnd();selArr();return}if(st.tool==='subdiv'&&!needModel())return;xsEnd();snap()}
function strokeEnd(){if(st.tool==='sel'){selDraw();return}if(st.tool==='subdiv'){meshNew();return}if(st.tool==='smooth'&&st.fpKeep){computeCen();rebuildMesh();return}rebuildMesh(true)}
function strokeAt(e){const h=pick(e);if(!h)return;const sym=st.tool==='sel'?st.selSym:st.tool==='subdiv'?st.ksym:st.sym;const pts=[h.p];if(sym&&st.tool!=='delbrush')pts.push(new THREE.Vector3(h.p.x,h.p.y,-h.p.z));
  if(st.tool==='sel'){const S=selArr();for(const p of pts)for(const t of trisNear(p,st.radius))S[t]=st.selSub?0:1;selDraw();return}
  if(st.tool==='subdiv'){if(M.raw)return;for(const p of pts)subdivAt(p);return}   // síť se překreslí až na konci tahu
  if(st.tool==='smooth'&&st.fpKeep){if(M.raw)return;for(const p of pts)fpBrush(p);computeCen();rebuildMesh(true);return}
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
function clickAt(e){if(st.tool==='outline')return olClick(e);if(st.tool==='knife'||st.tool==='winpoly'||st.tool==='lywin'||st.tool==='lymir')return knifeClick(e);const h=pick(e);if(!h&&st.tool!=='wheel')return;
  if(st.tool==='selpart'||st.tool==='selmat')return selClick(h);
  if(st.tool==='mpick'){msg('Materiál: '+(MNAME[M.mats[M.tm[h.t]]]||M.mats[M.tm[h.t]])+' · díl: '+PNAME[M.tp[h.t]]);st.mat=M.mats[M.tm[h.t]];syncUI();return}
  if(st.tool==='cpick'){st.color=rgbHex(triCol(h.t));$('edCol').value=st.color;msg('Barva '+st.color);return}
  if(st.tool==='mfill'||st.tool==='cfill'){snap();const seeds=[h.t];if(st.sym){const m=mirrorTri(h.t);if(m>=0&&m!==h.t)seeds.push(m)}let n=0;
    const ff=st.seamStop&&M.seam&&M.seam.size?sFlood:flood;for(const s of seeds){const c0=triCol(s),m0=M.tm[s],p0=M.tp[s];const ts=ff(s,u=>M.tm[u]===m0&&M.tp[u]===p0&&cdist(triCol(u),c0)<st.tol);n+=ts.length;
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
// ---- kola ve hře (cfg.wfit): d průměr, w šířka, p výška boku pneu, o posun ven (m), br brzdy, bc barva třmenu, sm vyhladit disk – čte hra v assemble (wfitPre) ----
function wfitGet(){return (M.cfg&&M.cfg.wfit)||{}}
function wfitSet(k,v,def){if(!M.cfg)return;const F=Object.assign({},M.cfg.wfit||{});if(v===def||v==null||v===false)delete F[k];else F[k]=v;if(Object.keys(F).length)M.cfg.wfit=F;else delete M.cfg.wfit;M.dirty=true;wfitSync();drawWheels()}
function wfitUI(){if(!$('edFd'))return;
  $('edFd').oninput=e=>wfitSet('d',Math.round(+e.target.value)/100,1);$('edFw').oninput=e=>wfitSet('w',Math.round(+e.target.value)/100,1);$('edFp').oninput=e=>wfitSet('p',Math.round(+e.target.value)/100,1);
  $('edFo').oninput=e=>wfitSet('o',Math.round(+e.target.value*10)/1000,0);$('edFbr').onchange=e=>wfitSet('br',e.target.checked?1:0,0);$('edFbc').oninput=e=>wfitSet('bc',e.target.value.toLowerCase(),'#c4161c');
  $('edFsm').onchange=e=>wfitSet('sm',e.target.checked?1:0,0);$('edFreset').onclick=()=>{if(!M.cfg)return;delete M.cfg.wfit;M.dirty=true;wfitSync();drawWheels()}}
function wfitSync(){if(!$('edFd'))return;const F=wfitGet(),w0=M.wheels&&M.wheels.find(Boolean),d=F.d||1,ws=F.w||1,p=F.p||1,o=F.o||0;
  $('edFd').value=Math.round(d*100);$('edFw').value=Math.round(ws*100);$('edFp').value=Math.round(p*100);$('edFo').value=o*100;$('edFbr').checked=!!F.br;$('edFbc').value=F.bc||'#c4161c';$('edFsm').checked=!!F.sm;
  $('edFdo').textContent=Math.round(d*100)+' %'+(w0?' · ⌀ '+Math.round(w0.R*2*d*100)+' cm':'');$('edFwo').textContent=Math.round(ws*100)+' %'+(w0?' · '+Math.round(w0.w*ws*100)+' cm':'');
  $('edFpo').textContent=Math.round(p*100)+' %'+(w0?' · bok ≈ '+Math.round(w0.R*.36*d*p*100)+' cm':'');$('edFoo').textContent=(o>0?'+':'')+(Math.round(o*1000)/10)+' cm'+(o>0?' ven':o<0?' dovnitř':'')}
function drawWheels(){const g=three.wg;while(g.children.length){const c=g.children.pop();c.geometry.dispose()}
  if(st.tab!=='wheels')return;
  M.wheels.forEach((w,k)=>{if(!w)return;const geo=new THREE.CylinderGeometry(w.R,w.R,w.w,32,1,true);geo.rotateX(Math.PI/2);
    const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:k===st.wheelSel?0xffb41f:0x2fa0ff,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false}));m.position.set(w.x,w.y,w.z);g.add(m);
    const e=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:k===st.wheelSel?0xffd24a:0x7cc4ff}));e.position.copy(m.position);g.add(e)});
  const F=wfitGet();if(F.d||F.w||F.p||F.o)M.wheels.forEach(w=>{if(!w)return;const d=F.d||1,ws=F.w||1,p=F.p||1,o=F.o||0,R=w.R*d,W=w.w*ws,rim=Math.max(R*.42,Math.min(R*.88,R-w.R*.36*d*p)),sg=Math.sign(w.z)||1;   // nová velikost kola ve hře (zeleně), kroužek = odhad okraje disku
    const geo=new THREE.CylinderGeometry(R,R,W,40,1,true);geo.rotateX(Math.PI/2);const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x2fe07a,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false}));m.position.set(w.x,w.y,w.z+sg*o);g.add(m);
    const e=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0x6dffa8}));e.position.copy(m.position);g.add(e);
    const rg=new THREE.RingGeometry(rim-.004,rim+.004,48);const rm=new THREE.Mesh(rg,new THREE.MeshBasicMaterial({color:0xb6ffd2,side:THREE.DoubleSide,depthWrite:false,transparent:true,opacity:.9}));rm.position.set(w.x,w.y,w.z+sg*(o+W/2+.003));g.add(rm)})}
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
// soubory (.zip z Tripa, .fbx, .glb/.gltf, .obj + .mtl, textury) → three.js scéna; urls se uvolní v revoke()
async function readModel(files){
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
    return{root,main,urls};}
async function importFiles(files){if(!files.length)return;if(M.dirty&&M.T&&!confirm('Otevřít nový model? Neuložené změny se ztratí.'))return;
  busy('Čtu soubory…');try{
    const{root,main,urls}=await readModel(files);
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
async function flatten(root,opt){root.updateMatrixWorld(true);const meshes=[];root.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.attributes.position)meshes.push(o)});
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
  const ext=Math.max(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]);let s=1;if(ext>0&&(ext<2.5||ext>7)&&!(opt&&opt.noScale))s=4.5/ext;if(s!==1)for(let i=0;i<ti*9;i++)P[i]*=s;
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
  M.cfg=Object.assign({},DEF_CFG,{name:M.name});M.exh=[];M.sel=null;M.seam=null;U.stack.length=0;U.redo.length=0;adj=null;computeCen();autoMats();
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
    snap();M.P=new Float32Array(out.P);M.C=new Float32Array(out.C);M.T=new Uint32Array(out.T);M.tm=new Uint8Array(out.tm);M.tp=new Uint8Array(out.tp);M.del=new Uint8Array(M.tm.length);M.raw=null;M.rawOf=null;M.sel=null;M.seam=null;M.vis=null;adj=null;computeCen();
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
    M.sel=null;M.seam=null;U.stack.length=0;U.redo.length=0;adj=null;computeCen();const B=bbox();const cx=(B.min[0]+B.max[0])/2,cz=(B.min[2]+B.max[2])/2,y0=B.min[1];for(let i=0;i<M.P.length;i+=3){M.P[i]-=cx;M.P[i+1]-=y0;M.P[i+2]-=cz}computeCen();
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
  const pg=$('edPrims');for(const[k,n]of PRIMS){const b=document.createElement('button');b.dataset.prim=k;b.textContent=n;b.onclick=()=>{st.prim=k;const d=PDEF[k];if(st.pp&&st.pp.kind==='outline'){st.pp=null;drawPP()}if(st.pp){st.pp.kind=k;Object.assign(st.pp,{L:d[0],W:d[1],H:d[2]});drawPP()}setTool('ppart');syncUI()};pg.appendChild(b)}
  const pm=$('edPMat');for(const k of MN){const o=document.createElement('option');o.value=k;o.textContent=MNAME[k];pm.appendChild(o)}pm.value='plastic_black';
  pm.onchange=()=>{const k=pm.value,c=KD[k]||[.5,.5,.5];$('edPCol').value=rgbHex(c.map(x=>Math.pow(x,1/2.2)));drawPP()};$('edPCol').oninput=()=>drawPP();
  for(const[id,f,sc]of[['edPL','L',.01],['edPW','W',.01],['edPH','H',.01],['edPY','yaw',1],['edPP','pit',1],['edPO','off',.01]])$(id).oninput=e=>{if(!st.pp)return;st.pp[f]=+e.target.value*sc;drawPP();fxSync()};
  $('edPSym').onchange=e=>{st.psym=e.target.checked;drawPP()};
  $('edPAdd').onclick=ppAdd;$('edPCancel').onclick=()=>{st.pp=null;drawPP();fxSync();hud()};
  $('edSStr').oninput=e=>{st.sstr=+e.target.value/100;fxSync()};$('edInv').onchange=e=>{st.inv=e.target.checked};
  $('edHoles').onclick=fillHoles;$('edClean').onclick=cleanMesh;$('edWeld').onclick=()=>{if(!M.T)return;if(M.raw)return msg('Nejdřív převeď import do hry (záložka Kola).');snap();const n=weld();rebuildMesh();msg('Spojeno '+n.toLocaleString('cs')+' zdvojených vrcholů – povrch je teď souvislý (vyhlazování a lepení děr fungují lépe).',7000)};
  $('edFlat').onclick=()=>setTool('flat');modelUI()}
function fxSync(){if(!$('edLx'))return;const c=M.cfg||{};$('edLx').checked=!!c.lx;$('edPops').checked=c.pops!=null?!!c.pops:false;$('edFlk').value=Math.round((c.flk||1)*100);$('edFlkO').textContent=Math.round((c.flk||1)*100)+' %';$('edFlc').value=c.flc||'';
  document.querySelectorAll('[data-lp]').forEach(b=>b.classList.toggle('on',b.dataset.lp===st.lp));
  document.querySelectorAll('[data-prim]').forEach(b=>b.classList.toggle('on',b.dataset.prim===(st.pp?st.pp.kind:st.prim)));
  $('edSStr').value=Math.round(st.sstr*100);$('edSStrO').textContent=Math.round(st.sstr*100)+' %';
  const p=st.pp||Object.assign({kind:st.prim,yaw:0,pit:0,off:0},(([L,W,H])=>({L,W,H}))(PDEF[st.prim]));
  for(const[id,v,u]of[['edPL',p.L*100,' cm'],['edPW',p.W*100,' cm'],['edPH',p.H*100,' cm'],['edPY',p.yaw,'°'],['edPP',p.pit,'°'],['edPO',p.off*100,' cm']]){$(id).value=Math.round(v);$(id+'o').textContent=Math.round(v)+u;$(id).disabled=!st.pp}
  $('edPAdd').disabled=!st.pp;$('edPCancel').disabled=!st.pp;
  const isOl=!!(st.pp&&st.pp.kind==='outline');$('edPrimRows').style.display=isOl?'none':'';$('edOlRows').style.display=isOl?'block':'none';
  for(const[id,v,u]of[['edPR',(p.round||0)*100,' cm'],['edPBe',p.bend||0,'°'],['edPTa',p.taper||0,' %'],['edPSh',p.shear||0,'°']]){$(id).value=v;$(id+'o').textContent=(Math.round(v*10)/10)+u;$(id).disabled=!st.pp||isOl}
  $('edPBd').value=p.bdir||'v';$('edPBd').disabled=!st.pp;if(st.pp&&!isOl&&!(p.kind==='box'||p.kind==='plate'))$('edPR').disabled=true;
  if(isOl){for(const[id,v,u]of[['edOT',p.th*100,' cm'],['edOP',p.pos*100,' cm'],['edOR',p.round*100,' cm']]){$(id).value=v;$(id+'o').textContent=(Math.round(v*10)/10)+u}$('edOSm').checked=!!p.smooth}
  document.querySelectorAll('[data-prim]').forEach(b=>{if(b.dataset.prim==='outline')b.classList.toggle('on',st.tool==='outline'||isOl)});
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
function primGeo(k,L,W,H,o){o=o||{};const sg=Math.max(1,o.sg|0);if((k==='box'||k==='plate')&&(o.r>.0005||sg>1))return rboxGeo(L,W,H,o.r||0,o.A||0,sg);
  const P=[],T=[];const v=(x,y,z)=>{P.push(x,y,z);return P.length/3-1},q=(a,b,c,d)=>{T.push(a,b,c,a,c,d)};
  const box=(x0,x1,y0,y1,z0,z1)=>{const F=[[[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],[[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[x0,y0,z0]],[[x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0]],[[x0,y0,z1],[x0,y0,z0],[x1,y0,z0],[x1,y0,z1]],[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]]];
    for(const f of F){const i=f.map(p=>v(...p));q(i[0],i[1],i[2],i[3])}};
  // trubka / válec podél x, sg dílků po délce (kvůli ohnutí a zúžení)
  const tube=(r1,r0,cy,cap)=>{const n=24,nL=sg,o=[],u=[],ky=H/W,X=i=>-L/2+L*i/nL;for(let j=0;j<n;j++){const a=j/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a),ro=[],ri=[];for(let i=0;i<=nL;i++){ro.push(v(X(i),cy+s*r1*ky,c*r1));if(r0>0)ri.push(v(X(i),cy+s*r0*ky,c*r0))}o.push(ro);if(r0>0)u.push(ri)}
    for(let j=0;j<n;j++){const a=o[j],b=o[(j+1)%n];for(let i=0;i<nL;i++)q(a[i],a[i+1],b[i+1],b[i]);if(r0>0){const c=u[j],d=u[(j+1)%n];for(let i=0;i<nL;i++)q(c[i],d[i],d[i+1],c[i+1]);q(a[nL],c[nL],d[nL],b[nL]);q(a[0],b[0],d[0],c[0])}}
    if(cap&&!(r0>0)){const c0=v(-L/2,cy,0),c1=v(L/2,cy,0);for(let j=0;j<n;j++){const a=o[j],b=o[(j+1)%n];T.push(c0,a[0],b[0],c1,b[nL],a[nL])}}};
  if(k==='box'||k==='plate')box(-L/2,L/2,0,H,-W/2,W/2);
  else if(k==='cyl')tube(W/2,0,H/2,true);
  else if(k==='pipe')tube(W/2,W/2*.78,H/2,false);
  else if(k==='sphere'){const nu=24,nv=14,ix=[];for(let j=0;j<=nv;j++){const b=j/nv*Math.PI,row=[];for(let i=0;i<nu;i++){const a=i/nu*Math.PI*2;row.push(v(Math.cos(a)*Math.sin(b)*L/2,H/2+Math.cos(b)*H/2,Math.sin(a)*Math.sin(b)*W/2))}ix.push(row)}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=ix[j][i],b=ix[j][(i+1)%nu],c=ix[j+1][(i+1)%nu],d=ix[j+1][i];q(a,b,c,d)}}
  else if(k==='wing'){// profil křídla (tětiva L, rozpětí W), nahoře ve výšce H, dvě nožky a bočnice; sg dílků po rozpětí
    const th=Math.max(.02,L*.12),yb=H-th,N=10,top=[],bot=[];for(let i=0;i<=N;i++){const u=i/N,x=L/2-u*L,tk=th*(u<.3?Math.sqrt(u/.3):1-(u-.3)/.7*.75);top.push([x,yb+tk,0]);bot.push([x,yb+(u<.3?0:-tk*.05),0])}
    const ring=top.concat(bot.slice(1,-1).reverse()),nr=ring.length,RW=[];for(let s2=0;s2<=sg;s2++){const z=-W/2+W*s2/sg;RW.push(ring.map(p=>v(p[0],p[1],z)))}
    for(let s2=0;s2<sg;s2++){const A=RW[s2],Bq=RW[s2+1];for(let i=0;i<nr;i++){const j=(i+1)%nr;q(A[i],A[j],Bq[j],Bq[i])}}
    const A=RW[0],Bq=RW[sg],ca=v(0,yb+th*.4,-W/2),cb=v(0,yb+th*.4,W/2);for(let i=0;i<nr;i++){const j=(i+1)%nr;T.push(ca,A[j],A[i],cb,Bq[i],Bq[j])}
    for(const z of[-W/2,W/2])box(-L*.55,L*.55,yb-th*.8,H+th*1.2,z-.006,z+.006);
    for(const z of[-W*.3,W*.3])box(-L*.12,L*.12,0,yb+.01,z-.008,z+.008)}
  return{P,T}}
function ppPlace(h){if(M.raw)return msg('Nejdřív převeď import do hry (záložka Kola).');const d=PDEF[st.prim];if(st.pp&&st.pp.kind==='outline')return;if(!st.pp)st.pp={kind:st.prim,L:d[0],W:d[1],H:d[2],yaw:0,pit:0,off:0,col:null};st.pp.p=[h.p.x,h.p.y,h.p.z];drawPP();fxSync();hud()}
function ppMats(pp,mirror){const m=new THREE.Matrix4();if(pp.kind==='outline')return mirror?m.makeScale(1,1,-1):m;const e=new THREE.Euler(0,(mirror?-1:1)*pp.yaw*Math.PI/180,pp.pit*Math.PI/180,'YZX');m.makeRotationFromEuler(e);m.setPosition(pp.p[0],pp.p[1]+pp.off,(mirror?-1:1)*pp.p[2]);if(mirror)m.multiply(new THREE.Matrix4().makeScale(1,1,-1));return m}
function ppList(){const pp=st.pp;if(!pp||!pp.p)return[];const L=[ppMats(pp,false)];const z=pp.kind==='outline'?(pp.pl==='side'?pp.pos:pp.pl==='top'?pp.cv:pp.cu):pp.p[2];if(st.psym&&Math.abs(z)>.02)L.push(ppMats(pp,true));return L}
function drawPP(){if(!three)return;if(three.pg){three.sc.remove(three.pg);three.pg.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material.dispose)o.material.dispose()})}three.pg=null;const pp=st.pp;if(!pp||!pp.p)return;
  const G=ppGeo(pp),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(G.P,3));g.setIndex(G.T);g.computeVertexNormals();
  const c=new THREE.Color($('edPCol').value).convertSRGBToLinear(),mat=new THREE.MeshStandardMaterial({color:c,roughness:.45,metalness:.3,emissive:0xffb41f,emissiveIntensity:.12,side:THREE.DoubleSide});
  const grp=three.pg=new THREE.Group();for(const m of ppList()){const me=new THREE.Mesh(g,mat);me.matrixAutoUpdate=false;me.matrix.copy(m);grp.add(me)}three.sc.add(grp)}
// přidání trojúhelníků do modelu (karoserie): P místa, T indexy, barva (sRGB 0..1), materiál
function appendGeo(P,T,col,mat){const nv0=M.P.length/3,nt0=M.T.length/3,nv=P.length/3,nt=T.length/3;
  const P2=new Float32Array(M.P.length+P.length);P2.set(M.P);P2.set(P,M.P.length);const C2=new Float32Array(M.C.length+P.length);C2.set(M.C);for(let i=0;i<nv;i++)C2.set(col,(nv0+i)*3);
  const T2=new Uint32Array(M.T.length+T.length);T2.set(M.T);for(let i=0;i<T.length;i++)T2[M.T.length+i]=T[i]+nv0;
  const ext=(a,v)=>{const b=new a.constructor(a.length+nt);b.set(a);if(v)b.fill(v,a.length);return b};const mi=matIdx(mat);
  M.tm=ext(M.tm,mi);M.tp=ext(M.tp,0);M.del=ext(M.del,0);if(M.vis)M.vis=ext(M.vis,0);if(M.sel)M.sel=ext(M.sel,0);M.P=P2;M.C=C2;M.T=T2;adj=null;computeCen();return nt0}
function ppAdd(){const pp=st.pp;if(!pp||!pp.p||!M.T)return;snap();const G=ppGeo(pp),col=hexRgb($('edPCol').value),mat=$('edPMat').value,v=new THREE.Vector3();let n=0;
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
    M.tm=ext(M.tm,M.tm[t0]);M.tp=ext(M.tp,M.tp[t0]);M.del=ext(M.del,0);if(M.vis)M.vis=ext(M.vis,0);if(M.sel)M.sel=ext(M.sel,0);M.T=T3;filled++;tris+=nt}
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
// ---------------------------------------------------------------- modelování: výběr ploch, posun, vytažení, řez, dělení, prolínání, vyhlazení se zachováním hran
// Svařené body: vrcholy na stejném místě (zdvojené na švech barev) mají jedno číslo. Řez, dělení, posun i vyhlazení s nimi pracují jako s jedním bodem, takže se síť nikde neroztrhne.
const qk=(x,y,z)=>(Math.round(x*1000)+20000)*1.6e9+(Math.round(y*1000)+20000)*4e4+(Math.round(z*1000)+20000);
function wids(){const P=M.P,nv=P.length/3,id=new Int32Array(nv),map=new Map();let n=0;for(let v=0;v<nv;v++){const k=qk(P[v*3],P[v*3+1],P[v*3+2]);let q=map.get(k);if(q===undefined){q=n++;map.set(k,q)}id[v]=q}return{id,n}}
const SK=67108864,sk=(a,b)=>a<b?a*SK+b:b*SK+a;   // klíč hrany pro řezy (čísla vrcholů)
// stavitel sítě: nové vrcholy a trojúhelníky; změněný trojúhelník si nechá číslo, přidané dostanou vlastnosti (materiál, díl, výběr) od zdrojového
function mbuild(){const nv0=M.P.length/3,nt0=M.T.length/3,NP=[],NC=[],NT=[],NS=[],SET=new Map();
  return{nv0,nt0,
    v(x,y,z,r,g,b){NP.push(x,y,z);NC.push(r,g,b);return nv0+NP.length/3-1},
    p(i,k){return i<nv0?M.P[i*3+k]:NP[(i-nv0)*3+k]},
    set(t,a,b,c){SET.set(t,[a,b,c])},
    add(a,b,c,src){NT.push(a,b,c);NS.push(src);return nt0+NS.length-1},
    get added(){return NS.length},
    commit(){const nv=nv0+NP.length/3,nt=nt0+NS.length;
      if(NP.length){const P=new Float32Array(nv*3);P.set(M.P);P.set(NP,nv0*3);const C=new Float32Array(nv*3);C.set(M.C);C.set(NC,nv0*3);M.P=P;M.C=C}
      const T=new Uint32Array(nt*3);T.set(M.T);for(const[t,a]of SET){T[t*3]=a[0];T[t*3+1]=a[1];T[t*3+2]=a[2]}T.set(NT,nt0*3);M.T=T;
      const ext=a=>{if(!a)return a;const b=new a.constructor(nt);b.set(a.subarray(0,Math.min(a.length,nt0)));for(let i=0;i<NS.length;i++)b[nt0+i]=a[NS[i]];return b};
      M.tm=ext(M.tm);M.tp=ext(M.tp);M.del=ext(M.del);M.vis=ext(M.vis);M.sel=ext(M.sel);adj=null;computeCen()}}}
function meshNew(){if(three&&three.mesh){three.grp.remove(three.mesh);three.mesh.geometry.dispose();three.mesh=null}rebuildMesh();syncUI()}
const needModel=()=>{if(!M.T){msg('Nejdřív otevři auto.');return false}if(M.raw){msg('Nejdřív převeď import do hry (záložka Kola).');return false}return true};
// rozdělení trojúhelníků na hranách: cuts = Map(klíč svařené hrany → {a: svařený bod, t: poměr od bodu a}); 1, 2 i 3 rozdělené hrany, sousedé se dělí s sebou (bez trhlin)
function applyCuts(W,cuts){const T=M.T,P=M.P,C=M.C,id=W.id,WN=W.n,NV=P.length/3,B=mbuild(),mid=new Map(),segs=[],sp=[],S=M.seam;
  const pt=(va,vb,t)=>{const k=va<vb?va*NV+vb:vb*NV+va;let q=mid.get(k);if(q!==undefined)return q;if(va>vb){const s=va;va=vb;vb=s;t=1-t}const isS=S&&S.has(sk(va,vb));
    q=B.v(P[va*3]+(P[vb*3]-P[va*3])*t,P[va*3+1]+(P[vb*3+1]-P[va*3+1])*t,P[va*3+2]+(P[vb*3+2]-P[va*3+2])*t,C[va*3]+(C[vb*3]-C[va*3])*t,C[va*3+1]+(C[vb*3+1]-C[va*3+1])*t,C[va*3+2]+(C[vb*3+2]-C[va*3+2])*t);mid.set(k,q);if(isS)sp.push(va,q,q,vb);return q};
  const d2=(a,b)=>{let s=0;for(let k=0;k<3;k++){const d=B.p(a,k)-B.p(b,k);s+=d*d}return s};
  const n=M.del.length,v=[0,0,0],w=[0,0,0],c=[0,0,0],tt=[0,0,0];let ns=0;
  for(let t=0;t<n;t++){if(M.del[t])continue;let k=0;for(let i=0;i<3;i++){v[i]=T[t*3+i];w[i]=id[v[i]]}
    for(let i=0;i<3;i++){const a=w[i],b=w[(i+1)%3];if(a===b){c[i]=0;continue}const e=cuts.get(a<b?a*WN+b:b*WN+a);if(e){c[i]=1;tt[i]=e.a===a?e.t:1-e.t;k++}else c[i]=0}
    if(!k)continue;ns++;
    if(k===1){const i=c[0]?0:c[1]?1:2,a=v[i],b=v[(i+1)%3],cc=v[(i+2)%3],m=pt(a,b,tt[i]);B.set(t,a,m,cc);B.add(m,b,cc,t);segs.push(m,cc)}
    else if(k===2){const s=!c[2]?1:!c[0]?2:0,i0=(s+2)%3,v0=v[i0],v1=v[s],v2=v[(s+1)%3],m01=pt(v0,v1,tt[i0]),m12=pt(v1,v2,tt[s]);B.set(t,m01,v1,m12);
      if(d2(v0,m12)<=d2(m01,v2)){B.add(v0,m01,m12,t);B.add(v0,m12,v2,t)}else{B.add(v0,m01,v2,t);B.add(m01,m12,v2,t)}segs.push(m01,m12)}
    else{const m01=pt(v[0],v[1],tt[0]),m12=pt(v[1],v[2],tt[1]),m20=pt(v[2],v[0],tt[2]);B.set(t,v[0],m01,m20);B.add(m01,v[1],m12,t);B.add(m20,m12,v[2],t);B.add(m01,m12,m20,t)}}
  B.commit();if(sp.length)seamAdd(sp);return{segs,ns,add:B.added,nv0:B.nv0}}
function seamAdd(list){if(!M.seam)M.seam=new Set();for(let i=0;i<list.length;i+=2)M.seam.add(sk(list[i],list[i+1]))}
// hrany ze znaménkové funkce: řez tam, kde f mění znaménko; body velmi blízko řezu se přichytí (žádné tenké střípky)
function cutsFromField(W,tris,fv,ok){const T=M.T,id=W.id,WN=W.n,seen=new Set(),E=[],zero=new Uint8Array(W.n);
  for(const t of tris){if(M.del[t])continue;for(let i=0;i<3;i++){const va=T[t*3+i],vb=T[t*3+(i+1)%3],a=id[va],b=id[vb];if(a===b)continue;const k=a<b?a*WN+b:b*WN+a;if(seen.has(k))continue;seen.add(k);
    const da=fv(va),db=fv(vb);if(!(da*db<0))continue;const s=da/(da-db);if(ok&&!ok(va,vb,s))continue;if(s<.04)zero[a]=1;else if(s>.96)zero[b]=1;E.push(k,a,b,va,vb)}}
  const cuts=new Map();for(let i=0;i<E.length;i+=5){const a=E[i+1],b=E[i+2];if(zero[a]||zero[b])continue;const va=E[i+3],vb=E[i+4],da=fv(va),db=fv(vb);cuts.set(E[i],{a,t:da/(da-db)})}
  // hrany ležící přímo na řezu (oba konce přichycené) – kvůli kbelíku, ať se na řezu zastaví
  const on=[];for(const t of tris){if(M.del[t])continue;for(let i=0;i<3;i++){const va=T[t*3+i],vb=T[t*3+(i+1)%3];if(zero[id[va]]&&zero[id[vb]]&&(!ok||ok(va,vb,.5)))on.push(va,vb)}}
  return{cuts,zero,on}}

// ---- výběr ----
function selArr(){const n=M.del.length;if(!M.sel||M.sel.length!==n)M.sel=new Uint8Array(n);return M.sel}
function selList(){const out=[];if(!M.sel||M.sel.length!==M.del.length)return out;for(let t=0;t<M.sel.length;t++)if(M.sel[t]&&!M.del[t])out.push(t);return out}
function selDraw(){if(!three)return;if(three.selMesh){three.grp.remove(three.selMesh);three.selMesh.geometry.dispose();three.selMesh=null}
  const on=st.tab==='model'&&three.mesh&&M.sel&&M.sel.length===M.del.length;if(!on){selInfo();return}const ts=selList();selInfo(ts.length);if(!ts.length)return;
  const T=M.T,hi=new Uint32Array(ts.length*3);ts.forEach((t,i)=>{hi[i*3]=T[t*3];hi[i*3+1]=T[t*3+1];hi[i*3+2]=T[t*3+2]});
  const g=new THREE.BufferGeometry();g.setAttribute('position',three.mesh.geometry.attributes.position);g.setIndex(new THREE.BufferAttribute(hi,1));g.computeBoundingSphere();
  three.selMesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xff7a1a,transparent:true,opacity:.42,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,toneMapped:false}));three.selMesh.raycast=()=>{};three.selMesh.renderOrder=3;three.grp.add(three.selMesh)}
function selInfo(n){const e=$('edSelInfo');if(!e)return;if(n==null)n=selList().length;e.textContent=n?'Vybráno '+n.toLocaleString('cs')+' trojúhelníků'+(XS?' · úprava běží – „Použít“ ji potvrdí':''):'Nic není vybráno.';
  document.querySelectorAll('.edNeedSel').forEach(b=>b.disabled=!n)}
// sousedství přes svařené body (vrchol → trojúhelníky)
function wVT(W){const id=W.id,T=M.T,n=M.del.length,cnt=new Int32Array(W.n+1);for(let t=0;t<n;t++){if(M.del[t])continue;for(let j=0;j<3;j++)cnt[id[T[t*3+j]]+1]++}for(let i=0;i<W.n;i++)cnt[i+1]+=cnt[i];
  const vt=new Int32Array(cnt[W.n]),f=cnt.slice();for(let t=0;t<n;t++){if(M.del[t])continue;for(let j=0;j<3;j++)vt[f[id[T[t*3+j]]]++]=t}return{s:cnt,vt}}
function wFlood(t0,ok){const W=wids(),A=wVT(W),id=W.id,n=M.del.length,seen=new Uint8Array(n),q=[t0],out=[];seen[t0]=1;
  while(q.length){const t=q.pop();out.push(t);for(let j=0;j<3;j++){const w=id[M.T[t*3+j]];for(let k=A.s[w];k<A.s[w+1];k++){const u=A.vt[k];if(seen[u])continue;seen[u]=1;if(ok(u))q.push(u)}}}return out}
// sousedství přes hrany (svařené) – kbelík, který se zastaví na řezu
function wEdges(W){const id=W.id,WN=W.n,T=M.T,n=M.del.length,E=new Map();for(let t=0;t<n;t++){if(M.del[t])continue;for(let i=0;i<3;i++){const a=id[T[t*3+i]],b=id[T[t*3+(i+1)%3]];if(a===b)continue;const k=a<b?a*WN+b:b*WN+a,e=E.get(k);if(e===undefined)E.set(k,t);else if(typeof e==='number')E.set(k,[e,t]);else e.push(t)}}return E}
function sFlood(t0,ok){const W=wids(),E=wEdges(W),id=W.id,WN=W.n,T=M.T,S=M.seam,n=M.del.length,seen=new Uint8Array(n),q=[t0],out=[];seen[t0]=1;
  while(q.length){const t=q.pop();out.push(t);for(let i=0;i<3;i++){const va=T[t*3+i],vb=T[t*3+(i+1)%3];if(S&&S.has(sk(va,vb)))continue;const a=id[va],b=id[vb],e=E.get(a<b?a*WN+b:b*WN+a);if(e===undefined)continue;
    for(const u of typeof e==='number'?[e]:e){if(seen[u]||M.del[u])continue;seen[u]=1;if(ok(u))q.push(u)}}}return out}
// zrcadlový protějšek trojúhelníků (podle těžiště, mřížka 1 cm)
function mirrorMap(){const n=M.del.length,G=new Map(),key=(x,y,z)=>(x+3000)*36e6+(y+3000)*6000+(z+3000);for(let t=0;t<n;t++){if(M.del[t])continue;const k=key(Math.round(cen[t*3]*100),Math.round(cen[t*3+1]*100),Math.round(cen[t*3+2]*100));let a=G.get(k);if(!a)G.set(k,a=[]);a.push(t)}
  return t=>{const x=cen[t*3],y=cen[t*3+1],z=-cen[t*3+2],ix=Math.round(x*100),iy=Math.round(y*100),iz=Math.round(z*100);let best=-1,bd=1e-4;
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){const L=G.get(key(ix+a,iy+b,iz+c));if(!L)continue;for(const u of L){const d=(cen[u*3]-x)**2+(cen[u*3+1]-y)**2+(cen[u*3+2]-z)**2;if(d<bd){bd=d;best=u}}}return best}}
function selSet(ts,on){const S=selArr();for(const t of ts)S[t]=on?1:0}
function selOp(k){if(!M.T)return;xsEnd();const S=selArr(),n=M.del.length;
  if(k==='all'){for(let t=0;t<n;t++)S[t]=M.del[t]?0:1}
  else if(k==='none')S.fill(0);
  else if(k==='inv'){for(let t=0;t<n;t++)S[t]=M.del[t]?0:S[t]?0:1}
  else if(k==='grow'||k==='shrink'){const W=wids(),id=W.id,T=M.T,mark=new Uint8Array(W.n);
    if(k==='grow'){for(let t=0;t<n;t++)if(S[t]&&!M.del[t])for(let j=0;j<3;j++)mark[id[T[t*3+j]]]=1;for(let t=0;t<n;t++)if(!M.del[t]&&!S[t]&&(mark[id[T[t*3]]]||mark[id[T[t*3+1]]]||mark[id[T[t*3+2]]]))S[t]=1}
    else{for(let t=0;t<n;t++)if(!S[t]&&!M.del[t])for(let j=0;j<3;j++)mark[id[T[t*3+j]]]=1;const out=[];for(let t=0;t<n;t++)if(S[t]&&(mark[id[T[t*3]]]||mark[id[T[t*3+1]]]||mark[id[T[t*3+2]]]))out.push(t);for(const t of out)S[t]=0}}
  else if(k==='mirror'){const mf=mirrorMap(),add=[];for(let t=0;t<n;t++)if(S[t]&&!M.del[t]){const m=mf(t);if(m>=0)add.push(m)}for(const t of add)S[t]=1}
  else if(k==='mat'){const mi=M.mats.indexOf($('edSelMat').value);if(mi<0)return msg('Tenhle materiál na modelu není.');let c=0;for(let t=0;t<n;t++)if(!M.del[t]&&M.tm[t]===mi){S[t]=st.selSub?0:1;c++}if(!c)return msg('Tenhle materiál na modelu není.')}
  selDraw()}
function selClick(h){if(!M.T)return;xsEnd();const seeds=[h.t];if(st.selSym){const m=mirrorMap()(h.t);if(m>=0&&m!==h.t)seeds.push(m)}let c=0;
  for(const s of seeds){const ts=st.tool==='selpart'?wFlood(s,()=>true):wFlood(s,u=>M.tm[u]===M.tm[s]&&M.tp[u]===M.tp[s]);selSet(ts,!st.selSub);c+=ts.length}
  selDraw();msg((st.selSub?'Odebráno ':'Vybráno ')+c.toLocaleString('cs')+' trojúhelníků',2500)}

// ---- posun / otočení / měřítko / ohnutí / zúžení výběru (náhled naživo, „Použít“ potvrdí) ----
const XP0={tx:0,ty:0,tz:0,rx:0,ry:0,rz:0,s:100,sx:100,sy:100,sz:100,bend:0,taper:0};
const XP=Object.assign({bdir:'v',soft:0},XP0);
let XS=null;
function xsStart(){if(XS)return XS;if(!needModel())return null;const ts=selList();if(!ts.length){msg('Nejdřív vyber plochy (štětec, kus nebo materiál).');return null}
  snap();const W=wids(),id=W.id,T=M.T,P=M.P,nv=P.length/3,inW=new Uint8Array(W.n);for(const t of ts)for(let j=0;j<3;j++)inW[id[T[t*3+j]]]=1;
  // rozměry a střed výběru (při souměrné úpravě jen pravá strana z ≥ 0)
  let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],pn=[1e9,1e9,1e9],px=[-1e9,-1e9,-1e9],pos=0;
  for(let v=0;v<nv;v++){if(!inW[id[v]])continue;for(let k=0;k<3;k++){const x=P[v*3+k];if(x<mn[k])mn[k]=x;if(x>mx[k])mx[k]=x}if(P[v*3+2]>=-.001){pos++;for(let k=0;k<3;k++){const x=P[v*3+k];if(x<pn[k])pn[k]=x;if(x>px[k])px[k]=x}}}
  const sym=!!st.xsym;let lo=mn,hi=mx;if(sym){if(pos){lo=pn;hi=px}else{lo=[mn[0],mn[1],-mx[2]];hi=[mx[0],mx[1],-mn[2]]}}
  const c=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2],h=[(hi[0]-lo[0])/2||.001,(hi[1]-lo[1])/2||.001,(hi[2]-lo[2])/2||.001];
  // měkký okraj: okolí výběru se hýbe s ním, s plynulým útlumem do zadané vzdálenosti
  const soft=XP.soft/100,vids=[],wt=[];let grid=null,cs=0;
  if(soft>0){cs=soft/2;grid=new Map();const gk=(i,j,k)=>(i+4000)*64e6+(j+4000)*8000+(k+4000);for(let v=0;v<nv;v++){if(!inW[id[v]])continue;const i=Math.floor(P[v*3]/cs),j=Math.floor(P[v*3+1]/cs),k=Math.floor(P[v*3+2]/cs),q=gk(i,j,k);let a=grid.get(q);if(!a)grid.set(q,a=[]);if(a.length<64)a.push(v)}
    grid.q=(x,y,z)=>{const i0=Math.floor(x/cs),j0=Math.floor(y/cs),k0=Math.floor(z/cs);let best=1e9;for(let i=i0-2;i<=i0+2;i++)for(let j=j0-2;j<=j0+2;j++)for(let k=k0-2;k<=k0+2;k++){const a=grid.get(gk(i,j,k));if(!a)continue;for(const v of a){const d=(P[v*3]-x)**2+(P[v*3+1]-y)**2+(P[v*3+2]-z)**2;if(d<best)best=d}}return Math.sqrt(best)}}
  for(let v=0;v<nv;v++){if(inW[id[v]]){vids.push(v);wt.push(1);continue}if(!grid)continue;const x=P[v*3],y=P[v*3+1],z=P[v*3+2];if(x<mn[0]-soft||x>mx[0]+soft||y<mn[1]-soft||y>mx[1]+soft||z<mn[2]-soft||z>mx[2]+soft)continue;
    const d=grid.q(x,y,z);if(d<soft){const u=d/soft;vids.push(v);wt.push(1-u*u*(3-2*u))}}
  const base=new Float32Array(vids.length*3);vids.forEach((v,i)=>{base[i*3]=P[v*3];base[i*3+1]=P[v*3+1];base[i*3+2]=P[v*3+2]});
  const A=h[0]>=h[1]&&h[0]>=h[2]?0:h[2]>=h[1]?2:1;   // hlavní osa (ohnutí, zúžení) = nejdelší rozměr výběru
  XS={vids:Int32Array.from(vids),wt:Float32Array.from(wt),base,c,h,A,sym};selInfo();return XS}
function xsF(X,x,y,z,o){const q=[x-X.c[0],y-X.c[1],z-X.c[2]],s=XP.s/100;q[0]*=s*XP.sx/100;q[1]*=s*XP.sy/100;q[2]*=s*XP.sz/100;
  const A=X.A,hA=X.h[A]*s*[XP.sx,XP.sy,XP.sz][A]/100||.001,O=[0,1,2].filter(k=>k!==A);
  if(XP.taper){const u=Math.max(-1,Math.min(1,q[A]/hA)),f=1-XP.taper/100*(u+1)/2;for(const k of O)q[k]*=f}
  const th=XP.bend*Math.PI/180;if(Math.abs(th)>1e-4){const B=XP.bdir==='v'?(A===1?0:1):(A===0?2:A===2?0:2),R=2*hA/th,a=q[A],b=q[B],ph=a/R;q[A]=(R-b)*Math.sin(ph);q[B]=R-(R-b)*Math.cos(ph)}
  const m=xsF.rot;if(m){const e=m.elements,x=q[0],y=q[1],z=q[2];q[0]=e[0]*x+e[4]*y+e[8]*z;q[1]=e[1]*x+e[5]*y+e[9]*z;q[2]=e[2]*x+e[6]*y+e[10]*z}
  o[0]=X.c[0]+q[0]+XP.tx/100;o[1]=X.c[1]+q[1]+XP.ty/100;o[2]=X.c[2]+q[2]+XP.tz/100}
function xsApply(){const X=xsStart();if(!X)return;const P=M.P,o=[0,0,0];xsF.rot=XP.rx||XP.ry||XP.rz?new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(XP.rx*Math.PI/180,XP.ry*Math.PI/180,XP.rz*Math.PI/180,'XYZ')):null;
  for(let i=0;i<X.vids.length;i++){const v=X.vids[i],w=X.wt[i],x=X.base[i*3],y=X.base[i*3+1],z=X.base[i*3+2];
    if(X.sym){if(z>.001)xsF(X,x,y,z,o);else if(z<-.001){xsF(X,x,y,-z,o);o[2]=-o[2]}else{xsF(X,x,y,z,o);o[2]=0}}else xsF(X,x,y,z,o);
    P[v*3]=x+(o[0]-x)*w;P[v*3+1]=y+(o[1]-y)*w;P[v*3+2]=z+(o[2]-z)*w}
  rebuildMesh(true);if(three.mesh)three.mesh.geometry.computeVertexNormals()}
function xsReset(){Object.assign(XP,XP0);xsUI()}
function xsEnd(){if(!XS)return;XS=null;xsReset();computeCen();adj=null;rebuildMesh()}
function xsCancel(){if(!XS)return;const X=XS,P=M.P;for(let i=0;i<X.vids.length;i++){const v=X.vids[i];P[v*3]=X.base[i*3];P[v*3+1]=X.base[i*3+1];P[v*3+2]=X.base[i*3+2]}XS=null;U.stack.pop();xsReset();computeCen();rebuildMesh();syncUI()}
const XF=[['edXtx','tx',' cm'],['edXty','ty',' cm'],['edXtz','tz',' cm'],['edXrx','rx','°'],['edXry','ry','°'],['edXrz','rz','°'],['edXs','s',' %'],['edXsx','sx',' %'],['edXsy','sy',' %'],['edXsz','sz',' %'],['edXb','bend','°'],['edXtp','taper',' %'],['edXsoft','soft',' cm']];
function xsUI(){for(const[id,f,u]of XF){const e=$(id);if(!e)continue;e.value=XP[f];const o=$(id+'o');if(o)o.textContent=(Math.round(XP[f]*10)/10)+u}if($('edXbd'))$('edXbd').value=XP.bdir;selInfo()}
// tažení výběru v náhledu (rovina obrazovky)
function moveDrag(dx,dy){const X=xsStart();if(!X)return;const cam=three.cam,cv=$('edCv'),c=new THREE.Vector3(X.c[0]+XP.tx/100,X.c[1]+XP.ty/100,X.c[2]+XP.tz/100);
  const k=2*cam.position.distanceTo(c)*Math.tan(cam.fov*Math.PI/360)/Math.max(1,cv.clientHeight)*100,R=new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,0),Uv=new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,1);
  XP.tx+=(R.x*dx-Uv.x*dy)*k;XP.ty+=(R.y*dx-Uv.y*dy)*k;XP.tz+=(R.z*dx-Uv.z*dy)*k;xsApply();xsUI()}

// ---- vytažení, kopie, oddělení, smazání výběru ----
function faceN(t,o){const T=M.T,P=M.P,a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],wx=P[c]-P[a],wy=P[c+1]-P[a+1],wz=P[c+2]-P[a+2];o[0]=uy*wz-uz*wy;o[1]=uz*wx-ux*wz;o[2]=ux*wy-uy*wx;return o}
function selExtrude(){if(!needModel())return;xsEnd();const ts=selList();if(!ts.length)return msg('Nejdřív vyber plochy.');const d=(+$('edXe').value||0)/100;if(Math.abs(d)<.0005)return msg('Nastav, o kolik vytáhnout.');snap();
  const W=wids(),id=W.id,WN=W.n,T=M.T,P=M.P,C=M.C,E=new Map(),sym=!!st.xsym,nP=[0,0,0],nN=[0,0,0],f=[0,0,0];
  for(const t of ts){for(let i=0;i<3;i++){const a=id[T[t*3+i]],b=id[T[t*3+(i+1)%3]],k=a<b?a*WN+b:b*WN+a;E.set(k,(E.get(k)||0)+1)}faceN(t,f);const s=sym&&cen[t*3+2]<-.001?nN:nP;s[0]+=f[0];s[1]+=f[1];s[2]+=f[2]}
  const nrm=a=>{const l=Math.hypot(a[0],a[1],a[2]);if(l>1e-12){a[0]/=l;a[1]/=l;a[2]/=l}return l>1e-12};const okP=nrm(nP),okN=nrm(nN);
  if(!okP&&okN){nP[0]=nN[0];nP[1]=nN[1];nP[2]=-nN[2]}if(!okN){nN[0]=nP[0];nN[1]=nP[1];nN[2]=-nP[2]}if(!okP&&!okN)return msg('Výběr nemá žádnou plochu.');
  const B=mbuild(),map=new Map(),nv=v=>{let q=map.get(v);if(q!==undefined)return q;const z=P[v*3+2];let dir=nP;if(sym){if(z<-.001)dir=nN;else if(z<=.001){const l=Math.hypot(nP[0],nP[1])||1;dir=[nP[0]/l,nP[1]/l,0]}}
    q=B.v(P[v*3]+dir[0]*d,P[v*3+1]+dir[1]*d,P[v*3+2]+dir[2]*d,C[v*3],C[v*3+1],C[v*3+2]);map.set(v,q);return q};
  let walls=0;for(const t of ts){const a=T[t*3],b=T[t*3+1],c=T[t*3+2],a2=nv(a),b2=nv(b),c2=nv(c);
    for(const[x,y,x2,y2]of[[a,b,a2,b2],[b,c,b2,c2],[c,a,c2,a2]]){const wa=id[x],wb=id[y];if(E.get(wa<wb?wa*WN+wb:wb*WN+wa)!==1)continue;if(d>=0){B.add(x,y,y2,t);B.add(x,y2,x2,t)}else{B.add(x,y2,y,t);B.add(x,x2,y2,t)}walls+=2}
    B.set(t,a2,b2,c2)}
  const nt0=B.nt0;B.commit();for(let t=nt0;t<M.sel.length;t++)M.sel[t]=0;meshNew();msg('Vytaženo o '+Math.round(d*1000)/10+' cm (+'+walls+' trojúhelníků bočnic). Výběr zůstal na vytažené ploše.',5000)}
function selDup(){if(!needModel())return;xsEnd();const ts=selList();if(!ts.length)return msg('Nejdřív vyber plochy.');snap();const T=M.T,P=M.P,C=M.C,B=mbuild(),map=new Map(),nv=v=>{let q=map.get(v);if(q===undefined){q=B.v(P[v*3],P[v*3+1],P[v*3+2],C[v*3],C[v*3+1],C[v*3+2]);map.set(v,q)}return q};
  for(const t of ts)B.add(nv(T[t*3]),nv(T[t*3+1]),nv(T[t*3+2]),t);B.commit();for(const t of ts)M.sel[t]=0;meshNew();msg('Výběr zkopírován – kopie je vybraná, posuň ji posuvníky nebo tažením.',5000)}
function selDetach(){if(!needModel())return;xsEnd();const ts=selList();if(!ts.length)return msg('Nejdřív vyber plochy.');snap();const T=M.T,P=M.P,C=M.C,n=M.del.length,used=new Uint8Array(P.length/3);
  for(let t=0;t<n;t++)if(!M.del[t]&&!M.sel[t])for(let j=0;j<3;j++)used[T[t*3+j]]=1;const B=mbuild(),map=new Map();let k=0;
  for(const t of ts){const v=[T[t*3],T[t*3+1],T[t*3+2]];let ch=false;for(let j=0;j<3;j++){if(!used[v[j]])continue;let q=map.get(v[j]);if(q===undefined){q=B.v(P[v[j]*3],P[v[j]*3+1],P[v[j]*3+2],C[v[j]*3],C[v[j]*3+1],C[v[j]*3+2]);map.set(v[j],q);k++}v[j]=q;ch=true}if(ch)B.set(t,v[0],v[1],v[2])}
  B.commit();meshNew();msg(k?'Výběr oddělen od zbytku ('+k+' vrcholů zdvojeno) – teď ho jde posunout, aniž by táhl okolí.':'Výběr už je samostatný kus.',5000)}
function selDel(){if(!needModel())return;xsEnd();const ts=selList();if(!ts.length)return msg('Nejdřív vyber plochy.');snap();for(const t of ts){M.del[t]=1;M.sel[t]=0}rebuildMesh();msg('Smazáno '+ts.length.toLocaleString('cs')+' trojúhelníků (Ctrl+Z vrátí).',4000)}

// ---- řez nožem: body na povrchu, rovina řezu = úsečka + směr pohledu ----
function knifeSeg(p0,p1,eye){const u=p1.clone().sub(p0),len=u.length();if(len<.004)return 0;u.divideScalar(len);
  const mid=p0.clone().add(p1).multiplyScalar(.5),vd=mid.clone().sub(eye).normalize(),nm=new THREE.Vector3().crossVectors(u,vd);if(nm.length()<1e-6)return 0;nm.normalize();
  const D=Math.min(.5,Math.max(.06,len*.3)),P=M.P,T=M.T,n=M.del.length,W=wids();
  // kandidáti: trojúhelníky, které mohou zasahovat do okolí úsečky
  const tris=[],R=len/2+D;for(let t=0;t<n;t++){if(M.del[t])continue;const cx=cen[t*3],cy=cen[t*3+1],cz=cen[t*3+2];let r=0;for(let j=0;j<3;j++){const v=T[t*3+j]*3;r=Math.max(r,(P[v]-cx)**2+(P[v+1]-cy)**2+(P[v+2]-cz)**2)}
    const dd=(cx-mid.x)**2+(cy-mid.y)**2+(cz-mid.z)**2,lim=R+Math.sqrt(r);if(dd<lim*lim)tris.push(t)}
  const fv=v=>(P[v*3]-p0.x)*nm.x+(P[v*3+1]-p0.y)*nm.y+(P[v*3+2]-p0.z)*nm.z;
  const ok=(va,vb,s)=>{const qx=P[va*3]+(P[vb*3]-P[va*3])*s-p0.x,qy=P[va*3+1]+(P[vb*3+1]-P[va*3+1])*s-p0.y,qz=P[va*3+2]+(P[vb*3+2]-P[va*3+2])*s-p0.z,a=qx*u.x+qy*u.y+qz*u.z;if(a<-1e-5||a>len+1e-5)return false;
    const ex=qx-u.x*a,ey=qy-u.y*a,ez=qz-u.z*a;return ex*ex+ey*ey+ez*ez<D*D};
  const F=cutsFromField(W,tris,fv,ok);const r=F.cuts.size?applyCuts(W,F.cuts):{segs:[],ns:0};seamAdd(r.segs);seamAdd(F.on);return r.ns+F.on.length/2}
const KN={pts:[],pl:null},LY={d:2};   // LY = vrstvy skla / zrcátek (odsazení mm)
function ptsDraw(){if(!three)return;if(three.kl){three.sc.remove(three.kl);three.kl.traverse(o=>{if(o.geometry)o.geometry.dispose()})}three.kl=null;
  const draw=(pts,closed,col)=>{if(!pts.length)return;const g=new THREE.Group(),m=new THREE.LineBasicMaterial({color:col,depthTest:false,transparent:true}),sm=new THREE.MeshBasicMaterial({color:col,depthTest:false,transparent:true}),sg=new THREE.SphereGeometry(.012,8,6);
    const arr=pts.map(p=>p.clone?p:new THREE.Vector3(...p));if(arr.length>1){const lg=new THREE.BufferGeometry().setFromPoints(closed?arr.concat([arr[0]]):arr);const l=new THREE.Line(lg,m);l.renderOrder=6;g.add(l)}
    for(const p of arr){const s=new THREE.Mesh(sg,sm);s.position.copy(p);s.renderOrder=6;g.add(s)}three.sc.add(g);three.kl=g};
  if(KN.pts.length)draw(KN.pts.map(k=>k.p),false,0xffe14a);else if(OL.pts.length)draw(OL.pts.map(p=>olW(p)),OL.pts.length>2,0x4ae0ff);kbtns()}
function kbtns(){const k=KN.pts.length,o=OL.pts.length,d=(id,v)=>{const e=$(id);if(e)e.disabled=v};d('edKgo',k<2);d('edKbk',!k);d('edKno',!k);d('edWgo',k<3);d('edWbk',!k);d('edWno',!k);d('edOgo',o<3);d('edObk',!o);d('edOno',!o)}
function knifeClick(e){const h=pick(e);if(!h)return msg('Klikni na povrch auta.',2000);const r=$('edCv').getBoundingClientRect(),sx=e.clientX-r.left,sy=e.clientY-r.top;
  const L=KN.pts[KN.pts.length-1],F=KN.pts[0];if(L&&Math.hypot(L.sx-sx,L.sy-sy)<9&&KN.pts.length>=2)return ptsDone();
  if(F&&KN.pts.length>=3&&Math.hypot(F.sx-sx,F.sy-sy)<12){KN.pts.push({p:F.p.clone(),eye:three.cam.position.clone(),sx:F.sx,sy:F.sy});return ptsDone()}   // klik na první bod = uzavřený řez
  KN.pts.push({p:h.p.clone(),eye:three.cam.position.clone(),sx,sy});ptsDraw();hud()}
// vložit bod řezu jako vrchol sítě (do trojúhelníku, na hranu, nebo použít blízký vrchol) – řez pak končí a navazuje přesně v kliknutých bodech
function insertPoint(p){const T=M.T,P=M.P,C=M.C,o=[0,0,0];let best=-1,bd=4e-4,bq=null;for(const t of trisNear(p,.3)){cpTri(p.x,p.y,p.z,P,T[t*3]*3,T[t*3+1]*3,T[t*3+2]*3,o);const d=(o[0]-p.x)**2+(o[1]-p.y)**2+(o[2]-p.z)**2;if(d<bd){bd=d;best=t;bq=o.slice()}}
  if(best<0)return -1;const v=[T[best*3],T[best*3+1],T[best*3+2]],X=i=>[P[i*3],P[i*3+1],P[i*3+2]],dd=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  for(const i of v)if(dd(X(i),bq)<.002)return i;
  const A=X(v[0]),Bv=X(v[1]),Cv=X(v[2]),cr=(a,b,c)=>{const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],wx=c[0]-a[0],wy=c[1]-a[1],wz=c[2]-a[2];return Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx)},ar=cr(A,Bv,Cv)||1e-12;
  const bc=[cr(bq,Bv,Cv)/ar,cr(A,bq,Cv)/ar,cr(A,Bv,bq)/ar];const mi=bc.indexOf(Math.min(...bc));
  if(bc[mi]<.03){const a=v[(mi+1)%3],b=v[(mi+2)%3],t=Math.max(.01,Math.min(.99,dd(X(a),bq)/(dd(X(a),X(b))||1))),W=wids(),wa=W.id[a],wb=W.id[b];if(wa===wb)return a;const nv0=P.length/3;applyCuts(W,new Map([[wa<wb?wa*W.n+wb:wb*W.n+wa,{a:wa,t}]]));
    let q=-1,qd=1e9;for(let i=nv0;i<M.P.length/3;i++){const d=(M.P[i*3]-bq[0])**2+(M.P[i*3+1]-bq[1])**2+(M.P[i*3+2]-bq[2])**2;if(d<qd){qd=d;q=i}}return q}
  const B=mbuild(),c=k=>C[v[0]*3+k]*bc[0]+C[v[1]*3+k]*bc[1]+C[v[2]*3+k]*bc[2],q=B.v(bq[0],bq[1],bq[2],c(0),c(1),c(2));B.set(best,v[0],v[1],q);B.add(v[1],v[2],q,best);B.add(v[2],v[0],q,best);B.commit();return q}
function knifeDo(){if(KN.pts.length<2||!needModel())return;xsEnd();snap();let n=0;const mir=st.ksym&&KN.pts.some(k=>Math.abs(k.p.z)>.02);
  const lines=[KN.pts.map(k=>({p:k.p.clone(),eye:k.eye.clone()}))];if(mir)lines.push(KN.pts.map(k=>({p:new THREE.Vector3(k.p.x,k.p.y,-k.p.z),eye:new THREE.Vector3(k.eye.x,k.eye.y,-k.eye.z)})));
  // nejdřív vložit všechny body, pak řezat mezi skutečnými polohami vložených vrcholů
  for(const L of lines)for(const k of L){const q=insertPoint(k.p);if(q>=0)k.p.set(M.P[q*3],M.P[q*3+1],M.P[q*3+2])}
  for(const L of lines)for(let i=1;i<L.length;i++)n+=knifeSeg(L[i-1].p,L[i].p,L[i-1].eye.clone().add(L[i].eye).multiplyScalar(.5));KN.pts=[];ptsDraw();meshNew();msg(n?'Řez hotový: rozděleno '+n.toLocaleString('cs')+' trojúhelníků'+(mir?' (souměrně na obou stranách)':'')+'. Teď natři materiál – kbelík se na řezu zastaví.':'Řez nic nerozdělil – klikni body přímo na povrch, přes plochy, které chceš rozdělit.',6000)}
// jemné dělení: hrany delší než zadaná jemnost se rozpůlí (i u sousedů, aby nevznikly trhliny)
function subdivTris(ts){const L=st.subLen/100,L2=L*L,W=wids(),id=W.id,WN=W.n,P=M.P,T=M.T,cuts=new Map();
  for(const t of ts){if(M.del[t])continue;for(let i=0;i<3;i++){const a=T[t*3+i],b=T[t*3+(i+1)%3],l=(P[a*3]-P[b*3])**2+(P[a*3+1]-P[b*3+1])**2+(P[a*3+2]-P[b*3+2])**2;if(l<=L2)continue;const wa=id[a],wb=id[b];if(wa===wb)continue;const k=wa<wb?wa*WN+wb:wb*WN+wa;if(!cuts.has(k))cuts.set(k,{a:wa,t:.5})}}
  if(!cuts.size)return 0;return applyCuts(W,cuts).add}
function subdivAt(p){const ts=trisNear(p,st.radius);return subdivTris(ts)}
function selSubdiv(){if(!needModel())return;xsEnd();let ts=selList();if(!ts.length)return msg('Nejdřív vyber plochy.');snap();let add=0;for(let r=0;r<5;r++){const a=subdivTris(ts);if(!a)break;add+=a;ts=selList();if(M.T.length/3>1.6e6)break}
  meshNew();msg(add?'Výběr jemně rozdělen (+'+add.toLocaleString('cs')+' trojúhelníků).':'Všechny hrany výběru už jsou kratší než zadaná jemnost.',5000)}

// ---- prolínání ploch: znaménková vzdálenost výběru k povrchu ostatních ploch ----
function cpTri(px,py,pz,P,a,b,c,o){const ax=P[a],ay=P[a+1],az=P[a+2],abx=P[b]-ax,aby=P[b+1]-ay,abz=P[b+2]-az,acx=P[c]-ax,acy=P[c+1]-ay,acz=P[c+2]-az,apx=px-ax,apy=py-ay,apz=pz-az;
  const d1=abx*apx+aby*apy+abz*apz,d2=acx*apx+acy*apy+acz*apz;let v,w;
  if(d1<=0&&d2<=0){v=0;w=0}else{const bpx=px-P[b],bpy=py-P[b+1],bpz=pz-P[b+2],d3=abx*bpx+aby*bpy+abz*bpz,d4=acx*bpx+acy*bpy+acz*bpz;
    if(d3>=0&&d4<=d3){v=1;w=0}else{const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0){v=d1/(d1-d3);w=0}else{const cpx=px-P[c],cpy=py-P[c+1],cpz=pz-P[c+2],d5=abx*cpx+aby*cpy+abz*cpz,d6=acx*cpx+acy*cpy+acz*cpz;
      if(d6>=0&&d5<=d6){v=0;w=1}else{const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){v=0;w=d2/(d2-d6)}else{const va=d3*d6-d5*d4;
        if(va<=0&&d4-d3>=0&&d5-d6>=0){const k=(d4-d3)/((d4-d3)+(d5-d6));v=1-k;w=k}else{const dn=1/(va+vb+vc);v=vb*dn;w=vc*dn}}}}}}
  o[0]=ax+abx*v+acx*w;o[1]=ay+aby*v+acy*w;o[2]=az+abz*v+acz*w}
function sdSel(W,ts,R){const id=W.id,T=M.T,P=M.P,n=M.del.length,S=M.sel,flip=st.isoFlip?-1:1,vw=new Map();let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
  for(const t of ts)for(let j=0;j<3;j++){const v=T[t*3+j],w=id[v];if(!vw.has(w))vw.set(w,v);for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],P[v*3+k]-R);mx[k]=Math.max(mx[k],P[v*3+k]+R)}}
  const cs=Math.max(R,.01),G=new Map(),gk=(i,j,k)=>(i+4000)*64e6+(j+4000)*8000+(k+4000);
  for(let t=0;t<n;t++){if(M.del[t]||S[t])continue;let a0=[1e9,1e9,1e9],a1=[-1e9,-1e9,-1e9];for(let j=0;j<3;j++){const v=T[t*3+j]*3;for(let k=0;k<3;k++){a0[k]=Math.min(a0[k],P[v+k]);a1[k]=Math.max(a1[k],P[v+k])}}
    if(a1[0]<mn[0]||a0[0]>mx[0]||a1[1]<mn[1]||a0[1]>mx[1]||a1[2]<mn[2]||a0[2]>mx[2])continue;
    const i0=Math.floor(a0[0]/cs),i1=Math.floor(a1[0]/cs),j0=Math.floor(a0[1]/cs),j1=Math.floor(a1[1]/cs),k0=Math.floor(a0[2]/cs),k1=Math.floor(a1[2]/cs);if((i1-i0+1)*(j1-j0+1)*(k1-k0+1)>4096)continue;
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)for(let k=k0;k<=k1;k++){const q=gk(i,j,k);let a=G.get(q);if(!a)G.set(q,a=[]);a.push(t)}}
  const out=new Map(),stamp=new Int32Array(n).fill(-1),o=[0,0,0],f=[0,0,0];let si=0;
  for(const[w,v]of vw){const px=P[v*3],py=P[v*3+1],pz=P[v*3+2],i0=Math.floor(px/cs),j0=Math.floor(py/cs),k0=Math.floor(pz/cs);let best=R*R,bq=null,an=[0,0,0];si++;
    for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++)for(let k=k0-1;k<=k0+1;k++){const L=G.get(gk(i,j,k));if(!L)continue;for(const t of L){if(stamp[t]===si)continue;stamp[t]=si;cpTri(px,py,pz,P,T[t*3]*3,T[t*3+1]*3,T[t*3+2]*3,o);
      const d=(px-o[0])**2+(py-o[1])**2+(pz-o[2])**2;faceN(t,f);const fl=Math.hypot(f[0],f[1],f[2])||1;
      if(d<best-1e-10){best=d;bq=[o[0],o[1],o[2]];an=[f[0]/fl,f[1]/fl,f[2]/fl]}else if(bq&&Math.abs(d-best)<=1e-10){an[0]+=f[0]/fl;an[1]+=f[1]/fl;an[2]+=f[2]/fl}}}
    if(!bq)continue;const l=Math.hypot(an[0],an[1],an[2])||1,nx=an[0]/l*flip,ny=an[1]/l*flip,nz=an[2]/l*flip,dist=Math.sqrt(best),sg=(px-bq[0])*nx+(py-bq[1])*ny+(pz-bq[2])*nz;
    out.set(w,{d:dist<1e-7?0:sg>=0?dist:-dist,n:[nx,ny,nz]})}
  return out}
function isoPush(){if(!needModel())return;xsEnd();const ts=selList();if(!ts.length)return msg('Nejdřív vyber plochu, která prostupuje (třeba sklo).');snap();const gap=st.isoGap/1000,R=st.isoR/100,P=M.P;let moved=0;
  for(let pass=0;pass<3;pass++){const W=wids(),sd=sdSel(W,ts,R),id=W.id,by=new Map();for(const t of ts)for(let j=0;j<3;j++){const v=M.T[t*3+j],w=id[v];let a=by.get(w);if(!a)by.set(w,a=new Set());a.add(v)}
    let k=0;for(const[w,e]of sd){if(e.d>=gap-1e-5)continue;const m=gap-e.d;for(const v of by.get(w)){P[v*3]+=e.n[0]*m;P[v*3+1]+=e.n[1]*m;P[v*3+2]+=e.n[2]*m}k++}if(!pass)moved=k;if(!k)break;computeCen()}
  computeCen();rebuildMesh();msg(moved?'Vysunuto '+moved.toLocaleString('cs')+' bodů nad povrch (mezera '+st.isoGap+' mm).':'Výběr nikde nezasahuje pod okolní povrch (do dosahu '+st.isoR+' cm).'+(st.isoFlip?'':' Když má model obrácené plochy, zkus „obrátit stranu“.'),6000)}
function isoTrim(){if(!needModel())return;xsEnd();const ts=selList();if(!ts.length)return msg('Nejdřív vyber plochu, která prostupuje (třeba sklo).');snap();const R=st.isoR/100,W=wids(),sd=sdSel(W,ts,R),id=W.id;
  const dv=v=>{const e=sd.get(id[v]);return e?e.d:R};let neg=0;for(const e of sd.values())if(e.d<0)neg++;if(!neg){U.stack.pop();return msg('Výběr nikde nezasahuje pod okolní povrch (do dosahu '+st.isoR+' cm).'+(st.isoFlip?'':' Když má model obrácené plochy, zkus „obrátit stranu“.'),6000)}
  const F=cutsFromField(W,ts,v=>{const d=dv(v);return Math.abs(d)<1e-5?0:d},null),nv0=M.P.length/3;const r=F.cuts.size?applyCuts(W,F.cuts):{segs:[]};seamAdd(r.segs);
  // smazat části výběru pod povrchem (nové body na řezu mají vzdálenost 0)
  const T=M.T,n=M.del.length;let del=0;const dmap=new Map();for(const[w,e]of sd)dmap.set(w,e.d);
  const d0=v=>{if(v>=nv0)return 0;if(F.zero[id[v]])return 0;const e=dmap.get(id[v]);return e==null?R:e};
  for(let t=0;t<n;t++){if(M.del[t]||!M.sel[t])continue;const s=d0(T[t*3])+d0(T[t*3+1])+d0(T[t*3+2]);if(s<-1e-6){M.del[t]=1;M.sel[t]=0;del++}}
  meshNew();msg(del?'Oříznuto: smazáno '+del.toLocaleString('cs')+' trojúhelníků výběru, které byly pod povrchem.':'Nic se nesmazalo.',6000)}

// ---- vyhlazení se zachováním hran (bilaterální filtr normál + dorovnání bodů podle normál) ----
function fpSmooth(ts,o){const W=o.local?null:wids(),T=M.T,P=M.P,n=M.del.length;let loc,nl=0;const LW=[];
  // svařené body oblasti (u štětce jen místně podle polohy)
  const lid=new Int32Array(ts.length*3);
  if(W){loc=new Int32Array(W.n).fill(-1);ts.forEach((t,i)=>{for(let j=0;j<3;j++){const v=T[t*3+j],w=W.id[v];if(loc[w]<0){loc[w]=nl++;LW.push(v)}lid[i*3+j]=loc[w]}})}
  else{const mp=new Map();ts.forEach((t,i)=>{for(let j=0;j<3;j++){const v=T[t*3+j],k=qk(P[v*3],P[v*3+1],P[v*3+2]);let q=mp.get(k);if(q===undefined){q=nl++;mp.set(k,q);LW.push(v)}lid[i*3+j]=q}})}
  const nf=ts.length,X=new Float64Array(nl*3);for(let i=0;i<nl;i++){const v=LW[i];X[i*3]=P[v*3];X[i*3+1]=P[v*3+1];X[i*3+2]=P[v*3+2]}
  const fixed=new Uint8Array(nl),wv=new Float32Array(nl).fill(1);
  if(W){const inF=new Uint8Array(n);for(const t of ts)inF[t]=1;for(let t=0;t<n;t++){if(M.del[t]||inF[t])continue;for(let j=0;j<3;j++){const l=loc[W.id[T[t*3+j]]];if(l>=0)fixed[l]=1}}}
  const EC=new Map();for(let f=0;f<nf;f++)for(let j=0;j<3;j++){const a=lid[f*3+j],b=lid[f*3+(j+1)%3];if(a===b)continue;const k=a<b?a*nl+b:b*nl+a;EC.set(k,(EC.get(k)||0)+1)}
  for(const[k,c]of EC)if(c===1){fixed[Math.floor(k/nl)]=1;fixed[k%nl]=1}
  if(o.wfn)for(let i=0;i<nl;i++){wv[i]=o.wfn(X[i*3],X[i*3+1],X[i*3+2]);if(wv[i]<=0)fixed[i]=1}
  const cnt=new Int32Array(nl+1);for(let i=0;i<nf*3;i++)cnt[lid[i]+1]++;for(let i=0;i<nl;i++)cnt[i+1]+=cnt[i];const vf=new Int32Array(nf*3),fl=cnt.slice();for(let f=0;f<nf;f++)for(let j=0;j<3;j++)vf[fl[lid[f*3+j]]++]=f;
  const N=new Float64Array(nf*3),N2=new Float64Array(nf*3),A=new Float64Array(nf),Cc=new Float64Array(nf*3),mat=o.mat?ts.map(t=>M.tm[t]):null;
  const geom=normals=>{for(let f=0;f<nf;f++){const a=lid[f*3]*3,b=lid[f*3+1]*3,c=lid[f*3+2]*3;Cc[f*3]=(X[a]+X[b]+X[c])/3;Cc[f*3+1]=(X[a+1]+X[b+1]+X[c+1])/3;Cc[f*3+2]=(X[a+2]+X[b+2]+X[c+2])/3;if(!normals)continue;
    const ux=X[b]-X[a],uy=X[b+1]-X[a+1],uz=X[b+2]-X[a+2],wx=X[c]-X[a],wy=X[c+1]-X[a+1],wz=X[c+2]-X[a+2],nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,l=Math.hypot(nx,ny,nz);A[f]=l/2;if(l>1e-14){N[f*3]=nx/l;N[f*3+1]=ny/l;N[f*3+2]=nz/l}else{N[f*3]=N[f*3+1]=N[f*3+2]=0}}};
  geom(true);const cT=o.cosT,iT=1/(1-cT),stamp=new Int32Array(nf).fill(-1);
  for(let it=0;it<o.iN;it++){for(let f=0;f<nf;f++){let sx=N[f*3]*A[f],sy=N[f*3+1]*A[f],sz=N[f*3+2]*A[f];stamp[f]=it*nf+f;
      for(let j=0;j<3;j++){const l=lid[f*3+j];for(let k=cnt[l];k<cnt[l+1];k++){const g=vf[k];if(stamp[g]===it*nf+f)continue;stamp[g]=it*nf+f;if(mat&&mat[g]!==mat[f])continue;
        const d=N[f*3]*N[g*3]+N[f*3+1]*N[g*3+1]+N[f*3+2]*N[g*3+2];if(d<=cT)continue;const q=(d-cT)*iT,w=q*q*A[g];sx+=N[g*3]*w;sy+=N[g*3+1]*w;sz+=N[g*3+2]*w}}
      const l=Math.hypot(sx,sy,sz);if(l>1e-14){N2[f*3]=sx/l;N2[f*3+1]=sy/l;N2[f*3+2]=sz/l}else{N2[f*3]=N[f*3];N2[f*3+1]=N[f*3+1];N2[f*3+2]=N[f*3+2]}}
    N.set(N2)}
  for(let it=0;it<o.iV;it++){geom(false);for(let i=0;i<nl;i++){if(fixed[i])continue;let dx=0,dy=0,dz=0,c=0;const x=X[i*3],y=X[i*3+1],z=X[i*3+2];
      for(let k=cnt[i];k<cnt[i+1];k++){const f=vf[k],nx=N[f*3],ny=N[f*3+1],nz=N[f*3+2];if(!nx&&!ny&&!nz)continue;const p=nx*(Cc[f*3]-x)+ny*(Cc[f*3+1]-y)+nz*(Cc[f*3+2]-z);dx+=nx*p;dy+=ny*p;dz+=nz*p;c++}
      if(c){const w=wv[i]/c;X[i*3]+=dx*w;X[i*3+1]+=dy*w;X[i*3+2]+=dz*w}}}
  ts.forEach((t,i)=>{for(let j=0;j<3;j++){const v=T[t*3+j],l=lid[i*3+j];P[v*3]=X[l*3];P[v*3+1]=X[l*3+1];P[v*3+2]=X[l*3+2]}})}
function fpOpts(){const s=st.fpStr/100;return{iN:1+Math.round(s*5),iV:4+Math.round(s*22),cosT:Math.cos(st.fpAng*Math.PI/180),mat:st.fpMat}}
function fpBrush(p){const r=st.radius,r2=r*r,ts=trisNear(p,r*1.6);if(!ts.length)return;const o={iN:2,iV:3,cosT:Math.cos(st.fpAng*Math.PI/180),mat:st.fpMat,local:true,wfn:(x,y,z)=>{const d=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2;return d>=r2?0:st.sstr*(1-d/r2)}};fpSmooth(ts,o)}
function fpRun(all){if(!needModel())return;xsEnd();let ts;if(all){ts=[];for(let t=0;t<M.del.length;t++)if(!M.del[t]&&!M.tp[t])ts.push(t)}else{ts=selList();if(!ts.length)return msg('Nejdřív vyber plochy, nebo použij „Vyhladit celou karoserii“.')}
  busy('Vyhlazuji '+ts.length.toLocaleString('cs')+' trojúhelníků…');setTimeout(()=>{try{snap();fpSmooth(ts,fpOpts());computeCen();rebuildMesh();msg('Vyhlazeno '+ts.length.toLocaleString('cs')+' trojúhelníků – ostré hrany nad '+st.fpAng+'° zůstaly. Ctrl+Z vrátí.',6000)}catch(e){console.error(e);msg('Vyhlazení selhalo: '+e.message)}busy('')},30)}

// ---- nový tvar z obrysu: body v rovině (bok / shora / zepředu) → vytažený díl se zaoblením ----
const OL={pl:'side',pts:[],val:0};
function olPlane(pl){OL.pl=pl;OL.pts=[];const B=bbox();OL.val=pl==='side'?0:pl==='top'?(B?B.max[1]+.05:1.5):(B?B.max[0]+.05:2.5);camTo(pl==='side'?'side':pl==='top'?'top':'front');
  document.querySelectorAll('[data-olp]').forEach(b=>b.classList.toggle('on',b.dataset.olp===pl));ptsDraw();hud()}
const olW=p=>OL.pl==='side'?[p[0],p[1],OL.val]:OL.pl==='top'?[p[0],OL.val,p[1]]:[OL.val,p[1],p[0]];
function rayPlane(e){const cv=$('edCv'),r=cv.getBoundingClientRect();rc.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},three.cam);const o=rc.ray.origin,d=rc.ray.direction,k=OL.pl==='side'?2:OL.pl==='top'?1:0;
  if(Math.abs(d.getComponent(k))<1e-6)return null;const t=(OL.val-o.getComponent(k))/d.getComponent(k);if(t<0)return null;const p=o.clone().addScaledVector(d,t);return OL.pl==='side'?[p.x,p.y]:OL.pl==='top'?[p.x,p.z]:[p.z,p.y]}
function olClick(e){const q=rayPlane(e);if(!q)return msg('Natoč pohled kolmo na rovinu kreslení (tlačítka Z boku / Shora / Zepředu).',3000);
  if(OL.pts.length>=3){const a=olW(OL.pts[0]),b=olW(q);if(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<three.orb.dist*.012)return ptsDone()}OL.pts.push(q);ptsDraw();hud()}
function olDone(){if(OL.pts.length<3)return msg('Obrys potřebuje aspoň 3 body.');const pts=OL.pts.map(p=>p.slice());let cu=0,cv=0,u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const p of pts){cu+=p[0];cv+=p[1];u0=Math.min(u0,p[0]);u1=Math.max(u1,p[0]);v0=Math.min(v0,p[1]);v1=Math.max(v1,p[1])}cu/=pts.length;cv/=pts.length;
  // poloha: přichytit na povrch auta proti směru vytažení
  let pos=OL.pl==='side'?0:OL.val-.05;if(three.mesh){const o=OL.pl==='side'?new THREE.Vector3(cu,cv,6):OL.pl==='top'?new THREE.Vector3(cu,8,cv):new THREE.Vector3(10,cv,cu),d=OL.pl==='side'?new THREE.Vector3(0,0,-1):OL.pl==='top'?new THREE.Vector3(0,-1,0):new THREE.Vector3(-1,0,0);
    rc.set(o,d);const h=rc.intersectObject(three.mesh,false)[0];if(h)pos=OL.pl==='side'?h.point.z:OL.pl==='top'?h.point.y:h.point.x}
  const mnd=Math.min(u1-u0,v1-v0);st.pp={kind:'outline',pl:OL.pl,pts,th:.04,pos,round:Math.min(.006,mnd*.2),smooth:!!$('edOlSm').checked,p:[0,0,0],cu,cv,mnd,yaw:0,pit:0,off:0,L:u1-u0,W:.04,H:v1-v0};
  OL.pts=[];setTool('ppart');drawPP();fxSync();msg('Díl z obrysu je připravený – nastav tloušťku, polohu a zaoblení, pak „Vložit do modelu“.',6000)}
// Catmull-Rom přes body (uzavřený obrys)
function crClosed(pts,k){const n=pts.length,out=[];for(let i=0;i<n;i++){const p0=pts[(i-1+n)%n],p1=pts[i],p2=pts[(i+1)%n],p3=pts[(i+2)%n];for(let s=0;s<k;s++){const t=s/k,t2=t*t,t3=t2*t;
  out.push([0,1].map(c=>.5*(2*p1[c]+(-p0[c]+p2[c])*t+(2*p0[c]-5*p1[c]+4*p2[c]-p3[c])*t2+(-p0[c]+3*p1[c]-3*p2[c]+p3[c])*t3)))}}return out}
function olGeo(pp){let pts=pp.pts;if(pp.smooth&&pts.length>=3)pts=crClosed(pts,8);
  const r=Math.max(0,Math.min(pp.round,pp.th/2-.0005,(pp.mnd||1)*.3)),dep=Math.max(.0005,pp.th-2*r);let g;
  try{g=new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1]))),{depth:dep,bevelEnabled:r>.0004,bevelThickness:r,bevelSize:r,bevelOffset:-r,bevelSegments:r>.0004?4:1,curveSegments:6,steps:1})}catch(e){return{P:[],T:[]}}
  const pa=g.attributes.position,P=[],T=[],flip=pp.pl!=='side';for(let i=0;i<pa.count;i++){const u=pa.getX(i),v=pa.getY(i),w=pa.getZ(i)-dep/2;if(pp.pl==='side')P.push(u,v,pp.pos+w);else if(pp.pl==='top')P.push(u,pp.pos+w,v);else P.push(pp.pos+w,v,u)}
  if(g.index){const I=g.index.array;for(let i=0;i<I.length;i+=3)flip?T.push(I[i],I[i+2],I[i+1]):T.push(I[i],I[i+1],I[i+2])}else for(let i=0;i<pa.count;i+=3)flip?T.push(i,i+2,i+1):T.push(i,i+1,i+2);
  g.dispose();return weldCrease(P,T,35)}
// spojit body na stejném místě, pokud plochy svírají menší úhel než deg (ostré hrany zůstanou ostré)
function weldCrease(P,T,deg){const c=Math.cos(deg*Math.PI/180),nt=T.length/3,FN=new Float64Array(nt*3);
  for(let t=0;t<nt;t++){const a=T[t*3]*3,b=T[t*3+1]*3,cc=T[t*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],wx=P[cc]-P[a],wy=P[cc+1]-P[a+1],wz=P[cc+2]-P[a+2],nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,l=Math.hypot(nx,ny,nz)||1;FN[t*3]=nx/l;FN[t*3+1]=ny/l;FN[t*3+2]=nz/l}
  const G=new Map(),P2=[],T2=new Array(T.length);
  for(let t=0;t<nt;t++)for(let j=0;j<3;j++){const v=T[t*3+j],k=Math.round(P[v*3]*1e6)+','+Math.round(P[v*3+1]*1e6)+','+Math.round(P[v*3+2]*1e6);let L=G.get(k);if(!L)G.set(k,L=[]);let hit=-1;for(const e of L)if(FN[t*3]*e.n[0]+FN[t*3+1]*e.n[1]+FN[t*3+2]*e.n[2]>c){hit=e.i;break}
    if(hit<0){hit=P2.length/3;P2.push(P[v*3],P[v*3+1],P[v*3+2]);L.push({i:hit,n:[FN[t*3],FN[t*3+1],FN[t*3+2]]})}T2[t*3+j]=hit}
  return{P:P2,T:T2}}
// zaoblený kvádr: x ∈ ±L/2, y ∈ 0..H, z ∈ ±W/2, hrany zaoblené poloměrem r
function rboxGeo(L,W,H,r,A,sg){const h=[L/2,H/2,W/2];r=Math.max(0,Math.min(r,h[0]*.98,h[1]*.98,h[2]*.98));const K=r>1e-4?5:0;
  const axl=(hh,n)=>{const o=[];for(let k=0;k<=K;k++)o.push(-hh+r-r*Math.cos((K?k/K:0)*Math.PI/2));for(let i=1;i<n;i++)o.push(-hh+r+(2*hh-2*r)*i/n);for(let k=K;k>=0;k--)o.push(hh-r+r*Math.cos((K?k/K:0)*Math.PI/2));return o.filter((x,i,a)=>!i||Math.abs(x-a[i-1])>1e-7)};
  const LS=h.map((hh,c)=>axl(hh,c===(A||0)?Math.max(1,sg|0):1)),P=[],T=[];
  for(let k=0;k<3;k++)for(const s of[-1,1]){let i=(k+1)%3,j=(k+2)%3;if(s<0){const q=i;i=j;j=q}const Li=LS[i],Lj=LS[j],base=P.length/3;
    for(let b=0;b<Lj.length;b++)for(let a=0;a<Li.length;a++){const p=[0,0,0];p[k]=s*h[k];p[i]=Li[a];p[j]=Lj[b];
      if(r>0){const q=p.map((x,c)=>Math.max(-h[c]+r,Math.min(h[c]-r,x))),d=[p[0]-q[0],p[1]-q[1],p[2]-q[2]],l=Math.hypot(d[0],d[1],d[2]);if(l>1e-9)for(let c=0;c<3;c++)p[c]=q[c]+d[c]/l*r}
      P.push(p[0],p[1]+h[1],p[2])}
    const nI=Li.length;for(let b=0;b+1<Lj.length;b++)for(let a=0;a+1<nI;a++){const v0=base+b*nI+a,v1=v0+1,v2=v1+nI,v3=v0+nI;T.push(v0,v1,v2,v0,v2,v3)}}
  return{P,T}}
function deformG(G,pp,A){const P=G.P,hA=Math.max(.001,(A===0?pp.L:pp.W)/2),O=A===0?2:0,H=Math.max(.001,pp.H),tp=(pp.taper||0)/100,sh=Math.tan((pp.shear||0)*Math.PI/180),th=(pp.bend||0)*Math.PI/180;
  for(let i=0;i<P.length;i+=3){let a=P[i+A],y=P[i+1],o=P[i+O];const u=Math.max(-1,Math.min(1,a/hA));
    if(tp){const f=1-tp*(u+1)/2;y*=f;o*=f}
    if(sh)y+=y/H*a*sh;
    if(Math.abs(th)>1e-4){const R=2*hA/th,ph=a/R;if(pp.bdir==='h'){const b=o;a=(R-b)*Math.sin(ph);o=R-(R-b)*Math.cos(ph)}else{const b=y;a=(R-b)*Math.sin(ph);y=R-(R-b)*Math.cos(ph)}}
    P[i+A]=a;P[i+1]=y;P[i+O]=o}}
function ppGeo(pp){if(pp.kind==='outline')return olGeo(pp);const def=!!(pp.bend||pp.taper||pp.shear),A=(pp.kind==='wing'||pp.kind==='box'||pp.kind==='plate')&&pp.W>pp.L?2:0;
  const G=primGeo(pp.kind,pp.L,pp.W,pp.H,{r:pp.round||0,A,sg:def?24:1});if(def)deformG(G,pp,A);return weldCrease(G.P,G.T,35)}

// ---- body nože a obrysu: hotovo / zpět / zrušit ----
function ptsDone(){if(KN.pts.length){if(st.tool==='winpoly')winPolyDo();else if(st.tool==='lywin'||st.tool==='lymir')layerPolyDo(st.tool==='lymir'?'mir':'win');else knifeDo()}else if(OL.pts.length)olDone()}
function ptsBack(){if(KN.pts.length)KN.pts.pop();else OL.pts.pop();ptsDraw();hud()}
function ptsCancel(){KN.pts=[];OL.pts=[];ptsDraw();hud()}


// ---- ovládání záložky Modelování a nových voleb dílů ----
function modelUI(){
  document.querySelectorAll('[data-ss]').forEach(b=>b.onclick=()=>{st.selSub=b.dataset.ss==='1';msync();hud()});
  $('edSelSym').onchange=e=>{st.selSym=e.target.checked};
  document.querySelectorAll('[data-so]').forEach(b=>b.onclick=()=>selOp(b.dataset.so));
  const sm=$('edSelMat');for(const k of MN){const o=document.createElement('option');o.value=k;o.textContent=MNAME[k];sm.appendChild(o)}sm.value='glass';
  const restartXS=()=>{if(!XS)return;const keep=Object.assign({},XP);xsCancel();Object.assign(XP,keep);xsApply();xsUI()};
  for(const[id,f]of XF)$(id).oninput=e=>{const v=+e.target.value;XP[f]=v;if(f==='soft')restartXS();else xsApply();xsUI()};
  $('edXbd').onchange=e=>{XP.bdir=e.target.value;if(XS)xsApply()};
  $('edXsym').onchange=e=>{st.xsym=e.target.checked;restartXS()};
  $('edXok').onclick=()=>{if(XS){xsEnd();msg('Úprava použita.',2500)}};$('edXno').onclick=xsCancel;
  $('edXe').oninput=e=>{$('edXeo').textContent=e.target.value+' cm'};$('edXeo').textContent=$('edXe').value+' cm';$('edXeGo').onclick=selExtrude;
  $('edSelDup').onclick=selDup;$('edSelDet').onclick=selDetach;$('edSelSub').onclick=selSubdiv;$('edSelDel').onclick=selDel;
  $('edKgo').onclick=knifeDo;$('edKbk').onclick=()=>{KN.pts.pop();ptsDraw();hud()};$('edKno').onclick=()=>{KN.pts=[];ptsDraw();hud()};
  $('edKsym').onchange=e=>{st.ksym=e.target.checked};$('edSubL').oninput=e=>{st.subLen=+e.target.value;msync()};$('edSeam').onchange=$('edSeam2').onchange=e=>{st.seamStop=e.target.checked;msync()};
  $('edIsoG').oninput=e=>{st.isoGap=+e.target.value;msync()};$('edIsoR').oninput=e=>{st.isoR=+e.target.value;msync()};$('edIsoF').onchange=e=>{st.isoFlip=e.target.checked};
  $('edIsoP').onclick=isoPush;$('edIsoT').onclick=isoTrim;
  $('edFpSel').onclick=()=>fpRun(false);$('edFpAll').onclick=()=>fpRun(true);
  $('edFpS').oninput=e=>{st.fpStr=+e.target.value;msync()};$('edFpA').oninput=e=>{st.fpAng=+e.target.value;msync()};$('edFpM').onchange=e=>{st.fpMat=e.target.checked};$('edFpK').onchange=e=>{st.fpKeep=e.target.checked;hud()};
  // díly: vlastní obrys a úpravy tvaru
  const ob=document.createElement('button');ob.dataset.prim='outline';ob.textContent='✏ Vlastní obrys';ob.onclick=()=>{if(st.pp){st.pp=null;drawPP()}setTool('outline');olPlane(OL.pl);fxSync()};$('edPrims').appendChild(ob);
  document.querySelectorAll('[data-olp]').forEach(b=>b.onclick=()=>{if(st.tool!=='outline')setTool('outline');olPlane(b.dataset.olp)});
  $('edOgo').onclick=olDone;$('edObk').onclick=()=>{OL.pts.pop();ptsDraw();hud()};$('edOno').onclick=()=>{OL.pts=[];ptsDraw();hud()};
  for(const[id,f,sc]of[['edPR','round',.01],['edPBe','bend',1],['edPTa','taper',1],['edPSh','shear',1],['edOT','th',.01],['edOP','pos',.01],['edOR','round',.01]])$(id).oninput=e=>{if(!st.pp)return;st.pp[f]=+e.target.value*sc;drawPP();fxSync()};
  $('edPBd').onchange=e=>{if(st.pp){st.pp.bdir=e.target.value;drawPP()}};$('edOSm').onchange=e=>{if(st.pp&&st.pp.kind==='outline'){st.pp.smooth=e.target.checked;drawPP()}};
  msync()}
function msync(){if(!$('edSubL'))return;document.querySelectorAll('[data-ss]').forEach(b=>b.classList.toggle('on',(b.dataset.ss==='1')===!!st.selSub));
  for(const[id,v,u]of[['edSubL',st.subLen,' cm'],['edIsoG',st.isoGap,' mm'],['edIsoR',st.isoR,' cm'],['edFpS',st.fpStr,' %'],['edFpA',st.fpAng,'°']]){$(id).value=v;$(id+'o').textContent=v+u}
  $('edSelSym').checked=st.selSym;$('edXsym').checked=st.xsym;$('edKsym').checked=st.ksym;$('edSeam').checked=$('edSeam2').checked=st.seamStop;$('edIsoF').checked=st.isoFlip;$('edFpM').checked=st.fpMat;$('edFpK').checked=st.fpKeep;
  document.querySelectorAll('[data-olp]').forEach(b=>b.classList.toggle('on',b.dataset.olp===OL.pl));$('edOlDraw').classList.toggle('on',st.tool==='outline');
  xsUI();kbtns()}
ED._t={M,st,KN,LY,layerPolyDo:k=>layerPolyDo(k),lyComps:()=>lyComps(),pick:e=>pick(e),get three(){return three},exhPlace,exhAuto,flameTest,lpApply,ppPlace,ppAdd,surfBrush,fillHoles,cleanMesh,weld,gameCfg:()=>gameCfg(),tab:k=>tab(k),setTool:t=>setTool(t),openUrl:(...a)=>openUrl(...a),testDrive:()=>testDrive(),bbox:()=>bbox(),encode:()=>encode()};   // pro testy
Object.assign(ED._t,{XP,KN,OL,wids,applyCuts,knifeSeg,knifeDo,subdivTris,selOp,selList,selSet,selArr,xsStart,xsApply,xsEnd,xsCancel,selExtrude,selDup,selDetach,selDel,isoPush,isoTrim,sdSel,fpSmooth,fpRun,olPlane,olDone,ppGeo,rboxGeo,primGeo,weldCrease,sFlood,mirrorMap,ptsDone,moveDrag,selClick,subdivAt,fpBrush,drawPP,get XS(){return XS},clickAt:e=>clickAt(e),strokeAt:e=>strokeAt(e)});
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

// ---------------------------------------------------------------- okna a interiér
// Okna: automatické hledání (winFind ze hry – tmavé hladké plochy nad linií oken), okno obrysem (nůž po obvodu + výplň uvnitř obrysu sklem), zapuštění / oříznutí / vysunutí skel.
// Interiér: cfg.int ('' automaticky, 'gen', 'model', 'off'), barvy cfg.intC / intA / intD, oči řidiče cfg.eyeD = posun od automatické polohy [dopředu, nahoru, ke středu] v m.
// Náhled z kokpitu: stejný výpočet jako ve hře (intLayout + intGeo) nad modelem editoru, kamera v očích řidiče, vnitřek karoserie tmavý jako ve hře.
const WIN={thr:16,d:6};
function winUI(){if($('edLyD')){$('edLyD').value=LY.d;$('edLyDo').textContent=LY.d+' mm';$('edLyD').oninput=e=>{LY.d=+e.target.value;$('edLyDo').textContent=LY.d+' mm'}}$('edWinAuto').onclick=winAuto;$('edWinThr').oninput=e=>{WIN.thr=+e.target.value;intSync()};$('edWinD').oninput=e=>{WIN.d=+e.target.value;intSync()};
  $('edWinIn').onclick=winRecess;$('edWinTrim').onclick=()=>glassIso(isoTrim);$('edWinOut').onclick=()=>glassIso(isoPush);
  $('edWgo').onclick=ptsDone;$('edWbk').onclick=ptsBack;$('edWno').onclick=ptsCancel;$('edWsym').onchange=e=>{st.wsym=e.target.checked};
  $('edWglass').onclick=()=>{st.mat='glass';setTool('mbrush')};$('edWpaint').onclick=()=>{st.mat='paint';setTool('mbrush')};
  $('edInt').onchange=e=>{if(!M.cfg)return;const v=e.target.value;if(v)M.cfg.int=v;else delete M.cfg.int;M.dirty=true;ckRefresh()};
  const IVK=[['edIsw','intSw','W'],['edIga','intGa','G'],['edIsh','intSh','S'],['edIse','intSe','SE'],['edIup','intUp','U']];
  for(const[id,k]of IVK)if($(id))$(id).onchange=e=>{if(!M.cfg)return;const v=e.target.value;if(v)M.cfg[k]=v;else delete M.cfg[k];M.dirty=true;intSync();ckRefresh()};
  if($('edIauto'))$('edIauto').onclick=()=>{if(!M.cfg)return;for(const[,k]of IVK)delete M.cfg[k];delete M.cfg.intC;delete M.cfg.intA;M.dirty=true;intSync();ckRefresh()};
  for(const[id,k]of[['edIntC','intC'],['edIntA','intA'],['edIntD','intD']])$(id).oninput=e=>{if(!M.cfg)return;M.cfg[k]=parseInt(e.target.value.slice(1),16);M.dirty=true;ckRefresh()};
  $('edIntDef').onclick=()=>{if(!M.cfg)return;delete M.cfg.intC;delete M.cfg.intA;delete M.cfg.intD;M.dirty=true;intSync();ckRefresh()};
  for(const[id,i]of[['edEx',0],['edEy',1],['edEz',2]])$(id).oninput=e=>{if(!M.cfg)return;const a=(M.cfg.eyeD||[0,0,0]).slice();a[i]=+e.target.value/100;if(a.every(v=>!v))delete M.cfg.eyeD;else M.cfg.eyeD=a;M.dirty=true;intSync();ckRefresh()};
  $('edCkAuto').onclick=()=>{if(!M.cfg)return;delete M.cfg.eyeD;M.dirty=true;intSync();ckRefresh()};$('edCk').onclick=()=>ckToggle()}
function intSync(){if(!$('edInt'))return;try{lyList()}catch(e){}const c=M.cfg||{},hx=v=>'#'+((v>>>0)&0xffffff).toString(16).padStart(6,'0');$('edInt').value=c.int||'';
  const IV=window.INTV,cc=Object.assign({name:M.name},c),au=IV?IV.auto(cc):null,pk=IV?IV.pick(cc):null;
  if(IV)for(const[id,k,L]of[['edIsw','intSw','W'],['edIga','intGa','G'],['edIsh','intSh','S'],['edIse','intSe','SE'],['edIup','intUp','U']]){const e=$(id);if(!e)continue;const ak={intSw:'w',intGa:'g',intSh:'s',intSe:'se',intUp:'u'}[k],nm=id=>(IV[L].find(q=>q[0]===id)||[0,id])[1];
    if(e.options.length!==IV[L].length+1){e.innerHTML='';const o0=document.createElement('option');o0.value='';e.appendChild(o0);for(const[v,n]of IV[L]){const o=document.createElement('option');o.value=v;o.textContent=n;e.appendChild(o)}}
    e.options[0].textContent='automaticky – '+nm(au[ak]);e.value=c[k]||''}
  $('edIntC').value=hx(pk?pk.cSeat:c.intC!=null?c.intC:0x2b2c30);$('edIntA').value=hx(pk?pk.cAcc:c.intA!=null?c.intA:0x8a1c22);$('edIntD').value=hx(c.intD!=null?c.intD:0x1b1c1f);
  const e=c.eyeD||[0,0,0];for(const[id,i]of[['edEx',0],['edEy',1],['edEz',2]]){$(id).value=Math.round(e[i]*100);$(id+'o').textContent=Math.round(e[i]*100)+' cm'}
  $('edWinThr').value=WIN.thr;$('edWinThrO').textContent=WIN.thr;$('edWinD').value=WIN.d;$('edWinDo').textContent=WIN.d+' mm';$('edCk').classList.toggle('on',!!(three&&three.ck));$('edWsym').checked=st.wsym;kbtns()}
function winAuto(){if(!needModel())return;xsEnd();if(typeof winFind!=='function')return msg('Hledání oken není k dispozici.');
  const n=M.del.length,sel=new Uint8Array(n);for(let t=0;t<n;t++){if(M.del[t]||M.tp[t]!==0)continue;const c=matClass(M.mats[M.tm[t]]);if(c==='tire'||c==='light')continue;sel[t]=1}
  const C=new Float32Array(M.C.length);for(let i=0;i<C.length;i++)C[i]=srgb2lin(M.C[i]);
  const r=winFind({P:M.P,I:M.T,C,sel,thr:WIN.thr/400}),gi=matIdx('glass');let k=0;snap();for(let t=0;t<n;t++)if(r.mask[t]&&M.tm[t]!==gi){M.tm[t]=gi;k++}
  if(!k){U.stack.pop();syncUI();return msg('Žádná nová okna jsem nenašel. Zkus vyšší citlivost, nebo okno obkresli (Přidat okno obrysem).',7000)}
  rebuildMesh(true);syncUI();msg('Označeno jako sklo: '+k.toLocaleString('cs')+' trojúhelníků (asi '+r.A.toFixed(1).replace('.',',')+' m²). Co nesedí, oprav štětcem „Sklo zpět na lak“ nebo Ctrl+Z.',8000)}
// trojúhelníky uvnitř uzavřeného obrysu: rovina obrysu (Newell, natočená ke kameře), test bodu v mnohoúhelníku, souvislá plocha od středu, nejdál do hloubky ~půlky velikosti okna
function winInside(Lp){const P=Lp.map(k=>k.p),n=P.length-1;if(n<3)return[];const c=new THREE.Vector3();for(let i=0;i<n;i++)c.add(P[i]);c.divideScalar(n);
  const N=new THREE.Vector3();for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n];N.x+=(a.y-b.y)*(a.z+b.z);N.y+=(a.z-b.z)*(a.x+b.x);N.z+=(a.x-b.x)*(a.y+b.y)}if(N.lengthSq()<1e-12)return[];N.normalize();
  const E=new THREE.Vector3();for(const k of Lp)E.add(k.eye);E.divideScalar(Lp.length);if(N.dot(E.clone().sub(c))<0)N.negate();
  const U0=Math.abs(N.x)>.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0);U0.sub(N.clone().multiplyScalar(U0.dot(N))).normalize();const V0=new THREE.Vector3().crossVectors(N,U0);
  const poly=[];let R=0;for(let i=0;i<n;i++){const d=P[i].clone().sub(c);poly.push([d.dot(U0),d.dot(V0)]);R=Math.max(R,d.length())}
  const inside=(x,y)=>{let s=false;for(let i=0,j=n-1;i<n;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])s=!s}return s};
  const depth=Math.max(.06,R*.45),f=[0,0,0];
  const ok=t=>{if(M.del[t]||M.tp[t]!==0)return false;const x=cen[t*3]-c.x,y=cen[t*3+1]-c.y,z=cen[t*3+2]-c.z,dn=x*N.x+y*N.y+z*N.z;if(Math.abs(dn)>depth)return false;if(!inside(x*U0.x+y*U0.y+z*U0.z,x*V0.x+y*V0.y+z*V0.z))return false;
    faceN(t,f);const l=Math.hypot(f[0],f[1],f[2])||1;return Math.abs(f[0]*N.x+f[1]*N.y+f[2]*N.z)/l>.15};
  // semínko: trojúhelník uvnitř, nejblíž ose obrysu (a nejblíž ke kameře)
  let best=-1,bd=1e9;for(let t=0;t<M.del.length;t++){if(!ok(t))continue;const x=cen[t*3]-c.x,y=cen[t*3+1]-c.y,z=cen[t*3+2]-c.z,dn=x*N.x+y*N.y+z*N.z,r2=x*x+y*y+z*z-dn*dn,sc=r2-dn*.05;if(sc<bd){bd=sc;best=t}}
  if(best<0)return[];const ff=M.seam&&M.seam.size?sFlood:flood;return ff(best,ok)}
function winPolyDo(){if(KN.pts.length<3)return msg('Okno potřebuje aspoň 3 body po obvodu.');if(!needModel())return;xsEnd();
  const loop=KN.pts.map(k=>({p:k.p.clone(),eye:k.eye.clone()}));if(loop[0].p.distanceTo(loop[loop.length-1].p)>.003)loop.push({p:loop[0].p.clone(),eye:loop[0].eye.clone()});
  snap();const mir=st.wsym&&loop.some(k=>Math.abs(k.p.z)>.05),loops=[loop];if(mir)loops.push(loop.map(k=>({p:new THREE.Vector3(k.p.x,k.p.y,-k.p.z),eye:new THREE.Vector3(k.eye.x,k.eye.y,-k.eye.z)})));
  for(const L of loops)for(const k of L){const q=insertPoint(k.p);if(q>=0)k.p.set(M.P[q*3],M.P[q*3+1],M.P[q*3+2])}
  for(const L of loops)for(let i=1;i<L.length;i++)knifeSeg(L[i-1].p,L[i].p,L[i-1].eye.clone().add(L[i].eye).multiplyScalar(.5));
  computeCen();adj=null;const gi=matIdx('glass');let k=0;for(const L of loops){const ts=winInside(L);for(const t of ts)if(M.tm[t]!==gi){M.tm[t]=gi;k++}}
  KN.pts=[];ptsDraw();meshNew();intSync();msg(k?'Okno přidáno: '+k.toLocaleString('cs')+' trojúhelníků je teď sklo'+(mir?' (souměrně na obou stranách)':'')+'.':'Uvnitř obrysu jsem nenašel plochu – klikej body přímo na povrch kolem okna.',6000)}
// ---- vrstvy (sklo / zrcátko) obrysem: kopie povrchu uvnitř obrysu odsazená o LY.d mm ven, karoserie pod ní zůstane; materiál glass_layer (hra = sklo) nebo mirror (hra = zrcátko s pohledem dozadu)
function layerPolyDo(kind){if(KN.pts.length<3)return msg('Obrys potřebuje aspoň 3 body.');if(!needModel())return;xsEnd();
  const loop=KN.pts.map(k=>({p:k.p.clone(),eye:k.eye.clone()}));if(loop[0].p.distanceTo(loop[loop.length-1].p)>.003)loop.push({p:loop[0].p.clone(),eye:loop[0].eye.clone()});
  snap();const mir=st.wsym&&loop.some(k=>Math.abs(k.p.z)>.05),loops=[loop];if(mir)loops.push(loop.map(k=>({p:new THREE.Vector3(k.p.x,k.p.y,-k.p.z),eye:new THREE.Vector3(k.eye.x,k.eye.y,-k.eye.z)})));
  for(const L of loops)for(const k of L){const q=insertPoint(k.p);if(q>=0)k.p.set(M.P[q*3],M.P[q*3+1],M.P[q*3+2])}
  for(const L of loops)for(let i=1;i<L.length;i++)knifeSeg(L[i-1].p,L[i].p,L[i-1].eye.clone().add(L[i].eye).multiplyScalar(.5));
  computeCen();adj=null;const mn=kind==='mir'?'mirror':'glass_layer',mi=matIdx(mn),d=LY.d/1000,col=kind==='mir'?[.82,.84,.88]:[.07,.08,.09];let nT=0,nL=0;
  for(const L of loops){const ts=winInside(L).filter(t=>!M.del[t]&&!M.tp[t]&&!/^(glass_layer|mirror)$/.test(M.mats[M.tm[t]]||''));if(!ts.length)continue;
    const W=wids(),id=W.id,acc=new Map(),f=[0,0,0];
    for(const t of ts){faceN(t,f);const l=Math.hypot(f[0],f[1],f[2])||1;for(let j=0;j<3;j++){const w=id[M.T[t*3+j]];let a=acc.get(w);if(!a)acc.set(w,a=[0,0,0]);a[0]+=f[0]/l;a[1]+=f[1]/l;a[2]+=f[2]/l}}
    const B=mbuild(),nv=new Map();
    for(const t of ts){const q=[0,1,2].map(j=>{const v=M.T[t*3+j],w=id[v];let r=nv.get(w);if(r==null){const a=acc.get(w),l=Math.hypot(a[0],a[1],a[2])||1;r=B.v(M.P[v*3]+a[0]/l*d,M.P[v*3+1]+a[1]/l*d,M.P[v*3+2]+a[2]/l*d,col[0],col[1],col[2]);nv.set(w,r)}return r});B.add(q[0],q[1],q[2],t)}
    const nt0=B.nt0,k=B.added;B.commit();for(let i=0;i<k;i++){M.tm[nt0+i]=mi;if(M.sel)M.sel[nt0+i]=0}nT+=k;nL++}
  KN.pts=[];ptsDraw();meshNew();lyList();intSync();
  msg(nT?(kind==='mir'?'Zrcátko přidáno':'Vrstva skla přidána')+(nL>1?' na obou stranách':'')+' ('+nT.toLocaleString('cs')+' trojúhelníků, '+LY.d+' mm nad povrchem). Ctrl+Z vrátí.':'Uvnitř obrysu jsem nenašel karoserii – klikej body přímo na povrch.',6000)}
// vrstvy = souvislé kusy trojúhelníků s materiálem glass_layer / mirror (každá vrstva má vlastní vrcholy)
function lyComps(){if(!M.T)return[];const gi=M.mats.indexOf('glass_layer'),mi=M.mats.indexOf('mirror');if(gi<0&&mi<0)return[];const n=M.del.length,par=new Map(),find=x=>{let r=x;while(par.get(r)!==r)r=par.get(r);while(par.get(x)!==r){const nx=par.get(x);par.set(x,r);x=nx}return r},un=(a,b)=>{a=find(a);b=find(b);if(a!==b)par.set(a,b)};
  const tris=[];for(let t=0;t<n;t++){if(M.del[t])continue;const m=M.tm[t];if(m!==gi&&m!==mi)continue;tris.push(t);for(let j=0;j<3;j++){const v=M.T[t*3+j];if(!par.has(v))par.set(v,v)}un(M.T[t*3],M.T[t*3+1]);un(M.T[t*3],M.T[t*3+2])}
  const G=new Map();for(const t of tris){const r=find(M.T[t*3]);let g=G.get(r);if(!g)G.set(r,g={k:M.tm[t]===mi?'mir':'win',t:[],x:0,y:0,z:0});g.t.push(t);const v=M.T[t*3]*3;g.x+=M.P[v];g.y+=M.P[v+1];g.z+=M.P[v+2]}
  const out=[...G.values()];for(const g of out){g.x/=g.t.length;g.y/=g.t.length;g.z/=g.t.length}return out.sort((a,b)=>a.k.localeCompare(b.k)||b.x-a.x)}
function lyList(){const L=$('edLyList');if(!L)return;L.innerHTML='';const C=lyComps();if(!C.length){L.innerHTML='<div class="note">Zatím žádná vrstva.</div>';return}
  const B=bbox(),xc=(B.min[0]+B.max[0])/2,zc=(B.min[2]+B.max[2])/2,cnt={win:0,mir:0};
  for(const g of C){cnt[g.k]++;const side=Math.abs(g.z-zc)<.12?'uprostřed':(g.z>zc?'pravá strana':'levá strana'),pos=g.x>xc+.25*(B.max[0]-B.min[0])?'vpředu':g.x<xc-.25*(B.max[0]-B.min[0])?'vzadu':'',row=document.createElement('div');row.className='row';
    const b=document.createElement('button');b.style.flex='1';b.textContent=(g.k==='mir'?'🪞 Zrcátko ':'🪟 Sklo ')+cnt[g.k]+' · '+[pos,side].filter(Boolean).join(', ')+' · '+g.t.length.toLocaleString('cs')+' tr.';b.title='Vybrat (zvýrazní se)';
    b.onclick=()=>{const s=selArr();s.fill(0);for(const t of g.t)s[t]=1;selDraw();msg('Vybraná vrstva je zvýrazněná.',2500)};
    const x=document.createElement('button');x.textContent='🗑';x.title='Smazat vrstvu';x.onclick=()=>{snap();for(const t of g.t)M.del[t]=1;if(M.sel)M.sel.fill(0);meshNew();lyList();msg('Vrstva smazána (Ctrl+Z vrátí).',3000)};
    row.append(b,x);L.appendChild(row)}}
function glassSel(){const n=M.del.length,s=selArr(),gi=M.mats.indexOf('glass');s.fill(0);let k=0;if(gi<0)return 0;for(let t=0;t<n;t++)if(!M.del[t]&&M.tm[t]===gi){s[t]=1;k++}return k}
function glassIso(f){if(!needModel())return;xsEnd();if(!glassSel())return msg('Model zatím nemá žádné sklo – nejdřív najdi nebo obkresli okna.');const g0=st.isoGap;st.isoGap=Math.max(.5,WIN.d/3);f();st.isoGap=g0;M.sel=null;selDraw();intSync()}
function winRecess(){if(!needModel())return;xsEnd();const gi=M.mats.indexOf('glass'),n=M.del.length;if(gi<0)return msg('Model zatím nemá žádné sklo.');const W=wids(),id=W.id,acc=new Map(),f=[0,0,0];let cnt=0;
  for(let t=0;t<n;t++){if(M.del[t]||M.tm[t]!==gi)continue;cnt++;faceN(t,f);for(let j=0;j<3;j++){const w=id[M.T[t*3+j]];let a=acc.get(w);if(!a)acc.set(w,a=[0,0,0]);a[0]+=f[0];a[1]+=f[1];a[2]+=f[2]}}
  if(!cnt)return msg('Model zatím nemá žádné sklo.');snap();const d=WIN.d/1000,P=M.P,done=new Uint8Array(P.length/3);
  for(let t=0;t<n;t++){if(M.del[t]||M.tm[t]!==gi)continue;for(let j=0;j<3;j++){const v=M.T[t*3+j];if(done[v])continue;done[v]=1;const a=acc.get(id[v]),l=Math.hypot(a[0],a[1],a[2])||1;P[v*3]-=a[0]/l*d;P[v*3+1]-=a[1]/l*d;P[v*3+2]-=a[2]/l*d}}
  computeCen();rebuildMesh();msg('Skla zapuštěna o '+WIN.d+' mm dovnitř (Ctrl+Z vrátí).',5000)}
// data pro výpočet interiéru (stejný tvar jako intData ve hře): poloha v rámu hry (x od zadku, y od země, z od středu)
function edIntD(){const B=bbox();if(!B)return null;const x0=B.min[0],y0=B.min[1],zc=(B.min[2]+B.max[2])/2,P=M.P,T=M.T,n=M.del.length,RP=new Float32Array(P.length);for(let i=0;i<P.length;i+=3){RP[i]=P[i]-x0;RP[i+1]=P[i+1]-y0;RP[i+2]=P[i+2]-zc}
  const I=[],tc=[];let gx0=1e9,gx1=-1e9,gy0=1e9,mxx=-1e9,mxy=-1e9,mny=1e9,mnz=1e9,mxz=-1e9;
  for(let t=0;t<n;t++){if(M.del[t]||M.tp[t]!==0)continue;const cl=matClass(M.mats[M.tm[t]]),k=cl==='glass'?1:(cl==='tire'||cl==='light')?2:0;I.push(T[t*3],T[t*3+1],T[t*3+2]);tc.push(k);
    for(let j=0;j<3;j++){const v=T[t*3+j]*3,x=RP[v],y=RP[v+1],z=RP[v+2];if(x>mxx)mxx=x;if(y>mxy)mxy=y;if(y<mny)mny=y;if(z<mnz)mnz=z;if(z>mxz)mxz=z;if(k===1){if(x<gx0)gx0=x;if(x>gx1)gx1=x;if(y<gy0)gy0=y}}}
  if(!I.length)return null;const hg=gx1>gx0,G={y0:mny,roofY:mxy,W:mxz-mnz,belt:hg?gy0:.55*mxy,xwr:hg?gx0:.26*mxx,xwf:hg?gx1:.6*mxx};
  return{RP,I:new Uint32Array(I),tc:new Uint8Array(tc),G,L:B.max[0]-x0,H:mxy,off:[x0,y0,zc]}}
function ckToggle(on){if(!three)return;if(on==null)on=!three.ck;if(on&&!M.T)return msg('Nejdřív otevři auto.');
  if(!on){ckClear();if(three.ck&&three.ck.cache)for(const q of three.ck.cache.values())q.dispose();three.ck=null;rebuildMesh();intSync();return}
  three.ck={yaw:0,pit:-.06,fov:72,U:{iB:{value:new THREE.Vector4(0,1,2,0)},iC0:{value:new THREE.Color(0x26272b).convertSRGBToLinear()},iC1:{value:new THREE.Color(0x9b968e).convertSRGBToLinear()},iE:{value:new THREE.Vector4(0,-9,0,.0144)},iH:{value:0},iX:{value:new THREE.Vector4(-99,-99,0,0)},iK:{value:new THREE.Vector3(0,1,0)},iR:{value:[0,0,0,0,0,0,0,0]},iO:{value:new THREE.Vector3()}}};ckRefresh();intSync();msg('Náhled z očí řidiče – táhnutím myší se rozhlížíš, kolečko mění zorný úhel. Posuvníky dolaď polohu očí.',6000)}
function ckClear(){if(three&&three.ckG){three.sc.remove(three.ckG);if(three.ckP)three.ckP.dispose();three.ckG=null;three.ckP=null}}
function ckRefresh(){if(!three||!three.ck)return;ckClear();const D=edIntD();if(!D)return;let Y;try{Y=intLayout(D,M.cfg||{})}catch(e){console.warn(e);return msg('Interiér se nepodařilo spočítat: '+(e.message||e))}
  const c=M.cfg||{},mode=intMode(c,Y),g=new THREE.Group();g.position.set(D.off[0],D.off[1],D.off[2]);three.sc.add(g);three.ckG=g;
  if(mode==='gen'){try{three.ckP=intGeo(g,{redline:(c.redline||7000),vTop:75},Object.assign({name:M.name},c),Y)}catch(e){console.warn('interiér',e)}}
  const ck=three.ck;ck.eye=new THREE.Vector3(Y.eye[0]+D.off[0],Y.eye[1]+D.off[1],Y.eye[2]+D.off[2]);ck.Y=Y;ck.off=D.off;const U=ck.U;U.iO.value.set(D.off[0],D.off[1],D.off[2]);U.iB.value.set(Y.belt+.01,Y.belt+.55*(Y.roofD-Y.belt),Y.roofD-.06,Y.glass?(Y.hasWS===false?2:0):1);U.iE.value.set(Y.eye[0],Y.eye[1],Y.eye[2],.0144);
  U.iH.value=mode==='gen'?1:0;U.iX.value.set(Y.xBk+.05,Y.xF-.05,Y.floorY+.02,0);U.iK.value.set(Y.belt,Y.roofD,Y.hwI);U.iR.value=intRoofCut(Y);
  $('edCkInfo').textContent='Interiér: '+({gen:'vygenerovaný hrou',model:'z modelu',off:'žádný'}[mode])+(c.int?'':' (automaticky – '+(Y.seat?'model má vlastní sedačky':'model nemá vlastní interiér')+')')+' · oči '+Math.round(Y.eye[1]*100)+' cm nad zemí'+(Y.hasWS?'':' · přední sklo nenalezeno – najdi nebo obkresli okna');
  ckMats()}
// vnitřek karoserie v náhledu z kokpitu: rubové strany ploch tmavé (nahoře světlejší strop), jako ve hře
function ckMats(){const ck=three.ck,m0=three.mesh;if(!ck||!m0||!ck.U)return;
  ck.cache=ck.cache||new Map();const U0=ck.U;const arr=Array.isArray(m0.material)?m0.material:[m0.material];
  m0.material=arr.map(m=>{if(m.userData&&m.userData.ck)return m;if(m.transparent)return m;let q=ck.cache.get(m.uuid);if(q)return q;q=m.clone();q.userData=Object.assign({},m.userData,{ck:1});q.side=THREE.DoubleSide;
    q.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U0);sh.vertexShader='varying vec3 vCkP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCkP=position;');
      sh.fragmentShader='uniform vec4 iB;uniform vec3 iC0;uniform vec3 iC1;uniform vec4 iE;uniform float iH;uniform vec4 iX;uniform vec3 iK;uniform float iR[8];uniform vec3 iO;varying vec3 vCkP;\n'+sh.fragmentShader.replace('void main() {','void main() {\n{vec3 p=vCkP-iO,q=vec3(p.xy,abs(p.z)),d=p-iE.xyz;if(dot(d,d)<iE.w)discard;if(!gl_FrontFacing&&iB.w>.5&&p.y>iB.x&&(iB.w<1.5||p.x>iE.x+.2))discard;'+
        'if(iH>.5&&q.x>iX.x&&q.x<iX.y&&q.y>iX.z){float fr=(q.x-iX.x)/(iX.y-iX.x)*7.,lim=iR[7];for(int k=0;k<7;k++){if(fr>=float(k)&&fr<float(k+1))lim=mix(iR[k],iR[k+1],fr-float(k));}if(q.y<lim){float tk=clamp((q.y-iK.x)/max(.05,iK.y-iK.x),0.,1.);if(q.z<iK.z*(1.-.35*tk)-.1)discard;}}}').replace('#include <color_fragment>','#include <color_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=mix(iC0,iC1,smoothstep(iB.y,iB.z,vCkP.y-iO.y));').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(!gl_FrontFacing)roughnessFactor=.9;').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nif(!gl_FrontFacing)metalnessFactor=0.;')};
    q.customProgramCacheKey=()=>'edck'+m.type;ck.cache.set(m.uuid,q);return q})}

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
// ---------------------------------------------------------------- DISKY DO OBCHODU (záložka „Disky do obchodu“)
// model kola z Tripa → jen disk: osa (nejkratší rozměr), líc, odříznutí pneumatiky (poloměr) a brzd (zevnitř), zjednodušení (QEM) na úroveň hi a lo,
// ostré hrany (rozdělené vrcholy), tmavé díly (šrouby, střed) mimo přebarvení; náhled s herní pneumatikou (tyreBuild) → PUT /api/wheels (jen admin).
// Ve hře: Dílna → ◎ Disky → Model disků (rimApply v index.html). Model se ukládá jako jednotkový disk: poloměr 1, osa z, líc +z, šířka z ∈ ±1.
var RE={sc:null,g:null,on:false,W:null,ax:2,flip:false,cut:1,inner:0,q:8000,mt:80,ro:30,dk:true,ty:'road',show:true,out:null,id:null,name:'',price:15000,list:[],orb0:null,mode:'cut',fr:null,
  sh:{dish:0,lip:0,cs:100,sp:100,spN:0,dz:100,rf:100,wf:100,bd:0},inch:0,tst:{sh:'n',tx:'',tc:'#ffffff',ws:0,wc:'#1fd6c6'},ds:null,spA:null};
const RE_SH0={dish:0,lip:0,cs:100,sp:100,spN:0,dz:100,rf:100,wf:100,bd:0},RE_TST0={sh:'n',tx:'',tc:'#ffffff',ws:0,wc:'#1fd6c6'};
const RE_R=.33,RE_RIM=.235,RE_W=.245;   // náhled: pneumatika 245/40 R18
function reScene(){if(RE.sc)return;const sc=new THREE.Scene();sc.background=three.sc.background;sc.environment=three.sc.environment;
  sc.add(new THREE.HemisphereLight(0xe8f0ff,0x3a3530,.75));const d1=new THREE.DirectionalLight(0xffffff,1.6);d1.position.set(2,4,5);sc.add(d1);const d2=new THREE.DirectionalLight(0xbfd0ff,.5);d2.position.set(-3,2,-4);sc.add(d2);
  const gr=new THREE.GridHelper(3,30,0x3a4654,0x262f39);sc.add(gr);RE.g=new THREE.Group();sc.add(RE.g);RE.sc=sc;RE.grid=gr}
function reEnter(){reScene();if(!RE.on){RE.orb0=Object.assign({},three.orb);RE.on=true;reCam()}reList();reShow();reSync()}
function reLeave(){if(!RE.on)return;RE.on=false;if(RE.orb0)Object.assign(three.orb,RE.orb0)}
function reCam(){const o=three.orb;o.tx=0;o.ty=RE_R;o.tz=0;o.dist=1.35;o.yaw=Math.PI/2-.55;o.pit=.18}
const reLum=(C,i)=>.2126*C[i]+.7152*C[i+1]+.0722*C[i+2];
// ---- import: soubor → svařený model (≤ 120 000 trojúhelníků), střed v ose, největší poloměr = 1
async function reImport(files){if(!files.length)return;if(RE.out&&RE.dirty&&!confirm('Zahodit rozpracovaný disk?'))return;
  busy('Čtu soubory…');try{const{root,main,urls}=await readModel(files);busy('Zapékám textury do barev…');await tick();
    const raw=await flatten(root,{noScale:true});for(const u in urls)URL.revokeObjectURL(urls[u]);if(!raw.nT)throw new Error('model neobsahuje žádné plochy');
    let mn=[1e30,1e30,1e30],mx=[-1e30,-1e30,-1e30];const P=raw.P;for(let i=0;i<P.length;i+=3)for(let k=0;k<3;k++){if(P[i+k]<mn[k])mn[k]=P[i+k];if(P[i+k]>mx[k])mx[k]=P[i+k]}
    let ex=[0,1,2].map(k=>mx[k]-mn[k]),c=[0,1,2].map(k=>(mn[k]+mx[k])/2);const S=2/Math.max(ex[0],ex[1],ex[2]);for(let i=0;i<P.length;i+=3)for(let k=0;k<3;k++)P[i+k]=(P[i+k]-c[k])*S;
    // natočené kolo (osa šikmo): hlavní osy plochy → osa kola = směr nejmenšího rozptylu; skoro rovnoběžné s osami souřadnic se nechá být
    const Q=rePCA(raw);if(Q){for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2];P[i]=Q[0]*x+Q[1]*y+Q[2]*z;P[i+1]=Q[3]*x+Q[4]*y+Q[5]*z;P[i+2]=Q[6]*x+Q[7]*y+Q[8]*z}
      mn=[1e30,1e30,1e30];mx=[-1e30,-1e30,-1e30];for(let i=0;i<P.length;i+=3)for(let k=0;k<3;k++){if(P[i+k]<mn[k])mn[k]=P[i+k];if(P[i+k]>mx[k])mx[k]=P[i+k]}
      ex=[0,1,2].map(k=>mx[k]-mn[k]);c=[0,1,2].map(k=>(mn[k]+mx[k])/2);for(let i=0;i<P.length;i+=3)for(let k=0;k<3;k++)P[i+k]-=c[k]}
    busy('Svařuji vrcholy…');await tick();const w=await worker('weld',{P:raw.P,C:raw.C,T:raw.T,A:raw.A,cell:.0015},[raw.P.buffer,raw.C.buffer,raw.T.buffer,raw.A.buffer]);
    let W={P:w.P,C:w.C,T:w.T};const nT=W.T.length/3;
    if(nT>120000){busy('Zjednodušuji náhled…');await tick();const s=await worker('simplify',{P:W.P.slice(),T:W.T.slice(),A:new Int32Array(nT).map((_,i)=>i),target:120000});const C2=new Float32Array(s.P.length);for(let i=0;i<s.vmap.length;i++){const o=s.vmap[i]*3;C2[i*3]=W.C[o];C2[i*3+1]=W.C[o+1];C2[i*3+2]=W.C[o+2]}W={P:s.P,C:C2,T:s.T}}
    RE.W=W;RE.out=null;RE.id=null;RE.mode='cut';RE.ds=null;RE.spA=null;RE.sh=Object.assign({},RE_SH0);RE.inch=0;RE.tst=Object.assign({},RE_TST0);RE.name=main.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim().slice(0,24);RE.dirty=true;
    RE.ax=ex.indexOf(Math.min(ex[0],ex[1],ex[2]));RE.flip=false;reFrame();RE.flip=reOuter()<0;reFrame();reAutoCut();RE.inner=0;
    busy('');reShow();reSync();msg('Kolo načteno ('+(W.T.length/3).toLocaleString('cs')+' trojúhelníků). Zkontroluj osu a líc, hranici disku (pneumatika je červeně) a dej „Připravit pro hru“.',9000)}
  catch(e){console.error(e);busy('');msg('Import disku se nepovedl: '+(e.message||e),8000)}}
// hlavní osy (kovariance těžišť trojúhelníků vážená plochou, Jacobi 3×3) → matice otočení (řádky = osy, poslední = nejmenší rozptyl), det = +1
function rePCA(raw){const P=raw.P,T=raw.T,nt=T.length/3;let sw=0;const m=[0,0,0],C=[0,0,0,0,0,0,0,0,0];
  const cen=t=>{const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3;return[(P[a]+P[b]+P[c])/3,(P[a+1]+P[b+1]+P[c+1])/3,(P[a+2]+P[b+2]+P[c+2])/3]};
  const ar=t=>{const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];return .5*Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)};
  const st=Math.max(1,Math.floor(nt/200000));for(let t=0;t<nt;t+=st){const w=ar(t),q=cen(t);sw+=w;for(let k=0;k<3;k++)m[k]+=w*q[k]}if(!(sw>0))return null;for(let k=0;k<3;k++)m[k]/=sw;
  for(let t=0;t<nt;t+=st){const w=ar(t),q=cen(t),d=[q[0]-m[0],q[1]-m[1],q[2]-m[2]];for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[i*3+j]+=w*d[i]*d[j]}
  const A=C.map(x=>x/sw),V=[1,0,0,0,1,0,0,0,1];
  for(let sweep=0;sweep<30;sweep++){let off=Math.abs(A[1])+Math.abs(A[2])+Math.abs(A[5]);if(off<1e-12)break;
    for(const[p,q]of[[0,1],[0,2],[1,2]]){const apq=A[p*3+q];if(Math.abs(apq)<1e-15)continue;const th=(A[q*3+q]-A[p*3+p])/(2*apq),t=Math.sign(th||1)/(Math.abs(th)+Math.sqrt(th*th+1)),c=1/Math.sqrt(t*t+1),s=t*c;
      for(let k=0;k<3;k++){const akp=A[k*3+p],akq=A[k*3+q];A[k*3+p]=c*akp-s*akq;A[k*3+q]=s*akp+c*akq}
      for(let k=0;k<3;k++){const apk=A[p*3+k],aqk=A[q*3+k];A[p*3+k]=c*apk-s*aqk;A[q*3+k]=s*apk+c*aqk}
      for(let k=0;k<3;k++){const vkp=V[k*3+p],vkq=V[k*3+q];V[k*3+p]=c*vkp-s*vkq;V[k*3+q]=s*vkp+c*vkq}}}
  const ev=[0,1,2].map(i=>({l:A[i*4],v:[V[i],V[3+i],V[6+i]]})).sort((a,b)=>b.l-a.l),ax=ev[2].v;
  // osa už leží podél některé osy souřadnic (do 4°)? pak nic neotáčet
  if(Math.max(Math.abs(ax[0]),Math.abs(ax[1]),Math.abs(ax[2]))>Math.cos(4*Math.PI/180))return null;
  if(ev[0].l-ev[2].l<1e-9)return null;const e0=ev[0].v,e1=ev[1].v;let e2=[e0[1]*e1[2]-e0[2]*e1[1],e0[2]*e1[0]-e0[0]*e1[2],e0[0]*e1[1]-e0[1]*e1[0]];
  return[e0[0],e0[1],e0[2],e1[0],e1[1],e1[2],e2[0],e2[1],e2[2]]}
// souřadnice kola: (u, v) = rovina disku, w = osa (+ = líc); cyklická záměna os + otočení o 180° kolem v zachová orientaci trojúhelníků
function reFrame(){const W=RE.W;if(!W)return;const n=W.P.length/3,a=RE.ax,ia=(a+1)%3,ib=(a+2)%3,f=RE.flip?-1:1,F=new Float32Array(n*3),rad=new Float32Array(n);let Rm=0;
  for(let i=0;i<n;i++){const u=W.P[i*3+ia]*f,v=W.P[i*3+ib],w=W.P[i*3+a]*f;F[i*3]=u;F[i*3+1]=v;F[i*3+2]=w;rad[i]=Math.hypot(u,v);if(rad[i]>Rm)Rm=rad[i]}
  const nt=W.T.length/3,tr=new Float32Array(nt),tw=new Float32Array(nt),tl=new Float32Array(nt),ta=new Float32Array(nt);
  for(let t=0;t<nt;t++){const A=W.T[t*3],B=W.T[t*3+1],C=W.T[t*3+2];tr[t]=Math.max(rad[A],rad[B],rad[C])/Rm;tw[t]=(F[A*3+2]+F[B*3+2]+F[C*3+2])/3;tl[t]=(reLum(W.C,A*3)+reLum(W.C,B*3)+reLum(W.C,C*3))/3;
    const ux=F[B*3]-F[A*3],uy=F[B*3+1]-F[A*3+1],uz=F[B*3+2]-F[A*3+2],vx=F[C*3]-F[A*3],vy=F[C*3+1]-F[A*3+1],vz=F[C*3+2]-F[A*3+2];ta[t]=.5*Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)}
  RE.fr={F,rad,Rm,tr,tw,tl,ta}}
// líc: střed disku (krytka, šrouby, dosedací plocha) leží u vnější strany – brzdový kotouč uprostřed má díru, tak se nepočítá; záporné = líc je na druhé straně
function reOuter(){const f=RE.fr;if(!f)return 1;let a=0,s=0;for(let t=0;t<f.tr.length;t++){if(f.tr[t]>.25)continue;a+=f.ta[t];s+=f.ta[t]*f.tw[t]}
  if(a>0)return s>=0?1:-1;let b=0,c=0;for(let t=0;t<f.tr.length;t++){if(f.tr[t]>.55)continue;if(f.tw[t]>0)b+=f.ta[t];else c+=f.ta[t]}return b>=c?1:-1}
// hranice disku: nejvzdálenější prstenec, kde ještě převládají světlé (kovové) plochy; když tmavá pneumatika chybí, bere se celý model
// světlé / tmavé plochy: dvě skupiny podle jasu (k-means vážený plochou) – pneumatika z Tripa bývá spíš tmavě šedá než černá
function reSplit(v,w){let a=1e9,b=-1e9;for(let i=0;i<v.length;i++){if(v[i]<a)a=v[i];if(v[i]>b)b=v[i]}let lo=a+(b-a)*.25,hi=a+(b-a)*.75,dk=0;
  for(let it=0;it<14;it++){let s0=0,w0=0,s1=0,w1=0;const m=(lo+hi)/2;for(let i=0;i<v.length;i++){const q=w?w[i]:1;if(v[i]<m){s0+=v[i]*q;w0+=q}else{s1+=v[i]*q;w1+=q}}if(w0)lo=s0/w0;if(w1)hi=s1/w1;dk=w0/Math.max(1e-12,w0+w1)}
  return{lo,hi,thr:(lo+hi)/2,dk}}
function reAutoCut(){const f=RE.fr;if(!f){RE.cut=1;return}const S=reSplit(f.tl,f.ta);if(S.hi-S.lo<.12){RE.cut=S.hi>.4?1:.72;return}   // bez kontrastu: světlé = jen disk, tmavé = typický poměr
  const N=80,L=new Float64Array(N),D=new Float64Array(N);let tot=0,dkOut=0;
  for(let t=0;t<f.tr.length;t++){const b=Math.min(N-1,f.tr[t]*N|0),a=f.ta[t];tot+=a;if(f.tl[t]>=S.thr)L[b]+=a;else{D[b]+=a;if(f.tr[t]>.75)dkOut+=a}}
  if(dkOut<tot*.08){RE.cut=1;return}
  let cut=.72;for(let b=N-1;b>=N*.35;b--){const s=L[b]+D[b];if(s>0&&L[b]>s*.45&&L[b]>tot*.002){cut=Math.min(1,(b+1.5)/N);break}}RE.cut=cut}
function reKeep(){const f=RE.fr,nt=f.tr.length,k=new Uint8Array(nt);let w0=1e9,w1=-1e9;for(let t=0;t<nt;t++)if(f.tr[t]<=RE.cut+1e-4){k[t]=1;if(f.tw[t]<w0)w0=f.tw[t];if(f.tw[t]>w1)w1=f.tw[t]}
  const wc=w0+RE.inner/100*(w1-w0),rb=RE.cut*.86;if(RE.inner>0)for(let t=0;t<nt;t++)if(k[t]&&f.tw[t]<wc&&f.tr[t]<rb)k[t]=2;return k}   // zevnitř jen brzdy a náboj – ne vana ráfku (ta drží pneumatiku)
// ---- náhled ořezu: zachovaný disk v barvách, odříznuté části červeně (průsvitně)
function reClear(){while(RE.g.children.length){const o=RE.g.children.pop();o.traverse(q=>{if(q.geometry&&!q.userData.keepGeo)q.geometry.dispose();if(q.material)[].concat(q.material).forEach(m=>m.dispose())})}}
function reShow(){if(!RE.sc)return;reClear();RE.grid.visible=true;
  if(RE.mode==='game'&&RE.out){reGame();return}const W=RE.W,f=RE.fr;if(!W||!f)return;const k=reKeep(),S=RE_R,n=W.P.length/3;
  const pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=f.F[i*3]*S;pos[i*3+1]=f.F[i*3+1]*S+RE_R;pos[i*3+2]=f.F[i*3+2]*S}
  const col=new Float32Array(n*3);for(let i=0;i<n*3;i++)col[i]=Math.pow(W.C[i],2.2);
  const mk=(want,mat)=>{const I=[];for(let t=0;t<k.length;t++)if(want(k[t]))I.push(W.T[t*3],W.T[t*3+1],W.T[t*3+2]);if(!I.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(I);g.computeVertexNormals();RE.g.add(new THREE.Mesh(g,mat))};
  mk(x=>x===1,new THREE.MeshStandardMaterial({vertexColors:true,metalness:RE.mt/100*.6,roughness:Math.max(.3,RE.ro/100)}));
  if(RE.show)mk(x=>x!==1,new THREE.MeshBasicMaterial({color:0xff3b30,transparent:true,opacity:.28,depthWrite:false}))}
// ---- příprava pro hru: výřez → normalizace → QEM (hi, lo) → ostré hrany → tmavé díly zvlášť → Int16/Uint8
function reCrease(P,C,T,deg){const nv=P.length/3,nt=T.length/3,cs=Math.cos(deg*Math.PI/180),FN=new Float32Array(nt*3),inc=Array.from({length:nv},()=>[]);
  for(let t=0;t<nt;t++){const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;FN[t*3]=nx/l;FN[t*3+1]=ny/l;FN[t*3+2]=nz/l;for(let j=0;j<3;j++)inc[T[t*3+j]].push(t*3+j)}
  const OP=[],OC=[],OT=new Uint32Array(T.length);
  for(let v=0;v<nv;v++){const cl=[];for(const c of inc[v]){const t=c/3|0;let hit=null;for(const q of cl)if(FN[t*3]*q.n[0]+FN[t*3+1]*q.n[1]+FN[t*3+2]*q.n[2]>cs){hit=q;break}
      if(!hit){hit={i:OP.length/3,n:[FN[t*3],FN[t*3+1],FN[t*3+2]]};cl.push(hit);OP.push(P[v*3],P[v*3+1],P[v*3+2]);OC.push(C[v*3],C[v*3+1],C[v*3+2])}OT[c]=hit.i}}
  return{P:OP,C:OC,T:OT}}
function rePack(P,C,T,dk){const nt=T.length/3,K=new Uint8Array(nt);
  if(dk){const lv=new Float32Array(nt);for(let t=0;t<nt;t++)lv[t]=(reLum(C,T[t*3]*3)+reLum(C,T[t*3+1]*3)+reLum(C,T[t*3+2]*3))/3;const S=reSplit(lv,null);   // tmavé díly jen když jsou menšinou a výrazně tmavší
    if(S.hi-S.lo>.22&&S.dk<.4)for(let t=0;t<nt;t++)if(lv[t]<S.thr)K[t]=1}const ord=[];for(let t=0;t<nt;t++)if(!K[t])ord.push(t);const g=ord.length;for(let t=0;t<nt;t++)if(K[t])ord.push(t);
  const nv=P.length/3,big=nv>65535,TI=big?new Uint32Array(nt*3):new Uint16Array(nt*3);ord.forEach((t,i)=>{TI[i*3]=T[t*3];TI[i*3+1]=T[t*3+1];TI[i*3+2]=T[t*3+2]});
  const QP=new Int16Array(nv*3),QC=new Uint8Array(nv*3);for(let i=0;i<nv*3;i++){QP[i]=Math.round(Math.max(-1,Math.min(1,P[i]))*32767);QC[i]=Math.round(Math.max(0,Math.min(1,C[i]))*255)}
  return{P:QP,C:QC,T:TI,g,T32:big?1:0}}
async function rePrep(){const W=RE.W,f=RE.fr;if(!W||!f)return false;const k=reKeep();
  const vm=new Int32Array(W.P.length/3).fill(-1),SP=[],SC=[],ST=[];let Rr=0,w0=1e9,w1=-1e9;
  for(let t=0;t<k.length;t++){if(k[t]!==1)continue;for(let j=0;j<3;j++){const v=W.T[t*3+j];if(vm[v]<0){vm[v]=SP.length/3;SP.push(f.F[v*3],f.F[v*3+1],f.F[v*3+2]);SC.push(W.C[v*3],W.C[v*3+1],W.C[v*3+2]);Rr=Math.max(Rr,f.rad[v]);w0=Math.min(w0,f.F[v*3+2]);w1=Math.max(w1,f.F[v*3+2])}ST.push(vm[v])}}
  if(ST.length<36){msg('Po ořezu nezbyl skoro žádný disk – posuň hranici disku nebo ořez zevnitř.');return false}
  const wc=(w0+w1)/2,hw=Math.max(1e-4,(w1-w0)/2);for(let i=0;i<SP.length;i+=3){SP[i]/=Rr;SP[i+1]/=Rr;SP[i+2]=(SP[i+2]-wc)/hw}
  const lvl=async(P,C,T,target)=>{const nt=T.length/3;if(nt>target){const s=await worker('simplify',{P:new Float32Array(P),T:new Uint32Array(T),A:new Int32Array(nt).map((_,i)=>i),target});const C2=new Float32Array(s.P.length);for(let i=0;i<s.vmap.length;i++){const o=s.vmap[i]*3;C2[i*3]=C[o];C2[i*3+1]=C[o+1];C2[i*3+2]=C[o+2]}return{P:s.P,C:C2,T:s.T}}return{P:new Float32Array(P),C:new Float32Array(C),T:new Uint32Array(T)}};
  busy('Zjednodušuji disk…');await tick();
  // zjednodušení v souřadnicích se skutečným poměrem (osa krát poloviční šířka), aby se paprsky nedeformovaly
  const asp=hw/Rr,PA=SP.slice();for(let i=2;i<PA.length;i+=3)PA[i]*=asp;
  const hi=await lvl(PA,SC,ST,RE.q);busy('Úroveň pro mobil…');await tick();const lo=await lvl(hi.P,hi.C,hi.T,Math.max(600,Math.round(RE.q/3)));
  const fin=L=>{for(let i=2;i<L.P.length;i+=3)L.P[i]/=asp;const c=reCrease(L.P,L.C,L.T,40);return rePack(c.P,c.C,c.T,RE.dk)};
  RE.out={hi:fin(hi),lo:fin(lo),spec:{a:asp,mt:RE.mt/100,ro:RE.ro/100}};RE.spA=reSpokes(RE.out.hi);RE.mode='game';RE.dirty=true;busy('');return true}
// ---- náhled jako ve hře: disk + generovaná pneumatika, otáčí se pomalu
// spec z editoru: tvar disku, průměr v palcích, pneumatika, návrh (ukládá se s diskem, hra ho použije v rimGeo / rimBuild / tyreApply)
function reSpec(){const h=RE.sh,o={},A=RE.spA||{n:0,ph:0};if(h.dish)o.dish=h.dish/100;if(h.lip)o.lip=h.lip/100;if(h.cs!==100)o.cs=h.cs/100;if(h.sp!==100){o.sp=h.sp/100;o.spN=h.spN||A.n;o.sp0=h.spN&&h.spN!==A.n?0:A.ph}if(h.dz!==100)o.dz=h.dz/100;if(h.rf&&h.rf!==100)o.rf=h.rf/100;if(h.wf&&h.wf!==100)o.wf=h.wf/100;if(h.bd)o.bd=h.bd/1000;
  if(RE.inch)o.in=RE.inch;const t=RE.tst;if(t.sh!=='n'||t.tx||t.ws){o.ty={sh:t.sh};if(t.tx)o.ty.tx=t.tx;o.ty.tc=t.tc;if(t.ws){o.ty.ws=t.ws;o.ty.wc=t.wc}}if(RE.ds)o.ds=Object.assign({},RE.ds);return o}
function reModelObj(){const o=RE.out,sp=Object.assign({},o.spec,{mt:RE.mt/100,ro:RE.ro/100});for(const k of['dish','lip','cs','sp','spN','sp0','dz','in','ty','ds','rf','wf','bd'])delete sp[k];return{spec:Object.assign(sp,reSpec()),lv:{hi:o.hi,lo:o.lo},geo:{}}}
// počet a natočení paprsků z modelu (Int16, jednotkový disk): úhlová Fourierova analýza ploch líce v pásmu paprsků (váha = plocha v rovině disku, jen přední polovina pásma – brzdový kotouč vzadu neruší)
function reSpokes(L){const P=L.P,T=L.T,nt=T.length/3,q=32767,F=[];let z0=9,z1=-9;
  for(let t=0;t<nt;t++){const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3,x=(P[a]+P[b]+P[c])/3/q,y=(P[a+1]+P[b+1]+P[c+1])/3/q,z=(P[a+2]+P[b+2]+P[c+2])/3/q,r=Math.hypot(x,y);if(r<.36||r>.8)continue;
    const ar=Math.abs((P[b]-P[a])*(P[c+1]-P[a+1])-(P[b+1]-P[a+1])*(P[c]-P[a]))/q/q*.5;if(ar<=0)continue;F.push(Math.atan2(y,x),z,ar);if(z<z0)z0=z;if(z>z1)z1=z}
  const zc=(z0+z1)/2,S=[];for(let k=0;k<=24;k++)S.push([0,0]);let c=0;
  for(let i=0;i<F.length;i+=3){if(F[i+1]<zc)continue;const a=F[i],w=F[i+2];c+=w;for(let k=3;k<=24;k++){S[k][0]+=w*Math.cos(k*a);S[k][1]+=w*Math.sin(k*a)}}
  if(!(c>0))return{n:0,ph:0};const M=S.map(v=>Math.hypot(v[0],v[1])/c);let mx=0;for(let k=3;k<=12;k++)mx=Math.max(mx,M[k]);if(mx<.12)return{n:0,ph:0};
  for(let k=3;k<=12;k++)if(M[k]>=mx*.6)return{n:k,ph:Math.atan2(S[k][1],S[k][0])/k};return{n:0,ph:0}}
// ---- vlastní disk z paprsků (jednotkový disk: poloměr 1, osa z, líc +z, z ∈ ±1) ----
const RE_DS0={n:5,st:'str',w:1,t:1,tw:0,cap:.22,b:5,c:'#c9ccd0'};
function reDesignGeo(ds,NL){const P=[],C=[],T=[],hx=h=>{const v=parseInt((h||'#c9ccd0').slice(1),16);return[(v>>16&255)/255,(v>>8&255)/255,(v&255)/255]},col=hx(ds.c),side=col.map(v=>v*.86),inn=col.map(v=>v*.5),dark=[.13,.13,.14],cap=ds.cap,PI2=Math.PI*2;
  const V=(x,y,z,c)=>{P.push(x,y,z);C.push(c[0],c[1],c[2]);return P.length/3-1};
  // rotační plocha: profil [r,z] zezadu dopředu, normála podle pořadí bodů (vlevo od směru profilu = ven)
  const lathe=(prof,n,c,ox,oy)=>{const b=P.length/3,m=prof.length;ox=ox||0;oy=oy||0;for(let j=0;j<=n;j++){const a=j/n*PI2,ca=Math.cos(a),sa=Math.sin(a);for(const q of prof)V(ox+q[0]*ca,oy+q[0]*sa,q[1],q[2]||c)}
    for(let j=0;j<n;j++)for(let i=0;i<m-1;i++){const a=b+j*m+i,a2=a+1,c2=a+m,d=c2+1;T.push(a,c2,a2,a2,c2,d)}};
  // obruč: vnitřní plocha (vidět mezi paprsky), čelní límec, vnější plocha
  lathe([[1.0,-1,inn],[1.0,.78,col],[1.0,.9],[.99,.98],[.965,1.0],[.94,.97],[.93,.86,inn],[.93,-1,inn]].map(q=>[q[0],q[1],q[2]||col]),NL,col);
  const hz=.5,ST=ds.st,N=ds.n,tw=ds.tw||0;
  // náboj se šrouby a krytkou
  lathe([[cap*1.06,hz-.16],[cap,hz-.02],[cap*.9,hz+.04],[cap*.5,hz+.06],[cap*.3,hz+.07],[0,hz+.07]],Math.max(24,NL/2),col);
  lathe([[cap*.34,hz+.06],[cap*.3,hz+.13],[cap*.18,hz+.17],[0,hz+.18]],24,dark);
  for(let k=0;k<ds.b;k++){const a=k/ds.b*PI2+Math.PI/ds.b,rx=Math.cos(a)*cap*.64,ry=Math.sin(a)*cap*.64;lathe([[.03,hz+.05],[.03,hz+.1],[0,hz+.1]],8,dark,rx,ry)}
  // paprsky: sweep obdélníkového průřezu z náboje k obruči, styl určuje dráhu (úhel podle s) a šířku
  const spoke=(f,wd,dp)=>{const S=10,rows=[];for(let i=0;i<=S;i++){const s=i/S,r=cap*.9+(.935-cap*.9)*s,th=f(s),hw=wd(s)*.5,t=dp*(1-.25*s)*.5,zc=hz-.04+(.8-hz+.04)*Math.pow(s,1.15),lx=-Math.sin(th),ly=Math.cos(th),cx=Math.cos(th)*r,cy=Math.sin(th)*r;
      rows.push([V(cx+lx*hw,cy+ly*hw,zc+t,col),V(cx-lx*hw,cy-ly*hw,zc+t,col),V(cx-lx*hw,cy-ly*hw,zc-t,side),V(cx+lx*hw,cy+ly*hw,zc-t,side)])}
    for(let i=0;i<S;i++){const A=rows[i],B=rows[i+1];for(let q=0;q<4;q++){const a=A[q],b=A[(q+1)%4],c=B[q],d=B[(q+1)%4];T.push(a,b,c,b,d,c)}}};
  const W0=.21*ds.w*Math.sqrt(5/N),D0=.3*ds.t,ang=PI2/N,curve=s=>tw*.55*s*s;
  for(let i=0;i<N;i++){const t0=i*ang;
    if(ST==='str')spoke(s=>t0+curve(s),s=>W0*(1-.3*s),D0);
    else if(ST==='spl'){const d=ang*.16;for(const sg of[-1,1])spoke(s=>t0+curve(s)+sg*(.02+d*s),s=>W0*.55*(1-.2*s),D0)}
    else if(ST==='y'){spoke(s=>t0+curve(s*.45),s=>W0*(1-.2*s),D0*.98);const d=ang*.24;for(const sg of[-1,1])spoke(s=>t0+curve(s)+sg*d*Math.max(0,(s-.35)/.65),s=>s<.4?W0*.3:W0*.58,D0)}
    else if(ST==='mesh'){const d=ang*.5;for(const sg of[-1,1])spoke(s=>t0+sg*d*(s-.5)*2+curve(s),s=>W0*.42,D0*.85)}
    else if(ST==='tur')spoke(s=>t0+(.35+tw*.9)*Math.pow(s,1.3),s=>W0*(1.15-.55*s),D0*.9);
    else spoke(s=>t0+curve(s),s=>Math.min(ang*.78*(cap+(.93-cap)*s),W0*3.2+ang*.5*(cap+(.93-cap)*s)),D0*.8)}
  return{P,C,T}}
function reDesign(){const ds=RE.ds;if(!ds)return;const mk=NL=>{const g=reDesignGeo(ds,NL),c=reCrease(g.P,g.C,new Uint32Array(g.T),40);return rePack(c.P,c.C,c.T,true)};
  RE.out={hi:mk(96),lo:mk(48),spec:{a:.44,mt:RE.mt/100,ro:RE.ro/100}};RE.spA={n:ds.n,ph:0};RE.mode='game';RE.dirty=true}
function reWheel(lv,ty){const M=reModelObj(),rim=RE.inch?Math.max(RE_R*.45,Math.min(RE_R*.9,RE.inch*.0127)):RE_RIM,f=rimFit(rim,RE_W,M.spec.a||.45,M.spec),g=new THREE.Group(),st=rimTyreSt(M.spec),tr=rimBead(M.spec,rim,RE_R);
  const t=tyreBuild(ty||RE.ty,RE_R,tr,RE_W,1,48,st),tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(t.pos,3));tg.setAttribute('normal',new THREE.BufferAttribute(t.nrm,3));tg.setAttribute('color',new THREE.BufferAttribute(t.col,3));tg.setIndex(new THREE.BufferAttribute(t.idx,1));
  const tm=new THREE.Mesh(tg,new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.93,metalness:0}));g.add(tm);if(st&&st.tx){const tx=tyreText(st,RE_R,tr,RE_W,1,ty||RE.ty);if(tx){tx.userData.keepGeo=true;tm.add(tx)}}
  const rm=new THREE.Mesh(rimGeo(M,lv||'hi',1),rimMats(M.spec));rm.scale.set(f.s,f.s,f.hz);rm.position.z=f.oz;g.add(rm);return g}
function reGame(){const w=reWheel('hi');w.position.set(0,RE_R,0);RE.g.add(w)}
// náhled pro obchod: líc disku zepředu, průhledné pozadí, 192 px (webp, jinak png)
function reThumb(){if(!RE.out)return null;const rd=three.rd,N=384,rt=new THREE.WebGLRenderTarget(N,N);rt.texture.encoding=THREE.sRGBEncoding;
  const sc=new THREE.Scene();sc.environment=RE.sc.environment;sc.add(new THREE.HemisphereLight(0xe8f0ff,0x3a3530,.8));const d1=new THREE.DirectionalLight(0xffffff,1.5);d1.position.set(1.5,2.5,4);sc.add(d1);
  const w=reWheel('hi','road');w.rotation.z=.3;sc.add(w);const cam=new THREE.PerspectiveCamera(24,1,.05,20);cam.position.set(.55,.22,1.55);cam.lookAt(0,0,0);
  const cc=rd.getClearColor(new THREE.Color()).getHex(),ca=rd.getClearAlpha();rd.setRenderTarget(rt);rd.setClearColor(0x000000,0);rd.clear();rd.render(sc,cam);const px=new Uint8Array(N*N*4);rd.readRenderTargetPixels(rt,0,0,N,N,px);rd.setRenderTarget(null);rd.setClearColor(cc,ca);rt.dispose();
  w.traverse(q=>{if(q.geometry)q.geometry.dispose();if(q.material)[].concat(q.material).forEach(m=>m.dispose())});
  const c1=document.createElement('canvas');c1.width=N;c1.height=N;const x1=c1.getContext('2d'),im=x1.createImageData(N,N);for(let y=0;y<N;y++)im.data.set(px.subarray((N-1-y)*N*4,(N-y)*N*4),y*N*4);x1.putImageData(im,0,0);
  const c2=document.createElement('canvas');c2.width=c2.height=192;const x2=c2.getContext('2d');x2.imageSmoothingQuality='high';x2.drawImage(c1,0,0,192,192);
  let u=c2.toDataURL('image/webp',.86);if(!/^data:image\/webp/.test(u))u=c2.toDataURL('image/png');return u}
// ---- obchod: seznam, úprava, uložení, smazání
async function reList(){const L=$('edRimList');if(!L)return;try{const j=await fetch('/api/wheels',{cache:'no-store'}).then(r=>r.json());RE.list=j.wheels||[];L.innerHTML='';
    if(!RE.list.length)L.innerHTML='<div class="note">Zatím žádné disky – nahraj první ze souboru.</div>';
    for(const w of RE.list){const row=document.createElement('div');row.style.cssText='display:flex;gap:4px;align-items:center';
      const b=document.createElement('button');b.style.flex='1';b.style.display='flex';b.style.alignItems='center';b.style.gap='6px';b.innerHTML=(w.th?'<img src="/api/wheels/'+encodeURIComponent(w.id)+'/thumb?v='+w.v+'" style="width:34px;height:34px;object-fit:contain">':'')+'<span><b></b><br><small style="color:#8d9aa8"></small></span>';
      b.querySelector('b').textContent=w.name;b.querySelector('small').textContent=(w.price||0).toLocaleString('cs')+' Kč · '+(w.tris||0).toLocaleString('cs')+' trojúhelníků';b.onclick=()=>reOpenId(w);
      const d=document.createElement('button');d.textContent='🗑';d.title='Smazat z obchodu';d.onclick=async()=>{if(!confirm('Smazat disk „'+w.name+'“ z obchodu? Hráči, kteří ho mají, uvidí zase původní disky.'))return;
        const r=await fetch('/api/wheels/'+encodeURIComponent(w.id),{method:'DELETE',headers:authH()});if(!r.ok){const j=await r.json().catch(()=>({}));return msg('Smazání se nepovedlo: '+(j.msg||r.status))}if(RE.id===w.id){RE.id=null}reList();try{rimsLoad(true)}catch(e){}};
      row.appendChild(b);row.appendChild(d);L.appendChild(row)}}catch(e){L.innerHTML='<div class="note">Seznam disků se nepodařilo načíst.</div>'}}
async function reOpenId(w){if(RE.dirty&&RE.out&&!confirm('Zahodit rozpracovaný disk?'))return;busy('Načítám disk…');try{const j=await fetch('/api/wheels/'+encodeURIComponent(w.id)+'/model?v='+w.v).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()});
    const d=rimDecode(j);if(!d)throw new Error('poškozený model');RE.out={hi:d.lv.hi,lo:d.lv.lo||d.lv.hi,spec:d.spec};RE.W=null;RE.fr=null;RE.id=w.id;RE.name=w.name;RE.price=w.price||0;RE.mt=Math.round((d.spec.mt!=null?d.spec.mt:.8)*100);RE.ro=Math.round((d.spec.ro!=null?d.spec.ro:.3)*100);RE.mode='game';RE.dirty=false;
    {const sp=d.spec,t=sp.ty||{};RE.sh={dish:Math.round((sp.dish||0)*100),lip:Math.round((sp.lip||0)*100),cs:Math.round((sp.cs||1)*100),sp:Math.round((sp.sp||1)*100),spN:0,dz:Math.round((sp.dz||1)*100),rf:Math.round((sp.rf||1)*200)/2,wf:Math.round((sp.wf||1)*100),bd:Math.round((sp.bd||0)*1000)};RE.inch=sp.in|0;
      RE.tst={sh:t.sh||'n',tx:t.tx||'',tc:t.tc||'#ffffff',ws:t.ws|0,wc:t.wc||'#1fd6c6'};RE.ds=sp.ds?Object.assign({},RE_DS0,sp.ds):null;RE.spA=RE.ds?{n:RE.ds.n,ph:0}:reSpokes(RE.out.hi);if(sp.spN&&sp.spN!==RE.spA.n)RE.sh.spN=sp.spN}
    busy('');reShow();reSync()}catch(e){busy('');msg('Disk se nepodařilo načíst: '+(e.message||e))}}
function reEnc(L){const u=a=>b64(new Uint8Array(a.buffer,a.byteOffset,a.byteLength));return{P:u(L.P),C:u(L.C),T:u(L.T),T32:L.T32||(L.T instanceof Uint32Array?1:0),g:L.g}}
async function reSave(){if(!ED.admin)return msg('Disky do obchodu ukládá jen admin.');if(!RE.out||RE.mode!=='game'){if(!(await rePrep()))return;reShow()}
  const name=($('edRimName').value||'').trim(),price=Math.max(0,Math.round(+$('edRimPrice').value||0));if(name.length<2)return msg('Zadej název disku');
  busy('Ukládám disk…');await tick();try{const spec=reModelObj().spec,thumb=reThumb();
    const body=JSON.stringify({name,price,spec,model:{hi:reEnc(RE.out.hi),lo:reEnc(RE.out.lo)},thumb});
    const r=await fetch('/api/wheels'+(RE.id?'/'+encodeURIComponent(RE.id):''),{method:'PUT',headers:Object.assign({'content-type':'application/json'},authH()),body});const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.msg||('HTTP '+r.status));RE.id=j.id;RE.name=j.name;RE.price=j.price;RE.dirty=false;busy('');reList();reSync();try{rimsLoad(true)}catch(e){}
    msg('Uloženo: „'+j.name+'“ je v Dílně u Disků za '+(j.price||0).toLocaleString('cs')+' Kč (hráči ho uvidí po obnovení stránky).',8000)}
  catch(e){console.error(e);busy('');msg('Uložení disku se nepovedlo: '+(e.message||e),8000)}}
function reSync(){const E=$('edRimEd');if(!E)return;const has=!!(RE.W||RE.out);E.style.display=has?'block':'none';if(!has)return;
  $('edRimHd').textContent=RE.id?'Úprava disku v obchodě':'Nový disk';$('edRimCutBox').style.display=RE.W?'block':'none';
  document.querySelectorAll('[data-ra]').forEach(b=>b.classList.toggle('on',+b.dataset.ra===RE.ax));
  const set=(id,v,o)=>{const e=$(id);if(e&&document.activeElement!==e)e.value=v;if(o!=null&&$(id+'O'))$(id+'O').textContent=o};
  set('edRimCut',Math.round(RE.cut*200)/2,Math.round(RE.cut*100)+' %');set('edRimIn',RE.inner,RE.inner+' %');set('edRimQ',RE.q,RE.q.toLocaleString('cs'));set('edRimMt',RE.mt,RE.mt+' %');set('edRimRo',RE.ro,RE.ro+' %');
  $('edRimShow').checked=RE.show;$('edRimDk').checked=RE.dk;$('edRimTy').value=RE.ty;set('edRimName',RE.name);set('edRimPrice',RE.price);
  $('edRimPrep').style.display=RE.mode==='game'?'none':'';$('edRimBack').style.display=RE.mode==='game'&&RE.W?'':'none';
  const gm=RE.mode==='game'&&!!RE.out;$('edRimDsBox').style.display=RE.ds&&gm?'block':'none';$('edRimShBox').style.display=gm?'block':'none';$('edRimTyBox').style.display=gm?'block':'none';
  const tog=(sel,att,v)=>document.querySelectorAll(sel).forEach(b=>b.classList.toggle('on',b.dataset[att]===String(v)));
  if(RE.ds){const d=RE.ds;set('edRimDn',d.n,d.n);set('edRimDw',Math.round(d.w*100),Math.round(d.w*100)+' %');set('edRimDt',Math.round(d.t*100),Math.round(d.t*100)+' %');set('edRimDtw',Math.round(d.tw*100),Math.round(d.tw*100)+' %');set('edRimDc',Math.round(d.cap*100),Math.round(d.cap*100)+' %');
    tog('[data-rds]','rds',d.st);tog('[data-rdb]','rdb',d.b);set('edRimDcol',d.c)}
  const h=RE.sh,A=RE.spA||{n:0};set('edRimSDish',h.dish,h.dish+' %');set('edRimSLip',h.lip,h.lip+' %');set('edRimSCs',h.cs,h.cs+' %');set('edRimSSp',h.sp,h.sp+' %');set('edRimSDz',h.dz,h.dz+' %');set('edRimSRf',h.rf||100,(h.rf||100)+' %');set('edRimSWf',h.wf||100,(h.wf||100)+' %');set('edRimSBd',h.bd||0,(h.bd||0)+' mm');
  const sn=$('edRimSN');sn.options[0].textContent=A.n?'sám ('+A.n+')':'nepoznal se';set('edRimSN',h.spN);$('edRimSNo').textContent=!A.n&&!h.spN&&h.sp!==100?'⚠ vyber počet, jinak šířka paprsků nepůsobí':'';
  set('edRimInch',RE.inch);const t=RE.tst;tog('[data-rts]','rts',t.sh);set('edRimTx',t.tx);tog('[data-rtc]','rtc',t.tc);set('edRimWs',t.ws);tog('[data-rwc]','rwc',t.wc);document.querySelectorAll('[data-rtc],[data-rwc]').forEach(b=>b.style.boxShadow=b.classList.contains('on')?'0 0 0 2px #10151b, 0 0 0 4px #ffb020':'none');$('edRimWc').style.display=t.ws===3?'':'none';hud()}
function reHud(){if(!RE.W&&!RE.out)return'Disky do obchodu: nahraj model kola ze souboru nebo vyber disk ze seznamu.';
  if(RE.mode==='game'&&RE.out)return'Náhled jako ve hře · '+(RE.out.hi.T.length/3).toLocaleString('cs')+' trojúhelníků (mobil '+(RE.out.lo.T.length/3).toLocaleString('cs')+') · pneumatika podle typu z Dílny';
  return'Ořez disku · červeně = odřízne se (pneumatika, brzdy) · '+(RE.W.T.length/3).toLocaleString('cs')+' trojúhelníků v modelu'}
function reUI(){if(!$('edRimFile'))return;$('edRimFile').onchange=e=>{reImport([...e.target.files]);e.target.value=''};
  const cut=()=>{if(RE.mode==='game'&&RE.W){RE.mode='cut'}reShow();reSync()};
  document.querySelectorAll('[data-ra]').forEach(b=>b.onclick=()=>{if(!RE.W)return;RE.ax=+b.dataset.ra;RE.flip=false;reFrame();RE.flip=reOuter()<0;reFrame();reAutoCut();cut()});
  $('edRimFlip').onclick=()=>{if(!RE.W)return;RE.flip=!RE.flip;reFrame();cut()};
  $('edRimAuto').onclick=()=>{reAutoCut();cut()};
  $('edRimCut').oninput=e=>{RE.cut=+e.target.value/100;cut()};$('edRimIn').oninput=e=>{RE.inner=+e.target.value;cut()};
  $('edRimShow').onchange=e=>{RE.show=e.target.checked;cut()};$('edRimQ').oninput=e=>{RE.q=+e.target.value;if(RE.mode==='game'&&RE.W)RE.mode='cut';reShow();reSync()};$('edRimDk').onchange=e=>{RE.dk=e.target.checked;if(RE.mode==='game'&&RE.W)RE.mode='cut';reShow();reSync()};
  const mat=()=>{if(RE.mode==='game')reShow();else{reShow()}reSync();RE.dirty=true};$('edRimMt').oninput=e=>{RE.mt=+e.target.value;mat()};$('edRimRo').oninput=e=>{RE.ro=+e.target.value;mat()};
  $('edRimTy').onchange=e=>{RE.ty=e.target.value;reShow()};
  $('edRimName').oninput=e=>{RE.name=e.target.value;RE.dirty=true};$('edRimPrice').oninput=e=>{RE.price=+e.target.value||0;RE.dirty=true};
  $('edRimPrep').onclick=async()=>{if(await rePrep()){reShow();reSync();msg('Hotovo – takhle bude disk vypadat ve hře. Nastav název a cenu a ulož do obchodu.',6000)}};
  $('edRimBack').onclick=()=>{RE.mode='cut';reShow();reSync()};
  // návrh disku z paprsků
  $('edRimDesign').onclick=()=>{if(RE.dirty&&RE.out&&!confirm('Zahodit rozpracovaný disk?'))return;RE.W=null;RE.fr=null;RE.id=null;RE.ds=Object.assign({},RE_DS0);RE.sh=Object.assign({},RE_SH0);RE.inch=0;RE.tst=Object.assign({},RE_TST0);
    RE.name='Vlastní disk';RE.price=15000;reDesign();reShow();reSync();msg('Navrhni disk – paprsky, styl, šířka a barva. Pak nastav název a cenu a ulož do obchodu.',6000)};
  const des=()=>{reDesign();reShow();reSync()};const dsl=(id,k,f)=>{$(id).oninput=e=>{if(!RE.ds)return;RE.ds[k]=f(+e.target.value);des()}};
  dsl('edRimDn','n',v=>v);dsl('edRimDw','w',v=>v/100);dsl('edRimDt','t',v=>v/100);dsl('edRimDtw','tw',v=>v/100);dsl('edRimDc','cap',v=>v/100);
  document.querySelectorAll('[data-rds]').forEach(b=>b.onclick=()=>{if(!RE.ds)return;RE.ds.st=b.dataset.rds;des()});
  document.querySelectorAll('[data-rdb]').forEach(b=>b.onclick=()=>{if(!RE.ds)return;RE.ds.b=+b.dataset.rdb;des()});
  $('edRimDcol').oninput=e=>{if(!RE.ds)return;RE.ds.c=e.target.value;des()};
  // tvar disku (deformace modelu ve hře)
  const upd=()=>{RE.dirty=true;reShow();reSync()};const shl=(id,k)=>{$(id).oninput=e=>{RE.sh[k]=+e.target.value;upd()}};
  shl('edRimSDish','dish');shl('edRimSLip','lip');shl('edRimSCs','cs');shl('edRimSSp','sp');shl('edRimSDz','dz');shl('edRimSRf','rf');shl('edRimSWf','wf');shl('edRimSBd','bd');
  {const sn=$('edRimSN');sn.innerHTML='<option value="0">sám</option>'+[3,4,5,6,7,8,9,10,11,12].map(n=>'<option value="'+n+'">'+n+'</option>').join('');sn.onchange=e=>{RE.sh.spN=+e.target.value;upd()}}
  $('edRimSReset').onclick=()=>{RE.sh=Object.assign({},RE_SH0);upd()};
  // pneumatika a rozměr
  {const si=$('edRimInch');for(let i=14;i<=24;i++)si.insertAdjacentHTML('beforeend','<option value="'+i+'">'+i+'″</option>');si.onchange=e=>{RE.inch=+e.target.value;upd()}}
  document.querySelectorAll('[data-rts]').forEach(b=>b.onclick=()=>{RE.tst.sh=b.dataset.rts;upd()});
  $('edRimTx').oninput=e=>{RE.tst.tx=e.target.value.replace(/[^\p{L}\p{N} .,'&+\-\/!#]/gu,'').slice(0,28);upd()};
  const SW=['#ffffff','#ffd21f','#ff3b30','#1fd6c6','#3d8bff','#ff7ad9','#7cff4f'],sw=(id,att,k)=>{$(id).innerHTML=SW.map(c=>'<button data-'+att+'="'+c+'" title="'+c+'" style="width:24px;min-width:0;padding:0;background:'+c+'">&nbsp;</button>').join('');
    $(id).querySelectorAll('button').forEach(b=>b.onclick=()=>{RE.tst[k]=b.dataset[att];upd()})};sw('edRimTc','rtc','tc');sw('edRimWc','rwc','wc');
  $('edRimWs').onchange=e=>{RE.tst.ws=+e.target.value;upd()};
  $('edRimSave').onclick=reSave;$('edRimClose').onclick=()=>{if(RE.dirty&&!confirm('Zavřít disk bez uložení?'))return;RE.W=null;RE.fr=null;RE.out=null;RE.id=null;RE.dirty=false;reShow();reSync()}}
ED._re={RE,reImport,reFrame,reAutoCut,reKeep,rePrep,reShow,reSave,reThumb,reOpenId,reList,reSync,reEnter,reDesign,reSpokes,reSpec,reModelObj};   // pro testy
function start(){ui();initView();if(!adminKey())lock();else{lock('');$('edLE').textContent='Ověřuji klíč…';checkAdmin(false).then(()=>{if(ED.admin)unlock();else lock(navigator.onLine===false?'Jsi offline':'Klíč už neplatí – zadej ho znovu')})}if(TOUCH)three.rd.setPixelRatio(Math.min(1.5,devicePixelRatio||1));try{paused=true;focusUI=true}catch(e){}
  // přihlašovací obrazovka hry v editoru nepřekáží (editor je nad ní); jméno pro uložení řeší editor sám
  setInterval(()=>{if(ED.open){try{paused=true;focusUI=true}catch(e){}}},1000)}
Object.assign(ED._t,{winAuto,winPolyDo,winInside,winRecess,glassIso,ckToggle,ckRefresh,edIntD,intSync,get ck(){return three&&three.ck},computeCen:()=>computeCen()});   // okna a interiér (testy)
ED._v=()=>three;ED._M=M;ED._st=st;ED.autoWheels=autoWheels;ED.encode=encode;ED.openUrl=openUrl;ED.importFiles=importFiles;ED.worker=worker;ED.cutWheels=cutWheels;ED.convert=convert;ED.testDrive=testDrive;ED.placeWheel=placeWheel;ED.shapeOp=shapeOp;
if(document.readyState==='complete')start();else window.addEventListener('load',start);
})();
