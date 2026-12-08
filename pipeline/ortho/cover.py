"""Ground cover from Lantmäteriet's orthophoto and laser heights, in game coordinates at RES m per pixel.
grass: green and low (not tree crowns, not roofs). hard: bright, grey and low (paths, gravel, paving) inside parks.
Writes site/gmask_grass.png and site/gmask_hard.png (alpha masks) and ortho/frame.json."""
import sys, json, numpy as np
sys.path.insert(0, '/home/claude/kgame/lm')
from geo import game_to_sweref, sample, R
from PIL import Image
from scipy import ndimage
RES = .5
M = np.load('/home/claude/kgame/ortho/mosaic.npy', mmap_mode='r'); PX = 2500 / 7813
D = json.load(open('/home/claude/kgame/site/kungsholmen.json'))
isl = D['island']['p']; xs_ = [isl[i] / 10 for i in range(0, len(isl), 2)]; ys_ = [isl[i + 1] / 10 for i in range(0, len(isl), 2)]
x0, x1, y0, y1 = min(xs_) - 5, max(xs_) + 5, min(ys_) - 5, max(ys_) + 5
W, H = int((x1 - x0) / RES), int((y1 - y0) / RES)
grass = np.zeros((H, W), np.uint8); hard = np.zeros((H, W), np.uint8)
# where tree crowns may count as grass: away from streets and houses (under street trees there is pavement)
from PIL import ImageDraw
from shapely.geometry import LineString, Polygon as _Poly
from shapely.ops import unary_union
_ex = Image.new('L', (W, H), 0); _dr = ImageDraw.Draw(_ex)
_toimg = lambda cs: [((x - x0) / RES, (y1 - y) / RES) for x, y in cs]
for rd in D['roads']:
    if len(rd['p']) < 4: continue
    ln = LineString([(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)])
    g = ln.buffer(rd['w'] / 2 + (3 if rd['k'] == 0 else .5))
    for q in getattr(g, 'geoms', [g]): _dr.polygon(_toimg(q.exterior.coords), fill=255)
for b in D['buildings']:
    q = _Poly([(b['p'][i] / 10, b['p'][i + 1] / 10) for i in range(0, len(b['p']), 2)]).buffer(1.5)
    for qq in getattr(q, 'geoms', [q]): _dr.polygon(_toimg(qq.exterior.coords), fill=255)
EXCL = np.asarray(_ex) > 0
top = np.nan_to_num(R['top'], nan=0); dtm = np.nan_to_num(R['dtm'], nan=0); hgt = top - dtm
for r0 in range(0, H, 400):
    rr = np.arange(r0, min(H, r0 + 400)); X, Y = np.meshgrid(x0 + (np.arange(W) + .5) * RES, y1 - (rr + .5) * RES)
    e, n = game_to_sweref(X.ravel(), Y.ravel()); c = ((np.asarray(e) - 670000) / PX).astype(int); r = ((6582500 - np.asarray(n)) / PX).astype(int)
    px = np.asarray(M[np.clip(r, 0, 15625), np.clip(c, 0, 15625)]).astype(np.int16)
    Rr, G, B = px[:, 0], px[:, 1], px[:, 2]
    h = sample(hgt, X.ravel(), Y.ravel())
    low = h < 1.2
    exg = 2 * G - Rr - B; lum = (Rr + G + B) / 3
    green = (exg > 22) & (G > Rr + 6) & (lum > 45)
    crown = (h >= 1.2) & (h < 30) & (exg > 5) & (G >= Rr) & ~EXCL[rr].ravel()
    g = (low & green) | crown
    hd = low & (exg < 8) & (lum > 120) & (np.abs(Rr - B) < 40)
    grass[rr] = g.reshape(X.shape) * 255; hard[rr] = hd.reshape(X.shape) * 255
# clean speckle: open then close, drop specks under ~6 m2
for a, mn in ((grass, 15), (hard, 8)):
    m = a > 0; m = ndimage.binary_opening(m, iterations=1); m = ndimage.binary_closing(m, iterations=5 if mn == 15 else 3)
    lab, nl = ndimage.label(m); sz = ndimage.sum(m, lab, range(1, nl + 1)); keep = np.zeros(nl + 1, bool); keep[1:] = sz >= mn / RES / RES
    a[:] = keep[lab] * 255
for name, a in (('grass', grass), ('hard', hard)):
    im = Image.new('LA', (W, H)); im.putdata([(255, v) for v in a.ravel()]) if False else None
    rgba = np.zeros((H, W, 4), np.uint8); rgba[..., :3] = 255; rgba[..., 3] = a
    Image.fromarray(rgba).save(f'/home/claude/kgame/site/gmask_{name}.png', optimize=True)
json.dump({'x0': x0, 'y1': y1, 'res': RES, 'w': W, 'h': H}, open('/home/claude/kgame/ortho/frame.json', 'w'))
print(W, H, grass.mean() / 255, hard.mean() / 255)
