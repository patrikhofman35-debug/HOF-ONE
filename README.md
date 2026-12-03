# HOF-ONE Race Team Sim – vlastní stránka

Hra běží celá v prohlížeči. Server je potřeba jen pro **sdílený žebříček** a **živé zobrazení kamarádů na trati**.

## Co je v balíčku
| Soubor | K čemu |
|---|---|
| `index.html` | celá hra (jeden soubor) |
| `models/` | modely aut (8 souborů, dohromady ~11 MB) |
| `config.js` | heslo admina (otisk) a adresa serveru |
| `version.js` | číslo verze a seznam změn („Co je nového“) |
| `mp.js` | server: přátelé, pozvánky, závodní session |
| `server.js` | malý server bez závislostí (Node.js 16+): hra + žebříček + online hráči |
| `tools/hash.js` | vytvoří nový otisk hesla pro `config.js` |
| `lib/` | volitelně knihovny three.js lokálně (viz `lib/README.txt`) |

## Varianta A – obyčejný web hosting (bez serveru)
Nahraj `index.html`, `config.js`, `version.js`, `models/` (a volitelně `lib/`) na hosting. Hra funguje celá, ale časy se ukládají
jen v prohlížeči každého hráče a kamarády na trati neuvidíš.

## Varianta B – s Node serverem (žebříček + online hráči)
1. Na počítači nebo serveru s Node.js 16+:  `node server.js`  (port 8080, jiný: `PORT=3000 node server.js`)
2. Otevři `http://localhost:8080`. Kamarádi se připojí na tvoji adresu (VPS, Render, Railway, Fly.io…, nebo domácí
   počítač s přesměrovaným portem / tunelem).
3. Data (časy, duchové) se ukládají do `data/db.json` – zálohuj ho jako obyčejný soubor.
4. Za reverzní proxy (nginx apod.) vypni buffering pro `/api/` (u nginx `proxy_buffering off;`), jinak se živé údaje zdrží.
   Používáš-li proxy, nastav `TRUST_PROXY=1`, ať se limity počítají podle skutečné IP.
5. Provoz přes HTTPS doporučuji – pak hra funguje i na telefonech bez varování.

## Přihlášení
* **Hráč** – přihlásí se **přezdívkou** (2–16 znaků). Server přezdívku zarezervuje a prohlížeči dá tajný token;
  pod cizí přezdívkou pak nikdo nezapíše ani nesmaže čas. Volitelný **PIN** (aspoň 4 znaky) umožní přihlásit se
  i z jiného zařízení. Přezdívky se ukládají do stejné databáze (`users`), ven se nevydávají.
* **Admin** – garáž, dílna, import vozů, vlastní nastavení. Výchozí údaje `admin1` / `admin 1234` – **změň je**:
  `node tools/hash.js mojejmeno mojeheslo` a výsledný otisk vlož do `config.js` (`adminHash`).
* Mazat cizí časy přes API jde jen s proměnnou prostředí `ADMIN_KEY` (hlavička `x-hof-admin`).

> Admin přihlášení běží v prohlížeči (chrání před omylem, ne před zkušeným útočníkem). Zápisy časů hlídá server
> (přezdívka + token, tvar záznamu, limit na IP), samotnou pravost času ale neověřuje.

## Multiplayer (mp.js)
* **Session** max pro 4 hráče: hostitel volí trať (okruh, rally, hillclimb, trial), počet kol a jestli je veřejná.
  Start dává hostitel – všichni dostanou stejný odpočet podle serverového času a stojí na startovním roštu (2 vedle sebe).
  Po posledním kole klient pošle celkový čas (neplatné kolo = +30 s). Výsledky se uzavřou, až dojedou všichni, nebo 4 minuty po prvním v cíli.
* **Soupeři jsou normální auta s kolizemi.** Každý klient posílá ~20× za s polohu auta přes WebSocket `/api/mp/ws?t=<lístek>`,
  server ji přeposílá jen členům stejné session. Model soupeře se postaví u každého hráče (v přípravě session), srážku počítá
  každý klient u sebe (kolizní kvádr soupeře + výměna hybnosti podle hmotností). Daleko od kamery se soupeř kreslí zjednodušeně.
* **Jedna mapa na session:** všichni v session jsou vždy na mapě session (jinou zvolit nejde). Než hostitel spustí jízdu,
  musí mapu odsouhlasit všichni (`sess-ready`), změna mapy/režimu souhlasy maže.
* **Volná jízda** (`mode: 'free'`) jen na Hillclimbu: bez kol a měření, dá se přidat i za jízdy, hostitel ji ukončí.
* **Chat** na hlavní stránce: `POST /api/mp/chat` (přihlášený hráč, max 200 znaků, limit 1 zpráva / 1,5 s a 10 / 30 s),
  zprávy chodí živým kanálem `/api/mp/stream`, posledních 100 se ukládá do `db.json` (`chat`).
* **Oprava v závodě:** 1× za závod (Enter / tlačítko Oprava) – auto 5 s stojí na místě, pak je plně opravené, bez animace.
* **Přátelé** (žádost → potvrzení) se ukládají do `db.json` (`friends`), session a **pozvánky** jsou jen v paměti serveru.
* Každý přihlášený hráč má živý kanál `/api/mp/stream?t=<lístek>`; lístek podepisuje server (`MP_SECRET`, jinak náhodný
  při startu – po restartu se klienti sami znovu připojí). Za reverzní proxy musí procházet WebSocket (Railway to umí samo).

## Verze a „Co je nového“
Verze hry a seznam změn jsou v `version.js`. Při každé úpravě, která jde na web: zvyš `HOF_VERSION`
a nahoru do `HOF_CHANGES` přidej nový záznam (typy: `nove`, `opravy`, `auta`, `trate`, `web`). Hráči ho uvidí
v menu pod odkazem „verze … · co je nového“.

## Poznámky
* Hra používá three.js r128 (MIT). Výchozí je načítání z CDN. Chceš-li hru mít i offline (nebo nezávisle na CDN), dej knihovny do `lib/` (viz `lib/README.txt`) – hra je použije, když se CDN nepodaří načíst.
* Modely se načítají z `models/` – složka musí ležet vedle `index.html`.
