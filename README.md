# Kungsholmen

Ett gulligt litet promenadspel på Kungsholmen i Stockholm, byggt i webbläsaren med three.js. Hela ön är byggd från öppna data (OpenStreetMap, Copernicus höjddata, SL:s tidtabeller) och går att gå, cykla, åka Voi, buss och taxi i.

**Kungsholmen-rundan** är ett festspel: ta dig igenom Lasses år på Kungsholmen så snabbt som möjligt, från porten på Kungsklippan 14 till S:t Eriksbron och Vasastan.

## Kör lokalt

```
cd site
python3 -m http.server 8000
```

Öppna http://localhost:8000. Sidan behöver en lokal server, den går inte att öppna som fil.

## Mappar

- `site/` spelet: `index.html`, `css/app.css`, `js/` (moduler: `world.js` staden, `missions.js` rundan och menyerna, `characters.js` gubbarna, `music.js` musiken), `assets/`, och färdiga datafiler (`kungsholmen.json`, `buses.json`, `missions.json`).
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
