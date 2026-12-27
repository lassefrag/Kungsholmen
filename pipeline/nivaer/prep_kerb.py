"""Kerbs where they really are: the carriageway stops short of the bike racks and street trees, and there is no asphalt on the ground under bridges.
base.json -> site/kungsholmen.json"""
import json, numpy as np, math
from collections import defaultdict
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, MultiLineString
from shapely.ops import unary_union, linemerge
from shapely.strtree import STRtree
D = json.load(open('base.json')); P = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
# what the hand-built places replace
c_ = lambda p: (sum(p[::2]) / len(p[::2]) / 10, sum(p[1::2]) / len(p[1::2]) / 10)
D['buildings'] = [b for b in D['buildings'] if math.dist(c_(b['p']), (273, -413)) > 6]; D['seating'] = [q for q in D['seating'] if math.dist(q[:2], (273.7, -413)) > 14]
D['doors'] = [q for q in D['doors'] if not (255 < q[0] < 292 and -430 < q[1] < -396)]
BAD = [(1919.6, -594, 2.5), (1905.6, -549.6, 2.5), (1914, -559, 6), (1915.9, -544, 2.5), (1919.6, -549, 2.5), (999, -369, 3), (246, -399, 3)]
def _ok(x, y): return not any(math.dist((x, y), b[:2]) < b[2] for b in BAD) and not (258 < x < 290 and -428 < y < -396) and not (1830 < x < 1890 and -575 < y < -512) and not (1822 < x < 1905 and -616 < y < -578)
t, z = [], []
for i in range(0, len(D['trees']), 2):
    if _ok(D['trees'][i] / 10, D['trees'][i + 1] / 10): t += D['trees'][i:i + 2]; z += D['tsz'][i:i + 2]
D['trees'], D['tsz'] = t, z; D['benches'] = [b for b in D['benches'] if not (1770 < b[0] / 10 < 1925 and -620 < b[1] / 10 < -572)]
A = unary_union([Polygon(P(a['p']), [P(o) for o in a['o']]).buffer(0) for a in D['asph']]); A0 = A
R = [(LineString(P(r['p'])), r) for r in D['roads'] if r['k'] == 0 and len(r['p']) >= 4]; T = STRtree([l for l, _ in R]); nm = D['names']
def side(l, x, y):
    s = l.project(Point(x, y)); a, b = l.interpolate(max(0, s - .5)), l.interpolate(min(l.length, s + .5)); return 1 if (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) > 0 else -1
hit = defaultdict(list); from shapely.prepared import prep; AB = prep(A.buffer(1))
for x, y, m in [(b[0], b[1], 1.5) for b in D['bikes']] + [(D['trees'][i] / 10, D['trees'][i + 1] / 10, 1.) for i in range(0, len(D['trees']), 2)]:
    p = Point(x, y)
    if not AB.contains(p): continue
    i = int(T.nearest(p)); l, r = R[i]; s = l.project(p)
    if 3 < s < l.length - 3 and not r.get('b'): hit[(i, side(l, x, y))].append(max(0, l.distance(p) - m))
cut = []; n = 0
for (i, sd), v in hit.items():
    l, r = R[i]; w = r['w'] / 2; low = max(2.9, r.get('w0', r['w']) / 2 if r.get('ow') else r.get('w0', r['w']) / 2); o = max(low, float(np.percentile(v, 20)))
    if o > w - .5: continue
    if len(v) < 2 and l.length > 45: continue
    st = l.buffer(sd * (w + 5), single_sided=True).difference(l.buffer(o, cap_style=2)) if l.length > 20 else Polygon()
    keep = unary_union([R[j][0].buffer(max(2.9, R[j][1].get('w0', R[j][1]['w']) / 2) + 1.5, cap_style=1 if R[j][1]['n'] != r['n'] else 2) for j in T.query(l.buffer(18)) if j != i]); st = st.difference(keep)
    if not st.is_empty: cut.append(st); n += 1
cut = unary_union(cut); A = A.difference(cut); print('kerbs moved out along', n, 'stretches,', round(cut.intersection(A0).area), 'm2 of pavement won back')
# bridges carry their own roadway
import sys; dk = json.load(open('../site/decks.json')); F = np.load('/tmp/hfin.npy'); H = D['heights']; g = lambda x, y: float(F[min(F.shape[0] - 1, max(0, int(round(y - H['y0'])))), min(F.shape[1] - 1, max(0, int(round(x - H['x0']))))])
under = []
for d in dk:
    if d['t'] == 'tunnel': continue
    q = [p for p in d['p'] if p[2] - g(p[0], p[1]) > 1.2]
    if len(q) > 1: under.append(LineString([p[:2] for p in q]).buffer(d['w'] / 2 + 1.5, cap_style=2))
under = unary_union(under); below = unary_union([l.buffer(r['w'] / 2, cap_style=2) for l, r in R if not r.get('b')]); A = A.difference(under.difference(below))
A = A.buffer(1.4, join_style=1).buffer(-2.8, join_style=1).buffer(1.4, join_style=1).intersection(A0); polys = [q for q in (A.geoms if isinstance(A, MultiPolygon) else [A]) if q.area > 20]
ri = lambda cs: [int(round(v * 10)) for xy in list(cs)[:-1] for v in xy]
TM = Polygon([(106, -56), (124, -56), (124, -45), (106, -45)]) # the tunnel mouth: no traffic island hanging in it
D['asph'] = [{'p': ri(q.exterior.simplify(.12).coords), 'o': [ri(o.simplify(.12).coords) for o in q.interiors if Polygon(o).area > 3 and not Polygon(o).intersects(TM)]} for q in polys]
# kerb stones follow the new edge; none where the old map had a dropped edge far from any street
old = unary_union([LineString(P(c)) for c in D['curbs'] if len(c) >= 4]); shore = Polygon(P(D['island']['p'])); D['curbs'] = []
zone = unary_union([old.simplify(.5).buffer(1.2, quad_segs=2), cut.buffer(1.5, quad_segs=2) if not cut.is_empty else Polygon(), below.buffer(3, quad_segs=2)]).simplify(.2); nob = under.buffer(-.5).difference(below); inn = shore.buffer(-1.2); from shapely.prepared import prep
for q in polys:
    for ring in [q.exterior, *q.interiors]:
        l = LineString(ring.simplify(.12).coords).intersection(inn).difference(nob)
        l = l.intersection(zone)
        for s in (l.geoms if hasattr(l, 'geoms') else [l]):
            if s.geom_type == 'LineString' and s.length > 1.5: D['curbs'].append([int(round(v * 10)) for xy in s.segmentize(3).coords for v in xy])
pa = []
for pl in D['parking']:
    l = LineString([(pl['p'][i], pl['p'][i + 1]) for i in range(0, len(pl['p']), 2)]) if len(pl['p']) >= 4 else None
    if l is None or l.intersection(cut).length > .35 * l.length: continue
    pa.append(pl)
# Norr Mälarstrand: the slanting bays between the carriageways (aerial photo)
for o, q in ((1, [728, -520.5, 800, -537.5, 884, -560.5]), (1, [905, -567, 960, -583.5, 1012, -599.5, 1036, -607.5]), (1, [1052, -613, 1068, -617.5]), (2, [1118, -626.5, 1185, -627]), (2, [1200, -627, 1322, -627]), (2, [1364, -627.5, 1462, -624])):
    pa.append({'p': q, 'w': 4.6, 'o': o, 's': 1, 'nm': 1})
print('parking lanes', len(D['parking']), '->', len(pa)); D['parking'] = pa
# zebra crossings reach from kerb to kerb
xc = []
for c in D['xcross']:
    x, y, a, w = c[:4]; nx, ny = -math.cos(a), math.sin(a); l = LineString([(x - nx * w * .75, y - ny * w * .75), (x + nx * w * .75, y + ny * w * .75)]).intersection(A)
    ls = [s for s in (l.geoms if hasattr(l, 'geoms') else [l]) if s.geom_type == 'LineString' and s.length > .5]
    if ls and w > 5: s = min(ls, key=lambda q: q.distance(Point(x, y))); m = s.interpolate(.5, normalized=True); xc.append([round(m.x, 1), round(m.y, 1), a, round(min(w + 1, max(3, s.length)), 1), *c[4:]])
    else: xc.append(c)
# yachts moored stern-to below Kungsholmstorg and Polhemsgatan
D['boats'] = [b for b in D['boats'] if not (1345 < b[0] < 1465 and b[1] < -640)] + [[round(x, 1), round(y, 1), a, k] for x, y, a, k in ((1355.5, -661, 0, 1), (1368.5, -661, 0, 0), (1381, -659, 0, 4), (1391, -659, 0, 3), (1403, -661, 0, 0), (1417, -659, 0, 4), (1430, -661, 0, 0), (1444, -661, 0, 1))]
# kiosks, toilets and vents of a few square metres had been given the height of a house
for b in D['buildings']:
    if Polygon(P(b['p'])).buffer(0).area < 14 and b['h'] > 5: b.update(h=2.9, l=1, st=3, rs='flat', rr=0.3); b.pop('up', None)
# no retaining wall across a street or the end of a bridge
_st = unary_union([LineString(P(r['p'])) for r in D['roads'] if r['k'] == 0]); _w0 = len(D['walls'])
D['walls'] = [w for w in D['walls'] if not LineString([(w['p'][i], w['p'][i + 1]) for i in range(0, len(w['p']), 2)]).intersects(_st)]; print('walls', _w0, '->', len(D['walls']))
# S:t Erikspalatset and Sportpalatset, the pair at the Kungsholmen end of S:t Eriksbron, rebuilt from the laser scan: street wings, terrace towards the water and stepped towers
def bld(pts, abs_top, gb, l, c, **k):
    if Polygon(pts).exterior.is_ccw != True: pts = pts[::-1]
    return {'p': [int(round(v * 10)) for q in pts for v in q], 'o': [], 'h': round(abs_top - gb, 1), 'l': l, 'k': 0, 'c': c, 'rc': '#4d5257', 'rs': 'flat', 'rr': 0.4, 'pe': [], 'w': 14, 'st': 0, 'gb': gb, 'svc': 2, 'up': 'funkis', 'pl': 0, 'fr': 'white', 'bal': 0, 'mod': 0, 's': k.pop('s', 611), **k}
D['buildings'] = [b for b in D['buildings'] if b.get('n') not in ('Sportpalatset', 'Sankt Erikspalatset')]; CA, CB = '#d8c7a2', '#cdbd9d'
D['buildings'] += [
 bld([(618.8, 495.6), (662.5, 482.2), (650.6, 457.1), (638.6, 461.9), (643.8, 474.4), (626.6, 480), (622, 468.3), (611, 472.2)], 38.6, 15.6, 7, CA, n='Sankt Erikspalatset', gf='shops', pl=1, pc='#8f867a', rs='gabled', rr=2.6, s=612),
 bld([(651.5, 485.6), (662.5, 482.2), (650.6, 457.1), (639.5, 461.5)], 43.2, 15.6, 9, CA, s=612, pl=1, pc='#8f867a', gf='shops'), bld([(633, 491.3), (652.4, 485.3), (648.4, 474.2), (629, 480)], 47.2, 15.6, 10, CA, s=612, pl=1), bld([(640, 488.2), (650, 485.1), (646.8, 475.6), (636.8, 478.8)], 57.4, 15.6, 13, CA, s=612, pl=1),
 bld([(621.9, 501.9), (664, 487.9), (662.5, 482.2), (618.8, 495.6)], 15.7, 3.0, 3, '#b9ad97', s=613),
 bld([(684, 475), (733.8, 460.6), (730.6, 445), (689.8, 456.9), (683, 435.4), (670, 440.4)], 39.4, 16, 7, CB, n='Sportpalatset', gf='shops', pl=1, pc='#8a8072', rs='gabled', rr=2.4, s=614),
 bld([(689, 473.7), (711.5, 467.1), (708, 454), (685.6, 460.8)], 46, 16, 10, CB, s=614, pl=1), bld([(692, 472.8), (703.6, 469.4), (700.2, 456.6), (688.6, 460)], 56, 16, 13, CB, s=614, pl=1),
 bld([(733.8, 465.8), (747.5, 461.3), (735.4, 418.1), (721.6, 422.5), (728, 444.6), (730.6, 445)], 25, 3, 7, '#c9bb9f', s=615), bld([(687.3, 481), (733.8, 466), (733.8, 460.6), (684, 475)], 16, 2.6, 4, '#b7ab95', s=616),
 bld([(689.8, 456.9), (728, 444.6), (720.1, 417.1), (680.8, 429.6), (683, 435.4)], 21.5, 12, 3, '#b7ab95', s=617)]
D['xcross'] = xc; json.dump(D, open('../site/kungsholmen.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('curbs', len(D['curbs']), 'asph', len(D['asph']), round(A.area))
