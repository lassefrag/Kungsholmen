"""Roof colour for every building from Lantmäteriet's aerial photo: pixels inside the footprint, pulled in from the eaves
(tall houses lean in the photo), the sunlit part of the roof, gently cleaned up for the game's palette. -> ortho/roofs.json"""
import sys, json, colorsys, numpy as np
sys.path.insert(0, '/home/claude/kgame/lm')
from geo import game_to_sweref
from shapely.geometry import Polygon
from shapely import contains_xy
M = np.load('/home/claude/kgame/ortho/mosaic.npy', mmap_mode='r'); PX = 2500 / 7813
D = json.load(open('/home/claude/kgame/site/kungsholmen.json'))
out = []
for b in D['buildings']:
    pg = Polygon([(b['p'][i] / 10, b['p'][i + 1] / 10) for i in range(0, len(b['p']), 2)]).buffer(0)
    if pg.area < 30: continue
    inner = pg.buffer(-min(2.5, max(.8, b['h'] / 12)))
    if inner.is_empty or inner.area < 8: inner = pg.buffer(-.6)
    if inner.is_empty: continue
    x0, y0, x1, y1 = inner.bounds; st = .6 if inner.area < 4000 else 1.2
    X, Y = np.meshgrid(np.arange(x0, x1, st), np.arange(y0, y1, st)); X, Y = X.ravel(), Y.ravel()
    k = contains_xy(inner, X, Y); X, Y = X[k], Y[k]
    if len(X) < 12: continue
    e, n = game_to_sweref(X, Y); c = ((np.asarray(e) - 670000) / PX).astype(int); r = ((6582500 - np.asarray(n)) / PX).astype(int)
    ok = (c >= 0) & (c < 15626) & (r >= 0) & (r < 15626)
    if ok.sum() < 12: continue
    px = np.asarray(M[r[ok], c[ok]]).astype(float)
    lum = px.mean(1); lo, hi = np.percentile(lum, 35), np.percentile(lum, 92)
    sel = px[(lum >= lo) & (lum <= hi)]
    if len(sel) < 6: continue
    rgb = np.median(sel, 0) / 255
    h_, s_, v_ = colorsys.rgb_to_hsv(*rgb)
    s_ = min(.75, s_ * (.6 if .52 < h_ < .72 else 1.2)); v_ = min(.86, max(.24, v_ * 1.02))  # dark metal roofs look bluish from the air
    q = colorsys.hsv_to_rgb(h_, s_, v_)
    cx, cy = pg.centroid.x, pg.centroid.y
    out.append([round(cx, 1), round(cy, 1), '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in q)])
json.dump(out, open('/home/claude/kgame/ortho/roofs.json', 'w'))
print('roofs', len(out), 'of', len(D['buildings']))
