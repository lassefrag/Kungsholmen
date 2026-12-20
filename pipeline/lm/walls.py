"""Retaining walls from the laser terrain: where the ground steps up a metre or more within a couple of metres,
outside buildings, roads, bridges and the shore, and not along a green slope, there is a granite wall.
Writes lm/walls.json: [{'p': [x, y, ...] game metres, 'hs': 1 | -1 (high side, 1 = left of the line), 'dh': step height, 'st': stairs}]"""
import sys, json, math, numpy as np
sys.path.insert(0, '/home/claude/kgame/lm')
from geo import R, sample, WATER, D0, sweref_to_game, game_to_sweref, X0, Y1
from scipy import ndimage
import cv2
from skimage.morphology import skeletonize
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union
from shapely.prepared import prep

D = json.load(open('/home/claude/kgame/site/kungsholmen.json'))
dtm = R['dtm'].copy(); water = np.isnan(dtm); dtm[water] = WATER
H, W = dtm.shape

def to_px(x, y):  # game -> raster col, row
    e, n = game_to_sweref(np.asarray(x, float), np.asarray(y, float))
    return np.asarray(e) - X0 - .5, Y1 - np.asarray(n) - .5

def poly_mask(polys, grow=0):
    m = np.zeros((H, W), np.uint8)
    for pg0 in polys:
        for pg in getattr(pg0, 'geoms', [pg0]):
            if pg.is_empty: continue
            c, r = to_px(*np.asarray(pg.exterior.coords).T)
            cv2.fillPoly(m, [np.round(np.stack([c, r], 1)).astype(np.int32)], 1)
    if grow: m = cv2.dilate(m, np.ones((2 * grow + 1, 2 * grow + 1), np.uint8))
    return m.astype(bool)

def line_mask(lines, half):
    m = np.zeros((H, W), np.uint8)
    for ln, hw in lines:
        c, r = to_px(*np.asarray(ln.coords).T)
        cv2.polylines(m, [np.round(np.stack([c, r], 1)).astype(np.int32)], False, 1, thickness=max(1, int(round(2 * hw))))
    return m.astype(bool)

ring = lambda p: [(p[i] / 10, p[i + 1] / 10) for i in range(0, len(p), 2)]
isl = Polygon(ring(D['island']['p']))
inside = poly_mask([isl.buffer(-9)])                         # nothing at the quay edge: the shore is the game's own quay
blds = poly_mask([Polygon(ring(b['p'])) for b in D['buildings'] if len(b['p']) >= 6], grow=3)
cars = line_mask([(LineString(ring(r['p'])), r['w'] / 2 + .2) for r in D['roads'] if r['k'] == 0 and len(r['p']) >= 4], 0)
mw = line_mask([(LineString([(m['p'][i], m['p'][i + 1]) for i in range(0, len(m['p']), 2)]), m['w'] / 2 + 8) for m in D['mways']], 0)
br = ndimage.binary_dilation(R['br'] > -999, iterations=6)
wat = ndimage.binary_dilation(water, iterations=8)

# the step: steep (over ~40 degrees) and at least a metre of height within 3 m
gy, gx = np.gradient(ndimage.uniform_filter(dtm, 2))
g = np.hypot(gx, gy)
rng = ndimage.maximum_filter(dtm, 3) - ndimage.minimum_filter(dtm, 3)
step = (g > .85) & (rng > 1.0) & inside & ~blds & ~cars & ~mw & ~br & ~wat
step = ndimage.binary_closing(step, iterations=1)
step = ndimage.binary_opening(step, np.ones((2, 2)))
sk = skeletonize(step)
# break the skeleton at branch points so every piece is a simple path
nb = ndimage.convolve(sk.astype(np.uint8), np.ones((3, 3), np.uint8), mode='constant') - 1
sk2 = sk & ~(nb >= 3)
lab, n = ndimage.label(sk2, np.ones((3, 3)))
print('step pieces', n)

# ortho colour along a line: grass slopes are green, walls are grey stone
M = np.load('/home/claude/kgame/ortho/mosaic.npy', mmap_mode='r'); OE0, ON1, OPX = 670000, 6582500, 2500 / 7813
def greenness(xs, ys):
    e, nn = game_to_sweref(np.asarray(xs), np.asarray(ys))
    c = np.clip(((np.asarray(e) - OE0) / OPX).astype(int), 0, M.shape[1] - 1); r = np.clip(((ON1 - np.asarray(nn)) / OPX).astype(int), 0, M.shape[0] - 1)
    px = np.asarray(M[r, c]).astype(float)
    return float(np.mean((px[:, 1] > px[:, 0] + 6) & (px[:, 1] > px[:, 2] + 6))), float(np.mean((px[:, 0] > px[:, 1] + 4) & (px[:, 1] > px[:, 2] + 8) & (px.sum(1) > 380)))

paths = [(LineString(ring(r['p'])), r) for r in D['roads'] if len(r['p']) >= 4]
from shapely.strtree import STRtree
ptree = STRtree([p for p, _ in paths])
# building sites in OSM: their pits come and go
_G = json.load(open('/home/claude/kungsholmen/data/raw/export.geojson'))
from shapely.geometry import shape
from geo import sweref_to_game as _s2g
import math as _m
def _gpoly(f):
    try:
        g = shape(f['geometry'])
        if g.geom_type not in ('Polygon', 'MultiPolygon'): return None
        from shapely.ops import transform
        LON0, LAT0 = D['origin']; KX = 111320 * _m.cos(_m.radians(LAT0)); KY = 110574
        return transform(lambda x, y, z=None: ((np.asarray(x) - LON0) * KX, (np.asarray(y) - LAT0) * KY), g).buffer(3)
    except Exception: return None
consU = unary_union([p for p in (_gpoly(f) for f in _G['features'] if f['properties'].get('landuse') == 'construction' or f['properties'].get('construction')) if p is not None])
natU = prep(unary_union([Polygon(ring(a['p'])).buffer(0) for a in D['areas'] if a['c'] in ('park', 'rock', 'pitch') and len(a['p']) >= 6]))
bldU = unary_union([Polygon(ring(b['p'])).buffer(0) for b in D['buildings'] if len(b['p']) >= 6])
carU = unary_union([LineString(ring(r['p'])).buffer(r['w'] / 2) for r in D['roads'] if r['k'] == 0 and len(r['p']) >= 4])
objs = ndimage.find_objects(lab)
walls = []; dropped = {'short': 0, 'low': 0, 'green': 0, 'tall': 0}
for k, sl in enumerate(objs, 1):
    rr, cc = np.nonzero(lab[sl] == k); rr = rr + sl[0].start; cc = cc + sl[1].start
    if len(rr) < 6: dropped['short'] += 1; continue
    # order the pixels along the path: start at an end (one neighbour), walk
    pts = set(zip(rr.tolist(), cc.tolist()))
    ends = [p for p in pts if sum((p[0] + a, p[1] + b) in pts for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b) == 1]
    cur = ends[0] if ends else next(iter(pts)); order = [cur]; seen = {cur}
    while True:
        nxt = [(cur[0] + a, cur[1] + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if (a or b) and (cur[0] + a, cur[1] + b) in pts and (cur[0] + a, cur[1] + b) not in seen]
        if not nxt: break
        nxt.sort(key=lambda q: abs(q[0] - cur[0]) + abs(q[1] - cur[1])); cur = nxt[0]; order.append(cur); seen.add(cur)
    o = np.array(order, float)
    e = X0 + o[:, 1] + .5; nn = Y1 - o[:, 0] - .5
    gx_, gy_ = sweref_to_game(e, nn)
    ln = LineString(list(zip(np.asarray(gx_), np.asarray(gy_)))).simplify(.7)
    if ln.length < 5: dropped['short'] += 1; continue
    # which side is high, and by how much
    a, b = np.array(ln.coords[0]), np.array(ln.coords[-1]); d = b - a; d = d / (np.linalg.norm(d) or 1); nrm = np.array([-d[1], d[0]])
    sm = [np.array(ln.interpolate(t).coords[0]) for t in np.linspace(0, ln.length, max(3, int(ln.length / 2)))]
    L = np.array([sample(dtm, [p[0] + nrm[0] * 2.5], [p[1] + nrm[1] * 2.5])[0] for p in sm]); Rr = np.array([sample(dtm, [p[0] - nrm[0] * 2.5], [p[1] - nrm[1] * 2.5])[0] for p in sm])
    dh = float(np.median(L - Rr))
    if abs(dh) < 1.0: dropped['low'] += 1; continue
    if abs(dh) > 5.5: dropped['tall'] += 1; continue
    xs = [p[0] for p in sm]; ys = [p[1] for p in sm]
    gr_, sand_ = greenness(xs, ys)
    if gr_ > .45: dropped['green'] += 1; continue
    if sand_ > .4: dropped['dig'] = dropped.get('dig', 0) + 1; continue   # a building site's excavation, not a wall
    # only in the built city: natural slopes and rock in parks and along the shore stay as they are
    mid = ln.interpolate(.5, normalized=True)
    if any(mid.distance(Point(*q)) < 25 for q in ((-493, 660), (-263, 454), (948, -175))): dropped['site'] = dropped.get('site', 0) + 1; continue  # pits on building sites and the gasholder's footing, checked on the orthophoto
    if consU.contains(mid): dropped['site'] = dropped.get('site', 0) + 1; continue
    if natU.contains(mid): dropped['park'] = dropped.get('park', 0) + 1; continue
    if bldU.distance(mid) > 20 and carU.distance(mid) > 10: dropped['open'] = dropped.get('open', 0) + 1; continue
    walls.append({'line': ln, 'hs': 1 if dh > 0 else -1, 'dh': round(abs(dh), 1)})
print('walls', len(walls), 'dropped', dropped, 'total length', round(sum(w['line'].length for w in walls)))

# cut gaps where a path or road crosses a wall; a footpath crossing a step gets a flight of stairs
out = []
hand = [LineString([(w['p'][i], w['p'][i + 1]) for i in range(0, len(w['p']), 2)]) for w in D.get('walls', []) if 'dh' not in w]  # the hand-placed ones
handU = unary_union(hand).buffer(4) if hand else None
for w in walls:
    ln = w['line']
    if handU is not None: ln = ln.difference(handU)
    cuts = []; stairs = []
    for i in ptree.query(ln.buffer(1.5)):
        pl, rd = paths[i]
        x = pl.intersection(ln.buffer(.3))
        if x.is_empty: continue
        cp = ln.interpolate(ln.project(x.centroid))
        hw = (rd['w'] / 2 + .6) if rd['k'] == 0 else max(1.4, rd['w'] / 2 + .4)
        cuts.append(Point(cp.x, cp.y).buffer(hw))
        if rd['k'] != 0:  # stairs along the path, rising towards the high side
            t = pl.project(Point(cp.x, cp.y)); p0 = pl.interpolate(max(0, t - 2.5)); p1 = pl.interpolate(min(pl.length, t + 2.5))
            h0 = sample(dtm, [p0.x], [p0.y])[0]; h1 = sample(dtm, [p1.x], [p1.y])[0]
            lo, hi = (p0, p1) if h0 < h1 else (p1, p0)
            if abs(h1 - h0) > .7:
                ang = math.atan2(hi.y - lo.y, hi.x - lo.x); L_ = min(6, max(3, abs(h1 - h0) / .17 * .32))
                sx, sy = cp.x - math.cos(ang) * L_ / 2, cp.y - math.sin(ang) * L_ / 2
                stairs.append([round(sx, 1), round(sy, 1), round(ang, 3), round(L_, 1), round(min(3.2, max(1.6, rd['w'])), 1)])
    rest = ln.difference(unary_union(cuts)) if cuts else ln
    pieces = list(getattr(rest, 'geoms', [rest]))
    for pc in pieces:
        if pc.is_empty or pc.length < 3: continue
        # keep the high side the same as the whole wall's: compare the piece's own direction with the wall's
        a, b = np.array(pc.coords[0]), np.array(pc.coords[-1]); A, B = np.array(w['line'].coords[0]), np.array(w['line'].coords[-1])
        same = np.dot(b - a, B - A) >= 0
        out.append({'p': [round(v, 1) for xy in pc.coords for v in xy], 'hs': w['hs'] if same else -w['hs'], 'dh': w['dh'],
                    **({'st': stairs} if stairs and pc is pieces[0] else {})})
json.dump(out, open('/home/claude/kgame/lm/walls.json', 'w'))
print('wall pieces', len(out), 'length', round(sum(LineString([(o['p'][i], o['p'][i + 1]) for i in range(0, len(o['p']), 2)]).length for o in out)),
      'stairs', sum(len(o.get('st', [])) for o in out))
