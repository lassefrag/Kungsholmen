"""Which houses each Street View picture shows, and where: every picture column is cast into the footprints.
Writes sv/visible.json and a labelled copy of every picture in sv/ann/ (a strip under the picture names the house in each span)."""
import json, math, os, glob
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon, LineString, Point
from shapely.strtree import STRtree

D = json.load(open('/home/claude/kgame/site/kungsholmen.json'))
polys, idx = [], []
for i, b in enumerate(D['buildings']):
    if len(b['p']) >= 6: polys.append(Polygon([(b['p'][k] / 10, b['p'][k + 1] / 10) for k in range(0, len(b['p']), 2)])); idx.append(i)
tree = STRtree(polys)
os.makedirs('/home/claude/kgame/sv/ann', exist_ok=True)
PAL = [(230, 60, 60), (40, 140, 230), (40, 180, 80), (230, 150, 30), (160, 70, 200), (20, 170, 170), (200, 60, 140), (120, 120, 30)]
out = []
for f in sorted(glob.glob('/home/claude/kgame/sv/shots_*.json')):
    for s in json.load(open(f)):
        im = Image.open('/home/claude/kgame/' + s['img']).convert('RGB'); W, H = im.size
        fpx = (W / 2) / math.tan(math.radians(s['fov'] / 2)); cam = Point(s['x'], s['y'])
        near = list(tree.query(cam.buffer(60)))
        cols = []
        for u in range(0, W, 2):
            az = math.radians(s['h']) + math.atan((u - W / 2) / fpx)
            ray = LineString([(s['x'], s['y']), (s['x'] + 60 * math.sin(az), s['y'] + 60 * math.cos(az))])
            best = None
            for k in near:
                x = ray.intersection(polys[k].exterior)
                if x.is_empty: continue
                for p in getattr(x, 'geoms', [x]):
                    d = cam.distance(p)
                    if best is None or d < best[0]: best = (d, k)
            cols.append((u, idx[best[1]] if best else None, best[0] if best else None))
        spans = []
        for u, bi, d in cols:
            if spans and spans[-1]['building'] == bi: spans[-1]['u1'] = u + 2; spans[-1]['d'].append(d)
            else: spans.append({'building': bi, 'u0': u, 'u1': u + 2, 'd': [d]})
        spans = [sp for sp in spans if sp['building'] is not None and sp['u1'] - sp['u0'] >= 24]
        # labelled copy: a strip under the picture
        a = Image.new('RGB', (W, H + 26), (255, 255, 255)); a.paste(im, (0, 0)); dr = ImageDraw.Draw(a)
        vis = []
        for j, sp in enumerate(spans):
            c = PAL[sp['building'] % len(PAL)]
            dr.rectangle([sp['u0'], H + 2, sp['u1'] - 1, H + 24], fill=c)
            dr.line([sp['u0'], 0, sp['u0'], H], fill=c, width=1)
            dr.text((sp['u0'] + 3, H + 7), 'B%d' % sp['building'], fill=(255, 255, 255))
            b = D['buildings'][sp['building']]
            vis.append({'building': sp['building'], 'x_from': sp['u0'], 'x_to': sp['u1'], 'dist_m': round(min(sp['d']), 1),
                        'laser_height_m': b['h'], 'levels_in_data': b.get('l')})
        name = os.path.basename(s['img'])
        a.save('/home/claude/kgame/sv/ann/' + name, quality=90)
        out.append({'img': 'sv/ann/' + name, 'orig': s['img'], 'cam': [s['x'], s['y']], 'heading': s['h'], 'visible': vis})
json.dump(out, open('/home/claude/kgame/sv/visible.json', 'w'), indent=1)
allb = {v['building'] for o in out for v in o['visible']}
print('pictures', len(out), 'houses seen', len(allb))
