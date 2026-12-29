"""Fine ground: 1 m heights for the 64 m tiles where the 4 m grid smears walls, cliffs and embankments across streets.
Out: site/ground.json {t:64, tiles:[[i,j],...], q: base64 int16 cm, 65x65 per tile} aligned with the coarse grid."""
import sys, json, base64, math, numpy as np
sys.path.insert(0, '/home/claude/kgame/lm')
from geo import R, sample, WATER, game_to_sweref
from scipy import ndimage as ni
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
from rasterio import features
from affine import Affine
S = '/home/claude/kreal/site/'
D = json.load(open(S + 'kungsholmen.json')); H = D['heights']; C = H['c']; T = 64
v4 = np.frombuffer(base64.b64decode(H['b64']), '<i2').reshape(H['ny'], H['nx']) / 10.
P = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
nx, ny = (H['nx'] - 1) * 4 + 1, (H['ny'] - 1) * 4 + 1; x0, y0 = H['x0'], H['y0']      # 1 m nodes; row 0 = south
XX, YY = np.meshgrid(x0 + np.arange(nx), y0 + np.arange(ny))
dtm = R['dtm'].copy(); dtm[np.isnan(dtm)] = WATER
h = (sample(dtm, XX, YY) - WATER).astype('f4')
coarse = ni.zoom(v4, 1, order=1); gi = np.arange(nx) / 4; gj = np.arange(ny) / 4
J, I = np.meshgrid(gj, gi, indexing='ij'); coarse = ni.map_coordinates(v4, [J, I], order=1, mode='nearest').astype('f4')
A = Affine(1, 0, x0 - .5, 0, 1, y0 - .5); ras = lambda gs: features.rasterize([(g, 1) for g in gs if not g.is_empty], (ny, nx), transform=A, all_touched=False).astype(bool)
shore = Polygon(P(D['island']['p'])).buffer(0); land = ras([shore.buffer(.5)])
bl = [Polygon(P(b['p'])).buffer(0) for b in D['buildings'] if len(b['p']) >= 6]; BU = ras([b.buffer(.9) for b in bl])
asph = ras([Polygon(P(a['p']), [P(o) for o in a['o']]).buffer(0) for a in D['asph']]) & ~BU
from collections import Counter
dk = [LineString(P(r['p'])).buffer(r['w'] / 2) for r in D['roads'] if r.get('b')]
# laser ground under houses is interpolated: fill it from the ground just outside
def fill(a, hole):
    idx = ni.distance_transform_edt(hole, return_distances=False, return_indices=True); f = a[tuple(idx)]
    for s in (6, 3, 1.5): g = ni.gaussian_filter(f, s); f = np.where(hole, g, a)
    return f
h = np.where(land, np.maximum(h, 1.0), np.nan); hole = np.isnan(h) | BU; h = fill(np.where(hole, 0, h), hole).astype('f4')
h = np.maximum(h, 1.0)
# tidy: single spikes away, streets smooth across and along while their edges stay sharp
h = np.where(asph, h, ni.median_filter(h, 3))
import cv2
base = h.copy()
for _ in range(3): h = cv2.bilateralFilter(h.astype('f4'), 9, .22, 2.4)  # smooth streets, crisp walls
def flat(a, m, s): w = ni.gaussian_filter(m.astype('f4'), s); return ni.gaussian_filter(np.where(m, a, 0), s) / np.maximum(w, 1e-4)
st = np.hypot(*np.gradient(h)); calm = asph & (ni.maximum_filter(st, 5) < .3); h = np.where(calm, flat(h, calm, 2.2), h)
# stairs are straight flights and paths have an even fall, whatever the scan says about the slope beside them
W = np.zeros_like(h); V = np.zeros_like(h)
def carve(p, half, soft, line):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(p), axis=0).T))]; L = s[-1]
    if L < 3: return
    t = np.arange(0, L + .01, .5); X = np.interp(t, s, [q[0] for q in p]); Y = np.interp(t, s, [q[1] for q in p]); z = ni.map_coordinates(h, [Y - y0, X - x0], order=1, mode='nearest')
    if line is True: z0 = np.median(z[:2]); z1 = np.median(z[-2:]); z = z0 + (z1 - z0) * t / L
    else:
        if line != 'lev' and np.abs(np.diff(z)).max() < .25: return
        z = ni.gaussian_filter1d(ni.median_filter(z, 5, mode='nearest'), 5, mode='nearest')
    r = int(half + soft + 2)
    for x, y, v in zip(X, Y, z):
        i, j = int(round(x - x0)), int(round(y - y0)); s_ = np.s_[max(0, j - r):j + r + 1, max(0, i - r):i + r + 1]; d = np.hypot(XX[s_] - x, YY[s_] - y); w = np.clip((half + soft - d) / soft, 0, 1) ** 2 * np.exp(-(d / half) ** 2 * .5)
        V[s_] += w * v; W[s_] += w
for r in D['roads']:
    if r.get('b'): continue
    if r['k'] == 1: carve(P(r['p']), 1.3, 1., False)
hh = np.where((W > 0) & ~asph & ~BU, h * (1 - np.clip(W, 0, 1)) + V / np.maximum(W, 1e-6) * np.clip(W, 0, 1), h); h = hh; V[:] = 0; W[:] = 0
s_ = (YY > 506.5) & (YY < 526) & (XX > 545) & (XX < 566.5) & ~asph; h[s_] = 2.7  # Fridhemsgatan ends in a terrace wall with a double flight of stairs down to the quay street
for r in D['roads']:
    if r['k'] == 2 and not r.get('b'): carve(P(r['p']), max(1.5, r['w'] / 2 + .4), .35, True)
h = np.where((W > 0) & ~BU, h * (1 - np.clip(W * 1.5, 0, 1)) + V / np.maximum(W, 1e-6) * np.clip(W * 1.5, 0, 1), h)
keep = np.zeros_like(asph) # leave the ground alone where a bridge lands: the scan falls away under the deck there
try:
    for d in json.load(open(S + 'decks.json')):
        if d['t'] == 'tunnel' or d['n'].startswith('Lindhagen'): continue
        keep |= ras([LineString([q[:2] for q in d['p']]).buffer(d['w'] / 2 + 1.5, cap_style=2)])
except FileNotFoundError: pass
h_ = h.copy(); kd = ni.binary_dilation(keep, iterations=3)
# a roadway is level from side to side: where the scan has a bank or a wall inside the painted street, the bank becomes a wall at its edge
V[:] = 0; W[:] = 0; cnt = 0; ms = ni.gaussian_filter(h, .7); at_ = lambda a, X, Y: ni.map_coordinates(a, [Y - y0, X - x0], order=1, mode='nearest')
for r in D['roads']:
    if r['k'] != 0 or r.get('b'): continue
    p = np.array(P(r['p'])); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = s[-1]
    if L < 4: continue
    t = np.arange(0, L + .01, .5); X = np.interp(t, s, p[:, 0]); Y = np.interp(t, s, p[:, 1]); ux = np.gradient(X); uy = np.gradient(Y); l = np.hypot(ux, uy) + 1e-6; ux /= l; uy /= l
    lev = r['n'] >= 0 and D['names'][r['n']] in ('Drottningholmsvägen', 'Hundra Knutars Backe') and ((-345 < X.mean() < -112 and -95 < Y.mean() < -55) or (119 < X.mean() < 330 and -75 < Y.mean() < -20))
    half = r['w'] / 2; prof = np.array([at_(ms, X - uy * o * half, Y + ux * o * half) for o in (-.9, -.6, -.3, 0, .3, .6, .9)]); z = np.median(prof[2:5], 0); z = ni.gaussian_filter1d(ni.median_filter(z, 9, mode='nearest'), 5, mode='nearest')
    inA = np.array([at_(asph.astype('f4'), X - uy * o * half, Y + ux * o * half) > .5 for o in (-.9, -.6, -.3, 0, .3, .6, .9)]); dev = (np.abs(prof - z) * inA).max(0); fl = (dev > .45) | lev; fl &= (np.abs(prof[3] - z) < .8) & (at_(kd.astype('f4'), X, Y) < .5)
    if not fl.any(): continue
    fl = ni.gaussian_filter1d(ni.binary_dilation(fl, iterations=8).astype('f4'), 4, mode='nearest'); cnt += 1
    rr = int(half + 3)
    for x, y, v, f in zip(X, Y, z, fl):
        if f < .05: continue
        i, j = int(round(x - x0)), int(round(y - y0)); s_ = np.s_[max(0, j - rr):j + rr + 1, max(0, i - rr):i + rr + 1]; d = np.hypot(XX[s_] - x, YY[s_] - y); w = np.clip((half + .7 - d) / .5, 0, 1) * f * np.exp(-(d / half) ** 2 * 3)
        V[s_] += w * v; W[s_] += w
print('levelled streets', cnt)
m_ = np.clip(W * 6, 0, 1); h = np.where((W > 0) & ~BU, h * (1 - m_) + V / np.maximum(W, 1e-6) * m_, h)
# what is still a bank under the asphalt is drawn together to one wall
g_ = np.hypot(*np.gradient(ni.gaussian_filter(h, .5))); sb = ni.binary_dilation(ni.binary_opening(asph & (g_ > .3)), iterations=1) & asph & ~BU; calm = asph & ~sb & (g_ < .2) & ~kd
ix = ni.distance_transform_edt(~calm, return_distances=False, return_indices=True); h = np.where(sb, h[tuple(ix)], h)
low = asph & ~BU & (ni.maximum_filter(h, 5) - ni.minimum_filter(h, 5) < 1.3) & (np.hypot(*np.gradient(h)) > .3); low = ni.binary_dilation(low, iterations=5) & asph & ~BU; h = np.where(low, flat(h, asph & ~BU & (ni.maximum_filter(h, 7) - ni.minimum_filter(h, 7) < 1.6), 2.2), h) # a small difference between two lanes is a slope, not a step
h = np.where(keep, h_, h)
# a pavement lies level beside its street: where the scan lets the bank begin at the kerb, the bank is pushed back to a wall three metres out
_g = np.hypot(*np.gradient(h)); _ok = asph & (_g < .16) & ~BU; _d, _i = ni.distance_transform_edt(~_ok, return_indices=True); _ds = ni.distance_transform_edt(~asph); _r = h[tuple(_i)] + .02 * _d
_near = ~asph & ~BU & land & ~keep & (_ds < 3.9) & (_d < 5.5); _df = h - _r; _st = _near & (np.abs(_df) > .3) & (np.abs(_df) < 9); _w = np.clip((3.7 - _ds) / 1.1, 0, 1); _hn = h * (1 - _w) + _r * _w
_reg = ni.binary_opening(ni.binary_dilation(_st, iterations=2) & _near, iterations=1); h = np.where(_reg, _hn, h); print('pavements levelled', int(_reg.sum()), 'cells')
for (xa, ya, xb, yb, z) in [(-136, -81, -106, -58, 3.05), (106, -57, 115, -45, 17.0), (116, -57, 123, -45, 11.6)]: h[int(ya - y0):int(yb - y0) + 1, int(xa - x0):int(xb - x0) + 1] = z  # the mouths of the tunnel under Lindhagensplan
# where a bridge lands the street meets the deck in full width: the scan sagged beside the abutment and left a hole in the roadway
_w3 = ni.binary_dilation(asph, iterations=3)
for d_ in json.load(open(S + 'decks.json')):
    if not d_.get('k') or d_['t'] == 'pont' or d_['t'] == 'erik': continue
    p_ = d_['p']
    for a_, b_ in ((p_[0], p_[min(2, len(p_) - 1)]), (p_[-1], p_[max(-3, -len(p_))])):
        l_ = np.hypot(b_[0] - a_[0], b_[1] - a_[1]) or 1; u_ = ((b_[0] - a_[0]) / l_, (b_[1] - a_[1]) / l_); s_ = (XX - a_[0]) * u_[0] + (YY - a_[1]) * u_[1]; o_ = (YY - a_[1]) * u_[0] - (XX - a_[0]) * u_[1]
        m_ = (s_ > -18) & (s_ < 1.6) & (np.abs(o_) < d_['w'] / 2 + .6) & _w3; t_ = a_[2] - .03 + np.clip((b_[2] - a_[2]) / l_, -.06, .06) * np.minimum(s_, 0); e_ = t_ - h; m_ &= (e_ > -.6) & (e_ < 2.2)
        if m_.sum() < 60: continue
        k_ = np.clip((s_ + 18) / 15, 0, 1); k_ = k_ * k_ * (3 - 2 * k_); print('landing', d_['n'], [round(float(v), 2) for v in (e_[m_].min(), e_[m_].max())]); h = np.where(m_, h + e_ * k_, h)
s_ = (XX > 1832) & (XX < 1893) & (YY > -572) & (YY < -508); h[s_] = np.minimum(h[s_], 2.75); h = np.where(ni.binary_dilation(s_, iterations=4) & ~s_, np.minimum(h, 3.4), h)  # the courtyard of the City Hall is level
# Kungsholms strand at S:t Eriksbron: the houses stand on the quay and the street runs level under the bridge; the old bank was the scan filling in under the deck
from shapely import contains_xy; from shapely.geometry import Polygon as _P
_q = [(602, 498.5), (621, 498.3), (662.6, 482.6), (663.8, 487.6), (685.8, 478.6), (686, 476), (732.4, 460.8), (746.2, 456), (752, 472), (735, 482), (700, 494), (660, 506), (622, 518), (603, 521)]
s_ = contains_xy(_P(_q), XX, YY); print('quay levelled', s_.sum(), round(float(h[s_].max()), 1)); h[s_] = np.minimum(h[s_], 2.05)
import eriksgatan as EG
from shapely.geometry import Point as _Pt
_a, _b = EG.KS.coords[0], EG.KS.coords[-1]; _L = EG.KS.length; _u = ((_b[0] - _a[0]) / _L, (_b[1] - _a[1]) / _L); T_ = (XX - _a[0]) * _u[0] + (YY - _a[1]) * _u[1]; O_ = -(XX - _a[0]) * _u[1] + (YY - _a[1]) * _u[0]  # the walk by the water lies level from the kerb to the edge of the quay
_k = np.arange(0, int(_L) + 1); _pr = ni.gaussian_filter1d(np.array([h[int(round(_a[1] + _u[1] * t + _u[0] * 6 - y0)), int(round(_a[0] + _u[0] * t - _u[1] * 6 - x0))] for t in _k]), 6, mode='nearest')
s_ = (T_ > 3) & (T_ < _L - 3) & (O_ > 5.4) & (O_ < 14.6); h[s_] = np.interp(T_[s_], _k, _pr)
import strand; strand.level(h, x0, y0)
# the corner where the park walk ends and the quay under the bridge begins: paved level out to the water's edge
s_ = (XX > 546) & (XX < 592) & (YY > 526) & (YY < 562) & land & ~asph; s_ &= (XX - 546) * .3 + (YY - 526) > 0; e_ = np.clip((XX - 546) / 6, 0, 1); h = np.where(s_, h + (np.maximum(h, 2.12) - h) * e_, h)
np.save('/tmp/h1.npy', h.astype('f4')); np.save('/tmp/asph1.npy', asph)
# the top of a quay is straight: the ground keeps its height a few metres out past the shoreline, where the wall cuts it off
_in = ras([shore.buffer(-.25)]); _d, _ix = ni.distance_transform_edt(~_in, return_indices=True); h = np.where(~_in & (_d < 4), h[tuple(_ix)], h)
# which tiles need it: the coarse surface is wrong by much on open ground
err = np.abs(h - coarse) * (land & ~BU); q = T // 4
tx, ty = (H['nx'] - 1) // q, (H['ny'] - 1) // q; need = np.zeros((ty, tx), bool)
for j in range(ty):
    for i in range(tx):
        s = np.s_[j * T:(j + 1) * T + 1, i * T:(i + 1) * T + 1]; e = err[s]; a = asph[s]
        need[j, i] = (e > .45).sum() > 60 or ((e > .22) & a).sum() > 40
for x_, y_ in [(1840, -530), (1870, -530), (1840, -560), (1880, -560)]: need[int((y_ - y0) // T), int((x_ - x0) // T)] = True
print('tiles', need.sum(), 'of', (np.add.reduceat(np.add.reduceat(land, np.arange(0, ty * T, T), 0), np.arange(0, tx * T, T), 1) > 0).sum(), need.shape)
# blend to the coarse surface at borders to tiles that stay coarse
full = np.kron(need, np.ones((T, T), bool)); full = np.pad(full, ((0, ny - full.shape[0]), (0, nx - full.shape[1])))
near = np.kron(need, np.ones((T, T), bool)); 
d = ni.distance_transform_edt(np.pad(full, 0)); w = np.clip((d - 1.01) / 5, 0, 1); out = h * w + coarse * (1 - w)
tiles = []; Q = []
for j in range(ty):
    for i in range(tx):
        if not need[j, i]: continue
        s = out[j * T:(j + 1) * T + 1, i * T:(i + 1) * T + 1].copy()
        for (dj, di), e in (((0, 1), np.s_[:, -1]), ((1, 0), np.s_[-1, :])): # the shared border belongs to the next tile
            jj, ii = j + dj, i + di
            if not (jj < ty and ii < tx and need[jj, ii]): s[e] = coarse[j * T:(j + 1) * T + 1, i * T:(i + 1) * T + 1][e]
        if not (j + 1 < ty and i + 1 < tx and need[j + 1, i + 1]): s[-1, -1] = coarse[(j + 1) * T, (i + 1) * T]
        tiles.append([i, j]); Q.append(np.round(s * 100).astype('<i2'))
json.dump({'t': T, 'q': q, 'tiles': tiles, 'b': base64.b64encode(np.array(Q).tobytes()).decode()}, open(S + 'ground.json', 'w'), separators=(',', ':'))
np.save('/tmp/hfin.npy', np.where(full, out, coarse).astype('f4'))
import os; print(len(tiles), os.path.getsize(S + 'ground.json') / 1e6, 'MB')
