"""Merges the house descriptions read off Street View (sv/desc_*.json) into one look per house, in the game's terms,
and fills in houses no picture shows from the nearest described houses on the same street.
Writes sv/looks.json: [{'at': [x, y] footprint centroid, 'seen': n pictures | 0 inferred, ...game fields}]"""
import json, glob, math, colorsys, statistics
from collections import Counter, defaultdict
from shapely.geometry import Polygon, LineString, Point
from shapely.strtree import STRtree

D = json.load(open('/home/claude/kgame/site/kungsholmen.json'))
recs = [r for f in sorted(glob.glob('/home/claude/kgame/sv/desc_*.json')) for r in json.load(open(f))]
W = {'high': 3, 'medium': 2, 'low': 1}
by = defaultdict(list)
for r in recs:
    if isinstance(r.get('building'), int) and 0 <= r['building'] < len(D['buildings']): by[r['building']].append(r)

def vote(rs, key, default=None):
    c = Counter()
    for r in rs:
        v = r.get(key)
        if isinstance(v, dict): v = json.dumps(v, sort_keys=True)
        if v is not None: c[v] += W.get(r.get('confidence'), 1)
    if not c: return default
    v = c.most_common(1)[0][0]
    return json.loads(v) if isinstance(v, str) and v.startswith('{') else v
def lift(h):  # the describers judge colours by eye in daylight; keep them, only a touch lighter for the game's light
    try:
        r, g, b = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    except Exception: return None
    hh, l, s = colorsys.rgb_to_hls(r, g, b); l = min(.95, l * 1.06 + .02)
    return '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in colorsys.hls_to_rgb(hh, l, s))

STYLE = {'1880-1900 ornamented': (0, 'townB'), '1900-1915 jugend': (0, 'townA'), '1920s classicism': (0, 'funkis'),
         '1930-1950 funkis': (1, 'funkis'), '1950-1975 modern': (1, 'funkis'), '1975+ modern': (2, 'office'),
         'industrial/brick block': (0, 'tbrick'), 'church/public': (None, None)}
BW = {'every bay': 'every', 'some bays': 'some', 'centre column': 'centre', 'corners': 'corners'}

def look_of(rs, b):
    o = {}
    st_ = vote(rs, 'style')
    st, up = STYLE.get(st_, (None, None))
    mat = vote(rs, 'material')
    if st is not None: o['st'] = st; o['up'] = up; o['style'] = st_
    if mat == 'brick': o['mt'] = 'brick'
    if mat in ('glass/metal', 'concrete/panels') and st in (1, 2): o['up'] = 'office'; o['st'] = 2
    fl = [r['floors'] for r in rs if isinstance(r.get('floors'), int) and 1 <= r['floors'] <= 16]
    if fl:
        f = round(statistics.median(fl))
        if 2.6 <= b['h'] / f <= 4.4: o['l'] = f
    gf = vote(rs, 'ground_floor')
    if gf == 'shops': o['gf'] = 'shops'
    pl = vote(rs, 'plinth')
    o['pl'] = {'granite': 1, 'rusticated ground floor': 2, 'none': 0}.get(pl, None)
    if o['pl'] is None: del o['pl']
    pc = vote([r for r in rs if r.get('plinth') == pl], 'plinth_hex')
    if pc and o.get('pl'): o['pc'] = lift(pc)
    aw = vote(rs, 'awnings')
    if isinstance(aw, dict) and aw.get('hex'): o['aw'] = lift(aw['hex'])
    bal = vote(rs, 'balconies')
    if isinstance(bal, dict) and bal.get('type'):
        o.update({'bal': 1, 'bt': bal['type'], 'bc': lift(bal.get('hex') or '#f4f1ea') or '#f4f1ea', 'bw': BW.get(bal.get('where'), 'some'), 'bf': 'some' if bal.get('floors') == 'some' else 'all', 'bstreet': 1})
    bays = [r['bays'] for r in rs if isinstance(r.get('bays'), int)]
    if bays and max(bays) > 0:
        o['bays'] = int(round(statistics.median([x for x in bays if x > 0]))); o['bs'] = vote([r for r in rs if r.get('bays')], 'bay_shape', 'box') or 'box'
    rf = vote(rs, 'roof')
    if rf == 'mansard': o['rf'] = 'mansard'; o['dorm'] = bool(vote(rs, 'dormers', False))
    elif rf == 'flat': o['rs'] = 'flat'
    if vote(rs, 'arched_windows') in ('many', 'top floor') and o.get('up') in ('funkis', 'townB'): o['up'] = 'townA'
    fr = vote(rs, 'window_frames')
    if fr in ('white', 'brown', 'green', 'grey', 'black'): o['fr'] = fr
    if o.get('mt') == 'brick' and vote(rs, 'arched_windows') in ('many', 'top floor'): o['aw2'] = 1
    return o

polys = {i: Polygon([(b['p'][k] / 10, b['p'][k + 1] / 10) for k in range(0, len(b['p']), 2)]) for i, b in enumerate(D['buildings']) if len(b['p']) >= 6}
looks = {}
for bi, rs in by.items():
    rs = [r for r in rs if r.get('confidence') != 'low'] or rs
    o = look_of(rs, D['buildings'][bi]); c = polys[bi].centroid
    o['at'] = [round(c.x, 1), round(c.y, 1)]; o['seen'] = len(rs)
    looks[bi] = o
print('houses described', len(looks), 'records', len(recs))

# houses no picture shows: borrow the build-up (style, plinth, balconies, bays) of the nearest described houses on
# the same street, when those agree; colours stay as they are
roads = [(LineString([(r['p'][i] / 10, r['p'][i + 1] / 10) for i in range(0, len(r['p']), 2)]), r['n']) for r in D['roads'] if r['k'] == 0 and len(r['p']) >= 4 and r['n'] >= 0]
rt = STRtree([l for l, _ in roads])
def street(pg):
    c = pg.centroid; ks = rt.query(c.buffer(40))
    if not len(ks): return None
    k = min(ks, key=lambda k: roads[k][0].distance(pg)); return roads[k][1] if roads[k][0].distance(pg) < 25 else None
seen_st = {bi: street(polys[bi]) for bi in looks}
seen_ids = list(looks)
inferred = 0
for bi, pg in polys.items():
    b = D['buildings'][bi]
    if bi in looks or b.get('lm') or b['h'] < 8 or b.get('k') == 2: continue
    s_ = street(pg)
    if s_ is None: continue
    cands = sorted(((polys[j].distance(pg), j) for j in seen_ids if seen_st[j] == s_ and polys[j].distance(pg) < 90), key=lambda t: t[0])[:3]
    if len(cands) < 2: continue
    ls = [looks[j] for _, j in cands]
    st_ = Counter(l.get('style') for l in ls).most_common(1)[0]
    if st_[0] is None or st_[1] < 2: continue
    src = [l for l in ls if l.get('style') == st_[0]]
    o = {k: src[0][k] for k in ('st', 'up', 'style') if k in src[0]}
    for k in ('pl', 'mt'):
        v = Counter(l.get(k) for l in src).most_common(1)[0]
        if v[0] is not None and v[1] >= 2: o[k] = v[0]
    if sum(1 for l in src if l.get('bal')) >= 2:
        o.update({k: src[0][k] for k in ('bal', 'bt', 'bw', 'bf', 'bstreet') if k in src[0]}); o['bc'] = Counter(l.get('bc') for l in src if l.get('bc')).most_common(1)[0][0]
    if sum(1 for l in src if l.get('bays')) >= 2 and pg.length > 30: o['bays'] = 1 if pg.length < 60 else 2; o['bs'] = src[0].get('bs', 'box')
    if sum(1 for l in src if l.get('rf') == 'mansard') >= 2: o['rf'] = 'mansard'
    c = pg.centroid; o['at'] = [round(c.x, 1), round(c.y, 1)]; o['seen'] = 0
    looks[bi] = o; inferred += 1
print('houses filled in from their street', inferred)
json.dump(list(looks.values()), open('/home/claude/kgame/sv/looks.json', 'w'))
c = Counter(l.get('style') for l in looks.values() if l['seen']); print('styles seen', dict(c))
print('with balconies', sum(1 for l in looks.values() if l.get('bal')), 'bays', sum(1 for l in looks.values() if l.get('bays')), 'shops', sum(1 for l in looks.values() if l.get('gf')), 'brick', sum(1 for l in looks.values() if l.get('mt')), 'mansard', sum(1 for l in looks.values() if l.get('rf')))
