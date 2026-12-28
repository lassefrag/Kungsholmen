"""Facade corrections read off Google Street View (facts only, no images). apply(D) edits D['buildings'] in place, matched by centroid (within 3 m)."""
import json, math, os

PATCHES = [
    (704.0, -194.9, {'c': '#a4573f', 'mt': 'brick', 'fr': 'white', 'pl': 1, 'pc': '#8c8174'}),
    (721.3, -209.4, {'c': '#94523f', 'mt': 'brick', 'fr': 'white', 'pl': 1, 'pc': '#8c8174', 'bal': 1, 'bt': 'iron', 'bw': 'some', 'bc': '#2e2e2e', 'bstreet': 1}),
    (737.9, -216.2, {'c': '#9c5743', 'mt': 'brick', 'fr': 'white', 'pl': 1, 'pc': '#8c8174', 'bal': 1, 'bt': 'iron', 'bw': 'centre', 'bc': '#2e2e2e', 'bstreet': 1}),
    (754.2, -222.9, {'c': '#a25a43', 'mt': 'brick', 'fr': 'white', 'pl': 2, 'pc': '#6f6258', 'gf': 'shops', 'bal': 1, 'bt': 'iron', 'bw': 'corners', 'bc': '#2e2e2e', 'bstreet': 1}),
    (839.6, -261.0, {'c': '#d8976a', 'up': 'funkis', 'fr': 'grey', 'pl': 1, 'pc': '#74675e', 'gf': 'shops', 'aw': '#242424'}),
    (918.6, -253.5, {'c': '#c2a47b', 'up': 'townA', 'fr': 'green', 'pl': 2, 'pc': '#ab9574', 'gf': 'shops', 'aw': '#a8383c', 'arc': 1}),
    (988.4, -296.4, {'c': '#e2dac8', 'up': 'townB', 'fr': 'brown', 'pl': 1, 'pc': '#8d8070', 'gf': 'shops', 'aw': '#232323', 'arc': 1}),
    (1009.0, -310.9, {'c': '#a98d68', 'up': 'townA', 'fr': 'green', 'pl': 1, 'pc': '#85705a', 'gf': 'shops', 'aw': '#1f4a38', 'arc': 1, 'bal': 1, 'bt': 'iron', 'bw': 'some', 'bc': '#262626', 'bstreet': 1}),
    (1030.7, -316.6, {'c': '#ab8a5a', 'up': 'townB', 'fr': 'grey', 'pl': 2, 'pc': '#948a7e', 'gf': 'shops', 'aw': '#1d5642'}),
    (1057.6, -315.5, {'c': '#d9d8d0', 'up': 'townB', 'fr': 'green', 'pl': 2, 'pc': '#cfcec8', 'gf': 'shops', 'aw': '#1d5642', 'arc': 1}),
    (1116.5, -330.7, {'c': '#d7c4a0', 'up': 'townA', 'fr': 'brown', 'pl': 2, 'pc': '#c8b695', 'gf': 'shops', 'arc': 1}),
    (1137.6, -340.7, {'c': '#d9c5a3', 'up': 'townA', 'fr': 'brown', 'pl': 2, 'pc': '#bfb29c', 'gf': 'shops', 'aw': '#6e2a44'}),
    (1214.9, -358.5, {'c': '#9c5444', 'mt': 'brick', 'up': 'townB', 'fr': 'brown', 'pl': 1, 'pc': '#b7a892', 'gf': 'shops', 'aw': '#1f5a45', 'arc': 1, 'bal': 1, 'bt': 'iron', 'bw': 'centre', 'bc': '#232323', 'bstreet': 1}),
    (1318.8, -387.4, {'c': '#c9a47a', 'up': 'townB', 'fr': 'brown', 'pl': 2, 'pc': '#8f7a62', 'bal': 1, 'bt': 'iron', 'bw': 'some', 'bc': '#262626', 'bstreet': 1}),
    (1340.9, -393.2, {'c': '#ddd3c0', 'up': 'townB', 'fr': 'grey', 'pl': 1, 'pc': '#9a8b7e', 'gf': 'shops', 'bal': 1, 'bt': 'iron', 'bw': 'centre', 'bc': '#262626', 'bstreet': 1}),
    (1371.2, -394.3, {'c': '#d3bd92', 'up': 'townA', 'fr': 'green', 'pl': 2, 'pc': '#a89878', 'gf': 'shops', 'aw': '#2f64b2', 'arc': 1, 'bal': 1, 'bt': 'iron', 'bw': 'some', 'bc': '#262626', 'bstreet': 1}),
    (1502.4, -440.4, {'c': '#cf9c62', 'up': 'townB', 'fr': 'brown', 'pl': 2, 'pc': '#b9ae97', 'st': 0}),
    (1520.5, -439.4, {'c': '#cf9c62', 'up': 'townB', 'fr': 'brown', 'pl': 2, 'pc': '#b9ae97', 'st': 0}),
    (1586.8, -430.4, {'c': '#e2d2a6', 'up': 'townB', 'fr': 'green', 'pl': 1, 'pc': '#8d8678', 'gf': None}),
    (1629.5, -438.3, {'c': '#dcc199', 'up': 'townB', 'fr': 'grey', 'pl': 2, 'pc': '#55555a', 'st': 0}),
    (1669.8, -431.3, {'c': '#e0caa2', 'up': 'townB', 'fr': 'grey', 'pl': 2, 'pc': '#4c4c52'}),
    (824.2, -300.7, {'c': '#e8d9b4', 'up': 'townB', 'fr': 'green', 'pl': 1, 'pc': '#d9c59c', 'gf': 'shops', 'arc': 1}),
    (854.0, -307.0, {'c': '#d49a69', 'up': 'funkis', 'fr': 'white', 'pl': 1, 'pc': '#5f534a', 'gf': 'shops', 'aw': '#222222'}),
    (905.5, -319.7, {'c': '#c2a37c', 'up': 'funkis', 'fr': 'green', 'pl': 1, 'pc': '#6d6158', 'gf': 'shops', 'bal': 1, 'bt': 'concrete', 'bw': 'centre', 'bc': '#76917a', 'bstreet': 1}),
    (931.1, -326.4, {'c': '#c6a67d', 'up': 'funkis', 'fr': 'white', 'pl': 1, 'pc': '#6d6158', 'gf': 'shops', 'aw': '#242424'}),
    (1089.5, -368.1, {'c': '#c5b48c', 'up': 'funkis', 'fr': 'green', 'pl': 1, 'pc': '#9c928a', 'gf': 'shops', 'aw': '#3f5a50'}),
    (1117.2, -368.4, {'c': '#ab9c86', 'up': 'townA', 'fr': 'brown', 'pl': 2, 'pc': '#8a7d6c', 'gf': 'shops', 'aw': '#a3222c', 'arc': 1}),
    (1243.8, -423.5, {'c': '#c6aa86', 'mt': 'brick', 'fr': 'black', 'pl': 1, 'pc': '#8a7b71', 'arc': 1}),
    (1306.9, -437.7, {'c': '#8c6c4c', 'up': 'office', 'fr': 'green', 'pl': 0, 'gf': 'shops', 'aw': '#222222', 'fc': [[1309.0, -412.2, 7.2, '#8c6c4c'], [1295.8, -408.8, 5.8, '#c4aa88'], [1327.1, -416.9, 11.0, '#8c6c4c']], 'st': 2}),
    (1532.8, -488.5, {'c': '#cc9254', 'up': 'townB', 'fr': 'brown', 'pl': 1, 'pc': '#a39a8c', 'st': 0}),
    (1615.6, -519.5, {'c': '#bd6c48', 'up': 'townB', 'fr': 'grey', 'pl': 2, 'pc': '#8a8076'}),
    (1707.2, -534.2, {'c': '#e2b595'}),
    (412.8, -210.5, {'c': '#bab89e', 'up': 'townA', 'fr': 'white', 'pl': 1, 'pc': '#8f7564', 'gf': 'shops'}),
    (423.8, -190.1, {'c': '#c96a58', 'pl': 1, 'pc': '#8f7564', 'fr': 'white'}),
    (431.6, -169.6, {'c': '#d9a566', 'up': 'townA', 'fr': 'white', 'pl': 1, 'pc': '#8a6552', 'gf': 'shops'}),
    (452.6, -64.9, {'c': '#ead9a9', 'up': 'townA', 'fr': 'green', 'pl': 2, 'pc': '#bfb29c', 'gf': 'shops', 'arc': 1, 'rc': '#98493f', 'bal': 1, 'bt': 'iron', 'bw': 'centre', 'bc': '#33402f', 'fc': []}),
    (561.8, 122.6, {'c': '#8b8278', 'up': 'office', 'mt': None, 'pl': 0, 'fr': 'grey', 'gf': 'shops', 'aw': '#2a2a2c'}),
    (505.3, -71.7, {'c': '#b29872', 'up': 'funkis', 'fr': 'white', 'pl': 0, 'gf': 'shops', 'aw': '#7a2b2b'}),
    (628.0, 311.0, {'c': '#b4664a', 'mt': 'brick', 'up': 'tbrick', 'fr': 'green', 'pl': 1, 'pc': '#a39b8f', 'gf': 'shops', 'aw': '#232323'}),
    (643.6, 362.6, {'c': '#a38b76', 'mt': 'brick', 'up': 'modA', 'fr': 'brown', 'pl': 0, 'gf': 'shops', 'aw': '#232323', 'bal': 0}),
    (484.4, 22.0, {'c': '#94a276', 'st': 2}),
    (489.6, 39.8, {'c': '#d9bf8c', 'st': 2}),
    (597.8, 374.7, {'c': '#e6c4a4', 'fr': 'green', 'aw': '#222222'}),
    (402.9, -332.3, {'c': '#d9955c', 'pc': '#7d6b5c', 'fc': [[411.8, -322.9, 8.4, '#e2bc98'], [400.9, -317.4, 3.1, '#d9955c'], [391.7, -328.9, 14.1, '#d9955c']]}),
    (455.6, -236.4, {'c': '#d2a16c', 'pc': '#a08a70', 'fc': [[407.0, -301.1, 2.2, '#c96f4a'], [411.5, -303.4, 2.2, '#c69d88'], [420.9, -308.0, 7.7, '#c27d5e'], [459.9, -183.5, 20.9, '#d2a16c'], [444.9, -215.1, 13.4, '#d2a16c'], [421.9, -263.8, 39.8, '#d2a16c']]}),
    (384.8, 257.5, {'c': '#d5924f', 'up': 'townB', 'fr': 'brown', 'pl': 1, 'pc': '#aaa69e', 'gf': 'shops'}),
    (443.5, 243.6, {'c': '#a87350', 'up': 'townA', 'fr': 'brown', 'pl': 2, 'pc': '#b88558', 'gf': 'shops', 'arc': 1}),
    (492.3, 230.5, {'c': '#e4d9bd', 'up': 'townB', 'fr': 'green', 'pl': 2, 'pc': '#8d6a4e', 'gf': 'shops', 'arc': 1}),
    (516.9, 230.0, {'c': '#bf8b66', 'up': 'townA', 'fr': 'brown', 'pl': 2, 'pc': '#b08a70', 'gf': 'shops'}),
    (624.2, 202.8, {'c': '#c89270', 'up': 'townB', 'fr': 'grey', 'pl': 2, 'pc': '#bd8c6c', 'gf': 'shops', 'aw': '#22703a', 'arc': 1}),
    (653.3, 187.2, {'c': '#b48b6a', 'up': 'townB', 'fr': 'grey', 'pl': 1, 'pc': '#8d7c6a', 'gf': 'shops', 'aw': '#d45039', 'arc': 1}),
    (730.2, 225.0, {'c': '#d4c9b4', 'up': 'townA', 'fr': 'brown', 'pl': 2, 'pc': '#c2b7a2', 'gf': 'shops', 'fc': []}),
    (782.5, 162.4, {'c': '#b4604a', 'mt': None, 'up': 'townB', 'fr': 'brown', 'pl': 2, 'pc': '#8f7e68'}),
    (817.1, 153.7, {'c': '#b2604a', 'mt': 'brick', 'up': 'townB', 'fr': 'brown', 'pl': 2, 'pc': '#dfd3bb', 'gf': 'shops', 'arc': 1}),
    (848.5, 148.0, {'c': '#a9765c', 'mt': None, 'up': 'townA', 'fr': 'brown', 'pl': 1, 'pc': '#7d6d60', 'gf': 'shops', 'arc': 1, 'fc': [], 'st': 0}),
    (848.5, 188.9, {'aw': '#a82a2a'}),
    (1071.3, 81.3, {'c': '#b89568', 'up': 'townA', 'fr': 'brown', 'pl': 2, 'pc': '#a98a64', 'arc': 1, 'fc': []}),
    (1096.8, 75.0, {'c': '#c7a284', 'up': 'townB', 'fr': 'brown', 'pl': 2, 'pc': '#b59c80', 'gf': 'shops'}),
    (1114.4, 70.6, {'c': '#bc8350', 'up': 'townB', 'fr': 'brown', 'pl': 2, 'pc': '#b89a78', 'gf': 'shops', 'arc': 1}),
    (1225.2, 43.0, {'c': '#dcc6a4', 'up': 'townA', 'fr': 'brown', 'pl': 2, 'pc': '#c4b59c', 'gf': 'shops'}),
    (1243.2, 40.3, {'c': '#d9b796', 'up': 'townA', 'fr': 'brown', 'pl': 2, 'pc': '#c8bcae', 'gf': 'shops', 'aw': '#a82a2a', 'arc': 1}),
    (1116.2, 122.9, {'c': '#c59076', 'up': 'funkis', 'fr': 'white', 'pl': 1, 'pc': '#b9aa98', 'gf': 'shops', 'st': 2}),
    # Hornsbergs strand, seen from the piers
    (-906.6, 826.7, {'c': '#d8d4c2', 'pl': 1, 'pc': '#a7a49a', 'fc': [[-915.9, 869.5, 3, '#dedbc6'], [-933.7, 860.4, 3, '#b3bda3'], [-949.9, 850.0, 3, '#97a78a'], [-887.4, 844.5, 4, '#d6c49c'], [-934.5, 822.1, 4, '#c9b28c']]}),
    (-831.2, 876.2, {'c': '#d6d1c4', 'pl': 1, 'pc': '#8f8b82', 'gf': 'shops', 'bstreet': 1, 'fc': [[-808.0, 898.5, 3, '#c98a66'], [-825.2, 896.6, 3, '#d9d2c2'], [-842.4, 893.9, 3, '#cfcabc'], [-798.3, 874.7, 4, '#c98f6c']]}),
    (-883.6, 875.9, {'c': '#dcd8cd', 'pl': 1, 'pc': '#8f8b82', 'gf': 'shops', 'bstreet': 1}),
    (-866.5, 853.1, {'c': '#d6cbb1', 'pl': 1, 'pc': '#a09b90'}),
    (-774.8, 891.5, {'c': '#d3a27c', 'pl': 1, 'pc': '#77736c', 'gf': 'shops'}),
    (-750.4, 886.8, {'c': '#d8d6ce', 'pl': 1, 'pc': '#5f5d5a'}),
    (-709.6, 866.2, {'c': '#c98a5e', 'mt': 'brick', 'pl': 1, 'pc': '#4f4d4b', 'gf': 'shops'}),
    (-964.6, 821.2, {'c': '#e6e4dc', 'up': 'grid'}),
    (312.8, 326.9, {'c': '#a89272', 'up': 'office', 'mt': None, 'pl': 2, 'pc': '#7d6a55', 'st': 2}),
]

# new shop signs seen on the ground floors: [x, y, name, kind]
SIGNS = [
    [1029.0, -331.0, 'Strandbergs Mynt', 'shop:collector'],
    [919.0, -314.0, 'Manhattan', 'amenity:bar'],
]

def _centroid(b):
    p = b['p']; n = len(p) // 2
    return sum(p[0::2]) / n / 10, sum(p[1::2]) / n / 10


def apply(D):
    cen = [_centroid(b) for b in D['buildings']]
    done, missed = 0, []
    for x, y, patch in PATCHES:
        d, i = min((math.hypot(cx - x, cy - y), i) for i, (cx, cy) in enumerate(cen))
        if d > 3:
            missed.append((x, y)); continue
        b = D['buildings'][i]
        for k, v in patch.items():
            if v is None or v == []:
                b.pop(k, None)
            else:
                b[k] = v
        if 'c' in patch:
            b['svc'] = 2
            if 'fc' not in patch and b.get('fc'):
                del b['fc']  # old per-facade colours would hide the new wall colour
        done += 1
    have = {s[2].lower() for s in D.get('signsAll', [])}
    for s in SIGNS:
        if s[2].lower() not in have:
            D['signsAll'].append(list(s))
    return done, missed


if __name__ == '__main__':
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'site', 'kungsholmen.json')
    with open(f, encoding='utf-8') as h:
        D = json.load(h)
    done, missed = apply(D)
    with open(f, 'w', encoding='utf-8') as h:
        json.dump(D, h, ensure_ascii=False, separators=(',', ':'))
    print('patched', done, 'missed', missed)
