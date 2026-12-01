// Nastavení hry (načítá se před hrou). Měň jen to, co potřebuješ.
window.HOF_CONFIG = {
  // Admin přihlášení: SHA-256 otisk jména a hesla (samotné heslo se nikde neukládá).
  // Nový otisk získáš příkazem:   node tools/hash.js jmeno heslo
  // Výchozí hodnota odpovídá admin1 / admin 1234 – před zveřejněním ji ZMĚŇ.
  adminHash: 'aef846be1a304ceeec78d95c5bd9a83fb2c4a4a7e197eca157c3da6f88dac395',
  // Kde běží server (relativně k index.html). Když tam server neběží, hra funguje jen lokálně.
  api: 'api/'
};
