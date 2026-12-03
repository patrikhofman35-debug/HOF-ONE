// Verze hry a seznam změn ("Co je nového"). Při každém nasazení přidej nahoru nový záznam a zvyš HOF_VERSION.
// typ: nove | opravy | auta | trate | web
window.HOF_VERSION = '1.1.0';
window.HOF_CHANGES = [
  {
    v: '1.1.0', at: '2026-12-03T21:30:00+01:00', items: [
      ['web', 'Hra běží na vlastní adrese www.hof-one.com se zabezpečeným HTTPS.'],
      ['nove', 'Přihlášení přezdívkou: časy se ti zapisují do žebříčku pod tvým jménem a nikdo jiný pod ním jezdit nemůže. Volitelný PIN pro hraní z jiného zařízení.'],
      ['nove', 'Nové hlavní menu (v barvách HOF-ONE) a výběr trasy, auta a nastavení šipkami ◀ ▶ (ovládání i klávesami ↑↓ ←→, Enter, Esc).'],
      ['auta', 'Auta mají nové vlastní názvy: Bizon XJ, Zefiro V12, Raijin V10, Tempesta W16, Rosso V8, Strada R5, Rallye Special RX, Albion GT9. Dosavadní časy se převedly k novým názvům.'],
      ['nove', 'Verze hry a tahle stránka „Co je nového“.']
    ]
  },
  {
    v: '1.0.0', at: '2026-12-01T13:31:00+01:00', items: [
      ['web', 'První veřejná verze: hra v prohlížeči se sdíleným žebříčkem, duchy a živým zobrazením ostatních hráčů na trati.'],
      ['trate', 'Okruh, Rally (offroad), Hillclimb, Trial a Letiště.']
    ]
  }
];
