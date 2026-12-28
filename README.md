# Kungsholmen

Ett realistiskt promenadspel på Kungsholmen i Stockholm, byggt i webbläsaren med three.js. Hela ön är byggd från öppna data (OpenStreetMap, Copernicus höjddata, SL:s tidtabeller) och går att gå, cykla, åka Voi, buss och taxi i.

**Kungsholmen-rundan** är ett festspel: ta dig igenom Lasses år på Kungsholmen så snabbt som möjligt, från porten på Kungsklippan 14 till S:t Eriksbron och Vasastan.

## Kör lokalt

```
cd site
python3 -m http.server 8000
```

Öppna http://localhost:8000. Sidan behöver en lokal server, den går inte att öppna som fil.

## Mappar

- `site/` spelet: `index.html`, `css/app.css`, `js/` (moduler: `world.js` staden, `missions.js` rundan och menyerna, `look.js` ytor och fönster, `people.js` och `crowd.js` människorna, `cars.js` fordon och båtar, `trees.js` grönska, `far.js` staden på andra sidan vattnet, `post.js` ljus och bildbehandling, `perf.js` prestanda, `music.js` musiken), `assets/`, och färdiga datafiler (`kungsholmen.json`, `buses.json`, `missions.json`).
- `pipeline/` Python-skript som bygger datafilerna:
  - `prep.py` OSM-export + punkter + höjddata till `site/kungsholmen.json`
  - `prep_gtfs.py` SL GTFS till `site/buses.json`
  - `prep_missions.py` uppdragens platser till `site/missions.json`
- `data/raw/` OSM-exporter (Overpass), `data/dem/` höjddata för ön.
- `test/` webbläsartester (Playwright). `playthrough.py` spelar hela rundan automatiskt och avslutar med kod 0 om den går i mål.

## Bygga om data

```
python3 -I pipeline/prep.py data/raw/export.geojson site/kungsholmen.json
python3 -I pipeline/prep_missions.py
```

GTFS-filerna från Trafiklab checkas inte in (stora). Lägg dem i `data/gtfs/` och peka ut dem i en json enligt `prep_gtfs.py`.

Se `ATTRIBUTION.md` för källor och licenser.

## Höjddata från Lantmäteriet

Marken, husens höjder och tak, träden och Essingeledens viadukter kommer från Lantmäteriets öppna data (CC0):
Markhöjdmodell Nedladdning, grid 1+ och Laserdata Nedladdning, skog (skanning 2021). Rådata ligger inte i repot
(för stort). Lägg .tif- och .laz-filerna i en mapp och kör i tur och ordning:

1. `pipeline/lm/rasterize.py` laserpunkter och höjdmodell till 1 m-raster
2. `pipeline/lm/heights.py` markhöjder för spelet (4 m-rutnät)
3. `pipeline/lm/trees.py` träd med höjd och kronradie
4. `pipeline/prep.py` bygger `site/kungsholmen.json` och använder resultaten ovan (husens höjder via `lm/buildings.py`)

## Nivåer, broar och landmärken (dec 2026)
- `pipeline/nivaer/` bygger marken i 1 m (`ground.json`), broar och tunnel (`decks.json`), räcken och murar (`rails.json`) och rättar trottoarkanterna. Kör `prep_kerb.py`, `prep_fine.py`, `prep_decks.py`, `prep_rails.py`. Saknas `/tmp/hfin.npy` körs `prep_fine.py` först. `base.json` är den orörda kartan.
- `pipeline/far/prep_far.py` bygger staden på andra sidan vattnet från OSM-konturer och laserhöjder (`far.json`).
- `site/js/decks.js` broarna, `site/js/bike.js` cykeln och simningen, `site/js/places/` handbyggda platser. `pipeline/viewer/view.py` visar en plats för sig.
- `test/playthrough.py [site]` spelar hela rundan och slutar med `finished True`.
- Vägbanan ligger en kantsten (15 cm) under trottoaren: `gAt` i `world.js` läser asfaltskartan `AS`, och marken ritas i två lager.
- `pipeline/far/prep_klara.py` ger Klarastrandsleden och spåren (`klara.json`), körs före `prep_far.py`. `pipeline/nivaer/prep_gmask.py` rätar ut gräskanterna.
- `pipeline/nivaer/gatuplan.py` (anropas av `prep_kerb.py`) är gatornas uppdelning: Norr Mälarstrand uppmätt sektion för sektion, resten från OSM-taggar. Ritas av `site/js/places/gatuplan.js`.
- `pipeline/folk/prep_masks.py` gör hår- och hudmaskerna till karaktärsvalet (`masks.png`, `mix.json`), `look.py thumbs` gör miniatyrerna (`choices.jpg`).
- `site/js/places/`: `tunnelbana.js` (uppgångar och garage), `klarastrand.js` (led, spår, tåg), `gatan.js` (skåp, korgar, skyltar).
- Sista stegen, i ordning efter `prep_rails.py`: `husen.py` (klipper ut handbyggda hus), `fasader.py` (färger och detaljer från Street View), `pipeline/tbana/prep_tbana.py`, `pipeline/gardar/prep_gardar.py`, `dump_cars.py` och `filer.py` (körfält, trottoarer och övergångar mätta mot kantsten och parkerade bilar).
- `site/js/places/`: `nmsfem.js` (Norr Mälarstrand 52-60), `thorildsplan.js` (tunnelbanan i dagen), `gardar.js` (innergårdar), `vader.js` (snövallar, regn). `site/js/birds.js` fåglarna. `pipeline/folk/plats.py` visar en platsmodul för sig, snabbt.
