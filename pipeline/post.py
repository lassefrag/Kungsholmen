"""Run after prep.py and before sv/recolour.py: building sites, the new Lindhagen/Hornsberg blocks, roof colours from the aerial photo, corner towers and shop vaults."""
import json, glob, sys, colorsys, numpy as np
from collections import defaultdict
from shapely.geometry import Polygon, Point, shape
from shapely.prepared import prep as sprep
sys.path.insert(0, '/home/claude/kgame/lm'); from geo import game_to_sweref
P = '/home/claude/kgame/site/kungsholmen.json'; d = json.load(open(P)); B = d['buildings']
LA, LO = 59.33234180366461, 18.02247780964638; KX, KY = 56853.5, 110574
xy = lambda c: ((c[0] - LO) * KX, (c[1] - LA) * KY)
poly = lambda f: Polygon([(f[i] / 10, f[i + 1] / 10) for i in range(0, len(f), 2)])
# --- building sites
sites = []
for f in json.load(open('/home/claude/kungsholmen/data/raw/export.geojson'))['features']:
    q = f['properties']; g = f['geometry']
    if g['type'] not in ('Polygon', 'MultiPolygon') or q.get('landuse') not in ('brownfield', 'construction'): continue
    for pg in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
        s = Polygon([xy(c) for c in pg[0]]).buffer(0)
        if s.geom_type != 'Polygon' or s.area < 1500: continue
        sites.append((s, 'frame' if q.get('construction') else 'gravel', q.get('name')))
road = [(Polygon([(0, 0), (1, 0), (0, 1)]), 0)][:0]
from shapely.geometry import LineString
from shapely.ops import unary_union
out = []
for s, k, nm in sites:
    rd = unary_union([LineString([(r['p'][i] / 10, r['p'][i + 1] / 10) for i in range(0, len(r['p']), 2)]).buffer(r['w'] / 2 + 2.6, cap_style=2) for r in d['roads'] if r['k'] == 0 and len(r['p']) >= 4 and Point(r['p'][0] / 10, r['p'][1] / 10).distance(s) < 400] + [LineString([(m['p'][i] / 10, m['p'][i + 1] / 10) for i in range(0, len(m['p']), 2)]).buffer(m['w'] / 2 + 1) for m in d['mways']] + [poly(b['p']).buffer(1.5) for b in B if len(b['p']) >= 6 and Point(b['p'][0] / 10, b['p'][1] / 10).distance(s) < 200])
    t = s.buffer(-1).difference(rd)
    if t.geom_type != 'Polygon': t = max(t.geoms, key=lambda g: g.area)
    t = t.buffer(-1.5).buffer(1.5).simplify(.6)
    if t.is_empty or t.area < 1200 or t.geom_type != 'Polygon': continue
    fr = t.buffer(-7).simplify(1) if k == 'frame' else None
    if fr is not None and (fr.is_empty or fr.geom_type != 'Polygon'): fr = None if fr.is_empty else max(fr.geoms, key=lambda g: g.area)
    o = {'p': [round(v * 10) for c in t.exterior.coords[:-1] for v in c], 'k': k}
    if fr is not None: o['f'] = [round(v * 10) for c in fr.exterior.coords[:-1] for v in c]
    out.append(o); print('site', nm, k, round(t.area))
d['sites'] = out
SP = [sprep(poly(o['p'])) for o in out]
T = d['trees']; Z = d.get('tsz') or []; keep = [i for i in range(len(T) // 2) if not any(s.contains(Point(T[i * 2] / 10, T[i * 2 + 1] / 10)) for s in SP)]
print('trees', len(T) // 2, '->', len(keep), 'sizes', len(Z) // 2)
d['trees'] = [v for i in keep for v in T[i * 2:i * 2 + 2]]
if Z: d['tsz'] = [v for i in keep if i * 2 < len(Z) for v in Z[i * 2:i * 2 + 2]]
# --- roof colours from the aerial photo
M = np.load('/home/claude/kgame/ortho/mosaic.npy', mmap_mode='r'); E0, N1, PX = 670000, 6582500, 2500 / 7813
def roof(pg):
    q = pg.buffer(-2); q = pg if q.is_empty else q; pr = sprep(q); x0, y0, x1, y1 = q.bounds; st = max(.6, ((x1 - x0) * (y1 - y0) / 500) ** .5)
    pts = [(x, y) for x in np.arange(x0, x1, st) for y in np.arange(y0, y1, st) if pr.contains(Point(x, y))]
    if len(pts) < 12: return None
    e, n = game_to_sweref(np.array([p[0] for p in pts]), np.array([p[1] for p in pts])); c = ((np.asarray(e) - E0) / PX).astype(int); r = ((N1 - np.asarray(n)) / PX).astype(int)
    ok = (c >= 0) & (c < M.shape[1]) & (r >= 0) & (r < M.shape[0])
    if ok.sum() < 12: return None
    px = np.asarray(M[r[ok], c[ok]]).astype(float); L = px.sum(1); px = px[(L >= np.percentile(L, 45)) & (L <= np.percentile(L, 92))]; m = np.median(px, 0) / 255
    h, l, s = colorsys.rgb_to_hls(*m); s = min(.55, s * 1.25); l = min(.74, max(.24, l * .95 + .03)); return '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in colorsys.hls_to_rgb(h, l, s))
n = 0
for b in B:
    if b.get('rc') or b.get('lm') or b['h'] < 5 or len(b['p']) < 6: continue
    c = roof(poly(b['p']))
    if c: b['rc'] = c; b['rcs'] = 1; n += 1
print('roof colours from the photo', n)
# --- the blocks built since 2005 around Lindhagensplan and Hornsberg: flat roofs, plain walls, varied tall windows, glass balconies
RES = ['#f2efe8', '#e9e2d4', '#dccdb2', '#cdb693', '#c98d63', '#b2573f', '#8d4b3b', '#e4e6e4', '#a9a39a', '#ecd7a6', '#6d6a66', '#d9b08c']; OFF = ['#eceae4', '#cfd3d3', '#bda98f', '#8a9196', '#a76a50', '#dcd3c2', '#6a7075']
m = 0
for i, b in enumerate(B):
    if b.get('lm') or b.get('svc') or b['h'] < 11.5 or b['h'] > 40: continue
    c = poly(b['p']).centroid
    if not (c.x < -395 and c.y > 330) or b['st'] in (3, 4): continue
    s = (b['s'] * 2654435761 % 2 ** 32) / 2 ** 32; s2 = (b['s'] * 40503 % 65536) / 65536; b['mod'] = 1; b['rs'] = 'flat'; b.pop('rr', None); m += 1
    if b.get('k') == 1: b['st'] = 2; b['up'] = 'grid' if s < .62 else 'office'; b['c'] = b.get('c') if str(b.get('c', '')).startswith('#') else OFF[int(s2 * len(OFF))]
    else:
        b['st'] = 2; b['up'] = 'modA' if s < .5 else 'modB'; b['c'] = b.get('c') if str(b.get('c', '')).startswith('#') else RES[int(s2 * len(RES))]
        if b['c'] in ('#b2573f', '#8d4b3b', '#c98d63'): b['mt'] = 'brick'
        b.update({'bal': 1, 'bt': 'glass', 'bw': 'some', 'bf': 'all', 'bc': '#c9d6da'}); b['pl'] = 1; b['pc'] = '#8e8f90'
    b['svc'] = 2
print('new blocks', m)
# --- corner towers and vaulted shop fronts from the Street View descriptions
R = defaultdict(list)
for f in glob.glob('/home/claude/kgame/sv/desc_*.json'):
    for r in json.load(open(f)):
        if r.get('confidence') != 'low': R[r['building']].append(r)
CT = {115: ('dome', '#6a6e70'), 23: ('dome', '#6f9f8c'), 639: ('flat', None), 796: ('spire', '#3b3a3c'), 930: ('dome', '#6f9f8c'), 1025: ('flat', None), 1114: ('flat', None)}
v = 0
for i, rs in R.items():
    b = B[i]; a = sum(1 for r in rs if r.get('arched_windows') in ('ground floor', 'many') and r['ground_floor'] in ('shops', 'mixed'))
    if a and a * 2 >= len(rs): b['arc'] = 1; v += 1
    # modern houses that got ribbon windows although people live there
    if any(r['style'] == '1975+ modern' for r in rs) and b.get('up') == 'office' and b.get('k') != 1 and b['h'] < 36: b['up'] = 'modA' if i % 2 else 'modB'
for i, (k, c) in CT.items():
    if not B[i].get('lm'): B[i]['ct'] = k; c and B[i].update({'ctc': c})
print('vaulted shops', v, 'corner towers', len(CT))
# --- street lamps where the city's register has none: masts along the kerb, alternating sides
import math
from shapely.strtree import STRtree
g = defaultdict(list); add = []
def put(x, y): g[(int(x // 40), int(y // 40))].append((x, y))
for l in d['lamps']: put(l[0], l[1])
near = lambda x, y, r: any(math.hypot(a - x, b - y) < r for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in g[(int(x // 40) + i, int(y // 40) + j)])
cars = [(LineString([(r['p'][i] / 10, r['p'][i + 1] / 10) for i in range(0, len(r['p']), 2)]), r['w']) for r in d['roads'] if r['k'] == 0 and len(r['p']) >= 4]
ct = STRtree([c.buffer(w / 2 + .35, cap_style=2) for c, w in cars]); bt = STRtree([poly(b['p']).buffer(.6) for b in B if len(b['p']) >= 6]); isl = d['island']; isl = isl[0] if isinstance(isl, list) and isinstance(isl[0], dict) else isl
land = poly(isl['p'] if isinstance(isl, dict) else isl).buffer(-4); side = 1
for (ln, w), r in zip(cars, [r for r in d['roads'] if r['k'] == 0 and len(r['p']) >= 4]):
    if r.get('b') or ln.length < 14: continue
    t = 8
    while t < ln.length - 5:
        a, b2 = ln.interpolate(t), ln.interpolate(min(ln.length, t + 1)); t += 3; dx, dy = b2.x - a.x, b2.y - a.y; L_ = math.hypot(dx, dy) or 1
        if near(a.x, a.y, 25): continue
        for sg in (side, -side):
            x, y = a.x - dy / L_ * sg * (w / 2 + .8), a.y + dx / L_ * sg * (w / 2 + .8); q = Point(x, y)
            if not land.contains(q) or len(ct.query(q, 'within')) or len(bt.query(q, 'within')): continue
            put(x, y); add.append([round(x, 1), round(y, 1), 1]); side = -side; t += 22; break
d['lamps'] += add; print('lamps added', len(add))
json.dump(d, open(P, 'w'), ensure_ascii=False, separators=(',', ':'))
