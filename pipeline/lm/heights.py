"""Ground heights for the game from Markhöjdmodell grid 1+: a 4 m grid in game coordinates, metres above Mälaren.
Land cells near the shore are extended outwards so the quay edge stays flat when the game interpolates."""
import sys, json, base64, math, numpy as np
sys.path.insert(0, '/home/claude/kgame/lm')
from geo import R, sample, WATER, D0
from scipy import ndimage
from shapely.geometry import Polygon
from shapely import contains_xy
dtm = R['dtm'].copy(); dtm[np.isnan(dtm)] = WATER
dtm = ndimage.uniform_filter(dtm, 3)  # take the edge off kerbs and steps; the game samples every 4 m anyway
C = 4.0
isl = D0['island']['p']; shore = Polygon([(isl[i] / 10, isl[i + 1] / 10) for i in range(0, len(isl), 2)])
minx, miny, maxx, maxy = shore.bounds
x0, y0 = np.floor(minx / C) * C - 40, np.floor(miny / C) * C - 40
xs = np.arange(x0, maxx + 44, C); ys = np.arange(y0, maxy + 44, C)
XX, YY = np.meshgrid(xs, ys)
h = sample(dtm, XX, YY) - WATER
inside = contains_xy(shore.buffer(2), XX, YY)
# quays: never below 1.0 m on land; outside the island copy the nearest land value
h = np.where(inside, np.maximum(h, 1.0), np.nan)
idx = ndimage.distance_transform_edt(np.isnan(h), return_distances=False, return_indices=True)
h = h[tuple(idx)]
# under buildings the laser terrain is interpolated across from the back yards, so a house on a slope gets a hillside
# right in front of its facade (Kungsholms strand under the ridge). Inside footprints the ground is lowered to the
# lowest open ground within a cell and a half; the step then happens inside the house, where nobody sees it.
from shapely.geometry import Polygon as _P
from shapely.ops import unary_union as _U
raw_h = h.copy()
blds = _U([_P([(b['p'][i] / 10, b['p'][i + 1] / 10) for i in range(0, len(b['p']), 2)]).buffer(0) for b in D0['buildings'] if len(b['p']) >= 6])
inb = contains_xy(blds.buffer(.5), XX, YY)
_cross = np.array([[0, 1, 0], [1, 0, 1], [0, 1, 0]], bool)
near = contains_xy(blds.buffer(4.5), XX, YY) & ~inb
for _ in range(3):
    # just outside a facade the smoothed terrain still carries some of the house's hillside: lower such points to their open neighbours
    for _ in range(2):
        o_ = np.where(inb, np.inf, h)
        nbmin = ndimage.minimum_filter(o_, footprint=_cross, mode='nearest')
        h = np.where(near & np.isfinite(nbmin) & (h > nbmin + 1.5), nbmin + .5, h)
    # the ground under a house climbs at most 1.2 m per grid step from its lowest side
    h = np.where(inb, np.minimum(h, ndimage.minimum_filter(h, footprint=_cross, mode='nearest') + 1.2), h)
# streets that pass under a bridge or through a gap in an embankment: the laser ground there carries the embankment or the
# abutment, so the street would climb a hill. Along every street, bumps shorter than 30 m are opened out of its profile
# and the ground under the carriageway is brought down to it.
from shapely.geometry import LineString as _LS
_rx, _ry, _rv = [], [], []
for rd in D0['roads']:
    if rd['k'] != 0 or rd.get('b') or rd.get('el') or len(rd['p']) < 4: continue
    ln = _LS([(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)])
    if ln.length < 20: continue
    ss = np.arange(0, ln.length, 2.0); P_ = [ln.interpolate(t) for t in ss]
    gx_ = np.array([p.x for p in P_]); gy_ = np.array([p.y for p in P_])
    fi = (gx_ - x0) / C; fj = (gy_ - y0) / C
    prof = ndimage.map_coordinates(h, [fj, fi], order=1, mode='nearest')
    opened = ndimage.grey_opening(prof, size=15, mode='nearest')   # 15 samples = 30 m
    bump = prof - opened > 1.5
    if not bump.any(): continue
    for t, p, q in zip(ss[bump], P_, opened[bump]):
        pass
    for k_ in np.nonzero(bump)[0]:
        _rx.append(gx_[k_]); _ry.append(gy_[k_]); _rv.append((opened[k_], rd['w'] / 2 + 1.5))
fixed = 0
for x_, y_, (v_, r_) in zip(_rx, _ry, _rv):
    i0, i1 = int((x_ - r_ - x0) / C), int((x_ + r_ - x0) / C) + 1; j0, j1 = int((y_ - r_ - y0) / C), int((y_ + r_ - y0) / C) + 1
    for j_ in range(max(0, j0), min(h.shape[0], j1 + 1)):
        for i_ in range(max(0, i0), min(h.shape[1], i1 + 1)):
            if math.hypot(x0 + i_ * C - x_, y0 + j_ * C - y_) <= r_ + C * .7 and h[j_, i_] > v_ + .3: h[j_, i_] = v_ + .3; fixed += 1
print('street profiles opened under bridges and through embankments:', fixed, 'grid points')
print('ground lowered under facades at', int(((h < raw_h - .05)).sum()), 'grid points')
qr = np.round(raw_h * 10).astype('<i2')
json.dump({'x0': float(x0), 'y0': float(y0), 'c': C, 'nx': int(len(xs)), 'ny': int(len(ys)), 'b64': base64.b64encode(qr.tobytes()).decode()}, open('/home/claude/kgame/lm/heights_raw.json', 'w'))
q = np.round(h * 10).astype('<i2')
out = {'x0': float(x0), 'y0': float(y0), 'c': C, 'nx': int(len(xs)), 'ny': int(len(ys)), 'b64': base64.b64encode(q.tobytes()).decode()}
json.dump(out, open('/home/claude/kgame/lm/heights.json', 'w'))
print('grid', out['nx'], 'x', out['ny'], 'range', float(h.min()), float(h.max()), 'bytes', len(out['b64']))
