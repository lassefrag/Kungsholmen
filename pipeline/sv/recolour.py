"""Run after prep.py. Wall colours measured from pixels go wrong in glare and deep shade; the described colours (sv/desc_*.json) judge the
sunlit wall. Where the two disagree clearly, the described colour wins. Such houses get svc = 2: the game then leaves the colour as it is."""
import json, glob, sys
from collections import defaultdict
P = '/home/claude/kgame/site/kungsholmen.json'
d = json.load(open(P)); B = d['buildings']
def lab(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]; c = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]
    x, y, z = (.4124*c[0]+.3576*c[1]+.1805*c[2]) / .9505, .2126*c[0]+.7152*c[1]+.0722*c[2], (.0193*c[0]+.1192*c[1]+.9505*c[2]) / 1.089
    f = lambda t: t ** (1/3) if t > .008856 else 7.787 * t + 16/116
    return 116*f(y)-16, 500*(f(x)-f(y)), 200*(f(y)-f(z))
def dE(a, b): p, q = lab(a), lab(b); return ((.6*(p[0]-q[0]))**2 + (p[1]-q[1])**2 + (p[2]-q[2])**2) ** .5  # lightness counts less: it depends on the light
R = defaultdict(list)
for f in glob.glob('/home/claude/kgame/sv/desc_*.json'):
    for r in json.load(open(f)):
        if r.get('wall_hex') and len(r['wall_hex']) == 7 and r.get('confidence') != 'low': R[r['building']].append(((r.get('x_to') or 0) - (r.get('x_from') or 0), r['wall_hex'].lower()))
n = m = 0
for i, rs in R.items():
    b = B[i]
    if not b.get('svc') or not b.get('c'): continue
    hexes = [h for _, h in rs]; brick = b.get('mt') == 'brick'; med = min(hexes, key=lambda h: sum(dE(h, q) * w for w, q in rs)); near = lambda c: min(hexes, key=lambda h: dE(c, h))
    def fix(c):  # brick: trust the description; plaster: meet halfway, and keep it as light as a sunlit wall
        h = med if brick and len(set(hexes)) < 3 else near(c)
        if dE(c, h) <= 11: return None
        if brick: return h
        p, q = [[int(v[i:i+2], 16) for i in (1, 3, 5)] for v in (c, h)]; mx = [u * .5 + v * .5 for u, v in zip(p, q)]; k = max(1, min(1.18, 176 / (sum(mx) / 3))); return '#%02x%02x%02x' % tuple(min(246, round(v * k)) for v in mx)
    h = fix(b['c'])
    if h: b['c'] = h; b['svc'] = 2; n += 1
    for q in b.get('fc') or []:
        h = fix(q[3])
        if h: q[3] = h; b['svc'] = 2; m += 1
json.dump(d, open(P, 'w'), ensure_ascii=False, separators=(',', ':')); print('house colours corrected', n, 'facade pieces', m)
