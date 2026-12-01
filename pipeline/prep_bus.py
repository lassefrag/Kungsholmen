import json, math, sys
from shapely.geometry import LineString, Point, Polygon
from shapely.prepared import prep
D = json.load(open('site/kungsholmen.json'))
LON0, LAT0 = D['origin']; KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
pr = lambda lon, lat: ((lon - LON0) * KX, (lat - LAT0) * KY)
isl = Polygon([(D['island']['p'][i] / 10, D['island']['p'][i + 1] / 10) for i in range(0, len(D['island']['p']), 2)])
islp = prep(isl.buffer(3)); near_isl = prep(isl.buffer(250))
el = json.load(open('data/bus.json'))['elements']
nodes = {e['id']: e for e in el if e['type'] == 'node'}; ways = {e['id']: e for e in el if e['type'] == 'way'}
rels = [e for e in el if e['type'] == 'relation' and e['tags'].get('route') == 'bus']
masters = {}
for e in el:
    if e['type'] == 'relation' and e['tags'].get('type') == 'route_master':
        for m in e.get('members', []): masters[m['ref']] = e['tags']
def chain(wids):
    seq = []
    for wid in wids:
        w = ways.get(wid)
        if not w: continue
        pts = [n for n in w['nodes'] if n in nodes]
        if len(pts) < 2: continue
        if not seq: seq = pts[:]; continue
        if seq[-1] == pts[0]: seq += pts[1:]
        elif seq[-1] == pts[-1]: seq += pts[::-1][1:]
        elif seq[0] == pts[-1] and len(seq) == len(w['nodes']): seq = pts + seq[1:]
        elif seq[0] == pts[0] and len(seq) == len(w['nodes']): seq = pts[::-1] + seq[1:]
        else:
            # gap: join to nearest end
            a = nodes[seq[-1]]; p0, p1 = nodes[pts[0]], nodes[pts[-1]]
            d0 = (a['lat'] - p0['lat']) ** 2 + (a['lon'] - p0['lon']) ** 2; d1 = (a['lat'] - p1['lat']) ** 2 + (a['lon'] - p1['lon']) ** 2
            seq += pts if d0 <= d1 else pts[::-1]
    return seq
NIGHT = {str(n) for n in list(range(91, 97)) + list(range(191, 199))}
lines = []; stops = {}
for r in rels:
    t = r['tags']; ref = t.get('ref')
    if not ref or t.get('network', 'SL') not in ('SL',) and 'SL' not in t.get('operator', '') : continue
    mt = masters.get(r['id'], {})
    seq = chain([m['ref'] for m in r['members'] if m['type'] == 'way' and m.get('role', '') in ('', 'forward', 'backward')])
    if len(seq) < 2: continue
    xy = [pr(nodes[n]['lon'], nodes[n]['lat']) for n in seq]
    ls = LineString(xy)
    # span: from first to last point near the island
    idx = [i for i, p in enumerate(xy) if near_isl.contains(Point(p))]
    if not idx: continue
    sub = xy[idx[0]:idx[-1] + 1]
    if len(sub) < 2: continue
    sl = LineString(sub)
    inside_len = sl.intersection(isl.buffer(3)).length
    if inside_len < 150: continue
    sl = sl.simplify(1.0)
    st = []
    for m in r['members']:
        if m['type'] != 'node' or not m.get('role', '').startswith(('stop', 'platform')): continue
        n = nodes.get(m['ref'])
        if not n: continue
        p = pr(n['lon'], n['lat']); pt = Point(p)
        if not islp.contains(pt): continue
        name = n.get('tags', {}).get('name')
        s = sl.project(pt)
        if sl.interpolate(s).distance(pt) > 40: continue
        if any(abs(s - q[0]) < 30 for q in st):
            if name and m['role'].startswith('platform'):
                for q in st:
                    if abs(s - q[0]) < 30: q[1] = q[1] or name
            continue
        st.append([round(s, 1), name])
        if m['role'].startswith('platform') or name:
            key = name or f'{round(p[0])},{round(p[1])}'
            stops.setdefault(key, {'name': name, 'pts': [], 'lines': set()})
            stops[key]['pts'].append(p); stops[key]['lines'].add(ref)
    st.sort()
    for q in st:
        p = sl.interpolate(q[0]); q.append(round(p.x, 1)); q.append(round(p.y, 1))
    colour = (t.get('colour') or mt.get('colour') or '').lower()
    blue = colour in ('blue', '#0089ca', '#1a77c2') or ref in ('1', '2', '3', '4', '6')
    iv = t.get('interval') or mt.get('interval')
    try: iv = float(str(iv).split(':')[-1] if ':' in str(iv) else iv)
    except Exception: iv = None
    if not iv: iv = 6 if blue else (30 if ref in NIGHT else 12 if len(ref) <= 2 else 20)
    lines.append({'ref': ref, 'name': t.get('name', ''), 'to': t.get('to', ''), 'blue': blue, 'night': ref in NIGHT, 'iv': iv,
                  'p': [round(v, 1) for c in sl.coords for v in c], 'st': st})
seen = set(); ded = []
for l in lines:
    k = (l['ref'], tuple(s[1] for s in l['st']), round(l['p'][0]), round(l['p'][1]))
    if k in seen: continue
    seen.add(k); ded.append(l)
lines = ded
# merge stop clusters into one sign per name and side of the street
signs = []
for k, v in stops.items():
    used = []
    for p in v['pts']:
        if any(math.dist(p, q) < 25 for q in used): continue
        used.append(p)
        signs.append([round(p[0], 1), round(p[1], 1), v['name'] or '', sorted(v['lines'], key=lambda s: (len(s), s))])
print(len(lines), 'directions;', len(signs), 'stop signs')
for l in sorted(lines, key=lambda l: (len(l['ref']), l['ref'])): print(l['ref'], l['to'] or l['name'][:40], 'blue' if l['blue'] else '', l['iv'], len(l['st']), 'stops', [s[1] for s in l['st']][:6])
json.dump({'lines': lines, 'signs': signs}, open('site/buses.json', 'w'), ensure_ascii=False, separators=(',', ':'))
