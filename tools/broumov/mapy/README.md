# Silnice Broumova podle Mapy.cz (1.20.0)

Podklad: 7 snímků Mapy.cz z telefonu (Spořilov, sever, Poříčí, Velká Ves, jihozápad, pole na severovýchodě).

1. `src/reg2.py`, `src/reg3.py`: registrace snímků. Snímky se přes SIFT napojí na mozaiku a navzájem mezi sebou, pak se vyrovnají metodou nejmenších čtverců i s měřítkem. Zbytková chyba je zhruba 1 m.
2. `src/comp.py`, `src/mask.py`: složení snímků do jednoho podkladu (0,659 m/px). Pak maska silnic: bílá a žlutá výplň a popisky ulic, z masky vyřazené ovládací prvky a názvy míst.
3. `src/graph.py`, `src/clean.py`, `src/fin.py`: skelet a graf silnic. Úprava grafu: výběžky, bubliny a mezery. Ruční zásahy jsou v `src/edits.json`:
   - `drop`, `jn`, `nodrop`: vyřazené oblasti, sjednocené křižovatky a místa, kam se nemají přidávat nové úseky,
   - `add`, `conn`: doplněné úseky a spojky,
   - `cls1`: oblasti, kde jde o silnici 1. třídy,
   - `rmold`: staré úseky k odstranění,
   - `notrack`: oblasti bez polních cest,
   - `st`: názvy ulic.
4. `src/tf.py`: převod z rámce podkladu do herních souřadnic. Převodní pole (afinní, měřítko 0,9963, plus místní oprava) je spočtené tak, aby půdorysy budov na Mapy.cz seděly na domy ve hře.
5. `src/hybrid.py`, `src/final.py` → `roads_final.json`:
   - staré silnice, které se se skutečností shodují, zůstávají (`k` = index silnice v mapě 1.19.0),
   - smyšlené a neshodné úseky jsou pryč,
   - chybějící úseky z Mapy.cz přibyly a jsou napojené na starou síť.
6. `src/houses.py` → `houses_new.json`: půdorysy budov v nových částech města (mimo starý výřez a mimo místa ze hry).
7. `src/tracks.py`, `src/farm.py` → `farm_clip.json`: polní cesty, tedy přerušované čáry z Mapy.cz. Staré rovné polňačky zůstaly jen mimo pokrytí snímky a mimo zástavbu.
8. `../roads_mapy.js` sestaví mapu:
   - silnice podle `roads_final.json`, napojení konců, prodloužení k okraji terénu,
   - domy a polňačky,
   - výškový profil (MB.build).

Spuštění nad mapou 1.19.0 (skript odmítne mapu, která už je přestavěná):

```
git show 8c7feb0:maps/broumov.json > /tmp/b119.json
node tools/broumov/roads_mapy.js /tmp/b119.json maps/broumov.json
```
