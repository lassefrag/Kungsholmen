"""Fixed mission geometry for the party run -> site/missions.json (local metres, same projection as kungsholmen.json)."""
import json, math, sys
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import substring
D = json.load(open('site/kungsholmen.json'))
ip = D['island']['p']; isl = Polygon([(ip[i] / 10, ip[i + 1] / 10) for i in range(0, len(ip), 2)]).buffer(0)
roads = [LineString([(r['p'][j] / 10, r['p'][j + 1] / 10) for j in range(0, len(r['p']), 2)]) for r in D['roads']]
# the run: along the quay from Kronobergsgatan to the north end of Pipersgatan, checkpoints every ~85 m on the shore path
sh = isl.buffer(-9); sh = max(sh.geoms, key=lambda g: g.area) if sh.geom_type == 'MultiPolygon' else sh
ring = sh.exterior; L = ring.length
a, b = ring.project(Point(756.8, 467.6)), ring.project(Point(1418.9, 160.5))
def arc_fwd(s0, s1):  # along ring direction from s0 to s1
    if s1 >= s0: return list(substring(ring, s0, s1).coords)
    return list(substring(ring, s0, L).coords) + list(substring(ring, 0, s1).coords)
f1 = LineString(arc_fwd(a, b)); f2 = LineString(arc_fwd(b, a)[::-1])
arc = f1 if f1.length < f2.length else f2
n = max(4, round(arc.length / 85)); cps = []
for i in range(n + 1):
    p = arc.interpolate(arc.length * i / n)
    # snap to the nearest path/road within 14 m
    best = min(roads, key=lambda r: r.distance(p)); q = best.interpolate(best.project(p)) if best.distance(p) < 14 else p
    cps.append([round(q.x, 1), round(q.y, 1)])
print('run length', round(arc.length), 'checkpoints', len(cps))
# coffee walk: bench on the Norr Mälarstrand quay 150-260 m west of Preem
b0 = (1176.7, -647.7)
cands = [(x / 10, y / 10) for x, y, *_ in D['benches'] if 150 < math.dist((x / 10, y / 10), b0) < 260 and x / 10 < b0[0] and isl.exterior.distance(Point(x / 10, y / 10)) < 40]
bench = min(cands, key=lambda p: abs(math.dist(p, b0) - 200)) if cands else (b0[0] - 200, b0[1] + 20)
print('bench', bench, round(math.dist(bench, b0)))
out = {
  'home': {'door': [1451.6, -215.2], 'name': 'Kungsklippan 14'},
  'targets': {
    'flowers': {'p': [1170.3, -383.9], 'name': 'Torghandeln på Kungsholms torg'},
    'ica': {'p': [1274.5, 90.7], 'name': 'ICA Kvantum Kungsholmen'},
    'mamma': {'p': [883.2, -546.4], 'name': 'Norr Mälarstrand 52'},
    'run': {'p': cps[0], 'name': 'Kungsholms Strand'},
    'wilmer': {'p': [1289.5, -283.3], 'name': 'Café Wilmer'},
    'preem': {'p': [1176.7, -647.7], 'name': 'Preem, Norr Mälarstrand'},
    'vitec': {'p': [-709.8, 509.2], 'name': 'Vitec, Lindhagensgatan 116'},
  },
  'runCps': cps, 'bench': [round(bench[0], 1), round(bench[1], 1)],
  'bridge': {'foot': [675.0, 485.0], 'dir': [0.389, 0.921], 'len': 130, 'w': 16},
}
# S:t Eriksbron deck heights from the laser scan (bridge returns every 2 m along the axis), if lm/ is built
try:
    import sys as _s, numpy as _np; _s.path.insert(0, 'lm')
    from geo import R as _R, sample as _sample, WATER as _W
    from scipy import ndimage as _nd
    B = out['bridge']; ls = _np.arange(0, B['len'] + 1, 2.0); xs = B['foot'][0] + B['dir'][0] * ls; ys = B['foot'][1] + B['dir'][1] * ls
    b = _sample(_nd.maximum_filter(_R['br'], 5), xs, ys, nearest=True); g = _sample(_np.nan_to_num(_R['dtm'], nan=_W), xs, ys)
    h = _np.where(b > -999, b, _np.nan) - _W; h[0] = g[0] - _W; i = _np.arange(len(h)); ok = ~_np.isnan(h); h = _np.interp(i, i[ok], h[ok])
    h = _np.convolve(_np.pad(h, 2, mode='edge'), _np.ones(5) / 5, mode='valid'); B['prof'] = [round(float(v), 2) for v in h]; B['profStep'] = 2
except Exception as e: print('bridge profile: no laser data', e)
json.dump(out, open('site/missions.json', 'w'), ensure_ascii=False, separators=(',', ':'))
