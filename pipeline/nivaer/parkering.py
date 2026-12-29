"""Kerbside parking on the ordinary streets that the map says nothing about: they stood empty. Follows the real kerb line, keeps clear of junctions, crossings, bus stops and trees. Idempotent (auto: 1). Run after prep_kerb and before dump_cars/filer."""
import json,math
from collections import defaultdict
from shapely.geometry import LineString,Polygon,Point; from shapely.ops import unary_union; from shapely.prepared import prep; from shapely.strtree import STRtree
F='/home/claude/kreal/site/kungsholmen.json'; D=json.load(open(F)); rg=lambda p:[(p[i]/10,p[i+1]/10) for i in range(0,len(p),2)]
BIG={'Drottningholmsvägen','Fleminggatan','Lindhagensgatan','Rålambshovsleden','Gjörwellsgatan','Lilla Västerbron','Västerbron','Västerbroplan','Västerbronedfarten','Norr Mälarstrand','Tranebergsbron','Sankt Eriksgatan','Scheelegatan','Hantverkargatan','Lindhagensplan','Hundra Knutars Backe','Kungsbroplan','Kungsgatan','Fridhemsplan','Essingeleden','Barnhusbron','Stadshusbron','Klarabergsviadukten','Ragnar Östbergs Plan','Kungsholms Strand','Kristinebergs Slottsväg','Sankt Eriksbron','Mariebergsbron','Ekelundsbron','Kungsbron'}
D['parking']=[q for q in D['parking'] if not q.get('auto')]
# two zebras never lie on top of each other: the shorter one goes, unless they only meet at a corner
from shapely import affinity as _af
from shapely.geometry import box as _bx
_z=lambda c:_af.translate(_af.rotate(_bx(-(c[3] or 8)/2,-1.6,(c[3] or 8)/2,1.6),-c[2],origin=(0,0),use_radians=True),c[0],c[1])
_o=[]
for c in sorted(D['xcross'],key=lambda c:-(c[3] or 8)):
    z=_z(c)
    if any(math.dist(c[:2],e[0][:2])<30 and z.intersection(e[1]).area>.12*z.area for e in _o): print('zebra dropped',c[:4]); continue
    _o.append((c,z))
D['xcross']=[c for c in D['xcross'] if any(c is e[0] for e in _o)]
A=unary_union([Polygon(rg(a['p']),[rg(h) for h in a['o']]).buffer(0) for a in D['asph']]); I=prep(Polygon(rg(D['island']['p'])))
R=[(LineString(rg(r['p'])),r) for r in D['roads'] if r['k']==0 and len(r['p'])>=4]
ends=defaultdict(int)
for l,r in R:
    for q in l.coords: ends[(round(q[0]),round(q[1]))]+=1
deg=defaultdict(set)
for i,(l,r) in enumerate(R):
    c=list(l.coords)
    for a,b in zip(c,c[1:]):
        for u,v in((a,b),(b,a)): deg[(round(u[0]),round(u[1]))].add(round(math.degrees(math.atan2(v[1]-u[1],v[0]-u[0]))/20))
J=[k for k,v in deg.items() if len(v)>=3]
avoid=unary_union([Point(j).buffer(13) for j in J]+[Point(c[0],c[1]).buffer(8.5) for c in D['xcross']]+[Point(s[0],s[1]).buffer(17) for s in D['stops']]+[LineString([(q['p'][i],q['p'][i+1]) for i in range(0,len(q['p']),2)]).buffer(6) for q in D['parking'] if len(q['p'])>=4]); AV=prep(avoid); n=0; tot=0; add=[]
for l,r in R:
    nm=D['names'][r['n']] if r['n']>=0 else ''
    if not nm or nm in BIG or r.get('b') or r.get('t') or l.length<18: continue
    run={1:[],-1:[]}
    def flush(sd):
        q=run[sd]; run[sd]=[]
        if len(q)<7: return 0
        s=[q[0]]+[(sum(p[0] for p in q[max(0,i-2):i+3])/len(q[max(0,i-2):i+3]),sum(p[1] for p in q[max(0,i-2):i+3])/len(q[max(0,i-2):i+3])) for i in range(1,len(q)-1)]+[q[-1]]
        if sd>0: s=s[::-1]
        add.append({'p':[round(v,2) for p in s for v in p],'w':2.1,'o':0,'s':1,'real':1,'auto':1}); return len(q)*2
    prev={1:None,-1:None}; s=2.
    while s<l.length-1:
        a,b=l.interpolate(max(0,s-1)),l.interpolate(min(l.length,s+1)); L=math.hypot(b.x-a.x,b.y-a.y) or 1; ux,uy=(b.x-a.x)/L,(b.y-a.y)/L; c=l.interpolate(s); sec=A.intersection(LineString([(c.x-uy*11,c.y+ux*11),(c.x+uy*11,c.y-ux*11)])); g=[q for q in (sec.geoms if hasattr(sec,'geoms') else [sec]) if q.length>1 and q.distance(c)<.6]
        ok=len(g)==1 and I.contains(c); w=g[0].length if ok else 0
        for sd in(1,-1):
            k=None
            if ok and 6.9<=w<=16.5 and (w>=9.3 or sd==(1 if sum(map(ord,nm))%2 else -1)):
                o=max(((q[0]-c.x)*-uy+(q[1]-c.y)*ux)*sd for q in g[0].coords); x,y=c.x-uy*sd*(o-1.12),c.y+ux*sd*(o-1.12)
                if o<9 and not AV.contains(Point(x,y)) and (prev[sd] is None or abs(prev[sd]-o)<.5): k=(x,y)
                prev[sd]=o
            else: prev[sd]=None
            if k: run[sd].append(k)
            else: tot+=flush(sd)
        s+=2
    for sd in(1,-1): tot+=flush(sd)
# lamp posts that the map holds twice over stood in clusters
_L=[]; _g=defaultdict(list)
for q in D['lamps']:
    k=(int(q[0]//6),int(q[1]//6))
    if any(math.dist(q[:2],e[:2])<5.5 for i in(-1,0,1) for j in(-1,0,1) for e in _g[(k[0]+i,k[1]+j)]): continue
    _g[k].append(q); _L.append(q)
print('lamps',len(D['lamps']),'->',len(_L)); D['lamps']=_L
# a lamp post never stands in the lane: out to the nearest kerb, or away if there is none near
from shapely.ops import nearest_points
_pa=prep(A); _bd=A.boundary; _n=[0,0]; _L=[]; _R=[q[:2] for q in D['plan']['isl']]
for q in D['lamps']:
    if q[2]!=2 and _pa.contains(Point(q[0],q[1])) and all(math.dist(q[:2],r)>2.5 for r in _R):
        c=Point(q[0],q[1]); e=nearest_points(_bd,c)[0]; d=c.distance(e)
        if d>7: _n[1]+=1; continue
        q=[round(e.x+(e.x-c.x)/(d or 1)*.55,1),round(e.y+(e.y-c.y)/(d or 1)*.55,1)]+list(q[2:]); _n[0]+=1
        if _pa.contains(Point(q[0],q[1])) or any(math.dist(q[:2],r[:2])<8 for r in _L if abs(r[0]-q[0])<8): _n[1]+=1; continue
    _L.append(q)
print('lamps moved, dropped',_n); D['lamps']=_L
D['parking']+=add; print('kerb parking',len(add),'stretches',round(tot),'m'); json.dump(D,open(F,'w'),ensure_ascii=False,separators=(',',':'))
