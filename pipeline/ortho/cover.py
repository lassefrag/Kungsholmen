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
top = np.nan_to_num(R['top'], nan=0); dtm = np.nan_to_num(R['dtm'], nan=0); hgt = top - dtm
for r0 in range(0, H, 400):
    rr = np.arange(r0, min(H, r0 + 400)); X, Y = np.meshgrid(x0 + (np.arange(W) + .5) * RES, y1 - (rr + .5) * RES)
    e, n = game_to_sweref(X.ravel(), Y.ravel()); c = ((np.asarray(e) - 670000) / PX).astype(int); r = ((6582500 - np.asarray(n)) / PX).astype(int)
    px = np.asarray(M[np.clip(r, 0, 15625), np.clip(c, 0, 15625)]).astype(np.int16)
    Rr, G, B = px[:, 0], px[:, 1], px[:, 2]
    h = sample(hgt, X.ravel(), Y.ravel())
    low = h < 1.2
    exg = 2 * G - Rr - B; lum = (Rr + G + B) / 3
    g = low & (exg > 22) & (G > Rr + 6) & (lum > 45)
    hd = low & (exg < 8) & (lum > 120) & (np.abs(Rr - B) < 40)
    grass[rr] = g.reshape(X.shape) * 255; hard[rr] = hd.reshape(X.shape) * 255
# clean speckle: open then close, drop specks under ~6 m2
for a, mn in ((grass, 15), (hard, 8)):
    m = a > 0; m = ndimage.binary_opening(m, iterations=1); m = ndimage.binary_closing(m, iterations=3)
    lab, nl = ndimage.label(m); sz = ndimage.sum(m, lab, range(1, nl + 1)); keep = np.zeros(nl + 1, bool); keep[1:] = sz >= mn / RES / RES
    a[:] = keep[lab] * 255
for name, a in (('grass', grass), ('hard', hard)):
    im = Image.new('LA', (W, H)); im.putdata([(255, v) for v in a.ravel()]) if False else None
    rgba = np.zeros((H, W, 4), np.uint8); rgba[..., :3] = 255; rgba[..., 3] = a
    Image.fromarray(rgba).save(f'/home/claude/kgame/site/gmask_{name}.png', optimize=True)
json.dump({'x0': x0, 'y1': y1, 'res': RES, 'w': W, 'h': H}, open('/home/claude/kgame/ortho/frame.json', 'w'))
print(W, H, grass.mean() / 255, hard.mean() / 255)
