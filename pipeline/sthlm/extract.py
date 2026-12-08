"""Cut Stockholms stad's Trafikkontoret open data (GeoPackage, SWEREF99 18 00) down to Kungsholmen, in game coordinates.
usage: python3 sthlm/extract.py <folder with the .gpkg files>"""
import sys, os, json, math, glob, sqlite3
import numpy as np
from shapely import wkb, transform as stf
from shapely.geometry import box, mapping
from pyproj import Transformer
HERE = os.path.dirname(os.path.abspath(__file__))
D = json.load(open(os.path.join(HERE, '..', 'site', 'kungsholmen.json')))
LON0, LAT0 = D['origin']; KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
T = Transformer.from_crs('EPSG:3011', 'EPSG:4326', always_xy=True)
def to_game(a):
    lon, lat = T.transform(a[:, 0], a[:, 1]); return np.c_[(np.asarray(lon) - LON0) * KX, (np.asarray(lat) - LAT0) * KY]
BOX = box(150700, 6578100, 154200, 6580600)  # Kungsholmen with a margin, SWEREF99 18 00
def rows(path):
    c = sqlite3.connect(f'file:{path}?mode=ro', uri=True)
    t = c.execute('select table_name from gpkg_contents').fetchone()[0]
    gc = c.execute('select column_name from gpkg_geometry_columns').fetchone()[0]
    cols = [r[1] for r in c.execute(f'pragma table_info("{t}")') if r[1] != gc]
    for r in c.execute(f'select "{gc}",' + ','.join(f'"{x}"' for x in cols) + f' from "{t}"'):
        g = r[0]
        if g is None: continue
        et = (g[3] >> 1) & 7; hl = 8 + {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[et]
        try: geom = wkb.loads(bytes(g[hl:]))
        except Exception: continue
        yield geom, dict(zip(cols, r[1:]))
KEEP = {'LTFR_P_TILLATEN_GEOM': ('VEHICLE', 'VF_PLATS_TYP', 'VF_METER', 'VF_PLATSER', 'STREET_NAME'), 'LTFR_P_FORBUD_GEOM': ('VEHICLE', 'STREET_NAME'),
        'gangnat': ('gatunamn', 'nattyp'), 'cykelnat': ('gatunamn', 'nattyp'), 'vagnat': ('gatunamn', 'nattyp', 'vaghallartyp'),
        'cykelparkering': ('typ', 'antal_platser', 'antal_meter'), 'belysningsmontage': ('omgivning', 'stadie', 'placering')}
src = sys.argv[1]
for path in sorted(glob.glob(os.path.join(src, '*.gpkg'))):
    name = next((k for k in KEEP if k in os.path.basename(path)), None)
    if not name: continue
    out = []
    for g, a in rows(path):
        if not g.intersects(BOX): continue
        gg = stf(g, to_game)
        out.append({'g': mapping(gg), **{k: a.get(k) for k in KEEP[name]}})
    json.dump(out, open(os.path.join(HERE, name + '.json'), 'w'))
    print(name, len(out))
