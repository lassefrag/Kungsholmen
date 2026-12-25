"""Convert the Overpass GeoJSON export of Kungsholmen into a compact game data file.
Coordinates: local metres, x east, y north (game uses z = -y), rounded to 0.1 m."""
import json, statistics, math, random, sys, hashlib, os
from shapely.geometry import shape, Polygon, MultiPolygon, LineString, Point, mapping
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.geometry.polygon import orient
from shapely.strtree import STRtree
from shapely import contains_xy, distance, points
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
feats = json.load(open(SRC))['features']
random.seed(7)

island_f = [f for f in feats if f['properties'].get('place') == 'island' and f['properties'].get('name') == 'Kungsholmen'][0]
isl_ll = shape(island_f['geometry'])
LON0, LAT0 = isl_ll.centroid.x, isl_ll.centroid.y
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574

def proj_coords(cs):
    return [((lon - LON0) * KX, (lat - LAT0) * KY) for lon, lat, *_ in cs]

def proj(g):
    t = g['type']; c = g['coordinates']
    if t == 'Point': return Point(proj_coords([c])[0])
    if t == 'LineString': return LineString(proj_coords(c))
    if t == 'Polygon': return Polygon(proj_coords(c[0]), [proj_coords(r) for r in c[1:]])
    if t == 'MultiPolygon': return MultiPolygon([Polygon(proj_coords(p[0]), [proj_coords(r) for r in p[1:]]) for p in c])
    return None

island = proj(island_f['geometry']).buffer(0).simplify(0.4)
island_p = prep(island)
island_wide = prep(island.buffer(4))

def r(v): return round(v * 10)  # decimetres as ints

def ring(cs):
    cs = list(cs)[:-1]
    return [r(v) for xy in cs for v in xy]

def polys(g):
    if g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    if isinstance(g, MultiPolygon): return list(g.geoms)
    if hasattr(g, 'geoms'): return [p for p in g.geoms if isinstance(p, Polygon)]
    return []

def hval(s):
    return int(hashlib.md5(s.encode()).hexdigest()[:8], 16)

def num(v):
    try: return float(str(v).replace(',', '.').split(';')[0].replace('m', '').strip())
    except Exception: return None

# ---------------- buildings
DEF_LEVELS = {'apartments': 6, 'residential': 5, 'office': 6, 'commercial': 5, 'hotel': 6, 'yes': 4,
              'house': 2, 'detached': 2, 'semidetached_house': 2, 'terrace': 3, 'school': 3, 'university': 4,
              'retail': 2, 'church': 4, 'hospital': 5, 'public': 4, 'civic': 4, 'government': 5,
              'shed': 1, 'allotment_house': 1, 'garage': 1, 'garages': 1, 'hut': 1, 'cabin': 1,
              'service': 1, 'kiosk': 1, 'transportation': 1, 'industrial': 3, 'greenhouse': 1}
SKIP_B = {'roof', 'houseboat', 'construction', 'ruins', 'bridge'}
buildings = []
fp_union = []
# facade colours read off Street View (sv/colours.py): where one footprint holds houses of different colours, a corner is
# added on the facade where the colour changes, so each house gets its own wall
_svc = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sv', 'colours.json'))) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sv', 'colours.json')) else {}
_svsplits = [Point(*q) for o in _svc.values() for q in o.get('splits', [])]
def _split_ring(coords):
    pts = list(coords)[:-1]; out_ = []
    for k in range(len(pts)):
        a, c = pts[k], pts[(k + 1) % len(pts)]; out_.append(a); seg = LineString([a, c])
        if seg.length < 3: continue
        ins = sorted((seg.project(q), q) for q in _svsplits if seg.distance(q) < .6 and 1.5 < seg.project(q) < seg.length - 1.5)
        for t, q in ins: pp = seg.interpolate(t); out_.append((pp.x, pp.y))
    return out_ + [out_[0]]
for f in feats:
    p = f['properties']; b = p.get('building')
    if not b or f['geometry']['type'] not in ('Polygon', 'MultiPolygon'): continue
    if b in SKIP_B or p.get('location') == 'underground' or (num(p.get('layer')) or 0) < 0: continue
    g = proj(f['geometry']).buffer(0)
    if g.is_empty or g.area < 6 or not island_p.contains(g.representative_point()): continue
    h = num(p.get('height'))
    lv = num(p.get('building:levels'))
    guessed = h is None and not lv
    # untagged small buildings down on the quay (Preem, kiosks, Mälarpaviljongen) are one storey, not town houses
    if guessed and g.area < 1500 and island.exterior.distance(g) < 22: lv = 1
    if h is None:
        lv = lv if lv else DEF_LEVELS.get(b, 4)
        h = lv * 3.1 + (1.2 if lv >= 3 else 0.6)
    h = max(2.6, min(h, 90))
    lvls = max(1, round(lv if lv else h / 3.2))
    # colour class: -1 = from tag, else palette index chosen in client
    col = p.get('building:colour') or p.get('building:color') or ''
    kind = 0  # 0 town house, 1 office/modern, 2 small hut, 3 landmark/brick
    if b in ('office', 'commercial', 'university', 'hospital', 'retail', 'industrial', 'transportation', 'service', 'government'): kind = 1
    if b in ('shed', 'allotment_house', 'garage', 'garages', 'hut', 'cabin', 'kiosk', 'greenhouse') or h < 4: kind = 2
    if b in ('church', 'townhall', 'cathedral', 'chapel') or p.get('building:material') == 'brick': kind = 3
    for poly in polys(g.simplify(0.25)):
        if poly.area < 6: continue
        poly = poly.buffer(0)
        if not isinstance(poly, Polygon): continue
        poly = orient(Polygon(poly.exterior.coords, [i.coords for i in poly.interiors if Polygon(i).area > 8]), 1.0)
        _va = [sum(q[0] for q in list(poly.exterior.coords)[:-1]) / (len(poly.exterior.coords) - 1), sum(q[1] for q in list(poly.exterior.coords)[:-1]) / (len(poly.exterior.coords) - 1)]
        if _svsplits and any(poly.buffer(1).contains(q) for q in _svsplits): poly = Polygon(_split_ring(poly.exterior.coords), [i.coords for i in poly.interiors])
        sd = num((p.get('start_date') or '')[:4])
        buildings.append({'p': ring(poly.exterior.coords), 'o': [ring(i.coords) for i in poly.interiors],
                          'h': round(h, 1), 'l': lvls, 'k': kind, 'c': col, 's': hval(p.get('@id', '')) % 997,
                          'rc': p.get('roof:colour', ''), 'b': b, 'sd': sd or 0, 'mat': p.get('building:material', ''),
                          **({'rs': p['roof:shape']} if p.get('roof:shape') else {}), **({'rl': num(p.get('roof:levels'))} if num(p.get('roof:levels')) else {}),
                          **({'n': p['name']} if p.get('name') else {}), '_va': _va})
        fp_union.append(poly)
print('buildings', len(buildings))
# real heights and roofs from Lantmäteriet's laser scan (lm/buildings.py); OSM levels stay where they agree
try:
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lm')); from buildings import measure as lm_measure
except Exception as e: lm_measure = None; print('no laser data', e)
if lm_measure:
    nm = 0
    for b, poly in zip(buildings, fp_union):
        m = lm_measure(poly)
        if not m or m['main'] < 2.5: continue
        eave = max(2.4, m['eave']); rise = max(0.0, min(9.0, m['main'] - eave))
        b['h'] = round(eave, 1); b['rr'] = round(rise, 1)
        if abs(b['l'] * 3.1 + 1.2 - eave) > 2.6: b['l'] = max(1, round((eave - .6) / 3.1))
        if rise < 1.0: b['rs'] = 'flat'
        elif b.get('rs') == 'flat': b.pop('rs')
        if 'tower' in m: b['tw'] = {'p': [v for xy in m['tower']['p'] for v in (round(xy[0] * 10), round(xy[1] * 10))], 'h': round(m['tower']['h'], 1)}
        nm += 1
    print('laser heights for', nm, 'of', len(buildings), 'buildings;', sum(1 for b in buildings if 'tw' in b), 'towers')
tree = STRtree(fp_union)
clusters = [c for c in polys(unary_union([q.buffer(.4) for q in fp_union]))]
ctree = STRtree(clusters)
def cluster_info(poly):
    cs = [clusters[j] for j in ctree.query(poly.representative_point())]
    c = next((c for c in cs if c.contains(poly.representative_point())), poly)
    m = c.minimum_rotated_rectangle; xy = list(m.exterior.coords)
    a1, a2 = math.dist(xy[0], xy[1]), math.dist(xy[1], xy[2])
    return c, min(a1, a2), max(a1, a2), c.area / (m.area or 1)
def slab(poly):
    c, cs, cl, cf = cluster_info(poly)
    if c.interiors or c.area > 2600 or b_sd_block(poly): return False
    lam = cf > .7 and cl / max(cs, 1) >= 2.0 and cs < 18
    return lam or poly.centroid.x < 250 or c.area < 700
def b_sd_block(poly): return False
for i, (b, poly) in enumerate(zip(buildings, fp_union)):
    rings = [list(poly.exterior.coords)[:-1]] + [list(r.coords)[:-1] for r in poly.interiors]
    party = []; ei = 0
    cand = [fp_union[j] for j in tree.query(poly.buffer(1)) if j != i]
    for rg in rings:
        for k in range(len(rg)):
            a, c = rg[k], rg[(k + 1) % len(rg)]
            L = math.hypot(c[0] - a[0], c[1] - a[1]) or 1
            mx, my = (a[0] + c[0]) / 2 + (c[1] - a[1]) / L * .8, (a[1] + c[1]) / 2 - (c[0] - a[0]) / L * .8
            if any(q.contains(Point(mx, my)) for q in cand): party.append(ei)
            ei += 1
    b['pe'] = party
    mrr = poly.minimum_rotated_rectangle
    xy = list(mrr.exterior.coords)
    s1, s2 = math.dist(xy[0], xy[1]), math.dist(xy[1], xy[2])
    short, long_ = min(s1, s2), max(s1, s2)
    b['w'] = round(short, 1)
    fill = poly.area / (mrr.area or 1)
    cx = poly.centroid.x
    res = b['b'] in ('apartments', 'residential', 'yes', 'terrace', 'dormitory')
    if b['k'] == 3 or b['mat'] == 'brick': st = 4
    elif b['k'] == 2: st = 3
    elif b['k'] == 1: st = 2
    elif res and (1925 <= b['sd'] <= 1965 or slab(poly)): st = 1
    elif res and b['sd'] >= 1966: st = 2
    else: st = 0
    b['st'] = st
    for k_ in ('b', 'sd', 'mat'): b.pop(k_)
from collections import Counter
print('styles', Counter(b['st'] for b in buildings))
footprints_union = unary_union(fp_union)
footprints = prep(footprints_union.buffer(1.5))

# ---------------- roads
W = {'motorway': 14, 'motorway_link': 7, 'trunk': 12, 'trunk_link': 7, 'primary': 12, 'primary_link': 7,
     'secondary': 11, 'secondary_link': 7, 'tertiary': 9, 'tertiary_link': 6, 'residential': 7,
     'unclassified': 7, 'living_street': 6, 'service': 4, 'busway': 7, 'pedestrian': 4,
     'footway': 2.2, 'cycleway': 2.4, 'path': 1.8, 'steps': 2.2, 'track': 3, 'bridleway': 2}
PED = {'pedestrian', 'footway', 'path', 'steps', 'track', 'bridleway'}
CARW = {'motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link',
        'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'busway'}
PARK_OK = {'lane', 'street_side', 'on_street', 'half_on_kerb', 'on_kerb', 'shoulder'}
fp_all = unary_union(fp_union); fp_tree = STRtree(fp_union)
def clearance(line):
    if line.is_empty or line.length < 1: return 99
    ds = []
    for i in range(int(line.length // 5) + 1):
        pt = line.interpolate(min(line.length, i * 5))
        j = fp_tree.nearest(pt); ds.append(fp_union[j].distance(pt))
    ds.sort(); return ds[max(0, len(ds) // 10)] if ds else 99
def car_profile(p, hw, line):
    ow = 1 if (p.get('oneway') in ('yes', '1', 'true') or p.get('junction') == 'roundabout') else (-1 if p.get('oneway') == '-1' else 0)
    ln = int(num(p.get('lanes')) or (1 if ow else 2))
    sides = {}
    for side in ('left', 'right'):
        v = p.get(f'parking:{side}') or p.get('parking:both')
        if v in PARK_OK: sides[side] = {'parallel': 0, 'diagonal': 1, 'perpendicular': 2}.get(p.get(f'parking:{side}:orientation') or p.get('parking:both:orientation') or 'parallel', 0)
    tagged = any(k.startswith('parking:') for k in p)
    # assume kerbside parking only on ordinary town streets: never on one-way main roads (dual carriageways like Rålambshovsleden)
    main = hw in ('secondary', 'primary', 'trunk', 'motorway')
    if not sides and not tagged and p.get('bridge') != 'yes' and hw in ('residential', 'tertiary', 'unclassified', 'living_street', 'secondary') and ln <= 2 and not (main and ow) and not (ow and ln >= 2):
        # one-way through roads are mostly halves of dual carriageways: park only at the kerb on the right
        sides = {'right': 0} if (ow and hw in ('tertiary', 'secondary')) else {'left': 0, 'right': 0}
        if ow == -1 and 'right' in sides and len(sides) == 1: sides = {'left': 0}
    pw = lambda o: 2.1 if o == 0 else 4.6
    lw = 3.0 if hw in ('primary', 'secondary', 'trunk') else 2.9
    tw = num(p.get('width'))
    w = tw if (tw and 4 <= tw <= 30) else ln * lw + sum(pw(o) for o in sides.values())
    allowed = 2 * (clearance(line) - 1.9)
    for side in ('right', 'left'):
        if w > allowed and side in sides: w -= pw(sides.pop(side))
    w = max(min(w, allowed), ln * 2.7, 3.2)
    return {'ow': ow, 'ln': ln, 'pl': 1 if 'left' in sides else 0, 'pr': 1 if 'right' in sides else 0,
            'po': max(sides.values()) if sides else 0, 'w': round(w, 2)}
names = []; name_ix = {}
roads = []; plazas = []; car_ways = []; crossings_raw = []; mways = []
passages = []
for f in feats:
    p = f['properties']; hw = p.get('highway'); gt = f['geometry']['type']
    if not hw: continue
    if gt == 'Polygon' and hw in ('pedestrian', 'footway', 'service', 'platform'):
        g = proj(f['geometry']).buffer(0).intersection(island)
        for poly in polys(g):
            if poly.area > 10: plazas.append({'p': ring(poly.exterior.coords), 'o': [ring(i.coords) for i in poly.interiors]})
        continue
    if gt != 'LineString' or hw not in W: continue
    if p.get('tunnel') == 'building_passage' and (num(p.get('layer')) or 0) >= 0:
        pl = proj(f['geometry'])
        if island_wide.intersects(pl): passages.append([round(v, 1) for xy in pl.coords for v in xy])
    if p.get('tunnel') in ('yes', 'building_passage') or (num(p.get('layer')) or 0) < 0 or p.get('indoor') == 'yes': continue
    if p.get('footway') == 'crossing' or p.get('cycleway') == 'crossing':
        crossings_raw.append((proj(f['geometry']), p)); continue
    if p.get('footway') == 'sidewalk' or p.get('path') == 'sidewalk': continue
    line = proj(f['geometry'])
    if hw in ('motorway', 'motorway_link'):  # Essingeleden and its ramps: drawn as a viaduct, kept out of the street network
        cl = line.intersection(island.buffer(40))
        for sg_ in ([cl] if isinstance(cl, LineString) else [q for q in getattr(cl, 'geoms', []) if isinstance(q, LineString)]):
            if sg_.length < 2: continue
            ln_ = int(num(p.get('lanes')) or (1 if hw == 'motorway_link' else 3))
            mways.append({'line': sg_.simplify(.3), 'w': round(ln_ * 3.4 + 1.2, 1), 'ln': ln_, 'br': p.get('bridge') == 'yes', 'layer': int(num(p.get('layer')) or 0)})
        continue
    clipped = line.intersection(island.buffer(3))
    segs = [clipped] if isinstance(clipped, LineString) else [s for s in getattr(clipped, 'geoms', []) if isinstance(s, LineString)]
    nm = p.get('name')
    ni = -1
    if nm and hw not in ('footway', 'path', 'steps', 'cycleway'):
        if nm not in name_ix: name_ix[nm] = len(names); names.append(nm)
        ni = name_ix[nm]
    kind = 1 if hw in PED or hw == 'cycleway' else 0
    if hw == 'steps': kind = 2
    prof = None
    if hw in CARW and segs:
        prof = car_profile(p, hw, max(segs, key=lambda q: q.length))
        car_ways.append((line, prof, hw, p))
        w = prof['w']
    else:
        w = num(p.get('width')) if hw not in PED else None
        w = w if (w and 3 <= w <= 30) else W[hw]
    for s in segs:
        if s.length < 1: continue
        s = s.simplify(0.3)
        rd = {'p': [r(v) for xy in s.coords for v in xy], 'w': w, 'k': kind, 'n': ni, 'b': 1 if p.get('bridge') == 'yes' else 0}
        if prof: rd.update({k: prof[k] for k in ('ow', 'ln', 'pl', 'pr', 'po')}); rd['car'] = 1
        if hw == 'service': rd['sv'] = 1
        roads.append(rd)
print('roads', len(roads), 'plazas', len(plazas), 'names', len(names), 'car ways', len(car_ways))

# ---------------- Stockholms stad's Trafikkontoret open data (sthlm/*.json, cut out by sthlm/extract.py): the parking rules
# (LTFR P tillåten / P-förbud) are drawn along the kerbs, so they tell where the kerb really is. OSM only gives a centre line
# and a guessed width, which made most streets 2-6 m too narrow.
_ST = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sthlm')
def _st(name):
    f = os.path.join(_ST, name + '.json')
    return json.load(open(f)) if os.path.exists(f) else None
_ptill, _pforb = _st('LTFR_P_TILLATEN_GEOM'), _st('LTFR_P_FORBUD_GEOM')
kerb_segs = []
if _ptill and _pforb:
    from shapely.geometry import shape as _shape
    for o in _ptill + _pforb:
        g = _shape(o['g'])
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type != 'LineString': continue
            cs = list(q.coords)
            for a_, b_ in zip(cs, cs[1:]):
                if math.dist(a_, b_) > .5: kerb_segs.append(LineString([a_, b_]))
    _kt = STRtree(kerb_segs)
    _gn = _st('gangnat') or []; walk_segs = []
    for o in _gn:
        g = _shape(o['g'])
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type != 'LineString': continue
            cs = list(q.coords)
            for a_, b_ in zip(cs, cs[1:]):
                if math.dist(a_, b_) > .8: walk_segs.append(LineString([a_, b_]))
    _wt = STRtree(walk_segs) if walk_segs else None
    def walk_dist(m, nx, ny, dx, dy, lo=2.5, hi=16):  # the pavement's centre line, from Trafikkontoret's walking network
        if _wt is None: return None
        ray = LineString([(m.x + nx * lo, m.y + ny * lo), (m.x + nx * hi, m.y + ny * hi)]); best = None
        for i_ in _wt.query(ray):
            sg = walk_segs[i_]; c_ = list(sg.coords); ex, ey = c_[1][0] - c_[0][0], c_[1][1] - c_[0][1]
            if abs(ex * dx + ey * dy) / math.hypot(ex, ey) < .92: continue
            q_ = ray.intersection(sg)
            if q_.is_empty or q_.geom_type != 'Point': continue
            d_ = math.hypot(q_.x - m.x, q_.y - m.y)
            if best is None or d_ < best: best = d_
        return best
    def kerb_dist(m, nx, ny, dx, dy, lo=1.5, hi=14):
        ray = LineString([(m.x + nx * lo, m.y + ny * lo), (m.x + nx * hi, m.y + ny * hi)]); best = None
        for i_ in _kt.query(ray):
            sg = kerb_segs[i_]; c_ = list(sg.coords); ex, ey = c_[1][0] - c_[0][0], c_[1][1] - c_[0][1]
            if abs(ex * dx + ey * dy) / math.hypot(ex, ey) < .9: continue
            q_ = ray.intersection(sg)
            if q_.is_empty or q_.geom_type != 'Point': continue
            d_ = math.hypot(q_.x - m.x, q_.y - m.y)
            if best is None or d_ < best: best = d_
        return best
    _meas = []; _widened = 0
    for rd in roads:
        if rd['k'] != 0 or not rd.get('car') or len(rd['p']) < 4: continue
        ln = LineString([(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)])
        if ln.length < 8: continue
        side = {1: [], -1: []}; n_ = max(1, int(ln.length // 4))
        for k in range(n_):
            d_ = min(ln.length - .6, k * 4 + 2); a_ = ln.interpolate(max(0, d_ - .5)); b_ = ln.interpolate(d_ + .5)
            dx, dy = b_.x - a_.x, b_.y - a_.y; l_ = math.hypot(dx, dy) or 1; dx /= l_; dy /= l_; m = ln.interpolate(d_)
            for sd in (1, -1):
                k_ = kerb_dist(m, -dy * sd, dx * sd, dx, dy); w_ = walk_dist(m, -dy * sd, dx * sd, dx, dy)
                if w_ and (k_ is None or k_ > w_ - .7): k_ = w_ - 1.1   # never into the pavement; without parking rules the pavement tells
                if k_ and k_ > 1.6: side[sd].append(k_)
        kl = statistics.median(side[1]) if len(side[1]) >= max(2, n_ * .3) else None
        kr = statistics.median(side[-1]) if len(side[-1]) >= max(2, n_ * .3) else None
        w0 = rd['w']
        if kl and kr: w1 = kl + kr
        elif kl or kr: w1 = 2 * min(kl or kr, w0 / 2 + 3)
        else: continue
        w1 = round(max(w0, min(w0 + 10, w1)), 1)
        if w1 > w0 + .3: rd['w0'] = w0; rd['w'] = w1; _widened += 1
        _meas.append(w1 / w0)
    # streets without parking rules on either side: widen by the typical factor measured on their neighbours
    _f = statistics.median(_meas) if _meas else 1
    for rd in roads:
        if rd['k'] == 0 and rd.get('car') and 'w0' not in rd and not rd.get('sv'):
            rd['w0'] = rd['w']; rd['w'] = round(min(rd['w'] * _f, rd['w'] + 4), 1)
    print('kerbs from Trafikkontoret parking rules:', len(kerb_segs), 'pieces, widened', _widened, 'streets, typical factor', round(_f, 2))
    # a street that loops round an island (a turning loop with trees, like Kungsklippan's) must not pave the island over:
    # where the road comes back within a few widths of itself, it is narrowed to under half the gap
    _loops = 0
    for rd in roads:
        if rd['k'] != 0 or len(rd['p']) < 6: continue
        ln = LineString([(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)])
        if ln.length < 25: continue
        sm = [ln.interpolate(d) for d in np.arange(0, ln.length, 1.5)]; gaps = []
        for i_ in range(len(sm)):
            g_ = min((sm[i_].distance(sm[j_]) for j_ in range(len(sm)) if abs(j_ - i_) * 1.5 >= max(3 * rd['w'], 14)), default=1e9)
            if g_ < rd['w'] + 6: gaps.append(g_)
        gap = statistics.median(gaps) if len(gaps) >= .5 * len(sm) else None   # most of the road runs back alongside itself: a real U-loop, not a ring meeting at its junction
        if gap is not None:
            w2 = round(max(4.5, min(rd.get('w0', rd['w']), 7), min(rd['w'], gap * .45)), 1)  # never under the mapped width
            if w2 < rd['w']: rd['w'] = w2; _loops += 1
    print('loop roads narrowed round their islands', _loops)
# viaduct heights: bridges stand on their layer, ramps and approaches blend between their ends
DECK = lambda layer: 4.5 + 2.6 * max(1, layer)
_bridge_pts = [(c, DECK(m['layer'])) for m in mways if m['br'] for c in m['line'].coords]
def _end_h(c, own):
    best = 0
    for q, h in _bridge_pts:
        if abs(q[0] - c[0]) < 2.5 and abs(q[1] - c[1]) < 2.5: best = max(best, h)
    return best
for _pass in range(3):  # let heights travel along chains of non-bridge pieces
    ends = {}
    for m in mways:
        cs = list(m['line'].coords)
        if m['br']: m['el'] = [DECK(m['layer'])] * len(cs); continue
        h0 = _end_h(cs[0], m); h1 = _end_h(cs[-1], m)
        L = m['line'].length; acc = 0; el = []
        for i, c in enumerate(cs):
            if i: acc += math.dist(cs[i - 1], c)
            f = acc / L if L else 0; f = f * f * (3 - 2 * f); el.append(round(h0 + (h1 - h0) * f, 2))
        m['el'] = el
    _bridge_pts = [(c, e) for m in mways for c, e in zip(m['line'].coords, m['el']) if e > 0]
try:  # measured deck heights from the laser scan (bridge returns), smoothed along the road
    from geo import deck_height
    for m in mways:
        cs = np.array(m['line'].coords); dh = deck_height(cs[:, 0], cs[:, 1])
        if dh.max() < 1: m['el'] = [0.0] * len(cs); continue
        k = np.array([.25, .5, .25]); sm_ = np.convolve(np.pad(dh, 1, mode='edge'), k, mode='valid') if len(dh) > 2 else dh
        m['el'] = [round(float(v), 2) for v in sm_]
    print('viaduct heights from laser scan')
except Exception as e: print('viaduct heights: estimate only', e)
try:  # resample every 3 m and take the road surface itself from the scan: the deck where there are bridge returns, else the ground
    from geo import sample as _gs, R as _GR, WATER as _GW
    from scipy import ndimage as _nd
    _brm = _nd.maximum_filter(_GR['br'], size=5); _dtm = np.nan_to_num(_GR['dtm'], nan=_GW)
    for m in mways:
        ln = m['line']; n_ = max(2, int(math.ceil(ln.length / 3)) + 1)
        pts = [ln.interpolate(ln.length * k / (n_ - 1)) for k in range(n_)]
        X = np.array([q.x for q in pts]); Y = np.array([q.y for q in pts])
        g = _gs(_dtm, X, Y); b = _gs(_brm, X, Y, nearest=True)
        z = np.where((b > -999) & (b - g > 1.5), b, g)
        z = _nd.median_filter(z, size=5, mode='nearest'); z = _nd.uniform_filter1d(z, size=7, mode='nearest')
        m['line'] = LineString(list(zip(X, Y))); m['z'] = [round(float(v - _GW), 2) for v in z]
        m['el'] = [round(float(max(0, zz - gg)), 2) for zz, gg in zip(z, g)]
    print('viaducts resampled every 3 m with surface heights from the scan')
except Exception as e: print('viaduct surface: kept estimate', e)
mways_out = [{'p': [r(v) for xy in m['line'].coords for v in xy], 'w': m['w'], 'ln': m['ln'], 'el': m['el'], **({'z': m['z']} if 'z' in m else {})} for m in mways]
# buildings standing under a viaduct (car parks, depots): the scan saw the deck on top of them, so keep them below it
_ncap = 0
for b, poly in zip(buildings, fp_union):
    for m in mways:
        if max(m['el']) < 3: continue
        deck = m['line'].buffer(m['w'] / 2 + .5)
        if not poly.intersects(deck) or poly.intersection(deck).area < 4: continue
        cs = list(m['line'].coords); cum = [0.0]
        for i in range(1, len(cs)): cum.append(cum[-1] + math.dist(cs[i - 1], cs[i]))
        inter = poly.intersection(deck); t = m['line'].project(inter.centroid)
        el = float(np.interp(t, cum, m['el']))
        cap = max(2.5, el - 1.2)
        if b['h'] + b.get('rr', 0) > cap:
            b['h'] = round(cap, 1); b['rr'] = 0; b['rs'] = 'flat'; b.pop('tw', None); b['l'] = max(1, round((cap - .6) / 3.1)); _ncap += 1
print('buildings lowered under viaducts', _ncap)
print('viaduct pieces', len(mways_out), 'elevated', sum(1 for m in mways if max(m['el']) > 1))

asph_parts = []
for rd in roads:
    if rd['k'] != 0: continue
    ln_ = LineString([(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)])
    asph_parts.append(ln_.buffer(rd['w'] / 2, cap_style=2, join_style=1))
asph = unary_union(asph_parts).buffer(2.2, join_style=1).buffer(-2.2, join_style=1).intersection(island.buffer(-.3))
asph_polys = [q for q in polys(asph) if q.area > 20]
asph_out = [{'p': ring(q.exterior.coords), 'o': [ring(i.coords) for i in q.interiors]} for q in asph_polys]
def dens(coords, step):
    out = []
    for i in range(len(coords) - 1):
        a_, b_ = coords[i], coords[i + 1]; n = max(1, int(math.dist(a_, b_) // step))
        for k in range(n): out.append((a_[0] + (b_[0] - a_[0]) * k / n, a_[1] + (b_[1] - a_[1]) * k / n))
    out.append(coords[-1]); return out
curbs = []
shore_near = prep(island.exterior.buffer(1.2))
for q in asph_polys:
    for rg in [q.exterior] + list(q.interiors):
        pts = dens(list(rg.simplify(.15).coords), 2.5)
        cur = []
        for pt in pts:
            if shore_near.contains(Point(pt)):
                if len(cur) > 1: curbs.append([r(v) for xy in cur for v in xy])
                cur = []
            else: cur.append(pt)
        if len(cur) > 1: curbs.append([r(v) for xy in cur for v in xy])
print('asphalt polys', len(asph_out), 'curb runs', len(curbs))

crossings = []
for line, p in crossings_raw:
    cl = line.intersection(asph)
    for sg in ([cl] if isinstance(cl, LineString) else [s_ for s_ in getattr(cl, 'geoms', []) if isinstance(s_, LineString)]):
        if sg.length < 2.5: continue
        a_, b_ = sg.coords[0], sg.coords[-1]
        sig = 1 if (p.get('crossing') == 'traffic_signals' or p.get('crossing_ref') == 'traffic_signals') else 0
        zeb = 1 if (p.get('crossing:markings') in ('zebra', 'yes') or p.get('crossing') in ('marked', 'zebra', 'uncontrolled') or p.get('crossing_ref') == 'zebra') else 0
        crossings.append([round(a_[0], 1), round(a_[1], 1), round(b_[0], 1), round(b_[1], 1), sig, zeb])
print('crossings', len(crossings), 'signalised', sum(c[4] for c in crossings))
_zf = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ortho', 'zebras.json')
if os.path.exists(_zf):  # zebra crossings painted on the street in the aerial photo (ortho/zebras.py)
    _mid = lambda c: ((c[0] + c[2]) / 2, (c[1] + c[3]) / 2); _nz = 0; _mz = 0
    for z in json.load(open(_zf)):
        near_ = [c for c in crossings if math.dist(_mid(c), _mid(z)) < 9]
        if near_:
            for c in near_:
                if not c[5]: c[5] = 1; _mz += 1
        else: crossings.append([z[0], z[1], z[2], z[3], 0, 1]); _nz += 1
    print('zebras from the aerial photo:', _nz, 'new,', _mz, 'mapped crossings got their stripes')

key = lambda xy: (round(xy[0], 1), round(xy[1], 1))
cnt = {}
for line, prof, hw, p in car_ways:
    cs = list(line.coords)
    for i, c in enumerate(cs): cnt[key(c)] = cnt.get(key(c), 0) + (2 if i in (0, len(cs) - 1) else 1)
gnodes = {}; edges_out = []
isl_in = prep(island.buffer(4)); isl_far = prep(island.buffer(120))
def nid(c):
    k = key(c)
    if k not in gnodes: gnodes[k] = len(gnodes)
    return gnodes[k]
for line, prof, hw, p in car_ways:
    cs = list(line.coords); start = 0
    for i in range(1, len(cs)):
        if cnt[key(cs[i])] >= 2 or i == len(cs) - 1:
            seg = LineString(cs[start:i + 1])
            if seg.length > .5 and isl_far.contains(seg.interpolate(.5, normalized=True)):
                mid_in = isl_in.contains(seg.interpolate(.5, normalized=True))
                sp = seg.simplify(.3)
                edges_out.append({'a': nid(cs[start]), 'b': nid(cs[i]), 'p': [round(v, 1) for xy in sp.coords for v in xy],
                                  'w': prof['w'], 'ow': prof['ow'], 'ln': prof['ln'], 'pl': prof['pl'], 'pr': prof['pr'], 'out': 0 if mid_in else 1,
                                  'v': num(p.get('maxspeed')) or 30})
            start = i
node_xy = [None] * len(gnodes)
for k, i in gnodes.items(): node_xy[i] = [k[0], k[1]]
deg = {}
for e in edges_out: deg[e['a']] = deg.get(e['a'], 0) + 1; deg[e['b']] = deg.get(e['b'], 0) + 1
sig_pts = [((c[0] + c[2]) / 2, (c[1] + c[3]) / 2) for c in crossings if c[4]]
node_sig = [1 if deg.get(i, 0) >= 3 and any(math.dist(n, s_) < 28 for s_ in sig_pts) else 0 for i, n in enumerate(node_xy)]
graph = {'n': node_xy, 'sig': node_sig, 'e': edges_out}
print('graph nodes', len(node_xy), 'edges', len(edges_out), 'signalised junctions', sum(node_sig))
junctions = [n for i, n in enumerate(node_xy) if deg.get(i, 0) >= 3]

# ---------------- ground areas
AREA = [
    ('leisure', {'park', 'garden', 'dog_park', 'common'}, 'park'),
    ('landuse', {'grass', 'meadow', 'recreation_ground', 'village_green', 'cemetery', 'allotments', 'flowerbed', 'forest'}, 'park'),
    ('natural', {'wood', 'scrub', 'grassland', 'heath'}, 'park'),
    ('leisure', {'pitch', 'sports_centre', 'golf_course', 'track'}, 'pitch'),
    ('leisure', {'playground'}, 'sand'),
    ('natural', {'beach', 'sand'}, 'sand'),
    ('natural', {'bare_rock'}, 'rock'),
    ('natural', {'water'}, 'water'),
]
ORDER = {'park': 0, 'pitch': 1, 'sand': 2, 'rock': 3, 'water': 4}
areas = []; woods = []; parks_geo = []
for f in feats:
    p = f['properties']
    if f['geometry']['type'] not in ('Polygon', 'MultiPolygon'): continue
    cls = None
    for k, vals, c in AREA:
        if p.get(k) in vals: cls = c; break
    if not cls: continue
    g = proj(f['geometry']).buffer(0)
    if cls != 'water': g = g.intersection(island)
    elif not island_p.contains(g.representative_point()): continue
    for poly in polys(g):
        if poly.area < 12: continue
        poly = poly.simplify(0.4)
        if not isinstance(poly, Polygon) or poly.is_empty: continue
        areas.append({'p': ring(poly.exterior.coords), 'o': [ring(i.coords) for i in poly.interiors], 'c': cls,
                      **({'n': p['name']} if p.get('name') and cls in ('park', 'pitch') else {})})
        if p.get('natural') == 'wood' or p.get('landuse') == 'forest': woods.append(poly)
        elif cls == 'park' and p.get('name') not in ('Stadshusträdgården',): parks_geo.append(poly)
# churchyards are missing from the export: take the street block around each church, minus buildings
from shapely.ops import polygonize
_streets = unary_union([ln for ln, prof, hw, pp in car_ways if hw != 'service'] + [island.exterior])
_faces = list(polygonize(_streets))
churchyards = []
for f in feats:
    p = f['properties']
    if p.get('building') == 'church' or (p.get('amenity') == 'place_of_worship' and p.get('building')):
        if f['geometry']['type'] not in ('Polygon', 'MultiPolygon'): continue
        c = proj(f['geometry']).buffer(0)
        for face in _faces:
            if face.contains(c.centroid) and face.area < 40000:
                yard = face.buffer(-4).difference(footprints_union.buffer(2)).intersection(island)
                for poly in polys(yard):
                    if poly.area < 60: continue
                    poly = poly.simplify(0.4)
                    areas.append({'p': ring(poly.exterior.coords), 'o': [ring(i.coords) for i in poly.interiors], 'c': 'park', 'n': (p.get('name') or 'Kyrkogården').replace('kyrka', 'kyrkogård')})
                    churchyards.append(poly)
print('churchyards', len(churchyards), [round(c.area) for c in churchyards])
areas.sort(key=lambda a: ORDER[a['c']])
print('areas', len(areas))

# ---------------- trees and benches
trees = []
road_buf = prep(unary_union([LineString([(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)]).buffer(rd['w'] / 2 + 0.8)
                             for rd in roads if len(rd['p']) >= 4]))
car_buf = prep(unary_union([LineString([(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)]).buffer(rd['w'] / 2 + 0.3)
                            for rd in roads if len(rd['p']) >= 4 and rd['k'] == 0]))
def ok(x, y):
    pt = Point(x, y)
    return island_p.contains(pt) and not footprints.contains(pt) and not asph_p.contains(pt)
asph_p = prep(asph.buffer(.6))
for f in feats:
    p = f['properties']; g = f['geometry']
    if p.get('natural') == 'tree' and g['type'] == 'Point':
        pt = proj(g)
        if ok(pt.x, pt.y): trees.append((pt.x, pt.y))
    elif p.get('natural') == 'tree_row' and g['type'] == 'LineString':
        ln = proj(g); n = int(ln.length // 7)
        for i in range(n + 1):
            pt = ln.interpolate(i * 7)
            if ok(pt.x, pt.y): trees.append((pt.x, pt.y))
def scatter(poly, spacing, keep):
    minx, miny, maxx, maxy = poly.bounds; pp = prep(poly)
    y = miny
    while y < maxy:
        x = minx
        while x < maxx:
            jx, jy = x + random.uniform(-.4, .4) * spacing, y + random.uniform(-.4, .4) * spacing
            pt = Point(jx, jy)
            if random.random() < keep and pp.contains(pt) and ok(jx, jy) and not road_buf.contains(pt): trees.append((jx, jy))
            x += spacing
        y += spacing
tree_sz = None
_lmt = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lm', 'trees.json')
if os.path.exists(_lmt):
    # the real trees from the laser scan (lm/trees.py): where they stand, how tall, how wide
    trees = []; tree_sz = []
    # roof edges and eaves just outside a footprint read as tall, narrow "trees" standing on the pavement
    _bp = [Polygon([(b['p'][i] / 10, b['p'][i + 1] / 10) for i in range(0, len(b['p']), 2)]).buffer(0) for b in buildings]
    _bh = [b['h'] + b.get('rr', 0) for b in buildings]; _bt = STRtree(_bp); _roofy = 0; _echoes = []
    def _roof_echo(x, y, h, rad):
        if h <= 9 or rad > 5: return False
        pt = Point(x, y)
        return any((d < 2.5 and h >= .4 * _bh[i]) or (d < 4 and h >= .78 * _bh[i]) for i in _bt.query(pt.buffer(4)) for d in (_bp[i].distance(pt),))
    _okBig = lambda x, y: island_p.contains(Point(x, y)) and not footprints.contains(Point(x, y))  # big crowns are real trees even on paved ground (Street View: Kungsklippan's island, bike stands under limes)
    for x, y, h, rad, *_ in json.load(open(_lmt)):
        okT = _okBig if rad >= 4.5 and h >= 8 else ok
        if not okT(x, y): continue
        if _roof_echo(x, y, h, rad): _roofy += 1; _echoes.append((x, y)); continue
        if road_buf.contains(Point(x, y)):  # crown over a path or street: the trunk stands beside it
            for d in ((1.2, 2.4, 3.6, 4.8) if rad >= 4.5 else (1.2, 2.4)):  # big crowns overhang the street far; their trunks still stand beside it
                cand = [(x + dx * d, y + dy * d) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (.7, .7), (-.7, .7), (.7, -.7), (-.7, -.7))]
                cand = [c for c in cand if okT(*c) and not road_buf.contains(Point(*c))]
                if cand: x, y = cand[0]; break
            else:
                if not (okT is _okBig and not car_buf.contains(Point(x, y))): continue  # a big tree on a path or island stays where the scan saw it
        trees.append((x, y)); tree_sz.append((h, rad))
    print('trees from laser scan', len(trees), 'roof echoes dropped', _roofy); json.dump(_echoes, open('/tmp/echoes.json', 'w'))
else:
    for w_ in woods: scatter(w_, 6.5, 0.9)
    for pk in parks_geo: scatter(pk, 10, 0.6)
    for cy in churchyards: scatter(cy, 8, 0.75)
graves = []  # rows of gravestones in the churchyards, clear of paths and trees
_tp = prep(unary_union([Point(t).buffer(1.6) for t in trees]) if trees else Polygon())
for cy in churchyards:
    cp = prep(cy.buffer(-1.5)); minx, miny, maxx, maxy = cy.bounds; yy = miny
    while yy < maxy:
        xx = minx + (hash(round(yy)) % 3) * .6
        while xx < maxx:
            pt = Point(xx, yy)
            if random.random() < .32 and cp.contains(pt) and not road_buf.contains(pt) and not _tp.contains(pt) and not footprints.contains(pt):
                graves.append([round(xx, 1), round(yy, 1), random.randint(0, 2)])
            xx += 2.4
        yy += 3.2
print('graves', len(graves))
for f in ([] if tree_sz is not None else feats):
    if f['properties'].get('@id') == 'way/35278611':
        edge = proj(f['geometry']).buffer(-3.5).exterior
        for i in range(int(edge.length // 8)):
            pt = edge.interpolate(i * 8)
            if ok(pt.x, pt.y) and not road_buf.contains(pt): trees.append((pt.x, pt.y))
print('trees', len(trees))
benches = []
for f in feats:
    p = f['properties']; g = f['geometry']
    if p.get('amenity') == 'bench' and g['type'] == 'Point':
        pt = proj(g)
        if island_p.contains(pt): benches.append((r(pt.x), r(pt.y), num(p.get('direction')) or -1))

SHOPS = {'restaurant', 'cafe', 'fast_food', 'pub', 'bar', 'pharmacy', 'ice_cream', 'bank', 'dentist', 'clinic', 'doctors', 'theatre', 'cinema', 'library', 'post_office'}
shops = []; shop_signs = []
for f in feats:
    p = f['properties']; g = f['geometry']
    if g['type'] == 'Point' and p.get('amenity') in SHOPS:
        pt = proj(g)
        if island_p.contains(pt):
            shops.append(r(pt.x)); shops.append(r(pt.y))
            if p.get('name'): shop_signs.append([round(pt.x, 1), round(pt.y, 1), p['name'], p['amenity']])
print('shop signs', len(shop_signs))
PLACES = [('Kungsholms torg', 'way/35278611'), ('Fridhemsplan', 'way/168918574'), ('Stadshuset', 'relation/29368'),
          ('Rådhuset', None), ('Kronobergsparken', None), ('Rålambshovsparken', None), ('Norr Mälarstrand', None),
          ('Kungsholms kyrka', None), ('Fredhällsparken', None), ('Mariebergsparken', None), ('Kristinebergs strandpark', None),
          ('Stadshagens idrottsplats', None), ('Lindhagens Centrum', None), ('Konradsbergsparken', None)]
places = []
for label, oid in PLACES:
    best = None
    for f in feats:
        p = f['properties']
        if f['geometry']['type'] not in ('Polygon', 'MultiPolygon'): continue
        if (oid and p.get('@id') == oid) or (not oid and p.get('name') in (label, 'Stockholms stadshus' if label == 'Stadshuset' else label)):
            g = proj(f['geometry']).buffer(0)
            if not island_p.contains(g.representative_point()): continue
            if best is None or g.area > best.area: best = g
    if best is not None:
        c = best.representative_point(); places.append([label, round(c.x, 1), round(c.y, 1)])
places += [['Grubbensringen', 1078.0, 236.0], ['Kungsklippan', 1440.0, -238.0], ['Landstingshuset', 999.5, -385.0]]
print('places', [p[0] for p in places])
import os
dem = json.load(open(os.path.join(os.path.dirname(SRC), '..', 'dem', 'k_r9.json')))
hx = np.array([(o[1] - LON0) * KX for o in dem]); hy = np.array([(o[0] - LAT0) * KY for o in dem]); hv = np.array([o[2] for o in dem])
minx, miny, maxx, maxy = island.bounds
GX0, GY0, GC = math.floor(minx / 20) * 20 - 40, math.floor(miny / 20) * 20 - 40, 20
xs = np.arange(GX0, maxx + 60, GC); ys = np.arange(GY0, maxy + 60, GC)
X, Y = np.meshgrid(xs, ys)
wgt = np.exp(-((X[..., None] - hx) ** 2 + (Y[..., None] - hy) ** 2) / (2 * 170 ** 2))
raw = (wgt * hv).sum(-1) / wgt.sum(-1)
inside = contains_xy(island, X, Y)
dist = distance(points(X.ravel(), Y.ravel()), island.exterior).reshape(X.shape)
t = np.clip(dist / 70, 0, 1); t = t * t * (3 - 2 * t)
H = np.where(inside, 1.5 + np.maximum(raw - 1.5, 0) * 1.35 * t, 1.5)
print('height range', H.min(), H.max())
heights = {'x0': float(GX0), 'y0': float(GY0), 'c': GC, 'nx': len(xs), 'ny': len(ys), 'v': [round(float(v), 1) for v in H.ravel()]}
_lmh = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lm', 'heights.json')
if os.path.exists(_lmh): heights = json.load(open(_lmh)); print('heights from Lantmäteriet DTM', heights['nx'], 'x', heights['ny'])  # real 1 m terrain, see lm/heights.py
_lmhr = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lm', 'heights_raw.json')
if os.path.exists(_lmh) and os.path.exists(_lmhr):  # each building keeps the base height of the unlowered terrain, so roofs stay where the laser saw them
    import base64 as _b64
    _hr = json.load(open(_lmhr)); _v = np.frombuffer(_b64.b64decode(_hr['b64']), '<i2').astype(float).reshape(_hr['ny'], _hr['nx']) / 10
    def _hat(x, y):
        gx = min(max((x - _hr['x0']) / _hr['c'], 0), _hr['nx'] - 1.001); gy = min(max((y - _hr['y0']) / _hr['c'], 0), _hr['ny'] - 1.001)
        i, j = int(gx), int(gy); fx, fy = gx - i, gy - j
        return (_v[j, i] * (1 - fx) + _v[j, i + 1] * fx) * (1 - fy) + (_v[j + 1, i] * (1 - fx) + _v[j + 1, i + 1] * fx) * fy
    for b in buildings:
        pp = b['p']
        if len(pp) >= 6: b['gb'] = round(sum(_hat(pp[i] / 10, pp[i + 1] / 10) for i in range(0, len(pp), 2)) / (len(pp) // 2), 1)
spawn = None
for f in feats:
    if f['properties'].get('@id') == 'way/35278611':
        c = proj(f['geometry']).centroid; spawn = [round(c.x, 1), round(c.y, 1)]
print('spawn', spawn)

# ---------------- street furniture from real tags
park_lines = []
_car_lines = [(LineString([(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)]), rd['w'], j) for j, rd in enumerate(roads) if rd.get('k') == 0 and rd.get('car') and len(rd['p']) >= 4]
_car_tree = STRtree([c[0] for c in _car_lines])
def side_clear(line, side, off, own):
    # parked cars on this side must not stand in another carriageway (the other half of a dual carriageway, a slip road)
    bad = n = 0
    for k in range(int(line.length // 4) + 1):
        d = min(line.length, k * 4 + 2); a = line.interpolate(max(0, d - .5)); b = line.interpolate(min(line.length, d + .5))
        dx, dy = b.x - a.x, b.y - a.y; l = math.hypot(dx, dy) or 1
        pt = Point((a.x + b.x) / 2 - dy / l * off * side, (a.y + b.y) / 2 + dx / l * off * side); n += 1
        for qi in _car_tree.query(pt.buffer(12)):
            ln_, w_, j = _car_lines[qi]
            if j == own: continue
            if ln_.distance(pt) < w_ / 2 + 1.0:
                t = ln_.project(pt); u = ln_.interpolate(max(0, t - 1)); v = ln_.interpolate(min(ln_.length, t + 1))
                ox, oy = v.x - u.x, v.y - u.y; ol = math.hypot(ox, oy) or 1
                if abs(ox * dx + oy * dy) / (ol * l) > .8: bad += 1; break  # only roughly parallel roads count; crossings are fine
    return bad <= n * .15
_dropped = 0
for j, rd in enumerate(roads):
    if rd.get('k') != 0 or not (rd.get('pl') or rd.get('pr')): continue
    pts = [(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)]
    if LineString(pts).length < 12: continue
    for side, flag in ((1, rd.get('pl')), (-1, rd.get('pr'))):
        if flag and not side_clear(LineString(pts), side, rd['w'] / 2 - (1.05 if rd.get('po', 0) == 0 else 2.3), j): _dropped += 1; continue
        if flag: park_lines.append({'p': [round(v, 1) for xy in pts for v in xy], 's': side, 'o': rd.get('po', 0), 'w': rd['w'], 'ow': rd.get('ow', 0), 'ln': rd.get('ln', 2), 'pl': rd.get('pl', 0), 'pr': rd.get('pr', 0)})
print('parking lines', len(park_lines), 'dropped (in another carriageway)', _dropped)
if _ptill:
    # replace the guessed kerbside parking with the stretches where parking is actually allowed. The register repeats a stretch
    # once per rule (times of day, disabled bays), so each kerb is used once; bays drawn as areas get their cars across the bay.
    park_lines = []; _pl_skip = 0; _covered = []
    def _nearest_road(m):
        best = None
        for qi in _car_tree.query(m.buffer(18)):
            ln_, w_, j = _car_lines[qi]; d_ = ln_.distance(m) - roads[j]['w'] / 2
            if best is None or d_ < best[0]: best = (d_, ln_, j)
        return best
    def _add(line, orient):
        nonlocal_ = None
        for cv in _covered:
            if line.is_empty: return
            line = line.difference(cv)
        for piece in getattr(line, 'geoms', [line]):
            if piece.geom_type != 'LineString' or piece.length < 4.5: continue
            m = piece.interpolate(.5, normalized=True); best = _nearest_road(m)
            if not best or best[0] > (12 if orient else 6) or best[0] < -4: continue
            c_ = best[1].interpolate(best[1].project(m)); cs = list(piece.coords)
            dx, dy = cs[-1][0] - cs[0][0], cs[-1][1] - cs[0][1]; l_ = math.hypot(dx, dy) or 1
            s_ = 1 if (-dy * (c_.x - m.x) + dx * (c_.y - m.y)) > 0 else -1
            park_lines.append({'p': [round(v, 1) for xy in cs for v in xy], 's': s_, 'o': orient, 'w': 2.1 if orient == 0 else 4.6, 'real': 1})
            _covered.append(piece.buffer(1.8, cap_style=2))
    rank = {'fordon': 0, 'personbil': 0, 'rörelsehindrade': 1}
    items = sorted((o for o in _ptill if o.get('VEHICLE') in rank), key=lambda o: (rank[o['VEHICLE']], -_shape(o['g']).length))
    for o in items:
        g = _shape(o['g'])
        for q in getattr(g, 'geoms', [g]):
            if not island_p.contains(q.representative_point()): continue
            if q.geom_type == 'LineString':
                if q.length < 4.5: continue
                m = q.interpolate(.5, normalized=True); best = _nearest_road(m)
                if not best or best[0] > 3 or best[0] < -3: _pl_skip += 1; continue
                c_ = best[1].interpolate(best[1].project(m)); cs = list(q.coords)
                dx, dy = cs[-1][0] - cs[0][0], cs[-1][1] - cs[0][1]; l_ = math.hypot(dx, dy) or 1
                s_ = 1 if (-dy * (c_.x - m.x) + dx * (c_.y - m.y)) > 0 else -1
                _add(LineString([(x + (-dy * s_) / l_ * 1.05, y + (dx * s_) / l_ * 1.05) for x, y in cs]), 0)   # kerb line -> where the cars stand
            elif q.geom_type == 'Polygon' and q.area > 15:
                rc = list(q.minimum_rotated_rectangle.exterior.coords)[:4]
                e0, e1 = math.dist(rc[0], rc[1]), math.dist(rc[1], rc[2])
                if e0 < e1: rc = rc[1:] + rc[:1]; e0, e1 = e1, e0
                a_ = ((rc[0][0] + rc[3][0]) / 2, (rc[0][1] + rc[3][1]) / 2); b_ = ((rc[1][0] + rc[2][0]) / 2, (rc[1][1] + rc[2][1]) / 2)
                orient = 2 if e1 > 3.8 else 0
                _add(LineString([a_, b_]), orient)
    print('parking from Trafikkontoret:', len(park_lines), 'stretches,', _pl_skip, 'away from any street skipped')
bikes = []
for f in feats:
    p = f['properties']
    if p.get('amenity') == 'bicycle_parking' and f['geometry']['type'] == 'Point':
        pt = proj(f['geometry'])
        if island_p.contains(pt) and not footprints.contains(pt): bikes.append([round(pt.x, 1), round(pt.y, 1), int(num(p.get('capacity')) or 6)])
seating = []
for f in feats:
    p = f['properties']
    if p.get('amenity') in ('restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'ice_cream') and p.get('outdoor_seating') == 'yes' and f['geometry']['type'] == 'Point':
        pt = proj(f['geometry'])
        if island_p.contains(pt): seating.append([round(pt.x, 1), round(pt.y, 1), {'cafe': 1, 'ice_cream': 1}.get(p['amenity'], 0), hval(p.get('@id', '')) % 6])
_cp = _st('cykelparkering')
if _cp:
    # the city's own register of bike parking: one point per rack unit; group units standing together into one rack
    pts_ = [(o['g']['coordinates'][0], o['g']['coordinates'][1], o.get('antal_platser') or 2) for o in _cp if o.get('typ') != 'Annan' and o['g']['type'] == 'Point']
    pts_ = [q for q in pts_ if island_p.contains(Point(q[0], q[1])) and not footprints.contains(Point(q[0], q[1]))]
    bikes = []; used = [False] * len(pts_)
    for i_, q in enumerate(pts_):
        if used[i_]: continue
        grp = [q]; used[i_] = True
        for k_ in range(i_ + 1, len(pts_)):
            if not used[k_] and math.dist(q[:2], pts_[k_][:2]) < 4: grp.append(pts_[k_]); used[k_] = True
        bikes.append([round(sum(g[0] for g in grp) / len(grp), 1), round(sum(g[1] for g in grp) / len(grp), 1), int(min(16, sum(g[2] for g in grp))), 1])
print('bike racks', len(bikes), 'outdoor seating', len(seating))
cycle_routes = []
for f in feats:
    p = f['properties']
    if f['geometry']['type'] != 'LineString': continue
    hw = p.get('highway')
    if hw == 'cycleway' or (hw in W and hw not in PED and any(p.get(k) in ('lane', 'track') for k in ('cycleway', 'cycleway:both', 'cycleway:right', 'cycleway:left'))):
        line = proj(f['geometry']).intersection(island)
        segs = [line] if isinstance(line, LineString) else [s_ for s_ in getattr(line, 'geoms', []) if isinstance(s_, LineString)]
        for sg in segs:
            if sg.length > 40: cycle_routes.append({'p': [round(v, 1) for xy in sg.simplify(.5).coords for v in xy], 'o': 0 if hw == 'cycleway' else (W[hw] / 2 - .8)})
print('cycle routes', len(cycle_routes))

# ---------------- point data: crossings, signals, lamps, doors, shops, bus stops
import os as _os
PTS = json.load(open(_os.path.join(_os.path.dirname(SRC), 'points.json')))['elements']
car_segs = []
for i_, rd in enumerate(roads):
    if not rd.get('car'): continue
    pts_ = [(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)]
    for k in range(len(pts_) - 1): car_segs.append((LineString([pts_[k], pts_[k + 1]]), rd))
seg_tree = STRtree([q[0] for q in car_segs])
def near_road(pt, maxd):
    j = seg_tree.nearest(pt); ls, rd = car_segs[j]
    d = ls.distance(pt)
    if d > maxd: return None
    (x1, y1), (x2, y2) = ls.coords; L = math.hypot(x2 - x1, y2 - y1) or 1
    pr_ = ls.interpolate(ls.project(pt))
    return rd, (x2 - x1) / L, (y2 - y1) / L, pr_, d
xcross = []; xsig = []; lamps = []; doors = []; signs_all = []; stops = []
fp_tree2 = STRtree(fp_union)
for e in PTS:
    if e['type'] != 'node': continue
    t = e.get('tags', {}); x, y = (e['lon'] - LON0) * KX, (e['lat'] - LAT0) * KY; pt = Point(x, y)
    if not island_p.contains(pt): continue
    hw = t.get('highway')
    if hw == 'crossing' or (t.get('crossing') and hw != 'traffic_signals'):
        nr = near_road(pt, 2.5)
        if nr:
            rd, dx, dy, pr_, d = nr
            kind = {'traffic_signals': 3, 'zebra': 2, 'marked': 2, 'uncontrolled': 2}.get(t.get('crossing') or t.get('crossing_ref'), 1 if t.get('crossing') in ('unmarked', 'informal') else 2)
            if t.get('crossing:markings') == 'zebra' or t.get('crossing_ref') == 'zebra': kind = 2
            if t.get('crossing') == 'traffic_signals' and t.get('crossing:markings') in (None, 'dashes', 'lines'): kind = 3
            if t.get('crossing') in ('unmarked', 'informal', 'no'): kind = 0
            if kind: xcross.append([round(pr_.x, 1), round(pr_.y, 1), round(math.atan2(dx, dy), 3), rd['w'], kind])
    elif hw == 'traffic_signals':
        nr = near_road(pt, 3)
        if nr:
            rd, dx, dy, pr_, d = nr
            xsig.append([round(pr_.x, 1), round(pr_.y, 1), round(math.atan2(dx, dy), 3), rd['w'], {'forward': 1, 'backward': -1}.get(t.get('traffic_signals:direction') or t.get('direction'), 0)])
    elif hw == 'street_lamp':
        lamps.append([round(x, 1), round(y, 1), 1 if t.get('lamp_mount') == 'bent_mast' else 0])
    elif hw == 'bus_stop':
        stops.append([round(x, 1), round(y, 1), t.get('name', ''), t.get('route_ref', ''), 1 if t.get('shelter') == 'yes' else 0, 1 if t.get('bench') == 'yes' else 0, t.get('ref', '')])
    if 'entrance' in t:
        j = fp_tree2.nearest(pt); fpp = fp_union[j]
        if fpp.exterior.distance(pt) < 1.5:
            hn = t.get('addr:housenumber', '')
            doors.append([round(x, 1), round(y, 1), {'main': 1, 'shop': 2, 'garage': 3, 'service': 3}.get(t['entrance'], 0), hn])
    nm = t.get('name')
    cat = 'shop:' + t['shop'] if 'shop' in t else ('amenity:' + t['amenity'] if 'amenity' in t else ('office' if 'office' in t else ('craft' if 'craft' in t else None)))
    if nm and cat and t.get('amenity') not in ('bench', 'parking', 'bicycle_parking', 'waste_basket', 'recycling', 'post_box', 'vending_machine', 'parking_entrance', 'charging_station', 'atm', 'toilets', 'bicycle_rental', 'telephone', 'drinking_water') and t.get('shop') != 'vacant':
        signs_all.append([round(x, 1), round(y, 1), nm, cat])
_bel = _st('belysningsmontage')
if _bel:
    # the city's lighting register: every lamp in service. One that stands in the carriageway hangs on a wire across the
    # street (2), one at the kerb of a wide street is on a bent mast (1), the rest are poles (0). Lamps in tunnels are left out.
    lamps = []; _seen = set()
    for o in _bel:
        if not (o.get('stadie') or '').startswith('Driftsatt') or (o.get('omgivning') or '').startswith(('BT', 'GT')): continue
        x, y = o['g']['coordinates'][:2]; pt = Point(x, y)
        if not island_p.contains(pt) or footprints.contains(pt): continue
        key = (round(x), round(y))
        if key in _seen: continue
        _seen.add(key); t_ = 0; best = None
        for qi in seg_tree.query(pt.buffer(12)):
            sg, rd = car_segs[qi]; d_ = sg.distance(pt) - rd['w'] / 2
            if best is None or d_ < best[0]: best = (d_, rd)
        if best and best[0] < -.6: t_ = 2
        elif best and best[0] < 2.5 and best[1]['w'] >= 12: t_ = 1
        lamps.append([round(x, 1), round(y, 1), t_])
print('crossings', len(xcross), 'signals', len(xsig), 'lamps', len(lamps), 'doors', len(doors), 'signs', len(signs_all), 'stops', len(stops))
# signalised junctions from real signal nodes
sig_xy = [(s_[0], s_[1]) for s_ in xsig]
graph['sig'] = [1 if deg.get(i, 0) >= 3 and any(math.dist(n, s_) < 30 for s_ in sig_xy) else 0 for i, n in enumerate(node_xy)]
print('signalised junctions', sum(graph['sig']))

# Mälarpaviljongen: the little pavilions on the quay are white glass-and-timber, not town-house render
for f in feats:
    p = f['properties']
    if p.get('name') == 'Mälarpaviljongen' and f['geometry']['type'] == 'Point':
        pv = proj(f['geometry'])
        for b in buildings:
            bp = Polygon([(b['p'][i] / 10, b['p'][i + 1] / 10) for i in range(0, len(b['p']), 2)])
            if bp.distance(pv) < 25 and bp.area < 300: b['c'] = '#f3f0e6'; b['h'] = 3.6; b['l'] = 1; b['k'] = 2; b['rc'] = '#5d7f52'
# ---------------- canopies (building=roof: the Preem forecourt) and floating piers with outdoor seating
canopies = []; piers = []
for f in feats:
    p = f['properties']
    if f['geometry']['type'] not in ('Polygon', 'MultiPolygon'): continue
    g = proj(f['geometry']).buffer(0)
    if p.get('building') == 'roof' and island_p.contains(g.representative_point()) and 20 < g.area < 3000:
        for poly in polys(g.simplify(.3)): canopies.append({'p': ring(poly.exterior.coords), 'h': round(num(p.get('height')) or 5.2, 1)})
    elif p.get('man_made') == 'pier' and island.buffer(60).contains(g.representative_point()) and g.area > 20:
        for poly in polys(g.simplify(.3)): piers.append({'p': ring(poly.exterior.coords), 'f': 1 if p.get('floating') == 'yes' else 0, 's': 1 if p.get('leisure') == 'outdoor_seating' else 0})
print('canopies', len(canopies), 'piers', len(piers))
# ---------------- hand-made landmarks
road_lines = {}
for rd in roads:
    if rd['n'] >= 0: road_lines.setdefault(names[rd['n']], []).append(LineString([(rd['p'][i] / 10, rd['p'][i + 1] / 10) for i in range(0, len(rd['p']), 2)]))
nms_line = unary_union(road_lines.get('Norr Mälarstrand', []))
kk_line = unary_union(road_lines.get('Kungsklippan', []))
for b in buildings:
    pts = [(b['p'][i] / 10, b['p'][i + 1] / 10) for i in range(0, len(b['p']), 2)]
    poly = Polygon(pts); c = poly.centroid
    if b.get('n') == 'Stockholms stadshus': b['lm'] = 'stadshus'
    elif b.get('n') == 'Landstingshuset': b['lm'] = 'landsting'; b['port'] = [999.5, -393.5]
    elif c.distance(Point(1078, 215)) < 70 and b['l'] >= 3 and b['h'] > 8 and len(pts) >= 16: b['lm'] = 'grubben'
    elif b['h'] >= 28 and kk_line.distance(c) < 60 and b['st'] in (0, 1): b['lm'] = 'klippan'
    elif nms_line.distance(poly) < 22 and b['h'] > 8 and b['st'] in (0, 1, 2):
        best = None
        for k in range(len(pts)):
            a_, c_ = pts[k], pts[(k + 1) % len(pts)]
            L = math.dist(a_, c_)
            if L < 6: continue
            mx, my = (a_[0] + c_[0]) / 2 + (c_[1] - a_[1]) / L * 3, (a_[1] + c_[1]) / 2 - (c_[0] - a_[0]) / L * 3
            d = nms_line.distance(Point(mx, my))
            if d < 25 and (best is None or d < best[0]): best = (d, k)
        if best: b['lm'] = 'nms'; b['fe'] = best[1]
# Kungsklippan as it looks on Lars's photos (Dec 2026): facade colours and styles by footprint centroid
# roof colours read from the aerial photo (ortho/roofs.py); the hand-picked looks below still win
_rf = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ortho', 'roofs.json')
if os.path.exists(_rf):
    from shapely.strtree import STRtree as _STR
    _R = json.load(open(_rf)); _rp = [Point(q[0], q[1]) for q in _R]; _rt = _STR(_rp); _nr = 0
    for b in buildings:
        pts = [(b['p'][i] / 10, b['p'][i + 1] / 10) for i in range(0, len(b['p']), 2)]
        c_ = Polygon(pts).buffer(0).centroid
        for qi in _rt.query(c_.buffer(1.5)):
            if _rp[qi].distance(c_) < 1.5: b['rc'] = _R[qi][2]; _nr += 1; break
    print('roof colours from the aerial photo', _nr)
KK_LOOK = [
    ((1544, -296), {'lm': 'funkisY', 'c': '#e7cd8b', 'rc': '#5b5f63'}),   # Kungsklippan 3, the yellow 1930s tower with rounded top floor
    ((1569, -302), {'lm': 'funkisY', 'c': '#e7cd8b', 'rc': '#5b5f63'}),
    ((1391, -269), {'lm': 'brickY', 'c': '#ccae72', 'rc': '#6a3b34'}),         # Kungsklippan 11, long yellow-brick block, red-brown top floor
    ((1332, -237), {'lm': 'brickY', 'c': '#ccae72', 'rc': '#6a3b34'}),
    ((1382, -234), {'c': '#b8443b', 'rc': '#8f3730'}),                      # Rådhuset metro entrance, red pavilion
    ((1528, -324), {'c': '#e9d59c'}),                                       # yellow classical house facing the church street
    ((1532, -307), {'c': '#efebe2'}),                                       # white 1930s house with balconies
    ((1488, -284), {'c': '#f1ece1', 'rc': '#33373b'}),                      # Kungsklippan 5: white, gable with an oculus, cream part with black mansard
    ((1453, -279), {'c': '#e9a46f', 'rc': '#2e3236', 'ctw': 'w'}),           # Kungsklippan 7-9 (opposite nr 12): orange, black mansard, corner tower at the west end
    ((1481, -318), {'c': '#ece5d4'}),                                       # white house with green balconies (west side of the church street)
]
for b in buildings:
    pts = [(b['p'][i] / 10, b['p'][i + 1] / 10) for i in range(0, len(b['p']), 2)]
    cx = sum(q[0] for q in pts) / len(pts); cy = sum(q[1] for q in pts) / len(pts)
    for (x, y), look in KK_LOOK:
        if math.dist((cx, cy), (x, y)) < 4: b.update(look)
    if b.get('n') == 'Kungsholms kyrka': b['lm'] = 'kkyrka'
    if b.get('n') == 'Rådhuset': b['twr'] = 'radhus'; b['c'] = '#c9b28a'; b['rc'] = '#6f9f88'; b['st'] = 0  # stone and copper, Ferdinand Boberg 1915
print('landmarks', Counter(b.get('lm') for b in buildings if b.get('lm')))
# boats along the Norr Mälarstrand quay
boats = []
shore_line = island.exterior
for i in range(int(shore_line.length // 9)):
    pt = shore_line.interpolate(i * 9)
    if nms_line.distance(pt) > 45 or pt.x < 150: continue
    nxt = shore_line.interpolate(i * 9 + 1); tx, ty = nxt.x - pt.x, nxt.y - pt.y; L = math.hypot(tx, ty) or 1
    for sgn in (1, -1):
        ox, oy = pt.x + ty / L * 7 * sgn, pt.y - tx / L * 7 * sgn
        if not island.buffer(2).contains(Point(ox, oy)): break
    else: continue
    if hval(f'boat{i}') % 10 < 4: continue
    if boats and math.dist(boats[-1][:2], (ox, oy)) < 16: continue
    boats.append([round(ox, 1), round(oy, 1), round(math.atan2(tx, ty), 3), hval(f'b{i}') % 5])
print('boats', len(boats))
bp = island.buffer(48).exterior.simplify(6)
boat_path = [[round(x, 1), round(y, 1)] for x, y in list(bp.coords)[:-1]]
print('boat path pts', len(boat_path))
extra_trees = [[1078 + math.cos(a) * r, 215 + math.sin(a) * r] for a, r in [(0.3, 22), (1.4, 18), (2.5, 24), (3.6, 20), (4.7, 23), (5.6, 17), (0.9, 30), (3.0, 31)]]

# no trees growing up through the viaduct decks
_deck = unary_union([m['line'].buffer(m['w'] / 2 + 1.5) for m in mways if max(m['el']) > 1]) if mways else Polygon()
if not _deck.is_empty and tree_sz is not None:
    _dp = prep(_deck); keep = [i for i, t in enumerate(trees) if not _dp.contains(Point(t))]
    print('trees under viaducts removed', len(trees) - len(keep)); trees = [trees[i] for i in keep]; tree_sz = [tree_sz[i] for i in keep]
# ---------------- the lilac park on Kungsklippan, planted from Lars's photo: the laser scan misses lilacs and the
# pollarded limes (too low, bare in April). Pink lilac thicket at the west end, dark purple and white lilacs through the
# middle, small white tree lilacs along the north edge and a few knobbly pollarded limes.
lilacs = []; pollards = []
for a in areas:
    if a['c'] != 'park': continue
    pg = Polygon([(a['p'][i] / 10, a['p'][i + 1] / 10) for i in range(0, len(a['p']), 2)])
    if not pg.contains(Point(1474, -257)) or pg.area > 3000: continue
    a['hp'] = 1
    rc = list(pg.minimum_rotated_rectangle.exterior.coords)[:4]
    e0 = (rc[1][0] - rc[0][0], rc[1][1] - rc[0][1]); e1 = (rc[2][0] - rc[1][0], rc[2][1] - rc[1][1])
    if math.hypot(*e0) < math.hypot(*e1): rc = rc[1:] + rc[:1]
    # long axis west to east, cross axis north to south
    pts = sorted(rc, key=lambda p: p[0]); w2 = sorted(pts[:2], key=lambda p: -p[1]); e2 = sorted(pts[2:], key=lambda p: -p[1])
    NW, SW, NE = w2[0], w2[1], e2[0]
    def at(s_, t_):
        x = NW[0] + (NE[0] - NW[0]) * s_ + (SW[0] - NW[0]) * t_; y = NW[1] + (NE[1] - NW[1]) * s_ + (SW[1] - NW[1]) * t_
        return round(x, 1), round(y, 1)
    PLAN = [  # s along, t across, kind (0 dark purple, 1 pale pink-lilac, 2 white), form (0 bush, 1 tree lilac), size
        (.06, .72, 1, 0, 1.15), (.12, .52, 1, 0, 1.0), (.15, .86, 1, 0, 1.2), (.22, .68, 1, 0, 1.1), (.28, .88, 1, 0, 1.05), (.34, .74, 1, 0, .9),
        (.07, .36, 2, 0, .75), (.40, .30, 0, 0, 1.2), (.47, .44, 0, 0, 1.15), (.58, .80, 0, 0, 1.25), (.84, .55, 0, 0, 1.0), (.27, .34, 0, 0, .95),
        (.36, .14, 2, 1, 1.0), (.56, .18, 2, 1, .95), (.70, .30, 2, 1, 1.05), (.76, .62, 2, 1, .9), (.92, .30, 2, 1, .95), (.96, .72, 2, 1, .85),
    ]
    for i, (s_, t_, k_, f_, z_) in enumerate(PLAN):
        x, y = at(s_, t_); lilacs.append([x, y, k_, f_, z_, round((i * 2.39) % 6.28, 2)])
    for s_, t_ in ((.10, .14), (.19, .40), (.48, .10), (.66, .55), (.88, .12)):  # pollarded limes
        x, y = at(s_, t_); pollards.append([x, y, .9])
    print('lilac park planted', len(lilacs))
# ---------------- Ivar Hallströms park on top of Kungsklippan (from Lars's photos): a gravel plateau behind stone walls,
# pollarded limes along the back wall and the south side, benches between them, a pergola wall towards the church street
for a in areas:
    pg = Polygon([(a['p'][i] / 10, a['p'][i + 1] / 10) for i in range(0, len(a['p']), 2)])
    if not pg.contains(Point(1550, -265)) or pg.area > 1500: continue
    a['c'] = 'gravel'; a['hp'] = 1; a['ih'] = 1
    keep = [(i, t) for i, t in enumerate(trees) if not pg.buffer(.5).contains(Point(t))]
    trees = [t for _, t in keep]
    if tree_sz is not None: tree_sz = [tree_sz[i] for i, _ in keep]
    for x, y in ((1562.3, -255.4), (1562.9, -260.6), (1563.6, -265.9), (1541.5, -273.8), (1547, -273.9), (1552.5, -274), (1558, -274), (1563.2, -273.2)):
        pollards.append([x, y, 1.05])
    print('Ivar Hallströms park', round(pg.area))
# facade colours from Lars's evening photos of Bergsgatan and Parmmätargatan, the Serafen houses
LOOK2 = [
    # Polishuset on Bergsgatan (Kronoberg): salmon-orange plaster 1950s blocks, plain punched windows, flat roofs
    ((992.0, -184.8), {'c': '#cd9273', 'up': 'funkis', 'st': 2, 'svc': None, 'fc': None}),
    ((991.5, -185.9), {'c': '#c0866a', 'up': 'funkis', 'st': 2}),
    ((1037.4, -200.8), {'c': '#cd9273', 'up': 'funkis', 'st': 2}), ((1033.9, -210.8), {'c': '#c88a6b', 'up': 'funkis', 'st': 2}),
    ((1018.0, -206.7), {'c': '#cd9273', 'up': 'funkis', 'st': 2}), ((958.4, -190.5), {'c': '#c88a6b', 'up': 'funkis', 'st': 2}),
    # towers out west, from Street View: DN-skrapan pale grey-blue glass with silver bands, the Sweco house dark red brick,
    # Lindhagsskrapan dark blue-grey glass, Kvinnohuset a beige-yellow point block
    ((-350.9, -477.2), {'c': '#b3c3cf', 'up': 'office', 'rc': '#8a8f94'}),
    ((-259.0, -500.0), {'c': '#8a4636', 'mt': 'brick', 'up': 'office', 'rc': '#555a5e'}),
    ((-964.6, 821.2), {'c': '#6f7f8e', 'up': 'office'}),
    ((100.8, 371.0), {'c': '#cdb98f', 'up': 'funkis', 'st': 1}),
    # Rådhuset (Ferdinand Boberg 1915): warm sandstone-beige walls, steep red tile roofs full of small dormers, a stone ground floor
    ((1185, -170), {'c': '#ccb998', 'rc': '#a24a3b', 'rf': 'mansard', 'l': 4, 'h': 17.5, 'pl': 2, 'pc': '#b2a488', 'up': 'funkis', 'fc': None, 'svc': None, 'bal': None, 'bays': None, 'gf': None, '_fix': 1}),
    # Street View pass (Dec 2026): Bergsgatan and Parmmätargatan read in daylight
    ((1478, -315), {'c': '#c9d0c6', 'bal': 1, 'bc': '#2d4a46', 'fc': [[1497, -315, 14, '#d8c4a0']]}),  # sand towards the church square                   # Bergsgatan 12: pale sage with dark green balconies
    ((1448, -312), {'c': '#d8a98f'}),                                            # Bergsgatan 14-16: salmon, the corner too
    ((1403, -302), {'c': '#e4dacb'}),                                            # Bergsgatan 18 corner, pale cream
    ((1388, -341), {'c': '#ddcbb0', 'fc': [[1388, -322, 12, '#8a8c82']]}),        # Parmmätargatan 11 beige, grey-olive towards Bergsgatan
    ((1336, -327), {'c': '#d9d1c1'}),                                            # Bergsgatan 3, light stone-grey plaster
    ((1349, -292), {'lm': 'brickY', 'c': '#c79f6c', 'bc': '#d9dcdc'}),                            # Bergsgatan, yellow brick with balconies
    ((1524, -344), {'c': '#c4b27a'}),                                            # Bergsgatan 6, khaki ochre
    ((1453, -279), {'c': '#dac7a3', 'fc': [[1460, -264, 14, '#d9a88c']]}),         # Parmmätargatan 24 sand; Kungsklippan 9 salmon with a bay
    ((1485, -286), {'bal': 1, 'bc': '#3f5a3c'}),                                 # Kungsklippan 5: dark green balconies towards the church square
    ((1532, -324), {'c': '#d8b97c'}),                                            # Kungsholms kyrkoplan 2, ochre
    ((1535, -226), {'c': '#8f4c3c'}),                                            # Stadsarkivet, dark red-brown brick
    ((1391, -269), {'bc': '#6e9488'}),                                           # yellow brick with verdigris copper bays

    ((1356, -439), {'c': '#d6c4a6'}),                                            # Parmmätargatan corner, beige
    ((1351, -465), {'c': '#cfd2d2'}),                                            # Parmmätargatan 10, grey granite
    ((1391, -477), {'c': '#cdb27a'}),                                            # Eiraskolans gymnastikhall, yellow brick
    ((1393, -366), {'c': '#e2d5be'}),                                            # Parmmätargatan 9: cream on Street View (Mar 2023)
    ((1448, -532), {'fc': [[1405, -445, 35, '#9ea4a8']]}),                       # the modern grey court building at Parmmätargatan's south end
    ((1371, -394), {'c': '#d6c49e'}),                                            # Parmmätargatan 7, sandstone beige
    ((1687, -350), {'c': '#efeadd', 'rc': '#4a4f55', 'st': 0}),                   # Serafimerlasarettet, white
    ((1670, -431), {'c': '#e2bb66', 'rc': '#2f3235', 'st': 0, 'rl': 1}),          # Gripenhielmska malmgården, yellow with a black mansard
    ((1686, -470), {'c': '#e2bb66', 'rc': '#2f3235', 'st': 0, 'rl': 1}),
]
# Kungsholms kyrkoplan: two rows of angled bays down the middle of the square, inside the one-way loop (orthophoto and Street View)
for _s in (1, -1): park_lines.append({'p': [1512.3, -288, 1506.4, -311, 1500.6, -334], 's': _s, 'o': 1, 'w': 8.8, 'real': 1})
# granite retaining walls with stairs, placed from Street View and the laser terrain's steps (Dec 2026)
# p: the wall's line; hs: which side is high (1 = left of the line's direction); st: stairs [x, y, uphill heading (rad), length, width]
WALLS = [
    {'p': [1494, -250.5, 1512, -253.5, 1531, -256.8], 'hs': 1, 'st': [[1533.2, -259.5, 1.35, 5.5, 2.6]]},   # under Stadsarkivet, stairs up at the east end
    {'p': [1372.5, -213.2, 1378, -212.2, 1384.5, -211], 'hs': 1, 'st': [[1371.2, -216.5, 1.62, 4.5, 2.0]]},  # Kungsklippan 11, stairs by the white house
    {'p': [1369.8, -223.5, 1368.9, -240, 1367.8, -257], 'hs': 1, 'par': .9},
    # the abutment of S:t Eriksbron: the plateau of S:t Eriksgatan stands 14 m above Kungsholms strand (laser terrain step), as
    # one stone wall between the corner houses, thick enough to fill the slope behind it
    {'p': [655, 494.6, 668, 493.4, 680, 492.0, 690, 489.0, 696, 486.6], 'hs': -1, 'top': 17.25, 'th': 4.5},                                   # parapet along the raised pavement down Kungsklippan
]
_lmw = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lm', 'walls.json')
if os.path.exists(_lmw): _aw = json.load(open(_lmw)); WALLS += _aw; print('retaining walls from the laser terrain', len(_aw))  # see lm/walls.py
_hand = set()
for (x, y), look in LOOK2:
    best, bd = None, 6
    for bi_, b in enumerate(buildings):
        d = math.dist(b['_va'], (x, y))
        if d < bd: best, bd = bi_, d
    if best is None:  # a landmark given by a point inside its footprint
        for bi_ in range(len(buildings)):
            if fp_union[bi_].contains(Point(x, y)): best = bi_; break
    if best is not None:
        for k_, v_ in look.items():
            if v_ is None: buildings[best].pop(k_, None)
            else: buildings[best][k_] = v_
        _hand.add(best)
    else: print('LOOK2 miss', x, y)
# Street View colours for the houses not set by hand above
_svn = 0
for o in _svc.values():
    for bi_, b in enumerate(buildings):
        if bi_ in _hand or b.get('lm') in ('landsting', 'grubben', 'klippan'): continue
        if fp_union[bi_].centroid.distance(Point(*o['at'])) < 1.5:
            b['c'] = o['c']; b['svc'] = 1
            if len(o['fc']) > 1: b['fc'] = o['fc']
            _svn += 1; break
print('Street View facade colours on', _svn, 'houses')
# how each house is built, read off Street View pictures (sv/looks.py: style, brick, plinth, shop fronts, balconies,
# bay windows, mansards); houses no picture shows borrow it from described neighbours on their street
_lk = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sv', 'looks.json'))) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sv', 'looks.json')) else []
_lkn = [0, 0]
for o in _lk:
    for bi_, b in enumerate(buildings):
        if fp_union[bi_].centroid.distance(Point(*o['at'])) < 1.5:
            if b.get('_fix'): break                                   # landmarks built by hand take nothing from the street
            for k, v in o.items():
                if k in ('at', 'seen', 'style'): continue
                if bi_ in _hand and k in b: continue                       # what was set by hand from photos stays
                if b.get('lm') and k in ('st', 'up', 'l', 'mt'): continue  # hand-modelled kinds keep their build
                b[k] = v
            _lkn[0 if o['seen'] else 1] += 1; break
print('Street View build-up on', _lkn[0], 'houses seen and', _lkn[1], 'filled in from their street')
for b in buildings: b.pop('_va', None); b.pop('_fix', None)
out = {'island': {'p': ring(island.exterior.coords), 'o': [ring(i.coords) for i in island.interiors]},
       'buildings': buildings, 'roads': roads, 'plazas': plazas, 'areas': areas, 'names': names,
       'trees': [r(v) for t in trees for v in t], 'benches': benches, 'spawn': spawn, 'shops': shops, 'shopSigns': shop_signs, 'places': places, 'heights': heights, 'boats': boats, 'boatPath': boat_path, 'parking': park_lines, 'asph': asph_out, 'curbs': curbs, 'crossings': crossings, 'xcross': xcross, 'xsig': xsig, 'lamps': lamps, 'doors': doors, 'signsAll': signs_all, 'stops': stops, 'graph': graph, 'junctions': [[round(x, 1), round(y, 1)] for x, y in junctions], 'bikes': bikes, 'seating': seating, 'cycle': cycle_routes, 'graves': graves, 'mways': mways_out, 'canopies': canopies, 'piers': piers, 'xtrees': [] if tree_sz is not None else [[round(x, 1), round(y, 1)] for x, y in extra_trees], **({'tsz': [round(v * 10) for t in tree_sz for v in t]} if tree_sz is not None else {}),
       'passages': passages, 'lilacs': lilacs, 'pollards': pollards, 'walls': WALLS, 'origin': [LON0, LAT0]}
_gm = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ortho', 'frame.json')
if os.path.exists(_gm): out['gmask'] = json.load(open(_gm))  # ground cover masks from the orthophoto, see ortho/cover.py
json.dump(out, open(OUT, 'w'), separators=(',', ':'), ensure_ascii=False)
