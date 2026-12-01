# HOF-ONE Race Team Sim – vlastní stránka

Hra běží celá v prohlížeči. Server je potřeba jen pro **sdílený žebříček** a **živé zobrazení kamarádů na trati**.

## Co je v balíčku
| Soubor | K čemu |
|---|---|
| `index.html` | celá hra (jeden soubor) |
| `models/` | modely aut (8 souborů, dohromady ~11 MB) |
| `config.js` | heslo admina (otisk) a adresa serveru |
| `server.js` | malý server bez závislostí (Node.js 16+): hra + žebříček + online hráči |
| `tools/hash.js` | vytvoří nový otisk hesla pro `config.js` |
| `lib/` | volitelně knihovny three.js lokálně (viz `lib/README.txt`) |

## Varianta A – obyčejný web hosting (bez serveru)
Nahraj `index.html`, `config.js`, `models/` (a volitelně `lib/`) na hosting. Hra funguje celá, ale časy se ukládají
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
* **Host** – bez hesla, vybírá mapu, auto, přednastavení a režim.
* **Admin** – garáž, dílna, import vozů, vlastní nastavení. Výchozí údaje `admin1` / `admin 1234` – **změň je**:
  `node tools/hash.js mojejmeno mojeheslo` a výsledný otisk vlož do `config.js` (`adminHash`).

> Pozor: přihlášení běží v prohlížeči. Chrání hru před omylem a před kamarády, kteří jen klikají; kdo umí otevřít
> vývojářské nástroje, ho obejde. Server zápisy kontroluje jen tvarem (jméno, auto, čas 3 s – 2 h) a limitem na IP, nikoli pravostí času. Pro hru s kamarády
> to stačí; pro veřejnou soutěž by bylo potřeba ověřování času na serveru.

## Poznámky
* Hra používá three.js r128 (MIT). Výchozí je načítání z CDN. Chceš-li hru mít i offline (nebo nezávisle na CDN), dej knihovny do `lib/` (viz `lib/README.txt`) – hra je použije, když se CDN nepodaří načíst.
* Modely se načítají z `models/` – složka musí ležet vedle `index.html`.
