"""Kungsholms strand west of S:t Eriksbron (grass bank with willows, gravel walk, marina), the houses at 143-155 split up, and the piers of Hornsbergs strandpark. Read off aerial photos and Street View.
s = metres east along REF, o = metres to the north. Used by gatuplan.py, prep_kerb.py, prep_fine.py and prep_gmask.py."""
import math,random,json,numpy as np
from shapely.geometry import LineString,Point,Polygon; from shapely.prepared import prep
REF=[(-90,709),(-24,721.8),(80.5,700.4),(154,672.8),(572,528)]; L0=LineString(REF)
S_=[60,80,100,120,140,160,180,200,220,240,260,280,300,320,340,360,380,400,420,440,460,480,500,520,540,560,580,600,620,640,660,680,694]
K_=[4.4,6.9,8.3,8.3,8.4,6.4,5.5,5.6,5.6,5.6,4.7,4.1,3.6,2.9,2.1,1.3,.5,0,0,0,0,0,.5,.9,1.3,1.8,2.2,2.7,3.1,3.6,4.0,4.5,4.8]
B_=[12.2,14,16.6,17.3,16.6,14.3,12.3,12.5,10.9,11.1,11.4,11.5,13.7,10.6,10.3,13.4,14.8,12.6,7.8,7.1,7.2,7.5,7.7,8.0,8.3,8.6,8.9,9.2,9.5,10,11.2,12.4,13.2]
K=lambda s:float(np.interp(s,S_,K_)); B=lambda s:min(float(np.interp(s,S_,B_)),K(s)+9.5)
S0,S1=84,686
def at(s,o): a,b=L0.interpolate(max(0,s-4)),L0.interpolate(min(L0.length,s+4)); L=math.hypot(b.x-a.x,b.y-a.y); c=L0.interpolate(s); return (c.x-(b.y-a.y)/L*o,c.y+(b.x-a.x)/L*o)
wall=lambda s:float(np.interp(s,[S0,S0+12,655,S1],[1.2,1.35,1.4,2.05])) # height of the gravel walk
walk=lambda s:B(s)-2.75
def zone(d0=.3,d1=1.2): q=[at(s,K(s)+d0) for s in np.arange(S0,S1+.1,3)]+[at(s,B(s)+d1) for s in np.arange(S0,S1+.1,3)[::-1]]; return Polygon(q).buffer(0)
def level(h,x0,y0):
    n=0; hs=np.array([h[int(round(at(s,K(s)-1.5)[1]-y0)),int(round(at(s,K(s)-1.5)[0]-x0))] for s in np.arange(S0,S1,1.)]); k=np.hanning(15); k/=k.sum(); hs=np.convolve(np.pad(hs,7,'edge'),k,'valid'); done={}
    for s in np.arange(S0,S1,.5):
        r=float(np.interp(s,np.arange(S0,S1,1.),hs)); w=wall(s); a=K(s)+.7; b=max(a+2.2,B(s)-4.2); e=min(1,(s-S0)/8,(S1-s)/5)
        for o in np.arange(K(s)-.2,B(s)+3.5,.5):
            t=min(1,max(0,(o-a)/(b-a))); v=r+(min(r,w)-r)*t*t*(3-2*t) if o<B(s)-.6 else min(r,w)-min(.4,(o-B(s)+.6)*.3); x,y=at(s,o); j,i=int(round(y-y0)),int(round(x-x0)); h[j,i]=h[j,i]*(1-e)+v*e if (j,i) not in done else h[j,i]; done[(j,i)]=1
    for s in np.arange(533,668,.5): # the pavement in front of the houses lies level with the street
        r=float(np.interp(s,np.arange(S0,S1,1.),hs)); e=min(1,(s-533)/6,(668-s)/6)
        for o in np.arange(-13,-3.9,.5):
            x,y=at(s,o); j,i=int(round(y-y0)),int(round(x-x0))
            if (j,i) not in done: h[j,i]=h[j,i]*(1-e)+min(h[j,i],r+.05)*e; done[(j,i)]=1
    print('strand levelled',len(done))
# pontoons: axis, gangway to the land, spacing
PONT=[([(-221.7,777.3),(-135,757.3),(-41.7,756)],[(-135,757.3),(-135,737)]),([(23.3,758.3),(230,690)],[(93.3,735),(87.3,712)]),([(155,778),(393,678)],[(296.7,721.7),(301,736)]),([(262,665.5),(331,646)],[(262,665.5),(255.5,652)]),([(349,634),(505,583.5)],[(367,628),(361.5,611)])]
def plan(D,pl,line):
    Z=zone(); inz=prep(Z.buffer(.2)); D['areas']=[a for a in D['areas'] if not a.get('strand')]
    D['areas'].append({'p':[int(round(v*10)) for q in Z.exterior.coords[:-1] for v in q],'o':[],'c':'park','hp':1,'strand':1})
    # the willows in their row on the bank
    t,z=D['trees'],D['tsz']; T,Q=[],[]; n0=len(t)//2
    for i in range(0,len(t),2):
        if inz.contains(Point(t[i]/10,t[i+1]/10)): continue
        T+=t[i:i+2]; Q+=(z[i:i+2] if i+1<len(z) else [100,50])
    R=random.Random(7); pil=[]
    s=S0+6
    while s<S1-8:
        a=K(s)+max(1.5,min(2.6,(B(s)-4.4-K(s))*.6)); x,y=at(s,a+R.uniform(-.25,.25)); pil.append([round(x,1),round(y,1)]); T+=[int(round(x*10)),int(round(y*10))]; Q+=[R.randint(100,135),R.randint(52,66)]; s+=R.choice((9.5,10.5,11.5,13))
    D['trees'],D['tsz']=T,Q; D['pil']=pil; print('strand trees',n0,'->',len(T)//2,'willows',len(pil))
    if D.get('xtrees'): D['xtrees']=[q for q in D['xtrees'] if not inz.contains(Point(q[0],q[1]))]
    # the walk by the water
    W=[at(s,walk(s)) for s in np.arange(S0,S1,7)]+[(578.5,534.6)]
    for r in D['roads']:
        if r['k']==1 and len(r['p'])>40:
            p=[(r['p'][i]/10,r['p'][i+1]/10) for i in range(0,len(r['p']),2)]; ins=[i for i,q in enumerate(p) if inz.contains(Point(q))]
            l=LineString(p)
            if l.intersection(Z).length<120: continue
            a=min(range(len(p)),key=lambda i:math.dist(p[i],W[0])+(0 if p[i][0]<W[0][0] else 50)); b=min(range(len(p)),key=lambda i:math.dist(p[i],W[-1])+(0 if p[i][0]>W[-1][0]-1 else 50))
            p=(p[:a+1]+W+p[b:]) if a<b else (p[:b+1]+W[::-1]+p[a:]); r['p']=[int(round(v*10)) for q in p for v in q]; r['w']=2.6; print('walk laid',len(W),a,b)
    for k,q in (('lamps',1),('benches',10),('bikes',1)):
        O=[]
        for e in D[k]:
            x,y=e[0]/q,e[1]/q
            if inz.contains(Point(x,y)):
                if k=='bikes': continue
                s=L0.project(Point(x,y)); o=walk(s)-1.9 if k=='benches' else K(s)+.9; x,y=at(s,o); e=[round(x*q,1) if q==1 else int(x*q),round(y*q,1) if q==1 else int(y*q),*e[2:]]
            O.append(e)
        D[k]=O
    # the red cycle lane along the kerb
    pl['red']=[[1.35]+[round(v,2) for s in np.arange(a,b,3) for v in at(s,K(s)-.85)] for a,b in ((150,640),)]
    # the marina
    bo=[b for b in D['boats'] if len(b)<5]; R=random.Random(11); C=[]
    for ax,g in PONT:
        l=LineString(ax); far=1
        s=2.5
        while s<l.length-1:
            a,b=l.interpolate(max(0,s-1)),l.interpolate(min(l.length,s+1)); u=math.hypot(b.x-a.x,b.y-a.y); ux,uy=(b.x-a.x)/u,(b.y-a.y)/u; c=l.interpolate(s)
            for sd in (1,-1):
                nx,ny=-uy*sd,ux*sd
                if R.random()<.2: continue
                k=0 if R.random()<.5 else 4; L=9 if k==0 else 7.4; x,y=c.x+nx*(L/2+1.5),c.y+ny*(L/2+1.5)
                if LineString(g).distance(Point(x,y))<4.2: continue
                h=math.atan2(nx,ny)+R.uniform(-.05,.05)+(math.pi if R.random()<.25 else 0); C.append([round(x,1),round(y,1),round(h,3),k,1])
            s+=4.0
    D['boats']=bo+C; D['pont']=[[[round(v,1) for q in ax for v in q],[round(v,1) for q in g for v in q]] for ax,g in PONT]; print('marina boats',len(C))
def houses(D,bld):
    """The block 143-155 was one grey lump in the map data; it is four point blocks up the slope, a long yellow house on the street with a low terrace wing, and the old factory at 135."""
    D['buildings']=[b for b in D['buildings'] if not (abs(b['p'][0]-4102)<3 and abs(b['p'][1]-5723)<3)]
    Y=dict(pl=1,pc='#e3d2a6',bal=1,bt='concrete',bw='some',bc='#e9e2d0',bstreet=1,st=0,rs='flat')
    D['buildings']+=[
     bld([(347.8,593.4),(343,579),(366.6,571.2),(371.4,585.5)],29.5,3.4,8,'#bd8c70',s=701,**{**Y,'pl':2,'pc':'#cfcbbf','bc':'#d9d7d0'}),
     bld([(368.4,576),(362,561.1),(386.2,553.4),(390.8,569)],33,5.5,8,'#e2cdb4',s=702,**{**Y,'pc':'#c9b39a'}),
     bld([(387.4,558.1),(381.7,543.2),(405.5,535.6),(410.3,551)],34.5,7,8,'#d9c3a6',s=703,**{**Y,'pc':'#c9b39a'}),
     bld([(406.9,540.1),(400.7,525.5),(425,517.6),(430,532.8)],36,8.5,8,'#d3b691',s=704,**{**Y,'pc':'#c9b39a'}),
     bld([(426.2,520.8),(420.2,507.9),(449,498.8),(454.2,510.6)],33,9.5,7,'#dcc7a4',s=705,**Y),
     bld([(443,501.4),(439.2,491.2),(463.6,483.1),(467.7,495.5)],33,10.5,7,'#d9c09a',s=706,**Y),
     bld([(439.5,562.9),(434.6,548.7),(519.2,521),(523.8,535.8)],27.8,2.1,8,'#f0e2b8',s=707,**Y),
     bld([(410.2,572.3),(408.7,567.7),(434.8,549.4),(439.4,562.8)],7.2,2.1,1,'#f0e2b8',s=708,**{**Y,'bal':0,'pl':0}),
     bld([(523.9,535.8),(519.2,521),(526.4,514.8),(533.7,516.2),(522.6,482.3),(499.7,489.4),(503.2,499.8),(472.2,509.6),(467.7,495.5),(463.6,483.1),(459.8,471),(527.4,450.4),(549.5,518.1),(550,527.4)],24.5,2.1,5,'#dcc79a',s=709,st=0,pl=1,pc='#7d7468',up='townB',rs='flat',pil={'c':'#e6e2d6','w':1.0,'d':.55,'e':1,'b':'#5c5650'})]
# Hornsbergs strandpark: base on land, centre of the round end, both in metres
PIERS=[((-949,895),(-970,910.3)),((-920,916.5),(-935,937.2)),((-875.1,916.5),(-873.8,943.5))]
def decks(path='/home/claude/kreal/site/decks.json'):
    d=[q for q in json.load(open(path)) if q['t']!='pont']
    for n,((a,b),sh) in enumerate(zip(PIERS,(3.5,3.5,4.6))):
        L=math.dist(a,b); u=((b[0]-a[0])/L,(b[1]-a[1])/L); P=lambda l,z:[round(a[0]+u[0]*(l-2),2),round(a[1]+u[1]*(l-2),2),z]; c=L+2; r=3.7
        d.append({'n':f'Hornsbergs brygga {n+1}','t':'pont','k':1,'w':2*r,'shut':[0,1],'sea':sh-1.0,'hw':[11,r,round(c,2)],'p':[P(0,1.2),P(sh-1,1.12),P(11,.52),P(c+r,.52)]})
    json.dump(d,open(path,'w'),separators=(',',':'),ensure_ascii=False); print('decks',len(d))
if __name__=='__main__': decks()
