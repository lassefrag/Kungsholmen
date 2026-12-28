"""S:t Eriksgatan from Drottningholmsvägen to S:t Eriksbron, and Kungsholms strand under the bridge, read off straightened aerial strips and Street View.
s = metres north along REF, o = metres to the west (+). Kerbs, middle line, lanes, raised cycle tracks. Called by gatuplan.build."""
import math,numpy as np
from scipy.ndimage import gaussian_filter1d as gf
from shapely.geometry import LineString,Point,Polygon; from shapely.ops import unary_union; from shapely.prepared import prep
REF=[(466,-134),(474,-112),(499,-28),(507,31),(519,76),(547,165),(573,233),(609.5,340),(672.5,483)]
L0=LineString(REF)
def at(s,o): a,b=L0.interpolate(max(0,s-1)),L0.interpolate(min(L0.length,s+1)); L=math.hypot(b.x-a.x,b.y-a.y); c=L0.interpolate(s); return (c.x-(b.y-a.y)/L*o,c.y+(b.x-a.x)/L*o)
def ang(s): a,b=L0.interpolate(max(0,s-1)),L0.interpolate(min(L0.length,s+1)); return math.atan2(b.x-a.x,b.y-a.y)
def pw(*k): S=[a for a,_ in k]; O=[b for _,b in k]; return lambda s:float(np.interp(s,S,O))
def run(s0,s1,f,step=2.):
    n=max(2,int(math.ceil((s1-s0)/step))); q=np.array([at(s,f(s) if callable(f) else f) for s in np.linspace(s0,s1,n+1)]); g=gf(q,2,axis=0,mode='nearest') if n>8 else q; g[0]=q[0]; g[-1]=q[-1]; return [tuple(p) for p in g]
def band(s0,s1,f,g): return Polygon(run(s0,s1,f)+run(s0,s1,g)[::-1]).buffer(0)
KW=pw((14,11.6),(30,11.0),(45,12.4),(100,12.8),(135,9),(150,8.3),(158,7.9),(178,6.4),(195,6.0),(235,6.3),(240,6.8),(256,7.0),(265,6.9),(290,7.1),(312,7.9),(335,9),(364,10.2),(373,11),(396,11.3),(407,10.7),(455,6.7),(475,5),(494,3.9),(512,3.5),(540,4.4),(575,5.1),(600,4.9),(612,5.4),(652,5.9))
KE=pw((14,-6.2),(100,-6.0),(135,-10),(150,-10.9),(170,-12.7),(232,-12.8),(240,-13),(256,-12.7),(301,-12.7),(309,-10.3),(362,-8.1),(373,-7.3),(396,-6.6),(407,-6.9),(453,-9.4),(500,-11.2),(512,-11.3),(560,-10.6),(600,-9.9),(646,-9.2),(652,-9.2))
MID=pw((20,4.9),(94,4.5),(142,-2.6),(150,-3),(170,-6),(190,-5.9),(205,-5),(220,-4.1),(235,-3.9),(262,-1.7),(290,-1.4),(305,-1.3),(325,0),(345,1.6),(366,2.9),(404,4.3),(440,.9),(460,-.7),(482,-3.4),(502,-4.2),(512,-3.3),(540,-2.4),(570,-1.9),(605,-2.1),(612,-1.3),(626,-.8),(655,-1.3))
SPAN=[(19,95),(141,235),(261,367),(404,494),(510,652)]; ZEB=[17.3,97,140.2,238,260,372,401.3,506,609.5]; ASP=[None]
JC=[(500,-20,36),(526,103,26),(572,235,27),(615,350,22)] # junctions whose corners are drawn round
TW=[(410,492),(513,650)]; TE=[(21,93),(143,234),(310,365),(406,503),(509,650)]
# Kungsholms strand: the walk and cycle path along the water
KS=LineString([(572,527),(810,449)]); KN=6.9
def ks(x0,x1,o,step=3.): # by x along the street, o to the north
    a,b=KS.coords[0],KS.coords[-1]; L=KS.length; ux,uy=(b[0]-a[0])/L,(b[1]-a[1])/L; n=max(1,int(abs(x1-x0)/step)); return [(x+ -uy*o*1.0,a[1]+(x-a[0])*uy/ux+ux*o) for x in np.linspace(x0,x1,n+1)]
ZONE=unary_union([band(a,b,lambda s:KW(s)+4.8,lambda s:KE(s)-5.2) for a,b in SPAN])
def asphalt(A):
    A=A.difference(Polygon(ks(664,689,-5.0)+ks(664,689,-8.0)[::-1])) # the pavement goes on in front of the abutment
    A=A.difference(unary_union([band(a,b,lambda s:KE(s)-8,KE) for a,b in (*SPAN[1:],(490,514))]+[band(a,b,KW,lambda s:KW(s)+7) for a,b in SPAN[4:]])) # also the slivers left under the house walls
    A=unary_union([A.difference(ZONE),*[band(a-.2,b+.2,KW,KE) for a,b in SPAN]]); near=unary_union([ZONE.buffer(7)]); c=A.intersection(near).buffer(2.8).buffer(-2.8); A=unary_union([A,c.intersection(ZONE.buffer(4))]).buffer(.05).buffer(-.05)
    for x,y,r in JC: # no nicks and stubs in the kerb: open, then close, and give the refuges back
        O=Point(x,y).buffer(r); near=A.intersection(O.buffer(9)); isl=unary_union([Polygon(h) for g in (near.geoms if hasattr(near,'geoms') else [near]) for h in g.interiors if 1.5<Polygon(h).area<2000]); s=near.buffer(-2.3).buffer(5.6).buffer(-3.3).difference(isl.buffer(-.02)); A=unary_union([A.difference(O),s.intersection(O)]).buffer(.03).buffer(-.03)
    ASP[0]=A; return A
def plan(D,A,pl,xc,line):
    r1=lambda q:[round(v,2) for p in q for v in p]; ln=lambda a,b,f,w=.12,d=0,g=0:line(run(a,b,f),w,d,g); put=lambda s,o,*k,rev=0:[*map(lambda v:round(v,2),at(s,o)),round(ang(s)+(math.pi if rev else 0),3),*k]
    dbl=lambda a,b:[ln(a,b,lambda s,k=k:MID(s)+k) for k in(-.14,.14)]
    for a,b in ((22,91),(144,231),(264,363),(406,493),(514,603),(615,650)): dbl(a,b)
    for s,a,b in ((21.5,KW,MID),(90,MID,KE),(143.5,KW,MID),(231,MID,KE),(264.5,KW,MID),(363,MID,KE),(406.5,KW,MID),(492.5,MID,KE),(513.5,KW,MID),(603.5,MID,KE),(615.5,KW,MID)): line([at(s,a(s)-.3 if a is KW else a(s)-.2),at(s,b(s)+.2 if b is MID else b(s)+.3)],.4)
    ds=lambda a,b,o:ln(a,b,lambda s:MID(s)+o,.12,3,3); so=lambda a,b,o:ln(a,b,lambda s:MID(s)+o,.16)
    ds(24,88,3.7); ds(24,88,-3.6); ds(24,88,-7.2); ds(146,229,3.4); ds(146,164,6.8); ds(146,229,-3.4); ds(267,361,3.4); ds(267,306,-3.5); so(312,361,-5.6)
    ds(409,490,3.5); ds(409,454,-3.5); so(456,490,-3.7); so(517,601,-3.8); ds(517,601,3.4); ds(618,648,3.3); so(618,648,-3.8)
    for a,b,k in ((267,300,-8.0),(267,300,-9.55)): ln(a,b,lambda s,k=k:MID(s)+k,.12) # painted cycle lane between the lanes and the parked cars
    for s in (272,287): pl['cyk'].append(put(s,MID(s)-8.8))
    for s in (330,475,540,588,635): pl['txt'].append(put(s,(MID(s)-5.6+KE(s))/2 if s==330 else (MID(s)-3.8+KE(s))/2,'BUSS'))
    for s in (72,84): pl['arr']+=[put(s,3.0,'t'),put(s,-.8,'t'),put(s,-4.2,'tr')]
    for s in (218,): pl['arr']+=[put(s,MID(s)-1.7,'t'),put(s,MID(s)-5.4,'tr')]
    for s in (350,): pl['arr']+=[put(s,MID(s)-1.8,'t')]
    # raised cycle tracks between pavement and carriageway: smooth asphalt with a light edge
    for T,K,sg in ((TW,KW,1),(TE,KE,-1)):
        for a,b in T:
            c=run(a,b,lambda s:K(s)+sg*1.0); pl['surf'].append([0,.8]+r1(c)); line(run(a+.5,b-.5,lambda s:K(s)+sg*1.84),.1)
            for s in np.arange(a+9,b-4,38): pl['cyk'].append(put(float(s),K(float(s))+sg*1.0,rev=sg>0))
            D['cycle'].append({'p':[round(v,1) for p in (run(a,b,lambda s:K(s)+sg*1.0,8) if sg<0 else run(a,b,lambda s:K(s)+sg*1.0,8)[::-1]) for v in p],'o':.1})
    # crossings from kerb to kerb
    out=[]
    for c in xc:
        p=Point(c[0],c[1]); s=L0.project(p)
        if 10<s<650 and L0.distance(p)<11.5 and abs(math.sin(c[2]-ang(s)))<.5 and min(abs(s-z) for z in ZEB)<9: continue
        out.append(c)
    def reach(z): # from kerb to kerb as the asphalt really runs
        L=LineString([at(z,20),at(z,-20)]); g=ASP[0].intersection(L); g=list(g.geoms) if hasattr(g,'geoms') else [g]; m=L.interpolate(20-(KW(z)+KE(z))/2); q=min(g,key=lambda e:e.distance(m)); d=sorted(20-L.project(Point(p)) for p in (q.coords[0],q.coords[-1])); return min(d[1],KW(z)+4.5),max(d[0],KE(z)-4.5)
    pl['blue']=[[1.7]+r1([at(s,o) for s,o in q]) for q in (((374,-3.9),(387,-5.2),(399,-5.9)),((240,8.0),(248,7.7),(257,7.6)))] # the blue cycle crossings
    line([(483.6,-11.5),(485.2,-31)],.35,.5,.5); line([(485.6,-11.5),(487.2,-31)],.35,.5,.5)
    for z in ZEB: a,b=reach(z); x,y=at(z,(a+b)/2); out.append([round(x,2),round(y,2),round(ang(z),3),round(a-b+.3,1),2,1])
    for q in D['xsig']: # the traffic lights stand at the new kerbs
        p=Point(q[0],q[1]); z=L0.project(p)
        if 12<z<640 and L0.distance(p)<10 and abs(math.sin(q[2]-ang(z)))<.35 and any(a-7<z<b+7 for a,b in SPAN): a,b=KW(z),KE(z); q[0],q[1]=[round(v,1) for v in at(z,(a+b)/2)]; q[3]=round(a-b+.4,1)
    # parked cars
    keep=[]
    for q in D['parking']:
        l=LineString([(q['p'][i],q['p'][i+1]) for i in range(0,len(q['p']),2)]) if len(q['p'])>=4 else None
        if l is not None and l.intersection(ZONE).length>.4*l.length: continue
        keep.append(q)
    for a,b,f,s in ((166,226,lambda s:KW(s)-1.1,1),(268,300,lambda s:KE(s)+1.1,-1),(269,300,lambda s:KW(s)-1.1,1),(306,322,lambda s:KW(s)-1.1,1)):
        q=run(a,b,f,6); q=q[::-1] if s>0 else q; keep.append({'p':[round(v,2) for p in q for v in p],'w':2.1,'o':0,'s':1,'real':1})
    D['parking']=keep
    # the path by the water at Kungsholms strand
    c=KN+2.4; pl['surf'].append([0,1.9]+r1(ks(576,806,c))); line(ks(577,805,c+.35),.12); line(ks(577,805,KN+.35),.1)
    for x in range(590,800,42): pl['cyk'].append([*[round(v,2) for v in ks(x,x+.1,c-1.0,1)[0]],round(math.atan2(238,-78),3)]); pl['cyk'].append([*[round(v,2) for v in ks(x+5,x+5.1,c-.9,1)[0]],round(math.atan2(-238,78),3)])
    D['cycle'].append({'p':[round(v,1) for p in ks(578,804,c-.9,8) for v in p],'o':.55})
    # what stood in the way: moved in over the pavement, or gone
    bad=prep(unary_union([band(a-1,b+1,lambda s:KW(s)+2.1,lambda s:KE(s)-2.1) for a,b in SPAN]+[band(10,20,KW,KE)]+[LineString(ks(574,808,c)).buffer(2.0)]))
    t=D['trees']; T2=[]; mv=0; hard=prep(unary_union([band(a,b,KW,KE) for a,b in SPAN]))
    for i in range(0,len(t),2):
        x,y=t[i]/10,t[i+1]/10; p=Point(x,y)
        if bad.contains(p):
            s=L0.project(p); o=(KW(s)+2.7) if (p.x-at(s,0)[0])<0 else (KE(s)-2.7)
            if L0.distance(p)<25 and min(abs(L0.distance(p)-abs(KW(s))),abs(L0.distance(p)-abs(KE(s))))<4: x,y=at(s,o); mv+=1
            else: continue
        T2+=[int(round(x*10)),int(round(y*10))]
    print('S:t Eriksgatan trees',len(t)//2,'->',len(T2)//2,'moved',mv); D['trees']=T2
    for k,q in (('lamps',1),('benches',10),('bikes',1),('seating',1)):
        n=[]
        for b in D[k]:
            x,y=b[0]/q,b[1]/q
            if bad.contains(Point(x,y)):
                s=L0.project(Point(x,y)); w=(x-at(s,0)[0])<0; d=2.45 if k=='lamps' else 3.0
                if L0.distance(Point(x,y))<25 and 14<s<650: x,y=at(s,KW(s)+d if w else KE(s)-d)
                elif k=='lamps': # by the water: to the quay edge
                    j=KS.project(Point(x,y)); x,y=ks(572+j*KS.length**-1*238,573+j*KS.length**-1*238,KN+5.4,1)[0]
                else: continue
                b=[round(x*q,1) if q==1 else int(x*q),round(y*q,1) if q==1 else int(y*q),*b[2:]]
            n.append(b)
        D[k]=n
    for r in D['roads']:
        if r['k']==0 and len(r['p'])>=4:
            l=LineString([(r['p'][i]/10,r['p'][i+1]/10) for i in range(0,len(r['p']),2)])
            if r['n']>=0 and D['names'][r['n']]=='Sankt Eriksgatan' and l.intersection(ZONE.buffer(8)).length>.5*l.length: r['nl']=1
    qs=unary_union([ZONE,LineString(ks(572,810,KN+3.6)).buffer(4.2)])
    for r in D['roads']: # painted ribbons of the map's own foot and cycle paths, now drawn as real surfaces
        if r['k'] in (1,2) and len(r['p'])>=4:
            l=LineString([(r['p'][i]/10,r['p'][i+1]/10) for i in range(0,len(r['p']),2)])
            if l.intersection(qs).length>.6*l.length: r['nl']=1
    return out
