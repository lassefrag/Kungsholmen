"""12 shop window displays, orthographic, alpha. fronts.py ids scale spp out"""
import sys;sys.path.insert(0,'/home/claude/rooms')
from props import *
import shops as R
from shops import set2,shelfunit,fillbooks,products,FR,backpack,helmet,glasses,bowl,cloth4,clock
import time
W,H=10.5,3.06
SIP=[('R_UpperArm','R_Forearm',(-.12,-.42,-.85)),('R_Forearm','R_Hand',(.25,-.62,.62))]
READ=[('R_UpperArm','R_Forearm',(-.1,-.35,-.9)),('R_Forearm','R_Hand',(.3,-.9,.25)),('L_UpperArm','L_Forearm',(.1,-.35,-.9)),('L_Forearm','L_Hand',(-.3,-.9,.25))]
HIP=[('R_UpperArm','R_Forearm',(-.55,.25,-.8)),('R_Forearm','R_Hand',(.55,-.35,-.75))]
RELAX=[('R_UpperArm','R_Forearm',(-.18,.0,-1)),('R_Forearm','R_Hand',(-.05,-.25,-1)),('L_UpperArm','L_Forearm',(.18,.0,-1)),('L_Forearm','L_Hand',(.05,-.3,-1))]
def sip(s,nm,x,y,rz,t=.3,tint=None,z=-.01):
    s.person(nm,x,y,z,rz,'sit',t,aims=SIP,tint=tint);h=s.hand['R'];d=np.array([math.sin(rz),-math.cos(rz)]);cup(s,h[0]+d[0]*.07,h[1]+d[1]*.07,h[2]+.01,saucer=False)
def wire(s,x,z0,y=.5,z1=H):s.rod('metal',(x,y,z0),(x,y,z1),.0025,'#8f9396',4)
def hang(s,path,x,z,w,h,y=.45,frame=None):
    for q in(-1,1):wire(s,x+q*w*.42,z+h,y)
    if frame:pic(s,0,x,y,z,w,h,frame,.001,path=path)
    else:s.box('matte',x,y+.006,z,w,.008,h,'#f4f1ea');s.pic(path,x,y,z+.004,w-.008,h-.008)
def backdrop(s,x,w,z=.0,h=2.45,col='#cdbba6',y=1.15,kind='paper',top=True):
    """display background hung from the ceiling: paper roll, linen, or timber slats"""
    if kind=='slat':
        n=int(w/.11);[s.box('wood',x-w/2+(i+.5)*w/n,y,z,.075,.03,h,s.jit(col,.01,.07),b=.003) for i in range(n)];[s.box('wood',x,y+.03,z+q*h,w,.03,.07,col) for q in(.12,.85)]
    elif kind=='linen':
        rodc(s,x-w/2-.05,x+w/2+.05,y,z+h);drape(s,'cloth',x-w/2,x+w/2,y,z,z+h-.01,col,int(w/.16),.03)
    else:
        s.grid('matte',lambda u,v:(x+(u-.5)*w,y+.01*np.sin(u*3+x)-np.clip(.12-v,0,1)**2*22,z+v*h),12,24,col);s.rod('lacq',(x-w/2-.05,y,z+h),(x+w/2+.05,y,z+h),.035,'#e9e6df',14)
    for q in(-1,1):wire(s,x+q*w*.42,z+h,y)
def plinth(s,x,y,w=.8,d=.7,h=.18,col='#f0ede6',mat='lacq'):s.box(mat,x,y,0,w,d,h,col,b=.008)
def tentcard(s,x,y,z,t,bg='#f4f1ea',fg='#222222',w=.24,h=.1):s.pic(art.sign(t,256,int(256*h/w),bg,fg),x,y,z,w,h);s.box('matte',x,y+.01,z,w,.012,h,bg)
def cafe(s):
    s.box('wood',0,.55,0,W,.06,.06,'#6b4a30')
    def st(x,ps,tc='#a37348'):
        rtable(s,x,.75,.34,col=tc)
        for q,nm,t,sp in ps:
            chair(s,x+q*.66,.77,pi/2 if q<0 else -pi/2,'bent','#8a5a36')
            if sp:sip(s,nm,x+q*.63,.75,(pi/2 if q<0 else -pi/2),t)
            else:s.person(nm,x+q*.63,.75,-.01,pi/2 if q<0 else -pi/2,'sit',t);cup(s,x+q*.16,.7,.74)
    st(-3.45,[(-1,'Female_Adult_04',.3,True),(1,'Male_Adult_08',.6,False)]);plate(s,-3.45,.62,.74,.1);pastry(s,-3.45,.62,.755,1,.05,.02,kinds=0)
    st(3.55,[(-1,'Female_Adult_09',.4,False),(1,'Male_Adult_02',.2,True)]);laptop(s,3.45,.7,.74,-pi/2,2);cup(s,3.72,.62,.74)
    rodc(s,-5.2,5.2,.3,2.93) if 0 else None;hang(s,art.menu('FIKA',7,256,384),2.05,1.35,.62,.92,.42,'#8a5a36');sideboard=dresser(s,-.05,1.2,.01,.01,.01) if 0 else None;garland_bulbs(s,(-5.25,.4,2.95),(5.25,.4,2.95),18,.18);backdrop(s,3.6,2.5,0,1.15,'#5f7a6a',1.25,'slat');shelfunit(s,-2.35,1.2,.8,1.75,.3,5,col='#a37348',mat='wood',fill=products(('bag','bag','jar','box'),[['#2b2b2e','#c9a04e'],['#c9a78a','#4a2a18'],['#e9e4da','#7a4a2e'],['#3f5a4c','#e9e4da']]))
    # window counter with stools
    s.box('wood',.35,.5,.98,2.5,.34,.045,'#a37348',b=.008);[s.box('metal',.35+q*1.15,.5,0,.04,.3,.98,BLACKM) for q in(-1,1)];[stool(s,.35+i*.75,1.0,.68) for i in(-1,0,1)]
    s.person('Male_Adult_13',1.1,1.08,.2,-2.6,'sit',.5);cup(s,1.0,.5,1.025);cup(s,-.55,.48,1.025);stackbooks(s,-.2,.5,1.025,3,.2,.27);vase(s,.35,.5,1.025,.2,'#e9e4da',0);[flower(s,(.35+s.u(-.1,.1),.5+s.u(-.05,.05),1.33+s.u(0,.08)),(s.u(-.4,.4),-.4,.7),'daisy','#f5f2ea') for _ in range(7)];[s.rod('leaf',(.35+q*.012,.5,1.18),(.35+q*.045,.5,1.36),.002,'#5c7f42',4) for q in(-2,-1,0,1,2)];leaves(s,[((.35+s.u(-.05,.05),.5,1.25+s.u(0,.08)),rd(s,.2,1.2),.07,.02) for _ in range(12)],'lance',G2)
    plant(s,'monstera',-4.95,.95,0,1.0);plant(s,'ficus',-1.65,.95,0,1.05);plant(s,'snake',5.0,.7,0,.9)
    for x,z in((-5.0,2.35),(-1.9,2.45),(2.35,2.4),(5.0,2.3)):plant(s,'pothos',x,.5,z,.95);[wire(s,x+q*.07,z+.1) for q in(-1,1)]
    hang(s,art.sign('KAFFE',512,150,'#22332c','#e9dcc0'),.35,2.3,1.3,.38,.35)
    for x in(-3.45,3.55):pendant(s,x,.8,H,.95,'dome','#2d4a3e',.18,18)
def restaurant(s):
    for a,b in((-5.15,-2.0),(2.0,5.15)):
        rodc(s,a,b,.3,1.08);
        n=int((b-a)/.8);q=(b-a)/n
        for i in range(n):drape(s,'cloth',a+q*i+.02,a+q*(i+1)-.02,.31,.06,1.07,'#e9e0cc',5,.028)
        for i in range(n*5):s.rod('metal',(a+.08+i*q/5,.3,1.06),(a+.08+i*q/5,.3,1.095),.014,BRASS,8)
    def tab(x,ppl,k=.78):
        with s.at(x,.85):
            cloth4(s,0,0,k,.6)
            for q in(-1,1):chair(s,q*.72,0,pi/2 if q<0 else -pi/2,'uph','#6d3a33');plate(s,q*.24,-.03,.765,.12);glassware(s,q*.12,-.18,.765,.21)
            bottle(s,.05,.12,.765,.31,'#1d2a20');candle(s,-.05,-.05,.765,.3);s.lathe('bulb_20_lamp',-.05,-.05,1.07,[(0,0),(.007,.012),(0,.035)],'#ffb35c',8)
            for q,nm,sp in ppl:
                if sp:s.person(nm,q*.69,0,0,pi/2 if q<0 else -pi/2,'sit',.4,aims=SIP);h=s.hand['R'];glassware(s,h[0]-q*.06,h[1]-.03,h[2]-.03,.2)
                else:s.person(nm,q*.69,0,0,pi/2 if q<0 else -pi/2,'sit',.7)
    for x in(-4.95,-2.15,2.15,4.95):drape(s,'cloth',x-.24,x+.24,.42,1.42,3.05,'#6d3a33',4,.04)
    tab(-3.6,[(-1,'Female_Adult_14',True),(1,'Male_Adult_03',False)]);tab(3.6,[(1,'Female_Adult_01',False)]);tab(0,[])
    plant(s,'olive',-1.75,.7,0,1.45,potm='terra',potc='#b4643e');plant(s,'olive',1.75,.7,0,1.45,potm='terra',potc='#b4643e')
    hang(s,art.menu('MENY',5,256,360),.0,1.55,.5,.7,.42,'#a8823c')
    for x in(-3.6,0,3.6):pendant(s,x,.85,H,.75 if x else .45,'dome','#8a6a30',.17,16,tint=WARM)
    for i in range(5):bottle(s,-4.95+i*.11,.5,1.36-.0,.0001) if 0 else None
def mann(s,nm,x,y,z,rz,tint,ps=RELAX,clip='idle',t=.3,skin='#eceae5'):s.person(nm,x,y,z,rz,clip,t,aims=ps,mann=skin,tint=tint)
def clothes_w(s):
    backdrop(s,-3.7,2.5,.0,2.4,'#d3b7a6');backdrop(s,3.3,2.9,.0,2.4,'#b9c2b3','a',kind='linen') if 0 else backdrop(s,3.3,2.9,.0,2.4,'#aeb8a8',1.15,'linen')
    for x,wd,h in((-3.7,2.0,.16),(3.3,2.6,.16),(-.6,.9,.32)):s.box('lacq',x,.75,0,wd,.8,h,'#f3efe8',b=.008)
    mann(s,'Female_Adult_14',-4.25,.75,.16,.35,'#c9b48f',HIP);mann(s,'Female_Adult_01',-3.25,.7,.16,-.25,'#8a3f45');mann(s,'Female_Adult_09',2.45,.75,.16,.3,'#33343a',RELAX);mann(s,'Female_Adult_05',3.3,.65,.16,-.05,'#e4d8c4',HIP);mann(s,'Female_Adult_13',4.15,.75,.16,-.4,'#6f8272')
    bag(s,-.75,.6,.32,'#8a4a30',.3,.24);shoes(s,-.35,.6,.32,'#c9a78a');bag(s,-3.75,.5,.16,'#2b2b30',.28,.22);shoes(s,2.88,.5,.16,'#7a4a2e',.4);
    # dress form + hanging dresses
    s.rod('metal',(.5,.7,2.05),(1.6,.7,2.05),.012,BRASS);[wire(s,q,2.05,.7) for q in(.55,1.55)]
    for i,c in enumerate(('#b7826f','#e9e4da','#7f8f86')):garment(s,.72+i*.33,.7,2.05,.25,'dress',c,L=1.05,w=.2)
    vase(s,-.62,.85,.32,.55,'#d9cbb8',3,'terra')
    for i in range(14):a=s.u(-.5,.5);t=np.linspace(0,1,8);P=np.stack([-.62+a*t**1.5*.6,.85+s.u(-.1,.1)*t,.85+s.u(.5,.85)*t],1);s.tube('leaf',P,.003,'#b59a6a',4);[s.soft('petal',*(P[-1-(k//3)]+[s.u(-.02,.02),0,-k*.025]),.03,.03,.05,.014,'#e6d6b8',n=3) for k in range(6)]
    hang(s,art.sign('NYHETER',512,96,'#f3efe8','#8a4a40',art.F1),-1.95,2.45,1.35,.25)
    spotrail(s,-4.8,4.8,.45,H,8,14,tgt=lambda x:(x,.8,1.2),col='#f1eee7')
def clothes_m(s):
    backdrop(s,-3.6,2.5,.0,2.35,'#8a5f3e',1.18,'slat');backdrop(s,3.6,2.4,.0,2.35,'#55655c')
    for x,h in((-4.1,.2),(-3.1,.38),(3.0,.2),(4.1,.38)):s.box('wood',x,.75,0,.85,.75,h,'#7a5236',b=.01)
    mann(s,'Male_Adult_03',-4.1,.75,.2,.3,None,RELAX,skin='#3a3b3d');mann(s,'Male_Adult_07',-3.1,.75,.38,-.15,'#b06a35',RELAX,skin='#3a3b3d');mann(s,'Male_Adult_05',3.0,.75,.2,.2,None,RELAX,skin='#3a3b3d');mann(s,'Male_Adult_12',4.1,.75,.38,-.35,'#4f6058',RELAX,skin='#3a3b3d')
    for i,(x,z,c) in enumerate(((-.9,0,.5),(-.25,0,.5),(-.6,.42,.5))):s.box('wood',x,.7,z,.6,.45,.4,'#a37348',b=.006);s.box('matte',x,.473,z+.05,.5,.004,.3,'#5a3a26')
    shoes(s,-.6,.65,.82,'#6a4226',.3,'boot');backpack(s,-1.0,.62,.42,'#c0492f',.0001) if 0 else None;backpack(s,.35,.65,0,'#b06a35',1.15);backpack(s,.85,.7,0,'#39485c',1.0);folded(s,-.08,.68,.4,5,'#51606b')
    s.lathe('lacq',.1,.55,.58,[(0,0),(.06,0),(.06,.2),(.04,.24),(0,.24)],'#39564a',16)
    for i,c in enumerate(('#c0492f','#e9e4da')):s.box('lacq',1.75+i*.14,.8,.0,.085,.02,1.95,c,b=.004,m=Rx(-.05)@Ry(.03*i));s.rod('metal',(1.55+i*.6,.75,0),(1.65+i*.4,.85,1.3),.008,'#8f9396')
    s.tube('lacq',[(-1.75,.8,.0),(-1.7,.85,1.35)],.016,'#b98a5a');s.soft('wood',-1.76,.8,.0,.16,.02,.5,.009,'#b98a5a',n=5)
    hang(s,art.art(1,512,320),.1,1.75,1.5,.95,.5,'#2a2320');plant(s,'fern',1.3,.6,0,1.4)
    spotrail(s,-4.8,4.8,.45,H,8,16,tgt=lambda x:(x,.8,1.2))
def bookshop(s):
    for x,wd in((-3.2,3.2),(2.9,3.4)):
        for j in range(3):
            z=.42+j*.26;y=.5+j*.27;s.box('wood',x,y,0 if j<1 else .42,wd,.27,z if j<1 else z-.42,'#6b4630',b=.006)
            n=int(wd/.25)
            for i in range(n):
                X=x-wd/2+wd*(i+.5)/n;r=s.rng.random();c=s.pick(BOOKS)
                if r<.5:
                    m=Rx(-.22);hh=s.u(.2,.27);s.box('matte',X,y+.02,z+.005,hh*.68,.028,hh,c,m=m,b=.002);l=s.pick('#efe9dc','#c9a24b','#22262a','#d98c7a');s.box('matte',X,y+.0+hh*.0,z+hh*.55,hh*.45,.031,hh*.22,l,m=m) ;s.box('matte',X,y-.012,z+hh*.2,hh*.3,.01,hh*.06,l,m=m)
                elif r<.9:
                    for q in range(s.rng.randint(2,6)):s.box('matte',X+s.u(-.005,.005),y,z+q*.029,.165,.22,.028,s.jit(c,.003,.03),b=.002)
                else:vase(s,X,y,z,.2)
    bookcase(s,-4.35,1.25,.9,2.3,.3,'#6b4630',7,mat='wood');bookcase(s,4.0,1.25,.9,2.3,.3,'#6b4630',7,mat='wood');bookcase(s,1.75,1.25,.9,2.3,.3,'#6b4630',7,mat='wood')
    armchair(s,.0,.85,.35,'#6d3a2a');floorlamp(s,-.75,1.0,1.6,power=10);stackbooks(s,.72,.7,0,9,.22,.3);R.globe(s,.72,.7,.28);plant(s,'palm',4.95,.9,0,1.2)
    for i in range(9):
        x=-4.6+i*1.15+s.u(-.15,.15);z=s.u(1.75,2.35);wire(s,x,z+.1,.5)
        c=s.pick(BOOKS);[s.box('matte',x+q*.075,.5,z,.15,.012,.22,c,m=Ry(0)@Rz(q*.5)) for q in(-1,1)];[s.box('matte',x+q*.07,.485-.006*k,z+.01,.14,.004,.2,'#f1ebdc',m=Rz(q*(.35-.1*k))) for q in(-1,1) for k in range(3)]
    hang(s,art.sign('BÖCKER',512,130,'#2f4a45','#e9dcc0'),0,2.45,1.6,.4)
def bread(s,x,y,lean):
    t=np.linspace(0,1,24);h=s.u(.62,.74);P=np.stack([x+lean*2*t,y+0*t,.2+h*t],1);s.tube('terra',P,.034*np.sqrt(np.clip(1-(2*t-1)**6,.05,1))*(1+.05*np.sin(t*38)),s.jit('#b98042',.01,.1),12)
    for k in(9,13,17,21):p=P[k];s.soft('matte',p[0],p[1]-.03,p[2]-.02,.03,.012,.05,.005,'#e3c08a',n=3,m=Ry(.5))
def grocery(s):
    fr=FR
    for x,nx in((-3.3,6),(3.2,6)):
        for j in range(3):
            z=.38+j*.3;y=.45+j*.3;s.box('wood',x,y+.02,0,nx*.55,.32,z-.02 if j==0 else .02,'#7a5638') ;s.box('wood',x,y+.12,max(0,z-.32),nx*.55,.06,.3,'#7a5638')
            for i in range(nx):
                if s.rng.random()<.1:continue
                f=s.rng.choice(fr);crate(s,x-nx*.55/2+.55*(i+.5),y,z,.5,.32,.13,f[0],f[1],.38,shape=f[2])
                if s.rng.random()<.7:tentcard(s,x-nx*.55/2+.55*(i+.5),y-.2,z+.02,s.pick('19:-','25:-','29:-','12:-'),'#f7e27a',w=.13,h=.08)
    for x in(-3.3,3.2):
        s.box('wood',x,.8,1.72,3.3,.3,.035,'#7a5638');[wire(s,x+q*1.6,1.72,.8) for q in(-1,1)];products(('jar','bottle','can','box'),PACK,.97)(s,0,x-1.6,x+1.6,.66,1.755,.33,.25)
    # bread baskets & flowers & drinks
    for i in range(3):
        basket(s,-.75+i*.55,.7,0,.22,.45);[bread(s,-.75+i*.55+q*.042,.7+s.u(-.1,.1),q*.045) for q in(-3,-2,-1,0,1,2,3)]
    hang(s,art.sign('REA',256,150,'#c5402f','#ffffff'),-4.2,2.35,.95,.55);hang(s,art.sign('FRUKT & GRÖNT',640,130,'#3f7a5a','#f4f1ea'),0,2.45,2.3,.46);hang(s,art.sign('ÖPPET',512,150,'#f4f1ea','#3f7a5a'),4.2,2.4,1.2,.35)
    s.person('Female_Adult_15',1.35,1.15,0,2.6,'idle2',.4)
def salon(s):
    # half height slatted screen
    for a,b in((-5.1,-2.4),(2.6,5.1)):
        n=int((b-a)/.075);[s.box('wood',a+(i+.5)*(b-a)/n,.6,.12,.045,.03,1.18,s.jit('#b98a5a',.008,.06),b=.003) for i in range(n)];[s.box('wood',(a+b)/2,.6,z,b-a,.045,.05,'#a3754a',b=.004) for z in(.1,1.28)];[s.box('wood',q,.6,0,.07,.09,1.33,'#a3754a',b=.006) for q in(a,b)]
    pal=[['#e9e4da','#8a6a4a'],['#2b2b2e','#c9a04e'],['#7f9680','#f2efe2'],['#d9b9a8','#ffffff'],['#c9d6d8','#39485c'],['#8a5a50','#f3e9df']]
    # glass shelves on wires
    for x,wd in((-3.75,2.0),(3.85,1.9)):
        for z in(1.55,1.95,2.35):
            s.box('glass',x,.5,z,wd,.24,.012);s.box('metal',x,.38,z,wd,.006,.012,'#c9c9c9');products(('bottle','tube','jar','bottle'),pal,.85)(s,0,x-wd/2+.05,x+wd/2-.05,.4,z+.013,.3,.18)
        [wire(s,x+q*(wd/2-.05),1.55) for q in(-1,1)]
    backdrop(s,-.4,2.6,.0,2.35,'#d9c0b2');hang(s,art.art(3,384,512),-.95,.95,1.0,1.35,.5,BRASS);plant(s,'palm',1.35,.8,0,1.3);plant(s,'monstera',-2.0,.85,0,1.0);hang(s,art.sign('HÅR',384,150,'#e9e1d8','#7a4a40'),1.2,2.4,.95,.37)
    R.salonchair(s,.35,.9,.5,'#6a4a3a')
def pharmacy(s):
    WP=[['#f4f4f0','#3f8a7a'],['#e6f0f2','#2f6f8f'],['#f7f3ea','#c98a4a'],['#dfe9dc','#5a8a5a'],['#f3e6e4','#b5566a'],['#cfe0ea','#ffffff'],['#5fa595','#ffffff'],['#e0b86a','#ffffff']]
    for x,wd in((-3.4,2.8),(3.5,2.6)):
        for j in range(3):
            z=.4+j*.25;y=.45+j*.28;w=wd-.25*j;s.box('lacq',x,y,0,w,.3,z,'#f6f6f3',b=.006);products(('box','bottle','tube','jar','small'),WP,.8)(s,0,x-w/2+.06,x+w/2-.06,y-.1,z,.3,.18)
    backdrop(s,0,2.0,0,1.5,'#cfe2dc') if 0 else None
    s.box('lacq',0,.75,0,1.7,.45,.85,'#dcebe6',b=.008)
    for i in range(5):
        x=-.64+i*.32;s.cyl('lacq',x,.7,.85,.05,.1+.09*(i%3),'#ffffff',18)
        with s.at(x,.68,.96+.09*(i%3),0,1.9):glasses(s,0,0,0)
    for x,i in((-3.4,1),(3.5,4)):hang(s,art.art(i+(5 if i==1 else 0),384,512),x-.62,1.35,1.1,1.5);hang(s,art.sign('HUDVÅRD' if i==1 else 'SYNTEST',384,512,'#5fa595','#ffffff',fs=.12),x+.62,1.35,1.1,1.5)
    s.box('bulb_1.6_lamp',0,.45,1.85,.72,.06,.24,'#3fae7c');s.box('bulb_1.6_lamp',0,.451,1.61,.24,.06,.72,'#3fae7c');[wire(s,q,2.0,.45) for q in(-.3,.3)]
    plant(s,'snake',-1.55,.8,0,1.05);plant(s,'ficus',1.55,.85,0,1.1)
def florist(s):
    for x,wd,k in((-3.5,3.0,0),(3.4,3.2,3)):
        for j in range(3):
            z=.0+j*.3;y=.42+j*.32
            if z:s.box('wood',x,y,0,wd,.3,z,'#8a6a4a',b=.006)
            n=int(wd/.32)
            for i in range(n):bucket(s,x-wd/2+wd*(i+.5)/n+s.u(-.02,.02),y,z,k+i*3+j*5,13,.26,.12,s.pick('#6d757a','#3f4a45','#b9b3a4','#8f9a8c'),st=s.u(.22,.36))
    s.box('wood',0,.7,0,1.5,.5,.55,'#8a6a4a',b=.008);plant(s,'orchid',-.5,.65,.55,1.3);plant(s,'fern',0,.65,.55,1.2);plant(s,'pelargonium',.5,.62,.55,1.25);plant(s,'olive',-1.45,.8,0,1.5);plant(s,'banana',1.35,.95,0,1.2)
    [plant(s,s.pick('pelargonium','succulent','herb'),-.55+i*.37,.42,0,1.2) for i in range(4)]
    for i in range(8):
        x=-4.7+i*1.33;z=2.15+(i%3)*.14;plant(s,['pothos','fern'][i%2],x,.5,z,1.0);[wire(s,x+q*.075,z+.1) for q in(-1,1)]
    hang(s,art.sign('BLOMMOR',512,120,'#f1ece0','#3f5a45',art.F1),0,1.78,1.5,.35,.3)
def antiques(s):
    s.box('wood',0,.7,0,W-.4,.85,.08,'#a87848',b=.01)
    with s.at(0,0,.08):
        armchair(s,-3.6,.75,.45,'#a5673f');floorlamp(s,-4.55,.9,1.65,power=9);rtable(s,-2.65,.7,.27,.5,'#7a4a2c',base='wood',bc='#7a4a2c');vase(s,-2.72,.7,.5,.3,'#3d5a68',1);candle(s,-2.52,.65,.5,.3)
        dresser(s,.05,1.0,1.3,.78,.45,col='#7a4a2c',rows=3,cols=2);tablelamp(s,-.35,.75,.78,.52,power=5);vase(s,.25,.75,.78,.26,'#b5653f',0);vase(s,.45,.7,.78,.16,'#e9e4da',4);chair(s,1.35,.75,-.5,'bent','#3a271c')
        with s.at(2.9,1.0):clock(s,0,0)
        chair(s,3.9,.75,.5,'uph','#46606a');table(s,4.6,.75,.6,.5,.55,'#8a5a36');stackbooks(s,4.6,.72,.55,4);globe=R.globe(s,4.62,.72,.68);bowl(s,2.2,.6,0,.2);basket(s,-1.5,.7,0,.24,.35)
        [s.rod('matte',(-1.5+s.u(-.1,.1),.7,.2),(-1.5+s.u(-.2,.2),.7+s.u(-.1,.1),.75),.03,s.pick('#e9e2d4','#b5653f','#46606a'),12) for _ in range(5)]
    for i,(x,z,a,b) in enumerate(((-2.3,1.75,.75,.95),(-1.35,2.05,.55,.7),(1.55,1.7,.7,.9),(4.45,1.75,.8,.8))):
        [wire(s,x+q*a*.4,z+b,.6) for q in(-1,1)];pic(s,i*5+2,x,.6,z,a,b,s.pick('#a8823c','#2a2320'),.04)
    rugx=art.wallpaper('rug','#8a3b2c','#d8c3a0','#24384a');s.pic(rugx,-3.4,1.2,.9,1.5,2.0,mat='imgx');s.rod('wood',(-4.25,1.2,2.9),(-2.55,1.2,2.9),.02,'#7a4a2c');wardrobe(s,2.05,1.3,.9,2.0,.4,col='#8fa095') if 0 else None
    chandelier(s,.1,.75,H,.75,12,r=.33);pendant(s,3.7,.7,H,.6,'dome','#d9a441',.17,10)
def agency(s):
    k=0
    for x0,nx in((-4.6,6),(1.9,6)):
        for i in range(nx):
            x=x0+i*.54
            for q in(-.19,.19):wire(s,x+q,.75,.45)
            for j in range(4):
                if j==3 and i in(0,nx-1) and 0:continue
                z=.82+j*.52;s.box('glass',x,.45,z,.4,.008,.49);s.pic(art.sheet(k%23),x,.442,z+.025,.34,.44);k+=1
    s.box('wood',-3.25,.7,0,3.3,.45,.4,'#c4a680',b=.008);s.box('wood',3.25,.7,0,3.3,.45,.4,'#c4a680',b=.008)
    for i,p in enumerate(('succulent','fern','pelargonium')):plant(s,p,-4.4+i*1.1,.7,.4,1.2);plant(s,('orchid','succulent','fern')[i],2.2+i*1.1,.7,.4,1.1)
    stackbooks(s,-2.7,.7,.4,4);plant(s,'monstera',0,.85,0,1.15);plant(s,'olive',-1.2,.9,0,1.4);hang(s,art.sign('MÄKLERI',512,130,'#33505c','#f4f1ea'),0,2.35,1.5,.38);hang(s,art.sign('TILL SALU',512,150,'#f4f1ea','#9c3b2e'),.0,1.85,.95,.28)
def bikeshop(s):
    backdrop(s,-3.1,2.7,0,2.1,'#a37348',1.2,'slat');hang(s,art.art(8,512,320),3.0,1.3,1.5,.95,1.0,'#1b1b1d')
    s.box('wood',-3.1,.75,0,2.3,.6,.16,'#8a5a36',b=.01);bike(s,-3.1,.7,.16,.12,'#39564a','city');bike(s,2.95,.75,0,pi-.12,'#c0492f','race');bike(s,.2,.8,1.6,.05,'#e0c050','race');[wire(s,q,2.35,.8) for q in(-.1,.45)]
    with s.at(-.2,.7):
        for i in range(3):s.box('wood',-.4+i*.62,0,0,.58,.5,[.45,.75,.45][i],'#a37348',b=.008);helmet(s,-.4+i*.62,0,[.45,.75,.45][i],['#c0492f','#e9e4da','#2f5a8a'][i])
    shoes(s,.85,.45,0,'#e9e4da');backpack(s,-1.25,.7,0,'#2f5a8a',1.05);mann(s,'Male_Adult_10',4.75,.8,0,-.3,None,RELAX,skin='#3a3b3d');mann(s,'Male_Adult_08',-4.8,.85,0,.35,'#c9983f',RELAX,skin='#3a3b3d')
    hang(s,art.sign('CYKLAR',512,140,'#2b2f31','#e9e4da'),-3.0,2.35,1.6,.44);hang(s,art.sign('SERVICE',512,140,'#d98a35','#ffffff'),3.0,2.35,1.6,.44)
    a=np.linspace(0,2*pi,41)[:-1]
    for x in(1.75,2.0):s.tube('matte',np.stack([x+.0*a+.33*np.cos(a)*.25,.7+.33*np.cos(a),1.9+.33*np.sin(a)],1),.018,'#1c1d1f',8,True);wire(s,x,2.22,.7)
FN=[cafe,restaurant,clothes_w,clothes_m,bookshop,grocery,salon,pharmacy,florist,antiques,agency,bikeshop]
def lights(s,W,H,k=1.35,y=-5):
    s.world((.85,.91,1),.42);s.light('AREA',-1.5,y,H*1.25,120*W/3*k,(.97,.98,1),W*.8,3.2,target=(0,.5,H*.45),g='day');s.light('AREA',0,.2,H+.9,16*W*k,NEUT,W,1.4,g='day')
if __name__=='__main__':
    ids=[int(i) for i in sys.argv[1].split(',')];k=float(sys.argv[2]);spp=int(sys.argv[3]);out=sys.argv[4]
    for i in ids:
        p=f'{out}/shop_front_{i:02d}.png'
        if os.path.exists(p) and out.endswith('cells'):continue
        t=time.time();s=Scene(300+i);FN[i](s);lights(s,W,H);s.flush();s.mode(True);s.setup(int(1536*k),int(448*k),spp,True,bounces=4);s.cam_ortho(W,H);s.render(p)
        a=np.asarray(Image.open(p))[...,3]/255;print(i,FN[i].__name__,round(time.time()-t),'s transparent',round(1-a.mean(),2),flush=True)
