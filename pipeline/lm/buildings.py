"""Building heights and roof shapes from the laser data: for a footprint (game coordinates) return
eave height and roof rise above the ground at the footprint, or None where the scan has nothing usable."""
import sys, numpy as np
sys.path.insert(0, '/home/claude/kgame/lm')
from geo import R, sample
from shapely.geometry import Polygon
from shapely import contains_xy
TOP = np.where(R['top'] > -999, R['top'], np.nan).astype(np.float32)
DTM = R['dtm']
def measure(poly):
    if poly.area < 12: return None
    minx, miny, maxx, maxy = poly.bounds
    xs = np.arange(minx + .5, maxx, 1.0); ys = np.arange(miny + .5, maxy, 1.0)
    X, Y = np.meshgrid(xs, ys); X = X.ravel(); Y = Y.ravel()
    inner = poly.buffer(-.8)
    if inner.is_empty: inner = poly
    m = contains_xy(inner, X, Y); X, Y = X[m], Y[m]
    if len(X) < 6: return None
    z = sample(TOP, X, Y, nearest=True); ok = ~np.isnan(z)
    if ok.mean() < .35 or ok.sum() < 6: return None
    cs = np.asarray(poly.exterior.coords)
    base = float(np.nanmean(sample(DTM, cs[:, 0], cs[:, 1])))
    zr = z[ok] - base; Xo, Yo = X[ok], Y[ok]
    ridge = float(np.percentile(zr, 95))
    # eaves: the roof just inside the walls
    band = poly.buffer(-.8).difference(poly.buffer(-2.6))
    eb = contains_xy(band, Xo, Yo) if not band.is_empty else np.zeros(len(Xo), bool)
    eave = float(np.median(zr[eb])) if eb.sum() >= 4 else float(np.percentile(zr, 25))
    eave = min(eave, ridge)
    main = float(np.percentile(zr, 80))  # the main roof, not a tower or a lift shaft
    out = {'ridge': ridge, 'main': main, 'eave': eave, 'base': base, 'n': int(ok.sum())}
    # towers and spires: a compact cluster standing well above the main roof
    hi = zr > main + 5
    if 6 <= hi.sum() <= .3 * len(zr):
        from shapely.geometry import MultiPoint
        hull = MultiPoint(list(zip(Xo[hi], Yo[hi]))).convex_hull.buffer(.6)
        if hull.area < .35 * poly.area and hull.area < 900:
            out['tower'] = {'p': [(round(x, 1), round(y, 1)) for x, y in hull.simplify(.5).exterior.coords[:-1]], 'h': float(np.percentile(zr[hi], 90))}
    return out
