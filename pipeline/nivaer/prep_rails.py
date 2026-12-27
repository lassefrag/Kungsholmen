"""Railings and parapets at the top of walls and drops, found in the fine ground -> site/rails.json {r:[[x,y,...],...], m:[...]} (r iron railing, m low stone wall), 0.1 m ints"""
import json, numpy as np, cv2, sys
from scipy import ndimage as ni
from shapely.geometry import Polygon, LineString, MultiLineString
from shapely.ops import unary_union, linemerge
from rasterio import features
from affine import Affine
S = '/home/claude/kreal/site/'; D = json.load(open(S + 'kungsholmen.json')); H = D['heights']; x0, y0 = H['x0'], H['y0']; h = np.load('/tmp/hfin.npy'); ny, nx = h.shape
P = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]; A = Affine(1, 0, x0 - .5, 0, 1, y0 - .5)
ras = lambda gs: features.rasterize([(g, 1) for g in gs if not g.is_empty], (ny, nx), transform=A).astype(bool)
bl = unary_union([Polygon(P(b['p'])).buffer(0) for b in D['buildings'] if len(b['p']) >= 6]); BU = ras([bl.buffer(1.3)])
road = [(LineString(P(r['p'])), r) for r in D['roads'] if len(r['p']) >= 4]
cut = unary_union([l.buffer(r['w'] / 2 + .4 if r['k'] == 2 else .45 if r['k'] else max(1.5, r['w'] / 2 - 2)) for l, r in road if not (r['k'] == 1 and 0)]); dk = json.load(open(S + 'decks.json')); cut = cut.union(unary_union([LineString([q[:2] for q in d['p']]).buffer(d['w'] / 2 + .5) for d in dk]))
use = ras([l.buffer(r['w'] / 2 + (5 if r['k'] == 0 else 3.5)) for l, r in road]); shore = Polygon(P(D['island']['p'])).buffer(-2.5); LAND = ras([shore])
drop = h - ni.minimum_filter(h, footprint=np.hypot(*np.mgrid[-2:3, -2:3]) <= 2.3)      # how far down within 2 m
edge = (drop > 1.5) & (ni.maximum_filter(h, 3) - h < .45) & LAND & ~BU & use           # high side of a step
edge &= ~ras([cut])
lab, k = ni.label(edge, np.ones((3, 3))); from skimage.morphology import skeletonize
sk = skeletonize(edge); ys, xs = np.nonzero(sk); idx = {(y, x): 1 for y, x in zip(ys, xs)}; seg = []
for (y, x) in idx:
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        if (y + dy, x + dx) in idx and not (dy and dx and ((y + dy, x) in idx or (y, x + dx) in idx)): seg.append(LineString([(x + x0, y + y0), (x + dx + x0, y + dy + y0)]))
m = linemerge(unary_union(seg)); L = [l for l in (m.geoms if isinstance(m, MultiLineString) else [m]) if l.length > 6]
out = {'r': [], 'm': []}
MUR = Polygon([(-1180, -640), (-560, -640), (-560, -400), (-1180, -250)])  # Fredhäll: stone parapets towards the cliffs
for l in L:
    q = np.array(l.simplify(.7).coords)
    if len(q) < 2: continue
    out['m' if MUR.contains(l.centroid) else 'r'].append([int(round(v * 10)) for a in q for v in a])
names = D['names']
at = [l for l, r in road if r['k'] == 0 and r.get('n', -1) >= 0 and names[r['n']] == 'Atterbomsvägen']; wa = [r['w'] for l, r in road if r['k'] == 0 and r.get('n', -1) >= 0 and names[r['n']] == 'Atterbomsvägen']
gaps = unary_union([l.buffer(1.4) for l, r in road if r['k']]).union(bl.buffer(1)).union(unary_union([LineString([q[:2] for q in d['p']]).buffer(d['w'] / 2) for d in dk]))
out['m'] = []
if at:
    al = unary_union(at); al = al if al.geom_type == 'LineString' else linemerge(al); al = al if al.geom_type == 'LineString' else max(al.geoms, key=lambda g: g.length); print('Atterbomsvägen', al.length, al.coords[0], al.coords[-1], wa)
    best = min((al.parallel_offset(s_ * (wa[0] / 2 + .25)) for s_ in (-1, 1)), key=lambda g: g.centroid.y); g = best.difference(gaps)
    for l in (g.geoms if hasattr(g, 'geoms') else [g]):
        if l.length > 4: out['m'].append([int(round(v * 10)) for a in l.simplify(.3).coords for v in a])
    keep = best.buffer(5); out['r'] = [q for q in out['r'] if not LineString(P(q)).intersects(keep)]
json.dump(out, open(S + 'rails.json', 'w'), separators=(',', ':')); print({k: (len(v), round(sum(LineString(P(a)).length for a in v))) for k, v in out.items()})
