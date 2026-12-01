# HOF-ONE jako veřejná stránka na Fly.io (organizace bloody-cz)

Cíl: stejně jako u HrejBrno – otevřeš adresu a hraješ hned v prohlížeči (počítač i telefon), bez instalace a bez účtu u Claude;
tabulka časů je společná pro všechny. Celé to je jedna malá aplikace: `server.js` (Node, žádné závislosti) vydává hru
a stará se o tabulku časů, ghosty a živé hráče; data jsou na disku Fly (přežijí restart i nové nasazení).

## 1) První nasazení (jednou, na tvém počítači, ve složce s `Dockerfile` a `fly.toml`)
```sh
curl -L https://fly.io/install.sh | sh          # Windows PowerShell: iwr https://fly.io/install.ps1 -useb | iex
fly auth login                                  # (nový účet: fly auth signup) – otevře prohlížeč
fly launch --org bloody-cz --name hof-one --copy-config --no-deploy
fly volumes create hof_data --region fra --size 1
fly deploy --ha=false                           # JEDEN stroj: stav místností a hráčů drží server v paměti
fly apps open
```
Jméno `hof-one` může být obsazené – zvol jiné v druhém příkazu (`--name`). Adresa pak bude `https://<jméno>.fly.dev`.

## 2) Vlastní doména (např. hrej.tvoje-domena.cz)
```sh
fly certs add hrej.tvoje-domena.cz
fly certs show hrej.tvoje-domena.cz             # vypíše DNS záznamy (A/AAAA nebo CNAME) – vlož je u správce domény
```
Certifikát (HTTPS) vystaví Fly sám, jakmile DNS ukazuje správně.

## 3) Push → nasazeno (jako u Vercelu)
1. Dej složku do GitHub repozitáře (v organizaci bloody-cz), větev `main`:
   `git init -b main && git add . && git commit -m "HOF-ONE" && gh repo create bloody-cz/hof-one --private --source . --push`
   (soubor `gitignore.txt` přejmenuj na `.gitignore`, ať se `data/` nenahrává).
2. Vytvoř token pro nasazení: `fly tokens create deploy -a hof-one` a ulož ho do repozitáře jako secret `FLY_API_TOKEN`
   (GitHub → Settings → Secrets and variables → Actions).
3. Od teď každý `git push` do `main` spustí `.github/workflows/fly-deploy.yml` a hra se sama přenasadí.

## 4) Před zveřejněním
- **Změň admin heslo.** Otisk výchozího (`admin1` / `admin 1234`) je veřejný v `config.js`:
  `node tools/hash.js jmeno heslo` → vlož do `config.js` (`adminHash`) → nasaď znovu.
- Server odmítne zápis času, který nemá jméno, auto a čas mezi 3 s a 2 h, a limituje počet zápisů na IP.
  Neověří ale, že čas někdo opravdu odjel – pro veřejnou soutěž by to chtělo kontrolu přes ghosta na serveru.
- Fly stroj usíná, když nikdo nehraje (`min_machines_running = 0`, první načtení pak trvá pár vteřin);
  chceš ho pořád vzhůru, dej `1`.

## 5) Provoz
- Logy `fly logs`, stav `fly status`, kontrola zdraví `https://…/healthz` (Fly ji volá sám).
- Záloha tabulky: `fly ssh sftp get /data/db.json` (je to obyčejný JSON).
