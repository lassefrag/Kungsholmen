"""Bridges: axis from the map, width and deck height from the laser scan's bridge returns -> site/decks.json
decks: [{n name, t type, w width, p [x,y,z every ~4 m], k 1 if you can walk on it}]"""
import sys, json, math, numpy as np
sys.path.insert(0, '/tmp'); sys.path.insert(0, '/home/claude/kgame/lm')
from geo import R, sample, WATER, sweref_to_game, LON0, LAT0, KX, KY
from scipy import ndimage as ni
J = json.load(open('/home/claude/kgame/data/export.geojson'))['features']
xy = lambda c: ((c[0] - LON0) * KX, (c[1] - LAT0) * KY)
BR = R['br']; dtm = np.nan_to_num(R['dtm'], nan=WATER)
W = [([xy(c) for c in f['geometry']['coordinates']], f['properties']) for f in J if f['geometry']['type'] == 'LineString' and 'highway' in f['properties']]
def way(name, x, y, hw=None, tol=60):  # the bridge way called name that starts nearest (x, y)
    b = None
    for q, p in W:
        if (name and p.get('name') != name) or p.get('bridge') in (None, 'no') or (hw and p['highway'] != hw): continue
        d = math.dist(q[0], (x, y))
        if d < tol and (b is None or d < b[0]): b = (d, q)
    if not b: raise SystemExit(('no way', name, x, y))
    return b[1]
def chain(*ws):
    o = list(ws[0])
    for w in ws[1:]:
        if math.dist(o[-1], w[-1]) < math.dist(o[-1], w[0]): w = w[::-1]
        o += w[1:] if math.dist(o[-1], w[0]) < 2 else w
    return o
REP = []
def stations(p, step=4.):
    p = np.array(p); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = np.linspace(0, s[-1], max(2, int(round(s[-1] / step)) + 1))
    return np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], t
def deck(p, half=22, ext=0, wmax=60, wfix=None, center=True, shift=0, z=None, **kw):
    if z is not None: # given by hand: [(along 0..1, height)] or from the ground at the ends
        q, t = stations([tuple(a) for a in p]); g = sample(dtm, q[:, 0], q[:, 1]) - WATER; Z = np.interp(t / t[-1], [a for a, _ in z], [b for _, b in z]); return q, Z, wfix, g, 1, (0, 0)
    p = [tuple(q) for q in p]
    if ext:
        a, b = np.array(p[0]), np.array(p[1]); u = (a - b) / np.hypot(*(a - b)); p = [tuple(a + u * ext)] + p
        a, b = np.array(p[-1]), np.array(p[-2]); u = (a - b) / np.hypot(*(a - b)); p = p + [tuple(a + u * ext)]
    q, t = stations(p); d = np.gradient(q, axis=0); d /= np.hypot(*d.T)[:, None]; n = np.c_[-d[:, 1], d[:, 0]]; o = np.arange(-half, half + .1, .5)
    X = q[:, None, 0] + n[:, None, 0] * o; Y = q[:, None, 1] + n[:, None, 1] * o; Z = sample(BR, X, Y, nearest=True); ok = Z > -900
    lo, hi, z = [], [], []
    c0 = len(o) // 2
    for i in range(len(q)):
        k = np.nonzero(ok[i])[0]
        if len(k) < 6: lo.append(np.nan); hi.append(np.nan); z.append(np.nan); continue
        # the run of returns that holds the axis, gaps up to 2.5 m bridged
        c = k[np.argmin(abs(k - c0))]; a = b = c
        for j in k[k > c]:
            if j - b > 5: break
            b = j
        for j in k[k < c][::-1]:
            if a - j > 5: break
            a = j
        lo.append(o[a]); hi.append(o[b]); z.append(np.percentile(Z[i, a:b + 1][ok[i, a:b + 1]], 35) - WATER)
    lo, hi, z = map(np.array, (lo, hi, z)); good = np.isfinite(z)
    g = sample(dtm, q[:, 0], q[:, 1]) - WATER; z = np.where(good, z, np.nan)
    if good.sum() < 2: raise SystemExit('no returns')
    if ext: # trim to where the scan saw a bridge
        k = np.nonzero(good)[0]; a, b = k[0], k[-1] + 1; q, t, d, n, lo, hi, z, g, good = q[a:b], t[a:b] - t[a], d[a:b], n[a:b], lo[a:b], hi[a:b], z[a:b], g[a:b], good[a:b]
    if 'cut' in kw:
        k = np.array([kw['cut'](*a) for a in q]); q, t, d, n, lo, hi, z, g, good = q[k], t[k], d[k], n[k], lo[k], hi[k], z[k], g[k], good[k]; t = t - t[0]
    L, Hh = np.nanmedian(lo), np.nanmedian(hi); off = (L + Hh) / 2 if center else 0; w = min(wmax, Hh - L + .5) if wfix is None else wfix
    ends = [i for i in (0, len(q) - 1) if not good[i]]
    zz = z.copy(); zz[[0, -1]] = np.where(np.isfinite(zz[[0, -1]]), zz[[0, -1]], g[[0, -1]])
    zz = np.interp(t, t[np.isfinite(zz)], zz[np.isfinite(zz)]); zz = ni.median_filter(zz, 7, mode='nearest'); zz = ni.gaussian_filter1d(zz, 2, mode='nearest')
    q = q + n * off
    fine = np.load('/tmp/hfin.npy', mmap_mode='r'); HG = json.load(open('/home/claude/kreal/site/kungsholmen.json'))['heights']
    def gf(x, y): i, j = int(round(x - HG['x0'])), int(round(y - HG['y0'])); return float(fine[j, i]) if 0 <= i < fine.shape[1] and 0 <= j < fine.shape[0] else float(sample(dtm, x, y) - WATER)
    for e, sg in ((0, -1), (-1, 1)): # meet the street at the ends
        gg = max(gf(*(q[e] + d[e] * sg * m + n[e] * c)) for m in (2, 4, 6) for c in (-3, 0, 3)); kw.setdefault('rep', []).append(round(gg - zz[e], 1))
        if abs(gg - zz[e]) < 1.6: k = min(8, len(zz) // 3); f = np.linspace(1, 0, k); zz[e if e == 0 else slice(-k, None)] if 0 else None; D_ = gg - zz[e]; zz[:k] += D_ * f if e == 0 else 0; zz[len(zz) - k:] += D_ * f[::-1] if e else 0
    REP.append(kw['rep'])
    return q, zz, w, g, good.mean(), (round(L, 1), round(Hh, 1))
B = [ # name, type, walkable, axis, options
 ('Västerbron', 'vaster', 1, lambda: way('Västerbron', 109, -623), {'ext': 70, 'arch': 1, 'shut': [1]}),
 ('Lilla Västerbron', 'conc', 1, lambda: chain(way('Lilla Västerbron', 41, -169), way('Lilla Västerbron', -20, -329), way('Lilla Västerbron', -41, -382)) , {'ext': 40}),
 ('Lindhagensplan ost', 'conc', 1, lambda: [(-121, -49), (-121, -93)], {'wfix': 36, 'z': [(0, 9.0), (1, 8.7)], 'solid': 1}),
 ('Gjörwellsgatan', 'conc', 1, lambda: way('Gjörwellsgatan', -107, -263), {'ext': 12}),
 ('Lindhagensplan', 'conc', 1, lambda: way('Lindhagensplan', -198, -62), {'ext': 8, 'half': 14}),
 ('Tranebergsbron', 'traneberg', 1, lambda: way('Tranebergsbron', -1327, 105), {'half': 32, 'ext': 60, 'shut': [1], 'arch': 1}),
 ('Tunnelbanan', 'metro', 0, lambda: [(-1312, 118), (-1400, 140), (-1500, 152), (-1600, 158), (-1700, 164), (-1830, 160)], {'half': 6, 'ext': 40, 'arch': 1}),
 ('Tunneln', 'tunnel', 1, lambda: [(-114, -69), (0, -60), (122.5, -50.5)], {'wfix': 12.6, 'z': [(0, 3.0), (1, 11.6)]}),
 ('Mariebergsbron', 'conc', 1, lambda: way('Mariebergsbron', -736, -737), {'ext': 12, 'shut': [0]}),
 ('Barnhusbron', 'steel', 1, lambda: way('Barnhusbron', 1358, 267), {'ext': 60, 'shut': [1]}),
 ('Kungsbron', 'conc', 1, lambda: [(1846, 116), (1700, 47), (1640, 8), (1545, -10)], {'shut': [0], 'half': 20}),
 ('Stadshusbron', 'stone', 1, lambda: way('Stadshusbron', 1976, -449), {'ext': 14, 'shut': [0]}),
 ('Klarabergsviadukten', 'conc', 1, lambda: [(1925, -186), (1858, -219), (1760, -266), (1690, -300)], {'half': 24, 'ext': 10, 'shut': [0]}),
 ('Ekelundsbron', 'conc', 1, lambda: way('Ekelundsbron', -535, 951), {'ext': 8, 'shut': [0]}),
 ('Sankt Eriksbron', 'erik', 1, lambda: way('Sankt Eriksbron', 679, 484), {'shut': [1], 'arch': 1, 'ext': 6}),
 ('Pålsundsbron', 'stone', 0, lambda: way('Pålsundsbron', 658, -1318), {}),
 ('Rörstrandsbron', 'thin', 0, lambda: way('Rörstrandsbron', 225, 903), {}),
 ('Alviksbron', 'alvik', 0, lambda: way('Alviksbron', -2240, -501), {}),
 ('Gamla Essinge broväg', 'conc', 0, lambda: way('Gamla Essinge Broväg', -1488, -1068), {}),
 ('Essingeleden', 'moto', 0, lambda: chain(way('Essingeleden', -848, -565), way('Essingeleden', -1002, -700), way('Essingeleden', -1051, -732), way('Essingeleden', -1274, -901), way('Essingeleden', -1411, -1061)), {'half': 34, 'cut': lambda x, y: x < -884, 'open': [0]}),
 ('Karlbergsbron', 'moto', 0, lambda: chain(way('Karlbergsbron', -648, 590), way('Karlbergsbron', -697, 1082) if 0 else way('Tomtebodakurvan', -750, 1249)[::-1]), {'half': 30, 'cut': lambda x, y: y > 962, 'open': [0]}),
 ('Centralbron', 'moto', 0, lambda: chain(way('Centralbron', 2157, -484), ), {}),
]
def along(q, *pts): s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; return [round(float(s[np.argmin(np.hypot(q[:, 0] - x, q[:, 1] - y))]), 1) for x, y in pts]
def _v(q): a = along(q, (205, -815))[0]; return [[a - 168, a, 3.5], [a, a + 204, 3.5]]
def _t(q): a, b = along(q, (-1475, 135), (-1656, 145)); return [[a, b, 2.5]]
ARCH = {'Sankt Eriksbron': lambda q: [[30, 83, 4.5], [83, 136, 4.5]], 'Västerbron': _v, 'Tranebergsbron': _t, 'Tunnelbanan': _t}
if __name__ == '__main__':
    out = []
    for n, t, k, ax, o in B:
        try: q, z, w, g, cov, ex = deck(ax(), **o)
        except SystemExit as e: print(n, 'FAILED', e); continue
        L = np.hypot(*np.diff(q, axis=0).T).sum(); print(REP[-1] if REP else '', f'{n:22s} L{L:6.0f} w{w:5.1f} {ex} cov {cov:.2f} z {z[0]:.1f} max {z.max():.1f} end {z[-1]:.1f} ground {g[0]:.1f} {g[-1]:.1f} from {q[0].round()} to {q[-1].round()}')
        out.append({'n': n, 't': t, 'k': k, 'w': round(float(w), 1), **{a: o[a] for a in ('shut', 'solid', 'open') if a in o}, **({'arch': ARCH[n](q)} if n in ARCH else {}), 'p': [[round(float(a), 2), round(float(b), 2), round(float(c), 2)] for (a, b), c in zip(q, z)]})
    json.dump(out, open('/home/claude/kreal/site/decks.json', 'w'), separators=(',', ':'))
