"""12 shop rooms: 10.5 x 3.06 x 6.0 m. usage: shops.py idx,idx.. scale spp outdir"""
import sys;sys.path.insert(0,'/home/claude/rooms')
from props import *
import time
W,H,D=10.5,3.06,6.0;w=W/2
def fillfold(cols):
    def f(s,i,a,b,y,z,h,d):
        n=max(1,int((b-a)/.32));q=(b-a)/n
        for k in range(n):folded(s,a+q*(k+.5),y+d*.5,z,s.rng.randint(3,max(3,min(7,int(h*.75/.033)))),s.pick(cols),w=min(.27,q-.03),d=d*.85)
    return f
def fillshoes(cols):
    def f(s,i,a,b,y,z,h,d):
        n=max(1,int((b-a)/.3));q=(b-a)/n
        for k in range(n):shoes(s,a+q*(k+.5),y+d*.5,z,s.pick(cols),kind='boot' if h>.3 and s.rng.random()<.4 else 'shoe',rz=s.u(-.1,.1))
    return f
def fillbags(cols):
    def f(s,i,a,b,y,z,h,d):
        n=max(1,int((b-a)/.42));q=(b-a)/n
        for k in range(n):bag(s,a+q*(k+.5),y+d*.5,z,s.pick(cols),w=.28,h=min(.24,h*.6),rz=s.u(-.2,.2))
    return f
def fillvase(s,i,a,b,y,z,h,d):
    x=a+.1
    while x<b-.08:
        k=s.rng.random();
        if k<.7:vase(s,x,y+d*.5,z,min(h*.85,s.u(.14,.34)));x+=s.u(.17,.26)
        elif k<.85:stackbooks(s,x+.05,y+d*.5,z,3);x+=.3
        else:bowl(s,x+.03,y+d*.5,z);x+=.3
def fillplants(s,i,a,b,y,z,h,d):
    x=a+.1
    while x<b-.08:plant(s,s.pick('fern','herb','succulent','pelargonium','orchid','herb'),x,y+d*.5,z,min(1,h/.42));x+=s.u(.2,.28)
def fillbooks(cols=None):
    def f(s,i,a,b,y,z,h,d):
        if s.rng.random()<.22: # face-out
            x=a+.1
            while x<b-.08:s.box('matte',x,y+d*.35,z,.15,.03,min(.23,h*.85),s.pick(BOOKS),m=Rx(-.15));s.box('matte',x,y+d*.35-.03+.0,z+.12,.1,.004,.03,'#efe9dc',m=Rx(-.15));x+=.18
        else:books(s,a,b,y+.02,z,min(.3,h*.97),d-.03,cols=cols)
    return f
def bowl(s,x,y,z,r=.12,col=None):s.lathe('ceramic',x,y,z,[(0,0),(r*.4,0),(r,r*.6),(r*.96,r*.6),(r*.35,r*.12),(0,r*.1)],col or s.pick('#e9e4da','#53727d','#b5653f','#2f3437'),22)
def side(s,sg,y,fn):
    """run fn in a frame where local wall plane is y=0, facing -y, local x along the side wall. sg -1 left, +1 right"""
    with s.at(sg*w,y,0,-pi/2 if sg>0 else pi/2):fn()
def daylight(s,k=1.0):
    s.light('AREA',0,-.05,H/2,160*k,(.86,.93,1),W*.98,H*.95,rot=(pi/2,0,0),g='day');s.world((.8,.88,1),.35)
def pipes(s,ys=(1.9,4.4),z=2.86,col='#c9cacb'):
    for y in ys:s.rod('brushed',(-w,y,z),(w,y,z),.1,col,20)
    for y in ys:
        for i in range(7):x=-w+.7+i*1.5;s.tube('brushed',np.stack([np.full(24,x),y+.104*np.cos(np.linspace(0,2*pi,25)[:-1]),z+.104*np.sin(np.linspace(0,2*pi,25)[:-1])],1),.008,col,5,True)
def beams(s,n=7,col='#7a5638'):
    for i in range(n):s.box('wood',0,(i+.5)*D/n,H-.16,W,.14,.16,s.jit(col,.01,.05),b=.012)
def coffee_customer(s,x,y,nm,rz=0,clip='sit',t=.3,tint=None):s.person(nm,x,y,0,rz,clip,t,tint=tint)
def set2(s,x,y,kind='bent',col='#8a5a36',tc='#a37348',r=.35,rz=0,people=(),top='wood',bc=BLACKM):
    with s.at(x,y,0,rz):
        rtable(s,0,0,r,col=tc,mat=top,bc=bc);chair(s,-.62,0,-pi/2+0,kind,col) if 0 else None
        for q in(-1,1):
            chair(s,q*.62,.02,-q*pi/2+pi if 0 else (pi/2 if q<0 else -pi/2),kind,col)
        for q,nm,t in people:s.person(nm,q*.6,.0,-.015,(pi/2 if q<0 else -pi/2),'sit',t);cup(s,q*.15,s.u(-.08,.08),.74)
        if not people:
            s.rng.random()<.6 and cup(s,.1,.05,.74)
# NOTE person rz: rz=0 faces -y; +pi/2 faces +x
def cafe(s):
    shell(s,W,H,D,'#e9e2d3',left='#e9e2d3',right='#ffffff',back='#5b6f60',ceil='#efeae0',matr='brick',doors=[(4.1,.85,2.1,'open')],cornice=.0)
    s.P['brick']=[(V,F,np.tile(srgb('#94614c'),(len(V),1)),L,U,sm) for V,F,C,L,U,sm in s.P['brick']]
    planks(s,-w,w,0,D,'#a37a50',.16,2.2);beams(s,6,'#6b4a30')
    walltiles(s,-w+.02,3.5,.0,1.0,D-.0,'#eae6db');walltiles(s,-3.6,2.9,1.0,1.55,D,'#f0ece2')
    counter(s,-.6,4.55,5.2,.7,1.02,col='#3f5a4c',top='#b07c4c');vitrine(s,2.75,4.5,1.4,1.3,.7,col='#3f5a4c')
    counter(s,-.6,5.7,6.0,.5,.9,col='#6b4a30',mat='wood',top='#d6d1c6',topm='marble',panels=False)
    espresso(s,-1.7,4.6,1.02,rz=pi);grinder(s,-1.05,4.6,1.02);grinder(s,-.8,4.6,1.02);register(s,.9,4.5,1.02,pi)
    for i in range(5):s.lathe('glass',-.4+i*.2,4.5,1.02,[(0,0),(.07,0),(.07,.2),(.05,.22)],n=16);[s.soft('matte',-.4+i*.2+s.u(-.03,.03),4.5+s.u(-.03,.03),1.03+k*.035,.06,.06,.035,.015,s.pick('#c98a45','#7a4a26','#e0b070'),n=3) for k in range(4)]
    s.lathe('metal',1.45,4.55,1.02,[(0,0),(.06,0),(.02,.03),(.02,.1),(.17,.11),(.17,.12)],BRASS,24);pastry(s,1.45,4.55,1.14,3,.26,.2,kinds=0)
    for z in(1.62,2.05):
        s.box('wood',-1.0,5.86,z,4.4,.26,.035,'#a37348',b=.006);x=-3.1
        while x<1.1:
            k=s.rng.randint(0,4)
            if k<2:cup(s,x,5.84,z+.035,s.pick('#e9e4da','#c98a6a','#7f9680','#3f5058'),False,False,1.25);x+=.12
            elif k==2:bottle(s,x,5.84,z+.035,.27,s.pick('#5a3416','#2c4a2a','#c9a24b'));x+=.1
            elif k==3:s.cyl('lacq',x+.03,5.84,z+.035,.055,.18,s.pick('#2b2b2e','#c9b48f','#a5402f'),16);x+=.15
            else:s.lathe('glass',x,5.84,z+.035,[(0,0),(.05,0),(.05,.14),(.03,.16)],n=12);s.cyl('matte',x,5.84,z+.04,.045,.1,'#4a2a18',10);x+=.13
    pic(s,0,2.35,D-.01,1.62,.62,.95,'#8a5a36',0.001,path=art.menu('KAFFE',1,256,384));pic(s,0,-4.1,D-.01,1.3,.9,1.2,'#8a5a36',0.001,path=art.menu('FIKA',2,256,340))
    s.person('Female_Adult_13',-.1,5.2,0,.15,'talk',.35,tint='#2f3b36');s.person('Male_Adult_08',.55,3.95,0,pi+.3,'idle',.4);s.person('Female_Adult_04',1.35,3.75,0,pi-.35,'idle2',.6)
    set2(s,-3.6,2.3,people=[(-1,'Male_Adult_13',.3),(1,'Female_Adult_05',.6)]);set2(s,-1.4,2.0,rz=.3);set2(s,3.7,1.9,rz=-.15,people=[(1,'Female_Adult_09',.2)]);set2(s,1.2,2.2,rz=.5);set2(s,-4.0,3.7,rz=.1)
    def bench():
        s.box('wood',0,-.24,.4,3.6,.48,.06,'#7a5236',b=.01);s.box('wood',0,-.24,0,3.5,.42,.4,'#6b4a30',b=.01);[s.soft('fabric',-1.4+i*.7,-.05,.48,.5,.14,.42,.05,s.pick('#b5653f','#d8c9a8','#4b6b62'),puff=.7,n=7,m=Rx(-.2)) for i in range(5)]
        for i in range(4):pic(s,i+11,-1.3+i*.85,-.0,1.45,.55,.75,s.pick('#2a2320','#a37348'))
    side(s,1,3.2,bench)
    def lw():
        for i in range(3):pic(s,i+3,-1.2+i*1.1,0,1.35,.7,.95,'#2a2320')
    side(s,-1,3.2,lw);plant(s,'ficus',-4.75,5.2,0,1.25);plant(s,'monstera',4.7,5.5,0,1.2)
    for z in(2.05,):
        for x in(-3.0,-1.5,1.0):plant(s,'pothos',x+.2,5.82,z+.035,.75)
    for x in(-2.4,-1.2,0,1.2):pendant(s,x,4.4,H-.16,.75,'dome','#2d4a3e',.17,60)
    for x,y in((-3.6,2.3),(-1.4,2.0),(1.2,2.2),(3.7,1.9),(-4,3.7)):pendant(s,x,y,H-.16,.95,'globe',r=.13,power=38)
    spotrail(s,-4.6,4.6,3.2,H-.14,8,45,tgt=lambda x:(x*1.02,5.9,1.7))
def restaurant(s):
    shell(s,W,H,D,'#5a2f2b',left='#e4d8c2',right='#e4d8c2',back='#3e4d46',ceil='#e9e2d3',cornice=.16,rail=1.05,railc='#3a271c',skc='#3a271c',doors=[(3.9,.9,2.1,'open')])
    herring(s,-w,w,0,D,'#8a5c38',.11,.55)
    def wains():
        n=11
        for i in range(n):s.box('wood',-2.75+i*.55,-.01,.14,.5,.022,.86,'#5a3a26',b=.006)
    side(s,-1,3,wains);side(s,1,3,wains)
    with s.at(-.9,D):
        for i in range(14):s.box('wood',-4.1+i*.55,-.01,.14,.5,.022,.86,'#5a3a26',b=.006)
    # bar
    counter(s,-1.2,4.75,4.0,.6,1.1,col='#4a2f20',mat='wood',top='#d8d2c6',topm='marble')
    for i in range(6):stool(s,-2.9+i*.68,4.15,.75,'#5a3a26',BRASS)
    s.box('wood',-1.2,5.85,1.15,3.9,.3,1.6,'#3a271c',b=.01);s.box('mirror',-1.2,5.695,1.2,3.7,.006,1.45,'#b9b6ae')
    for z in(1.2,1.62,2.04,2.42):
        s.box('glass' if z>1.3 else 'wood',-1.2,5.56,z,3.8,.24,.02,'#5a3a26');s.box('bulb_5_lamp',-1.2,5.68,z+.021,3.7,.01,.006,'#ffcf96');x=-3.0
        while x<.65:
            if z<2.4:bottle(s,x,5.55,z+.02,s.u(.24,.33),s.pick('#2c4a2a','#5a3416','#c9a24b','#dfe8e6','#7a2f2a','#35506a','#1d2a20'),s.u(.03,.04),s.pick('#ece4d0','#222222','#c9a24b','#7a2f2a'));x+=s.u(.08,.1)
            else:glassware(s,x,5.55,z+.02,.18);x+=.09
    s.person('Male_Adult_08',-1.6,5.2,0,.2,'talk',.5,tint='#e6e3dc');s.person('Male_Adult_03',-.15,4.1,.0,pi+.4,'idle2',.2)
    def tab(x,y,rz=0,ppl=(),sz=.8):
        with s.at(x,y,0,rz):
            cloth4(s,0,0,sz,sz);
            for q in(-1,1):
                chair(s,q*.68,0,pi/2 if q<0 else -pi/2,'uph','#6d3a33' if (x>0) else '#4d5f58')
                plate(s,q*.24,0,.765,.13);s.box('metal',q*.24,-.17,.767,.17,.015,.003,STEEL);s.box('metal',q*.24,.17,.767,.17,.015,.003,STEEL);glassware(s,q*.1,.2,.765,.2)
            candle(s,0,-.05,.765,.24);s.lathe('bulb_30_lamp',0,-.05,.765+.24*1.0,[(0,0),(.006,.01),(0,.03)],'#ffb35c',8)
            for q,nm,t in ppl:s.person(nm,q*.66,0,.0,pi/2 if q<0 else -pi/2,'sit',t)
            if ppl:bottle(s,.05,.1,.765,.3)
    tab(-3.9,2.1,ppl=[(-1,'Female_Adult_14',.4),(1,'Male_Adult_13',.7)]);tab(-1.5,2.3,.1);tab(1.2,2.0,-.05,ppl=[(1,'Female_Adult_01',.5),(-1,'Male_Adult_02',.2)]);tab(3.7,2.3,.08);tab(-4.1,3.8);tab(3.0,3.9,.05);tab(1.35,3.6)
    for sg in(-1,1):
        def ww():
            for i in range(3):pic(s,i*5+(sg+1)*3+1,-1.7+i*1.7,0,1.35,.8,.95,'#a8823c',.08);sconce(s,-.85+i*1.7,-.0,1.8)
        side(s,sg,3,ww)
    pic(s,8,2.35,D-.02,1.3,.9,1.1,'#a8823c');plant(s,'palm',4.75,5.4,0,1.35);plant(s,'palm',-4.75,5.4,0,1.3)
    for x,y in((-3.9,2.1),(-1.5,2.3),(1.2,2),(3.7,2.3),(-4.1,3.8),(3,3.9)):pendant(s,x,y,H,1.15,'dome','#8a6a30',.16,52,tint=WARM)
    for x in(-2.7,-1.7,-.7,.3):pendant(s,x,4.75,H,.95,'globe',r=.1,power=32,tint=WARM)
    s.light('AREA',0,3,H-.05,70,WARM2,8,4,g='lamp')
def sconce(s,x,y,z,g='lamp',p=16):
    s.cyl('metal',x,y-.01,z,.04,.02,BRASS,14,m=Rx(pi/2));s.tube('metal',[(x,y,z),(x,y-.1,z-.02),(x,y-.13,z+.04)],.007,BRASS);s.lathe('shade',x,y-.13,z+.03,[(.085,0),(.05,.13)],'#f0e0c0',18);s.light('POINT',x,y-.13,z+.1,p,WARM,.04,g=g)
def cloth4(s,x,y,a,b,h=.76,col='#f3f0e8',dr=.32):
    ph=s.u(0,6);s.box('fabric',x,y,h-.012,a,b,.012,col);n=48
    def f(u,v):
        t=u*4;k=np.floor(np.clip(t,0,3.9999));q=t-k;X=np.where(k==0,-1+2*q,np.where(k==1,1,np.where(k==2,1-2*q,-1)));Y=np.where(k==0,-1,np.where(k==1,-1+2*q,np.where(k==2,1,1-2*q)))
        cn=np.maximum(0,np.abs(X)*np.abs(Y)-.55)/.45;w=v*(.018*np.sin(t*9+ph)+.05*cn);return x+X*(a/2+w),y+Y*(b/2+w),h-dr*v-.06*cn*v
    s.grid('fabric',f,n*3,6,col);table(s,x,y,a-.1,b-.1,h-.02,'#4a2f20')
def clothes_w(s):
    shell(s,W,H,D,'#efe9e0',back='#d9b9a8',ceil='#f3efe8',doors=[(-4.0,.9,2.2,'open')],cornice=.1);planks(s,-w,w,0,D,'#cdb08a',.18,2.4)
    # back wall: niches + rails
    for x in(-1.9,1.0,3.7):
        s.box('wood',x,5.8,.0,.05,.4,2.4,'#b98a5a')
    for x,wd in((-.45,2.6),(2.35,2.4)):
        with s.at(x,5.72):
            s.rod('metal',(-wd/2,0,1.75),(wd/2,0,1.75),.012,BRASS);n=int(wd/.085);cs=s.rng.sample(CLOTHES_W,5)
            for i in range(n):garment(s,-wd/2+.1+(wd-.2)*i/(n-1),-.02,1.75,pi/2+s.u(-.35,.35),s.pick('dress','shirt','coat'),s.jit(cs[i*5//n],.005,.04))
            s.box('wood',0,.1,2.05,wd,.36,.03,'#b98a5a',b=.004)
            for i in range(4):(bag if i%2 else lambda s,x,y,z,c:folded(s,x,y,z,5,c))(s,-wd/2+.3+i*(wd-.6)/3,.08,2.08,s.pick(CLOTHES_W))
            s.box('bulb_7_lamp',0,-.05,2.045,wd-.1,.012,.005,'#ffe6c0')
    s.pic(art.sign('NYHETER',512,96,'#d9b9a8','#fbf6ef'),.9,D-.008,2.5,2.4,.45)
    for sg in(-1,1):
        def ww():
            shelfunit(s,-1.75,0,1.3,2.3,.4,5,col='#e4d3bd',mat='wood',fill=fillfold(CLOTHES_W) if sg>0 else fillbags(['#7a4a2e','#2b2b30','#c9a78a','#a8b4a0','#8a3f45','#e4d8c4']),light=True)
            for z in(1.78,):s.rod('metal',(-1.0,-.32,z),(1.0,-.32,z),.012,BRASS);
            for x in(-1,1):s.rod('metal',(x,0,1.78),(x,-.32,1.78),.01,BRASS)
            cs=s.rng.sample(CLOTHES_W,4)
            for i in range(22):garment(s,-.92+i*.0875,-.32,1.78,pi/2+s.u(-.3,.3),s.pick('dress','coat','shirt'),s.jit(cs[i*4//22],.005,.04))
            shelfunit(s,1.8,0,1.3,2.3,.4,6,col='#e4d3bd',mat='wood',fill=fillshoes(['#7a4a2e','#2b2b30','#c9a78a','#e4d8c4','#8a3f45']) if sg>0 else fillfold(CLOTHES_W),light=True);s.box('mirror',1.05,-.02,.2,.0,.0,.0)
        side(s,sg,3.6,ww)
    # floor
    rack(s,-2.9,2.6,1.5,1.42,.1,CLOTHES_W[:6],('dress','coat'),col=BRASS);rack(s,2.8,2.5,1.5,1.42,-.12,CLOTHES_W[4:],('shirt','dress'),col=BRASS)
    table(s,0,2.5,1.7,.85,.78,'#c9a273',leg='metal',legc=BRASS,splay=0,sq=False);[folded(s,-.62+i*.42,2.3+.35*j,.78,s.rng.randint(3,6),s.pick(CLOTHES_W)) for i in range(4) for j in range(2)]
    vase(s,.0,2.52,.98,.28,'#e9e4da');counter(s,.6,4.55,1.8,.6,1.0,col='#e4d3bd',mat='wood',top='#ece6da',topm='marble');register(s,.2,4.55,1.0,pi);bag(s,1.1,4.55,1.0,'#efe9dd',.24,.3,.1)
    s.person('Female_Adult_15',.45,5.05,0,.1,'idle',.3,tint='#33343a');s.person('Female_Adult_14',-1.55,3.6,0,2.3,'idle2',.4)
    s.box('lacq',-3.6,4.4,0,.9,.9,.14,'#f3efe8',b=.01);s.person('Female_Adult_09',-3.6,4.4,.14,.3,'idle2',.7,mann='#ecebe7',tint='#b7826f');s.person('Female_Adult_05',2.6,4.3,.0,-.4,'idle',.3,mann='#ecebe7',tint='#7f8f86')
    armchair(s,3.75,3.6,-.9,'#a5b0a2','fabric');rug(s,0,2.6,2.8,1.9,'#d9cdb9');plant(s,'olive',4.7,5.3,0,1.4);plant(s,'olive',-2.2,5.5,0,1.35)
    spotrail(s,-4.7,4.7,1.7,H,9,45,tgt=lambda x:(x*1.05,3.0,.9),col='#f1eee7');spotrail(s,-4.7,4.7,3.9,H,10,55,tgt=lambda x:(x*1.03,5.8,1.4),col='#f1eee7')
    for x in(0,1.2):pendant(s,x,4.5,H,1.0,'paper',r=.24,power=40)
    for sg in(-1,1):spotrail(s,sg*3.4-.8,sg*3.4+.8,3,H,3,42,tgt=lambda x:(sg*5.1,3.2,1.2),col='#f1eee7')
def clothes_m(s):
    shell(s,W,H,D,'#c9c4b8',left='#4b5650',right='#ffffff',matr='brick',back='#39433f',ceil='#d9d6ce',doors=[(4.2,.85,2.1,'panel')],skc='#2b2f2d')
    s.P['brick']=[(V,F,np.tile(srgb('#b9a48f'),(len(V),1)),L,U,sm) for V,F,C,L,U,sm in s.P['brick']]
    s.quad('stone',(-w,0,0),(w,0,0),(w,D,0),(-w,D,0),'#8f8c86');pipes(s,(2.1,4.7))
    for x in(-3.4,-1.2,1.0):
        shelfunit(s,x,D-.01,2.0,2.45,.42,6,col='#8a5a36',mat='wood',fill=[fillfold(CLOTHES_M),fillshoes(['#5a3a26','#8a5a36','#33322f','#6a6a5a','#a37348']),fillfold(['#2a3340','#39485c','#51606b','#7d8a92'])][int(x>-2)+int(x>0)],light=True,back='#4a3222')
    with s.at(2.9,5.72):
        s.rod('metal',(-.75,0,1.7),(.75,0,1.7),.014,BLACKM);[garment(s,-.65+i*.1,0,1.7,pi/2+s.u(-.3,.3),s.pick('jacket','coat'),s.pick(CLOTHES_M)) for i in range(14)]
    s.pic(art.sign('FRILUFT',512,96,'#39433f','#d9c7a0'),2.9,D-.01,2.35,1.4,.27)
    def lw():
        for x in(-1.6,.2,2.0):
            s.rod('metal',(x-.8,-.3,1.75),(x+.8,-.3,1.75),.013,BLACKM);[s.rod('metal',(x+q*.8,0,1.75),(x+q*.8,-.3,1.75),.012,BLACKM) for q in(-1,1)];cs=s.rng.sample(CLOTHES_M,3)
            for i in range(17):garment(s,x-.72+i*.09,-.3,1.75,pi/2+s.u(-.3,.3),s.pick('jacket','jacket','shirt','coat'),s.jit(cs[i//6],.006,.05))
            s.box('wood',x,-.2,2.1,1.7,.38,.035,'#8a5a36',b=.005);
            for k in range(4):backpack(s,x-.6+k*.4,-.2,2.135,s.pick(CLOTHES_M),.8)
    side(s,-1,3.4,lw)
    def rw():
        for i in range(3):pic(s,i*7+1,-1.9+i*1.5,0,1.5,1.1,.8,'#2a2320',.001)
        for i in range(2):s.soft('lacq',1.9+i*.0,-.0,1.0,.01,.01,.01,.004,'#222222',n=2)
        shelfunit(s,-.4,0,3.6,1.1,.4,3,col='#8a5a36',mat='wood',fill=fillshoes(['#5a3a26','#8a5a36','#33322f','#6a6a5a','#a37348','#c49a6a']))
        for i in range(6):vase(s,-1.8+i*.5,-.2,1.1,.2,k=2,mat='lacq')
    side(s,1,3.2,rw)
    table(s,-1.6,2.4,1.7,.85,.8,'#8a5a36',leg='metal',legc=BLACKM);[folded(s,-2.2+i*.42,2.2+.36*j,.8,s.rng.randint(4,7),s.pick(CLOTHES_M)) for i in range(4) for j in range(2)]
    table(s,1.6,2.3,1.5,.8,.8,'#8a5a36',leg='metal',legc=BLACKM);[shoes(s,1.05+i*.38,2.3,.8,s.pick('#5a3a26','#8a5a36','#33322f'),rz=s.u(-.3,.3),kind='boot' if i%2 else 'shoe') for i in range(4)]
    rack(s,3.5,2.5,1.3,1.4,.15,CLOTHES_M,('jacket','coat'));rack(s,-3.6,2.7,1.4,1.4,-.1,CLOTHES_M,('jacket','shirt'))
    counter(s,.2,4.4,2.1,.65,1.0,col='#6b4a30',mat='wood',top='#3a3532',topm='stone');register(s,-.3,4.4,1.0,pi);backpack(s,.75,4.4,1.0,'#b06a35')
    s.person('Male_Adult_02',.2,4.95,0,.1,'idle',.5,tint='#4a5a50');s.person('Male_Adult_12',-2.9,3.7,0,2.6,'idle2',.3);s.box('wood',2.2,3.9,0,.8,.8,.2,'#5a3a26',b=.01);s.person('Male_Adult_05',2.2,3.9,.2,.2,'idle',.7,mann='#3a3b3d')
    # skis & canoe paddle
    for i in range(5):s.box('lacq',4.0+i*.12,5.88,.02,.07,.02,1.95,s.pick('#c0492f','#e9e4da','#2a3340','#d9a441'),b=.004,m=Rx(-.04))
    spotrail(s,-4.7,4.7,1.75,H-.0,9,48,tgt=lambda x:(x*1.05,3.0,.9));spotrail(s,-4.7,4.7,3.8,H,11,75,tgt=lambda x:(x*1.03,5.8,1.4))
    for x in(-.5,.9):pendant(s,x,4.4,H,.95,'dome','#23282a',.2,60)
    for sg in(-1,1):spotrail(s,sg*3.3-1,sg*3.3+1,3.1,H,4,52,tgt=lambda x:(sg*5.1,3.3,1.2))
    s.light('AREA',0,3,H-.02,60,NEUT,8,4,g='lamp')
def backpack(s,x,y,z,col,sc=1):
    with s.at(x,y,z,0,sc):s.soft('fabric',0,0,0,.3,.19,.46,.07,col,n=7,puff=.2);s.soft('fabric',0,-.11,.05,.22,.08,.2,.035,s.jit(col,.01,.2),n=5);s.soft('fabric',0,-.02,.4,.29,.2,.1,.045,s.jit(col,.01,.2),n=5);s.box('leather',-.07,-.12,.22,.02,.012,.2,'#5a3a26');s.box('leather',.07,-.12,.22,.02,.012,.2,'#5a3a26')
def bookshop(s):
    shell(s,W,H,D,'#e6dcc6',ceil='#efe9dc',back='#2f4a45',cornice=.14,doors=[(0,1.1,2.2,'open')],skc='#5a3a26');planks(s,-w,w,0,D,'#8f6440',.15,2.2)
    for x in(-4.2,-3.05,-1.9,1.9,3.05,4.2):shelfunit(s,x,D-.01,1.14,2.62,.34,8,col='#5e3d28',mat='wood',fill=fillbooks(),light=True,back='#3a271c')
    for sg in(-1,1):
        def ww():
            for i in range(4):shelfunit(s,-1.75+i*1.16,0,1.14,2.62,.34,8,col='#5e3d28',mat='wood',fill=fillbooks(),light=i%2==0,back='#3a271c')
        side(s,sg,3.4,ww)
    for i,(x,t) in enumerate(((-3.05,'DECKARE'),(3.05,'BARN'),)):s.pic(art.sign(t,384,64,'#2f4a45','#e6dcc6'),x,D-.36,2.66,1.1,.2)
    for x,y,rz in((-2.2,2.5,.05),(2.3,2.4,-.06),(0,3.4,0)):
        with s.at(x,y,0,rz):
            table(s,0,0,1.7,.95,.76,'#8a5a36')
            for i in range(6):
                for j in range(3):
                    if s.rng.random()<.93:
                        c=s.pick(BOOKS);n=s.rng.randint(2,8);X,Y=-.7+i*.28,-.32+j*.32
                        for q in range(n):s.box('matte',X+s.u(-.004,.004),Y+s.u(-.004,.004),.76+q*.028,.17,.24,.027,s.jit(c,.003,.02),b=.002)
                        s.box('matte',X,Y-.02,.76+n*.028,.11,.06,.001,'#efe9dc')
            for i in range(3):s.box('matte',-.45+i*.45,.38,1.0,.18,.03,.26,s.pick(BOOKS),m=Rx(-.2))
    low=lambda x,y:(s.box('wood',x,y,0,1.8,.7,.12,'#5e3d28'),bookcase(s,x,y,1.8,1.25,.34,'#6b4630',3,mat='wood',deco=False,fill=.98),bookcase(s,x,y,1.8,1.25,.34,'#6b4630',3,rz=pi,mat='wood',deco=False))
    low(-2.3,4.2);low(2.4,4.2)
    for x in(-2.9,-2.3,1.9,2.6):stackbooks(s,x,4.2,1.25,s.rng.randint(3,7))
    globe(s,-1.8,4.2,1.25);armchair(s,-3.95,3.1,1.0,'#6d3a2a');s.person('Male_Adult_13',-.95,4.6,0,1.9,'idle2',.5);s.person('Female_Adult_05',.95,2.5,0,2.4,'idle',.6);s.person('Male_Adult_10',3.6,3.3,0,-2.2,'idle',.3,tint='#6a705a')
    # ladder
    for a in(-.2,.2):s.rod('wood',(3.7+a,5.1,0),(3.7+a,5.62,2.5),.022,'#a37348')
    for i in range(8):t=(i+1)/9;s.rod('wood',(3.5,5.1+.52*t,2.5*t),(3.9,5.1+.52*t,2.5*t),.014,'#a37348')
    rug(s,0,2.9,2.4,3.2,path=art.wallpaper('rug','#7a2f2a','#d8c3a0','#24384a'));plant(s,'palm',-.95,5.6,0,1.15)
    for x,y in((-2.2,2.5),(2.3,2.4),(0,3.6),(-2.3,4.3),(2.4,4.3)):pendant(s,x,y,H,.85,'dome','#2f4a3c',.2,75)
    floorlamp(s,-4.5,2.45,power=25);s.light('AREA',0,3,H-.03,110,WARM2,8.5,4,g='lamp')
def globe(s,x,y,z):s.lathe('wood',x,y,z,[(0,0),(.09,0),(.02,.03),(.015,.08)],'#5a3a26',16);V,F=softunit(8);V=V/np.linalg.norm(V,axis=1)[:,None]*.13;c=np.where((np.sin(V[:,0]*30)+np.sin(V[:,1]*26+1)+np.sin(V[:,2]*28))[:,None]>.5,srgb('#b59a5a'),srgb('#5f8a96'));s.add('gloss',V+[x,y,z+.21],F,c,smooth=True)
FR=[('#c9382a',.037,None),('#d99a2b',.04,None),('#7fa03a',.037,None),('#e2c13a',.036,(1,1.35,.95)),('#5a2f4a',.03,None),('#b8c94a',.038,(1,1.2,1)),('#d8602f',.042,None),('#7a4a2e',.034,(1,1.3,.9)),('#3f7a3a',.034,(1,1.6,.8)),('#c22f38',.026,None)]
def grocery(s):
    shell(s,W,H,D,'#eeebe2',ceil='#f1efe9',back='#e4e2d8',skc='#8f8f8a');tiles(s,-w,w,0,D,'#cfcac0',.45)
    for i in range(6):fridge(s,-4.55+i*.9,D-.02,.88,2.15,.7,kinds=[('bottle',),('bottle','can'),('box','jar'),('box','bag'),('bottle','box'),('can','bottle')][i],head='#3f7a5a')
    s.pic(art.sign('MEJERI',512,64,'#3f7a5a','#f4f1ea'),-3.6,D-.74,1.965,1.6,.17);s.pic(art.sign('KYLT',512,64,'#3f7a5a','#f4f1ea'),-1.0,D-.74,1.965,1.6,.17)
    for x in(1.6,2.7,3.8,4.75):shelfunit(s,x,D-.01,1.08,2.2,.4,6,fill=products(('bottle','box','jar','can')),col='#e6e4de',light=True)
    for sg in(-1,1):
        def ww():
            for i in range(4):shelfunit(s,-1.7+i*1.15,0,1.13,2.2,.42,6,fill=products(('box','can','bag','jar') if sg<0 else ('bag','box','tube','jar')),col='#e6e4de',light=i%2==1)
        side(s,sg,3.3,ww)
        s.box('lacq',sg*(w-.01),3.3,2.35,.02,4.6,.4,'#3f7a5a')
    # gondola aisles, along depth
    for x in(-2.5,1.55):
        for sd in(1,-1):
            with s.at(x,3.5,0,sd*pi/2):
                for i in range(2):shelfunit(s,-.62+i*1.24,0,1.22,1.55,.4,4,fill=products(),col='#e6e4de')
        with s.at(x,2.24):shelfunit(s,0,0,.84,1.45,.34,4,fill=products(('bag','bag','box')),col='#e6e4de')
        s.pic(art.sign('REA' if x<0 else 'FIKA',256,96,'#c5402f','#ffffff'),x,1.86,1.5,.6,.24)
    # produce
    with s.at(-.5,2.6):
        s.box('wood',0,.2,0,2.0,1.0,.5,'#8a5a36',b=.01)
        for i in range(4):
            for j in range(3):f=s.rng.choice(FR);crate(s,-.75+i*.5,-.2+j*.36,.52+j*.1,.47,.34,.13,f[0],f[1],.25,shape=f[2])
    # checkout
    counter(s,3.6,2.7,1.5,.6,.95,rz=0,col='#3f7a5a',top='#d8d6d0',topm='stone');register(s,3.4,2.7,.95,pi);s.person('Male_Adult_10',3.6,3.25,0,.1,'idle',.4,tint='#2f5a46');shelf=products(('small',));shelfunit(s,4.05,2.38,.55,.85,.25,3,fill=shelf,col='#d8d6d0')
    s.person('Female_Adult_01',-.6,4.4,0,2.9,'idle',.3);s.person('Male_Adult_07',2.9,4.3,0,2.4,'idle2',.6);s.person('Female_Adult_13',-3.8,3.6,0,-1.8,'idle2',.2)
    for x in(-3.9,-1.3,1.3,3.9):
        for y in(1.6,3.2,4.8):ceilpanel(s,x,y,H,1.2,.3,46,e=7)
    for i,(t,x) in enumerate((('FRUKT',-.5),('BRÖD',2.6))):
        s.pic(art.sign(t,384,96,'#3f7a5a','#f4f1ea'),x,3.0,2.35,1.1,.28);[s.rod('matte',(x+q*.5,3.0,2.6),(x+q*.5,3.0,H),.003,'#333333',4) for q in(-1,1)]
def salon(s):
    shell(s,W,H,D,'#e9e1d8',left='#c9d0c4',right='#e9e1d8',back='#d8c2b3',ceil='#f4f1eb',cornice=.12,doors=[(4.2,.9,2.15,'open')]);tiles(s,-w,w,0,D,'#e7e3da',.6,'tile','#2f3133',v=.02)
    for i in range(3):
        x=-3.6+i*2.15
        with s.at(x,D):
            s.box('wood',0,-.17,.86,1.3,.34,.05,'#b98a5a',b=.006);s.box('lacq',0,-.012,.98,.96,.024,1.42,BRASS,b=.004);s.box('mirror',0,-.028,1.0,.9,.006,1.38,'#dfe2e2')
            for q in(-1,1):s.box('bulb_9_lamp',q*.56,-.03,1.05,.035,.03,1.28,'#fff0d8')
            for k in range(6):bottle(s,-.55+k*.085,-.12,.91,s.u(.14,.22),s.pick('#e9e4da','#2b2b2e','#c9a78a','#7f9680'),.027,None,'gloss',cap='#c9a04e')
            s.lathe('lacq',.45,-.15,.91,[(0,0),(.05,0),(.05,.12)],'#2b2b2e',14);[s.rod('lacq',(.45,-.15,.95),(.45+s.u(-.05,.05),-.15,1.12),.006,'#2b2b2e',5) for _ in range(4)]
            s.light('AREA',0,-.1,1.7,24,WARM2,1.1,1.2,rot=(-pi/2,0,0),g='lamp')
        salonchair(s,x,4.55,pi)
    s.person('Female_Adult_04',-3.6,4.62,.02,pi,'sit',.4,tint='#26272b');s.person('Female_Adult_13',-3.1,3.95,0,pi+.5,'talk',.6,tint='#33343a');s.person('Male_Adult_07',-1.45,4.62,.02,pi,'sit',.7,tint='#26272b');s.person('Male_Adult_12',-1.0,4.0,0,pi+.6,'talk',.3,tint='#33343a')
    def lw():
        for i in range(2):
            x=-.6+i*1.2;s.soft('leather',x,-.75,.25,.62,.9,.28,.08,'#2e2f33',n=8);s.soft('leather',x,-.42,.4,.6,.2,.55,.07,'#2e2f33',n=8,m=Rx(-.35));s.lathe('ceramic',x,-.2,.8,[(.05,0),(.2,.05),(.26,.18),(.24,.18),(.17,.07),(0,.05)],'#f2efe8',26,sq=(1,.85));s.lathe('lacq',x,-.2,0,[(.16,0),(.13,.8)],'#f2efe8',18)
        for z in(1.35,1.7):
            s.box('wood',0,-.1,z,2.6,.22,.03,'#b98a5a');products(('bottle','tube','jar'),[['#e9e4da','#8a6a4a'],['#2b2b2e','#c9a04e'],['#7f9680','#f2efe2'],['#d9b9a8','#ffffff']])(s,0,-1.25,1.25,-.2,z+.03,.3,.18)
        towels(s,1.7,-.2,.9)
    side(s,-1,3.6,lw)
    def rw():
        shelfunit(s,-1.4,0,1.8,2.2,.34,6,col='#b98a5a',mat='wood',fill=products(('bottle','tube','jar','bottle'),[['#e9e4da','#8a6a4a'],['#2b2b2e','#c9a04e'],['#7f9680','#f2efe2'],['#d9b9a8','#ffffff'],['#c9d6d8','#39485c']]),light=True)
        pic(s,5,.3,0,1.2,.8,1.1,BRASS);sofa(s,1.0,-.5,1.7,0,'#8a5a50',mat='fabric',cush=['#e4d3bd'])
    side(s,1,3.4,rw)
    counter(s,1.9,3.0,1.7,.6,1.05,col='#7f8f80',top='#efece4',topm='marble');register(s,1.6,3.05,1.05,pi);s.person('Female_Adult_15',1.95,3.6,0,.1,'idle2',.4,tint='#33343a');v=vase(s,2.45,3.0,1.05,.25,'#e9e4da',k=0);[flower(s,(2.45+s.u(-.12,.12),3.0+s.u(-.08,.08),1.45+s.u(0,.12)),(s.u(-.3,.3),-.5,.7),'rose','#e7b7b4') for _ in range(9)]
    rtable(s,3.6,2.5,.3,.42,'#d8d2c6',mat='marble',bc=BRASS);stackbooks(s,3.6,2.5,.42,3,.21,.28);plant(s,'monstera',-4.6,1.95,0,1.2);plant(s,'palm',3.0,5.4,0,1.25);plant(s,'snake',4.8,5.6,0,1.1)
    for i in range(3):pendant(s,-3.6+i*2.15,4.3,H,.8,'globe',r=.13,power=40)
    for x in(1.4,2.4):pendant(s,x,3.0,H,1.0,'globe',r=.11,power=30)
    for x in(-4,-2,0,2,4):
        for y in(1.8,3.2):downlight(s,x,y,H,60)
    s.light('AREA',0,3,H-.03,110,NEUT,8.5,4,g='lamp')
def towels(s,x,y,z):
    s.box('wood',x,y,z-.1,.5,.36,.03,'#b98a5a')
    for i in range(3):
        for j in range(4):s.rod('fabric',(x-.16+i*.16,y-.17,z+j*.11),(x-.16+i*.16,y+.15,z+j*.11),.055,s.pick('#e9e4da','#d8c2b3','#8f9a8c'),12)
def salonchair(s,x,y,rz=0,col='#2e2a29'):
    with s.at(x,y,0,rz):
        s.cyl('metal',0,0,0,.27,.03,'#c4c6c8',28,b=.01);s.cyl('metal',0,0,.03,.035,.32,'#c4c6c8',14);s.soft('leather',0,0,.33,.56,.54,.13,.05,col,n=8,puff=.15);s.soft('leather',0,.27,.44,.54,.1,.5,.045,col,n=8,puff=.15,m=Rx(-.12))
        for q in(-1,1):s.tube('metal',[(q*.29,.2,.4),(q*.31,.2,.64),(q*.31,-.2,.64),(q*.29,-.2,.42)],.013,'#c4c6c8');s.soft('leather',q*.31,0,.64,.07,.36,.05,.022,col,n=4)
        s.tube('metal',[(-.15,-.25,.2),(-.17,-.42,.12),(.17,-.42,.12),(.15,-.25,.2)],.012,'#c4c6c8')
def pharmacy(s):
    shell(s,W,H,D,'#f3f4f1',ceil='#f6f6f4',back='#dfeae6',skc='#e4e6e3');planks(s,-w,w,0,D,'#d9cdb8',.2,2.4,v=.05)
    WP=[['#f4f4f0','#3f8a7a'],['#e6f0f2','#2f6f8f'],['#f7f3ea','#c98a4a'],['#dfe9dc','#5a8a5a'],['#f3e6e4','#b5566a'],['#ffffff','#22405c'],['#cfe0ea','#ffffff'],['#f0eee6','#7a5a8a']]
    for x in(-4.15,-2.95,-1.75,-.55):shelfunit(s,x,D-.01,1.18,2.35,.34,7,fill=products(('box','small','bottle','tube','jar'),WP),col='#fbfbf9',light=True)
    # optician wall right part
    with s.at(2.7,D):
        s.box('wood',0,-.03,.6,4.3,.06,1.8,'#c9a273')
        for z in(.85,1.1,1.35,1.6,1.85,2.1):
            s.box('glass',0,-.12,z,4.1,.14,.012);s.box('bulb_5_lamp',0,-.062,z+.014,4.1,.006,.006,'#ffffff')
            for i in range(17):glasses(s,-1.95+i*.245,-.13,z+.014)
        s.box('mirror',-1.0,-.066,.9,.0,.0,.0)
    cross(s,-2.35,D-.4,2.52)
    s.pic(art.sign('HÄLSA & SYN',640,96,'#dfeae6','#2f6f66'),2.7,D-.01,2.52,2.4,.36)
    counter(s,-1.7,4.4,3.0,.65,1.0,col='#fbfbf9',top='#e9ebe8',topm='marble');s.box('lacq',-1.7,4.06,.25,2.9,.02,.45,'#5fa595',b=.004);register(s,-2.4,4.4,1.0,pi);register(s,-1.0,4.4,1.0,pi)
    s.person('Female_Adult_09',-2.4,4.95,0,.1,'talk',.4,tint='#eef0f0');s.person('Male_Adult_08',-1.0,4.95,0,-.1,'idle',.4,tint='#eef0f0');s.person('Female_Adult_15',-2.2,3.6,0,pi-.2,'idle2',.5)
    for sg in(-1,1):
        def ww():
            for i in range(4):shelfunit(s,-1.75+i*1.17,0,1.15,2.2,.36,6,fill=products(('box','small','bottle','tube','jar'),WP),col='#fbfbf9',light=i%2==0)
            s.pic(art.sign('HUDVÅRD' if sg<0 else 'VITAMINER',512,64,'#5fa595','#ffffff'),0,-.02,2.4,2.2,.27)
        side(s,sg,3.3,ww)
    for x in(-2.7,.1):
        with s.at(x,2.6):
            for sd in(0,1):shelfunit(s,0,0,1.6,1.25,.32,3,rz=sd*pi,fill=products(('box','small','bottle','tube'),WP),col='#fbfbf9')
    table(s,2.7,3.6,1.2,.65,.74,'#e9dcc4',leg='metal',legc='#e9ebe8');[glasses(s,2.3+i*.22,3.6,.76) for i in range(4)];chair(s,2.35,4.2,0,'shell','#5fa595');chair(s,3.0,3.0,pi,'shell','#eef0ed');s.person('Male_Adult_03',3.95,4.3,0,-2.6,'idle2',.5);plant(s,'ficus',1.0,5.4,0,1.2)
    for x in(-3.75,-1.25,1.25,3.75):
        for y in(1.6,3.2,4.8):ceilpanel(s,x,y,H,.6,.6,50,e=6)
def glasses(s,x,y,z):
    c=s.pick('#1b1b1d','#6a4226','#8f9396','#2f4a5a','#a5402f','#c9a04e');a=np.linspace(0,2*pi,15)[:-1]
    for q in(-1,1):s.tube('gloss',np.stack([x+q*.037+.03*np.cos(a),0*a+y,z+.028+.026*np.sin(a)],1),.0055,c,5,True);s.lathe('bottle',x+q*.037,y,z+.028,[(0,0),(.028,.001)],s.pick('#3a3f44','#c9d6d8','#6a4a2a'),12,m=Rx(pi/2));s.rod('gloss',(x+q*.058,y,z+.03),(x+q*.062,y+.12,z+.02),.0025,c,4)
    s.rod('gloss',(x-.01,y,z+.026),(x+.01,y,z+.026),.003,c,4)
def cross(s,x,y,z):
    s.box('bulb_3_lamp',x,y,z+.1,.36,.05,.12,'#4fb58a');s.box('bulb_3_lamp',x,y-.002,z-.02,.12,.05,.36,'#4fb58a')
def florist(s):
    shell(s,W,H,D,'#dfe0d2',left='#5f7262',right='#dfe0d2',back='#ffffff',matb='brick',ceil='#e9e6db',doors=[(3.9,.9,2.15,'open')]);tiles(s,-w,w,0,D,'#a9a497',.5,'stone',v=.05)
    s.P['brick']=[(V,F,np.tile(srgb('#d8cfc0'),(len(V),1)),L,U,sm) for V,F,C,L,U,sm in s.P['brick']];beams(s,6,'#8a6a4a')
    # stepped stands
    def stand(x,y,wd,rz=0,k0=0,steps=3):
        with s.at(x,y,0,rz):
            for j in range(steps):
                z=.05+j*.27;s.box('wood',0,j*.36,z-.05+.0,wd,.36,.05+0*j,'#8a6a4a',b=.006);
                for q in(-1,1):s.box('wood',q*(wd/2-.05),j*.36,0,.05,.3,max(.01,z-.05),'#8a6a4a')
                n=int(wd/.33)
                for i in range(n):bucket(s,-wd/2+wd*(i+.5)/n,j*.36,z,k0+i+j*3,12,.27,.12,s.pick('#6d757a','#3f4a45','#b9b3a4','#8f9a8c'),st=s.u(.24,.36))
    stand(-3.4,2.3,2.6,.12,0);stand(.2,2.5,2.3,0,3);stand(3.3,2.2,2.0,-.15,5)
    counter(s,-.6,4.6,2.6,.7,.95,col='#5f7262',top='#b98a5a');register(s,-1.4,4.6,.95,pi);s.box('matte',.0,4.55,.95,.7,.5,.005,'#c9ab7a');[flower(s,(-.1+s.u(-.2,.2),4.5+s.u(-.1,.1),1.05+s.u(0,.06)),(s.u(-1,1),-.6,.4),s.pick('rose','daisy','ball'),s.pick('#e7b7b4','#f4efe6','#c5303c')) for _ in range(12)]
    for i in range(4):s.rod('paper',(-1.6+.0,5.85,1.25+i*.2),(.2,5.85,1.25+i*.2),.05,s.pick('#c9ab7a','#e7cfc6','#a9b79b','#f1ece2'),14)
    s.person('Female_Adult_01',-.35,5.15,0,.1,'talk',.5,tint='#4b6b52');s.person('Male_Adult_13',1.5,3.9,0,2.7,'idle',.5)
    for x in(-4.1,-2.7,1.9):shelfunit(s,x,D-.01,1.3,2.2,.36,5,col='#8a6a4a',mat='wood',fill=fillplants if x<0 else fillvase,back='#c9c2b2')
    def lw():
        for z in(.5,1.05,1.6,2.1):s.box('wood',0,-.17,z,4.4,.32,.035,'#8a6a4a');fillplants(s,0,-2.15,2.15,-.32,z+.035,.45,.3)
    side(s,-1,3.5,lw)
    def rw():
        for z in(.5,1.05,1.6,2.1):s.box('wood',0,-.17,z,4.0,.32,.035,'#8a6a4a');(fillvase if z<2 else fillplants)(s,0,-1.95,1.95,-.32,z+.035,.42,.3)
    side(s,1,3.3,rw)
    for k,x,y,sc in(('palm',-1.9,3.6,1.3),('monstera',2.5,3.6,1.3),('ficus',4.5,4.7,1.35),('banana',-4.4,5.0,1.4),('olive',1.0,5.4,1.5),('snake',-2.6,3.9,1.1)):plant(s,k,x,y,0,sc)
    for i in range(9):
        x=-4.4+i*1.1;y=s.pick(2.2,3.2,4.0);z=2.15+s.u(-.15,.15)
        with s.at(x,y,0):[s.rod('matte',(.09*math.cos(a),.09*math.sin(a),z+.12),(0,0,H-.16),.003,'#c9b48f',4) for a in(0,2.1,4.2)]
        plant(s,s.pick('pothos','fern','pothos'),x,y,z,.95)
    for x,y in((-3.4,2.8),(.2,2.9),(3.3,2.7),(-.9,4.5),(.2,4.5)):pendant(s,x,y,H-.16,.75,'dome','#e9e4d8',.19,75)
    for x in(-3.5,-1.2,1.2,3.5):spotrail(s,x-.6,x+.6,4.2,H-.14,2,60,tgt=lambda q:(q,5.8,1.3))
    garland_bulbs(s,(-w,1.7,2.85),(w,1.7,2.85),16,.25);s.light('AREA',0,3,H-.2,130,NEUT,8.5,4,g='lamp')
def antiques(s):
    shell(s,W,H,D,'#d8cdb8',left='#b5653f',right='#46606a',back='#e6dfd0',ceil='#f1ede4',cornice=.15,doors=[(-3.9,.95,2.2,'open')]);herring(s,-w,w,0,D,'#a87848',.11,.6)
    for i,(x,z,a,b) in enumerate(((-1.9,1.35,.9,1.15),(-.75,1.75,.6,.75),(-.75,1.0,.6,.6),(.3,1.4,.9,.7),(1.4,1.2,.75,1.05),(.3,2.25,.7,.5),(-1.9,2.6,.0,.0),(2.35,1.7,.6,.8),(3.3,1.3,.8,1.1),(4.35,1.45,.7,.9),(1.4,2.35,.5,.4))):
        if a:pic(s,i*3+1,x,D-.01,z,a,b,s.pick('#a8823c','#2a2320','#8a5a36','#e9e4da'),s.pick(.001,.06))
    dresser(s,-1.2,D-.02,1.7,.82,.48,col='#7a4a2c',rows=3,cols=3);tablelamp(s,-1.7,5.72,.82,.5);vase(s,-1.1,5.72,.82,.35,'#3d5a68');stackbooks(s,-.65,5.72,.82,4)
    sofa(s,1.4,5.2,2.2,0,'#5c6f5e',cush=['#d9a441','#e9e2d4','#b5653f']);rug(s,1.3,4.0,3.0,2.0,path=art.wallpaper('rug','#8a3b2c','#d8c3a0','#24384a'));rtable(s,1.3,4.1,.5,.42,'#7a4a2c',base='wood',bc='#7a4a2c');bowl(s,1.3,4.05,.42,.16);stackbooks(s,1.6,4.2,.42,3)
    armchair(s,2.95,4.1,-1.0,'#a5673f');armchair(s,-.35,3.9,1.1,'#cfc6b2','fabric');floorlamp(s,2.8,5.4,1.6);floorlamp(s,-.35,5.1,1.5,'arm',base=BRASS)
    table(s,-2.7,2.5,1.8,.9,.75,'#8a5a36',splay=.03,sq=False);[chair(s,-2.7+a,2.5+b,r,'wood','#8a5a36','#c4b08a') for a,b,r in((-.45,.62,0),(.45,.62,0),(-1.15,0,pi/2),(1.1,.05,-pi/2))];[plate(s,-3.2+i*.5,2.5,.75,.13,s.pick('#e9e4da','#8fa5a8')) for i in range(3)];candle(s,-2.45,2.5,.75,.4);candle(s,-2.95,2.6,.75,.32);vase(s,-2.7,2.65,.75,.3)
    dresser(s,3.9,3.0,1.3,.75,.45,-.0,'#e4dfd2',3,1,'lacq');tablelamp(s,4.2,2.8,.75,.5);candle(s,3.6,2.8,.75,.3)
    chair(s,1.0,2.4,.4,'bent','#3a271c');chair(s,1.9,2.3,-.3,'shell','#d9a441');chair(s,2.6,2.45,.2,'uph','#46606a')
    def lw():
        shelfunit(s,-1.2,0,1.6,2.3,.38,6,col='#7a4a2c',mat='wood',fill=fillvase,back='#8a4a30');wardrobe(s,.7,0,1.2,2.15,.55,col='#8fa095');s.box('mirror',2.0,-.03,1.1,.7,.01,1.0,'#dfe0dd');[s.box('lacq',a,-.03,b,c,.05,d,'#a8823c',b=.01) for a,b,c,d in((2,1.06,.84,.07),(2,2.07,.84,.07),(1.62,1.06,.07,1.08),(2.38,1.06,.07,1.08))];dresser(s,2.0,0,1.1,.85,.45,col='#5a3a26')
        vase(s,1.75,-.22,.85,.3);tablelamp(s,2.3,-.22,.85,.42)
    side(s,-1,3.4,lw)
    def rw():
        for i in range(2):bookcase(s,-1.4+i*1.15,0,1.1,2.2,.34,'#e4dfd2',6)
        clock(s,.6,0);[pic(s,i+20,1.7,0,1.2+i*.65,.7,.55,'#a8823c') for i in range(2)];dresser(s,1.7,0,1.2,.8,.45,col='#8a5a36');vase(s,1.5,-.2,.8,.26)
    side(s,1,3.4,rw)
    s.person('Female_Adult_14',-.9,4.6,0,2.5,'idle2',.5);s.person('Male_Adult_03',3.5,4.9,0,-.7,'talk',.3);plant(s,'palm',-2.9,5.4,0,1.3);plant(s,'olive',4.75,5.4,0,1.3)
    rosette(s,0,3,H,.4);chandelier(s,0,3,H,.85,75,r=.4)
    for x,y,k,c,r in((-3.2,2.5,'drum','#e4cfa4',.2),(-2.2,2.5,'dome','#b5402f',.18),(1.5,2.5,'paper','#ffffff',.28),(2.6,3.2,'globe','#ffffff',.15),(3.8,2.6,'dome','#d9a441',.18),(-1.2,3.6,'globe','#ffffff',.12)):pendant(s,x,y,H,s.u(.7,1.05),k,c,r,48)
    spotrail(s,-4.5,4.5,4.4,H,9,55,tgt=lambda x:(x,5.95,1.6));s.light('AREA',0,3,H-.03,90,WARM2,8.5,4,g='lamp')
def clock(s,x,y):
    s.box('wood',x,y-.14,0,.44,.27,.4,'#5a3a26',b=.01);s.box('wood',x,y-.12,.4,.3,.22,.95,'#6b4630',b=.01);s.box('wood',x,y-.14,1.35,.44,.27,.5,'#5a3a26',b=.012);s.cyl('ceramic',x,y-.28,1.62,.16,.01,'#f1ead8',26,m=Rx(pi/2));s.rod('matte',(x,y-.29,1.625),(x+.05,y-.29,1.72),.005,'#111111');s.rod('matte',(x,y-.29,1.625),(x-.1,y-.29,1.63),.004,'#111111')
def agency(s):
    shell(s,W,H,D,'#eeece6',left='#eeece6',right='#3f5560',back='#eeece6',ceil='#f5f4f0',doors=[(4.0,.9,2.2,'glass'),(-4.1,.9,2.2,'open')]);planks(s,-w,w,0,D,'#c4a680',.2,2.4,v=.06)
    # slatted feature wall
    s.box('matte',0,D-.02,0,4.6,.03,2.7,'#2b2622')
    for i in range(58):s.box('wood',-2.28+i*.08,D-.05,0,.045,.04,2.7,s.jit('#a3754a',.01,.06),b=.003)
    s.pic(art.sign('MÄKLERI',640,128,'#33505c','#f4f1ea'),0,D-.1,1.75,1.7,.34)
    counter(s,0,4.6,2.8,.7,1.05,col='#33505c',top='#efece4',topm='marble',panels=False);s.box('wood',0,4.23,.12,2.7,.02,.8,'#a3754a');monitor(s,-.6,4.65,.78,pi);plant(s,'orchid',1.0,4.55,1.05,1.1);s.person('Female_Adult_05',-.2,5.15,0,.0,'idle',.5,tint='#39485c')
    for x,y,i in((-3.3,3.0,0),(3.2,3.0,1)):
        with s.at(x,y,0):
            table(s,0,0,1.6,.75,.74,'#d9c4a0',leg='metal',legc='#e9e9e6');monitor(s,-.35,.05,.74,pi+.2,i);laptop(s,.3,-.05,.74,pi-.2,i);officechair(s,0,.65,0,'#4b5c64');chair(s,-.4,-.75,pi+.2,'shell','#e9e4da');chair(s,.45,-.75,pi-.2,'shell','#e9e4da');stackbooks(s,.65,.2,.74,3,.22,.3,cols=['#f4f1ea','#d8d2c6','#33505c'])
            tablelamp(s,-.7,.2,.74,.42)
    s.person('Male_Adult_08',-3.3,3.62,.0,0,'sit',.4,tint='#c9d3da');s.person('Female_Adult_13',-3.65,2.3,0,pi+.1,'sit',.7);s.person('Male_Adult_02',-2.85,2.3,0,pi-.1,'sit',.2)
    s.person('Male_Adult_13',2.3,4.6,0,-.8,'talk',.4,tint='#2f3a48')
    def sheets(n=5,m=3):
        for i in range(n):
            for j in range(m):x=-1.9+i*.62;z=.95+j*.5;s.box('glass',x,-.03,z,.36,.006,.46);s.pic(art.sheet(i*3+j),x,-.02,z+.02,.32,.42)
            for q in(-.19,.19):s.rod('metal',(-1.9+i*.62+q,-.03,.8),(-1.9+i*.62+q,-.03,2.7),.003,STEEL,4)
    side(s,-1,3.3,lambda:sheets(6,3))
    def rw():
        for i in range(3):pic(s,i*4+2,-1.4+i*1.3,0,1.2,1.0,1.25,'#e9e4da',.08)
        sofa(s,.2,-.48,2.2,0,'#cfc6b2',cush=['#33505c','#d9a441'])
    side(s,1,3.7,rw);rtable(s,3.75,4.0,.35,.42,'#e9e4da',mat='marble');plant(s,'monstera',4.6,5.3,0,1.3);plant(s,'ficus',-2.75,5.4,0,1.3);plant(s,'snake',2.8,5.5,0,1.2)
    for x in(-3.3,3.2):pendant(s,x,3.0,H,1.05,'dome','#33505c',.24,70)
    for x in(-.8,0,.8):pendant(s,x,4.5,H,.95,'globe',r=.12,power=32)
    for x in(-4,-2.4,-.8,.8,2.4,4):
        for y in(1.8,3.6,5.2):downlight(s,x,y,H,48)
    s.light('AREA',0,3,H-.03,120,NEUT,8.5,4,g='lamp')
def helmet(s,x,y,z,col):
    t=np.linspace(0,pi/2,8);s.lathe('gloss',x,y,z,[(.0,.02),(.1,.0)]+[(.108*math.cos(a),.02+.12*math.sin(a)) for a in t],col,20,sq=(1,1.28))
    for q in(-.045,0,.045):s.soft('matte',x+q,y-.03,z+.05,.014,.2,.082,.006,'#17181a',n=5)
def bikeshop(s):
    shell(s,W,H,D,'#e6e4de',left='#e6e4de',right='#d98a35',back='#3b454b',ceil='#dcdad4',doors=[(4.2,.9,2.15,'open')],skc='#2b2f31');s.quad('stone',(-w,0,0),(w,0,0),(w,D,0),(-w,D,0),'#a09c94');pipes(s,(2.0,4.6),col='#d8d8d6')
    # workshop: pegboard + bench
    with s.at(-2.6,D):
        s.box('matte',0,-.02,1.05,3.6,.03,1.3,'#c9a876');counter(s,0,-.36,3.6,.65,.92,col='#c0492f',top='#a37348');
        for i in range(34):
            x=-1.7+(i%17)*.21;z=1.75 if i<17 else 1.25;L=s.u(.14,.32);c=s.pick('#c0492f','#2b2b2e','#8f9396','#d9a441','#2f5a8a')
            s.rod('metal',(x,-.05,z),(x,-.05,z+L),.008,'#9fa2a5');s.rod('gloss',(x,-.05,z-.02),(x,-.05,z+L*.45),.014,c)
        for i in range(5):s.box('lacq',-1.5+i*.35,-.25,.92,.28,.2,.14,s.pick('#c0492f','#2f5a8a','#d9a441'),b=.01)
        s.box('bulb_8_lamp',0,-.5,2.42,3.4,.05,.03,'#fff3e0');s.light('AREA',0,-.45,2.4,60,NEUT,3.4,.1,g='lamp')
    # work stand w bike
    s.rod('metal',(-1.6,4.25,0),(-1.6,4.25,1.5),.025,'#2b2b2e');s.cyl('metal',-1.6,4.25,0,.3,.03,'#2b2b2e');bike(s,-1.35,4.1,.62,.08,'#2f7a6a','race');s.person('Male_Adult_12',-2.35,4.35,0,1.4,'talk',.4)
    # wall bikes
    def lw():
        for i,(c,k) in enumerate((('#2f5a8a','race'),('#c0492f','race'),('#e9e4da','race'))):bike(s,-1.7+i*1.75,-.3,1.75-.35*(i%2),0,c,k);s.rod('metal',(-1.7+i*1.75,0,2.5-.35*(i%2)),(-1.7+i*1.75,-.32,2.5-.35*(i%2)),.015,BLACKM)
        shelfunit(s,0,0,4.6,1.05,.36,3,col='#8a5a36',mat='wood',fill=products(('box','bottle','small','jar'),[['#c0492f','#ffffff'],['#2b2b2e','#d9a441'],['#2f5a8a','#ffffff'],['#e9e4da','#222222'],['#7fa03a','#222222']]))
    side(s,-1,3.3,lw)
    def rw():
        for z in(1.0,1.42,1.84,2.26):
            s.box('wood',.3,-.15,z,3.8,.28,.03,'#8a5a36')
            for i in range(10):helmet(s,-1.35+i*.37,-.15,z+.03,s.pick('#c0492f','#e9e4da','#2b2b2e','#2f5a8a','#d9a441','#7f9680'))
        shelfunit(s,.3,0,3.8,.9,.36,2,col='#8a5a36',mat='wood',fill=fillshoes(['#e9e4da','#2b2b2e','#c0492f','#2f5a8a']))
    side(s,1,3.4,rw)
    rack(s,1.2,4.9,1.7,1.45,.05,['#c0492f','#2f5a8a','#2b2b2e','#d9a441','#7f9680','#e9e4da'],('jacket','shirt'));counter(s,2.9,4.2,1.6,.6,1.0,col='#8a5a36',mat='wood',top='#3a3532',topm='stone');register(s,2.6,4.2,1.0,pi);s.person('Female_Adult_01',2.9,4.75,0,.1,'idle',.6,tint='#2f3a3a')
    for i,(x,y,c,k) in enumerate(((-3.9,2.4,'#39564a','city'),(-2.0,2.2,'#a63d2f','city'),(0,2.5,'#22262a','race'),(1.95,2.2,'#8fb0b8','city'),(3.8,2.5,'#d9a441','race'))):bike(s,x,y,0,s.u(-.35,.35)+(pi if i%2 else 0),c,k)
    s.person('Male_Adult_05',1.0,3.5,0,-2.5,'idle2',.5);s.pic(art.sign('VERKSTAD',512,96,'#3b454b','#e9e4da'),-2.6,D-.03,2.5,2.0,.375);[pic(s,i+31,1.1+i*1.0,D-.01,1.7,.8,1.0,'#1b1b1d',.001) for i in range(2)]
    for i in range(7):a=np.linspace(0,2*pi,41)[:-1];s.tube('matte',np.stack([.6+i*.36+0*a,4.6+.33*np.cos(a),2.6+.33*np.sin(a)],1),.018,'#1c1d1f',8,True)
    for x in(-3.4,-1.1,1.1,3.4):
        for y in(1.7,3.4):s.box('lacq',x,y,2.62,1.3,.12,.06,'#e9e9e6',b=.01);s.box('bulb_8_lamp',x,y,2.612,1.22,.07,.008,'#fff8ec');s.light('AREA',x,y,2.6,72,(1,.96,.9),1.2,.08,g='lamp');[s.rod('matte',(x+q*.5,y,2.68),(x+q*.5,y,H),.003,'#333333',4) for q in(-1,1)]
    spotrail(s,-4.5,4.5,4.0,H-.0,8,45,tgt=lambda x:(x,5.9,1.5))
SH=[cafe,restaurant,clothes_w,clothes_m,bookshop,grocery,salon,pharmacy,florist,antiques,agency,bikeshop]
EXPO=[.05,.15,-.15,.15,.45,-.45,-.05,-.5,0,.0,-.05,0]
if __name__=='__main__':
    ids=[int(i) for i in sys.argv[1].split(',')];k=float(sys.argv[2]);spp=int(sys.argv[3]);out=sys.argv[4]
    for i in ids:
        p=f'{out}/shop_room_{i:02d}.png'
        if os.path.exists(p) and out.endswith('cells'):continue
        t=time.time();s=Scene(100+i);SH[i](s);daylight(s);nf=sum(len(F) for q in s.P.values() for _,F,*_ in q);s.flush();s.mode(True);s.setup(int(1536*k),int(448*k),spp,exposure=EXPO[i]);s.cam_persp(W,H,6.0);t1=time.time();s.render(p);print(i,SH[i].__name__,nf,'build',round(t1-t),'render',round(time.time()-t1),flush=True)
