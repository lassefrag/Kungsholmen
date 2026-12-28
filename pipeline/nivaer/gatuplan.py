"""The layout of the streets. Norr Mälarstrand is measured line by line in straightened aerial strips and Street View; the rest of the island gets
cycle lanes, turn arrows, bus lanes, refuges and stop lines from the OSM tags. Called by prep_kerb.py; the result is D['plan'], drawn by js/places/gatuplan.js."""
import sys,json,math,numpy as np; sys.path.insert(0,'/home/claude/kgame/lm')
import geo,eriksgatan as EG
from scipy.ndimage import gaussian_filter1d as gf
from shapely.geometry import LineString,Point,Polygon,MultiPolygon; from shapely.ops import unary_union; from shapely.strtree import STRtree; from shapely.prepared import prep
REF=[(542,-458),(572,-465),(593,-471),(669,-494),(723,-510),(1024,-599),(1080,-613),(1121,-615),(1188,-616),(1334,-618),(1375,-616),(1417,-614),(1497,-610),(1536,-608),(1579,-604),(1645,-593),(1736,-573)]
_P=np.array(REF,float); _s=np.r_[0,np.cumsum(np.hypot(*np.diff(_P,axis=0).T))]; _t=np.arange(0,_s[-1],.25); _X=gf(np.interp(_t,_s,_P[:,0]),24,mode='nearest'); _Y=gf(np.interp(_t,_s,_P[:,1]),24,mode='nearest'); _dx=np.gradient(_X); _dy=np.gradient(_Y); _l=np.hypot(_dx,_dy); _dx/=_l; _dy/=_l
def at(s,o): i=lambda a:float(np.interp(s,_t,a)); return (i(_X)-i(_dy)*o,i(_Y)+i(_dx)*o)
def pw(*k): S=[a for a,_ in k]; O=[b for _,b in k]; return lambda s:float(np.interp(s,S,O))
def run(s0,s1,f,step=2): n=max(1,int(math.ceil((s1-s0)/step))); return [at(s,f(s) if callable(f) else f) for s in np.linspace(s0,s1,n+1)]
def band(s0,s1,f,g): return Polygon(run(s0,s1,f)+run(s0,s1,g)[::-1]).buffer(0)
ang=lambda s:float(math.atan2(np.interp(s,_t,_dx),np.interp(s,_t,_dy)))
# ---- west of Kungsholmstorg: carriageway | strip with rail and lamps | slanting bays | narrow parking street | rail | cycle track | park
Kw=pw((0,-4.0),(380,-3.9),(480,-4.1),(500,-4.5),(520,-5.4),(540,-7.0),(562,-9.0)); Tw=lambda s:Kw(s)-1.0; Bw=lambda s:Tw(s)-5.2; Aw=lambda s:Bw(s)-3.6; Cw=pw((0,-16.3),(455,-16.2),(470,-16.6),(485,-18.2),(500,-20.8),(515,-24.2),(530,-26.2),(562,-26.4))
# ---- east: carriageway | cycle track at the kerb | rail | bays | parking street | parked cars under the willows | cobbled quay
Ke=pw((598,-9.2),(610,-7.8),(625,-5.7),(640,-4.9),(788,-4.9),(803,-7.2),(832,-7.2),(848,-4.9),(1052,-4.8)); Ce=lambda s:Ke(s)-1.65; Re=lambda s:Ke(s)-3.25; Te=lambda s:Re(s)-.35; Be=lambda s:Te(s)-4.8; Ae=lambda s:Be(s)-4.2; Pe=lambda s:Ae(s)-2.2
def _off(o,y0,y1,n=8): # points beside the middle of Scheelegatan, o metres to the west
    Q=[(1203,-271.3),(1218.8,-212.7),(1230.3,-166.7)]; out=[]
    for y in np.linspace(y0,y1,n):
        k=0 if y<-212.7 else 1; (ax,ay),(bx,by)=Q[k],Q[k+1]; L=math.hypot(bx-ax,by-ay); x=ax+(bx-ax)*(y-ay)/(by-ay); out.append((x-(by-ay)/L*o,y+(bx-ax)/L*o))
    return out
SCH=Polygon(_off(6,-194,-264)+_off(11.7,-262,-196)[::1]).buffer(0)
EXTRA=unary_union([SCH.buffer(1.2),EG.ZONE.buffer(4)])
ZW=[173,261.5,366.5,557.5]; ZE=[675.5,801.5,969.5,1048.5]; WHITE=0
def build(D,A):
    """returns the new asphalt; edits parking, crossings, lamps, trees and cycle routes in D"""
    pl={'lines':[],'surf':[],'rails':[],'dl':[],'isl':[],'arr':[],'cyk':[],'txt':[],'zig':[],'tri':[],'will':[],'sign':[]}
    r1=lambda q:[round(v,2) for p in q for v in p]; line=lambda q,w=.12,d=0,g=0,c=0:pl['lines'].append([w,d,g,c]+r1(q))
    zone=unary_union([band(0,562,2.6,lambda s:-18.8 if s<450 else min(-18.8,Cw(s)-2.2)),band(600,1052,2.6,lambda s:Pe(s)-.2),band(727,790,-10,-31.4)])
    add=[band(0,562,2.7,Kw),band(600,1052,2.7,Ke),band(3,165,Tw,Aw),band(192,557,Tw,Aw),band(165,192,lambda s:Bw(s)+1,Aw),band(604,1046,Te,Ae),band(836,962,lambda s:Ae(s)+.1,Pe),band(980,1036,lambda s:Ae(s)+.1,Pe),band(811,827,lambda s:Ke(s)+.2,Ae),band(727,790,lambda s:Ae(s)+.1,-31.4)]
    add+=[band(z-1.9,z+1.9,Tw,Aw) for z in ZW[1:3]]
    # the parking street opens to the carriageway at both ends of each stretch
    add+=[band(176,190,lambda s:Kw(s)+.2,Aw),band(-6,3,2.7,Aw)] if False else [band(178,190,lambda s:Kw(s)+.2,Aw)]
    A=A.difference(band(1077,1141,-4.7,-8.4)) # the paved island between the street and the bus lane
    A=unary_union([A.difference(zone),*[a.intersection(zone.buffer(.3)) for a in add]]); A=EG.asphalt(unary_union([A,SCH])); A=A.buffer(.05).buffer(-.05)
    inz=prep(zone); inz2=prep(zone.buffer(1.5)); inside=lambda x,y:inz.contains(Point(x,y))
    # cycle tracks: asphalt at pavement height with a dashed middle line and symbols
    pl['surf']+= [[0,2.0]+r1(run(0,562,Cw)),[0,1.5]+r1(run(600,1052,Ce))]
    line(run(1,560,Cw),.1,1,3); line(run(3,470,lambda s:Cw(s)+1.75),.1); line(run(600,1050,Ce),.1); line(run(600,1050,lambda s:Ke(s)-.42),.12)
    for s in list(range(20,470,62))+[186,275]: pl['cyk'].append([*map(lambda v:round(v,2),at(s,Cw(s)-1.0)),round(ang(s),3)]); pl['cyk'].append([*map(lambda v:round(v,2),at(s+4,Cw(s)+.95)),round(ang(s)+math.pi,3)])
    for s in (632,690,752,792,845,905,960,985,1035): pl['cyk'].append([*map(lambda v:round(v,2),at(s,Ce(s)-.8)),round(ang(s),3)]); pl['cyk'].append([*map(lambda v:round(v,2),at(s+4,Ce(s)+.55)),round(ang(s)+math.pi,3)])
    # rails with gaps at the crossings and driveways
    def rail(a,b,f,gaps):
        x=a
        for g0,g1 in sorted(gaps)+[(b,b)]:
            if g0>x+1.5: pl['rails'].append(r1(run(x,g0,f,3)))
            x=max(x,g1)
    zg=lambda Z,m=2.3:[(z-m,z+m) for z in Z]
    rail(3,556,lambda s:Kw(s)-.72,zg(ZW)+[(165,194)]); rail(3,468,lambda s:Aw(s)-.25,zg(ZW)); rail(604,1044,Re,zg(ZE)+[(805,833)])
    # paint: middle, lanes, stop lines
    dbl=lambda a,b,f:[line(run(a,b,lambda s,k=k:(f(s) if callable(f) else f)+k),.12) for k in(-.14,.14)]
    dbl(0,128,pw((0,-.3),(128,0))); dbl(128,170,pw((128,0),(170,1.7))); line(run(130,168,pw((130,-.5),(168,-1.3))),.12,3,3); line([at(170,1.6),at(170,-3.8)],.4)
    dbl(190,258,pw((190,1.2),(215,.1),(258,0))); dbl(266,362,pw((266,.8),(275,.2),(362,-.6))); line([at(362.6,-.6),at(362.6,-3.7)],.4); dbl(373,490,pw((373,1.5),(384,.2),(490,-.7))); dbl(490,554,pw((490,-.7),(554,-3.0))); line(run(494,552,pw((494,-1.6),(552,-6.0))),.12,3,3); line([at(554.5,-3.0),at(554.5,-8.4)],.4)
    dbl(612,672,pw((612,-1.0),(640,-.9),(672,-.4))); line(run(616,658,2.9),.12,3,3); line([at(612.6,5.6),at(612.6,-.8)],.4); dbl(680,797,pw((680,1.1),(690,.4),(797,-.6))); line([at(797.6,-.6),at(797.6,-4.5)],.4); dbl(823,965,pw((823,1.4),(842,.4),(965,.1))); dbl(973,1044,pw((973,1.0),(1044,-.7)))
    for a,b,k in ((3,165,-1),(194,557,1)): line(run(a,b,lambda s:Bw(s)),.12)
    line(run(604,803,Be),.12); line(run(834,962,Be),.12); line(run(975,1044,Be),.12); line(run(836,962,Ae),.1); line(run(980,1036,Ae),.1)
    for s,o,k in ((150,-.4,'t'),(150,-2.6,'tr'),(162,-.4,'t'),(530,-3.6,'t'),(530,-6.2,'r'),(545,-4.0,'t'),(545,-7.0,'r')): pl['arr'].append([*map(lambda v:round(v,2),at(s,o)),round(ang(s),3),k])
    for s,o,k in ((620,4.6,'r'),(620,1.0,'t'),(634,4.6,'r'),(634,1.0,'t')): pl['arr'].append([*map(lambda v:round(v,2),at(s,o)),round(ang(s)+math.pi,3),k])
    # double-armed lamp posts, thirty metres apart, exactly where they stand
    for s in (22,52,82,112,143,170.5,218,242,267.5,297,327,357,378,408,440,467,497,526,551): pl['dl'].append([*map(lambda v:round(v,2),at(s,Kw(s)-.62)),round(ang(s),3)])
    for s in (608,637,664,684,709,733,756,782,833,857,882,906,930,956,979,1006,1030): pl['dl'].append([*map(lambda v:round(v,2),at(s,Re(s)-.1)),round(ang(s),3)])
    for s in list(range(824,962,11))+list(range(982,1044,11))+list(range(1062,1150,12)): pl['will'].append([*map(lambda v:round(v,2),at(s,-21.4 if s<1050 else -20.6)),round((s*.61)%6.28,2)])
    pl['will']+=[[833.6,-539.2,1.2],[864.6,-546.4,3.1]] # between the houses 56, 54 and 52
    # crossings, one flight of bars per roadway
    xc=[c for c in D['xcross'] if not inz2.contains(Point(c[0],c[1]))]
    def zeb(s,o0,o1): x,y=at(s,(o0+o1)/2); xc.append([round(x,2),round(y,2),round(ang(s),3),round(abs(o0-o1)+.3,1),2,1])
    for z in ZW: zeb(z,6.4,Kw(z)); zeb(z,Tw(z),Aw(z)); (z<480) and zeb(z,Cw(z)+1.8,Cw(z)-1.8)
    for z in ZE: zeb(z,6.2,Ke(z)); zeb(z,Ke(z)-.2,Re(z)); zeb(z,Te(z),Ae(z))
    # parking
    keep=[]
    for q in D['parking']:
        l=LineString([(q['p'][i],q['p'][i+1]) for i in range(0,len(q['p']),2)]) if len(q['p'])>=4 else None
        if q.get('nm') or (l is not None and l.intersection(zone).length>.4*l.length): continue
        keep.append(q)
    def bays(a,b,f,o,L=1): keep.append({'p':[round(v,2) for p in run(a,b,f,6) for v in p],'w':4.6,'o':o,'s':1,'L':L,'nm':1})
    for a,b,L in ((4,165,-1),(194,258,1),(265,363.5,1),(370,554,1)): bays(a,b,lambda s:Tw(s)-2.6,1,L)
    for a,b in ((606,671),(680,797)): bays(a,b,lambda s:Te(s)-2.4,2)
    for a,b in ((836,960),(975,1044)): bays(a,b,lambda s:Te(s)-2.4,1)
    for o in (-21.6,-28.4): bays(729,788,o,2)
    for a,b in ((838,960),(982,1034)): keep.append({'p':[round(v,2) for p in run(a,b,lambda s:Ae(s)-1.05,6) for v in p],'w':2.1,'o':0,'s':1,'real':1})
    # Scheelegatan: slanting bays along the courthouse
    keep=[q for q in keep if not SCH.contains(Point(sum(q['p'][0::2])/(len(q['p'])//2),sum(q['p'][1::2])/(len(q['p'])//2)))]; keep.append({'p':[round(v,2) for p in _off(9.3,-197,-261,6) for v in p],'w':4.6,'o':1,'s':1,'L':1,'nm':1})
    D['parking']=keep
    # what stood in the way
    trk=unary_union([SCH.buffer(.5),LineString(run(0,562,Cw)).buffer(2.3),LineString(run(600,1052,Ce)).buffer(1.8)]); hard=prep(unary_union([zone.intersection(A).buffer(.6),trk])); t=D['trees']; T2=[]
    wl=[Point(w[0],w[1]) for w in pl['will']]
    for i in range(0,len(t),2):
        p=Point(t[i]/10,t[i+1]/10)
        if hard.contains(p) or any(p.distance(w)<9 for w in wl): continue
        T2+=[t[i],t[i+1]]
    print('trees',len(t)//2,'->',len(T2)//2); D['trees']=T2; z3=prep(unary_union([zone,trk])); out=lambda x,y:not z3.contains(Point(x,y))
    D['lamps']=[l for l in D['lamps'] if out(l[0],l[1])]; D['benches']=[b for b in D['benches'] if out(b[0]/10,b[1]/10)]; D['bikes']=[b for b in D['bikes'] if out(b[0],b[1])]; D['seating']=[b for b in D['seating'] if out(b[0],b[1])]
    if D.get('xtrees'): D['xtrees']=[b for b in D['xtrees'] if out(b[0],b[1])] if isinstance(D['xtrees'][0],list) else D['xtrees']
    zb=zone.buffer(6); cy=[]
    for c in D['cycle']:
        l=LineString([(c['p'][i],c['p'][i+1]) for i in range(0,len(c['p']),2)]) if len(c['p'])>=4 else None
        if l is not None and l.intersection(zb).length>.4*l.length: continue
        cy.append(c)
    D['cycle']=cy+[{'p':[round(v,1) for p in run(0,560,Cw,8) for v in p],'o':.95},{'p':[round(v,1) for p in run(601,1050,Ce,8) for v in p],'o':.7}]*2
    for r in D['roads']:
        if r['n']>=0 and D['names'][r['n']]=='Norr Mälarstrand' and r['k']==0 and len(r['p'])>=4:
            l=LineString([(r['p'][i]/10,r['p'][i+1]/10) for i in range(0,len(r['p']),2)])
            if l.intersection(zone).length>.5*l.length: r['nl']=1
        elif r['k'] in (1,2) and len(r['p'])>=4: # the map's paths inside the new layout
            l=LineString([(r['p'][i]/10,r['p'][i+1]/10) for i in range(0,len(r['p']),2)])
            if l.intersection(zone).length>.6*l.length: r['gone']=1
    D['roads']=[r for r in D['roads'] if not r.get('gone')]
    xc=EG.plan(D,A,pl,xc,line); import strand; strand.plan(D,pl,line); _X=[] # the map often draws one crossing twice: keep the widest
    for c in sorted(xc,key=lambda c:-c[3]):
        if any(math.hypot(c[0]-q[0],c[1]-q[1])<5.5 and abs(math.sin(c[2]-q[2]))<.35 and (abs((c[0]-q[0])*math.sin(q[2])+(c[1]-q[1])*math.cos(q[2]))>.4 or q[3]>c[3]*1.3) for q in _X): continue
        _X.append(c)
    _Y=[] # pieces of one crossing laid end to end become one
    for c in _X:
        c=list(c)
        for q in _Y:
            dx,dy=math.sin(q[2]),math.cos(q[2]); al=(c[0]-q[0])*dx+(c[1]-q[1])*dy; ac=-(c[0]-q[0])*dy+(c[1]-q[1])*dx
            if abs(math.sin(c[2]-q[2]))<.12 and abs(al)<1.6 and abs(ac)<(c[3]+q[3])/2-.4:
                lo,hi=min(-q[3]/2,ac-c[3]/2),max(q[3]/2,ac+c[3]/2); m=(lo+hi)/2; q[0]=round(q[0]-dy*m,2); q[1]=round(q[1]+dx*m,2); q[3]=round(hi-lo,1); break
        else: _Y.append(c)
    print('crossings',len(xc),'->',len(_X),'->',len(_Y)); xc=_Y; general(D,A,pl,xc,unary_union([zone,EG.ZONE])); TR=prep(unary_union([LineString([(q[i],q[i+1]) for i in range(2,len(q),2)]).buffer(q[1]+1) for q in pl['surf']])); pl['arr']=[a for a in pl['arr'] if not TR.contains(Point(a[0],a[1]))]; D['plan']=pl; print({k:len(v) for k,v in pl.items()}); return A,xc
def general(D,A,pl,xc,zone):
    R=[(LineString([(r['p'][i]/10,r['p'][i+1]/10) for i in range(0,len(r['p']),2)]),r) for r in D['roads'] if r['k']==0 and len(r['p'])>=4]; T=STRtree([l for l,_ in R]); AP=prep(A); nm=D['names']; zb=prep(zone.buffer(3)); I=prep(Polygon([(D['island']['p'][i]/10,D['island']['p'][i+1]/10) for i in range(0,len(D['island']['p']),2)]))
    PK=STRtree([Point(q['p'][i],q['p'][i+1]) for q in D['parking'] for i in range(0,len(q['p']),2)]) ; PL=STRtree([LineString([(q['p'][i],q['p'][i+1]) for i in range(0,len(q['p']),2)]) for q in D['parking'] if len(q['p'])>=4]); PLg=list(PL.geometries)
    def edge(x,y,nx,ny,m=14):
        o=0
        while o<m and AP.contains(Point(x+nx*o,y+ny*o)): o+=.25
        return o
    decks=unary_union([LineString([p[:2] for p in d['p']]).buffer(d['w']/2+3) for d in json.load(open('../site/decks.json'))]); dk=prep(decks)
    g=json.load(open('/home/claude/kgame/data/export.geojson')); r1=lambda q:[round(v,2) for p in q for v in p]; n={'cyk':0,'arr':0,'bus':0,'ref':0}
    xs=STRtree([Point(c[0],c[1]) for c in xc]); isl_=[]; XC=list(xs.geometries); nearx=lambda x,y,m:len(xs.query(Point(x,y).buffer(m)))>0
    def cross(x,y,name,m=8.5): # inside a junction: another street's middle is close
        q=Point(x,y); return any(R[j][1]['n']>=0 and nm[R[j][1]['n']]!=name and not R[j][1].get('sv') and R[j][0].distance(q)<R[j][1]['w']/2+m-5 for j in T.query(q.buffer(m+5)))
    for f in g['features']:
        p=f['properties']; hw=p.get('highway'); t=f['geometry']['type']; c=f['geometry']['coordinates']
        if t=='LineString' and p.get('crossing:island')=='yes':
            q_=LineString([((a[0]-geo.LON0)*geo.KX,(a[1]-geo.LAT0)*geo.KY) for a in c]).interpolate(.5,normalized=True); isl_.append((q_.x,q_.y)); continue
        if t!='LineString' or hw not in('primary','secondary','tertiary','residential','unclassified','trunk') or p.get('tunnel') or p.get('bridge'): continue
        q=[((a[0]-geo.LON0)*geo.KX,(a[1]-geo.LAT0)*geo.KY) for a in c]; l=LineString(q)
        if l.length<8 or not I.contains(l.interpolate(.5,normalized=True)): continue
        ow=p.get('oneway')=='yes'; sides=[]
        for sd in('right','left'):
            v=p.get('cycleway:'+sd) or p.get('cycleway:both') or p.get('cycleway')
            if v=='lane' and (sd=='right' or not ow or p.get('cycleway:left')): sides.append(1 if sd=='right' else -1)
        S=np.arange(1,l.length-1,1.5); fr=[]
        for s in S:
            a,b=l.interpolate(max(0,s-1)),l.interpolate(min(l.length,s+1)); L=math.hypot(b.x-a.x,b.y-a.y) or 1; ux,uy=(b.x-a.x)/L,(b.y-a.y)/L; m=l.interpolate(s); fr.append((m.x,m.y,ux,uy))
        for sd in sides:
            O=[]
            for x,y,ux,uy in fr:
                nx,ny=uy*sd,-ux*sd; e=edge(x,y,nx,ny); O.append(e if 3<e<13 and AP.contains(Point(x,y)) and not zb.contains(Point(x,y)) and not dk.contains(Point(x,y)) else np.nan)
            O=np.array(O,float)
            if len(O)<6 or np.isnan(O).mean()>.7: continue
            base=np.nanpercentile(O,30); seg=[]
            for k,(x,y,ux,uy) in enumerate(fr):
                e=O[k]; ok=not np.isnan(e) and abs(e-base)<1.6 and not cross(x,y,p.get('name'),7)
                if ok:
                    e=base; nx,ny=uy*sd,-ux*sd; pk=any(PLg[j].distance(Point(x+nx*(e-1.05),y+ny*(e-1.05)))<1.3 for j in PL.query(Point(x+nx*(e-1.05),y+ny*(e-1.05)).buffer(1.3))); o=e-(2.35 if pk else 0)-1.65
                    ok=o>2.7
                if ok: seg.append((x+nx*o,y+ny*o,x+nx*(o+.85),y+ny*(o+.85),math.atan2(ux,uy)+(0 if sd==1 or ow else math.pi),o))
                if (not ok or k==len(fr)-1 or (len(seg)>1 and abs(seg[-1][5]-seg[-2][5])>.9)) and seg:
                    if not ok or k==len(fr)-1: w=seg; seg=[]
                    else: w=seg[:-1]; seg=seg[-1:]
                    if len(w)>=6:
                        pl['lines'].append([.12,1,1,0]+r1([(a[0],a[1]) for a in w])); n['cyk']+=1
                        for a in w[4::28]:
                            if not nearx(a[2],a[3],4): pl['cyk'].append([round(a[2],2),round(a[3],2),round(a[4],3)])
        tl=p.get('turn:lanes')
        if tl and ow and l.length>14:
            L_=tl.split('|'); x,y,ux,uy=fr[-1]
            for back in (9,30):
                if l.length<back+4: break
                x,y,ux,uy=fr[max(0,len(fr)-1-int(back/1.5))]
                if not AP.contains(Point(x,y)) or zb.contains(Point(x,y)) or dk.contains(Point(x,y)): continue
                eL,eR=edge(x,y,-uy,ux,16),edge(x,y,uy,-ux,16); 
                # the way runs in the middle of its own lanes: lanes are about 3.1 m
                N=len(L_); lw=min(3.3,max(2.8,(eL+eR)/N)); W=N*lw; mid=min(max(0,-eL+W/2),eR-W/2) if eL+eR>=W else (eR-eL)/2
                for k,v in enumerate(L_):
                    o=mid-W/2+(k+.5)*lw; kd=''.join(ch for ch,w in(('l','left'),('t','through'),('r','right')) if w in v)
                    ax,ay=x+uy*o,y-ux*o
                    if kd and not cross(ax,ay,p.get('name')) and AP.contains(Point(ax,ay)) and not nearx(ax,ay,4.2): pl['arr'].append([round(ax,2),round(ay,2),round(math.atan2(ux,uy),3),kd]); n['arr']+=1
        bl=p.get('psv:lanes') or p.get('bus:lanes')
        if bl and ow and l.length>18:
            L_=bl.split('|'); N=len(L_)
            for k,v in enumerate(L_):
                if v!='designated': continue
                pts=[]
                for x,y,ux,uy in fr:
                    eL,eR=edge(x,y,-uy,ux,16),edge(x,y,uy,-ux,16)
                    if not AP.contains(Point(x,y)) or zb.contains(Point(x,y)): continue
                    lw=3.2; W=N*lw; mid=min(max(0,-eL+W/2),eR-W/2) if eL+eR>=W else (eR-eL)/2; pts.append((x,y,ux,uy,mid-W/2+(k+.5)*lw))
                for a in pts[6::26]:
                    if not cross(a[0],a[1],p.get('name'),10) and not nearx(a[0]+a[3]*a[4],a[1]-a[2]*a[4],5): pl['txt'].append([round(a[0]+a[3]*a[4],2),round(a[1]-a[2]*a[4],2),round(math.atan2(a[2],a[3]),3),'BUSS']); n['bus']+=1
    def refuge(x,y):
        i=int(T.nearest(Point(x,y))); l,r=R[i]
        if l.distance(Point(x,y))>9 or dk.contains(Point(x,y)) or zb.contains(Point(x,y)) or not I.contains(Point(x,y)): return
        k=min(range(len(XC)),key=lambda k:XC[k].distance(Point(x,y)))
        if XC[k].distance(Point(x,y))>7: return
        a=xc[k][2]; ux,uy=math.sin(a),math.cos(a); cx,cy=xc[k][:2]; e0,e1=edge(cx,cy,-uy,ux),edge(cx,cy,uy,-ux)
        if e0+e1<7.8 or any(math.hypot(q[0]-cx,q[1]-cy)<6 for q in pl['isl']): return
        m=(e0-e1)/2 if not r.get('ow') else 0; pl['isl'].append([round(cx-uy*m,2),round(cy+ux*m,2),round(a,3)]); n['ref']+=1
    for q_ in isl_+[(735,193),(757,187)]: refuge(*q_)
    # stop lines at the signals
    ns=0
    for c in xc:
        if c[4]!=3: continue
        c[4]=2; x,y,a=c[:3]; P_=Point(x,y); i=int(T.nearest(P_)); l,r=R[i]
        if l.distance(P_)>6 or r.get('b') or zb.contains(P_): continue
        s=l.project(P_); q=l.interpolate(s); u0,u1=l.interpolate(max(0,s-1)),l.interpolate(min(l.length,s+1)); L=math.hypot(u1.x-u0.x,u1.y-u0.y) or 1; ux,uy=(u1.x-u0.x)/L,(u1.y-u0.y)/L
        if abs(ux*math.sin(a)+uy*math.cos(a))<.8: continue
        for d in ((1,) if r.get('ow') else (1,-1)):
            bx,by=q.x-ux*d*3.1,q.y-uy*d*3.1; nx,ny=uy*d,-ux*d
            if not AP.contains(Point(bx,by)) or cross(bx,by,nm[r['n']] if r['n']>=0 else '',5.5): continue
            # only on the side that comes towards a junction: another street within 25 m ahead
            ah=Point(q.x+ux*d*12,q.y+uy*d*12)
            if not any(R[j][1]['n']!=r['n'] and R[j][0].distance(ah)<9 for j in T.query(ah.buffer(9))): continue
            e=edge(bx,by,nx,ny)
            if e>2.4: o0=-edge(bx,by,-nx,-ny)+.3 if r.get('ow') else .25; pl['lines'].append([.4,0,0,0]+r1([(bx+nx*o0,by+ny*o0),(bx+nx*(e-.3),by+ny*(e-.3))])); ns+=1
    # yellow zigzag at the bus stops
    for st in D['stops']:
        P_=Point(st[0],st[1]); i=int(T.nearest(P_)); l,r=R[i]
        if l.distance(P_)>13 or r.get('b') or dk.contains(P_): continue
        s=l.project(P_); q=l.interpolate(s); u0,u1=l.interpolate(max(0,s-2)),l.interpolate(min(l.length,s+2)); L=math.hypot(u1.x-u0.x,u1.y-u0.y) or 1; ux,uy=(u1.x-u0.x)/L,(u1.y-u0.y)/L; sg=1 if (st[0]-q.x)*-uy+(st[1]-q.y)*ux>0 else -1; nx,ny=-uy*sg,ux*sg; z=[]
        for k in range(-5,6):
            m=l.interpolate(min(l.length,max(0,s+k*1.9))); e=edge(m.x,m.y,nx,ny)
            if 2.6<e<13: z.append((m.x+nx*(e-(.3 if k%2 else 1.9)),m.y+ny*(e-(.3 if k%2 else 1.9))))
        if len(z)>6 and not zb.contains(P_): pl['zig'].append(r1(z))
    print('general',n,'stop lines',ns)
