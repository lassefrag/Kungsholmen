"""Lanes and pavements, measured on the final kerbs and the cars as the game parks them (dump_cars.py -> /tmp/cars.json).
 - every driving lane gets its own line (D['graph']['e'][i]['lf'/'lb'] = lists of lanes along / against the way) and every street its lane paint
 - D['roads'][i]['lo'] = [step, forward offsets, backward offsets] for the buses and taxis
 - D['walk'] = pavement lines a step in from the kerb with the room there is, and D['wx'] = zebra crossings that join them. Run last, after prep_rails.py"""
import json,math,sys,numpy as np
from shapely.geometry import LineString,Point,Polygon,MultiLineString,box; from shapely.ops import unary_union,linemerge; from shapely.strtree import STRtree; from shapely.prepared import prep
from shapely import affinity
S='../site/'; D=json.load(open(S+'kungsholmen.json')); cars=json.load(open('/tmp/cars.json')); names=D['names']
P=lambda q:[(q[i]/10,q[i+1]/10) for i in range(0,len(q),2)]; M=lambda q:[(q[i],q[i+1]) for i in range(0,len(q),2)]
A=unary_union([Polygon(P(a['p']),[P(o) for o in a['o']]).buffer(0) for a in D['asph']])
try: # the open metro line at Thorildsplan and Kristineberg is no street and no pavement
    _t=json.load(open(S+'tbana.json')); METRO=unary_union([LineString([(q['x'],q['N']-.0) if 0 else (q['x'],(q['N']+q['S'])/2) for q in sec]).buffer(4.6,cap_style=2) for sec in _t['sec'] if len(sec)>1]+[Polygon([(x,n) for x,n,_,_ in pl]+[(x,s_) for x,_,s_,_ in pl][::-1]).buffer(1) for pl in _t['plats'].values()])
except FileNotFoundError: METRO=Polygon()
A=A.difference(METRO)
def carp(c,g=0): x,y,h=c[:3]; b=box(-.95-g,-2.35-g,.95+g,2.35+g); return affinity.translate(affinity.rotate(b,-(math.pi-h),origin=(0,0),use_radians=True),x,y) # nose along (sin h, -cos h)
CP=[carp(c) for c in cars]; CT=STRtree(CP); pc=unary_union(CP); isl=unary_union([Point(i[0],i[1]).buffer(.9) for i in D['plan']['isl']]) # refuges
F=A; decks=json.load(open(S+'decks.json')); dk=unary_union([LineString([p[:2] for p in d['p']]).buffer(d['w']/2+1) for d in decks]); dkp=prep(dk)
plan=D['plan']; plan['lines']=[l for l in plan['lines'] if len(l)<4 or l[3]!=7] # 7 marks the lines of this script
DB=[LineString(M(l[4:])) for l in plan['lines'] if l[1]==0 and abs(l[0]-.12)<.001 and len(l)>=8]; DBT=STRtree(DB)
def sample(l,step=2.):
    n=max(2,int(math.ceil(l.length/step))+1); s=np.linspace(0,l.length,n); p=np.array([l.interpolate(v).coords[0] for v in s]); a=np.array([l.interpolate(max(0,v-1.5)).coords[0] for v in s]); b=np.array([l.interpolate(min(l.length,v+1.5)).coords[0] for v in s]); d=b-a; d/=np.maximum(1e-6,np.hypot(*d.T))[:,None]; return s,p,d,np.c_[-d[:,1],d[:,0]]
def kerb(p,n,m):
    r=LineString([p,(p[0]+n[0]*m,p[1]+n[1]*m)]).intersection(A)
    for g in getattr(r,'geoms',[r]):
        if g.geom_type=='LineString' and Point(p).distance(g)<.05: return g.length
    return 0.
def med(v,k):
    v=np.array(v,float); o=v.copy()
    for i in range(len(v)):
        w=v[max(0,i-k):i+k+1]; w=w[~np.isnan(w)]; o[i]=np.median(w) if len(w) else np.nan
    ok=~np.isnan(o); return np.interp(np.arange(len(v)),np.where(ok)[0],o[ok]) if ok.any() else None
def smooth(v,k=4): v=np.array(v,float); q=np.pad(v,k,mode='edge'); return np.convolve(q,np.ones(2*k+1)/(2*k+1),'valid')
DL=[(LineString([p[:2] for p in d['p']]),d['w']) for d in decks if d['w']<16 and len(d['p'])>1]
def deck(q,t,nn): # on a bridge or in a tunnel the parapets are the kerbs
    for dl,w in DL:
        P_=Point(q)
        if dl.distance(P_)>w/2+3: continue
        s=dl.project(P_); a,b=dl.interpolate(max(0,s-2)),dl.interpolate(min(dl.length,s+2)); L=math.hypot(b.x-a.x,b.y-a.y) or 1
        if abs((b.x-a.x)*t[0]+(b.y-a.y)*t[1])/L<.9 or s<=.01 or s>=dl.length-.01: continue
        c=dl.interpolate(s); o=(c.x-q[0])*nn[0]+(c.y-q[1])*nn[1]; return o+w/2-.5,w/2-.5-o
    return None
def profile(l,r):
    """free carriageway [lo, hi] and the middle line, as offsets to the left of the way, every 2 m"""
    s,p,d,n=sample(l); w=r['w']/2; L=[];R=[];C=[]; m=w+3.5
    for q,t,nn in zip(p,d,n):
        z=deck(q,t,nn)
        if z: L.append(z[0]);R.append(z[1]);C.append(np.nan);continue
        if dkp.contains(Point(q)): L.append(w-1);R.append(w-1);C.append(np.nan);continue
        a,b=kerb(q,nn,m),kerb(q,-nn,m); L.append(a if 1<a<m-.2 else np.nan); R.append(b if 1<b<m-.2 else np.nan)
        seg=LineString([q+nn*6,q-nn*6]); c=[]
        for j in DBT.query(seg):
            x=DB[j].intersection(seg)
            if not x.is_empty: x=x.centroid; c.append((x.x-q[0])*nn[0]+(x.y-q[1])*nn[1])
        C.append(np.mean(c) if len(c) in(2,3,4) and max(c)-min(c)<.5 else np.nan)
    if sum(~np.isnan(L))<1 or sum(~np.isnan(R))<1: L=[w]*len(s);R=[w]*len(s)
    L=med(L,5);R=med(R,5); cL=np.full(len(s),np.nan);cR=np.full(len(s),np.nan)
    for i,(q,t,nn) in enumerate(zip(p,d,n)):
        for sg,K,cc in((1,L,cL),(-1,R,cR)): # the row of parked cars takes its strip even where a space is empty
            b=Polygon([q-t*9,q+t*9,q+t*9+nn*sg*(K[i]+.6),q-t*9+nn*sg*(K[i]+.6)]); v=[]
            for j in CT.query(b):
                if CP[j].intersects(b): v+=[((x-q[0])*nn[0]+(y-q[1])*nn[1])*sg for x,y in CP[j].exterior.coords]
            v=[x for x in v if x>.6]; cc[i]=min(v) if v else K[i]
    lo=-smooth(np.minimum(R,cR)); hi=smooth(np.minimum(L,cL)); return s,p,n,lo,hi,C
def lanes(l,r):
    s,p,n,lo,hi,C=profile(l,r); ln=max(1,r.get('ln') or 2); W=hi-lo; c=(lo+hi)/2
    if r.get('ow'):
        k=max(1,min(ln,int(np.median(W)//2.7) or 1)); lw=np.minimum(W/k,3.6); L=[c+(j-(k-1)/2)*lw for j in range(k)]
        if r['ow']==-1: return s,p,n,[],L,[c+(j-k/2)*lw for j in range(1,k)],None
        return s,p,n,L,[],[c+(j-k/2)*lw for j in range(1,k)],None
    ok=~np.isnan(np.array(C,float)); mid=c
    if ok.sum()>=max(2,.25*len(s)): mid=smooth(med(C,3))
    k=max(1,ln//2); kr=max(1,min(k,int(np.median(mid-lo)//2.7) or 1)); kl=max(1,min(k,int(np.median(hi-mid)//2.7) or 1)); wr=np.minimum((mid-lo)/kr,3.7); wl=np.minimum((hi-mid)/kl,3.7)
    if np.median(W)<4.6: mid=c; q=np.minimum(W/4,.9); return s,p,n,[c-q],[c+q],[],None # too narrow to meet: both keep near the middle
    return s,p,n,[mid-(j+.5)*wr for j in range(kr)],[mid+(j+.5)*wl for j in range(kl)],[mid-j*wr for j in range(1,kr)]+[mid+j*wl for j in range(1,kl)],mid
bus=[(t[0],t[1]) for t in plan['txt']]; BT=STRtree([Point(b) for b in bus])
off=lambda p,n,o:[(float(a[0]+b[0]*v),float(a[1]+b[1]*v)) for a,b,v in zip(p,n,o)]
nb=0
for e in D['graph']['e']:
    s,p,n,LF,LB,_,_=lanes(LineString(M(e['p'])),e); out={}
    for key,L,rev in(('lf',LF,0),('lb',LB,1)):
        q=[off(p,n,o) for o in L]; keep=[x for x in q if not any(LineString(x).distance(Point(bus[j]))<1.2 for j in BT.query(LineString(x).buffer(1.3)))] or q; nb+=len(q)-len(keep)
        e[key]=[[round(v,1) for a in LineString(x[::-1] if rev else x).simplify(.08).coords for v in a] for x in keep]
print('edges',len(D['graph']['e']),'bus lanes left out',nb)
# ---- paint
R=[(LineString(P(r['p'])),r) for r in D['roads'] if r['k']==0 and len(r['p'])>=4]; RT=STRtree([l for l,_ in R]); zeb=unary_union([affinity.translate(affinity.rotate(box(-(c[3] or 8)/2-1,-2.3,(c[3] or 8)/2+1,2.3),-c[2],origin=(0,0),use_radians=True),c[0],c[1]) for c in D['xcross']]); zp=prep(zeb)
nl=0; tot=0
for i,(l,r) in enumerate(R):
    if r.get('b') or l.length<3: continue
    s,p,n,LF,LB,PL,mid=lanes(l,r); st=round(float(s[1]-s[0]),3) if len(s)>1 else 2
    if LF: f=np.median(np.array(LF),0) if r.get('ow') and len(LF)>2 else LF[-1 if not r.get('ow') else 0]
    else: f=LB[0]
    b=LB[-1] if LB else f; r['lo']=[st,[round(float(v),1) for v in f],[round(float(v),1) for v in b]]
    if r.get('sv') or r.get('nl') and not r.get('fl'): continue
    r['nl']=1; r['fl']=1; nm=names[r['n']] if r['n']>=0 else ''; X=[]
    for j in RT.query(l.buffer(9)):
        l2,r2=R[j]; n2=names[r2['n']] if r2['n']>=0 else ''
        if n2!=nm and not r2.get('sv') and r2['w']>=5: X.append(l2.buffer(r2['w']/2+.5,cap_style=2))
    cut=unary_union(X+[isl]); lines=[]
    if mid is not None: solid=r['w']>=13; lines+=[(mid-.14,1),(mid+.14,1)] if solid else [(mid,0)]
    lines+=[(o,0) for o in PL]
    for o,solid in lines:
        g=LineString(off(p,n,o)).difference(cut).difference(zeb).simplify(.06)
        for q in getattr(g,'geoms',[g]):
            if q.geom_type=='LineString' and q.length>4: plan['lines'].append([.12 if solid else .13,*( (0,0) if solid else (3,3) ),7]+[round(v,2) for a in q.coords for v in a]); nl+=1; tot+=q.length
print('lane lines',nl,round(tot),'m')
# ---- pavements
bld=unary_union([Polygon(P(b['p'])).buffer(0) for b in D['buildings']]); land=Polygon(P(D['island']['p'])).buffer(0)
cyc=unary_union([LineString(M(q[2:])).buffer(q[1]+.35) for q in plan['surf']]); rails=unary_union([LineString(M(q)).buffer(.3) for q in plan['rails']])
G=land.buffer(-.8).difference(unary_union([A,bld.buffer(.35),cyc,rails,METRO.buffer(.8),pc.buffer(.4),dk])).buffer(-.55); G=unary_union([g for g in G.geoms if g.area>25]); GP=[g for g in G.geoms]
tr=np.array(D['trees'],float).reshape(-1,2)/10; TT=STRtree([Point(t) for t in tr]); near=A.buffer(1.35); W=[]
def room(c): # how much further from the kerb you can walk
    pass
for g in GP:
    ring=[g.exterior,*g.interiors]
    for q in ring:
        x=q.intersection(near)
        if x.is_empty: continue
        x=linemerge(x) if x.geom_type=='MultiLineString' else x
        for t in getattr(x,'geoms',[x]):
            if t.geom_type=='LineString' and t.length>22: W.append((t,g))
print('pavement lines',len(W),round(sum(t.length for t,_ in W)))
out=[]; AP=prep(A)
for t,g in W:
    t=t.simplify(.15); s,p,d,n=sample(t,3.); gp=g; mx=[]
    sg=1 if not AP.contains(Point(p[len(p)//2]+n[len(p)//2]*-1.6)) and AP.contains(Point(p[len(p)//2]+n[len(p)//2]*1.6)) else -1; sg=-sg # side away from the street
    v=[sum(AP.contains(Point(q+nn*1.6)) for q,nn in zip(p[::4],n[::4])),sum(AP.contains(Point(q-nn*1.6)) for q,nn in zip(p[::4],n[::4]))]; sg=-1 if v[0]>=v[1] else 1
    for q,nn in zip(p,n):
        z=LineString([q+nn*sg*.03,q+nn*sg*3.2]).intersection(gp); L=0
        for h in getattr(z,'geoms',[z]):
            if h.geom_type=='LineString' and h.distance(Point(q))<.08: L=h.length
        mx.append(L)
    k=3; mm=[min(mx[max(0,i-1):i+2]) for i in range(len(mx))]
    out.append({'p':[round(float(v_),1) for q in p for v_ in q],'m':[round(float(v_)*sg,1) for v_ in mm],'w':2 if g.area>300 else 1})
# footpaths: the promenade by the water most of all, then parks
prom=0
for r in D['roads']:
    if r['k']==0 or r.get('b') or len(r['p'])<4: continue
    l=LineString(P(r['p']))
    if r['k']==2: continue
    q=l.difference(unary_union([A.intersection(l.buffer(3)),pc.buffer(.3).intersection(l.buffer(3)),bld.intersection(l.buffer(3)),cyc.intersection(l.buffer(3)),METRO])) if l.length>12 else l
    for t in getattr(q,'geoms',[q]):
        if t.geom_type!='LineString' or t.length<25 or not land.contains(t.interpolate(.5,normalized=True)): continue
        sh=land.exterior.distance(t.interpolate(.5,normalized=True)); w=max(.3,min(1.6,r['w']/2-.4)); s,p,d,n=sample(t.simplify(.1),4.); pr=sh<26; prom+=pr
        out.append({'p':[round(float(v_),1) for q_ in p for v_ in q_],'m':[round(w,1)],'w':8 if pr else 2})
D['walk']=out
# zebra crossings join two pavements
LT=[LineString(M(o['p'])) for o in out]; T=STRtree(LT); wx=[]
for c in D['xcross']:
    x,y,a,w=c[:4]; u=(math.cos(a),-math.sin(a)); E=[]
    for sg in(1,-1):
        q=Point(x+u[0]*sg*((w or 8)/2+.8),y+u[1]*sg*((w or 8)/2+.8)); j=T.query_nearest(q,max_distance=4.5)
        if not len(j): break
        j=int(j[0]); E+=[j,round(LT[j].project(q),1)]
    if len(E)==4 and (E[0]!=E[2] or abs(E[1]-E[3])>4): wx.append(E)
D['wx']=wx; print('walk',len(out),'promenade',prom,'crossings joined',len(wx),'of',len(D['xcross']))
json.dump(D,open(S+'kungsholmen.json','w'),separators=(',',':'),ensure_ascii=False)
import os; print(round(os.path.getsize(S+'kungsholmen.json')/1e6,2),'MB')
