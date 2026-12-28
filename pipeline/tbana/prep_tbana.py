"""The open-air green line at Thorildsplan and Kristineberg -> site/tbana.json.
Track centre lines and platforms traced from the aerial photo (trace.py), heights and street clearances from the game's own data (geom.py)."""
import json, math, numpy as np
from geom import D, gbase, SITE
import trace as T

EAST, WEST_A, WEST_B, WEST, END = -127.0, -604.0, -734.0, -1296.5, -1786.0   # portal, portal, portal, bridge abutment, far end of the bridge
SP = {'TH': (-544, -372, -356), 'KR': (-1092, -958, -958)}                   # platform: west tip, east end of the full width, east tip
STEP = 3.0

def line(pts):                      # polyline given east -> west, as y(x)
    P = sorted(pts); return lambda x: float(np.interp(x, [a for a, b in P], [b for a, b in P]))
yN_E, yS_E, yN_W, yS_W = line(T.EN), line(T.ES), line(T.WN), line(T.WS)
def smooth_xy(f, x, r=9):           # round off the corners of the traced polyline
    return float(np.mean([f(x + d) for d in np.linspace(-r, r, 13)]))

# the deck "Tunnelbanan" (to Alvik): the two tracks 2.2 m either side of its centre
deck = next(d for d in json.load(open(SITE + '/decks.json')) if d['t'] == 'metro')['p']
def deck_tracks():
    out = []
    for i, p in enumerate(deck):
        a, b = deck[max(0, i - 1)], deck[min(len(deck) - 1, i + 1)]; tx, ty = b[0] - a[0], b[1] - a[1]; l = math.hypot(tx, ty)
        nx, ny = ty / l, -tx / l    # to the north when heading west
        out.append(((p[0] + nx * 2.2, p[1] + ny * 2.2), (p[0] - nx * 2.2, p[1] - ny * 2.2), p[2] + .22))
    return [o for o in out if o[0][0] > END - 3]

# ---------- heights: top of rail, one profile for the pair
def profile(x_east, x_west, yn, ys):
    n = int((x_east - x_west) / 2) + 1; X = np.linspace(x_east, x_west, n)
    g = []; low = []
    for x in X:
        v = [gbase(x, smooth_xy(f, x) + d) for f in (yn, ys) for d in (-1.2, 0, 1.2)]
        g.append(float(np.percentile(v, 75))); low.append(float(np.median(v)))
    g = np.array(g); low = np.array(low)
    return X, g, low
def envelope(X, g, fixed=()):
    z = g.copy()
    for x0, x1 in fixed:            # spans that are bridged or covered: straight between the two sides
        m = (X <= x0) & (X >= x1)
        if m.any():
            i = np.where(m)[0]; a, b = max(0, i[0] - 1), min(len(X) - 1, i[-1] + 1)
            z[m] = np.interp(np.arange(len(X))[m], [a, b], [z[a], z[b]])
    k = 7
    mx = np.array([z[max(0, i - 3):i + 4].max() for i in range(len(z))])
    pad = np.pad(mx, k, mode='edge'); ker = np.hanning(2 * k + 1); ker /= ker.sum()
    s = np.convolve(pad, ker, 'valid')
    return np.maximum(s, z) + .36
XE, gE, _ = profile(EAST, WEST_A, yN_E, yS_E)
zE = envelope(XE, gE)
XW, gW, _ = profile(WEST_B, WEST, yN_W, yS_W)
zW = envelope(XW, gW, fixed=((-1104, -1144),))
zdeck = deck_tracks()[0][2]
for i, x in enumerate(XW):          # meet the bridge
    f = max(0, min(1, (-1236 - x) / 60)); zW[i] = zW[i] * (1 - f) + zdeck * f

# ---------- the two running tracks, east to west, with a hidden tail into the eastern tunnel and across the covered part
def track(yn_e, yn_w, side):
    p = []
    d = (yn_e(EAST) - yn_e(EAST - 40)) / 40
    for x in np.arange(EAST + 190, EAST, -STEP):     # inside the tunnel: sinks out of the way of the street above
        p.append([x, yn_e(EAST) + d * min(x - EAST, 40), float(zE[0]) - min(9, (x - EAST) * .12)])
    for x in XE: p.append([x, smooth_xy(yn_e, x), float(np.interp(-x, -XE, zE))])
    y0, y1 = p[-1][1], smooth_xy(yn_w, WEST_B)
    for f in np.linspace(0, 1, 22)[1:-1]:
        s = f * f * (3 - 2 * f); x = WEST_A + (WEST_B - WEST_A) * f
        p.append([x, y0 + (y1 - y0) * f + (s - f) * 4, float(zE[-1] * (1 - s) + zW[0] * s)])
    for x in XW: p.append([x, smooth_xy(yn_w, x) if x > WEST + 12 else yn_w(x), float(np.interp(-x, -XW, zW))])
    for o in deck_tracks()[1:]: p.append([o[side][0], o[side][1], o[2]])
    a, b = p[-2], p[-1]; l = math.hypot(b[0] - a[0], b[1] - a[1])
    for k in range(1, 60): p.append([b[0] + (b[0] - a[0]) / l * 3 * k, b[1] + (b[1] - a[1]) / l * 3 * k, b[2]])
    return [[round(float(v), 2) for v in q] for q in p]
TN, TS = track(yN_E, yN_W, 0), track(yS_E, yS_W, 1)

# ---------- streets
roads = [([(r['p'][i] / 10, r['p'][i + 1] / 10) for i in range(0, len(r['p']), 2)], r) for r in D['roads']]
def segd(x, y, a, b):
    ex, ey = b[0] - a[0], b[1] - a[1]; l = ex * ex + ey * ey or 1; t = max(0, min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / l))
    return math.hypot(x - a[0] - ex * t, y - a[1] - ey * t)
near = [(p, r) for p, r in roads if any(-1350 < x < -80 and -180 < y < 160 for x, y in p)]
def on_road(x, y, m=0.0):           # inside a real carriageway (w0 = the width the street really has)
    for p, r in near:
        if r['k'] == 0 and not (r.get('b') and r['n'] >= 0 and D['names'][r['n']] == 'Lindhagensplan'):
            h = (r.get('w0') or r['w']) / 2 + m
            if any(segd(x, y, a, b) < h for a, b in zip(p, p[1:])): return True
    return False
def cross(a, b, c, d):
    o = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return o(a, b, c) * o(a, b, d) < 0 and o(c, d, a) * o(c, d, b) < 0
def crosses_street(a, b):
    return any(cross(a, b, c, d) for p, r in near if not (r['k'] != 0 and all(-106.5 < y < -84 and -430 < x < -380 for x, y in p)) for c, d in zip(p, p[1:]))  # (the stubs on the platform itself do not count)

# ---------- cross-sections of the two open stretches
def section(X, z, yn, ys):
    rows = []; idx = np.arange(0, len(X), 1.5)
    for k in list(idx) + ([len(X) - 1] if idx[-1] < len(X) - 1 else []):
        x = float(np.interp(k, np.arange(len(X)), X)); zr = float(np.interp(k, np.arange(len(X)), z))
        N, S = (x, smooth_xy(yn, x)), (x, smooth_xy(ys, x))
        dx = -6; ty = smooth_xy(yn, x + 3) - smooth_xy(yn, x - 3) + smooth_xy(ys, x + 3) - smooth_xy(ys, x - 3); ty = -ty / 2
        l = math.hypot(dx, ty); nx, ny = ty / l, -dx / l                  # ny > 0: to the north
        if ny < 0: nx, ny = -nx, -ny
        mid = gbase(x, (N[1] + S[1]) / 2)
        bridge = mid < zr - 2.2 and gbase(*N) < zr - 1.8
        row = {'x': round(x, 2), 'z': round(zr, 2), 'n': [round(nx, 3), round(ny, 3)], 'N': round(N[1], 2), 'S': round(S[1], 2), 'br': int(bridge)}
        for key, P, s in (('a', N, 1), ('b', S, -1)):
            e = 2.5
            while e > 1.7 and on_road(P[0] + nx * s * (e + .15), P[1] + ny * s * (e + .15)): e -= .2
            at = lambda o: (P[0] + nx * s * o, P[1] + ny * s * o)
            gp = gbase(*at(e)); gf = gbase(*at(e + .2)); up = max(gbase(*at(e + d)) for d in (.4, 1.0, 1.7))
            top = 0
            if up > zr + .5 and not bridge: top = min(up, zr + 3.6) + .12                            # cut: retaining wall
            base = top if top else (zr - .2 if (bridge or gf < zr - .2) else max(gf, zr - .2))
            row[key] = {'e': round(e, 2), 'g': round(gp, 2), 'w': round(top, 2), 'f': round(base, 2)}
        rows.append(row)
    return rows
SE = section(XE, zE, yN_E, yS_E)
SW = section(XW, zW, yN_W, yS_W)

# ---------- fences (both sides) and what stops you
fences, solids = [], []
for sec in (SE, SW):
    for key, s, tr in (('a', 1, 'N'), ('b', -1, 'S')):
        pts = []
        for r in sec:
            o = r[key]['e'] + .12
            pts.append((r['x'] + r['n'][0] * s * o, r[tr] + r['n'][1] * s * o, r[key]['f'], r['br'], r[key]['g'], r['z']))
        for a, b in zip(pts, pts[1:]):
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            if on_road(mx, my) or crosses_street(a[:2], b[:2]): continue
            fences.append([round(v, 2) for v in (a[0], a[1], a[2], b[0], b[1], b[2])])
            if not (a[3] or b[3]) and min(a[4], b[4]) > min(a[5], b[5]) - 2.6: solids.append([round(v, 2) for v in (a[0], a[1], b[0], b[1])])
# the portals: nobody walks into the tunnels
for sec, i, x in ((SE, 0, EAST), (SE, -1, WEST_A), (SW, 0, WEST_B)):
    r = sec[i]; a = (x, r['N'] + r['a']['e'] + .1); b = (x, r['S'] - r['b']['e'] - .1); solids.append([x, round(a[1], 2), x, round(b[1], 2)])

def portal(sec, i, x, sgn, cap):    # sgn: which way the dark goes (+1 east)
    r = sec[i]; y0, y1 = r['S'] - r['b']['e'], r['N'] + r['a']['e']; z = r['z']
    gm = max(gbase(x + sgn * d, y) for d in (1, 5, 9) for y in np.linspace(y0 - 1, y1 + 1, 9))
    return {'x': x, 'y0': round(y0, 2), 'y1': round(y1, 2), 'z': z, 'top': round(min(cap, max(z + 5.1, gm + .35), z + 7.2), 2), 'd': sgn}
portals = [portal(SE, 0, EAST, 1, 8.0), portal(SE, -1, WEST_A, -1, 99), portal(SW, 0, WEST_B, 1, 99)]

# ---------- platforms: cross-sections west -> east
def platform(name, yn, ys, sec):
    w, e, tip = SP[name]; xs = list(np.arange(w, e, 4.0)) + [e]
    if tip > e: xs += list(np.arange(e + 4, tip, 4.0)) + [tip]
    Z = lambda x: float(np.interp(x, [r['x'] for r in sec][::-1], [r['z'] for r in sec][::-1]))
    out = []
    for x in xs:
        a, b = smooth_xy(yn, x) - 1.53, smooth_xy(ys, x) + 1.53
        if x > e:                   # narrows towards the stair house
            f = (x - e) / (tip - e); c = -89.3; a = a * (1 - f) + (c + 1.6) * f; b = b * (1 - f) + (c - 1.6) * f
            a = min(a, smooth_xy(yn, x) - 1.53)
        out.append([round(float(x), 2), round(a, 2), round(b, 2), round(Z(x) + 1.1, 2)])
    return out
plats = {'TH': platform('TH', yN_E, yS_E, SE), 'KR': platform('KR', yN_W, yS_W, SW)}

# ---------- things of the game standing in the way
corr = [(SE, 2.7), (SW, 2.7)]
def in_corridor(x, y, m):
    for sec, _ in corr:
        if not (sec[-1]['x'] - 2 <= x <= sec[0]['x'] + 2): continue
        X = [r['x'] for r in sec][::-1]; n = float(np.interp(x, X, [r['N'] for r in sec][::-1])); s = float(np.interp(x, X, [r['S'] for r in sec][::-1]))
        if s - m <= y <= n + m: return True
    return False
trees = [[D['trees'][i] / 10, D['trees'][i + 1] / 10] for i in range(0, len(D['trees']), 2) if in_corridor(D['trees'][i] / 10, D['trees'][i + 1] / 10, 4.6)]
lamps = [[l[0], l[1]] for l in D['lamps'] if in_corridor(l[0], l[1], 2.9)]

stops = {'TH': -458, 'KR': -1025}   # middle of the standing train
json.dump({'tn': TN, 'ts': TS, 'sec': [SE, SW], 'fences': fences, 'solids': solids, 'portals': portals, 'plats': plats, 'stops': stops,
           'clip': [EAST, WEST_A, WEST_B, END], 'bridge': WEST, 'trees': trees, 'lamps': lamps},
          open(SITE + '/tbana.json', 'w'), separators=(',', ':'))
print('rows', len(SE), len(SW), 'fences', len(fences), 'solids', len(solids), 'trees', len(trees), 'lamps', len(lamps))
for p in portals: print('portal', p)
print('z east', zE[::20].round(1)); print('z west', zW[::20].round(1))
print('walls', sum(1 for s in (SE, SW) for r in s for k in 'ab' if r[k]['w']), 'bridge rows', sum(r['br'] for s in (SE, SW) for r in s))
