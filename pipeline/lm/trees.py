"""Trees from the laser scan: tops of the canopy height model (highest unclassified return minus ground),
each with its height and crown radius. Writes lm/trees.json as [[x, y, h, r], ...] in game coordinates."""
import sys, json, numpy as np
sys.path.insert(0, '/home/claude/kgame/lm')
from geo import R, sweref_to_game
from scipy import ndimage
X0, Y0, X1, Y1 = R['box']
c1 = R['c1'].astype(np.float32); dtm = R['dtm']
chm = np.where((c1 > -999) & ~np.isnan(dtm), c1 - dtm, 0).astype(np.float32)
hit = (chm > 2).astype(np.float32)  # raw returns in the crown: spruce and pine are dense in April, bare birches and limes are not
# blank out buildings (OSM footprints, a little bigger) so roofs and roof edges don't become trees
from geo import D0, game_to_sweref
from shapely.geometry import Polygon
from rasterio.features import rasterize
from rasterio.transform import from_origin
shapes = []
for b in D0['buildings']:
    p = b['p']; e, n = game_to_sweref(np.array(p[0::2]) / 10, np.array(p[1::2]) / 10)
    pg = Polygon(list(zip(e, n))).buffer(1.6)
    if not pg.is_empty: shapes.append((pg, 1))
bmask = rasterize(shapes, out_shape=chm.shape, transform=from_origin(X0, Y1, 1, 1)).astype(bool)
chm[bmask] = 0
chm = ndimage.grey_dilation(chm, size=3)            # the scan is from April, bare branches give sparse returns
chm = ndimage.gaussian_filter(chm, 1.0)
peak = (chm == ndimage.maximum_filter(chm, size=7)) & (chm > 4.5)
rows, cols = np.nonzero(peak); hs = chm[rows, cols]
order = np.argsort(-hs); rows, cols, hs = rows[order], cols[order], hs[order]
H, W = chm.shape
out = []; taken = np.zeros_like(peak)
yy, xx = np.mgrid[-8:9, -8:9]; dist = np.hypot(yy, xx)
for r0, c0, h in zip(rows, cols, hs):
    if taken[r0, c0]: continue
    if r0 < 8 or c0 < 8 or r0 >= H - 8 or c0 >= W - 8: continue
    win = chm[r0 - 8:r0 + 9, c0 - 8:c0 + 9] > max(2.5, .5 * h)
    rad = 1.0
    for k in range(2, 9):
        ring = (dist <= k) & (dist > k - 1)
        if win[ring].mean() < .45: break
        rad = k
    if rad < 2: continue  # lamp posts, flagpoles, cranes
    t = taken[r0 - 8:r0 + 9, c0 - 8:c0 + 9]; t |= dist <= max(2, rad * .75)  # one tree per crown
    e = X0 + c0 + .5; n = Y1 - r0 - .5
    dens = float(hit[r0 - 8:r0 + 9, c0 - 8:c0 + 9][dist <= max(1.5, rad * .7)].mean())
    out.append((e, n, float(h), float(rad), dens))
E = np.array([o[0] for o in out]); N = np.array([o[1] for o in out]); gx, gy = sweref_to_game(E, N)
trees = [[round(float(x), 1), round(float(y), 1), round(o[2], 1), round(min(7.0, o[3] + .5), 1), round(o[4], 2)] for x, y, o in zip(gx, gy, out)]
json.dump(trees, open('/home/claude/kgame/lm/trees.json', 'w'))
hh = np.array([t[2] for t in trees]); rr = np.array([t[3] for t in trees])
dd = np.array([t[4] for t in trees]); print('crown density histogram', np.histogram(dd, bins=10, range=(0, 1))[0])
print('trees', len(trees), 'height p10/50/90', np.percentile(hh, [10, 50, 90]).round(1), 'radius p10/50/90', np.percentile(rr, [10, 50, 90]).round(1))
