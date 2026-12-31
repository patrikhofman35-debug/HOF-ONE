// Verze hry a seznam změn ("Co je nového"). Při každém nasazení přidej nahoru nový záznam a zvyš HOF_VERSION.
// typ: nove | opravy | auta | trate | web
window.HOF_VERSION = '1.56.0';
window.HOF_CHANGES = [
  { v: '1.56.0', at: '2027-01-01T00:05:00+01:00', items: [
    ['auta', 'Brutus 6x6 je odtahovka. Na zádi má naviják s lanem a výsuvné odtahové rameno a tahá auta ostatních hráčů v multiplayeru. Klávesa 5 zahákne lano na nejbližší auto do 18 m; když Brutus stojí na ruční brzdě, naviják lano navíjí a vytáhne auto, které zapadlo. Klávesa 6 nabere auto, které stojí předkem nebo zadkem do ~3,5 m za zádí, zvedne ho za kola a Brutus ho veze. Tažený hráč se odepne klávesou 5 nebo 6. Na mobilu jsou tlačítka Lano a Rameno. Ostatní hráči lano i rameno vidí.'],
    ['auta', 'Realistické odpružení mají i ostatní terénní auta a SUV: Bizon XJ 1989 (i kity Rally a Expediční), Toro V8, Toro V8 Rally, Bizon Baja 4x4 a oba Baja Trophy Trucky. Mají pružné pneumatiky, plynulé dorazy a tlumiče, které jsou při rychlých rázech měkké. Auto se po nárazu do obrubníku nepřevrátí a kláda neutrhne kola. Na rozbité cestě kola drží na zemi.'],
    ['auta', 'Výhled z kokpitu je upravený u každého auta, vzhled aut zvenku zůstal stejný. Oko řidiče je vždy aspoň ~21 cm nad spodním okrajem čelního skla, takže vidíš přes kapotu na silnici (hlavně Toro V8, Vlk Grizzly, Stern C63, Baja). Polohu hlavy mají doladěnou Zefiro, Raijin, Ronin GT-X, Crewe GT, Toro V12, Falke GT V10 a další. Ronin GT-X Rally má generovaný interiér a z kokpitu je přes jeho čelní okno konečně vidět.'],
    ['auta', 'Generovaný interiér už nikde nevyleze ven z karoserie. Podlaha, palubní deska, sedačky i loketní opěrky se ořízne podle boků auta (bez zrcátek a klik) a podle podběhů kol.'],
    ['mise', 'Mise vrtulník: konvoj teď na konci doprovází jeep s kulometem ráže .50. Pálí dávkami po tvém vrtulníku, zásahy poškozují trup a motor a střelec na ně řve. Jeep jde zaměřit i zničit, ale do výsledku mise se nepočítá: vyhraješ, když zničíš tři černá auta. Ve hře pro dva vidí střelec věž jeepu taky.']
  ] },
  { v: '1.55.1', at: '2026-12-31T13:50:00+01:00', items: [
    ['mise', 'Medvěd v misi útěk, střelec ve vrtulníku a střelec na rampě CH-47 teď za boje řvou „Hul péró, vyhul ho celého, zmrde!“, zhruba každých 20–30 s a občas i při střelbě a zásahu.']
  ] },
  { v: '1.55.0', at: '2026-12-30T22:30:00+01:00', items: [
    ['auta', 'Vlk Grizzly 4x4 a Brutus 6x6 mají nový podvozek. Pneumatika už není tuhý bod: je pružná a na obrubník, kládu nebo kámen najede plynule celým obvodem. Auto po nárazu do obrubníku nevyletí, neroztočí se a nepřevrátí. Na rozbité polňačce drží kola na zemi a karoserie se jen houpe.'],
    ['auta', 'Vlk Grizzly 4x4 má komfortní pružení SUV: měkčí pružiny, pryžové dorazy s plynulým náběhem a tlumiče, které jsou při rychlých rázech měkké a ve zpětném chodu tužší. Jízdní režimy a kit RS zůstávají, RS je tužší.'],
    ['auta', 'Brutus 6x6 má dlouhý zdvih, nízkotlaké terénní pneumatiky a těžké nápravy. Zadní tandem sleduje terén každou nápravou zvlášť: přes hrbol se zvedne jen jedno kolo, karoserie jen o polovinu, a je to vidět i na kolech.'],
    ['auta', 'Když kolo těchto aut narazí do sloupku nebo zdi, nejdřív se promáčkne bok pneumatiky a teprve potom dosedne ráfek. Auto se tolik nestočí a kola tak snadno neupadnou.']
  ] },
  { v: '1.54.0', at: '2026-12-30T19:30:00+01:00', items: [
    ['opravy', 'Hra se na iPhonu už nezasekne v nekonečném načítání. Když telefonu při stavbě mapy dojde paměť a Safari stránku sám obnoví, hra to pozná: zůstaneš v menu a hra tě sama nevrátí do multiplayer lobby. Uvidíš vysvětlení a další pokus poběží v úsporném režimu.'],
    ['opravy', 'Broumov na iPhonu potřebuje mnohem méně paměti. Textury se do grafiky nahrávají zmenšené a jejich kopie v paměti stránky se po nahrání uvolní. Letadla C-17 sdílejí textury a náhledy aut z menu se při startu mapy uvolní. V úsporném režimu se uvolní i kopie geometrie mapy.'],
    ['opravy', 'Když hra dostane pokyn k přesunu na mapu lobby víckrát za sebou, mapa se už nenačítá a nestaví dvakrát.']
  ] },
  { v: '1.53.1', at: '2026-12-30T18:50:00+01:00', items: [
    ['opravy', 'Když se načítání hry zasekne (déle než 45 s), objeví se tlačítka Obnovit a Spustit načisto. Druhé tlačítko zapomene naposledy vybrané auto a mapu. Chyby a zaseknuté načítání se bez osobních údajů zapisují do logu serveru, aby šlo najít, proč se hra na některých telefonech (iPhone) nenačte.']
  ] },
  { v: '1.53.0', at: '2026-12-30T17:45:00+01:00', items: [
    ['auta', 'Nové auto Stern C63 S Hybrid: sportovní sedan v tmavě červené se čtyřmi koncovkami výfuku. Má 2,0 l turbo s elektromotorem (500 kW), trvalý pohon všech kol, váží 2,11 t a jede ~280 km/h. Jízdní režimy Comfort / Normal / Sport, bronzové třmeny brzd. V kariéře stojí 190 000 Kč.'],
    ['auta', 'Nové auto Brutus 6x6: šestikolový pick-up v bronzové s ochranným rámem, karbonovými lemy, dřevěnou korbou a rezervou na zádi. Má V8 4,0 l biturbo (515 kW), pohon všech šesti kol s redukcí a uzávěrkami, terénní gumy, váží 3,85 t a jede ~160 km/h. V kariéře stojí 520 000 Kč.']
  ] },
  { v: '1.52.0', at: '2026-12-30T18:30:00+01:00', items: [
    ['nove', 'Náměstí si teď postavíš sám: z Mírového i Malého náměstí zmizelo automatické vyvýšené náměstí s trávníky a lipami, kostková silnice kolem Mírového a parkoviště se zaparkovanými auty. Kašny, Mariánský sloup a litinová lampa zůstaly.'],
    ['nove', 'Editor mapy má nový nástroj 🏛 Náměstí (klávesa N). V části Plochy obkreslíš libovolný tvar a vybereš povrch: žulové kostky, dlažbu, žulové desky, trávník, záhon s květinami nebo štěrkovou cestu. Plochu jde vyvýšit až o 40 cm s obrubníkem, na kterou auto vyjede jako na chodník. Rohy se táhnou a přidávají jako u domů.'],
    ['nove', 'V části Prvky stavíš kašny s tekoucí vodou (kruhovou, osmibokou a velkou se sochou a chrliči), sloup se sochou, sochu, litinovou lampu se čtyřmi lucernami, lavičky, lampy, lípy, květináče a kavárenské stolky se slunečníkem. Původní náměstí jde v nástroji zase zapnout.']
  ] },
  { v: '1.51.1', at: '2026-12-30T16:20:00+01:00', items: [
    ['opravy', 'Klášter už se nepropadá do terénu: jeho výška se dorovná podle ulice u vjezdu (i když mapa z editoru nemá uložený posun kláštera nebo se terén kolem upravil) a terén, který by vystoupil nad podlahu přízemí, se u zdí sníží.']
  ] },
  { v: '1.51.0', at: '2026-12-30T16:00:00+01:00', items: [
    ['nove', 'Hlavní menu hráče je jednodušší: Hrát, Multiplayer, Hráči a časy, Nastavení (grafika a zvuk) a přihlášení. Hrát tě nejdřív pošle na úvodní závod, potom rovnou do města. Admin má menu jako dřív.'],
    ['nove', 'Úvodní závod na Okruhu: ve Vlku Grizzly 4x4 musíš porazit Lva 508 Kombi (3 kola). Dokud nevyhraješ, jedeš znovu, po výhře jdeš do Broumova. Noví hráči začínají s Grizzly.'],
    ['nove', 'Race Hub ve městě: kromě závodů si tu vybereš auto z garáže a nastavení (Silnice / Závod / Terén, automat nebo manuál). Medaile ze závodů se počítají pro speciální mise.'],
    ['nove', 'Speciální mise v Globemasteru: zajeď po rampě do C-17 na letišti a vyber misi (Rallye Pursuit, Honička v průsmyku, útěk před vrtulníkem, vrtulník, převoz). Odemykají se medailemi z Race Hubu (3, 5, 6, 8 a 10 medailí). Po výběru Globemaster zavře rampu, rozjede se po ranveji a odletí s tebou na místo mise.'],
    ['trate', 'Voda a cesty: kde silnice nebo polní cesta vede přes potok, vznikne propustek (trubka pod cestou, betonová čela, u silnice odrazné sloupky) a potok teče skrz. Přes širší tok dostane most i polní cesta. Brody z editoru zůstávají brody. Projeví se po uložení a zveřejnění mapy v editoru.']
  ] },
  { v: '1.50.0', at: '2026-12-30T14:45:00+01:00', items: [
    ['trate', 'Trasy v editoru mapy vedou po silnicích: naklikáš start, brány a cíl, body se přichytí na silnici nebo polní cestu a čára mezi nimi sama najde nejkratší cestu po silnicích, jako navigace (i přes křižovatky a Malé náměstí). Shift nebo volba Vedení: Rovně = bez přichycení.'],
    ['trate', 'Kroužek uprostřed úseku trasy přetáhneš na jinou silnici, kudy má trasa vést, a vznikne průjezdní bod bez brány. Vybraný bod jde přepnout mezi bránou a průjezdním bodem. Úsek, který k silnici nenavazuje, je čárkovaný. Trasa je v editoru růžová, ať nesplývá s hlavními silnicemi.'],
    ['trate', 'Ve hře tě po trase vedou žluté šipky na silnici a trasa je růžově na minimapě, i s další bránou. Vzdálenost v panelu závodu se měří po trase.'],
    ['trate', 'Zkratky neplatí: po trase jsou neviditelné body. Kdo jede mimo trasu a některý vynechá, uslyší tón, uvidí hlášku „Vynechal jsi kus trasy“ a musí se vrátit k oranžovému kruhu.']
  ] },
  { v: '1.49.0', at: '2026-12-30T14:00:00+01:00', items: [
    ['opravy', 'Klávesa R (Na trať) už nevyhazuje auto do výšky. Utržené kolo, které odjelo jinam, se už nepočítá do polohy auta, auto se postaví podle sklonu silnice a žádná jeho část neskončí pod zemí.'],
    ['opravy', 'Auta po nárazu nevylétají do vzduchu. Při nárazu do zdi nebo zaparkovaného auta je zeď a kvádr už nevystřelí a kolo zaražené do podběhu auto nevyhodí nahoru. Při nárazu ve 108 km/h auto dřív vylétlo až 36 m, teď nejvýš asi 3 m (vyjede na překážku).'],
    ['nove', 'Editor aut, Okna a interiér, Vrstvy: obkreslíš obvod okna a těsně nad karoserií vznikne vrstva skla, karoserie pod ní zůstane. Vrstvy se dají vybrat a smazat ze seznamu a jde to i souměrně na obě strany.'],
    ['nove', 'Zrcátka: stejně obkreslíš plochu skla zrcátka a ve hře v ní uvidíš živý obraz toho, co je za autem, z kokpitu i zvenku. Levé zrcátko ukazuje levou stranu, pravé pravou.'],
    ['nove', 'Interiér na míru pro každé auto: 16 volantů (sportovní, rally, formule, řidítka, dřevěný, veterán…), 20 sad budíků od ručičkových přes páskový tachometr po digitální displeje a závodní displej s kontrolkami, 20 řadicích pák (koule, kulisa, sekvenční, automat, otočný volič, joystick, tlačítka, pádla…), 6 typů sedaček a 8 druhů čalounění (prošívaná kůže, alcantara, kostka, kohoutí stopa…). Automaticky je vybere hra podle auta, v editoru aut (Okna a interiér) se dají přepnout s náhledem z kokpitu. Digitální budíky ukazují rychlost, otáčky a rychlostní stupeň.'],
    ['trate', 'Trasy v editoru mapy mají vlastní místo vstupu do závodu (📍): tam hráč zastaví a dá Start, závod pak začne na startu trasy. Na minimapě je trasa vidět pod svým jménem.'],
    ['trate', 'Původní závody v Broumově (Čtvrtka, Uličky, Rally okruh, Bahno, Trial) jsou schované: zmizely jejich brány, kruhy startů, místa na minimapě i řádky v panelu Závody. V editoru mapy se dají znovu zapnout. Kariéra je dál používá.']
  ] },
  { v: '1.48.0', at: '2026-12-30T08:30:00+01:00', items: [
    ['nove', 'C-17 Globemaster má jemnější tvary: zašpičatělý radom místo kulaté špičky, čelní a boční skla kokpitu v tmavých rámech, hladký hrb na střeše pod křídlem, delší gondoly podvozku plynule napojené na břicho, aerodynamické pylony motorů, hřbetní náběh kýlu a kapku na spoji ocasních ploch. Lak je tmavší šedý se spárami panelů.'],
    ['nove', 'CH-47 je tmavší olivový. Boční kapotáže jsou hranatější a okna kokpitu mají rámy. Motory mají kovové lemy sání, mřížku a kužel ve výstupu, nosníky motorů jsou zaoblené.'],
    ['opravy', 'Spáry panelů na nosech C-17 i CH-47 vedou rovně podél trupu. Dřív se na špičce stáčely do kruhů.'],
    ['nove', 'Do C-17 vystaveného na letišti v Broumově se dá zajet autem: po rampě nahoru do nákladového prostoru. Letadlo stojí na zemi s otevřenou rampou, boky, příď i zábradlí rampy mají kolize.'],
    ['nove', 'Editor disků: nové posuvníky Velikost disku v pneu, Pneu blíž k disku a Šířka disku v pneu. Pomohou, když je mezi pneumatikou a diskem mezera. Nastavení se uloží s diskem a platí i ve hře.'],
    ['nove', 'Přepínání do vrtulníku v Broumově (admin): kulaté tlačítko 🚁 vpravo nebo klávesa F, když u žádného vrtulníku nestojíš, otevře seznam vrtulníků na zemi se vzdáleností. Po kliknutí sedíš rovnou v kokpitu, auto musí stát. Po přistání a vystoupení se auto přesune k vrtulníku.'],
    ['nove', 'Vlastní závodní trasy v Broumově. V editoru mapy (/mapa) je nový nástroj 🏁 Závody: klikáním na mapu položíš start, kontrolní brány a cíl, nebo trasu uzavřeš do okruhu na kola. Nastavíš název, počet kol a šířku bran a tlačítkem Vyzkoušet trasu se rovnou projedeš. Po zveřejnění mapy hráči trasy najdou v panelu 🏁 Závody, v Race Hubu i u startu ve městě. Rekordy se ukládají pro každé auto a jezdit se dá i s ostatními v lobby.'],
    ['nove', 'Během závodů ve městě svítí na místě dalšího kontrolního bodu tyrkysová brána, cíl je zlatý. HUD ukazuje vzdálenost k bráně.'],
    ['auta', 'Editor aut, záložka Kola, nová část „Kola ve hře“: průměr kola, šířka, profil pneumatiky (výška boku) a posun kola ven nebo dovnitř. Mění se vzhled i jízda: větší kola auto zvednou, širší posunou rozchod. Dá se zapnout brzdový kotouč s třmenem v barvě, kterou si zvolíš (u kol, která ho v modelu nemají), a vyhlazení disku. Novou velikost ukazuje zelený obrys v náhledu.'],
    ['auta', 'Pneumatiky všech aut jsou hladší: víc dílků dokola, zakulacená ramena a plynulejší bok.'],
    ['nove', 'Klakson: podrž klávesu Y (na české klávesnici je to Z vedle T), na mobilu tlačítko 📯 nahoře. Při řazení je slyšet cvaknutí řadicí páky, u automatu tišší.'],
    ['nove', 'Připravené nahrané zvuky (ElevenLabs): motory Crewe GT W12, Falke GT V10 a 2.0 turbo (Lev 508, Vlk Grizzly), pískot pneumatik na asfaltu, drcení štěrku pod koly, nárazy ve třech silách, klakson a řazení. Začnou hrát, až bude mít klíč ElevenLabs zapnuté oprávnění Sound Effects. Do té doby hraje syntéza.'],
  ]},
  { v: '1.47.0', at: '2026-12-30T12:00:00+01:00', items: [
    ['nove', 'Pohled z kokpitu sedí v očích řidiče na jeho straně auta, ne uprostřed střechy. Při zatáčení se hlava rozhlíží do zatáčky a při brzdění, zrychlení a v zatáčkách se trochu pohupuje.'],
    ['nove', 'Auta bez vlastního interiéru dostala vygenerovaný interiér: palubní desku s otáčkoměrem a tachometrem (ručičky ukazují skutečné hodnoty), volant, který se točí se zatáčením, sedačky, středový tunel s řadicí pákou, koberec a zpětné zrcátko. Auta s vlastním interiérem si ho nechávají.'],
    ['nove', 'Z kokpitu je vidět vnitřek karoserie (strop, sloupky, dveře) a přes skla ven. Auta bez skel nebo bez předního skla mají výhled ven otevřený.'],
    ['nove', 'Když autu upadne kolo, zůstane na voze těhlice s brzdovým kotoučem a třmenem.'],
    ['nove', 'Editor aut má novou záložku Okna a interiér. Umí najít okna automaticky, přidat okno obkreslením a zapustit nebo oříznout skla, která přesahují. Dá se tu přepnout interiér (vygenerovaný, z modelu, žádný), změnit jeho barvy a nastavit oči řidiče s náhledem z kokpitu.'],
    ['nove', 'C-17 má podrobnější motory (lopatky dmychadla, kovové lemy sání, spáry obracečů tahu), kapotáže pod křídly, poziční a formační světla, antény a pitotky.'],
    ['nove', 'SR-71 má hladší trup s ostrými hranami, zaoblená křídla s vlnitým potahem, podrobnější gondoly, pitotovou tyč, rámy kabin, poziční světla a kola s ráfky.'],
    ['nove', 'Vrtulníky mají při točení rotoru rozmazaný disk se stopami listů.'],
  ]},
  { v: '1.46.0', at: '2026-12-30T01:30:00+01:00', items: [
    ['opravy', 'Kola už neprojedou karoserií. Podběh funguje jako tvrdý doraz: při dopadu po skoku, na hrbolech i s pomačkaným blatníkem se kolo zastaví o podběh a auto se o něj zvedne. Karoserie se o doraz nepomačká. Dřív kolo při tvrdém dopadu projelo blatníkem až o 20 cm.'],
    ['nove', 'Všechna auta mají podběhy: kolem každého kola je vyříznutý prostor s černou plastovou vložkou. Dřív spodek karoserie u některých aut procházel přímo koly.'],
    ['nove', 'Zespodu auta je vidět pohon: kardan v tunelu, diferenciály, poloosy a zavěšení (ramena, tlumiče, pružiny, u terénních aut tuhé nápravy). Zbytek spodku je zavřený a auta s otevřeným spodkem dostala tmavý kryt.'],
    ['nove', 'Pohon zespodu mají i auta ostatních hráčů a vystavená auta (zjednodušený, zavěšení se u nich nehýbe).'],
  ]},
  { v: '1.45.0', at: '2026-12-29T22:00:00+01:00', items: [
    ['nove', 'Editor disků (jen admin, Editor aut → Disky do obchodu) umí měnit tvar disku. Prohloubení posune střed dovnitř jako u konkávních disků. Límec přidá leštěný okraj a paprsky zkrátí. Dál jde zvětšit nebo zmenšit střed, zúžit nebo rozšířit paprsky a změnit hloubku líce. Počet paprsků se u nahraného modelu pozná sám.'],
    ['nove', 'Vlastní disk z paprsků jde navrhnout přímo v editoru, bez modelu ze souboru. Nastavuje se počet paprsků (3 až 12), styl (rovné, dvojité, Y, síťové, turbína, lopatky), šířka, tloušťka, zakřivení, velikost středu, počet šroubů a barva.'],
    ['nove', 'K disku jde nastavit průměr v palcích (14 až 24″). Větší disk má nižší bok pneumatiky a celé kolo zůstane stejně velké. Bez průměru se disk dál přizpůsobí ráfku auta.'],
    ['nove', 'Pneumatika k disku: bok normální, natažený nebo balonový, nápis na boku ve zvolené barvě a pruh na boku (tenký bílý, celý bílý bok nebo barevný). Nasadí se s diskem v Dílně, vzorek běhounu je dál podle typu pneumatik.'],
  ]},
  { v: '1.44.0', at: '2026-12-29T20:45:00+01:00', items: [
    ['nove', 'Admin může v Broumově létat vrtulníkem. Přijede autem k vrtulníku, zastaví a nastoupí klávesou F nebo tlačítkem Nastoupit. Auto zůstane stát, kde bylo. Po přistání vystoupí klávesou F nebo tlačítkem Vystoupit. Když přistál daleko od auta, auto čeká vedle vrtulníku.'],
    ['nove', 'Za domem tvůrce je heliport se soukromým vrtulníkem HOF-ONE. Je to luxusní dvoumotorový stroj v grafitové barvě s tyrkysovým pruhem. V kabině jsou kožená sedadla proti sobě a stolek, kola se za letu zatáhnou.'],
    ['nove', 'U nemocnice stojí medicopter a létá sám. Létá na výjezdy (přistane na louce u místa zásahu, chvíli počká a vrátí se) a občas jen tak na okruh nad městem. Všichni hráči ho vidí ve stejnou chvíli. Admin s ním může letět, když medicopter stojí na zemi.'],
    ['nove', 'S armádním vrtulníkem Mi-28 ze stojánky na letišti může admin létat a střílet rakety klávesou R. Na zaměřené auto jiného hráče letí raketa řízeně, klávesa T přepíná cíl. Zásah auto odhodí, pomačká a může ho zapálit.'],
    ['nove', 'Ostatní hráči vidí letící vrtulník admina i jeho rakety. Ovládání: W a S dopředu a dozadu, A a D otáčení, Q a E do boku, mezerník stoupat, Shift klesat, V kamera, L světlomet. Na telefonu je to plyn, brzda, volant a tlačítka ▲ ▼ pro výšku.'],
    ['web', 'V editoru mapy je nová stavba 🚁 Heliport. Je to plocha s H, žlutým kruhem a zelenými světly, buď na zemi, nebo na ploché střeše budovy s 1 až 8 patry, zábradlím a schodištěm. Na heliport můžeš postavit vrtulník HOF-ONE, medicopter nebo Mi-28.'],
  ] },
  { v: '1.43.0', at: '2026-12-29T19:40:00+01:00', items: [
    ['web', 'Editor mapy má nový nástroj 🏗 Stavby (klávesa G). Stavíš garáže, řadové garáže, přístřešky na sloupech, garážové domy, supermarkety se vjezdem a čerpací stanice. Terén pod stavbou a před ní se srovná do roviny.'],
    ['nove', 'Do garáže zajedeš autem. Vrata se sama vyrolují, když přijedeš, a zavřou se, když odjedeš. Garáž je pro 1 až 3 auta, se sedlovou nebo plochou střechou a s barvou zdí a vrat podle sebe. Řadové garáže mají 2 až 12 boxů a každý box může mít vrata jiné barvy.'],
    ['nove', 'Garážový dům má 2 až 6 pater. Patra spojují rampy a na střeše se dá taky parkovat. Supermarket má vlastní nápis i barvu a dá se do něj vjet jako do Penny a Lidlu. Čerpací stanice má stříšku, stojany, obchod a ceník u silnice.'],
    ['web', 'Domy v editoru mají novou část Fasáda a přízemí. Dům může mít výlohu, nebo rovnou malý obchod s nápisem a markýzou, a vjezd do garáže pro 1 nebo 2 auta. Vybereš styl oken (klasická, moderní, pásová), balkony a vchod se stříškou. Do garáže v domě se dá zajet autem.'],
    ['opravy', 'Do dveří Penny a Lidlu se najíždí plynule. Auto už u vjezdu nenadskočí na schodu.'],
  ] },
  { v: '1.42.0', at: '2026-12-29T15:45:00+01:00', items: [
    ['trate', 'Polní a šotolinové cesty v Broumově mají vyjeté koleje, trávu uprostřed a roztřepené okraje, které přechází do trávy. Na šotolině jsou kamínky a v dolících louže.'],
    ['trate', 'Na polních cestách to víc drncá. Jsou tu hrboly a výmoly a kola si sama najdou koleje. Za autem se práší.'],
    ['trate', 'Nový druh cesty: bahenní cesta. Kola v ní vyjíždí koleje a hrnou před sebou bláto jako na rally. Jsou tu louže s kalnou vodou, mokré lesklé bláto a vyschlé popraskané okraje. V hlubokém blátě slabší auto zapadne.'],
    ['web', 'Editor mapy umí bahenní cesty. U každé cesty nastavíš šířku, hloubku vyjetých kolejí, hrboly a výmoly a louže. U polní a šotolinové cesty zapneš nebo vypneš trávu uprostřed. U bahenní cesty zvolíš hloubku bláta: mělké, střední nebo hluboké.'],
  ] },
  { v: '1.41.0', at: '2026-12-29T15:00:00+01:00', items: [
    ['nove', 'Dílna → ◎ Disky má novou nabídku Model disků. Disk si vyzkoušíš na autě (klik = náhled), koupíš a pak přepínáš mezi koupenými zdarma. Disk patří jen autu, na které ho koupíš. Barva disků z Dílny jde použít i na nový disk, tmavé šrouby a střed zůstanou tmavé.'],
    ['nove', 'Disk z obchodu má stejnou velikost jako původní disk auta. Pneumatiku k němu dělá hra podle typu pneumatik z nastavení (silniční, šotolinové, terénní, trial, slick), takže terénní gumy jdou i s novým diskem.'],
    ['nove', 'Ostatní hráči v multiplayeru vidí tvoje disky. Na mobilu a u aut ostatních hráčů se kreslí odlehčená verze disku.'],
    ['web', 'Editor aut má záložku 🛞 Disky do obchodu (jen admin). Nahraješ model kola z Tripa (.zip, .fbx, .glb, .obj), editor kolo srovná podle osy a pozná líc s paprsky. Hranici mezi diskem a pneumatikou odhadne sám, uprav ji posuvníkem. Ořez zevnitř odstraní brzdy a náboj.'],
    ['web', 'Editor disk zjednoduší na zvolený počet trojúhelníků, nechá mu ostré hrany a ukáže ho s herní pneumatikou. Pak nastavíš lesk kovu, název a cenu a uložíš ho do obchodu. Uložené disky jde znovu otevřít, přejmenovat, přecenit nebo smazat.'],
  ] },
  { v: '1.40.0', at: '2026-12-29T14:00:00+01:00', items: [
    ['web', 'Editor aut má novou záložku ✏ Modelování. Plochy jde vybrat štětcem, kliknutím celý souvislý kus nebo plochu jednoho materiálu, případně celý materiál. Výběr jde zvětšit, zmenšit, obrátit a doplnit na druhou stranu auta. Vybrané plochy svítí oranžově.'],
    ['web', 'Výběr jde posouvat, otáčet, zvětšovat, ohnout a zúžit. Změnu vidíš hned, „Použít“ ji potvrdí. Posouvat jde i tažením v náhledu. Souměrně se druhá strana auta upraví zrcadlově. Měkký okraj táhne s sebou i okolí výběru, aby nevznikl schod.'],
    ['web', 'Výběr jde vytáhnout ven nebo dovnitř (vzniknou boční stěny), zkopírovat, oddělit od zbytku modelu, smazat nebo jemně rozdělit.'],
    ['web', 'Řez nožem: když jeden trojúhelník zasahuje do skla i do karoserie, klikej body na povrchu podél hrany a plochy se přesně rozdělí. Klik na první bod řez uzavře. Kbelík se pak na řezu zastaví, takže jde natřít přesně do hrany. Jemné dělení štětcem zmenší velké trojúhelníky, aby šly malovat přesněji.'],
    ['web', 'Prolínání ploch: vybraná plocha (třeba sklo, které prostupuje karoserií) se jedním tlačítkem vysune nad okolní povrch s nastavitelnou mezerou. Nebo se z ní ořízne část, která je pod povrchem.'],
    ['web', 'Vyhlazení se zachováním hran: štětcem, ve výběru nebo na celé karoserii. Hrbolatý povrch se vyhladí, ale ostré hrany (lemy, spáry, hrany světel) a hranice materiálů zůstanou ostré. Vyhlazovací štětec v záložce Díly a povrch už taky drží hrany.'],
    ['web', 'Přidat díl: nový tvar z vlastního obrysu. Obrys nakreslíš z boku, shora nebo zepředu, editor z něj vytáhne díl s tloušťkou a zaoblenými hranami a přichytí ho na povrch auta. Obrys může být hladký.'],
    ['web', 'Přidat díl: kvádr a deska mají zaoblení hran. Všechny díly jde ohnout (nahoru, dolů nebo do strany), zúžit a zkosit. Už vložené díly jde vybrat jako kus a upravit v záložce Modelování.'],
  ] },
  { v: '1.39.0', at: '2026-12-29T13:30:00+01:00', items: [
    ['opravy', 'Rychlejší načítání Broumova: vyhledávání nejbližšího bodu na cestách prohledává jen oblast, kde cesty opravdu jsou. Stejné výsledky, výpočet je zhruba stokrát rychlejší.'],
    ['opravy', 'Méně sekání po startu jízdy. Shadery, textury a geometrie celé mapy se připraví ještě pod načítací obrazovkou, takže se nenačítají až za jízdy. Pouliční auta jsou postavená předem.'],
    ['opravy', 'Automatické snižování kvality reaguje jen na skutečně nízké FPS při jízdě. Menu, načítání, pauza a jednorázová zaseknutí už neubírají rozlišení ani efekty.'],
    ['opravy', 'Když je počítač pomalý a hra přepne na tvrdší stíny, už nezamrzne na několik sekund. Materiály se přepínají postupně, v každém snímku nanejvýš jeden nový shader.'],
    ['opravy', 'Hra nekontroluje chyby shaderů, pokud o to nepožádáš parametrem ?shaderdebug v adrese. Načítání je díky tomu rychlejší.'],
  ] },
  { v: '1.38.0', at: '2026-12-29T13:00:00+01:00', items: [
    ['nove', 'Kariéra začíná s autem Lev 508 Kombi. První závod je Okruh · Souboj s Grizzly: 3 kola proti Vlku Grizzly 4x4 řízenému počítačem. Vyhraješ, když dojedeš do cíle dřív než on, a teprve pak se odemkne město. Když Grizzly dojede první, závod se opakuje.'],
    ['auta', 'Raijin V10 už není startovní auto, v autosalonu stojí 200 000 Kč. Kdo ho už má, má ho dál a úpravy pro něj stojí stejně jako dřív.'],
    ['nove', 'Výchozí auto mimo kariéru (dokud si žádné nevybereš) je taky Lev 508 Kombi.'],
  ] },
  { v: '1.37.0', at: '2026-12-29T12:30:00+01:00', items: [
    ['nove', 'Hlavní menu se otevře hned po spuštění. Auto se předem nenačítá, žádná mapa se nespouští a na pozadí nic neběží. Auto a mapa se načtou až po stisku Hrát, Město nebo Multiplayer, pod načítací obrazovkou s videem. Ta zmizí, až je mapa připravená.'],
    ['nove', 'Garáž, Autosalon a Dílna načtou auto do studia, až je poprvé otevřeš. Mapa se přitom nenačítá.'],
    ['web', 'Na pozadí hlavního menu běží stejné video se záběry ze hry jako na načítací obrazovce. Hraje jen tehdy, když je menu vidět. Ve studiu garáže, ve hře a ve skryté záložce se zastaví. Při úsporném režimu dat nebo omezeném pohybu zůstane obrázek z garáže.'],
    ['web', 'Stránka se otevře rychleji: dřív se hned při otevření načítalo a sestavovalo auto, i když jsi zůstal v menu.'],
  ] },
  { v: '1.36.0', at: '2026-12-29T11:00:00+01:00', items: [
    ['web', 'Nová načítací obrazovka: na pozadí běží ve smyčce krátké video se záběry ze hry. Je v něm Mírové náměstí, náraz do zaparkovaného auta, havárie C-17, vzlet SR-71 s přídavným spalováním a noční průjezd městem. Logo a ukazatel načítání jsou dole přes video.'],
    ['web', 'Telefon stáhne menší verzi videa (asi 1 MB, počítač asi 2 MB) a po načtení se video zastaví. Při úsporném režimu dat nebo omezeném pohybu v systému zůstane místo videa statický obrázek.'],
  ] },
  { v: '1.35.0', at: '2026-12-26T01:30:00+01:00', items: [
    ['web', 'Editor mapy: kde nakreslená silnice přejde jinou silnici, vznikne ve hře křižovatka se zaoblenými rohy. Dřív vznikala, jen když tam jedna z nich končila. Platí to i pro silnice nakreslené dřív. Křížení s vyvýšeným mostem (nadjezd) křižovatku nedělá.'],
    ['web', 'Editor mapy: úsek nové cesty nakreslený po existující cestě se nezdvojí. Když existující cesta leží celá pod novou (třeba silnice po mostě), nová ji nahradí. Jinak se souběžný úsek vystřihne a nová cesta se na existující napojí křižovatkou. Po dokončení editor napíše, kolik křižovatek vznikne a co se sloučilo. Zpět vrátí všechno najednou.'],
    ['web', 'Editor mapy: most, který vede po části existující silnice, doplní silnici jen tam, kde chybí, a napojí ji.'],
  ] },
  { v: '1.34.0', at: '2026-12-26T01:00:00+01:00', items: [
    ['auta', 'Jízdní režimy Comfort, Normal a Sport pro Crewe GT W12, Toro V8, Vlk Grizzly 4x4 a Lev 508 Kombi. Přepínají se klávesou 4, v panelu Vozidlo nebo tlačítkem vlevo nahoře na dotykovém ovládání. Režim se ukazuje vedle převodovky a každé auto si pamatuje svůj.'],
    ['auta', 'Comfort: měkčí pružiny, tlumiče a stabilizátory (Toro V8 se o 1,5 cm zvedne), automat řadí brzy a plynule, plyn je jemnější a pozvolnější, motor je tišší a výfuk neprská.'],
    ['auta', 'Sport: tužší podvozek (Crewe a Toro se o 1,5–2 cm sníží), automat drží vysoké otáčky, řadí rychle a při brzdění podřazuje dřív, plyn je ostrý, motor zní hlasitěji a výfuk prská. Grizzly a Lev mají adaptivní tlumiče, takže se jim mění jen tlumiče a stabilizátory, ne výška.'],
    ['auta', 'Crewe GT W12 jezdí výchozí v režimu Comfort jako dosud (gaučový podvozek). Normal a Sport ho zpevní. Kit Speed začíná v režimu Sport.'],
    ['web', 'Na přihlašovací obrazovce jde místo admin hesla zadat admin klíč serveru. Klíč se zároveň uloží pro editor aut, editor mapy a akce na letišti.'],
  ] },
  { v: '1.33.0', at: '2026-12-25T21:15:00+01:00', items: [
    ['opravy', 'Úpravy z dílny (výkon i vzhled) patří vždy jen tomu autu, na kterém je uděláš. Dřív si nově vybrané auto vzalo úpravy auta, které jsi měl vybrané předtím.'],
    ['nove', 'Úpravy výkonu jdou vrátit: tlačítko „− Vrátit“ sníží úpravu o stupeň. Peníze se nevrací, ale koupený stupeň zůstane tvůj a „Zapnout“ ho kdykoli vrátí zdarma. Tečky ukazují ● zapnuto, ◍ koupeno a vypnuto, ○ nekoupeno.'],
    ['nove', 'Dole v dílně je tlačítko „↺ Vrátit auto do sériového stavu“: po druhém klepnutí vrátí výkon, vzhled i barvu laku do původního stavu. Koupené úpravy zůstávají a jdou znovu zapnout zdarma. Vzhledové úpravy šly vracet už dřív volbou Původní.'],
  ] },
  { v: '1.32.0', at: '2026-12-25T14:40:00+01:00', items: [
    ['nove', 'Zaparkovaná auta v Broumově (Mírové náměstí, parkoviště Penny a Lidl) jsou skutečné modely Lev 508 Kombi a Vlk Grizzly 4x4 v různých barvách. Když do nich narazíš, promáčknou se, odsunou a můžou přijít o kolo. Mají stejnou fyziku a poškození jako tvoje auto.'],
    ['nove', 'Pomačkané zaparkované auto zůstane pomačkané a odstrčené, i když odjedeš a vrátíš se. Deformace zaparkovaných aut vidíš jen ty, v multiplayeru se ostatním neposílají.'],
    ['trate', 'Auta na Mírovém náměstí, která dřív stála zčásti ve zdech domů nebo přes obrubník pěší zóny, stojí podélně. Kde se auto nevešlo vůbec, zůstalo prázdné stání.'],
    ['auta', 'Nové auto Lev 508 Kombi: rodinné kombi s turbomotorem 1,6 l (165 kW), pohonem předních kol a automatem. Kit PSE má hybrid 265 kW a pohon všech kol. V kariéře stojí 55 000 Kč.'],
    ['auta', 'Nové auto Falke GT V10: otevřený supersport s atmosférickým V10 5,7 l (450 kW) uprostřed, zadním pohonem a vlastním ostrým zvukem desetiválce. V kariéře stojí 700 000 Kč.'],
    ['auta', 'Crewe GT W12 má extrémně měkký „gaučový“ podvozek: na nerovnostech se pomalu houpe, v zatáčkách se naklání a při brzdění se předklání. Kdo chce tuhý podvozek, vybere kit Speed.'],
  ] },
  { v: '1.31.0', at: '2026-12-25T12:30:00+01:00', items: [
    ['trate', 'Terén Broumova je podle skutečnosti. Výšky jsou z leteckého laserového skenování ČÚZK (DMR 5G, mřížka 2 m), dřív byly z hrubého modelu po 120 m. Město na ostrohu, údolí Stěnavy a Liščího potoka i svahy kolem teď odpovídají skutečnosti.'],
    ['trate', 'Stěnava teče skutečným korytem podle ZABAGED. Na severu a na jihu mapy byla dřív i 100–280 m vedle. Šířka a hladina jsou podle terénu, mosty jsou tam, kde řeka opravdu kříží silnice.'],
    ['trate', 'Domy stojí na skutečném terénu a většina má výšku podle laserového skenování povrchu (DMP 1G). Věžáky na sídlišti mají kolem 30 m, rodinné domy jsou nižší. Silnice, polní cesty, rybníky a klášter jsou na nových výškách.'],
    ['trate', 'Hora Broumovka, rally okruh, bahenní trať, trial a letiště zůstaly, jak byly, a do skutečného terénu plynule přecházejí.'],
    ['nove', 'Penny U Dolní brány a Lidl na Komenského: budovy podle skutečného půdorysu, prosklená výloha, nápis, přístřešek s vozíky a parkoviště s místy, zaparkovanými auty a vozíky.'],
    ['nove', 'Do obou obchodů jde vjet autem. Uvnitř jsou regály se zbožím, chladicí vitríny, pokladny a bedny s ovocem, všechno s kolizemi.'],
    ['auta', 'Nové auto Crewe GT W12: britské luxusní GT kupé se šestilitrovým dvanáctiválcem biturbo (467 kW), pohonem všech kol a vzduchovým pérováním. Má vlastní hladký a hluboký zvuk motoru. Kit Speed má 485 kW a tužší podvozek. V kariéře stojí 480 000 Kč.'],
    ['auta', 'Nové auto Vlk Grizzly 4x4: sedmimístné rodinné SUV s dvoulitrovým turbem (140 kW), pohonem 4x4 a automatem. Kit RS má 180 kW, je nižší a tužší. V kariéře stojí 70 000 Kč.'],
  ] },
  { v: '1.30.0', at: '2026-12-25T11:30:00+01:00', items: [
    ['nove', 'Editor mapy má nový nástroj 💧 Voda (klávesa W). Jde jím kreslit řeky, potoky a rybníky nebo jezera, na počítači i na telefonu a ve 2D i ve 3D.'],
    ['nove', 'Koryto se samo vyhloubí do terénu. Hladina řeky po proudu klesá podle břehů a šipky na mapě ukazují směr toku. Když tok nakreslíš od ústí, směr se otočí sám. Rybník má hladinu podle nejnižšího místa na břehu, nebo ji nastavíš ručně.'],
    ['nove', 'Existující voda jde upravovat: Stěnava i původní rybníky. Body jde posouvat, přidávat a mazat. Měnit jde šířka celého toku i v jednom bodě, hloubka, druh (řeka nebo potok) a směr toku. Vybraný rybník se dá přesunout tažením. Konec potoka se přichytí na řeku (soutok).'],
    ['nove', 'Když vodu posuneš nebo smažeš, staré koryto se zasype. Zpět a znovu funguje i pro koryta.'],
    ['nove', 'Kde tok kříží silnici nebo polní cestu, udělá se při uložení konceptu most. Ve hře mají všechny toky a rybníky z editoru vodu i koryto a jsou na minimapě.'],
  ] },
  { v: '1.29.0', at: '2026-12-25T10:00:00+01:00', items: [
    ['nove', 'Vrak C-17 se při smyku zaryje do země. Trup je na konci asi 1,6 m pod terénem a příď je zabořená do velké hromady hlíny. Utržené díly jsou taky trochu zapadlé.'],
    ['nove', 'Podél zarytého trupu jsou valy vytlačené zeminy. Po hromadách hlíny se dá jezdit, auto na ně vyjede jako na kopec.'],
    ['opravy', 'Kolize vraku teď odpovídají skutečnému tvaru letadla, utržených dílů i vypadlého nákladu. Auto už nenarazí do neviditelné stěny ve vzduchu, ale opravdu do trupu, křídla, motoru nebo ocasu.'],
  ] },
  { v: '1.28.0', at: '2026-12-24T21:30:00+01:00', items: [
    ['nove', 'Havárie C-17 je teď mnohem ničivější. Trup zůstane v celku, ale levý bok je dlouze roztržený a záď je prasklá dokola, takže je vidět dovnitř na žebra konstrukce. Kolem trhlin jsou odchlípnuté a ohnuté plechy.'],
    ['nove', 'Při smyku se utrhne ještě vnější půlka pravého křídla i s wingletem, půlka levé výškovky a zadní nákladová rampa. Rampa zůstane ležet v brázdě, ostatní díly odletí stranou. Všechny mají kolize.'],
    ['nove', 'Víc trosek: přes 300 kusů plechu, kusy konstrukce a z roztrženého boku vypadne náklad (bedny). Na mobilu je trosek o něco méně.'],
    ['nove', 'Rozlité palivo hoří v trávě po celé dráze smyku a u utrženého křídla, každé ohniště jinak dlouho, až několik minut. Po něm zůstane spálená tráva a černý pruh sazí.'],
    ['nove', 'Dodatečné výbuchy: během prvních dvou minut vrak a utržené díly ještě několikrát vybuchnou, i se zvukem.'],
    ['nove', 'Hlubší brázda s navršenými valy hlíny po stranách, která se odkrývá postupně za smýkajícím se trupem. Před zmačkanou přídí je hromada zeminy, menší hromady jsou u motorů a utrženého křídla.'],
  ] },
  { v: '1.27.0', at: '2026-12-24T19:30:00+01:00', items: [
    ['nove', 'Nová událost serveru: havárie Globemasteru C-17 v Broumově. Server ji spouští nepravidelně, asi každých 40 až 100 minut, nikdy současně s akcí SR-71. Všichni hráči v Broumově ji vidí ve stejnou chvíli.'],
    ['nove', 'C-17 přiletí s hořícím levým motorem a táhne za sebou černý kouř. Asi 45 sekund klesá přes Broumov a spadne na náhodné volné pole mimo domy, silnice a řeku. Pokaždé je to jinde.'],
    ['nove', 'Bouračka: C-17 dopadne na břicho a asi 220 m se smýká a stáčí. Za ním zůstane rozrytá brázda. Levé křídlo se utrhne a převalí, vnější motory odletí a koulejí se, palivo vybuchne v ohnivé kouli a do okolí se rozletí přes sto trosek plechu.'],
    ['nove', 'Trup zůstane v celku, ale je pomačkaný, s prolomeným břichem, zmačkanou přídí, boulemi a zalomenou zádí. Je ohořelý a od sazí. Pravé křídlo visí. Vrak, utržené křídlo a motory mají kolize.'],
    ['nove', 'Vrak hoří na několika místech a stoupá z něj vysoký sloup černého kouře, který je vidět z celého města. Požár po čtyřech minutách slábne, vrak zůstane ležet do konce akce (30 minut od začátku).'],
    ['nove', 'Kdo první dojede k vraku, dostane 10 000 Kč do kariéry. Vítěze určí server a ostatní ho uvidí v oznámení. Nahoře je ukazatel „🔥 Vrak C-17“ se šipkou a vzdáleností a na minimapě je vrak označený 🔥.'],
    ['nove', 'Zvuky: hořící C-17 v letu, dopad se skřípěním a drcením plechu, výbuch paliva a praskání požáru. Zvuk přichází se zpožděním podle vzdálenosti. Vlastní zvuky ElevenLabs se doplní, jakmile klíč povolí Sound Effects, do té doby hrají zvuky vyrobené ve hře.'],
    ['web', 'Admin spustí nebo zruší havárii tlačítkem „🔥 Havárie C-17: spustit“ v Nástrojích admina nebo „Admin“ u řádku Havárie C-17 v panelu 🏁 Závody · 🅿 Sraz.']] },
  { v: '1.26.0', at: '2026-12-24T17:30:00+01:00', items: [
    ['nove', 'SR-71 Blackbird létá jen při akci serveru. Server ji spouští nepravidelně, asi každých 30 až 80 minut, a vidí ji všichni hráči v Broumově ve stejnou chvíli. Od otevření vrat do vzletu uběhne 12 minut.'],
    ['nove', 'Průběh akce: SR-71 stojí v novém hangáru 4. Vrata se otevřou, tahač ho vytáhne na stání, přijedou schůdky a cisterna s JP-7, kryty kabin se zvednou. Dodávka přiveze posádku v přetlakových oblecích a oba vylezou do kokpitu. Startovací vozík roztočí levý a potom pravý motor, každý chytne se zeleným zábleskem. Pak SR-71 dojede na dráhu, zapálí přídavné spalování a vzlétne.'],
    ['nove', 'Po misi se SR-71 vrátí od jihu, přistane s padákem a dojede na stání. Tahač ho otočí, zatlačí zpátky do hangáru a vrata se zavřou. Když dráhu zrovna používá Globemaster C-17, SR-71 počká. Stíhačka F-22 během akce zůstává v hangáru.'],
    ['nove', 'Vlastní zvuky SR-71: dva motory V8 startovacího vozíku, roztáčení turbíny, zážeh, volnoběh motorů J58, rána při zapálení přídavného spalování, jeho hřmot a vzdálený dvojitý třesk. Server je vyrobí přes ElevenLabs, jakmile klíč povolí Sound Effects. Do té doby hrají podobné zvuky vyrobené ve hře. Zvuk přichází se zpožděním podle vzdálenosti a mění výšku při průletu.'],
    ['nove', 'Hráči v Broumově dostanou oznámení na začátku akce, při startu motorů, minutu před vzletem, při vzletu a před přistáním. Nahoře je odpočet „✈ SR-71 · vzlet za …“ a tlačítko Na letiště, které tě přenese na vyhlídku u stání. Řádek SR-71 je i v panelu 🏁 Závody · 🅿 Sraz.'],
    ['web', 'Admin spustí nebo zruší akci tlačítkem „✈ SR-71: spustit akci“ v Nástrojích admina nebo „Admin“ u řádku SR-71 v panelu Závody. Vidí tam i čas další akce. Když dráhu potřebuje C-17, akce začne o pár minut později a okno ukáže kdy.'],
    ['opravy', 'Stíhačka F-22 se po vytažení z hangáru otáčí na místě plynule. Dřív se otočila skoro naráz.']] },
  { v: '1.25.0', at: '2026-12-24T15:30:00+01:00', items: [
    ['trate', 'Letiště Broumov: jižně od hangáru 3 stojí na vlastním stání SR-71 Blackbird s cedulí a žlutým startovacím vozíkem. Je to nový model: dlouhý černý trup s ostrými bočními hranami, delta křídlo, dvě gondoly motorů s kuželi v sání, dovnitř skloněné ocasní plochy a dvě kabiny za sebou.'],
    ['nove', 'SR-71 vzlétá každých 10 minut (rozjezd v :05, :15, :25 …). Ke startu motorů přijede vozík, motory chytnou se zeleným zábleskem. Pak SR-71 dojede na dráhu, na plné přídavné spalování s rázovými kužely v plameni se rozjede a vzlétne. Asi za 30 s nízko proletí nad městem, strmě vystoupá a zmizí.'],
    ['nove', 'Asi 2,5 minuty po vzletu se SR-71 vrátí od jihu, přistane s oranžovobílým brzdicím padákem a zajede zpátky na stání. Na zemi má kolize. Motory jsou slyšet po celém městě, hlubší a hlasitější než u stíhačky.']] },
  { v: '1.24.0', at: '2026-12-24T13:30:00+01:00', items: [
    ['nove', 'Editor mapy, domy: výška zdí v metrech (posuvníkem nebo po patrech) a střecha plochá, sedlová, valbová, nově i pultová a stanová. Sklon střechy se nastavuje ve stupních a ukazuje výšku hřebene. Hřeben jde otočit podél delší strany nebo napříč, u pultové střechy jde přehodit, kam stoupá. Ve hře vypadají domy stejně jako v editoru.'],
    ['nove', 'Ve 3D má vybraný dům oranžové úchyty ↕. Úchyt na fasádě mění výšku zdí, úchyt na střeše sklon, popisek ukazuje metry a úhel.'],
    ['nove', 'Tvar domu: půdorys obdélník, L, T nebo U jedním ťuknutím, posuvníky pro délku, šířku a natočení. Kroužek uprostřed stěny přidá roh, v mapě shora i ve 3D. V mapě shora je u vybraného domu vidět hřeben střechy.'],
    ['opravy', 'Dům si při přesunu, otočení, úpravě rohů i terénu drží nastavenou výšku zdí (dřív se zaokrouhlila na celá patra).']] },
  { v: '1.23.0', at: '2026-12-24T12:30:00+01:00', items: [
    ['nove', 'Editor mapy Broumova má přepínač 2D / 3D (tlačítko 🧊 nahoře nebo klávesa 3). Ve 3D fungují stejné nástroje jako v mapě shora: výběr, posouvání a otáčení domů, objektů, parkovišť a brodů, kreslení silnic, polních cest, plotů a domů, předlohy domů, mosty, štětec terénu a malování povrchu. Zpět, Znovu a Uložit fungují stejně.'],
    ['nove', 'Most ve 3D: oranžovým úchytem ↕ nad mostem táhneš výšku paluby, úchyty ◆ na koncích náběhů jejich délku. Při tažení domu, objektu nebo parkoviště ukazuje průhledný obrys, kam se postaví. Po puštění se změna hned ukáže ve 3D.'],
    ['nove', 'Ve 3D se dá projít celá mapa: tažením po zemi, šipkami nebo WASD, Q / E otáčení a kolečkem. Když dojedeš dál, okolí se samo dostaví. Na telefonu jedním prstem posouváš, dvěma přibližuješ, otáčíš a nakláníš.'],
    ['nove', '🚗 Projet se: jízda po celé mapě rovnou z editoru, i s neuloženými změnami (jen pro tebe). Auto vyjede z místa, kam se díváš, na nejbližší silnici. Po ✕ Zpět do editoru jsi v editoru tam, kde jsi zastavil.']] },
  { v: '1.22.0', at: '2026-12-24T10:00:00+01:00', items: [
    ['nove', 'Editor mapy Broumova: mosty jdou upravit. Nastavíš výšku paluby, délku náběhu na začátku a na konci a styl (beton, ocelový oblouk, kámen, dřevo). Když most přechází jinou silnici, vznikne nadjezd. Silnice pod ním zůstane dole a pilíře se jí vyhnou. Když po mostě ještě nevede silnice, editor ji doplní. V panelu mostu je boční profil s podjezdnou výškou.'],
    ['nove', 'Editor mapy: parkoviště s kolmými, šikmými nebo podélnými stáními a lampami. Ve hře je asfaltové s bílým značením, terén pod ním je srovnaný do roviny a navazuje na výšku silnice vedle.'],
    ['nove', 'Editor mapy: ploty v šesti stylech (laťkový, kovový, živý plot, zídka, drátěný letištní s ostnatým drátem, betonový) s nastavitelnou výškou. Kde plot kříží silnici nebo cestu, nechá průjezd. Kolem letiště je nový 2,5 m vysoký drátěný plot.'],
    ['nove', 'Editor mapy: tři předlohy domů na jedno ťuknutí – velký činžovní dům s balkony, dvougenerační dům se dvěma vchody a garáží a rodinný domek se zápražím a komínem. Natočí se podle nejbližší silnice.'],
    ['nove', 'Editor mapy: úpravy terénu štětcem (zvednout, snížit, srovnat, vyhladit) a malování povrchu (tráva, šotolina, štěrk, bahno, asfalt, skála). Povrch mění barvu i jízdu. Domy na upraveném terénu se samy posadí.'],
    ['nove', 'Editor mapy: nové polní a šotolinové cesty a bahenní brody s blátem a kalnou vodou, ve kterých auto zapadá.'],
    ['nove', 'Editor mapy: 3D náhled okolí přímo v editoru, bez ukládání. Ukáže terén, silnice s výškami, mosty, domy, parkoviště, ploty i brody. Otáčíš jedním prstem nebo myší.'],
    ['web', 'Editor mapy na telefonu: v liště je osm nástrojů (Výběr, Silnice, Most, Dům, Objekt, Parking, Plot, Terén). Štětec terénu kreslí jedním prstem, mapu tu posouváš dvěma.']] },
  { v: '1.21.0', at: '2026-12-24T02:30:00+01:00', items: [
    ['nove', 'Hlavní menu je samostatná obrazovka. Když do něj přejdeš z mapy, jízda skončí a mapa se zavře: závod, mise, závod kariéry i multiplayer session (také lobby Města) se ukončí. Menu už neleží přes běžící trať.'],
    ['nove', 'Tlačítko Hrát spustí vybranou mapu znovu od startu. Tlačítko Pokračovat zmizelo. Při přechodu na jinou mapu zůstane obrázek menu, dokud se mapa nepostaví, takže stará mapa neproblikne.'],
    ['web', 'Nový vzhled menu: pozadí s autem v týmové garáži a velké tlačítko Hrát s mapou a autem. Pod ním jsou Město a Multiplayer, pak Garáž, Autosalon a Dílna jako dlaždice a Hráči a časy. Na počítači je menu vlevo, chat a nástroje admina vpravo. Na telefonu je vše pod sebou a hlavní tlačítka se vejdou na první obrazovku.'],
    ['web', 'Garáž, Autosalon a Dílna otevřené z menu ukazují auto ve studiu na točně se světelnými pruhy, ne na trati. Žebříček a Multiplayer se otevírají nad menu a po zavření jsi zpátky v menu.'],
    ['opravy', 'V menu se nic nesimuluje ani nekreslí a zvuk motoru je ztlumený, takže telefon méně hřeje a šetří baterii. Výběr trasy a auta je karta uprostřed obrazovky.'],
    ['opravy', 'Pauza (Esc) zůstává překryvem během jízdy. Tlačítko „Ukončit jízdu · hlavní menu“ při běžícím závodě, misi nebo závodu kariéry chce druhé klepnutí. Klávesy G, U a N u hráče během jízdy otevřou pauzu místo menu.'],
  ] },
  { v: '1.20.1', at: '2026-12-24T00:30:00+01:00', items: [
    ['web', 'Editor mapy Broumova jde pohodlně ovládat na telefonu (jen pro admina). Nástroje Výběr, Silnice, Most, Dům, Objekt a Celá mapa jsou na spodní liště. Vlastnosti vybrané věci ukazuje panel zespodu: tažením nebo ťuknutím na horní okraj ho zvětšíš, nebo stáhneš, aby byla vidět mapa. Na šířku jsou nástroje vlevo a panel vpravo.'],
    ['web', 'Ovládání prstem: tažení jedním prstem posouvá mapu, dvěma prsty přibližuješ. Ťuknutí vybere silnici, dům, most nebo objekt a vybraný dům nebo objekt pak přetáhneš prstem. Úchyty jsou větší a dají se chytit i nepřesně. Při posouvání mapy se nic omylem nepřesune ani nepřidá.'],
    ['web', 'Místo klávesnice jsou na telefonu tlačítka nad mapou: ✓ Hotovo, ↶ Bod a ✕ Zrušit při kreslení silnice nebo domu, 🗑 Bod a ✂ Rozdělit u bodu silnice, 🗑 Smazat a ⧉ Kopie u domu a objektu. Nahoře jsou Zpět, Znovu a Uložit.'],
    ['web', 'Nové hledání 🔍 najde ulici, náměstí nebo místo ze hry a přenese tě k němu (i na počítači). V menu ⋯: Vyzkoušet ve hře, Zveřejnit, Verze, Vrstvy mapy, Celá mapa, zúžení u domů, Ovládání a Zpět do hry.'],
    ['web', 'V hlavní nabídce hry jsou v Nástrojích admina velká tlačítka 🗺 Editor mapy Broumova a 🛠 Editor aut.'],
  ] },
  { v: '1.20.0', at: '2026-12-23T23:30:00+01:00', items: [
    ['trate', 'Silnice v Broumově jsou teď podle Mapy.cz. Úseky, které neseděly se skutečností, jsou pryč: rovné „prodloužené“ silnice napříč poli a čtvrtěmi, zubaté konce a silnice skrz domy. Chybějící ulice přibyly ve skutečné poloze a zalomení.'],
    ['trate', 'Nové čtvrti podle skutečnosti: Spořilov na severu (Konečná, Polní, Slunečná, Spořilovská, Strmá, Bratří Čapků, Šikmá, Pionýrská, Československé armády a Komenského až nahoru) a Kolonie 5. května na jihu (Smetanova, Dřevařská a ulice u rybníka). K tomu nové ulice ve Velké Vsi u Lidické a Kladská a třída Osvobození vedou dál k okraji mapy.'],
    ['nove', 'V nových čtvrtích stojí 423 domů podle půdorysů budov z mapy: rodinné domy, paneláky na Spořilově a řadové garáže. Nové ulice mají cedule s názvy.'],
    ['trate', 'Polňačky vedou po skutečných polních cestách z Mapy.cz. Rovné vymyšlené cesty už nevedou přes zástavbu a silnice. Centrum, náměstí, klášter, letiště a všechna místa ze hry zůstala, jak byla.'],
  ] },
  { v: '1.19.0', at: '2026-12-23T21:55:00+01:00', items: [
    ['trate', 'Klášterem se dá projet jako ve skutečnosti. Z Klášterní ulice vede trasa přes dlážděné vstupní nádvoří a průjezdem pod prelaturou (pod rizalitem s obloučkovým štítem) na západní nádvoří s kašnou. Odtud vede branou v severním křídle ven.'],
    ['trate', 'Za severní branou vede kamenný most se dvěma oblouky přes bývalý hradební příkop do Klášterní zahrady. Brány mají bílé portály s obloukem a klenákem, průjezdy jsou omítnuté a v noci svítí.'],
    ['nove', 'Přehlídka v klášterní zahradě: za mostem je kamenná terasa s balustrádou nad příkopem, lucernami, prapory a cedulí PŘEHLÍDKA. Má 28 výstavních míst (č. 21–48) a funguje stejně jako sraz na střeše parkovacího domu: zastav na místě a ostatní uvidí popisek a můžou si auto prohlédnout.'],
    ['nove', 'V nabídce závodů ve městě přibylo tlačítko „Na přehlídku“, které tě přenese na volné místo na terase. Na minimapě je přehlídka označená 🏛 a klášter je teď vidět i s nádvořími.'],
  ] },
  { v: '1.18.0', at: '2026-12-23T22:30:00+01:00', items: [
    ['trate', 'Broumovský klášter je nově postavený podle skutečné předlohy jako low-poly model. Půdorys je obkreslený z leteckého snímku: obě nádvoří, nárožní pavilony, prelatura, knihovní křídlo, kostel sv. Vojtěcha a jižní budova.'],
    ['trate', 'Fasády mají korálově červená pole mezi bílými pilastry, bílá ostění, oválná okna pod římsou a rustikované přízemí. Střechy jsou vysoké břidlicové valby s bílými komíny a měděnými sanktusníky, nárožní pavilony mají štíty a stanové střechy s lucernou.'],
    ['trate', 'Věž kostela má červený spodek, balustrádu s vázami, krémový dřík se čtyřmi hodinami a tmavou cibulovou báň s lucernou, makovicí a křížem. Kostel má okosený východní závěr a půlkruhová okna.'],
    ['trate', 'Před jižní budovou stojí balustráda se sochami světců, na západním nádvoří rizalit s obloučkovým štítem a průjezdem. Klášter stojí ve svahu: na západě je přízemí v úrovni terénu, směrem k řece vyrůstá z kopce vysoký kamenný sokl.'],
    ['trate', 'V noci se v klášteře rozsvítí část oken. Do budov se nedá vjet, mají vlastní kolize.'],
  ] },
  { v: '1.17.1', at: '2026-12-23T21:00:00+01:00', items: [
    ['trate', 'Letiště má majestátní příjezd. Od města vede rovný bulvár Letecká třída přímo na střed terminálu. Má dva jízdní pásy po dvou pruzích, zelený střední pás se stromy a dvouramennými lampami s prapory, široké chodníky a stromořadí po obou stranách.'],
    ['trate', 'Na začátku bulváru stojí brána se žulovými pylony a nápisem LETIŠTĚ BROUMOV, v noci nápis svítí.'],
    ['trate', 'Před terminálem je kruhový objezd. Na ostrůvku s trávníkem, záhonem a živým plotem stojí na žulovém podstavci pomník stíhačky F-22 ve stoupání, v noci nasvícený.'],
    ['trate', 'Předprostor terminálu je dlážděný, s vlajkami (ČR, EU, HOF-ONE), lavičkami a květináči. Nad vchodem je markýza, vstupní fasáda je nově prosklená a na střeše svítí nápis LETIŠTĚ BROUMOV. Z objezdu vede silnice k vrátnici se závorou a dál na letištní plochu.'],
    ['opravy', 'Silnice od města k letišti se už nelomí do ostrého úhlu, plynule navazuje na bulvár.'],
    ['web', 'Editor mapy ukazuje bulvár i kruhový objezd ve skutečné šířce se středním pásem a při úpravách je zachová.'],
  ] },
  { v: '1.17.0', at: '2026-12-23T18:30:00+01:00', items: [
    ['nove', 'Letiště: každých 20 minut (v celou, :20 a :40) přilétá C-17 Globemaster. Přilétá od západu nad městem, za Broumovem udělá velkou zatáčku na přistání, dosedne asi po 1,5 minuty, pojede po pojížděcí dráze a zaparkuje na stání vedle exponátů. V :11, :31 a :51 vycouvá, dojede na začátek dráhy, kolem :14 / :34 / :54 vzlétne a odletí nad severem města.'],
    ['nove', 'Stíhačka F-22: každých 10 minut (v :04:40, :14:40, :24:40 …) se otevřou vrata hangáru 3, tahač ji vytáhne a otočí, stíhačka dojede na dráhu a s přídavným spalováním vzlétne. Rychle a nízko proletí nad městem, udělá smyčku, přistane, dojede zpátky do hangáru a vrata se zavřou.'],
    ['nove', 'Letadla jsou slyšet po celém městě: zvuk přichází se zpožděním podle vzdálenosti, mění výšku při přibližování a vzdalování a z dálky je tlumený. Za šera a v noci svítí poziční světla, majáky, záblesky a přistávací světla.'],
    ['nove', 'Hangár 3 je hangár stíhačky: posuvná vrata, osvětlený vnitřek, žluté čáry na podlaze a vlastní pojížděcí pás. Letadlo na zemi, tahač i zavřená vrata mají kolize.'],
    ['nove', 'Ukazatele po Broumově: na křižovatkách hlavních silnic směrovky do centra, ke klášteru, na nádraží, do nemocnice, na letiště, do Race Hubu, dílny, autosalonu a parkovacího domu, na okruh a trialové trasy a do okolních obcí s kilometry (Hejtmánkovice, Martínkovice, Meziměstí). Na rozích ulic jsou modré cedule s názvy ulic, na okrajích města tabule Broumov (začátek a konec obce) a u slepých ulic značka slepé ulice.'],
    ['opravy', 'Slepé ulice končí normálně: vozovka i chodníky rovně s obrubníkem napříč, žádné půlkruhy ani zvláštní tvary. Krátké nesmyslné výběžky silnic jsou pryč.'],
    ['trate', 'Silnice z města pokračují ven až na okraj mapy, místo aby končily uprostřed pole.'],
    ['trate', 'Mapa vzhledově: zahrady před rodinnými domy mimo centrum mají ploty (dřevěné laťkové, kovové, nízká zídka s plotem nebo živý plot) s mezerou pro vjezd a na zahradách rostou stromy. Ploty i stromy mají kolize.'],
  ] },
  { v: '1.16.1', at: '2026-12-23T03:00:00+01:00', items: [
    ['opravy', 'Parkovací dům: výstavní místa na střeše leží na podlaze (byla o patro výš ve vzduchu).'],
    ['trate', 'K parkovacímu domu vede příjezdová silnice od hlavní silnice až k vjezdu.'],
    ['opravy', 'Broumov: silnice znovu předělané a sjednocené ve 3 třídách. Silnice 1. třídy mají 7,5 m a chodníky 2 m, vedlejší silnice 6 m a chodníky 1,5 m, uličky 4 m. Šířka se po celé délce nemění a u domů se zužuje jen plynule.'],
    ['opravy', 'Skutečné křižovatky: zaoblené rohy s obrubníky, chodníky pokračují kolem rohu, všechna ramena mají v křižovatce stejnou výšku. Slepé ulice končí půlkruhem. Zmizely kulaté placky na koncích a v křižovatkách i značení rozházené přes křižovatky.'],
    ['opravy', 'Vodorovné značení jen mezi křižovatkami: 1. třída má krajnice a přerušovanou osu, vedlejší silnice osu, uličky jsou bez čar.'],
    ['opravy', 'Síť silnic vyčištěná: přerušené silnice jsou spojené, konce dotažené do křižovatek, osy bez klikatých vlnek a esíček. Zmizely krátké slepé výběžky, smyčky kolem domů a zdvojené kousky cest, spleť obslužných cest je vydlážděná jako jedna plocha.'],
    ['opravy', 'Pod silnicemi už neprosvítají šedé pásy z podkladové mapy a stromy ani domy nestojí ve vozovce.'],
  ] },
  {
    v: '1.16.0', at: '2026-12-23T01:00:00+01:00', items: [
      ['nove', 'Editor mapy Broumova na www.hof-one.com/mapa (jen pro admina, stejný admin klíč jako editor aut; odkaz „🗺 editor mapy“ dole v menu). Mapa shora s podkladem, domy, silnicemi, řekou, stromy a popisky ulic.'],
      ['nove', 'Silnice ve 3 třídách: silnice 1. třídy (hlavní tahy, 7,5 m + chodníky 2 m), vedlejší silnice (6 m + chodníky 1,5 m) a městské uličky (4 m bez chodníku). Silnici jde nakreslit novou, posouvat a přidávat body, změnit třídu, zapnout chodníky, rozdělit nebo smazat. Konce se přichytí na jinou silnici a vznikne křižovatka.'],
      ['nove', 'Mosty: přes řeku vznikají samy, nástrojem Most jde přidat most kdekoli na silnici (přes údolí, nad jinou cestou). Na silnici 1. třídy je most s ocelovými oblouky.'],
      ['nove', 'Domy: přesun, otočení, úprava rohů, nový dům obdélníkem nebo mnohoúhelníkem, druh (dům, veřejná budova, garáž / hala), počet pater, střecha plochá / sedlová / valbová a barvy fasády a střechy.'],
      ['nove', 'Objekty: listnaté a jehličnaté stromy, keře, pouliční lampy (v noci svítí), lavičky, koše, autobusové zastávky, dopravní značky, hydranty, kužely, zábrany, zaparkovaná auta, kontejnery a sochy. Mají kolize, do lampy nebo zastávky se dá narazit.'],
      ['nove', 'Uložit koncept spočítá výšky silnic (hladké, v křižovatkách ve stejné výšce), mosty a místa, kde se silnice u domu zužuje. Vyzkoušet ve hře otevře hru s konceptem jen pro admina, Zveřejnit dá mapu všem hráčům. Předchozí zveřejněné verze jdou obnovit, stejně jako původní mapa. Zpět / znovu (Ctrl+Z / Ctrl+Y).'],
    ]
  },
  {
    v: '1.15.4', at: '2026-12-22T19:30:00+01:00', items: [
      ['opravy', 'Broumov: všechny silnice a cesty jsou předělané. Každá má hladký výškový profil (žádné schody, zlomy ani díry), napříč je vodorovná a v křižovatkách mají všechny silnice stejnou výšku. Fyzika i vzhled silnice čtou stejný povrch, takže kola sedí přesně na asfaltu.'],
      ['opravy', 'Silnice jsou rovné bez vlnek z mapy, šířka se mění plynule a vozovka ani chodník nezasahují do domů (u zdí se zúží, osa se od domu odsune). Přerušené ulice jsou spojené, úlomky a zdvojené kusy cest zmizely.'],
      ['opravy', 'Mosty přes Stěnavu navazují na silnice ve stejné výšce, zmizely kusy silnic visící nad řekou. Polňačky a cesty v Klášterní zahradě jsou taky hladké a napojené.'],
      ['trate', 'Domy mimo centrum a sídliště mají skutečné rozměry: menší půdorys (mapa je kreslila i s obrysem), rodinné domy 1–2 patra se střechou se skutečným sklonem, garáže a kůlny nízké. Centrum a paneláky zůstávají.'],
      ['trate', 'Přesnější centrum podle podrobné mapy: domy po jednotlivých číslech popisných a ulice podle skutečných os. Barvy terénu v centru plynule navazují na okolí.'],
      ['trate', 'Dům tvůrce: dlážděný vjezd od chodníku až ke garáži s obrubníky a sloupkovými světly, pěšina k brance a ke dveřím, plot z dřevěných latí s pilíři, světla na pilířích brány, schránka a číslo 312, živé ploty, stromy, záhon, pergola s posezením, lehátka a slunečník u bazénu, dřevěný obklad a rámy oken. V noci svítí světla i interiér.'],
    ]
  },
  {
    v: '1.15.3', at: '2026-12-22T17:30:00+01:00', items: [
      ['nove', 'Minimapa: klik na mapu ji zvětší 4× (na telefonu taky), další klik ji vrátí. Přiblížení (blízko / daleko / celá mapa) se na počítači přepíná kolečkem myši nad mapou.'],
      ['nove', 'Admin se v Broumově objeví doma: na příjezdu před prosklenou garáží domu tvůrce na Solidarity (při připojení i při Na trať).'],
      ['nove', 'V prosklené garáži domu tvůrce stojí 4 skutečná auta ze hry. Admin je u domu vybere tlačítkem „Garáž tvůrce: vystavit auta“, uloží se na server a vidí je všichni hráči. Do garáže se přes sklo nedá vjet.'],
    ]
  },
  {
    v: '1.15.2', at: '2026-12-22T17:10:00+01:00', items: [
      ['trate', 'Mírové a Malé náměstí podle panoramat Mapy.cz: trávníky s cestami a záhony, stromořadí, lavičky, šikmé stání aut u pěší plochy, stará radnice s věží v severozápadním rohu, barevné 3–4patrové domy. Malé náměstí s vyvýšeným trávníkem a stromy.'],
      ['opravy', 'Terén už nikde nevykukuje nad silnice, polňačky, trial ani cesty v zahradě (ani na strmých svazích u řeky).'],
    ]
  },
  {
    v: '1.15.1', at: '2026-12-22T16:30:00+01:00', items: [
      ['opravy', 'Broumov: silnice a cesty jsou napříč vodorovné (jen stoupají a klesají podél), terén kolem se plynule dorovná. Silnice se už nepropadají do terénu.'],
      ['opravy', 'Silnice nevjíždějí do domů: šířka vozovky se zúží podle domů, chodník jen tam, kde je místo; domy, kterými chybně procházela silnice, jsou oříznuté.'],
      ['opravy', 'Voda je jen v řece Stěnavě a ve skutečných rybnících – zmizely falešné vodní plochy po městě (štítky silnic a ikony z mapy) i jámy v silnicích.'],
      ['trate', 'Mírové náměstí: vyvýšená pěší plocha uprostřed s 30cm žulovým obrubníkem, dlažbou, stromy, lavičkami a lampami, kolem vozovka až k domům.'],
    ]
  },
  {
    v: '1.15.0', at: '2026-12-22T14:30:00+01:00', items: [
      ['trate', 'Lobby je teď skutečný Broumov místo vymyšleného Města: ulice, domy a řeka Stěnava podle mapy, terén ze skutečného výškového modelu (stoupání odpovídá realitě).'],
      ['trate', 'Mírové náměstí s Mariánským sloupem, kašnou, stromy a lampami, domy do náměstí s pilastry, římsami a výlohami s markýzami, kavárenské zahrádky. Malé a Barvířské náměstí. Věže kostelů, klášter s barokními fasádami a Klášterní zahrada s cestami podle mapy.'],
      ['trate', 'Stěnava teče celým městem, přes ni vedou mosty se zábradlím (na hlavních silnicích s ocelovými oblouky). Kdo sjede do řeky, vrátí se na silnici.'],
      ['trate', 'Za městem polňačky a offroad cesty s loužemi, rally okruh v polích, bahenní trasa a trial na Broumovku (800 m n. m.) s rozhlednou na vrcholu.'],
      ['trate', 'Letiště s vystaveným Globemasterem C-17, Chinookem a vrtulníky Mi-28 z misí. Race Hub, Dílna, Autosalon, parkovací dům se srazem na střeše a dům tvůrce na Solidarity.'],
      ['nove', 'Nový závod Trial na Broumovku; čtvrtka vede po třídě Osvobození, Uličky starým městem přes Mírové a Malé náměstí.'],
    ]
  },
  {
    v: '1.14.0', at: '2026-12-22T11:00:00+01:00', items: [
      ['nove', 'Dílna jako v GTA: auto stojí uprostřed obrazovky, kamera se točí kolem něj a panel s úpravami je vedle (na telefonu dole). Kategorie Výkon, Lak, Disky, Spoiler, Podvozek, Skla, Světla, Neon a Plamen – kamera se natočí na to, co upravuješ (disky zblízka, spoiler zezadu, světla zepředu).'],
      ['nove', 'Tuning: povrch laku (metalíza, perleť, mat, chrom), barva disků, spoiler (odtrhová hrana, GT křídlo, závodní křídlo – přidává přítlak), snížení / zvýšení podvozku, tónování skel, barva světel (xenon, žlutá, modrá), neon pod autem v 5 barvách a barva plamene z výfuku. Klik na volbu ukáže náhled přímo na autě, koupená volba se přepíná zdarma.'],
      ['nove', 'Nová úprava výkonu: Brzdy (3 stupně). Úpravy vzhledu uvidí ostatní hráči v lobby Města i na srazu.'],
      ['trate', 'Město: nový Autosalon na Hlavní třídě – prosklená výloha a uvnitř tři auta na otočných podstavcích (sportovní, rally, offroad). Zastav v kruhu uvnitř a otevře se obchod s auty.'],
      ['nove', 'Autosalon a garáž mají miniatury aut vyfocené ve studiu.'],
      ['nove', 'Admin má všechno odemčené a zdarma – závody, auta, výkon i vzhled, editor, mise a původní výběr tratí.'],
    ]
  },
  {
    v: '1.13.2', at: '2026-12-22T09:45:00+01:00', items: [
      ['opravy', 'Kola už nezapadají do silnice: ulice, chodníky, náměstí a podlahy budov ve Městě leží přesně na povrchu, po kterém auto jezdí (dřív byly o 5 cm výš). Silnice na horských tratích jsou taky níž.'],
      ['trate', 'Most je na straně města plynule napojený: silnice stoupá po nájezdu s opěrnými zdmi, už se tam neskáče. Cedule MĚSTO má zezadu plech místo zrcadlového nápisu.'],
      ['trate', 'Cesta z mostu na venkov je štěrková polňačka stejné šířky a vzhledu jako rally okruh, na který navazuje (dřív asfaltka, která do okruhu nepasovala), bez pouličních lamp.'],
      ['nove', 'Minimapa ve Městě sleduje auto (sever nahoře, šipka ukazuje směr jízdy) a ukazuje místa: Race Hub, Dílna, parkovací dům se srazem, Čtvrtka, Uličky, Rally smyčka, Bahnobrod, průjezd, most a náměstí. Klik na mapu přepíná blízko / daleko / celé město, důležitá místa jsou vidět na okraji mapy, i když jsou mimo výřez.'],
    ]
  },
  {
    v: '1.13.1', at: '2026-12-22T08:40:00+01:00', items: [
      ['trate', 'Město: k parkovacímu domu vede z Východní ulice asfaltová příjezdová cesta až k vjezdu, takže se k němu už nejezdí přes trávu.'],
    ]
  },
  {
    v: '1.13.0', at: '2026-12-22T12:00:00+01:00', items: [
      ['nove', 'Kariéra: začínáš s Raijinem V10 a 10 000 Kč a první závod je na okruhu. Za závody dostáváš peníze podle medaile (zlato, stříbro, bronz za dojetí), opakování platí 20 %. Další závody se odemykají postupně: okruh, Čtvrtka a Uličky ve městě, rally, bahnobrod, derby, hory, trial, honička a mise s vrtulníkem.'],
      ['nove', 'Hlavní menu: Garáž (tvoje auta), Autosalon (auta za peníze) a Dílna (motor, turbo, pneumatiky a podvozek po 3 stupních, k tomu lak). Peníze a postup vidíš v menu, přihlášenému hráči se kariéra ukládá na server.'],
      ['trate', 'Město: nový Race Hub na Hlavní třídě – vjedeš dovnitř, zastavíš v kruhu a vybereš si závod. Vedle náměstí je Dílna, do které se taky vjíždí jako v GTA.'],
      ['trate', 'Město: dům s klenutým průjezdem přes Pekařskou uličku, nový ocelový obloukový most přes řeku (oblouky, závěsy, pilíře s ledolamy) a parkovací dům s lamelami na fasádě, vjezdovým portálem, čísly pater, strojovnou výtahu a ukazatelem patra u vrat.'],
      ['nove', 'Admin má dál všechno odemčené a zdarma, včetně editoru a původního výběru tratí.'],
      ['nove', 'Editor: nová záložka Světla a výfuky – vyznačená světla svítí ve hře přesně tak, jak je označíš (přední, zadní a brzdová, couvací, blinkry), s náhledem den / noc / brzda / couvání. Výfuky se klikem umístí na koncovky a plamen šlehá přesně odtud, jde nastavit síla a barva plamene.'],
      ['nove', 'Editor: záložka Díly a povrch – přidáš kvádr, válec, trubku, kouli, desku nebo křídlo a vložíš je do modelu. Štětce vyhladí, vytáhnou nebo vyrovnají povrch, tlačítka zalepí malé díry, odstraní drobné kousky a spojí rozpojené hrany.'],
      ['auta', 'Zvuky motorů připravené pro všechna auta (šestiválce, V8, V10, V12, W16, rally turbo). Server je vyrobí, jakmile klíč ElevenLabs povolí Sound Effects. Do té doby hraje syntetický zvuk.'],
    ]
  },
  {
    v: '1.12.0', at: '2026-12-19T21:30:00+01:00', items: [
      ['auta', 'Tempesta W16 má nahraný zvuk motoru z ElevenLabs: hluboký čtyřturbový šestnáctiválec. Volnoběh, nízké, střední a vysoké otáčky pod plynem i podtočení při ubrání se plynule prolínají a ladí podle otáček. Při ubrání plynu z vysokých otáček syčí turba, na omezovači motor zadrhává.'],
      ['nove', 'Server vyrobí zvuky motorů jednou a uloží si je, stejně jako hlasy vysílačky. Dokud se nenahrají, nebo když server zvuky nemá, hraje původní syntetický zvuk.'],
    ]
  },
  {
    v: '1.11.2', at: '2026-12-19T19:20:00+01:00', items: [
      ['opravy', 'iPhone: zvuk hry a hlasy vysílačky hrají i s přepínačem ticha (jako video) a po návratu do aplikace nebo po hovoru se zvuk sám obnoví. Audio se odemyká při každém dotyku, ne jen při prvním.'],
      ['opravy', 'Vysílačka se znovu zeptá serveru na nahrané hlasy, když byla stránka otevřená dřív, než se hlasy zapnuly, a na telefonu počká na stažení hlášky déle.'],
    ]
  },
  {
    v: '1.11.1', at: '2026-12-19T19:00:00+01:00', items: [
      ['nove', 'Dabing vysílačky v misích s vrtulníkem: hlasy ElevenLabs jsou teď české rodilé hlasy – Medvěd (silný hluboký hlas), střelec a technik (drsnější a dynamický) a Věž s Hnízdem (hluboký klidný hlasatel). Na počítači i na telefonu zní stejně, bez klíče na serveru hra mluví hlasem prohlížeče jako dřív.'],
      ['opravy', 'Do předgenerování hlasů přibyly hlášky střelce při dopadu vrtulníku na zem (dřív se načítaly až při prvním přehrání).'],
    ]
  },
  {
    v: '1.11.0', at: '2026-12-19T19:30:00+01:00', items: [
      ['nove', 'Lobby Město: po připojení i po „Na trať“ se objevíš na náhodném místě v pravém pruhu některé ulice. Dva hráči nikdy nedostanou stejné místo a nový spawn je vždy aspoň 16 m od ostatních aut.'],
      ['trate', 'Střecha parkovacího domu je sraz: 20 očíslovaných výstavních míst, cedule SRAZ · VÝSTAVA a lampy u zídek. Zastav na místě a vystavuješ – ostatní nad tvým autem uvidí popisek s číslem, přezdívkou, autem, výkonem a motorem.'],
      ['nove', 'Prohlídka auta (klávesa 3 nebo tlačítko 👀): kamera kolem dokola a karta s výkonem, motorem, uložením motoru, pohonem, hmotností a poměrem kg/k. Prohlédnout si můžeš svoje auto i vystavená auta ostatních.'],
      ['nove', 'Kapota a víko motoru jdou otevřít (H): uvnitř je motorový prostor s motorem podle typu (řadová čtyřka a šestka, V6, V8, V10, V12, W16, plochá šestka), turba, sání, výfukové svody, chladič, baterie a nádržky. U aut s motorem uprostřed nebo vzadu se otevírá víko vzadu. Když otevřeš kapotu svého auta, uvidí ji otevřenou i ostatní.'],
      ['nove', 'Lajky 👍 pro vystavená auta – majitel dostane upozornění a počet se ukazuje v popisku. Panel 🏁 Závody · 🅿 Sraz má tlačítko Na sraz, které tě přenese na volné výstavní místo.'],
    ]
  },
  {
    v: '1.10.0', at: '2026-12-19T15:40:00+01:00', items: [
      ['trate', 'Nová mapa Město: městečko s náměstím, kostelem, kašnou, ulicemi s chodníky a dlážděnými uličkami. Za řekou vede most do lehkého countryside se šotolinovou rally smyčkou (2,5 km) a velkým bahnobrodem (voda kolem 40 cm).'],
      ['trate', 'Parkovací dům se 3 patry a pojízdnou střechou na srazy. Mezi patry vedou rampy, výtah vyveze auto do kteréhokoli patra (P, 1, 2, 3, Střecha).'],
      ['nove', 'Město je multiplayer lobby: největší tlačítko v hlavní nabídce tě rovnou připojí k ostatním (až 10 hráčů), jezdíte spolu s kolizemi.'],
      ['nove', 'Závody ve městě: Čtvrtka (402 m z místa po průmyslové ulici, dva pruhy a semafor), Uličky (2 kola městem), Rally smyčka a Bahnobrod (stát 6 s v brodu = konec). Spustíš je tlačítkem 🏁 Závody nebo klávesou 2 v zóně u startu. Během závodu máš vlastní závodní HUD s časem, kontrolními body a mezičasy a rekord se ukládá pro každé auto.'],
      ['nove', 'V lobby se závod svolává: ostatní uvidí pozvánku (připojení klávesou 2), po 10 s nebo po stisku Start teď se všichni přenesou na rozestavená místa a odstartují spolu. Během závodu vidíš svou pozici, na konci tabulku výsledků všech jezdců.'],
      ['opravy', 'Ve volné jízdě v multiplayeru teď ostatní vidí tvé skutečné auto i po připojení do už běžící jízdy.'],
    ]
  },
  {
    v: '1.9.24', at: '2026-12-18T23:45:00+01:00', items: [
      ['auta', 'Nové auto Falke RS Rally Special (kategorie Rally): zvednuté kupé s motorem vzadu, černé rozšířené blatníky a pruhy Rallye. Plochý šestiválec biturbo 353 kW, pohon všech kol a šotolinové gumy. Řízení je nejpřesnější ze všech rallyových aut.'],
      ['auta', 'Falke RS vydrží skoky: má dlouhý zdvih a zesílený podvozek i karoserii. Při testu přežil pád z 12 m ve 108 km/h jen s drobným poškozením, ostatní rallyová auta po stejném skoku přišla o všechna kola.'],
      ['auta', 'Nové auto Toro V12 Furia (kategorie Super sport): atmosférický V12 566 kW, pohon všech kol, až 350 km/h a nový neurvalý zvuk V12 s ostrým vřískotem nahoře.'],
      ['auta', 'Toro V12 Furia: jednospojková převodovka při přeřazení nahoru kopne do zad, štěkne výfuk a ze dvou koncovek uprostřed vyšlehne ohnivá koule. Na plný plyn ve vysokých otáčkách šlehá souvislý plamen, při sundání plynu práská a na omezovači střílí.'],
    ]
  },
  {
    v: '1.9.23', at: '2026-12-18T12:00:00+01:00', items: [
      ['opravy', 'Mi-28 vydrží přiměřený dopad na zem. Do zhruba 40 km/h dolů se vrtulník při dopadu jen viditelně pomačká. Mezi 40 a 63 km/h se pomačká hodně a poškodí se trup i motor, ale letí dál. Vybuchne až nad 63 km/h nebo po několika tvrdých dopadech za sebou.'],
      ['nove', 'Deformační zóny Mi-28 podle toho, čím dopadneš: zalomený podvozek a promáčklé břicho, při dopadu na ocas ocasní kolo a spodek nosníku, při dopadu na nos senzory a věž kanonu, při dopadu na bok křídlo, pouzdro raket a bok trupu. Při tvrdém dopadu se křídla prohnou setrvačností.'],
      ['opravy', 'Přiměřené dopady skoro neubírají trup a vůbec nepoškodí motor. Listy rotoru se o zem jen ohnou, ulomí se až při tvrdém dopadu. Stejné prahy platí i pro CH-47 při převozu.'],
    ]
  },
  {
    v: '1.9.22', at: '2026-12-18T02:00:00+01:00', items: [
      ['nove', 'Mise pro 2 hráče přes multiplayer. V session vyber „Mise vrtulník · 2 hráči“ nebo „Mise útěk · 2 hráči“, mapa je vždy Rallye Pursuit. Hostitel má roli pilota nebo řidiče a tlačítkem „Prohodit role“ ji může vyměnit.'],
      ['nove', 'Mise vrtulník ve dvou: jeden pilotuje Mi-28, druhý je střelec a ovládá kanón pod přídí. Pohled má z věže a vidí auta konvoje i se stavem. Rakety v téhle misi nejsou, hned na začátku to ohlásí věž, takže se musí trefovat kanónem.'],
      ['nove', 'Mise útěk ve dvou: jeden řídí armádní jeep k evakuaci, druhý stojí za kulometem .50 na střeše a sestřeluje bitevní vrtulník. Zásahy se počítají podle toho, kam hlaveň opravdu míří.'],
      ['nove', 'Střelec míří myší (klikni do hry), střílí levým tlačítkem nebo mezerníkem, pravým tlačítkem nebo Z přiblíží. Jde to i šipkami, ovladačem (pravá páčka a spoušť) a na mobilu tažením prstu s tlačítky PAL a ZOOM.'],
      ['nove', 'Zpomalený pohyb: klávesa 1, tlačítko Zpomalení v panelu Vozidlo nebo 🐢 na dotyku. Hra jede na 30 % rychlosti a zvuk ztlumeně. V multiplayeru nejde.']
    ]
  },
  {
    v: '1.9.21', at: '2026-12-17T19:30:00+01:00', items: [
      ['nove', 'Motor jde vypnout a nastartovat: klávesa Y, tlačítko Motor v panelu Vozidlo, na dotyku tlačítko Motor nahoře, na ovladači stisk levé páčky. Vypnutý motor netáhne a auto jen dojíždí, brzdy fungují dál. Startér protáčí asi sekundu, pak motor chytne. Poškozený nebo zaplavený motor nechytne.'],
      ['nove', 'Rallye Pursuit začíná v městečku před startem. Auto stojí v boční ulici u stopky, z křižovatky se vyjíždí doprava a za přechodem je hned startovní brána. Čas se měří až od startovní čáry. Městečko má hlavní ulici s kostelem, řadové domy, chodníky, lampy a v noci se v oknech svítí.']
    ]
  },
  {
    v: '1.9.20', at: '2026-12-16T23:15:00+01:00', items: [
      ['nove', 'Kanon pod přídí Mi-28 se hýbe. Věžička se natáčí za cílem do stran (±110°) i nahoru a dolů a střílí, až dotočí. Hlaveň při výstřelu cukne dozadu a z úsťové brzdy šlehá záblesk. Stopovky letí přímo z hlavně. Platí, když letíš sám (střelec míří na vybraný cíl), i u nepřátelského vrtulníku v misi útěk.']
    ]
  },
  {
    v: '1.9.19', at: '2026-12-16T18:45:00+01:00', items: [
      ['nove', 'Nový, detailnější model bitevního vrtulníku Mi-28. Má prosklený kokpit se dvěma piloty, motory s prachovými filtry a výfuky, křídla s raketnicemi a protitankovými řízenými střelami, kanon pod přídí, podvozek, pětilistý rotor a ocasní rotor do X. Nese písko-zelenou kamufláž a hvězdy.'],
      ['nove', 'CH-47 má jemnější textury trupu s nýty, panely a ušpiněním, kulomety ve dveřích a okně a odpalovače klamných cílů.'],
      ['nove', 'V lese u silnic v Rallye Pursuit, na hoře a na rally žijí jeleni a losi. Když jedeš rychle, občas ti vyběhnou přes silnici. Srážka auto zpomalí a promáčkne: jelen hlavně masku a kapotu, los kapotu, čelní sklo a přední hranu střechy. Zvíře odletí. V noci se zvěři v reflektorech lesknou oči. Před nízko letícím vrtulníkem zvířata utíkají.']
    ]
  },
  {
    v: '1.9.18', at: '2026-12-16T18:00:00+01:00', items: [
      ['nove', 'Mise převoz: za Medvědem jede nepřátelský jeep s kulometem a střílí po něm. Klávesou G nebo F (na mobilu ruční brzdou) za letu otevřeš rampu. Na ní klečí voják s kulometem .50 a na nepřítele střílí sám, jakmile k němu natočíš záď. Dokud nepřítel žije, Medvěd do vrtulníku nenajede. Když Medvěda rozstřílí, mise selže.'],
      ['nove', 'Vrtulník a auta do sebe narážejí oběma směry: odrazí se, auto se promáčkne a vrtulník se poškodí. Platí pro Mi-28 i CH-47.'],
      ['nove', 'CH-47 se při havárii rozlomí na dvě části, listy rotorů odletí a trosky hoří a kouří.'],
      ['nove', 'Na loukách v Rallye Pursuit, na hoře i na rally jsou kravičky, černostrakaté i červenostrakaté. Pasou se, chodí a rozhlížejí, před vrtulníkem a autem utečou a občas zabučí.'],
      ['opravy', 'Evakuace: když se auto zasekne o hranu rampy a dáváš plyn, vytáhne ho naviják.']
    ]
  },
  {
    v: '1.9.17', at: '2026-12-16T12:00:00+01:00', items: [
      ['nove', 'Nová mise „🚁 Mise: převoz“ v Rallye Pursuit. Pilotuješ nákladní CH-47 z letiště za řekou. Medvěd s jeepem vyjede ze startu, projede koridorem a zastaví na kopci za ním. Tam ho vyzvedneš a dopravíš na letiště do Globemasteru.'],
      ['nove', 'Když se k řece blížíš, nepřátelská stíhačka rozbije most raketou. Prostředek mostu se zřítí do vody, takže jeep se přes řeku dostane jen vrtulníkem.'],
      ['nove', 'Po přistání u jeepu se sama spustí rampa. Jeep objede vrtulník, srovná se za ocasem a vyjede po rampě dovnitř, naviják mu pomůže přes hranu. Když není rovně, couvne a zkusí to znovu.'],
      ['nove', 'Za řekou je nové letiště: dráha s osvětlením a značením, odstavná plocha, heliport, věž a větrný rukáv. Na ploše čeká C-17 Globemaster s otevřenou zadní rampou, nový vlastní model. Jeep z CH-47 vycouvá a najede do Globemastera, ten zavře rampu a odstartuje.'],
      ['zmeny', 'CH-47 s jeepem na palubě stoupá pomaleji a je těžší na řízení než bitevní vrtulník. Most v Rallye Pursuit je nově složený z dílů a mapka ukazuje letiště i místo vyzvednutí.']
    ]
  },
  {
    v: '1.9.16', at: '2026-12-15T23:30:00+01:00', items: [
      ['nove', 'Mise útěk: pro evakuaci teď přilétá nákladní vrtulník CH-47 s vlastním modelem podle dodané předlohy. Má hladký trup, kokpit s okny a boční nádrže, oba pylony, motory, podvozek i prostor pro náklad se sedačkami a světly. Servisní vůz se dovnitř vejde s rezervou.'],
      ['nove', 'Zadní rampa CH-47 je jeden celistvý díl s protiskluzovými žebry a pojezdovými pásy. Po najetí auta se ve střihu zvedne a zavře záď.'],
      ['nove', 'Rotory CH-47 jsou vymodelované nově: dva protiběžné tříčepelové rotory se střídajícími se listy. Hlavy mají závěsy, táhla, desku cykliky a tlumiče. Listy mají profil, kroucení a ochrannou lištu, za letu se zvednou a rozmažou do kotouče.'],
      ['zmeny', 'Nový zvuk vrtulníků. Bitevní vrtulník (bandita i hráč) i nákladní CH-47 teď bouchají listy, šumí proud vzduchu a pískají turbíny. Jsou slyšet mnohem víc a i z dálky. Se vzdáleností ztrácejí výšky a CH-47 má typické těžké „cválání“ dvou rotorů.']
    ]
  },
  {
    v: '1.9.15', at: '2026-12-15T22:00:00+01:00', items: [
      ['opravy', 'Déšť se už nehýbe s kamerou. Kapky padají kolem auta a šikmé jsou jen podle rychlosti auta. Otáčení kamerou nebo přepnutí pohledu na ně nemá vliv.']
    ]
  },
  {
    v: '1.9.14', at: '2026-12-15T19:00:00+01:00', items: [
      ['nove', 'Déšť na rally: v nastavení trati (krok Trať) přibyla volba Počasí – Sucho / Déšť. Za deště se z prašné šotoliny stane bahenní polňačka s kolejemi a loužemi. Asfalt, štěrk i tráva víc kloužou. Prší, obloha se zatáhne, je slyšet déšť a listí ztmavne. Soupeř AI si jízdu přeplánuje. Časy v dešti mají vlastní žebříček (· déšť). V multiplayeru je vždy sucho.'],
      ['nove', 'Kestrel K1 při řazení a po ubrání plynu blýská z výfuku fialovým zábleskem.'],
      ['nove', 'Hypercar V12 při plném plynu ve vysokých otáčkách chrlí z bočních výfuků souvislý plamen, s otáčkami je delší a jasnější.'],
      ['zmeny', 'Všechny mapy: na obloze jsou mraky, které se zvolna posouvají a mají barvu podle denní doby. V poledne je obloha modřejší.'],
      ['zmeny', 'Terén a tráva: textury se už tolik neopakují, přibyly světlejší, tmavší a sušší skvrny. Kolem auta rostou trsy trávy, které se hýbou ve větru (na mobilu jich je méně).'],
      ['zmeny', 'Stromy: na okruhu jsou místo kuželů skutečné smrky, listnáče a břízy. Stromy na všech mapách se pohupují ve větru a mají sytější zelenou. Krajina méně odráží oblohu, takže barvy nejsou vybledlé.'],
      ['zmeny', 'Slabší barevné lemování na okrajích obrazu.']
    ]
  },
  {
    v: '1.9.13', at: '2026-12-15T09:00:00+01:00', items: [
      ['nove', 'Mise útěk má nový průběh. Kulomet jeepu prvního banditu jen rozkouří. Před mostem střelec pustí kulomet, vytáhne protiletadlovou raketu, opře si ji o rameno a vrtulník jednou ranou sestřelí. Vrak zůstane ležet a hoří.'],
      ['nove', 'Za mostem přiletí druhý bitevní vrtulník (tvůj nový model). Nejdřív se zaměří na jeep a salvou čtyř řízených raket ho rozstřílí na kusy. Pak jde po tobě.'],
      ['nove', 'Na posledních asi 600 m před cílem se zezadu údolím přiřítí stíhačka (tvůj model F-22). Odpálí raketu, druhý vrtulník exploduje a spadne, stíhačka přelétne nad troskami, přitáhne a zmizí. Má vlastní hukot motorů s Dopplerem a na mapě ji ukazuje modrá šipka.'],
      ['nove', 'Nové hlášky vysílačky: Medvěd k raketě a druhému vrtulníku, Hnízdo a pilot stíhačky Orel.']
    ]
  },
  {
    v: '1.9.12', at: '2026-12-13T21:45:00+01:00', items: [
      ['opravy', 'Oprava evakuace: auto u nákladního vrtulníku už nic „netahá“. Když se auto otřelo o bok vrtulníku, překrývaly se jeho neviditelné kolizní bloky. Vystrkovaly karoserii jeden do druhého, až ji roztáhly do výšky a auto se rozletělo. Kolize trupu jsou nově bez překryvů a sahají až k zemi, takže pod stěnu nepodjede ani kolo.'],
      ['opravy', 'Přistávací plocha už není díra 10 m pod silnicí. Plocha je ve výšce konce silnice a od cílové brány k ní vede rovná cesta. Za cílem tak auto ve vyšší rychlosti nevyletí a netříští se o dno.'],
      ['opravy', 'Když stojíš na přistávací ploše, vrtulník na tebe nedosedne. Visí ve vzduchu a Hnízdo tě vyzve, ať uhneš. Přistane, až plochu uvolníš. Dřív se jeho stěny a podlaha objevily přímo v autě a fyzika se rozkmitala.'],
      ['zmeny', 'Rampa má po stranách zábradlí, takže z boku na ni nenajedeš. Podlaha nákladového prostoru se zapne plynule, auto, které už stojí na rampě, se jen zvedne.']
    ]
  },
  {
    v: '1.9.11', at: '2026-12-13T21:00:00+01:00', items: [
      ['nove', 'Mise útěk končí evakuací. Když jeep vrtulník sestřelí, mise pokračuje a musíš dojet do cíle. Asi 700 m před cílem vyrazí pro tebe nákladní vrtulník a za 15 s přistane na nové rovné ploše 50 m za cílovou bránou, zádí k silnici, a spustí rampu. Mapa ho ukazuje žlutým H.'],
      ['nove', 'Najedeš po rampě do nákladového prostoru (podlaha a rampa jsou pojízdné, stěny pevné) a hra přejde do střihu s černými pruhy. Rampa se zavře, vrtulník vzlétne, zvíří prach, nakloní se a odletí údolím. Na konci se obraz zatmí a ukáže se výsledek mise. Dokud nenastoupíš, bandita (pokud ještě létá) na tebe útočí dál.'],
      ['nove', 'Doprovodný jeep zastaví u krajnice před cílem, aby nepřekážel cestě k vrtulníku.'],
      ['zmeny', 'Nákladní vrtulník je zatím dočasný model, který hra skládá sama. Až přijde model od tebe, vyměním ho.']
    ]
  },
  {
    v: '1.9.10', at: '2026-12-13T19:50:00+01:00', items: [
      ['nove', 'Nová hláška „Sanchez tě přejede, kundo, jak Maserati!“: Medvěd ji občas zařve při dávce z kulometu v misi útěk, střelec při zásahu raketou v misi vrtulník.']
    ]
  },
  {
    v: '1.9.9', at: '2026-12-13T09:30:00+01:00', items: [
      ['nove', 'Vysílačka umí přehrávat nahrané hlasy ze serveru, takže na počítači i na telefonu bude znít stejně. Hlasy vyrábí ElevenLabs: Medvěd a střelec jsou drsný pětačtyřicetiletý frajer, Hnízdo a Věž klidný velitel. Server je vyrobí jednou a pak je jen posílá. Hlas jde přes filtr vysílačky. Dokud na serveru není klíč ElevenLabs, mluví hlas prohlížeče jako dřív.'],
      ['nove', 'Nové hlášky: Medvěd i střelec ve vrtulníku teď sprostě nadávají nepříteli a občas prohodí sprostý vtip. Při první dávce Medvěd zařve „Praha je moje, ty zmrde!“ a zopakuje to, když vrtulník sestřelí. Střelec ve vrtulníku to zařve, když zničí první auto konvoje. Pravidelná hlášení polohy ve vrtulníku nahradily občasné poznámky.']
    ]
  },
  {
    v: '1.9.8', at: '2026-12-13T01:20:00+01:00', items: [
      ['nove', 'Nové zvuky zbraní. Kulomet .50 na jeepu má hluboký, tvrdý štěk s ozvěnou údolím, kanón vrtulníku je nižší a delší. Raketa při odpalu zahřmí a za letu hvízdá, a když letí k tobě, výška se mění. Výbuch má tlakovou vlnu a dlouhé dunění. Všechno se vzdáleností slábne, ztrácí výšky a zpožďuje se, jak dlouho k tobě zvuk letí.'],
      ['nove', 'Nový dabing v Misi útěk. Hnízdo situaci krátce představí a pak už mluví hlavně Medvěd, kulometčík z jeepu, hlubším klidným hlasem. Komentuje střelbu, zásahy a kouřící vrtulník, varuje před raketou a zaměřením a občas prohodí vtip. Hlášení každého pohybu vrtulníku (hodiny a metry) zmizelo.']
    ]
  },
  {
    v: '1.9.7', at: '2026-12-13T00:30:00+01:00', items: [
      ['nove', 'Mise útěk: doprovodný jeep je silnější a rychlejší (V8 s kompresorem 430 kW místo 280 kW, vyšší maximálka, lepší gumy a ovladatelnost).'],
      ['nove', 'Bitevní vrtulník teď jde hlavně po jeepu, protože po něm jeep střílí. Na začátku každého útoku si vybere cíl: většinou jeep, někdy tebe, a když ho jeep trefí, jde po něm ještě častěji. Na posledním kilometru jde spíš po tobě. Na jeep pálí rakety i kanón a dva zásahy raketou ho vyřadí.'],
      ['nove', 'Souboj jeepu s vrtulníkem není dopředu daný. Většinou jeep prohraje, ale dá ti náskok k evakuaci. Občas vrtulník sestřelí, nebo vrtulník jeep nechá a jde po tobě. Vysílačka hlásí, na koho bandita útočí, zásahy jeepu i jeho zničení. Panel nahoře ukazuje „Bandita útočí na jeep“ a stav jeepu v procentech.']
    ]
  },
  {
    v: '1.9.6', at: '2026-12-12T23:55:00+01:00', items: [
      ['nove', 'Za kulometem jeepu v Misi útěk stojí střelec (tvoje figurka): od pasu nahoru v kopuli, otáčí se s věží a obě ruce drží rukojeti kulometu. Paže se pokaždé dopočítají podle náměru, takže když míří na vrtulník nahoru, ruce jdou s rukojetěmi a střelec se předkloní.'],
      ['nove', 'Kulomet na kopuli je posunutý dopředu, aby měl střelec místo. Pancéřový štít je před kopulí a průzor ve štítu je ve výšce hlavně.']
    ]
  },
  {
    v: '1.9.5', at: '2026-12-12T23:30:00+01:00', items: [
      ['auta', 'Dvě nová auta z tvých modelů v nabídce: Bizon Baja 4x4 (zvednutý čtyřdveřový terénní vůz na 42" gumách, V8 350 kW, 4x4 s redukcí) a Tatran 603 Rally (československý sedan s rallyovým V8 vzadu, 225 kW, zadní pohon). Mají stejnou fyziku, poškození a ladění jako ostatní auta.'],
      ['nove', 'Mise vrtulník: místo jednoho auta honíš konvoj tří černých aut (Baja, Tatran, Baja) se stejnou fyzikou jako hráčova auta. Řídí je zběsilý AI jezdec: jede ideální stopou (široký nájezd, vrchol uvnitř, široký výjezd) na hraně přilnavosti, do zatáček jde smykem a v ostrých přehodí auto ručkou. Konvoj drží pořadí a odstupy, vedoucí počká na zbytek a vrak ostatní objedou.'],
      ['nove', 'Cíl z konvoje vybereš nosem vrtulníku a klávesa T ho přepne. Ostatní auta ukazují malé červené kosočtverce. Každé auto vydrží dva zásahy řízenou raketou a zničené auto vybuchne a hoří. Vyhraješ, když zničíš všechna tři. Prohraješ, když kterékoli dojede k evakuaci nebo když havaruješ. Vysílačka hlásí zničená auta a panel ukazuje, kolik jich zbývá a jaký pancíř má cíl.'],
      ['nove', 'Mise útěk: před tebou jede černý armádní jeep (Cherokee XJ) se střešní kopulí a kulometem ráže .50. Kopule má pancéřový štít, průzory, chladicí plášť hlavně a bednu s náboji. Jeep jede stejně ostře jako konvoj a drží se 40–75 m před tebou. Věž sama sleduje vrtulník a pálí po něm dávky se svítícími střelami. Zásahy vrtulník promáčknou a rozkouří, a když ho jeep sestřelí, vrtulník spadne a mise je splněná.'],
      ['opravy', 'Kola nových aut se už nesvaří s karoserií. Dřív mohlo jedno kolo u modelu chybět a hra ho nahradila jednoduchým kotoučem.']
    ]
  },
  {
    v: '1.9.4', at: '2026-12-12T18:10:00+01:00', items: [
      ['nove', 'Vrtulník se deformuje: trup se při nárazu promáčkne a pomačká přesně v místě dotyku, listy hlavního rotoru se ve stromech ohnou nebo ulomí a úlomky odletí, ocasní nosník se při tvrdé ráně ohne a ocasní rotor může upadnout.'],
      ['nove', 'Poškození mění let. Rotor ztrácí vztlak a třese se, poškozený ocasní rotor stáčí vrtulník do strany, z motoru jde kouř a při těžkém zásahu hoří, takže vrtulník ztrácí výkon. Tvrdé dosednutí nebo škrtnutí o strom se dá přežít. Panel STAV ukazuje stav trupu a varuje ROTOR, OCAS a MOTOR a střelec poškození hlásí do vysílačky.'],
      ['nove', 'Havárie: vrak se odráží a převrací, při každém dopadu se dál mačká, láme listy a ohýbá ocas, kouří a hoří. Ve vodě se potopí. Přistání na heliportu vrtulník opraví a přezbrojí.']
    ]
  },
  {
    v: '1.9.3', at: '2026-12-12T16:20:00+01:00', items: [
      ['nove', 'Mise najdeš hned na úvodní obrazovce pod tlačítkem Hrát: „🚁 Mise: útěk“ (v rallye autě před vrtulníkem) a „🚁 Mise: vrtulník“ (pilotuješ Mi-28 a lovíš auto). Jedno kliknutí načte Rallye Pursuit a misi rovnou spustí. Dál jdou vybrat i v Trasa a auto → Rallye Pursuit → Režim.']
    ]
  },
  {
    v: '1.9.2', at: '2026-12-12T17:30:00+01:00', items: [
      ['nove', 'Rallye Pursuit: z honičky je mise na život a na smrt (Mise: útěk). Žádný odpočet ani časy do žebříčku. Musíš dojet 7 km k evakuaci a ukazuje se pancíř, zbývající vzdálenost a čas mise. Tři zásahy raketou nebo zničené auto znamenají konec.'],
      ['nove', 'Česká vysílačka: Hnízdo a pozorovatel Oko hlásí, kde je nepřátelský vrtulník („Bandita na šesti hodinách, dvě stě metrů“), varují před zaměřením i raketou a hlásí most, les a zbývající kilometry. Mluví český hlas prohlížeče, pokud ho systém má. Titulky se ukazují vždy, se šumem a cvaknutím vysílačky. Hlas jde vypnout tlačítkem 🔊.'],
      ['nove', 'Vrtulník útočí jako skutečný: drží se bokem a před tebou, pak ti zajede krátce za záda, zaměří a odpálí. Pak přeletí nad tebou a útok opakuje, ke konci trasy častěji. Kruhový ukazatel vpravo dole ukazuje, z které strany je.'],
      ['nove', 'Uhýbání raketám: poslední zhruba sekundu raketa nepřeměřuje a letí na předpovězené místo. Když se objeví „UHNI TEĎ!“ a pípání zhoustne, prudce strhni auto stranou a vydrž, raketa pak mine.'],
      ['nove', 'Nová mise Vrtulník: pilotuješ Mi-28 a lovíš rallye auto, které řídí AI se stejnou fyzikou a kličkuje i uhýbá raketám. Ovládání: W/S vpřed a vzad, A/D otáčení, Q/E úkrok, mezerník a Shift stoupání a klesání. F odpálí řízenou raketu, když je cíl zaměřený, jinak neřízenou. Řízenou raketu musíš držet v zaměřovači až do zásahu. Kanón obsluhuje střelec. Na heliportu se doplní munice. Stromy, terén a voda jsou pro vrtulník nebezpečné. Na mobilu se ovládá plynem, brzdou, posuvníkem a tlačítky ▲, ▼ a RAKETA.']
    ]
  },
  {
    v: '1.9.1', at: '2026-12-12T14:40:00+01:00', items: [
      ['nove', 'Honička v Rallye Pursuit: vrtulník je teď tvůj model, bitevní Mi-28 v maskování s rudou hvězdou. Model má 5 milionů trojúhelníků zjednodušených na 43 tisíc a barvy z textur. Pětilistý hlavní rotor se točí kolem skutečné, mírně skloněné hřídele a čtyřlistý ocasní rotor typu X také. Při plných otáčkách je vidět rozmazaný kotouč rotoru.'],
      ['nove', 'Rakety vylétají z raketnic pod pahýlovými křídly, kulomet střílí zpod nosu. Vrtulník je skutečné velikosti, rotor má průměr 17 m.']
    ]
  },
  {
    v: '1.9.0', at: '2026-12-12T15:00:00+01:00', items: [
      ['trate', 'Nová mapa Rallye Pursuit podle nákresu: 7 km šotoliny a štěrku bez bahna. Klikaté stoupání od vesnice, rychlá šotolina, horský průsmyk asi +200 m, 285 m dlouhý most přes jezero, východní břeh, les, serpentiny dolů a závěrečný sprint do cíle. Sedm sektorů s tabulemi, dvě přistávací plochy pro vrtulník, hustý les. Kdo spadne z mostu do jezera, vrátí se před most.'],
      ['nove', 'Honička s vojenským vrtulníkem (Rallye Pursuit, režim Honička): vrtulník vzlétne s tvým startem a pronásleduje tě celou trať. Když tě vidí a jedeš předvídatelně, zaměřuje tě. Pípání zrychluje, stálý tón znamená zaměřeno a pak vypálí raketu. Uhýbej prudkými změnami směru a rychlosti, schovej se v lese nebo za terénem a raketu nech na poslední chvíli přeletět. Kulomet střílí dávky. Vyhraješ, když dojedeš do cíle. Prohraješ po třetím zásahu raketou nebo když je auto zničené.'],
      ['nove', 'Vrtulník je zatím jednoduchý model. Až pošleš vlastní model vrtulníku, nahradí ho.']
    ]
  },
  {
    v: '1.8.7', at: '2026-12-12T12:30:00+01:00', items: [
      ['opravy', 'Výkon: fyzika aut je o 23 % rychlejší (nosníky karoserie v jednom průchodu, srážky se zemí a s překážkami bez zbytečných výpočtů) a počítá přesně stejně jako dřív. Pomalejší počítače mají víc FPS, rychlejší přesnější fyziku.'],
      ['opravy', 'Výkon: kameny, stromy a sloupky na mapách se kreslí po oblastech, jen v záběru kamery a do stínů jen v okolí auta. Na Nepálském průsmyku je to zhruba 3,5× méně trojúhelníků a 3× méně draw callů.'],
      ['opravy', 'Výkon: s vyhlazováním MSAA odpadly dva zbytečné celoobrazovkové průchody (FXAA). Hrany zůstávají hladké a textury jsou ostřejší.']
    ]
  },
  {
    v: '1.8.6', at: '2026-12-12T11:00:00+01:00', items: [
      ['trate', 'Nepálský průsmyk: za cílem už není strmý svah. Je tam rovný sněžný výběh se sněhovou kupou. Když do ní najedeš, auto se zaboří, sníh ho plynule zabrzdí (z 90 km/h asi 7 m) a nic se nepoškodí. V kupě zůstane vyhloubená stopa a sníh se rozprskne. Na plný plyn se kupou neprobiješ, ale vycouvat jde. Když odjedeš, kupa zase doroste.'],
      ['nove', 'Servisní vůz jezdí jako auto: natáčí přední kola, má omezený rejd a poloměr otáčení a v zatáčce nepřekročí přilnavost povrchu. Do kopce zpomalí, při brzdění se předkloní, při rozjezdu zakloní a v zatáčce se naklání ven. Každé kolo kopíruje terén a karoserie na pérování dosedá s mírným zhoupnutím. Zastaví kousek za tebou a k boku auta zajede obloukem.']
    ]
  },
  {
    v: '1.8.5', at: '2026-12-11T15:40:00+01:00', items: [
      ['nove', 'Editor na mobilu: panel dole jde sbalit, karty a lišty se posouvají prstem a tlačítka jsou větší. Dva prsty přibližují a otáčejí autem i při malování. Tlačítkem ✋ přepneš mezi otáčením a štětcem.'],
      ['web', 'Editor aut je jen pro admina. Bez admin klíče se neotevře a server uloží auto jen s klíčem. Odkaz na editor v menu vidí jen admin.']
    ]
  },
  {
    v: '1.8.4', at: '2026-12-11T10:30:00+01:00', items: [
      ['opravy', 'Editor: seznam „Auto ze hry“ byl prázdný. Teď ukazuje všechna auta ze hry s 3D modelem.'],
      ['nove', 'Editor: admin může upravit auto ze hry a uložit úpravu přímo do něj. Změní se všem hráčům, ne jako kopie. Upravená auta mají v seznamu ✏, tlačítko ↺ vrátí původní model. Hráči bez admina ukládají úpravu jako komunitní kopii.']
    ]
  },
  {
    v: '1.8.3', at: '2026-12-11T09:30:00+01:00', items: [
      ['auta', 'Nové rally auto Ronin GT-X Rally (kategorie Rally). Model z Tripo s rampou 6 přídavných světel na kapotě (reflektory svítí z nich), velkým křídlem a polepem. Karoserie je zvednutá o 6 cm, 440 kW, trvalé AWD s LSD, šotolinové gumy a dlouhý zdvih na skoky.'],
      ['opravy', 'Oprava zamrznutí hry při načítání některých aut: výpočet brzdových kotoučů se mohl zacyklit, když pneumatika tvořila celý kruh.']
    ]
  },
  {
    v: '1.8.2', at: '2026-12-11T04:00:00+01:00', items: [
      ['nove', 'Editor: automatické rozpoznání kol. Po nahrání modelu editor sám najde 4 kola (střed, poloměr, šířku pneumatiky) a ukáže je jako válce. Tlačítko „🔎 Rozpoznat kola automaticky“ je v záložce Kola. Výsledek jde upravit posuvníky nebo kliknutím do středu kola, pak „Vyříznout kola“.']
    ]
  },
  {
    v: '1.8.1', at: '2026-12-10T17:30:00+01:00', items: [
      ['opravy', 'Editor: uložení modelu. Tlačítka Uložit a Vyzkoušet jízdu už nejsou zašedlá. Nepřevedený import se před uložením převede sám a kola se vyříznou. Když něco chybí (kola, přihlášení, název), editor řekne přesně co a přepne na správnou záložku. Chyba zůstane na obrazovce, dokud ji neodklikneš.'],
      ['opravy', 'Limit velikosti uloženého modelu zvýšen na 16 MB.']
    ]
  },
  {
    v: '1.8.0', at: '2026-12-10T12:30:00+01:00', items: [
      ['nove', 'Vše se nastavuje v menu před startem. Krok 1 Trať: trasa, režim (volná jízda / závod / honička) a čas dne. Krok 2 Vozidlo: auto a barva. Krok 3 Úpravy: nastavení, světlá výška, převodovka, pohon 2H/4H/4L, uzávěrky, trakce a rozdělení momentu.'],
      ['zmeny', 'Během jízdy už nejde měnit trasu, režim, čas dne ani nastavení auta. Klávesy T, J, F, Z, B, X, [ ] místo toho ukážou, kde se to nastavuje. Panel Vozidlo má jen ovládání: řazení, ruční brzdu, světla, kameru, opravu, návrat na trať a servis.'],
      ['zmeny', 'Esc = pauza: ukáže, co právě jedeš, a nabídne Hlavní menu, Znovu od startu, grafiku a zvuk. Změny z menu se projeví po stisku Start (jízda začne znovu).']
    ]
  },
  {
    v: '1.7.2', at: '2026-12-09T20:00:00+01:00', items: [
      ['nove', 'Editor: při malování materiálu (štětec, kbelík, kapátko) bliká vybraný materiál ve své barvě. Ve vzhledu je přes něj barevná vrstva, v mapě materiálů svítí a ostatní jsou ztlumené. Štětec má barvu vybraného materiálu. Zvýraznění jde vypnout v záložce Materiály.']
    ]
  },
  {
    v: '1.7.1', at: '2026-12-09T18:20:00+01:00', items: [
      ['nove', 'Editor: admin klíč (tlačítko 🔑 vpravo nahoře). Admin může upravit a smazat jakékoli komunitní auto a nemá limit 5 aut.']
    ]
  },
  {
    v: '1.7.0', at: '2026-12-09T14:00:00+01:00', items: [
      ['nove', 'Editor modelů na www.hof-one.com/editor (odkaz „🛠 editor aut“ dole v menu). Otevřeš v něm auto ze hry, komunitní auto nebo vlastní 3D model (.fbx, .glb, .gltf, .obj, .zip – třeba z Tripo).'],
      ['nove', 'V editoru jde: otočit model a nastavit délku, smazat kusy (podstavec, stín…), vyznačit a vyříznout 4 kola, převést model do hry (zjednodušení po dílech, kola zůstanou detailní), malovat materiály štětcem a kbelíkem (lak, sklo, světla, chrom…), malovat barvy, nastavit barvu laku a jízdní vlastnosti.'],
      ['nove', 'Tlačítko „Vyzkoušet jízdu“ auto hned postaví na trať. „Uložit do hry“ ho přidá všem do nové kategorie Komunitní auta. Uložit může přihlášený hráč, nejvýš 5 aut; úprava vestavěného auta se uloží jako kopie.']
    ]
  },
  {
    v: '1.6.10', at: '2026-12-09T12:50:00+01:00', items: [
      ['auta', 'Ostrý motor: zpomalené vytáčení z 1.6.0 je pryč. Na místě se motor vytočí okamžitě a při rozjezdu na jedničku se spojka pustí z vysokých otáček (asi 70 % omezovače).'],
      ['auta', 'Jednička na plný plyn víc kopne, takže auta při rozjezdu hrabou koly. Řazení je rychlejší.']
    ]
  },
  {
    v: '1.6.9', at: '2026-12-09T12:30:00+01:00', items: [
      ['opravy', 'Ruční brzda drží jen zadní kola – i viditelně: zablokovaná zadní kola se přestanou točit a kloužou, přední se valí dál. Dřív se zadní kola při ručce dál točila, jako by nebrzdila. Platí pro všechna auta včetně AI soupeřů.']
    ]
  },
  {
    v: '1.6.8', at: '2026-12-08T21:45:00+01:00', items: [
      ['auta', 'Ronin GT-X: zadní světla přímo z modelu. Oblast světel je převedená samostatně ve vysokém detailu, takže sedí tvar jako na originálu: dlouhý červený pruh na kraji, vnitřní čočka s chromovými kroužky v tmavém pouzdře a třetí brzdové světlo nahoře. Svítí jen červené čočky.']
    ]
  },
  {
    v: '1.6.7', at: '2026-12-08T21:30:00+01:00', items: [
      ['nove', 'Hladší hrany: při středních a vysokých detailech se scéna vyhlazuje 4× MSAA (navíc k FXAA). Hrany karoserie, oken a sloupů už nejsou zubaté.'],
      ['nove', 'Světla podle modelu: dva reflektory svítí z míst, kde má auto opravdu světlomety. Svítí jen LED a čočky, tmavé pouzdro zůstává tmavé. Zadní světla mají slabou záři obrysových světel a při brzdění se rozsvítí naplno i s červeným odleskem na silnici.'],
      ['auta', 'Ronin GT-X: kola převedená znovu ve 4× vyšším detailu (42 000 trojúhelníků na kolo), takže vypadají jako na původním modelu – paprsky disků, matice, středová krytka i brzdy. Přidaná zadní světla (dřív chyběla), denní LED vpředu a chromová lišta masky už nesvítí jako světlo.'],
      ['opravy', 'Kola pojmenovaná po dílech (wheel_fl…) mají střed a velikost z celého dílu, ne z jednoho kousku pneumatiky.']
    ]
  },
  {
    v: '1.6.6', at: '2026-12-08T18:00:00+01:00', items: [
      ['opravy', 'Ronin GT-X konečně jede: přední kola si hra pletla s vnitřním podběhem karoserie, takže přední náprava „visela“ o 10 cm výš a čumák auta ležel na silnici. Teď stojí všechna 4 kola rovně, karoserie je nad zemí a auto zrychlí na 100 km/h zhruba za 3 s.'],
      ['auta', 'Tónovaná skla u všech aut – do kabiny je vidět jen málo, sklo hlavně odráží okolí. Interiér je ztmavený.'],
      ['auta', 'Lepší grafika aut: lesklejší lak s ostřejší lakovou vrstvou, v odrazech je vidět horizont (obloha nahoře, tmavší zem dole), sklíčka světel jako sklo, kovovější disky, jemný lesk pneumatik.'],
      ['opravy', 'Honička / AI soupeři: vrácení soupeře na trať po havárii zase funguje.']
    ]
  },
  {
    v: '1.6.5', at: '2026-12-08T16:00:00+01:00', items: [
      ['opravy', 'Ronin GT-X: auto „hrabalo na místě“ – zbytky pneumatik zůstaly v karoserii až u země, takže se karoserie dřela o silnici. Kola jsou teď vyříznutá celá a karoserie má světlou výšku 12 cm.']
    ]
  },
  {
    v: '1.6.4', at: '2026-12-08T15:30:00+01:00', items: [
      ['auta', 'Ronin GT-X: úplně nově převedený model – hladká karoserie (zjednodušení, které drží tvar), čistý červený lak bez skvrn z textury, správně rozpoznaná skla, karbonová střecha a spoiler, černé plasty, světla a kola.']
    ]
  },
  {
    v: '1.6.3', at: '2026-12-08T14:30:00+01:00', items: [
      ['auta', 'Nové auto Ronin GT-X: japonský supersport s pohonem všech kol, V6 3,8 l biturbo 419 kW, 1 760 kg, střely z výfuku. Model s texturou převedenou do barev, oddělená kola, rozpoznaná skla a světla.']
    ]
  },
  {
    v: '1.6.2', at: '2026-12-08T12:00:00+01:00', items: [
      ['opravy', 'Derby aréna: odstraněné stojící vraky (nepojízdná auta) – v aréně jsou jen jedoucí soupeři a pneumatiky.']
    ]
  },
  {
    v: '1.6.1', at: '2026-12-08T10:00:00+01:00', items: [
      ['nove', 'Garáž → import .OBJ: nové okno „🔍 Kontrola modelu“. Vedle sebe originál (jak jsi ho nahrál) a verze ve hře, otáčení myší, ukázka deformační sítě a zón.'],
      ['nove', 'Kontrola modelu hlídá chyby: rozměry, kola z modelu nebo generovaná, velikost kol, rozvor (obrácený předek), stabilitu fyziky, materiály (lak, sklo), chybějící .mtl, odstraněné díly a počet trojúhelníků.'],
      ['nove', 'Komprese pro hru: model se zmenší do formátu hry (soubor .txt pro složku models/) s nastavitelnou kvalitou. Ukáže velikost, počet trojúhelníků a odchylku tvaru v mm; komprimovanou verzi jde stáhnout nebo rovnou použít ve hře.'],
      ['nove', 'Zkouška nárazu zepředu, z boku a zezadu: ukáže, jak se model promačká a které zóny se poškodí. Hustotu sítě a tuhost karoserie jde změnit a model přegenerovat.']
    ]
  },
  {
    v: '1.6.0', at: '2026-12-08T10:30:00+01:00', items: [
      ['nove', 'Nové menu závodu ve třech krocích: 1 Trať › 2 Vozidlo › 3 Úpravy (tlačítka Další / Zpět, Enter = další krok). Auto se vybírá v náhledu vedle seznamu – na černém pozadí levituje a otáčí se – a na trať se dostane až po výběru.'],
      ['nove', 'Honička v nepálském průsmyku (Trať: Nepálský průsmyk → Režim: Honička): prchající Toro V8 Rally startuje ~55 m před tebou. Znič ho (motor, výbuch, utržená kola), než dojede do cíle.'],
      ['nove', 'Zvuk soupeřů: AI auta i hráči v multiplayeru mají vlastní zvuk motoru podle svého auta – hlasitost podle vzdálenosti, stereo podle strany (3 nejbližší).'],
      ['nove', 'Panel Poškození (O): schéma auta rozdělené na díly – nárazníky, kapota, blatníky, dveře, střecha, kufr, spodek, kola a motor – každý díl barevně podle poškození, shora i z boku. Hořící motor je vyznačený.'],
      ['nove', 'Multiplayer – rychlejší schvalování mapy: vstup do session = souhlas s mapou, souhlas platí i pro další závody na stejné mapě, volba „souhlasit s každou mapou automaticky“ a hostitel může spustit i bez souhlasu ostatních (kdo nesouhlasil, je divák).'],
      ['auta', 'Hypercar V12: nový výchozí lak (tmavě červená metalíza), lesklý karbon, titanové koncovky výfuku, saténové lišty. Totéž zlepšení materiálů platí pro všechna auta, jejichž model materiály takhle pojmenovává.'],
      ['auta', 'Servisní vůz: každý materiál má vlastní povrch – lak s lakovou vrstvou, lesklá bílá kabina, průhledná skla, kovové disky, svítící světla.'],
      ['opravy', 'Motor se při vytáčení na místě (neutrál, rozjezd) přetáčí o polovinu pomaleji.']
    ]
  },
  {
    v: '1.5.9', at: '2026-12-08T09:00:00+01:00', items: [
      ['nove', 'Nový multiplayerový režim Scrapmatch (Multiplayer → režim „Scrapmatch“): závod na okruhu, rally, Hillclimbu nebo v Nepálu, ve kterém můžeš soupeře i vyřadit. Kdo vyřadí všechny soupeře, vyhrál hned. Jinak vyhrává ten, kdo dojede první.'],
      ['nove', 'Scrapmatch: auto je vyřazené, když má zničený motor (i výbuch) nebo utržená dvě kola. Hra ukáže, kdo koho vyřadil. Opravovat se ve Scrapmatchi nedá.'],
      ['auta', 'Derby aréna: AI soupeři jezdí jen s rally auty (Strada R5, Rallye Special RX, Toro V8 Rally, Vlk R5) na trial pneu.']
    ]
  },
  {
    v: '1.5.8', at: '2026-12-08T08:00:00+01:00', items: [
      ['nove', 'Multiplayer: poškození soupeřů je vidět – pomačkané auto soupeře vidíš pomačkané i ty (tvar karoserie a ztmavlé plechy se přenášejí 2× za sekundu). Po opravě se auto u všech srovná.'],
      ['nove', 'Multiplayer: náraz rozbije auto na obou obrazovkách. Když do soupeře narazíš a jeho hra náraz kvůli zpoždění sítě nezachytila, dostane ho dodatečně – odhodí ho a promáčkne se mu karoserie.'],
      ['nove', 'Multiplayer: hořící motor soupeře je vidět (oheň a kouř) a jeho výbuch taky.'],
      ['opravy', 'Multiplayer: když od soupeře chvíli nepřijdou data (výpadek sítě), nenarazíš do jeho „zamrzlého“ auta a nezasekneš se o něj.']
    ]
  },
  {
    v: '1.5.7', at: '2026-12-07T23:00:00+01:00', items: [
      ['web', 'Chat se archivuje natrvalo: každá zpráva se uloží navždy a dřív se po aktualizaci serveru ztrácel – to už se neděje.'],
      ['web', 'U každé nové zprávy v chatu je vidět verze hry, ve které byla napsaná.'],
      ['web', 'Archiv chatu (tlačítko Archiv u chatu): všechny zprávy od začátku, seskupené podle verzí hry jako v „Co je nového“.'],
      ['opravy', 'Oprava: do chatu šlo poslat prázdnou zprávu.']
    ]
  },
  {
    v: '1.5.6', at: '2026-12-07T22:40:00+01:00', items: [
      ['opravy', 'Oprava: po opravě (servis, oprava v závodě, nový start) mohlo auto vyletět do vzduchu a rozpadnout se. Auto se teď staví podle terénu pod všemi čtyřmi koly a nikdy ne pod zem.']
    ]
  },
  {
    v: '1.5.5', at: '2026-12-07T21:30:00+01:00', items: [
      ['nove', 'Mechanik ze servisu má obličej: oči s panenkami (mrká), obočí a úsměv.'],
      ['nove', 'Mechanik se hýbe plynuleji: krok odpovídá rychlosti chůze, při chůzi se lehce pohupuje a naklání, plynule se otáčí, při práci se sehne k autu a pracuje rukama bez cukání, mezi chůzí a prací přechází hladce.']
    ]
  },
  {
    v: '1.5.4', at: '2026-12-07T21:15:00+01:00', items: [
      ['auta', 'Rally auta (Strada R5, Rallye Special RX, Vlk R5, Toro V8 Rally): v menu Trasa a auto je nový řádek Světlá výška se třemi možnostmi – Nízká, Střední, Vysoká. Volba se pamatuje.'],
      ['auta', 'Rally auta jezdí ve výchozím stavu na trial pneu (hluboký vzorek) – v nastavení Silnice i Terén. Slicky dává jen nastavení Závod.']
    ]
  },
  {
    v: '1.5.3', at: '2026-12-07T19:20:00+01:00', items: [
      ['nove', 'Multiplayer: odstoupení ze závodu tě vrátí rovnou do hlavního menu. Odstoupit jde v panelu Multiplayer („Odstoupit ze závodu → hlavní menu“) nebo v hlavním menu (Esc → „Odstoupit ze závodu“). Počítá se jako nedokončený závod, ostatní jedou dál a tvoje auto jim z trati zmizí.']
    ]
  },
  {
    v: '1.5.2', at: '2026-12-07T16:40:00+01:00', items: [
      ['nove', 'Hořící motor po 18 sekundách vybouchne: ohnivá koule, jiskry, černý kouř, záblesk a rána. Auto nadskočí, motorový prostor je zničený a motor už nenaskočí. Na obrazovce běží odpočet do výbuchu – stihneš-li auto opravit (Enter), výbuchu zabráníš.'],
      ['nove', 'Vybuchnout můžou i hořící AI soupeři (třeba v Derby aréně).']
    ]
  },
  {
    v: '1.5.1', at: '2026-12-07T16:10:00+01:00', items: [
      ['nove', 'Střely z výfuku teď vydávají záblesk světla: oranžový odlesk na karoserii, silnici a okolí. Ve dne decentní, v noci a za soumraku výrazný.']
    ]
  },
  {
    v: '1.5.0', at: '2026-12-04T00:40:00+01:00', items: [
      ['nove', 'Session má vždy jednu konkrétní mapu: všichni hráči v ní jsou automaticky na stejné trati a jinou mapu zvolit nejde.'],
      ['nove', 'Mapu musí předem odsouhlasit všichni hráči („Souhlasím s mapou“). Když hostitel mapu nebo režim změní, souhlasí se znovu. Bez souhlasu všech nejde jízdu spustit.'],
      ['nove', 'Společná volná jízda (bez kol a měření, s kolizemi) – jen na Hillclimbu. Dá se k ní přidat i během jízdy, oprava auta je tu kdykoli.'],
      ['nove', 'Chat na hlavní stránce: přihlášení hráči si můžou psát, ukazuje se posledních 100 zpráv.'],
      ['nove', 'Panel Poškození je ve výchozím stavu skrytý – zobrazíš ho klávesou O (na mobilu tlačítkem Poškození v menu).'],
      ['opravy', 'Oprava: v session se mohlo stát, že jeden hráč viděl na mapě oba a druhý jen sebe.']
    ]
  },
  {
    v: '1.4.0', at: '2026-12-04T00:30:00+01:00', items: [
      ['nove', 'Multiplayer závod: na trati jsou max 4 hráči a soupeři jsou normální auta (jejich model, kit a barva) s kolizemi – srážky poškozují auta jako ve skutečnosti.'],
      ['nove', 'Startovní rošt: v závodě stojíte vedle sebe ve dvojicích, na Hillclimbu za sebou.'],
      ['nove', 'Oprava v závodě jen 1× za závod (Enter, tlačítko Oprava nebo H): místo servisní dodávky auto 5 sekund stojí na místě, pak je jako nové. Soupeři u tebe uvidí „🔧 oprava“.'],
      ['opravy', 'Polohy soupeřů jdou přea rychlejší spojení (WebSocket, 20× za sekundu) s předpovědí pohybu, takže auta jezdí plynule.'],
      ['opravy', 'Výkon: vzdálená auta soupeřů se kreslí zjednodušeně, při poklesu FPS hra nejdřív vypne bloom a zjednoduší stíny a až pak snižuje rozlišení, fyzika se při pomalém snímku nezahlcuje, bez zbytečného vyhlazování navíc.']
    ]
  },
  {
    v: '1.3.0', at: '2026-12-03T23:45:00+01:00', items: [
      ['nove', 'Servis: tlačítko / klávesa H přivolá dodávku s mechanikem, který auto opraví přímo na místě (v závodě +25 s k času). Servisní kamion i mechanik jsou 3D modely.'],
      ['trate', 'Nepálský průsmyk – nový trial: 1,4 km a +95 m převýšení, vesnice s výmoly, serpentiny se schody, rozbitý most s 11m dírou, brod, sníh a led.'],
      ['trate', 'Derby aréna: až 5 AI soupeřů v kruhové aréně, přežije poslední.'],
      ['nove', 'AI soupeř v závodním režimu (okruh, rally, hillclimb) – jede stejným autem jako ty a dá se mu vybrat vůz.'],
      ['auta', 'Nová auta: Toro V8 a Toro V8 Rally, Vlk R5 Rally, Kestrel K1, Hypercar V12 (boční výfuky s plameny) a Custom Sports Car. Hypercar i servisní Unimog mají nové, čistší 3D modely.'],
      ['nove', 'Příjemnější jízda: řazení na plný plyn, přírodní stromy, stopy kol na prachu, štěrku a sněhu, silnější brzdy rally aut.']
    ]
  },
  {
    v: '1.2.0', at: '2026-12-03T23:30:00+01:00', items: [
      ['nove', 'Multiplayer: závodní session až pro 20 hráčů. Hostitel vybere trať a počet kol, všichni startují ve stejný okamžik a na konci je tabulka výsledků.'],
      ['nove', 'Přátelé: přidej kamaráda podle přezdívky, uvidíš, jestli je online a ve které session jezdí.'],
      ['nove', 'Pozvánky do závodu: pozvi přátele do své session, pozvánka jim naskočí i po přihlášení.'],
      ['nove', 'Veřejné session najdeš v seznamu, do soukromé se dostanou jen pozvaní a přátelé hostitele.'],
      ['nove', 'Během závodu vidíš průběžné pořadí; soupeři jezdí jako průhlední duchové bez kolizí. Neplatné kolo (zkratka) = +30 s.']
    ]
  },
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
