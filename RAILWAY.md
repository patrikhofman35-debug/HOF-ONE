# HOF-ONE na Railway

Railway si u tohoto projektu samo najde `Dockerfile` (Node 22, žádné závislosti) a spustí `node server.js`.

## Co je už nastavené (služba `hof-one`)

| Nastavení | Hodnota |
|---|---|
| Disk (volume) | `/data` – tady je databáze (`HOF_DATA=/data/db.json`): žebříčky, duchové, historie |
| Proměnné | `PORT=8080`, `HOST=0.0.0.0`, `HOF_DATA=/data/db.json`, `TRUST_PROXY=1`, `NODE_ENV=production` |
| Healthcheck | `/healthz` |
| Veřejná adresa | `*.up.railway.app` (port 8080) |

## První nasazení (jednorázově)

1. Na GitHubu vytvoř prázdný repozitář (např. `hof-one`).
2. Obsah rozbalené složky `hof-one/` nahraj do kořene repozitáře (**Add file → Upload files**, přetáhni všechny soubory a složky).
   Soubor `gitignore.txt` přejmenuj na `.gitignore` (volitelné).
3. V Railway: **Account Settings → Integrations → GitHub** propoj svůj GitHub účet (jednou) a dej přístup k tomu repozitáři.
4. V projektu `hof-one` → služba `hof-one` → **Settings → Source → Connect Repo** → vyber repozitář a větev `main`.
   Každý další `git push` pak nasadí novou verzi sám.

## Vlastní doména (jako hrejbrno.cz)

Službě v Railway přidej **Settings → Networking → Custom Domain**, zadej doménu, u registrátora nastav CNAME (případně TXT) podle toho, co Railway ukáže, a počkej na certifikát.

## Před zveřejněním

- V `config.js` změň `adminHash` (`node tools/hash.js jmeno heslo`), jinak platí výchozí admin přihlášení z návodu.
- Disk `/data` zálohuj (Railway: **Volume → Backups**) – obsahuje všechny výsledky hráčů.

## Poznámky

- Služba s diskem běží v jedné oblasti (zvolena Evropa) a po redeployi je pár sekund nedostupná (disk se přepojuje).
- Režim „Sleep" nezapínej – živé místnosti a žebříček používají SSE a potřebují stále běžící proces.
- Kontrola: `https://<adresa>/healthz` musí vrátit `ok`.
