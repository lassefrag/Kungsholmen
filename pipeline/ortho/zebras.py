"""Zebra crossings seen in Lantmäteriet's aerial photo: along every street, a stretch of 2.5-6 m where a large part of the
carriageway across is painted white. -> ortho/zebras.json [[x1, y1, x2, y2], ...] (a line across the street)"""
import sys, json, math, numpy as np
sys.path.insert(0, '/home/claude/kgame/lm')
from geo import game_to_sweref
from shapely.geometry import LineString
M = np.load('/home/claude/kgame/ortho/mosaic.npy', mmap_mode='r'); PX = 2500 / 7813
D = json.load(open('/home/claude/kgame/site/kungsholmen.json'))
def px(X, Y):
    e, n = game_to_sweref(X, Y); c = ((np.asarray(e) - 670000) / PX).astype(int); r = ((6582500 - np.asarray(n)) / PX).astype(int)
    ok = (c >= 0) & (c < 15626) & (r >= 0) & (r < 15626); out = np.zeros((len(X), 3)); out[ok] = M[r[ok], c[ok]]; return out
found = []
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
_B = [Polygon([(b['p'][i] / 10, b['p'][i + 1] / 10) for i in range(0, len(b['p']), 2)]).buffer(1) for b in D['buildings']]; _bt = STRtree(_B)
inb = lambda x, y: any(_B[i].contains(Point(x, y)) for i in _bt.query(Point(x, y)))
for rd in D['roads']:
    if rd['k'] != 0 or not rd.get('car') or len(rd['p']) < 4: continue
    ln = LineString([(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)])
    if ln.length < 6: continue
    hw = rd['w'] / 2 * .8; S = np.arange(1, ln.length - 1, .4)
    if len(S) < 8: continue
    pts = [ln.interpolate(s) for s in S]; tang = []
    for s in S:
        a = ln.interpolate(max(0, s - .7)); b = ln.interpolate(min(ln.length, s + .7)); dx, dy = b.x - a.x, b.y - a.y; l = math.hypot(dx, dy) or 1; tang.append((dx / l, dy / l))
    T = np.linspace(-hw, hw, 24)
    X = np.array([[p.x - t[1] * u for u in T] for p, t in zip(pts, tang)]); Y = np.array([[p.y + t[0] * u for u in T] for p, t in zip(pts, tang)])
    c = px(X.ravel(), Y.ravel()).reshape(X.shape + (3,)); lum = c.mean(2); sat = c.max(2) - c.min(2)
    base = np.median(lum)
    white = (lum > max(140, base + 32)) & (sat < 45)
    frac = white.mean(1)
    # zebra: across the street the white comes in several separate stripes, not one long lane line
    runs = (np.diff(white.astype(int), axis=1) == 1).sum(1)
    hit = (frac > .28) & (frac < .75) & (runs >= 3)
    i = 0
    while i < len(hit):
        if not hit[i]: i += 1; continue
        j = i
        while j + 1 < len(hit) and hit[j + 1]: j += 1
        L = (j - i + 1) * .4
        if 2.4 <= L <= 6.5:
            k = (i + j) // 2; p = pts[k]; t = tang[k]; w2 = rd['w'] / 2
            if inb(p.x, p.y): i = j + 1; continue
            found.append([round(p.x - t[1] * w2, 1), round(p.y + t[0] * w2, 1), round(p.x + t[1] * w2, 1), round(p.y - t[0] * w2, 1)])
        i = j + 1
json.dump(found, open('/home/claude/kgame/ortho/zebras.json', 'w'))
print('zebras', len(found))
