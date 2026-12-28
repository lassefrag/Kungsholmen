#!/usr/bin/env python3
"""Courtyards and backyards of Kungsholmen: finds the yard space between the houses and lays it out
(lawns, paths, beds, small trees, sheds, bike racks, benches, play corners). Writes site/gardar.json.
All coordinates in the output are integers in decimetres (x east, y north); angles in degrees."""
import os, sys, json, math, base64, random, zlib
import numpy as np, cv2
import shapely
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely import affinity, STRtree

HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.join(HERE, 'site')
sys.path.insert(0, '/tmp'); sys.path.insert(0, '/home/claude/kgame/lm'); import kmap

D = json.load(open(os.path.join(SITE, 'kungsholmen.json')))
def P(a): return [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
def poly(p, holes=()):
    q = Polygon(P(p), [P(h) for h in holes if len(h) >= 6])
    return q if q.is_valid else q.buffer(0)

# ---------- the ground, as in world.js (1 m tiles where they exist, else the 4 m grid)
H = D['heights']; HV = np.frombuffer(base64.b64decode(H['b64']), '<i2').reshape(H['ny'], H['nx']) / 10
FG = json.load(open(os.path.join(SITE, 'ground.json'))); FT = FG['t']
FV = np.frombuffer(base64.b64decode(FG['b']), '<i2').reshape(-1, FT + 1, FT + 1) / 100
FMAP = {(i, j): k for k, (i, j) in enumerate(FG['tiles'])}
def gbase(x, y):
    ux, uy = x - H['x0'], y - H['y0']
    ti, tj = int(ux // FT), int(uy // FT); k = FMAP.get((ti, tj))
    if k is not None:
        lx, ly = ux - ti * FT, uy - tj * FT; i, j = int(lx), int(ly); fx, fy = lx - i, ly - j; a = FV[k]
        return (a[j, i] * (1 - fx) + a[j, i + 1] * fx) * (1 - fy) + (a[j + 1, i] * (1 - fx) + a[j + 1, i + 1] * fx) * fy
    gx = min(max(ux / H['c'], 0), H['nx'] - 1.001); gy = min(max(uy / H['c'], 0), H['ny'] - 1.001)
    i, j = int(gx), int(gy); fx, fy = gx - i, gy - j
    return (HV[j, i] * (1 - fx) + HV[j, i + 1] * fx) * (1 - fy) + (HV[j + 1, i] * (1 - fx) + HV[j + 1, i + 1] * fx) * fy

# ---------- everything that is not a yard
bpolys = [poly(b['p'], b.get('o') or []) for b in D['buildings']]
btree = STRtree(bpolys)
obst = [q.buffer(.6, join_style=2) for q in bpolys]
for a in D['asph']: obst.append(poly(a['p'], a.get('o', [])).buffer(5.5))   # carriageway and the pavement beside it
for r in D['roads']:
    ln = LineString(P(r['p']))
    obst.append(ln.buffer(r['w'] / 2 + .3, cap_style=2))
    if r['k'] == 0 and r.get('n', -1) >= 0: obst.append(ln.buffer(r['w'] / 2 + 8.5))
for p in D.get('parking', []): obst.append(LineString([(p['p'][i], p['p'][i + 1]) for i in range(0, len(p['p']), 2)]).buffer(5))
for a in D['areas']: obst.append(poly(a['p'], a.get('o', [])).buffer(.8))
for a in D['plazas']: obst.append(poly(a['p'], a.get('o', [])).buffer(.8))
for a in D.get('sites', []): obst.append(poly(a['p']).buffer(2))
for a in D.get('piers', []): obst.append(poly(a['p']).buffer(1))
for c in D.get('canopies', []):
    obst.append(Polygon([(c['p'][i] / 10, c['p'][i + 1] / 10) for i in range(0, len(c['p']), 2)]).buffer(1))
for w in D.get('walls', []):
    q = [(w['p'][i], w['p'][i + 1]) for i in range(0, len(w['p']), 2)]
    if len(q) > 1: obst.append(LineString(q).buffer(1.2))
    for s in w.get('st', []): obst.append(Point(s[0], s[1]).buffer(4))
for m in D.get('mways', []): obst.append(LineString(P(m['p'])).buffer(9))
for c in D.get('cycle', []): obst.append(LineString([(c['p'][i], c['p'][i + 1]) for i in range(0, len(c['p']), 2)]).buffer(2))
for g in D.get('graves', []): obst.append(Point(g[0], g[1]).buffer(5))
# metro stairs and garage doors (same list as gatan.js)
ENTR = [(1055,-219),(1111,-226),(1100,-263),(1333,-121),(1385,-233),(389,-7),(373,14),(442,118),(88,-12),(-325,491),(-320,495),(-473,674),(-369,-59),(-367,-151),(-383,-138),(-1110,57),(1139,-100),(1188,115),(661,167),(1479,-8),(185,-121),(686,266),(1327,-154),(-458,-598),(-682,550),(566,349),(-553,637),(-648,498),(-655,571),(88,2),(-287,251),(20,638),(32,223),(-28,245)]
for e in ENTR: obst.append(Point(e).buffer(7))
# places built by their own modules
for b in [(1720, -660, 1950, -470), (895, -440, 1090, -300), (1440, -410, 1545, -310)]: obst.append(box(*b))
island = poly(D['island']['p']).buffer(-4)
print('union of obstacles...', flush=True)
blocked = unary_union(obst)
free = island.difference(blocked)
# cut off hairline connections
free = free.buffer(-.9, join_style=2).buffer(.9, join_style=2).intersection(free)
parts = [g for g in getattr(free, 'geoms', [free]) if g.area > 60]
print(len(parts), 'free pieces', flush=True)

# ---------- is it a yard: houses all round
def enclosed(g):
    rng = random.Random(int(g.area * 7))
    x0, y0, x1, y1 = g.bounds; pts = [g.representative_point()]; pg = prep(g)
    for _ in range(400):
        p = Point(rng.uniform(x0, x1), rng.uniform(y0, y1))
        if pg.contains(p): pts.append(p)
        if len(pts) >= 14: break
    rays = []
    for p in pts:
        for k in range(12):
            a = k / 12 * 2 * math.pi; rays.append(LineString([(p.x, p.y), (p.x + 38 * math.cos(a), p.y + 38 * math.sin(a))]))
    hit = btree.query(np.array(rays), predicate='intersects')
    return len(set(hit[0])) / len(rays)
def wallshare(g):
    ring = g.exterior; n = max(8, int(ring.length / 2))
    pts = shapely.points([ring.interpolate(i / n, normalized=True).coords[0] for i in range(n)])
    hit = btree.query(pts, predicate='dwithin', distance=1.3)
    return len(set(hit[0])) / n

yards = []
for g in parts:
    if g.area > 30000: continue
    g = Polygon(g.exterior, [i for i in g.interiors if Polygon(i).area > 2]).simplify(.3)
    if not g.is_valid: g = g.buffer(0)
    for q in getattr(g, 'geoms', [g]):
        if q.area < 60: continue
        e, w = enclosed(q), wallshare(q)
        if (e >= .6 and w >= .3) or (e >= .48 and w >= .55): yards.append(q)
print(len(yards), 'yards before slope', flush=True)

def steep_cut(g):
    x0, y0, x1, y1 = g.bounds; bad = []; n = 0; tot = 0; pg = prep(g)
    for x in np.arange(x0, x1, 3):
        for y in np.arange(y0, y1, 3):
            cx, cy = x + 1.5, y + 1.5
            if not pg.contains(Point(cx, cy)): continue
            tot += 1
            gx = (gbase(cx + 1.5, cy) - gbase(cx - 1.5, cy)) / 3; gy = (gbase(cx, cy + 1.5) - gbase(cx, cy - 1.5)) / 3
            if math.hypot(gx, gy) > .12: bad.append(box(x, y, x + 3, y + 3)); n += 1
    if not bad: return [g]
    if n > tot * .5: return []
    r = g.difference(unary_union(bad))
    return [q for q in getattr(r, 'geoms', [r]) if isinstance(q, Polygon) and q.area > 60]
yards = [q for g in yards for q in steep_cut(g)]
print(len(yards), 'yards', flush=True)

# ---------- things already standing there
def pts_tree(a): return STRtree([Point(p) for p in a]) if a else None
trees = P(D['trees']); benches = [(b[0] / 10, b[1] / 10) for b in D['benches']]
existing = [(p, 1.6) for p in trees] + [(p, 1.3) for p in benches] + [((l[0], l[1]), .7) for l in D['lamps']] + \
           [((b[0], b[1]), 3.2) for b in D['bikes']] + [((s[0], s[1]), 3.5) for s in D.get('seating', [])]
ex_tree = STRtree([Point(p).buffer(r) for p, r in existing])
doors = [(d[0], d[1]) for d in D['doors']]; dtree = STRtree([Point(p) for p in doors])
passg = [LineString([(p[i], p[i + 1]) for i in range(0, len(p), 2)]) for p in D['passages']]; ptree = STRtree(passg)

def aerial(g):
    """share of the yard that is green in the aerial photo, how bright it is, and the green mask"""
    S = 2.0; x0, y0, x1, y1 = g.bounds; x0 -= 1; y0 -= 1; x1 += 1; y1 += 1
    im = kmap.crop(x0, y0, x1, y1, S).astype(np.float32)          # RGB (the mosaic is stored RGB)
    h, w = im.shape[:2]
    R, G, B = im[..., 0], im[..., 1], im[..., 2]
    s = R + G + B + 1
    green = ((G / s > .352) & (G > B * 1.06) & (G >= R * .98) & (G > 38)).astype(np.uint8)
    green = cv2.morphologyEx(green, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    m = np.zeros((h, w), np.uint8)
    T = lambda ring: np.array([[(x - x0) * S, (y1 - y) * S] for x, y in ring.coords], np.int32)
    cv2.fillPoly(m, [T(g.exterior)], 1)
    for i in g.interiors: cv2.fillPoly(m, [T(i)], 0)
    n = max(1, int(m.sum()))
    frac = float((green & m).sum()) / n
    lum = float(np.median(s[m > 0] / 3)) if m.sum() else 0
    cs, _ = cv2.findContours(cv2.dilate(green & m, np.ones((5, 5), np.uint8)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    gp = [Polygon([(x0 + p[0][0] / S, y1 - p[0][1] / S) for p in c]).buffer(.6).buffer(-.3) for c in cs if len(c) >= 3 and cv2.contourArea(c) > 12]
    return frac, lum, unary_union(gp) if gp else Polygon()

def polys(g): return [q for q in getattr(g, 'geoms', [g]) if isinstance(q, Polygon) and not q.is_empty]
def rounded(g, r):
    """open (rounds the outer corners, drops slivers) then close a little"""
    return g.buffer(-r, join_style=1).buffer(r, join_style=1)

def frame_angle(g):
    """the direction of the walls around the yard, 0..90 degrees, length weighted"""
    c = list(g.exterior.coords); sx = sy = 0
    for a, b in zip(c, c[1:]):
        L = math.dist(a, b)
        if L < 1.5: continue
        t = math.atan2(b[1] - a[1], b[0] - a[0]) * 4; sx += L * L * math.cos(t); sy += L * L * math.sin(t)
    return math.atan2(sy, sx) / 4

def lay(yi, g):
    cx, cy = g.centroid.x, g.centroid.y
    rng = random.Random(zlib.crc32(f'{round(cx)},{round(cy)}'.encode()))
    ang = frame_angle(g); ca, sa = math.cos(ang), math.sin(ang)
    A = g.area
    pg = prep(g)
    frac, lum, green = aerial(g)
    out = {'L': [], 'G': [], 'V': [], 'B': [], 'I': []}
    occ = []        # footprints taken
    keep = []       # must stay clear (doors, passages)
    near_d = [doors[i] for i in dtree.query(g, predicate='dwithin', distance=2.5)]
    near_p = [passg[i] for i in ptree.query(g, predicate='dwithin', distance=4)]
    for d in near_d: keep.append(Point(d).buffer(1.9))
    for p in near_p: keep.append(p.buffer(2.0))
    ex = [ex_tree.geometries[i] for i in ex_tree.query(g, predicate='intersects')]
    keepU = prep(unary_union(keep)) if keep else None
    occ.extend(ex)

    hub = shapely.maximum_inscribed_circle(g, tolerance=.5)
    hp = Point(hub.coords[0]); R = hub.length        # clear radius at the middle

    # wall samples: point on the yard's edge, inward normal, whether a house is right behind
    edge = []
    for ring in [g.exterior, *g.interiors]:
        L = ring.length; n = int(L / 1.1)
        for i in range(n):
            t = (i + .5) * L / n; p = ring.interpolate(t); q = ring.interpolate(min(L, t + .5)); o = ring.interpolate(max(0, t - .5))
            dx, dy = q.x - o.x, q.y - o.y; l = math.hypot(dx, dy) or 1; nx, ny = -dy / l, dx / l
            if not pg.contains(Point(p.x + nx * .4, p.y + ny * .4)): nx, ny = -nx, -ny
            if not pg.contains(Point(p.x + nx * .4, p.y + ny * .4)): continue
            wall = len(btree.query(Point(p.x - nx * .3, p.y - ny * .3), predicate='dwithin', distance=.7)) > 0
            edge.append((p.x, p.y, nx, ny, wall, t))

    def clear_of(shape, pad=0):
        if keepU and keepU.intersects(shape): return False
        s = shape.buffer(pad) if pad else shape
        return not any(s.intersects(o) for o in occ)

    # ---- paths: from the ways in, to the middle
    entries = []
    for d in near_d:
        q = shapely.ops.nearest_points(g.buffer(-.2), Point(d))[0]; entries.append(((q.x, q.y), d))
    for p in near_p:
        a, b = p.coords[0], p.coords[-1]
        e = min((a, b), key=lambda c: g.distance(Point(c)))
        q = shapely.ops.nearest_points(g.buffer(-.2), Point(e))[0]; entries.append(((q.x, q.y), None))
    want = 2 if A < 250 else 3 if A < 900 else 5
    walls = [e for e in edge if e[4]]
    tries = 0
    while len(entries) < want and walls and tries < 60:
        tries += 1
        e = rng.choice(walls); p = (e[0] + e[2] * .1, e[1] + e[3] * .1)
        if all(math.dist(p, q[0]) > max(7, math.sqrt(A) * .45) for q in entries):
            # straight out from the wall
            entries.append((p, (e[0] - e[2] * .6, e[1] - e[3] * .6)))
    pw = 1.3 if A < 400 else 1.6
    paths = []
    inner = prep(g.buffer(.15))
    hubp = (hp.x, hp.y)
    for (p, d) in entries:
        lx, ly = p[0] * ca + p[1] * sa, -p[0] * sa + p[1] * ca
        hx, hy = hubp[0] * ca + hubp[1] * sa, -hubp[0] * sa + hubp[1] * ca
        W = lambda u, v: (u * ca - v * sa, u * sa + v * ca)
        for line in ([p, W(lx, hy), hubp], [p, W(hx, ly), hubp], [p, hubp]):
            ls = LineString(line)
            if ls.length > 1 and inner.contains(ls): paths.append(ls); break
    path_gravel = rng.random() < .55
    pathU = unary_union([l.buffer(pw / 2, cap_style=2, join_style=1) for l in paths]) if paths else Polygon()
    # the little square in the middle
    plaza = Polygon()
    if R > 3.4 and A > 160:
        r = min(3.6, R * .5)
        if rng.random() < .45: plaza = hp.buffer(r, 4)
        else: plaza = affinity.rotate(box(hp.x - r, hp.y - r * .75, hp.x + r, hp.y + r * .75), math.degrees(ang), origin=hp).buffer(-.5).buffer(.5)
    paved = unary_union([pathU, plaza]).intersection(g.buffer(-.05))

    # ---- a shed for bins and recycling against a wall
    def wall_spot(w, d, pad=.3, need=2.2, cand=None, allow_path=False, tries=80):
        cand = list(cand if cand is not None else [e for e in edge if e[4]])
        rng.shuffle(cand)
        for e in cand[:tries]:
            px, py, nx, ny = e[:4]
            off = .15 + d / 2
            x, y = px + nx * off, py + ny * off
            a = math.atan2(nx, -ny); ux, uy = math.cos(a), math.sin(a)
            fp = Polygon([(x + ux * s * w / 2 + nx * t * d / 2, y + uy * s * w / 2 + ny * t * d / 2) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
            if not pg.contains(fp): continue
            if need and not pg.contains(Point(x + nx * (d / 2 + need), y + ny * (d / 2 + need))): continue
            if not clear_of(fp, pad): continue
            if not allow_path and paved.intersects(fp): continue
            return x, y, a, fp
        return None
    def item(t, x, y, a, *v): out['I'].append([t, round(x * 10), round(y * 10), round(math.degrees(a)) % 360, *v])

    if A > 200:
        for w, d in ((4.4, 2.4), (3.2, 2.2), (2.4, 1.8)):
            s = wall_spot(w, d)
            if s:
                item(0, s[0], s[1], s[2], round(w * 10), round(d * 10), rng.randrange(6)); occ.append(s[3]); break
    # ---- bike racks near the doors
    nr = 0 if A < 90 else 1 if A < 450 else 2 if A < 1400 else 3
    ent_pts = [p for p, _ in entries]
    for k in range(nr):
        for w in (4.0, 2.6):
            near = sorted([e for e in edge if e[4]], key=lambda e: min((math.dist(e[:2], p) for p in ent_pts), default=0) + rng.random() * 6)
            s = wall_spot(w, 1.9, need=1.5, cand=near[:40])
            if s:
                item(1, s[0], s[1], s[2], round(w * 10), rng.randrange(100)); occ.append(s[3]); break

    open_in = g.buffer(-1.8)
    def open_spot(r, n=60, where=None, pad=0, avoid_paved=True):
        area = where if where is not None else open_in
        if area.is_empty: return None
        x0, y0, x1, y1 = area.bounds; pa = prep(area)
        for _ in range(n):
            x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
            if not pa.contains(Point(x, y)): continue
            c = Point(x, y).buffer(r, 4)
            if not pg.contains(c) or not clear_of(c, pad) or (avoid_paved and paved.intersects(c)): continue
            return x, y, c
        return None

    playrect = Polygon()
    # ---- a play corner in some of the bigger yards
    if A > 500 and R > 4.2 and rng.random() < (.3 if A < 1200 else .55):
        for r in (3.8, 3.1):
            s = open_spot(r, 200)
            if s:
                x, y, c = s; occ.append(c); playrect = c
                sx, sy = x - ca * r * .3, y - sa * r * .3
                item(11, sx, sy, ang, round(min(3.0, r * .8) * 10))              # sandpit
                item(12, x + ca * r * .55 - sa * r * .2, y + sa * r * .55 + ca * r * .2, ang + math.pi / 2)   # swings
                if r > 3.5: item(13, x - sa * r * .6, y + ca * r * .6, ang)      # slide
                break

    # ---- table with benches, benches facing the middle
    if A > 230:
        where = hp.buffer(max(1.5, min(9, R))).intersection(open_in)
        s = open_spot(1.5, 120, where=where if rng.random() < .6 else None)
        if s:
            item(3, s[0], s[1], ang + (math.pi / 2 if rng.random() < .5 else 0)); occ.append(s[2])
    nb = 0 if A < 110 else 1 if A < 400 else 2 if A < 1200 else 4
    if nb and not paved.is_empty:
        ring = [l for q in polys(paved) for l in [q.exterior]]
        for k in range(nb * 30):
            if nb <= 0 or not ring: break
            l = rng.choice(ring); t = rng.random() * l.length; p = l.interpolate(t); q = l.interpolate((t + .4) % l.length)
            dx, dy = q.x - p.x, q.y - p.y; L = math.hypot(dx, dy) or 1; nx, ny = -dy / L, dx / L
            if paved.contains(Point(p.x + nx * .3, p.y + ny * .3)): nx, ny = -nx, -ny
            x, y = p.x + nx * .5, p.y + ny * .5
            c = Point(x, y).buffer(.95, 4)
            if not pg.contains(c) or not clear_of(c) or paved.intersects(Point(x, y).buffer(.4)): continue
            item(2, x, y, math.atan2(-nx, ny)); occ.append(c); nb -= 1     # seat faces the paving
    # ---- carpet beating frame
    if A > 280 and rng.random() < .45:
        s = open_spot(1.5, 60)
        if s: item(5, s[0], s[1], ang + (math.pi / 2 if rng.random() < .5 else 0)); occ.append(s[2])

    # ---- lawns
    base = g.buffer(-1.45, join_style=2)
    hard_cut = unary_union([paved.buffer(.12), playrect.buffer(.3)] + [Polygon(o.exterior).buffer(.25) for o in occ if o.area > 3])
    lit = lum > 92
    lawn = base.difference(hard_cut)
    kind = 'plan'
    if frac > .55: kind = 'green'
    elif frac > .12: kind = 'part'; seen = lawn.intersection(green.buffer(1.6)); lawn = seen if seen.area > max(12, lawn.area * .22) else lawn
    elif lit and frac < .05 and rng.random() < .6: kind = 'hard'
    if kind == 'hard':   # a paved yard: only an island of green or two
        isl = []
        for k in range(1 if A < 500 else 2):
            s = open_spot(min(3.2, max(1.4, R * .45)), 80)
            if s: isl.append(affinity.rotate(box(s[0] - 3, s[1] - 1.8, s[0] + 3, s[1] + 1.8), math.degrees(ang)).intersection(s[2]))
        lawn = unary_union(isl) if isl else Polygon()
    elif kind == 'plan' and A > 350 and rng.random() < .5:
        # part of the yard is gravel rather than grass
        x0, y0, x1, y1 = g.bounds
        cut = affinity.rotate(box(x0 - 30, y0 - 30, cx + rng.uniform(-3, 3), y1 + 30), math.degrees(ang), origin=(cx, cy))
        gravel = lawn.intersection(cut)
        lawn = lawn.difference(cut.buffer(.5))
        for q in polys(rounded(gravel, .8).simplify(.25)):
            if q.area > 10: out['G'].append(q)
    lawns = [q for q in polys(rounded(lawn, .9).simplify(.3)) if q.area > 7]
    out['L'] = lawns
    lawnU = unary_union(lawns) if lawns else Polygon()
    for q in polys(paved.simplify(.2)):
        if q.area > 2: out['G' if path_gravel else 'V'].append(q)

    # ---- small trees, in the grass where there is room
    nt = 0 if A < 100 else 1 if A < 300 else 2 if A < 700 else 4 if A < 2000 else 7
    have = len([p for p in trees if pg.contains(Point(p))])
    nt = max(0, nt - have // 2) + (1 if frac > .3 and A > 150 else 0)
    spots = open_in.intersection(lawnU) if not lawnU.is_empty else open_in
    species = rng.sample([0, 1, 2], 3)
    for k in range(nt):
        where = spots.intersection(green) if frac > .12 and k % 2 == 0 else spots
        if where.is_empty or where.area < 3: where = spots
        s = open_spot(1.3, 50, where=where)
        if not s: continue
        x, y, c = s
        item(8, x, y, rng.random() * 6.28, species[k % (2 if A < 700 else 3)], rng.randrange(80, 125)); occ.append(Point(x, y).buffer(1.6, 4))

    # ---- beds with shrubs along the walls, now and then a clipped hedge at the lawn's edge
    run = 0; on = False; line = []
    def flush():
        nonlocal line
        if len(line) >= 3:
            ls = LineString(line).simplify(.15)
            out['B'].append([bed_type] + [round(v * 10) for p in ls.coords for v in p])
        line = []
    prev = None
    bed_type = rng.randrange(3)
    for e in edge:
        px, py, nx, ny, wall, t = e
        x, y = px + nx * .48, py + ny * .48; p = Point(x, y)
        if prev is None or math.dist(prev, (x, y)) > 1.8 or run <= 0:
            flush(); on = not on if prev is not None else rng.random() < .65
            run = rng.randrange(4, 12) if on else rng.randrange(2, 6); bed_type = rng.randrange(3)
        prev = (x, y); run -= 1
        c = p.buffer(.45, 4)
        ok = on and wall and clear_of(c) and not paved.intersects(c) and pg.contains(p) and g.buffer(-.0).distance(p) < .01
        if not ok: flush(); continue
        line.append((x, y))
    flush()
    nh = 0 if A < 250 or kind == 'hard' else rng.randrange(0, 3 if A < 900 else 5)
    for q in rng.sample(lawns, len(lawns)):
        c = list(q.exterior.simplify(.5).coords)
        segs = sorted(zip(c, c[1:]), key=lambda s: -math.dist(*s))
        for a, b in segs[:2]:
            L = math.dist(a, b)
            if nh <= 0 or L < 3.5: continue
            l = min(L - 1.0, rng.uniform(2.5, 7)); ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            nx, ny = -uy, ux
            if not q.contains(Point(mx + nx * .5, my + ny * .5)): nx, ny = -nx, -ny
            mx += nx * .35; my += ny * .35
            ls = LineString([(mx - ux * l / 2, my - uy * l / 2), (mx + ux * l / 2, my + uy * l / 2)])
            f = ls.buffer(.35, cap_style=2)
            if not pg.contains(f.buffer(.6)) or not clear_of(f) or paved.intersects(f): continue
            item(10, mx, my, math.atan2(uy, ux), round(l * 10), rng.randrange(70, 105)); occ.append(f); nh -= 1

    # ---- low path lamps, pots by the doors, planters on paved yards
    for l in paths[:4]:
        if l.length < 7 or A < 180: continue
        t = l.length * .45; p = l.interpolate(t); q = l.interpolate(t + .3)
        dx, dy = q.x - p.x, q.y - p.y; L = math.hypot(dx, dy) or 1
        x, y = p.x - dy / L * (pw / 2 + .22), p.y + dx / L * (pw / 2 + .22)
        c = Point(x, y).buffer(.2, 3)
        if pg.contains(c) and clear_of(c) and not paved.intersects(Point(x, y)): item(7, x, y, 0); occ.append(c)
    for p, d in entries:
        if d is None or rng.random() > .65: continue
        e = min(edge, key=lambda e: math.dist(e[:2], p), default=None)
        if not e or not e[4]: continue
        px, py, nx, ny = e[:4]
        for side in ([-1, 1] if rng.random() < .4 else [rng.choice([-1, 1])]):
            x, y = px + nx * .35 - ny * side * 1.95, py + ny * .35 + nx * side * 1.95
            c = Point(x, y).buffer(.28, 3)
            if g.buffer(.02).contains(c) and clear_of(c) and not paved.intersects(c): item(6, x, y, rng.random() * 6.28, 0, rng.randrange(4)); occ.append(c)
    npl = rng.randrange(1, 4) if kind == 'hard' or (A < 200 and lawnU.area < A * .15) else 0
    for k in range(npl):
        s = wall_spot(1.6, .6, pad=.1, need=1.5)
        if s: item(6, s[0], s[1], s[2], 1, rng.randrange(4)); occ.append(s[3])
    return out, kind, frac, A

# ---------- write
def ring_dm(r):
    c = list(r.coords)[:-1]
    out = []
    for x, y in c:
        v = (round(x * 10), round(y * 10))
        if not out or out[-1] != v: out.append(v)
    return [n for v in out for n in v]
def enc(q): return [ring_dm(q.exterior)] + [ring_dm(i) for i in q.interiors if Polygon(i).area > 1]

result = []; stats = {}
for i, g in enumerate(sorted(yards, key=lambda g: (round(g.centroid.x), round(g.centroid.y)))):
    o, kind, frac, A = lay(i, g)
    c = g.representative_point()
    y = {'c': [round(c.x * 10), round(c.y * 10)], 'a': round(A)}
    for k in 'LGV':
        if o[k]: y[k] = [e for e in (enc(q) for q in o[k]) if len(e[0]) >= 6]
    if o['B']: y['B'] = o['B']
    if o['I']: y['I'] = o['I']
    result.append(y)
    stats[kind] = stats.get(kind, 0) + 1
names = {0: 'shed', 1: 'bikerack', 2: 'bench', 3: 'table', 5: 'beatframe', 6: 'pot/planter', 7: 'lamp', 8: 'tree', 10: 'hedge', 11: 'sandpit', 12: 'swing', 13: 'slide'}
cnt = {}
for y in result:
    for it in y.get('I', []): cnt[names[it[0]]] = cnt.get(names[it[0]], 0) + 1
cnt['bed metres'] = round(sum(sum(math.dist(b[i:i + 2], b[i + 2:i + 4]) for i in range(1, len(b) - 3, 2)) for y in result for b in y.get('B', [])) / 10)
cnt['lawn polygons'] = sum(len(y.get('L', [])) for y in result)
json.dump({'yards': result}, open(os.path.join(SITE, 'gardar.json'), 'w'), separators=(',', ':'))
print('yards', len(result), stats, 'area', sum(y['a'] for y in result))
print(cnt)
print('bytes', os.path.getsize(os.path.join(SITE, 'gardar.json')))

if '--overlay' in sys.argv:
    from PIL import Image, ImageDraw
    spots = [(1000,60),(560,200),(300,150),(1350,-420),(780,-420),(-540,430),(640,-380),(-600,300),(900,250),(1200,100)]
    S = Image.new('RGB', (3000, 1200))
    for n, (X, Y) in enumerate(spots):
        sc = 5; im = Image.fromarray(kmap.crop(X-60, Y-60, X+60, Y+60, sc)).convert('RGB'); d = ImageDraw.Draw(im, 'RGBA')
        T = lambda r: [((r[i]/10-(X-60))*sc, (Y+60-r[i+1]/10)*sc) for i in range(0, len(r), 2)]
        for y in result:
            if abs(y['c'][0]/10-X) > 120 or abs(y['c'][1]/10-Y) > 120: continue
            for k, c in (('L', (90,220,60,110)), ('G', (220,180,110,150)), ('V', (240,240,240,150))):
                for q in y.get(k, []): d.polygon(T(q[0]), fill=c, outline=(255,255,255,200))
            for b in y.get('B', []): d.line(T(b[1:]), fill=(150,70,30,255), width=4)
            for it in y.get('I', []):
                x, yy = T(it[1:3])[0]; col = {0:'red',1:'blue',2:'yellow',3:'orange',8:'darkgreen',11:'magenta',12:'magenta',13:'magenta',10:'green',7:'white'}.get(it[0],'cyan')
                r = {0:9,8:7,11:9}.get(it[0],4); d.ellipse((x-r,yy-r,x+r,yy+r), fill=col)
        d.text((4,4), f'{X},{Y}', fill='yellow'); S.paste(im, (n%5*600, n//5*600))
    S.save('/tmp/g_over.jpg', quality=88)
