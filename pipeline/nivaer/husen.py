"""Houses built by hand in the game (js/places/nmsfem.js): cuts their footprints out of the city blocks and marks them lm='hand'. Safe to run again."""
import json,math,sys
from shapely.geometry import Polygon,LineString,Point; from shapely.ops import unary_union
S='../site/kungsholmen.json'
# front corners (west, east) along Norr Mälarstrand and how deep the front house is
FEM=[('60',(733.0,-503.3),(762.6,-512.2),14.0),('58',(777.4,-516.0),(792.0,-520.6),26.0),('56',(812.2,-526.2),(827.4,-531.2),26.0),('54',(843.4,-535.6),(858.6,-540.3),25.0),('52',(875.8,-545.5),(890.4,-549.9),24.0)]
def P(q): return [(q[i]/10,q[i+1]/10) for i in range(0,len(q),2)]
def apply(D):
    if any(b.get('hand') for b in D['buildings']): print('hand houses already cut out'); return
    out=[]; done=0; hands=[]
    B=[(Polygon(P(b['p']),[P(o) for o in b['o']]).buffer(0),b) for b in D['buildings']]
    cuts=[]
    for nr,a,b,dep in FEM:
        near=min((q for q,_ in B if q.area>60),key=lambda q:q.distance(Point((a[0]+b[0])/2,(a[1]+b[1])/2+4))); E=list(near.exterior.coords); f=lambda c:min(E,key=lambda e:math.hypot(e[0]-c[0],e[1]-c[1]))
        a2,b2=f(a),f(b); L=math.hypot(b2[0]-a2[0],b2[1]-a2[1]); ux,uy=(b2[0]-a2[0])/L,(b2[1]-a2[1])/L; nx,ny=-uy,ux; print(nr,a2,b2,round(L,1))
        cuts.append((nr,a2,b2,Polygon([(a2[0]-ux*.6-nx*1.5,a2[1]-uy*.6-ny*1.5),(b2[0]+ux*.6-nx*1.5,b2[1]+uy*.6-ny*1.5),(b2[0]+ux*.6+nx*dep,b2[1]+uy*.6+ny*dep),(a2[0]-ux*.6+nx*dep,a2[1]-uy*.6+ny*dep)])))
    for q,b in B:
        cs=[c for c in cuts if c[3].intersection(q).area>30]
        if not cs: out.append(b); continue
        rings=[P(b['p'])]+[P(o) for o in b['o']]; old=[]; k=0
        for r in rings:
            for i in range(len(r)):
                if k in (b.get('pe') or []): old.append(LineString([r[i],r[(i+1)%len(r)]]).buffer(.3))
                k+=1
        rest=q
        for c in cs:
            h=q.intersection(c[3]); h=max(getattr(h,'geoms',[h]),key=lambda g:g.area).simplify(.3); rest=rest.difference(c[3]); r=list(h.exterior.coords)[:-1]
            if not h.exterior.is_ccw: r=r[::-1]
            hands.append({**{k:v for k,v in b.items() if k in('h','l','k','rc','w','st','gb','s')},'p':[int(round(v*10)) for xy in r for v in xy],'o':[],'c':'#c0b090','pe':[],'lm':'hand','hand':c[0],'fa':[round(v,2) for v in (*c[1],*c[2])]})
        for g in getattr(rest,'geoms',[rest]):
            if g.area<25: continue
            g=g.simplify(.1); r=list(g.exterior.coords)[:-1]; r=r if g.exterior.is_ccw else r[::-1]; pe=[]
            for i in range(len(r)):
                e=LineString([r[i],r[(i+1)%len(r)]]); m=e.interpolate(.5,normalized=True)
                if any(o.contains(m) for o in old) or any(c[3].boundary.distance(m)<.15 for c in cs): pe.append(i)
            nb={**b,'p':[int(round(v*10)) for xy in r for v in xy],'o':[],'pe':pe}; nb.pop('gf',None); nb.pop('aw',None); out.append(nb)
    # the wings behind keep their own colours
    D['buildings']=out+hands; print('hand houses',len(hands),'buildings',len(D['buildings']))
if __name__=='__main__': D=json.load(open(S)); apply(D); json.dump(D,open(S,'w'),separators=(',',':'),ensure_ascii=False)
