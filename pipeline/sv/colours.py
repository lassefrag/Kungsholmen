"""Facade colours from Street View pictures: every picture column is cast as a ray from the camera into the building
footprints; the wall pixels between 5 and 13 m up on the facade it hits are collected per building edge.
Writes sv/colours.json: {building index: {'c': '#rrggbb', 'n': pixels, 'edges': {edge index: ['#rrggbb', n, [mx, my], half length]}}}
Usage: python3 sv/colours.py sv/shots_*.json"""
import sys, json, math, colorsys, numpy as np
from PIL import Image
from shapely.geometry import Polygon, LineString, Point
from shapely.strtree import STRtree

D = json.load(open('/home/claude/kgame/site/kungsholmen.json'))
polys, idx = [], []
for i, b in enumerate(D['buildings']):
    if len(b['p']) >= 6: polys.append(Polygon([(b['p'][k] / 10, b['p'][k + 1] / 10) for k in range(0, len(b['p']), 2)])); idx.append(i)
tree = STRtree(polys)
acc = {}  # (bi, edge) -> list of rgb
UI = [(0, 0, 175, 112), (0, 318, 128, 384), (470, 290, 512, 384), (430, 0, 512, 34), (240, 0, 290, 34)]  # Maps' own panels
for f in sys.argv[1:]:
    for s in json.load(open(f)):
        im = np.asarray(Image.open('/home/claude/kgame/' + s['img']).convert('RGB')).astype(float); H, W = im.shape[:2]
        fpx = (W / 2) / math.tan(math.radians(s['fov'] / 2)); cx, cy = W / 2, H / 2
        cam = Point(s['x'], s['y'])
        near = [k for k in tree.query(cam.buffer(50))]
        for u in range(4, W - 4, 3):
            az = math.radians(s['h']) + math.atan((u - cx) / fpx)
            ray = LineString([(s['x'], s['y']), (s['x'] + 50 * math.sin(az), s['y'] + 50 * math.cos(az))])
            best = None
            for k in near:
                x = ray.intersection(polys[k].exterior)
                if x.is_empty: continue
                pts = list(getattr(x, 'geoms', [x]))
                for p in pts:
                    d = cam.distance(p)
                    if best is None or d < best[0]: best = (d, k, p)
            if best is None or best[0] < 3: continue
            d, k, p = best
            ring = list(polys[k].exterior.coords)
            e = min(range(len(ring) - 1), key=lambda j: LineString([ring[j], ring[j + 1]]).distance(p))
            # rows for 5..13 m up (camera at 2.5 m, picture centre pitched up s['pitch'] degrees)
            rows = [int(cy - fpx * math.tan(math.atan2(z - 2.5, d) - math.radians(s['pitch']))) for z in (5, 13)]
            r0, r1 = max(0, min(rows)), min(H - 1, max(rows))
            if r1 - r0 < 4: continue
            col = im[r0:r1, u - 1:u + 2].reshape(-1, 3)
            ok = []
            for y_, px in zip(np.repeat(np.arange(r0, r1), 3), col):
                if any(a <= u < c and b <= y_ < dd for a, b, c, dd in UI): continue
                r, g, b_ = px; lum = (r + g + b_) / 3
                if lum < 70 or lum > 245: continue                      # windows, glare
                if b_ > r + 15 and b_ > g: continue                      # sky in glass
                if g > r + 8 and g > b_ + 8: continue                    # trees
                ok.append(px)
            if len(ok) >= 4:
                t = LineString([ring[e], ring[e + 1]]).project(p)
                acc.setdefault((idx[k], e), []).append((t, np.median(np.array(ok), 0), len(ok)))

def hexc(rgb):
    r, g, b = [v / 255 for v in rgb]; h, l, s = colorsys.rgb_to_hls(r, g, b)
    l = min(.95, l * 1.22 + .03 + max(0, l - .5) * .4); s = min(1, s * 1.35)  # light houses get lifted more: white render reads grey in the pictures' shade                    # Street View is shot in shade and haze: lift it to the game's light
    return '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in colorsys.hls_to_rgb(h, l, s))
def differ(c1, c2):
    s1, s2 = c1.sum() + 1, c2.sum() + 1
    chroma = abs(c1[0] / s1 - c2[0] / s2) + abs(c1[1] / s1 - c2[1] / s2)
    return chroma > .045 or max(s1, s2) / min(s1, s2) > 1.6
out = {}
for (bi, e), cols in acc.items():
    if sum(n for _, _, n in cols) < 40: continue
    ring = list(polys[idx.index(bi)].exterior.coords); a, b = np.array(ring[e]), np.array(ring[e + 1]); L = float(np.linalg.norm(b - a)); dv = (b - a) / (L or 1)
    # bins of 2.5 m along the edge, then runs of like colour
    bins = {}
    for t, m, n in cols: bins.setdefault(int(t // 2.5), []).append((m, n))
    seq = sorted((k, np.median(np.array([m for m, _ in v]), 0), sum(n for _, n in v)) for k, v in bins.items())
    runs = []
    for k, m, n in seq:
        if runs and k - runs[-1]['k1'] <= 2 and not differ(runs[-1]['m'], m):
            r_ = runs[-1]; r_['m'] = (r_['m'] * r_['n'] + m * n) / (r_['n'] + n); r_['n'] += n; r_['k1'] = k
        else: runs.append({'k0': k, 'k1': k, 'm': m, 'n': n})
    runs = [r_ for r_ in runs if (r_['k1'] - r_['k0'] + 1) * 2.5 >= 5 or len(runs) == 1]
    o = out.setdefault(str(bi), {'fc': [], 'splits': [], 'n': 0, 'sum': np.zeros(3)})
    for i_, r_ in enumerate(runs):
        t0 = 0 if i_ == 0 else (runs[i_ - 1]['k1'] + 1 + r_['k0']) * 2.5 / 2
        t1 = L if i_ == len(runs) - 1 else (r_['k1'] + 1 + runs[i_ + 1]['k0']) * 2.5 / 2
        t0, t1 = max(0, min(L, t0)), max(0, min(L, t1))
        if i_ > 0 and 1.5 < t0 < L - 1.5: o['splits'].append([round(float(a[0] + dv[0] * t0), 2), round(float(a[1] + dv[1] * t0), 2)])
        mid = a + dv * (t0 + t1) / 2
        o['fc'].append([round(float(mid[0]), 1), round(float(mid[1]), 1), round(max(.8, (t1 - t0) / 2 - .3), 1), hexc(r_['m'])])
        o['n'] += r_['n']; o['sum'] += r_['m'] * r_['n']
out = {bi: o for bi, o in out.items() if o['n'] > 0}
for bi, o in out.items():
    o['c'] = hexc(o['sum'] / o['n']); del o['sum']
    c_ = polys[idx.index(int(bi))].centroid; o['at'] = [round(c_.x, 1), round(c_.y, 1)]
# corners added on earlier runs stay, so the footprints the facade pieces refer to stay the same between runs
import os
_old = [q for o in (json.load(open('/home/claude/kgame/sv/colours.json')).values() if os.path.exists('/home/claude/kgame/sv/colours.json') else []) for q in o.get('splits', [])]
_new = [q for o in out.values() for q in o['splits']]
_keep = [q for q in _old if all(math.dist(q, n) > 1.0 for n in _new)]
out['_kept'] = {'fc': [], 'splits': _keep, 'c': '#000000', 'n': 0, 'at': [1e9, 1e9]}
json.dump(out, open('/home/claude/kgame/sv/colours.json', 'w'))
print('buildings coloured', len(out), 'facade pieces', sum(len(o['fc']) for o in out.values()), 'splits', sum(len(o['splits']) for o in out.values()))
for bi, o in sorted(out.items(), key=lambda kv: -kv[1]['n'])[:30]:
    print(bi, o['c'], o['n'], [f[3] for f in o['fc']], o['splits'])
