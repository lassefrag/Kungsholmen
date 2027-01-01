"""Hand repairs of the ground near a few spots, applied straight to site/ground.json (1 m heights in tiles). Safe to run again after the rest of the pipeline."""
import json,base64,os,numpy as np
S=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','site','')
class Ground:
    def __init__(s):
        s.g=json.load(open(S+'ground.json')); s.D=json.load(open(S+'kungsholmen.json')); H=s.D['heights']; s.x0,s.y0=H['x0'],H['y0']; s.T=s.g['t']; s.n=s.T+1
        s.v=np.frombuffer(base64.b64decode(s.g['b']),'<i2').copy().reshape(-1,s.n,s.n); s.m={tuple(t):k for k,t in enumerate(s.g['tiles'])}
    def at(s,x,y):
        i,j=int(round(x-s.x0)),int(round(y-s.y0)); k=s.m.get((i//s.T,j//s.T)); return None if k is None else s.v[k,j%s.T,i%s.T]/100
    def put(s,x,y,h):
        i,j=int(round(x-s.x0)),int(round(y-s.y0))
        for ti in {i//s.T,(i-1)//s.T}:
            for tj in {j//s.T,(j-1)//s.T}:
                k=s.m.get((ti,tj)); a,b=i-ti*s.T,j-tj*s.T
                if k is not None and a<=s.T and b<=s.T: s.v[k,b,a]=round(h*100)
    def save(s): s.g['b']=base64.b64encode(s.v.tobytes()).decode(); json.dump(s.g,open(S+'ground.json','w'),separators=(',',':'))
def plansen(D,pg):
    """Lindhagensplan: the widest pavements get trees."""
    from shapely.geometry import Polygon,Point,LineString
    from shapely.ops import unary_union
    A=unary_union([Polygon(pg(a['p']),[pg(o) for o in a['o']]).buffer(0) for a in D['asph']])
    from shapely.geometry import box
    T=[(D['trees'][i]/10,D['trees'][i+1]/10) for i in range(0,len(D['trees']),2)]; near=[t for t in T if abs(t[0]+110)<160 and abs(t[1]+60)<160]; z=box(-230,-150,-20,20)
    B=unary_union([Polygon(pg(b['p'])).buffer(0) for b in D['buildings'] if Polygon(pg(b['p'])).intersects(z.buffer(20))]); AR=unary_union([Polygon(pg(a['p'])).buffer(0) for a in D['areas']]+[Polygon(pg(s['p'])).buffer(0) for s in D['sites']])
    W=unary_union([LineString(list(zip(w['p'][::2],w['p'][1::2]))) for w in D['walk'] if len(w['p'])>3]); A2=A.intersection(z.buffer(20)); W=W.intersection(z.buffer(20))
    plan=unary_union([LineString(list(zip(l[2::2],l[3::2]))).buffer(l[1]/2+1) for l in D['plan']['surf'] if len(l)>5]).intersection(z.buffer(20))
    new=[]
    def add(x,y,h,r): new.append((x,y)); near.append((x,y)); D['trees']+=[round(x*10),round(y*10)]; D['tsz']+=[h,r]
    for y in range(-150,21,2):
        for x in range(-230,-19,2):
            p=Point(x,y)
            if A2.distance(p)<2.4 or B.distance(p)<5.5 or AR.distance(p)<2 or W.distance(p)<1.5 or plan.distance(p)<1 or min(((a-x)**2+(b-y)**2 for a,b in near),default=999)<81: continue
            if A2.distance(p)>9 and B.distance(p)>14: continue
            add(x,y,72+(x*7+y*3)%16,22+(x+y)%5)
    print('new trees',len(new),new)
def promenad(D,pg):
    """Norr Malarstrand: the gravel paths bend softly, and the promenade is as wide as in reality."""
    from shapely.geometry import LineString
    def soft(p,n=3):
        for _ in range(n):
            q=[p[0]]
            for a,b in zip(p,p[1:]):
                import math
                f=min(.25,3.5/max(.01,math.dist(a,b))); q+=[(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f),(b[0]+(a[0]-b[0])*f,b[1]+(a[1]-b[1])*f)]
            p=q+[p[-1]]
        return p
    main=None
    for i,r in enumerate(D['roads']):
        p=pg(r['p'])
        if r['k']!=1 or not all(320<x<1100 and -660<y<-420 for x,y in p) : continue
        s=soft(p) if len(p)>2 else p; s=[s[0]]+[b for a,b in zip(s,s[1:]) if abs(a[0]-b[0])+abs(a[1]-b[1])>.25]; r['p']=[round(v*10) for q in s for v in q]
        if p[0]==(329.7,-427.6): main=s
        if p[0] in((329.7,-427.6),(863.0,-588.6),(872.2,-594.0),(874.8,-595.6)): r['w']=3.6
    D['jog']=[round(v*10) for q in main for v in q]
    M=LineString(main); from shapely.geometry import Point
    def out(x,y,r): # nothing stands on the path itself
        p=Point(x,y); d=M.distance(p)
        if d>=r: return None
        q=M.interpolate(M.project(p)); d=max(d,.01); return q.x+(x-q.x)/d*r,q.y+(y-q.y)/d*r
    n=0
    L=D['trees']
    for i in range(0,len(L),2):
        o=out(L[i]/10,L[i+1]/10,2.7)
        if o: L[i],L[i+1]=round(o[0]*10),round(o[1]*10); n+=1
    for l in D['benches']:
        o=out(l[0]/10,l[1]/10,3)
        if o: l[0],l[1]=round(o[0]*10),round(o[1]*10); n+=1
    for l in D['lamps']:
        o=out(l[0],l[1],2.4)
        if o: l[0],l[1]=round(o[0],2),round(o[1],2); n+=1
    print('moved off the path',n); rc=json.load(open(S+'missions.json'))
    for c in rc['runCps']:
        from shapely.geometry import Point
        q=M.interpolate(M.project(Point(c))); c[:]=[round(q.x,1),round(q.y,1)]
    import re
    t=open(S+'missions.json').read(); t=re.sub(r'"runCps": \[\[.*?\]\]','"runCps": '+json.dumps(rc['runCps']),t); open(S+'missions.json','w').write(t); print(rc['runCps'])
def main():
    from shapely.geometry import Polygon,Point,LineString
    G=Ground(); D=G.D; pg=lambda q:[(q[i]/10,q[i+1]/10) for i in range(0,len(q),2)]
    B=[Polygon(pg(b['p'])).buffer(0) for b in D['buildings']]
    # 1. the corner of S:t Eriksgatan before the bridge: the pavement is as high as the street right up to the houses, and ends in a stone wall
    near=[b for b in B if b.distance(Point(662,480))<16]
    for x in range(652,668):
        for y in range(468,488):
            h=G.at(x,y); ins=any(b.contains(Point(x,y)) for b in near)
            if (not ins and h>13.5) or (ins and h>15.1): G.put(x,y,16.36)
    W1=[(663.6,482.2),(663.9,487.6),(668.2,486.3)]
    # 2. the yard below Baltzar von Platens gata: one even floor and one clean wall towards the street
    W2=[(537.3,-303.6),(536.6,-306.6),(533.6,-309),(533.2,-313),(531.2,-316),(530.2,-321),(529.2,-327),(527.4,-331.5),(526.2,-336.2)]
    L=LineString(W2)
    def side(x,y): # + = street side
        d=L.project(Point(x,y)); a,b=L.interpolate(max(0,d-.3)),L.interpolate(min(L.length,d+.3)); return -((b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x))
    old={(x,y):G.at(x,y) for x in range(515,550) for y in range(-345,-295)}
    for (x,y),h in old.items():
        d=L.distance(Point(x,y)); t=L.project(Point(x,y))
        if not(-336.5<y<-303): continue
        if side(x,y)>0 and d<9:
            if d<5: q=[old[(k,y)] for k in range(x,514,-1) if (k,y) in old and side(k,y)>0 and L.distance(Point(k,y))>2.6]; G.put(x,y,q[0] if q and h<q[0]-.25 else h)
        elif side(x,y)<=0 and d<12 and x<542 and y<-307.2:
            G.put(x,y,7.78 if h<7.78 or d<5 and y>-331 else h)
    LY=max((L.offset_curve(k) for k in (1,-1)),key=lambda q:q.centroid.x)
    D['walls']=[w for w in D['walls'] if not w.get('lag')]+[{'p':[round(v,1) for p in W1 for v in p],'hs':-1,'top':16.45,'lag':1,'th':.5},{'p':[round(v,1) for p in LY.simplify(.3).coords for v in p],'hs':-1,'top2':1,'par':.25,'lag':1,'th':1.8}]
    # no traffic island in the yard
    yd=Polygon([(530,-331),(531,-318),(533,-310),(541,-310),(541,-331)])
    for a in D['asph']: a['o']=[o for o in a['o'] if not(Polygon(pg(o)).buffer(0).area<60 and yd.buffer(3).contains(Polygon(pg(o)).buffer(0)))]
    # kerbs do not climb walls
    out=[];n=0
    for c in D['curbs']:
        cur=[]
        for i in range(0,len(c),2):
            p=Point(c[i]/10,c[i+1]/10)
            if L.distance(p)<2.2 or yd.contains(p) and p.y>-318.5 and p.x<537.5 or LineString(W1).distance(p)<1.2:
                n+=1
                if len(cur)>=4: out.append(cur)
                cur=[]
            else: cur+=[c[i],c[i+1]]
        if len(cur)>=4: out.append(cur)
    D['curbs']=out; print('kerb points removed',n)
    R=json.load(open(S+'rails.json')); dm=lambda P,o:[round(v*10) for p in P for v in (p[0]+o[0],p[1]+o[1])]
    R['r']=[q for q in R['r'] if not any(520<q[i]/10<540 and -336<q[i+1]/10<-303 for i in range(0,len(q),2)) and not any(660<q[i]/10<669 and 481<q[i+1]/10<489 for i in range(0,len(q),2))]+[dm(W2,(-.5,0)),dm([(664.2,482.2),(664.5,487)],(0,0))]
    plansen(D,pg); promenad(D,pg)
    json.dump(R,open(S+'rails.json','w'),separators=(',',':')); json.dump(D,open(S+'kungsholmen.json','w'),ensure_ascii=False,separators=(',',':')); G.save()
if __name__=='__main__': main()
