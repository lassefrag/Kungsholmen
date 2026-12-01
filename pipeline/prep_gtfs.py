"""SL GTFS (static, regional) -> site/buses.json for the Kungsholmen game.

Usage: python3 -I prep_gtfs.py <gtfs_dir_or_prefix_map.json> site/kungsholmen.json site/buses.json

Picks one representative weekday, Saturday and Sunday from calendar_dates, finds every SL bus
trip that stops at two or more stops on the island, groups them by line, direction and stop
pattern, and writes for each variant:
  ref, to (headsign), blue, p (shape clipped to the island area, metres, flat list),
  st [[s, name, x, y, tOffSeconds, platform]], n {wd, sa, su: departures per hour 0..23}
Coordinates use the same local projection as kungsholmen.json.
"""
import csv, json, math, sys, statistics
from collections import Counter, defaultdict
import pyarrow.csv as pcsv, pyarrow.compute as pc, pyarrow as pa
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import substring
from shapely.prepared import prep

FILES, GAME, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
F = json.load(open(FILES))  # {"trips": path, "stops": path, ...}
D = json.load(open(GAME))
LON0, LAT0 = D['origin']; KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
pr = lambda lon, lat: ((lon - LON0) * KX, (lat - LAT0) * KY)
ip = D['island']['p']
isl = Polygon([(ip[i] / 10, ip[i + 1] / 10) for i in range(0, len(ip), 2)]).buffer(0)
on_isl = prep(isl.buffer(25)); near_isl = prep(isl.buffer(260))
DAYS = {'wd': '20270113', 'sa': '20270116', 'su': '20270117'}
SL = '14010000000001001'

def rows(name):
    with open(F[name], encoding='utf-8-sig', newline='') as f: yield from csv.DictReader(f)

routes = {r['route_id']: r for r in rows('routes') if r['agency_id'] == SL and r['route_type'] == '700'}
svc_days = defaultdict(set)
for r in rows('calendar_dates'):
    for k, d in DAYS.items():
        if r['date'] == d and r['exception_type'] == '1': svc_days[r['service_id']].add(k)
stops = {}
for r in rows('stops'):
    if r['location_type'] not in ('0', ''): continue
    x, y = pr(float(r['stop_lon']), float(r['stop_lat']))
    stops[r['stop_id']] = (r['stop_name'], x, y, r['platform_code'], r['parent_station'])
isl_stops = {k for k, v in stops.items() if on_isl.contains(Point(v[1], v[2]))}
print('island platforms', len(isl_stops))
trips = {}
for r in rows('trips'):
    if r['route_id'] in routes and r['service_id'] in svc_days:
        trips[r['trip_id']] = (r['route_id'], r['direction_id'], r['shape_id'], svc_days[r['service_id']], r['trip_headsign'])
print('candidate trips', len(trips))

# stream stop_times with pyarrow, keep only rows at island stops for candidate trips
st = pcsv.read_csv(F['stop_times'], convert_options=pcsv.ConvertOptions(
    include_columns=['trip_id', 'departure_time', 'arrival_time', 'stop_id', 'stop_sequence', 'stop_headsign'],
    column_types={'trip_id': pa.string(), 'stop_id': pa.string(), 'departure_time': pa.string(), 'arrival_time': pa.string(),
                  'stop_sequence': pa.int32(), 'stop_headsign': pa.string()}))
st = st.filter(pc.is_in(st['stop_id'], value_set=pa.array(sorted(isl_stops))))
st = st.filter(pc.is_in(st['trip_id'], value_set=pa.array(sorted(trips))))
print('island stop_times rows', st.num_rows)
def secs(t): h, m, s = map(int, t.split(':')); return h * 3600 + m * 60 + s
by_trip = defaultdict(list)
for tid, dep, arr, sid, seq, hs in zip(*[st[c].to_pylist() for c in ['trip_id', 'departure_time', 'arrival_time', 'stop_id', 'stop_sequence', 'stop_headsign']]):
    by_trip[tid].append((seq, sid, secs(arr), secs(dep), hs or ''))

variants = defaultdict(list)
for tid, lst in by_trip.items():
    if len(lst) < 2: continue
    lst.sort()
    rid, did, shp, days, ths = trips[tid]
    key = (routes[rid]['route_short_name'], did, tuple(x[1] for x in lst))
    variants[key].append((tid, lst, shp, days, ths))
print('variants', len(variants))

# keep the main patterns: per (line, direction) every pattern with >= 12% of the trips or >= 20 trips/day
groups = defaultdict(list)
for k, v in variants.items(): groups[k[:2]].append((k, v))
keep = []
for g, lst in groups.items():
    tot = sum(len(v) for _, v in lst)
    lst.sort(key=lambda kv: -len(kv[1]))
    for i, (k, v) in enumerate(lst):
        if i == 0 or len(v) >= .12 * tot or len(v) >= 20: keep.append((k, v))

need_shapes = {Counter(t[2] for t in v).most_common(1)[0][0] for _, v in keep}
sh = pcsv.read_csv(F['shapes'], convert_options=pcsv.ConvertOptions(
    include_columns=['shape_id', 'shape_pt_lat', 'shape_pt_lon', 'shape_pt_sequence'],
    column_types={'shape_id': pa.string()}))
sh = sh.filter(pc.is_in(sh['shape_id'], value_set=pa.array(sorted(need_shapes))))
shapes = defaultdict(list)
for sid, la, lo, sq in zip(*[sh[c].to_pylist() for c in ['shape_id', 'shape_pt_lat', 'shape_pt_lon', 'shape_pt_sequence']]):
    shapes[sid].append((sq, pr(lo, la)))
for k in shapes: shapes[k] = [p for _, p in sorted(shapes[k])]

def clean_name(n): return n.replace(' (Stockholm)', '').strip()
out = []
for (ref, did, pat), v in keep:
    shp = Counter(t[2] for t in v).most_common(1)[0][0]
    pts = shapes.get(shp)
    if not pts or len(pts) < 2: continue
    full = LineString(pts)
    # project stops in order (monotonic search so loops do not confuse it)
    ss = []; last = 0
    for sid in pat:
        n, x, y, plat, _ = stops[sid]
        s = full.project(Point(x, y))
        if s < last - 5:  # loop: search only forward
            seg = substring(full, last, full.length); s = last + seg.project(Point(x, y))
        ss.append(s); last = s
    a, b = ss[0], ss[-1]
    # extend to where the shape leaves the area near the island (max 450 m beyond the end stops)
    step = 10
    s0 = a
    while s0 - step > max(0, a - 450) and near_isl.contains(full.interpolate(s0 - step)): s0 -= step
    s1 = b
    while s1 + step < min(full.length, b + 450) and near_isl.contains(full.interpolate(s1 + step)): s1 += step
    sub = substring(full, s0, s1).simplify(.6)
    if sub.length < 120: continue
    # stop time offsets relative to the first island stop (median over trips)
    offs = [[] for _ in pat]; deps = {'wd': [], 'sa': [], 'su': []}; hs = Counter()
    for tid, lst, _, days, ths in v:
        t0 = lst[0][3]
        for i, row in enumerate(lst): offs[i].append(row[2] - t0 if i else 0)
        for d in days: deps[d].append(t0)
        hs[lst[0][4] or ths] += 1
    stl = []
    for i, sid in enumerate(pat):
        n, x, y, plat, _ = stops[sid]
        stl.append([round(ss[i] - s0, 1), clean_name(n), round(x, 1), round(y, 1), round(statistics.median(offs[i])), plat])
    n24 = {d: [0] * 24 for d in deps}
    for d, lst in deps.items():
        for t in lst: n24[d][(t // 3600) % 24] += 1
    if sum(sum(x) for x in n24.values()) == 0: continue
    r = next(r for r in routes.values() if r['route_short_name'] == ref)
    to = clean_name(hs.most_common(1)[0][0]) or clean_name(stops[pat[-1]][0])
    flat = [round(c, 1) for xy in sub.coords for c in xy]
    out.append({'ref': ref, 'dir': int(did), 'to': to, 'name': f'Buss {ref} mot {to}', 'blue': r.get('route_desc') == 'blåbuss',
                'night': False, 'lead': round(a - s0, 1), 'p': flat, 'st': stl, 'n': n24, 'trips': len(v)})
    # night line = no departures between 07 and 20 on weekdays
    out[-1]['night'] = sum(n24['wd'][7:20]) == 0 and sum(n24['sa'][7:20]) == 0
out.sort(key=lambda l: (int(''.join(c for c in l['ref'] if c.isdigit()) or 0), l['ref'], l['dir'], -l['trips']))
# stop signs from GTFS platforms on the island: x, y, name, lines, platform
serve = defaultdict(set)
for l in out:
    for q in l['st']: serve[(q[1], q[2], q[3], q[5])].add(l['ref'])
signs = [[x, y, n, sorted(refs, key=lambda s: (len(s), s)), plat] for (n, x, y, plat), refs in serve.items()]
json.dump({'src': 'SL GTFS Sverige 3 / Trafiklab, feed 2026-12-01; days ' + ','.join(DAYS.values()), 'lines': out, 'signs': signs},
          open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print('lines', len(out), 'signs', len(signs))
for l in out: print(f"{l['ref']:>4} d{l['dir']} {l['to'][:26]:26} trips {l['trips']:4} stops {len(l['st']):2} len {round(LineString([(l['p'][i], l['p'][i+1]) for i in range(0, len(l['p']), 2)]).length)} wd/h {l['n']['wd'][8]},{l['n']['wd'][13]},{l['n']['wd'][23]} blue {l['blue']} night {l['night']}")
