"""The city around Kungsholmen, from laser scan + orthophoto: ground, buildings, trees, bridges -> site/far.json (cm-free ints, base64)."""
import sys,json,base64,math,numpy as np,time
from shapely.ops import unary_union
sys.path.insert(0,'/home/claude/kgame/lm'); from geo import *
from scipy import ndimage as ni
from scipy.spatial import Delaunay
from rasterio import features
from shapely.geometry import shape,Polygon,Point,MultiPolygon
from shapely import contains_xy, prepare
from shapely.geometry.polygon import orient
T=time.time()
dtm=np.nan_to_num(R['dtm'],nan=.89); top=np.where(R['top']<-900,dtm,R['top']); br=R['br']; N=5000
top=ni.grey_closing(top,size=(2,2)); h=top-dtm
z=np.load('ret.npz'); g=lambda a:ni.uniform_filter(a.astype('f4'),5); ratio=np.kron(g(z['mu'])/np.maximum(.2,g(z['al'])),np.ones((2,2),'f4'))
M=np.load('/home/claude/kgame/ortho/mosaic.npy',mmap_mode='r'); idx=((np.arange(N)+.5)*15625/5000).astype(int); rgb=np.asarray(M[idx][:,idx]).astype('f4'); rgb=ni.uniform_filter(rgb,(3,3,0))
exg=2*rgb[...,1]-rgb[...,0]-rgb[...,2]
# island in raster px
isl=np.array(D0['island']['p'],'f8'); isl=isl.reshape(-1,2)/10; e,n=game_to_sweref(isl[:,0],isl[:,1]); ip=Polygon(np.c_[e-X0,Y1-n]).buffer(0)
IM=features.rasterize([(ip.buffer(3),1)],(N,N)).astype(bool); dist=ni.distance_transform_edt(~IM)
water=(dtm<.95)&~IM; water=ni.binary_opening(water,iterations=2)
_l,_k=ni.label(~water&~IM); _s=np.bincount(_l.ravel()); _m=ni.minimum(dist,_l,np.arange(_k+1)); _d=(_s<9000)&(_m<25); _d[0]=False; water|=_d[_l]; dtm=np.where(_d[_l],.89,dtm) # jetties and pontoons by the island's own shore are drawn by the game
bridge=ni.binary_closing(br>-900,iterations=2)&(ni.maximum_filter(br,5)-dtm>1.5)
rough=np.sqrt(np.maximum(0,ni.uniform_filter(top**2,5)-ni.uniform_filter(top,5)**2))
bld=(h>2.8)&(ratio<.62)&~IM&~bridge&~water; bld&=~((exg>18)&(rough>1.2)); bld=ni.binary_opening(ni.binary_closing(bld,iterations=1),iterations=2)
lab,k=ni.label(bld); sz=np.bincount(lab.ravel()); bld&=(sz>=45)[lab]; bld=ni.binary_fill_holes(bld)&(h>2.2)|bld
# ---- what can be seen from the island: rays over a 5 m surface model
S=5; m5=lambda a,f:f(a.reshape(N//S,S,N//S,S),axis=(1,3)); surf=m5(np.where(bridge,dtm,top),np.max).astype('f4'); gr5=m5(dtm,np.mean); n5=N//S
vis=np.full((n5,n5),False); isl5=m5(IM,np.mean)>.5; rr,cc=np.where(isl5); rs=np.random.RandomState(3); pick=rs.choice(len(rr),420,replace=False)
sh=np.array([ip.exterior.interpolate(t,normalized=True).coords[0] for t in np.linspace(0,1,220,endpoint=False)])
P=[(r+.5,c+.5,gr5[r,c]+2) for r,c in zip(rr[pick],cc[pick]) if surf[r,c]-gr5[r,c]<2]+[(min(n5-1,y/S),min(n5-1,x/S),3.5) for x,y in sh]+[(r+.5,c+.5,surf[r,c]+9) for r,c in zip(rr[pick[:40]],cc[pick[:40]])]
A=np.linspace(0,2*np.pi,2400,endpoint=False); st=np.arange(1,760)
for r0,c0,h0 in P:
    rows=(r0+np.outer(st,np.sin(A))).astype(int); cols=(c0+np.outer(st,np.cos(A))).astype(int); ok=(rows>=0)&(rows<n5)&(cols>=0)&(cols<n5); rows=np.clip(rows,0,n5-1); cols=np.clip(cols,0,n5-1)
    sl=(surf[rows,cols]-h0)/(st[:,None]*S); hor=np.maximum.accumulate(sl,0); v=ok&(sl>=np.vstack([np.full((1,len(A)),-9),hor[:-1]])-.0015); vis[rows[v],cols[v]]=True
vis=ni.binary_dilation(vis,iterations=1); print('visible',vis.mean(),len(P),time.time()-T)
visf=np.kron(vis,np.ones((S,S),bool))
G=lambda px,py: sweref_to_game(X0+np.asarray(px),Y1-np.asarray(py))
sm=ni.median_filter(top,3)
# ---- buildings
V=[];F=[];C=[];W=[]   # roof verts/tris with colour; walls as quads (x0,y0,x1,y1,zb,zt,colour,kind)
nb=0; dropped=0
def zAt(a,x,y): return a[np.clip(np.asarray(y).astype(int),0,N-1),np.clip(np.asarray(x).astype(int),0,N-1)]
roofV=[];roofT=[];roofC=[];walls=[];wallC=[];wallK=[]
CR=np.random.RandomState(5); PL=[(214,196,158),(222,203,150),(205,178,140),(201,160,124),(196,188,172),(212,206,190),(186,148,112),(170,104,78),(226,214,186),(190,176,150)]
# real house outlines from the map; what the map lacks still comes from the scan
_J=json.load(open('/home/claude/kgame/data/export.geojson'))['features']; toPx=lambda cs:[(e_-X0,Y1-n_) for e_,n_ in zip(*game_to_sweref(np.array([(c[0]-LON0)*KX for c in cs]),np.array([(c[1]-LAT0)*KY for c in cs])))]
SKIPB=[('Karlbergs slott',None),('Bonnierhuset',(1062,589))]; GONE=[(1145,518,30),(854,-1625,30),(2392,-848,30),(1758,-1282,25),(1694,-1325,14),(2358,-1304,26),(2366,-1270,20),(-30,955,75)]; items=[]; cover=[] # built by hand in js/places/utsikt.js
for f in _J:
    p_=f['properties']; g_=f['geometry']
    if not p_.get('building') or g_['type'] not in('Polygon','MultiPolygon') or p_.get('location')=='underground' or p_['building'] in('roof','houseboat','construction','bridge'): continue
    for rs_ in ([g_['coordinates']] if g_['type']=='Polygon' else g_['coordinates']):
        p=Polygon(toPx(rs_[0]),[toPx(r) for r in rs_[1:]]).buffer(0)
        for p in (p.geoms if isinstance(p,MultiPolygon) else [p]):
            if p.is_empty or p.area<25: continue
            cx_,cy_=p.centroid.x,p.centroid.y
            if not(4<cx_<N-4 and 4<cy_<N-4) or IM[int(cy_),int(cx_)]: continue
            cover.append(p); x_,y_=sweref_to_game(X0+cx_,Y1-cy_)
            if any(math.hypot(x_-a_,y_-b_)<c_ for a_,b_,c_ in GONE): continue
            if any(p_.get('name')==n_ and (w_ is None or math.hypot(x_-w_[0],y_-w_[1])<60) for n_,w_ in SKIPB): continue
            items.append((p.simplify(.6 if dist[int(cy_),int(cx_)]<450 else 1.5),True))
bld&=~features.rasterize([(p.buffer(2.5),1) for p in cover],(N,N)).astype(bool); bld=ni.binary_opening(bld,iterations=2); lab,k=ni.label(bld); sz=np.bincount(lab.ravel()); bld&=(sz>=60)[lab]; lab,k=ni.label(bld)
for i,sl in enumerate(ni.find_objects(lab)):
    sub=lab[sl]==i+1
    for geom,val in features.shapes(sub.astype('u1'),mask=sub):
        pg=shape(geom).simplify(1.6).buffer(0)
        for p in (pg.geoms if isinstance(pg,MultiPolygon) else [pg]):
            if p.area<40: continue
            q_=np.array(p.exterior.coords)+[sl[1].start,sl[0].start]; items.append((Polygon(q_,[np.array(r.coords)+[sl[1].start,sl[0].start] for r in p.interiors]).buffer(0),False))
print('outlines',len(items),sum(o for _,o in items)); bx=lambda p:(max(0,int(p.bounds[0])-2),max(0,int(p.bounds[1])-2),min(N,int(p.bounds[2])+3),min(N,int(p.bounds[3])+3))
from shapely import affinity
for P_,osm in items:
    if P_.is_empty: continue
    if isinstance(P_,MultiPolygon): P_=max(P_.geoms,key=lambda g:g.area)
    ox,oy,_x1,_y1=bx(P_); sl=np.s_[oy:_y1,ox:_x1]; m0=features.rasterize([(P_.buffer(-.8) if P_.area>60 else P_,1)],(_y1-oy,_x1-ox),transform=__import__('affine').Affine(1,0,ox,0,1,oy)).astype(bool); sub=m0&(h[sl]>2)
    if sub.sum()<max(8,.25*m0.sum()): continue
    if not (visf[sl]&sub).any() and dist[int(P_.centroid.y),int(P_.centroid.x)]>260: dropped+=1; continue
    q=sm[sl]
    if True:
        for p in [affinity.translate(P_,-ox,-oy)]:
            p=orient(p,-1.0)
            far=dist[min(N-1,int(p.centroid.y)+oy),min(N-1,int(p.centroid.x)+ox)]; stepx=5 if far<350 else 9 if far<900 else 14
            pts=[];rings=[]
            inner=p.buffer(-1.2)
            for r in [p.exterior,*p.interiors]:
                co=np.array(r.coords)[:-1]; 
                if len(co)<3: continue
                dens=[]
                for a,b in zip(co,np.roll(co,-1,0)):
                    m=max(1,int(np.hypot(*(b-a))//max(stepx*1.6,10)));  dens+= [a+(b-a)*t/m for t in range(m)]
                dens=np.array(dens); rings.append((len(pts),len(dens))); pts+=list(dens)
            pts=np.array(pts); 
            if len(pts)<3: continue
            # eaves: roof height a little inside the wall
            ez=[]
            for x,y in pts:
                w=q[max(0,int(y)-3):int(y)+4,max(0,int(x)-3):int(x)+4]; mm=sub[max(0,int(y)-3):int(y)+4,max(0,int(x)-3):int(x)+4]; ez.append(np.percentile(w[mm],25) if mm.any() else np.median(q[sub]))
            ez=np.array(ez)
            for qi,(x,y) in enumerate(pts): # an eave never sits far below the roof right behind it, or the whole house turns into a tent
                w=q[max(0,int(y)-8):int(y)+9,max(0,int(x)-8):int(x)+9]; mm=sub[max(0,int(y)-8):int(y)+9,max(0,int(x)-8):int(x)+9]
                if mm.any(): ez[qi]=max(ez[qi],np.percentile(w[mm],60)-3.8)
            x0,y0,x1,y1=p.bounds; gx,gy=np.meshgrid(np.arange(x0+stepx/2,x1,stepx),np.arange(y0+stepx/2,y1,stepx)); gx=gx.ravel();gy=gy.ravel()
            pin=p.buffer(-min(3,stepx*.45)); keep=contains_xy(pin,gx,gy) if len(gx) and not pin.is_empty else np.zeros(len(gx),bool); gx,gy=gx[keep],gy[keep]
            iz=zAt(sm,gx+ox,gy+oy) if len(gx) else np.zeros(0)
            allp=np.vstack([pts,np.c_[gx,gy]]) if len(gx) else pts; az=np.r_[ez,iz]
            try: tri=Delaunay(allp).simplices
            except Exception: continue
            cen=allp[tri].mean(1); tri=tri[contains_xy(p.buffer(.3),cen[:,0],cen[:,1])]
            if not len(tri): continue
            base=len(roofV); gx2,gy2=G(allp[:,0]+ox,allp[:,1]+oy); 
            roofV+=[(a,b,c) for a,b,c in zip(gx2,gy2,az)]
            col=rgb[sl][sub] if p.area>.8*sub.sum() else rgb[sl][features.rasterize([(p,1)],sub.shape).astype(bool)]
            med=np.median(col,0) if len(col) else np.array([90,90,90]); roofC+=[tuple(np.clip(zAt(rgb,allp[j,0]+ox,allp[j,1]+oy)*.35+med*.65,0,255)) for j in range(len(allp))]
            # orient up (game y is north, px y is south)
            a,b,c=allp[tri[:,0]],allp[tri[:,1]],allp[tri[:,2]]; cr=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0]); tri=np.where(cr[:,None]>0,tri[:,::-1],tri); roofT+=(tri+base).tolist()
            wc=PL[CR.randint(len(PL))]; kind=CR.randint(3); mh=np.median(ez)-np.median(zAt(dtm,allp[:,0]+ox,allp[:,1]+oy))
            if mh<6 : kind=0
            if p.area>1500 and mh>24: kind=3; wc=(150,156,160)
            for s0,m in rings:
                for j in range(m):
                    A_,B_=s0+j,s0+(j+1)%m; gA,gB=(zAt(dtm,allp[A_,0]+ox,allp[A_,1]+oy),zAt(dtm,allp[B_,0]+ox,allp[B_,1]+oy)); walls.append((gx2[A_],gy2[A_],gx2[B_],gy2[B_],min(gA,gB)-1,az[A_],az[B_])); wallC.append(wc); wallK.append(kind+(16 if osm else 0))
            nb+=1
print('buildings',nb,'dropped',dropped,'roof tris',len(roofT),'walls',len(walls),time.time()-T)
# ---- trees: canopy tops
can=(h>3.5)&~bld&~features.rasterize([(p.buffer(1.5),1) for p in cover],(N,N)).astype(bool)&~IM&~bridge&~water&(ratio>.5); hs=ni.gaussian_filter(np.where(can,h,0),1.6); trees=[]
near=dist<500
from shapely.geometry import LineString
_dt=[]
for d_ in json.load(open('/home/claude/kreal/site/decks.json')):
    if d_['t']=='tunnel': continue
    _e,_n=game_to_sweref(np.array([q[0] for q in d_['p']]),np.array([q[1] for q in d_['p']])); _dt.append((LineString(np.c_[_e-X0,Y1-_n]).buffer(d_['w']/2+4),1))
_kl=json.load(open('/home/claude/kreal/site/klara.json')); _px=lambda P_:(lambda e:np.c_[e[0]-X0,Y1-e[1]])(game_to_sweref(np.array([q[0] for q in P_],float),np.array([q[1] for q in P_],float)))
KLR=features.rasterize([(LineString(_px(_kl['c'])).buffer(8,cap_style=2),1)],(N,N)).astype(bool); KLT=features.rasterize([(LineString(_px(t)).buffer(3.2,cap_style=2),1) for t in _kl['tr']],(N,N)).astype(bool)
_yard=unary_union([LineString(_px(t)).buffer(16) for t in _kl['tr']]+[LineString(_px(_kl['c'])).buffer(8)]).buffer(-13); KLY=features.rasterize([(q,1) for q in getattr(_yard,'geoms',[_yard])],(N,N)).astype(bool)&~IM
DKM=(features.rasterize(_dt,(N,N))>0)|KLR|KLT|KLY # no crown through a bridge deck
for rad,zone in ((7,near),(11,(~near)&(dist<1300)),(17,dist>=1300)):
    mx=(ni.maximum_filter(hs,size=rad)==hs)&can&zone&visf&(hs>3); rr,cc=np.where(mx&~DKM); gx,gy=G(cc+.5,rr+.5); 
    for a,b,r,c in zip(gx,gy,rr,cc):
        if any(math.hypot(a-x_,b-y_)<c_*1.1 for x_,y_,c_ in GONE[:7]) or (-60<a<75 and 945<b<968) or (abs(a+30)<62 and 690<b<950) or (1605<a<1915 and -1345<b<-1252 and h[r,c]>12): continue
        trees.append((a,b,dtm[r,c],min(30,h[max(0,r-2):r+3,max(0,c-2):c+3].max()),rad))
print('trees',len(trees))
# ---- ground: two rings of grid
grounds=[]
gm=ni.gaussian_filter(dtm,1.5); gm=np.where(water,-2.2,np.maximum(gm,1.6))
# Klarastrandsleden and the railway yard: the ground stays under the road and the tracks drawn by js/places/klarastrand.js
from scipy.spatial import cKDTree
_dn=np.vstack([_px(t) for t in _kl['tr']]+[_px(_kl['c'])]); _dz=np.concatenate([[q[2] for q in t] for t in _kl['tr']]+[[q[2] for q in _kl['c']]]); rr_,cc_=np.where(KLY&~features.rasterize([(p,1) for p in cover],(N,N)).astype(bool)); _,k_=cKDTree(_dn).query(np.c_[cc_+.5,rr_+.5]); gm[rr_,cc_]=np.clip(gm[rr_,cc_],_dz[k_]+.8-.5,_dz[k_]+.8-.3); water[rr_,cc_]=False # no canal showing between the tracks
for P_,b_,lo_ in [(_kl['c'],9,.55)]+[(t,3.4,.35) for t in _kl['tr']]:
    q_=_px(P_); m_=features.rasterize([(LineString(q_).buffer(b_,cap_style=2),1)],(N,N)).astype(bool); rr_,cc_=np.where(m_)
    from scipy.spatial import cKDTree
    den=np.vstack([np.linspace(a,b,5)[:-1] for a,b in zip(q_[:-1],q_[1:])]); zd=np.concatenate([np.linspace(a[2],b[2],5)[:-1] for a,b in zip(P_[:-1],P_[1:])]); _,k_=cKDTree(den).query(np.c_[cc_+.5,rr_+.5]); gm[rr_,cc_]=zd[k_]+.8-lo_
WZ=.8
lawn=(exg>16)
for st_,lo,hi in ((5,0,170),(9,160,300),(22,280,4000)):
    visf=visf|KLY; q=np.arange(0,N,st_); zz=gm[np.ix_(q,q)]; D=dist[np.ix_(q,q)]; vv=visf[np.ix_(q,q)]; w=ni.minimum_filter(water[np.ix_(q,q)],3)
    use=(D>=max(2,lo-12))&(D<hi)&~w; used=ni.maximum_filter(use,2,origin=-1)
    cell=(use[:-1,:-1]&use[1:,:-1]&use[:-1,1:]&use[1:,1:])&(ni.binary_dilation(vv,iterations=2)[:-1,:-1]); ids=-np.ones(zz.shape,int); need=np.zeros_like(use); need[:-1,:-1]|=cell;need[1:,:-1]|=cell;need[:-1,1:]|=cell;need[1:,1:]|=cell
    r,c=np.where(need); ids[r,c]=np.arange(len(r)); gx,gy=G(q[c],q[r]); z_=zz[r,c]-(0 if st_==5 else .25 if st_==9 else .8)
    colr=ni.uniform_filter(rgb,(st_,st_,0))[np.ix_(q,q)][r,c]; a,b=np.where(cell); t=np.r_[np.c_[ids[a,b],ids[a+1,b],ids[a,b+1]],np.c_[ids[a,b+1],ids[a+1,b],ids[a+1,b+1]]]
    grounds.append((np.c_[gx,gy,z_],colr,t)); print('ground',st_,len(r),len(t))
# ---- bridges
from shapely.geometry import LineString
_dk=[]
for d_ in json.load(open('/home/claude/kreal/site/decks.json')):
    _e,_n=game_to_sweref(np.array([q[0] for q in d_['p']]),np.array([q[1] for q in d_['p']])); _dk.append((LineString(np.c_[_e-X0,Y1-_n]).buffer(d_['w']/2+5),1))
bd=bridge&~IM&~features.rasterize(_dk,(N,N)).astype(bool); bd=ni.binary_opening(bd,iterations=2); bl,k=ni.label(ni.binary_closing(bd,iterations=2)); decks=[]
bs=np.bincount(bl.ravel())
for i,sl in enumerate(ni.find_objects(bl)):
    if bs[i+1]<150 or not (visf[sl]&(bl[sl]==i+1)).any(): continue
    decks.append((i+1,sl))
bV=[];bT=[];brs=ni.maximum_filter(br,5); brs=np.where(brs<-900,np.nan,brs)
wv=np.isfinite(brs)&(ni.minimum_filter(np.where(br<-900,-1.,1.),3)>0)
_num=ni.gaussian_filter(np.where(wv,np.nan_to_num(ni.median_filter(np.where(br<-900,0,br),5)),0),9);_den=ni.gaussian_filter(wv.astype('f4'),9);BSM=np.where(_den>1e-4,_num/np.maximum(_den,1e-4),np.nan)
for i,sl in decks:
    sub=bl[sl]==i; oy,ox=sl[0].start,sl[1].start
    for geom,val in features.shapes(sub.astype('u1'),mask=sub):
        p=shape(geom).buffer(3).buffer(-6).buffer(3).simplify(2.2).buffer(0)
        for p in (p.geoms if isinstance(p,MultiPolygon) else [p]):
            if p.area<120: continue
            ring=np.array(p.exterior.coords)[:-1]; dens=[]
            for a,b in zip(ring,np.roll(ring,-1,0)):
                m=max(1,int(np.hypot(*(b-a))//12)); dens+=[a+(b-a)*t/m for t in range(m)]
            for r in p.interiors: dens+=list(np.array(r.coords)[:-1])
            dens=np.array(dens); 
            if len(dens)<3: continue
            def zz_(x,y):
                w=BSM[max(0,int(y)+oy-4):int(y)+oy+5,max(0,int(x)+ox-4):int(x)+ox+5]; return np.nanmean(w) if np.isfinite(w).any() else np.nan
            zs=np.array([zz_(x,y) for x,y in dens]); zs=np.where(np.isnan(zs),np.nanmedian(zs),zs); tri=Delaunay(dens).simplices; cen=dens[tri].mean(1); tri=tri[contains_xy(p.buffer(.2),cen[:,0],cen[:,1])]
            a,b,c=dens[tri[:,0]],dens[tri[:,1]],dens[tri[:,2]]; cr=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0]); tri=np.where(cr[:,None]>0,tri[:,::-1],tri)
            base=len(bV); gx,gy=G(dens[:,0]+ox,dens[:,1]+oy); bV+=list(zip(gx,gy,zs)); bT+=(tri+base).tolist(); bV+=list(zip(gx,gy,zs-1.8)); bT+=(tri[:,::-1]+base+len(dens)).tolist(); m=len(ring) and sum(max(1,int(np.hypot(*(b-a))//12)) for a,b in zip(ring,np.roll(ring,-1,0)))
            for j in range(m): a,b=base+j,base+(j+1)%m; bT+=[[a,b,b+len(dens)],[a,b+len(dens),a+len(dens)]]
pil=[]
dd=ni.distance_transform_edt(bl>0)
pk=(ni.maximum_filter(dd,9)==dd)&(dd>3)&(bl>0)
rr,cc=np.where(pk); keep=[]
for r,c in sorted(zip(rr,cc)):
    if all((r-a)**2+(c-b)**2>38**2 for a,b in keep): keep.append((r,c))
for r,c in keep:
    if not np.isfinite(BSM[r,c]) or not visf[r,c]: continue
    gx,gy=G(c+.5,r+.5); g0=dtm[r,c] if not water[r,c] else -1.5
    if BSM[r,c]-g0>5: pil.append((float(gx),float(gy),float(g0-1-WZ),float(BSM[r,c]-1.5-WZ),float(min(dd[r,c],8))))
print('bridge tris',len(bT),'pillars',len(pil))
edge=[]
for side in 'WES':
    for k in range(20,N-20,20):
        r,c={'W':(k,4),'E':(k,N-5),'S':(N-5,k)}[side]
        if water[r,c]:
            for d in (90,150,230,330,460,620):
                for j in range(3):
                    a,b=CR.rand()*22-11,CR.rand()*50-25; rr_,cc_={'W':(r+a,-d+b),'E':(r+a,N+d+b),'S':(N+d+b,c+a)}[side]; gx,gy=G(cc_,rr_); hh=2+34*(1-math.exp(-(d-70)/170))*(.55+.45*math.sin(k*.011+1.3)*math.cos(k*.0043)); edge.append((float(gx),float(gy),hh,d))
trees+=[(x,y,h_+WZ,9+CR.rand()*8,20) for x,y,h_,d in edge]
print('edge trees',len(edge))
RD=[]
CW={'motorway':11,'trunk':10,'primary':12,'secondary':11,'tertiary':10,'residential':8,'unclassified':7,'living_street':6,'service':4.5,'motorway_link':6,'trunk_link':6,'primary_link':6,'secondary_link':6}
for f in _J:
    p_=f['properties']; g_=f['geometry']
    if g_['type']!='LineString' or p_.get('tunnel') not in(None,'no') or p_.get('bridge') not in(None,'no'): continue
    hw=p_.get('highway'); rw=p_.get('railway')
    if p_.get('name')=='Klarastrandsleden' and hw=='trunk': continue
    if hw not in CW and rw not in('rail','light_rail','subway'): continue
    q=np.array(toPx(g_['coordinates'])); s_=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]
    if s_[-1]<6: continue
    t=np.linspace(0,s_[-1],max(2,int(s_[-1]/7)+1)); X=np.interp(t,s_,q[:,0]); Y=np.interp(t,s_,q[:,1]); ok=(X>2)&(X<N-3)&(Y>2)&(Y<N-3)
    if not ok.all(): continue
    d_=dist[Y.astype(int),X.astype(int)]
    if d_.min()>620 or IM[int(Y[len(Y)//2]),int(X[len(X)//2])]: continue
    if not ni.maximum_filter(visf[max(0,int(Y.min())-20):int(Y.max())+20,max(0,int(X.min())-20):int(X.max())+20],1).any(): continue
    gx,gy=G(X,Y); zr=ni.map_coordinates(np.where(water,.8,dtm),[Y,X],order=1); zr=ni.gaussian_filter1d(zr,1.5,mode='nearest'); w_=CW[hw] if hw else 3.0
    try: w_=max(w_,float(p_.get('lanes') or 0)*3.2) if hw else w_
    except Exception: pass
    RD.append([1 if rw else 0,round(float(w_),1)]+[round(float(v),1) for tpl in zip(gx,gy,zr-WZ) for v in tpl])
print('streets and tracks',len(RD),sum(len(r) for r in RD))
b64=lambda a,t:base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
WL=.89
def pos(v): v=np.asarray(v,'f8').copy(); v[:,2]-=0; return b64(np.round(v*10),'<i2')
rv=np.asarray(roofV);rv[:,2]-=WZ;roofV=rv; wl=np.asarray(walls);wl[:,4:]-=WZ;walls=wl; tr=np.asarray(trees);tr[:,2]-=WZ;trees=tr; bv=np.asarray(bV);bv[:,2]-=WZ;bV=bv; [a.__setitem__((slice(None),2),a[:,2]-WZ) for a,_,_ in grounds]
out={'roof':{'p':b64(np.round(np.asarray(roofV)*10),'<i4' ) if False else b64(np.round(np.asarray(roofV)*8),'<i2'),'c':b64(np.asarray(roofC),'u1'),'t':b64(roofT,'<u4')},
 'wall':{'q':b64(np.round(np.asarray(walls)*8),'<i2'),'c':b64(wallC,'u1'),'k':b64(wallK,'u1')},
 'tree':b64(np.round(np.asarray(trees)*8),'<i2'),
 'ground':[{'p':b64(np.round(a*8),'<i2'),'c':b64(c,'u1'),'t':b64(t,'<u4')} for a,c,t in grounds],
 'bridge':{'p':b64(np.round(np.asarray(bV)*8),'<i2'),'t':b64(bT,'<u4')},'s':8,'pil':[[round(v,1) for v in p] for p in pil],'road':RD,'edge':[[round(v,1) for v in e] for e in edge[::3]]}
json.dump(out,open('/home/claude/kreal/site/far.json','w')); import os; print('MB',os.path.getsize('/home/claude/kreal/site/far.json')/1e6,time.time()-T)
