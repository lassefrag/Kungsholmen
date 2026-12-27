"""Klarastrandsleden and the railway yard north of the canal, from OSM lines and the laser scan -> site/klara.json (drawn by js/places/klarastrand.js)."""
import sys,json,numpy as np; sys.path.insert(0,'/home/claude/kgame/lm')
from geo import *; import geo
from scipy.ndimage import gaussian_filter1d as gf, gaussian_filter, median_filter
from shapely.geometry import shape,Point,Polygon; from shapely.ops import unary_union; from shapely import contains_xy
g=json.load(open('/home/claude/kgame/data/export.geojson')); W=lambda c:np.c_[(np.array(c)[:,0]-geo.LON0)*geo.KX,(np.array(c)[:,1]-geo.LAT0)*geo.KY]
D=[]; B=[]
for f in g['features']:
    p=f['properties']; t=f['geometry']
    if p.get('name')=='Klarastrandsleden' and p.get('highway')=='trunk':
        q=W(t['coordinates'])
        for a,b in zip(q[:-1],q[1:]): n=max(1,int(np.hypot(*(b-a))/1.5)); D+=[a+(b-a)*k/n for k in range(n)]
    if p.get('building') and t['type']=='Polygon': B.append(Polygon(W(t['coordinates'][0])).buffer(1.5))
D=np.array(D); key=np.array([(174,1150),(171,1080),(203,941),(230,873),(318,764),(422,712),(487,680),(640,628),(740,585),(870,528),(1000,478),(1130,440),(1265,398),(1379,361),(1470,310),(1551,240),(1600,130),(1636,34)],float)
s=np.r_[0,np.cumsum(np.hypot(*np.diff(key,axis=0).T))]; S=[]
for d in D:
    best=(1e9,0)
    for i in range(len(key)-1):
        a,b=key[i],key[i+1]; e=b-a; u=np.clip(np.dot(d-a,e)/np.dot(e,e),0,1); q=np.hypot(*(d-a-e*u)); 
        if q<best[0]: best=(q,s[i]+u*np.hypot(*e))
    S.append(best[1] if best[0]<45 else -1)
S=np.array(S); c=[]
for t in np.arange(6,s[-1]-4,8):
    m=np.abs(S-t)<7
    if m.any(): c.append(D[m].mean(0))
c=np.array(c); c=np.c_[gf(c[:,0],1.2,mode='nearest'),gf(c[:,1],1.2,mode='nearest')]
dt=R['dtm']; Z=lambda x,y:sample(dt,np.asarray(x),np.asarray(y))-WATER
d=np.gradient(c,axis=0); d/=np.hypot(d[:,0],d[:,1])[:,None]; n=np.c_[-d[:,1],d[:,0]]
z=np.median([Z(c[:,0]+n[:,0]*o,c[:,1]+n[:,1]*o) for o in(-3,-1.5,0,1.5,3)],0); z=gf(np.maximum(median_filter(z,5),1.25),2,mode='nearest')
L=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; print('road',len(c),round(L[-1]),'m z',z.min().round(2),z.max().round(2)); BU=unary_union(B)
tr=[]
for o in np.arange(14,86,4.7):
    x,y=c[:,0]+n[:,0]*o,c[:,1]+n[:,1]*o; zz=median_filter(Z(x,y),3); cr=np.abs(Z(x+n[:,0]*2,y+n[:,1]*2)-Z(x-n[:,0]*2,y-n[:,1]*2)); ok=(zz>1.2)&(zz<9.8)&(cr<.5)&~contains_xy(BU,x,y); ok&=np.abs(np.gradient(zz))<.5
    i=0
    while i<len(ok):
        if not ok[i]: i+=1; continue
        j=i; gap=0; k=i
        while k<len(ok) and gap<5:
            if ok[k]: j=k; gap=0
            else: gap+=1
            k+=1
        if L[j]-L[i]>110:
            zz_=np.interp(np.arange(i,j+1),[q for q in range(i,j+1) if ok[q]],[zz[q] for q in range(i,j+1) if ok[q]]); zz_=gf(zz_,3,mode='nearest'); tr.append([[round(float(v),2) for v in p] for p in zip(x[i:j+1],y[i:j+1],zz_)])
        i=k
print('tracks',len(tr),round(sum(8*len(t) for t in tr)),'m')
json.dump({'c':[[round(float(v),2) for v in p] for p in np.c_[c,z]],'tr':tr},open('/home/claude/kreal/site/klara.json','w'),separators=(',',':'))
