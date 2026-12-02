"""Ground heights for the game from Markhöjdmodell grid 1+: a 4 m grid in game coordinates, metres above Mälaren.
Land cells near the shore are extended outwards so the quay edge stays flat when the game interpolates."""
import sys, json, base64, numpy as np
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
q = np.round(h * 10).astype('<i2')
out = {'x0': float(x0), 'y0': float(y0), 'c': C, 'nx': int(len(xs)), 'ny': int(len(ys)), 'b64': base64.b64encode(q.tobytes()).decode()}
json.dump(out, open('/home/claude/kgame/lm/heights.json', 'w'))
print('grid', out['nx'], 'x', out['ny'], 'range', float(h.min()), float(h.max()), 'bytes', len(out['b64']))
