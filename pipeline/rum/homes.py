"""24 flats: room 3.3 x 2.75 x 4.2 m; day and evening from the same model. homes.py ids scale spp out"""
import sys;sys.path.insert(0,'/home/claude/rooms')
from props import *
import shops as R
import time
W,H,D=3.3,2.75,4.2;w=W/2
def side(s,sg,y,fn):
    with s.at(sg*w,y,0,-pi/2 if sg>0 else pi/2):fn()
def mute(c,k=.62):
    if not isinstance(c,str):return c
    r=np.array([int(c[i:i+2],16) for i in(1,3,5)],float);g=r.mean();return '#%02x%02x%02x'%tuple(int(v) for v in g+(r-g)*k)
def hangcoat(s):coathooks(s,0,0,1.6,.8)
def near(s,items):
    for sg,y,k in items:
        def f():
            i=int(y*100+sg*7+s.rng.randint(0,40))
            if k=='pic':pic(s,i,0,0,1.25,.6,.8,s.pick('#2a2320','#a37348','#a8823c'))
            elif k=='pics':[pic(s,i+q*3,-.28+q*.56,0,1.3,.42,.55,'#2a2320') for q in(0,1)]
            elif k=='shelf':shelfs(s,0,1.35,2,.8,.4,s.pick('#a37348','#e4d3b5'))
            elif k=='sconce':R.sconce(s,0,0,1.75,p=9)
            elif k=='mirror':s.box('lacq',0,-.012,.5,.62,.024,1.55,s.pick('#a8823c','#2a2320'),b=.006);s.box('mirror',0,-.03,.55,.52,.012,1.45,'#dfe0dd')
            elif k=='rad':radiator(s,0,0,.9)
            elif k=='coat':hangcoat(s)
            elif k=='low':dresser(s,0,0,.8,.7,.3,col=s.pick('#a37348','#e9e4da','#7a4a2c'),rows=2);vase(s,-.2,-.15,.7,.24);stackbooks(s,.2,-.15,.7,3)
            elif k=='case':bookcase(s,0,0,.8,1.9,.26,s.pick('#f1eee7','#8a5a36'),6)
            elif k=='plant':plant(s,s.pick('ficus','snake','palm','olive'),0,-.25,0,.95)
        side(s,sg,y,f)
NEAR=[[(-1,1.3,'pics'),(1,1.95,'rad') ],[(1,1.2,'pics'),(-1,1.2,'plant')],[(1,1.3,'low'),(-1,1.3,'coat')],[(-1,1.0,'plant'),(1,1.6,'low')],[(1,1.4,'case'),(-1,1.5,'pics')],[(1,1.2,'shelf'),(-1,1.3,'pic')],[(-1,1.5,'low'),(1,1.4,'pics')],[(-1,1.3,'mirror'),(1,1.2,'pic')],[(-1,1.1,'pics'),(1,1.2,'plant')],[(1,1.2,'mirror'),(-1,1.0,'pic')],[(-1,1.1,'pics'),(1,1.3,'case')],[(-1,1.3,'low'),(1,1.4,'rad')],[(-1,1.1,'plant'),(1,1.3,'pics')],[(1,1.2,'pic'),(-1,1.4,'low')],[(-1,1.2,'shelf'),(1,1.1,'pic')],[(-1,1.2,'mirror')],[(-1,1.5,'case'),(1,1.2,'plant')],[(1,1.8,'rad')],[(-1,1.3,'rad')],[(-1,1.2,'coat'),(1,1.2,'low')],[(1,1.2,'pic')],[(1,1.2,'plant')],[(1,2.4,'pic'),(1,1.3,'pic')],[(-1,1.1,'plant'),(1,1.3,'pic')]]
def old(s,wall='#efece4',left=None,right=None,back=None,floor='herring',fc='#b08050',doors=(),**k):
    """turn-of-the-century room: stucco, high skirting"""
    wall,left,right,back=map(mute,(wall,left,right,back))
    shell(s,W,H,D,wall,left=left,right=right,back=back,cornice=.15,skirt=.2,doors=doors,**k);rosette(s,0,2.1,H,.3)
    herring(s,-w,w,0,D,fc,.08,.42) if floor=='herring' else planks(s,-w,w,0,D,fc,.16,2.6)
def new(s,wall='#f0eee9',fc='#c9a67c',doors=(),**k):
    k={a:(mute(b) if a in('back','left','right') else b) for a,b in k.items()};wall=mute(wall);shell(s,W,H,D,wall,skirt=.07,doors=doors,**k);planks(s,-w,w,0,D,fc,.14,1.9)
def live1(s):
    old(s,'#e2d8c8',doors=[(1.1,.8,2.1,'panel')]);sofa(s,-.45,3.72,1.95,0,'#7d868a',cush=['#b5653f','#e4dccb','#4b6b72']);pic(s,3,-.95,D-.01,1.35,.55,.75);pic(s,8,-.3,D-.01,1.35,.55,.75);pic(s,16,.3,D-.01,1.4,.4,.55)
    rug(s,-.1,2.4,2.2,1.6,path=art.wallpaper('rug','#8a5a50','#e4d8c2','#c9b9a0'));rtable(s,-.3,2.5,.42,.4,'#8a5a36',base='wood',bc='#8a5a36');stackbooks(s,-.4,2.5,.4,3);vase(s,-.12,2.45,.4,.18)
    side(s,-1,2.6,lambda:bookcase(s,0,0,1.5,2.1,.3,rows=6));floorlamp(s,.72,3.85,1.6,power=26);side(s,1,2.4,lambda:(dresser(s,0,0,1.2,.7,.4,col='#8a5a36',rows=2),tablelamp(s,.35,-.2,.7,.42,power=8),pic(s,12,-.1,0,1.2,.7,.9)));plant(s,'ficus',1.3,1.35,0,1.0)
def live2(s):
    new(s,'#8f9f86',ceil='#f3f1ec');sofa(s,-.2,3.7,2.1,0,'#8a5230','leather',cush=['#e4d8c2','#39485c']);pic(s,1,-.2,D-.01,1.35,1.2,.85,'#a37348',.001);rug(s,0,2.5,2.4,1.7,'#d9cdb8')
    rtable(s,-.2,2.55,.4,.38,'#e9e4da',mat='marble');cup(s,-.1,2.5,.38);plant(s,'palm',1.25,3.6,0,1.25);floorlamp(s,-1.4,3.8,1.6,'arm',base=BRASS,power=30);side(s,1,2.2,lambda:(shelfs(s,0,1.5),dresser(s,0,0,1.5,.55,.38,col='#c9a273',rows=1,cols=3),vase(s,-.4,-.2,.55,.3)));side(s,-1,2.4,lambda:(armch(s),pic(s,19,.0,0,1.3,.8,1.0,'#e9e4da')));pendant(s,0,2.4,H,.65,'paper',r=.25,power=30)
def armch(s):armchair(s,0,-.55,.0,'#d8cfbc','fabric')
def shelfs(s,x,z0,n=2,wd=1.2,gap=.42,col='#a37348'):
    for i in range(n):
        z=z0+i*gap;s.box('wood',x,-.12,z,wd,.22,.028,col,b=.004);a=x-wd/2+.03;books(s,a,a+wd*s.u(.4,.7),-.21,z+.028,.26,.17);vase(s,x+wd*.35,-.12,z+.028,.2)
def live3(s): # TV evening
    new(s,'#3d5266',ceil='#eeece6',doors=[(-1.1,.8,2.1,'panel')]);dresser(s,.45,D-.02,1.7,.45,.42,col='#c9a273',rows=1,cols=3);tv(s,.45,D-.25,.52,1.25,0,4,3.2);s.light('AREA',.45,D-.35,.9,16,(.45,.65,1),1.2,.65,rot=(-pi/2,0,0),g='tv')
    with s.at(-.2,1.85,0,pi-.12):sofa(s,0,0,1.9,0,'#b9ad98',cush=['#3d5266','#c98a4a'],low=.12)
    rug(s,.2,2.9,2.0,1.3,'#8a6a58');plant(s,'snake',1.4,3.75,0,1.1);side(s,1,2.5,lambda:shelfs(s,0,1.3,3,1.3,.38,'#c9a273'));side(s,-1,2.4,lambda:pic(s,5,0,0,1.2,.9,1.1));floorlamp(s,-.45,3.9,1.5,power=7)
def live4(s): # kakelugn
    old(s,'#f1eee6',floor='planks',fc='#a87848',doors=[(.75,.95,2.2,'open')]);kakelugn(s,-1.1,3.72,H-.12,.42,'#dfe4dc');armchair(s,-.55,2.3,.9,'#6f7f68','fabric');armchair(s,1.05,2.35,-.9,'#6f7f68','fabric');rtable(s,.25,2.35,.3,.52,'#6b4630',base='wood',bc='#6b4630');vase(s,.25,2.35,.52,.22);rug(s,.2,2.4,2.4,1.8,path=art.wallpaper('rug','#7a2f2a','#d8c3a0','#24384a'))
    side(s,-1,2.0,lambda:(dresser(s,0,0,1.0,.85,.42,col='#7a4a2c',rows=3),candle(s,-.3,-.2,.85),candle(s,.3,-.2,.85),pic(s,8,0,0,1.3,.8,.95,'#a8823c')));side(s,1,3.0,lambda:[pic(s,i*7+2,-.45+i*.8,0,1.25,.6,.8,'#a8823c') for i in range(2)]);chandelier(s,0,2.1,H,.7,48,r=.3);plant(s,'palm',1.35,3.85,0,1.05)
def kit1(s):
    new(s,'#eceae4',back='#c4cec8',fc='#b98a5a');cabinets(s,-.0,D-.0,3.0,col='#f1efe9',top='#3a3a3a',sink=1,oven=3,hood=3,splash=lambda s,a,b,c,d:walltiles(s,a,b,c,d,-.001,'#e4e8e4'));side(s,-1,3.05,lambda:fridgewhite(s,-.0,0));table(s,.55,2.0,1.1,.75,.74,'#c9a273');chair(s,.2,2.6,.1,'shell','#e9e4da');chair(s,.9,2.6,-.1,'shell','#7f9680');chair(s,.55,1.35,pi,'shell','#e9e4da');bowl_(s,.55,2.0,.74);pendant(s,.55,2.0,H,1.05,'dome','#2b3036',.2,26);side(s,1,2.6,lambda:(pic(s,4,0,0,1.35,.6,.8),shelfs(s,1.0,1.5,1,.6)));plant(s,'herb',.75,3.75,.905)
def bowl_(s,x,y,z):
    R.bowl(s,x,y,z,.15);[s.soft('lacq',x+.07*math.cos(a),y+.07*math.sin(a),z+.05+s.u(0,.03),.075,.075,.07,.034,s.pick('#c9382a','#d99a2b','#8aa63a'),n=4) for a in np.linspace(0,5.4,6)]
def kit2(s):
    old(s,'#ead9b0',floor='planks',fc='#8a6240');cabinets(s,-.3,D,2.4,col='#7f9478',top='#a37348',topm='wood',sink=1,oven=2,shaker=True,handle=BRASS,open_shelf=1,splash=lambda s,a,b,c,d:walltiles(s,a,b,c,d,-.001,'#f1ede2',.12,.12,off=0));s.rod
    rtable(s,.35,2.15,.5,.74,'#8a5a36',base='wood',bc='#5a3a26');chair(s,-.35,2.2,pi/2,'bent','#3a271c');chair(s,1.0,2.2,-pi/2,'bent','#3a271c');chair(s,.4,2.85,0,'bent','#3a271c');vase(s,.35,2.15,.74,.2);[flower(s,(.35+s.u(-.12,.12),2.15+s.u(-.1,.1),1.05+s.u(0,.1)),(s.u(-.4,.4),-.4,.7),'tulip','#d8a03a') for _ in range(8)]
    pendant(s,.35,2.15,H,.95,'dome','#7f9478',.22,30);side(s,-1,2.4,lambda:(wardrobe(s,0,0,1.0,2.0,.42,col='#7f9478'),));side(s,1,3.2,lambda:fridgewhite(s,0,0,col='#e9e0c8',h=1.6));side(s,1,2.0,lambda:pic(s,3,0,0,1.4,.6,.8));rug(s,-.3,3.1,1.8,.6,'#b5806a')
def kit3(s):
    new(s,'#e9e2d6',fc='#a07850',back='#b5674a');cabinets(s,.0,D,3.25,col='#39434a',top='#e9e6df',topm='marble',sink=1,oven=3,upper=False,splash=lambda s,a,b,c,d:walltiles(s,a,b,c,1.45,-.001,'#f3efe6',.1,.1,off=0))
    with s.at(0,D):
        for z in(1.55,1.95):
            s.box('wood',0,-.14,z,2.9,.24,.035,'#a37348',b=.005)
            for i in range(14):
                x=-1.35+i*.2;k=s.rng.randint(0,3);(cup(s,x,-.14,z+.035,s.pick('#e9e4da','#3d5a68','#d9a441'),False,False,1.2) if k<2 else vase(s,x,-.14,z+.035,.2) if k==2 else plant(s,'herb',x,-.14,z+.035,.8))
        s.box('bulb_6_lamp',0,-.2,1.543,2.7,.015,.006,'#ffe2b6');s.light('AREA',0,-.18,1.53,22,WARM2,2.7,.05,g='lamp')
    s.box('lacq',0,2.45,0,1.7,.65,.88,'#39434a',b=.006);s.box('marble',0,2.42,.88,1.85,.8,.04,'#e9e6df',b=.006);[stool(s,-.5+i*.5,1.9,.66,'#a37348') for i in range(3)];bowl_(s,.4,2.45,.92);bottle(s,-.4,2.5,.92);[pendant(s,x,2.45,H,1.0,'bulb',power=14) for x in(-.55,0,.55)]
    side(s,-1,3.0,lambda:pic(s,11,0,0,1.3,.8,1.0));side(s,1,2.8,lambda:pic(s,6,0,0,1.3,.8,1.0));plant(s,'ficus',1.35,3.2,0,1.0)
def bed1(s):
    new(s,'#e6dfd2',matb='imgx:'+art.wallpaper('bot','#d5d8c8','#8a9c84','#b98a6a',seed=7));bed(s,0,3.1,1.6,2.0,0,'#c9a273',duvet='#dcdcd6',throw='#8f9a8c',pill=['#f1eee7','#b5a48c'],head='uph',hc='#a59a88');[(dresser(s,q*1.18,D-.02,.45,.5,.38,col='#c9a273',rows=2,cols=1),tablelamp(s,q*1.18,3.98,.5,.42,power=11)) for q in(-1,1)];pic(s,1,0,D-.01,1.4,1.1,.75,'#c9a273');side(s,1,2.3,lambda:wardrobe(s,0,0,1.5,2.3,.5,n=3));side(s,-1,2.3,lambda:(pic(s,3,0,0,1.2,.7,.9),chair(s,.0,-.35,0,'uph','#8f9a8c')));rug(s,0,2.0,2.4,1.3,'#d8cfc0');pendant(s,0,2.6,H,.5,'paper',r=.22,power=9)
def bed2(s):
    old(s,'#8fa5b2',floor='planks',fc='#b98a5a',doors=[(1.05,.8,2.1,'panel')]);bed(s,-.55,3.12,1.4,2.0,0,'#e9e4da',duvet='#e9e6de',throw='#c98a4a',pill=['#f1eee7','#39536a','#c98a4a']);dresser(s,.45,D-.02,.42,.52,.36,col='#e9e4da',rows=2,cols=1,mat='lacq');tablelamp(s,.45,4.0,.52,.42,power=15);pic(s,10,-.85,D-.01,1.35,.55,.7);pic(s,17,-.2,D-.01,1.35,.55,.7);side(s,-1,2.0,lambda:(dresser(s,0,0,1.0,.8,.42,col='#8a5a36'),s.box('mirror',0,-.03,1.1,.6,.012,.9,'#dfe0dd'),s.box('wood',0,-.012,1.05,.7,.02,1.0,'#a8823c')));side(s,1,2.4,lambda:bookcase(s,0,0,1.1,1.9,.28));chandelier(s,0,2.1,H,.65,14,r=.24);rug(s,.3,2.2,1.6,1.4,path=art.wallpaper('rug','#39536a','#c9b08a','#e4dccb'))
def bed3(s):
    new(s,'#c07a5a',fc='#b98a5a',left='#efe8dc',right='#efe8dc');bed(s,.25,3.12,1.6,2.0,0,'#5a3a26',duvet='#efe9dd',throw='#6f7f68',pill=['#f3efe6','#c07a5a']);dresser(s,-.85,D-.02,.45,.5,.38,col='#5a3a26',rows=2,cols=1);[pendant(s,x,3.95,H,1.35,'globe',r=.09,power=9) for x in(-.85,1.38)];side(s,-1,2.4,lambda:wardrobe(s,0,0,1.6,2.35,.55,n=3,col='#e4dccb'));plant(s,'monstera',1.3,2.1,0,.9);pic(s,4,.25,D-.01,1.45,.95,.65,'#5a3a26');floorlamp(s,1.45,2.6,1.5,power=14)
def study1(s):
    old(s,'#8a9688',fc='#9a6a42');
    for i in range(3):bookcase(s,-1.09+i*1.09,D-.0,1.08,2.45,.32,'#5e3d28',7,mat='wood',back='#3a271c')
    side(s,-1,2.7,lambda:bookcase(s,0,0,1.6,2.45,.3,'#5e3d28',7,mat='wood',back='#3a271c'));table(s,.35,2.7,1.5,.75,.75,'#6b4630');officechair(s,.35,3.3,0,'#5a3a26');tablelamp(s,.85,2.75,.75,.45,'#5f8a6a',BRASS,power=13,mat='metal');stackbooks(s,-.1,2.75,.75,4,.2,.28);laptop(s,.35,2.65,.75,pi);armchair(s,-.85,1.7,2.6,'#6d3a2a');rug(s,.2,2.3,2.3,1.9,path=art.wallpaper('rug','#7a2f2a','#c9a24b','#24384a'));side(s,1,2.6,lambda:[pic(s,i*3+1,-.4+i*.8,0,1.3,.65,.85,'#a8823c') for i in range(2)]);chandelier(s,0,2.1,H,.6,24,r=.25)
def study2(s):
    new(s,'#efece5',back='#c9983f');table(s,.2,3.75,1.5,.65,.74,'#e4d3b5');monitor(s,.2,3.8,.74,0,2);officechair(s,.3,3.05,pi-.3,'#3a4046');tablelamp(s,.8,3.85,.74,.42,power=12);shelf=lambda:shelfs(s,0,1.4,2,1.3,.4,'#c9a273')
    with s.at(.1,D):shelfs(s,0,1.55,2,1.4,.38,'#e4d3b5')
    side(s,-1,3.0,lambda:bookcase(s,0,0,1.6,1.9,.3,rows=5));side(s,1,2.6,lambda:(pic(s,2,-.4,0,1.2,.7,.9),pic(s,13,.45,0,1.3,.6,.8)));plant(s,'monstera',-1.2,3.75,0,.95);rug(s,.1,2.5,1.8,1.4,'#a5a598');pendant(s,0,2.2,H,.6,'drum','#efe3cc',.22,22);R.bike(s,.0,.0,0) if 0 else None;chair(s,1.2,2.0,-pi/2,'shell','#c9983f')
def dine1(s):
    old(s,'#dcc6b6',doors=[(-1.0,.85,2.15,'open')]);table(s,.1,2.55,1.7,.85,.74,'#a37348');[chair(s,.1+a,2.55+b,r,'shell',c) for a,b,r,c in((-.5,.6,0,'#e9e4da'),(.1,.6,0,'#7f9680'),(.65,.6,0,'#e9e4da'),(-.5,-.62,pi,'#2b2b2e'),(.1,-.62,pi,'#e9e4da'),(.65,-.62,pi,'#e9e4da'))];bowl_(s,.1,2.55,.74);candle(s,-.3,2.55,.74);candle(s,.5,2.55,.74);pendant(s,.1,2.55,H,.85,'paper',r=.3,power=46);side(s,1,2.8,lambda:(dresser(s,0,0,1.6,.75,.42,col='#c9a273',rows=1,cols=3),tablelamp(s,.55,-.2,.75,.42,power=8),pic(s,0,-.1,0,1.2,.9,1.1)));pic(s,14,.65,D-.01,1.2,.9,1.15,'#e9e4da');side(s,-1,2.2,lambda:pic(s,12,0,0,1.2,.75,1.0));rug(s,.1,2.55,2.4,1.9,'#b9b2a2')
def dine2(s):
    old(s,'#3f5a4c',floor='planks',fc='#9a6a42',rail=.95,railc='#e9e4da',doors=[(1.05,.85,2.15,'panel')]);R.cloth4(s,-.1,2.5,1.5,.85);[chair(s,-.1+a,2.5+b,r,'wood','#5a3a26','#c4a06a') for a,b,r in((-.4,.6,0),(.35,.6,0),(-1.0,0,pi/2),(1.0,0,-pi/2))];[plate(s,-.5+i*.4,2.35,.765,.12) for i in range(3)];candle(s,-.1,2.55,.765,.35);chandelier(s,-.1,2.5,H,.85,52,r=.34);dresser(s,-.6,D-.02,1.3,.85,.42,col='#5a3a26',rows=2);tablelamp(s,-1.05,3.98,.85,.45,power=9);vase(s,-.3,3.98,.85,.3);pic(s,1,-.6,D-.01,1.5,.95,.75,'#a8823c');side(s,1,2.6,lambda:[pic(s,i*4+2,-.4+i*.75,0,1.35,.55,.7,'#a8823c') for i in range(2)]);side(s,-1,2.7,lambda:(s.box('mirror',0,-.03,1.15,.7,.012,1.1,'#dfe0dd'),s.box('lacq',0,-.012,1.08,.84,.02,1.24,'#a8823c',b=.006)));plant(s,'palm',1.35,1.6,0,1.0)
def child(s):
    new(s,'#efe6d2',back='#94b4bc',fc='#d2b083');c='#f3f1ea'
    with s.at(-.65,3.0): # bunk bed along depth
        for a in(-.47,.47):
            for b in(-1.0,1.0):s.box('lacq',a,b,0,.07,.07,1.75,c,b=.008)
        for z,cl in((.35,'#d9a441'),(1.2,'#7fa5b0')):s.box('lacq',0,0,z,.94,2.0,.12,c,b=.006);s.soft('fabric',0,0,z+.1,.88,1.95,.13,.05,'#f1eee7');s.soft('fabric',0,-.25,z+.17,.92,1.4,.12,.05,cl,n=10,wr=.01);s.soft('fabric',0,.75,z+.2,.55,.36,.12,.05,'#f3f0e8',puff=.4)
        for z in(1.5,1.62):s.box('lacq',.47,.2,z,.03,1.6,.07,c)
        for i in range(5):s.box('lacq',.3,-1.03,.3+i*.28,.35,.03,.05,c)
    side(s,1,3.1,lambda:(shelfunit(s,0,0,1.3,1.1,.35,3,fill=toys),));side(s,1,3.1,lambda:(teddy(s,-.3,-.2,1.1),stackbooks(s,.3,-.18,1.1,4),shelfs(s,0,1.65,1,.9)));table(s,.95,2.0,.6,.6,.5,'#e9e4da');chair(s,.6,2.0,pi/2,'shell','#d9a441');rug(s,.4,2.3,1.5,1.4,'#c98a7a');teddy(s,.35,2.6,0,1.6)
    for i in range(12):x=-1.5+i*.27;z=2.35-.18*4*(i/11)*(1-i/11);s.add('cloth',[[x-.09,D-.03,z],[x+.09,D-.03,z],[x,D-.03,z-.18]],[[0,1,2]],s.pick('#d9a441','#c0675a','#f1ede2','#5f8a96','#7fa58a'))
    pendant(s,.2,2.3,H,.6,'paper',r=.22,power=30);s.box('bulb_3_lamp',1.1,3.5,1.1,.0,.0,.0);tablelamp(s,1.4,3.6,1.1,.3,power=5);pic(s,18,.85,D-.01,1.3,.5,.65,'#e9e4da')
def toys(s,i,a,b,y,z,h,d):
    x=a+.1
    while x<b-.1:
        k=s.rng.randint(0,3)
        if k==0:teddy(s,x,y+.15,z,.8);x+=.2
        elif k==1:[s.box('lacq',x+(q%2)*.07-.03,y+.15,z+(q//2)*.07,.065,.065,.065,s.pick('#c0492f','#2f5a8a','#d9a441','#7fa03a'),b=.004) for q in range(5)];x+=.2
        elif k==2:R.box_basket(s,x+.1,y+.16,z,.28,.26,.2);x+=.34
        else:books(s,x,x+.25,y,z,.22,.18);x+=.3
def teddy(s,x,y,z,sc=1,col=None):
    c=col or s.pick('#b08a5a','#8a6a4a','#c9b9a0')
    with s.at(x,y,z,s.u(-.4,.4),sc):
        s.soft('rug',0,0,0,.15,.12,.16,.058,c,n=6);s.soft('rug',0,-.01,.13,.125,.115,.115,.055,c,n=6);s.soft('rug',0,-.06,.145,.055,.04,.045,.019,'#e4d3b5',n=4);s.soft('gloss',0,-.083,.17,.016,.012,.012,.005,'#1b1b1b',n=3)
        for q in(-1,1):s.soft('rug',q*.05,0,.215,.045,.03,.045,.014,c,n=4);s.soft('rug',q*.085,-.02,.06,.05,.055,.1,.024,c,n=4);s.soft('rug',q*.055,-.09,0,.06,.12,.055,.026,c,n=4);s.soft('gloss',q*.026,-.062,.195,.012,.01,.012,.005,'#111111',n=3)
WPS=art.wallpaper('stripe','#e6dcc6','#d9ccb0','#b8a884')
def hall(s):
    old(s,'#e4dcc8',matb='imgx:'+WPS,matl='imgx:'+WPS,matr='imgx:'+WPS,floor='x',fc='#8a5a36',doors=[(.0,.9,2.15,'open')]);
    with s.at(0,0,.012):tiles(s,-w,w,0,D,'#e4e0d6',.22,'tile','#3a3d40')
    side(s,-1,2.5,lambda:(coathooks(s,0,0,1.65,1.6),s.box('wood',0,-.2,.42,1.5,.36,.04,'#a37348',b=.006),[s.box('wood',q*.7,-.2,0,.04,.34,.42,'#a37348') for q in(-1,1)],[shoes(s,-.55+i*.28,-.2,.02,s.pick('#5a3a26','#2b2b2e','#e9e4da','#8a5a36')) for i in range(5)],s.box('wood',0,-.14,1.95,1.6,.26,.03,'#a37348'),[R.box_basket(s,-.5+i*.5,-.14,1.98,.38,.22,.2) for i in range(3)]))
    side(s,1,2.7,lambda:(dresser(s,0,0,1.0,.8,.35,col='#7a4a2c',rows=2),tablelamp(s,-.3,-.18,.8,.42,power=11),vase(s,.25,-.18,.8,.22),s.box('lacq',0,-.012,1.2,.74,.024,1.05,'#a8823c',b=.006),s.box('mirror',0,-.03,1.25,.64,.012,.95,'#dfe0dd')));side(s,1,1.4,lambda:pic(s,7,0,0,1.3,.6,.8));rug(s,0,2.8,.85,2.4,path=art.wallpaper('rug','#39536a','#c9b08a','#7a2f2a'));pendant(s,0,2.1,H,.6,'globe',r=.15,power=34);pic(s,3,-1.05,D-.01,1.35,.5,.7);pic(s,9,1.05,D-.01,1.35,.5,.7);s.lathe('metal',1.3,3.6,0,[(0,0),(.1,0),(.12,.5),(.11,.5),(.09,.03)],BRASS,18);[s.rod('fabric',(1.3+q*.05,3.6,.05),(1.3+q*.08,3.6,.8),.022,c) for q,c in((-1,'#22262a'),(1,'#7a2f2a'))]
def music(s):
    old(s,'#c9b48a',fc='#a87848',doors=[(1.12,.75,2.1,'panel')]);piano(s,-.3,D-.02);s.cyl('leather',-.3,3.0,.45,.19,.07,'#1c1a19',24,b=.015);s.cyl('metal',-.3,3.0,0,.03,.45,'#222222');[s.rod('metal',(-.3,3.0,.1),(-.3+.2*math.cos(a),3+.2*math.sin(a),0),.012,'#222222') for a in(0,2.1,4.2)];tablelamp(s,.25,3.98,1.23,.35,power=11);pic(s,0,-.35,D-.01,1.55,.95,.7);guitar(s,-1.35,2.7,0,.7);guitar(s,-1.25,3.3,0,.5,'#2b2b2e')
    def rec():
        s.box('wood',0,-.2,0,1.5,.4,.78,'#8a5a36',b=.006);[books(s,-.72+i*.49,-.27+i*.49,-.41,.05+j*.36,.33,.33,False,['#1f1f22','#c9382a','#e9e4da','#2f5a8a','#d9a441','#4b6b62']) for i in range(3) for j in range(2)];s.box('gloss',-.3,-.2,.78,.45,.36,.09,'#2b2b2e',b=.01);s.cyl('gloss',-.33,-.2,.872,.15,.008,'#0c0c0d',30);s.box('wood',.35,-.2,.78,.24,.26,.4,'#5a3a26',b=.006);s.cyl('matte',.35,-.335,.92,.085,.01,'#151515',20,m=Rx(pi/2))
        for i in range(3):s.pic(art.art(i*5+2,256,256),-.5+i*.5,-.005,1.45,.36,.36)
    side(s,1,2.5,rec);rug(s,-.1,2.3,2.0,1.6,path=art.wallpaper('rug','#6d3a2a','#d8c3a0','#46606a'));floorlamp(s,-1.35,3.95,1.65,power=22);armchair(s,.55,1.75,2.4,'#46606a','fabric')
def empty(s):
    old(s,'#e2dac8',fc='#b98a5a',doors=[(.9,.85,2.15,'open')]);pendant(s,0,2.1,H,.75,'bulb',power=60);chair(s,-.7,3.0,.5,'wood','#a37348');[s.box('wood',-1.35+a,3.9,0,.05,.03,1.9,'#c9a273',m=Rx(-.1)) for a in(0,.4)];[s.box('wood',-1.15,3.75+i*.03,.3+i*.32,.42,.08,.025,'#c9a273') for i in range(5)];s.cyl('metal',.0,3.6,0,.1,.18,'#c4c6c8',18);s.cyl('metal',.25,3.5,0,.1,.18,'#c4c6c8',18);radiator(s,-.3,D-.01,.9)
def boxes(s):
    new(s,'#dfe0d8',fc='#c9a273',doors=[(1.1,.8,2.1,'panel')])
    for x,y,z,r,o in((-1.2,3.7,0,0,0),(-1.2,3.7,.38,.1,0),(-1.18,3.68,.76,-.08,1),(-.6,3.75,0,.05,0),(-.62,3.75,.38,-.1,0),(-.05,3.7,0,.0,1),(1.2,2.5,0,.2,0),(1.2,2.5,.38,-.1,0),(-1.2,2.4,0,-.15,1),(.55,3.0,0,.3,1)):cardbox(s,x,y,z,rz=r,open_=bool(o))
    [books(s,-.2,.1,3.62,.3,.24,.17) for _ in (0,)];s.rod('fabric',(-1.4,2.95,.12),(-.2,3.05,.12),.11,'#a5604a',18);plant(s,'ficus',.55,3.85,0,1.0);floorlamp(s,-.2,2.2,1.5,power=30) if 0 else floorlamp(s,1.35,3.4,1.55,power=30);pic(s,1,-.1,D-.13,.62+.2,.0001,.0001) if 0 else None;pic(s,8,.12,3.2,0,.7,.5,'#2a2320');sofa(s,.1,1.9,.0001) if 0 else None;pendant(s,0,2.1,H,.5,'bulb',power=26);guitar(s,1.45,2.95,0,-1.2);stackbooks(s,-.62,3.7,.76,5)
def live5(s): # TV + gallery wall
    old(s,'#e4ddd0',left='#a8604a',fc='#a87848');sofa(s,.25,3.72,1.9,0,'#46606a',cush=['#d9a441','#e4d8c2','#a8604a'])
    k=0
    for x,z,a,b in((-.6,1.3,.45,.6),(-.08,1.25,.42,.42),(-.08,1.75,.42,.55),(.42,1.35,.5,.7),(.95,1.28,.38,.5),(.95,1.85,.38,.38),(-.62,1.98,.4,.4),(.42,2.1,.4,.3)):pic(s,k*3+1,x,D-.01,z,a,b,s.pick('#2a2320','#a8823c','#e9e4da'),s.pick(.03,.05));k+=1
    side(s,-1,2.6,lambda:(dresser(s,0,0,1.6,.45,.4,col='#6b4630',rows=1,cols=3),tv(s,0,-.18,.5,1.15,0,4,3.2),s.light('AREA',0,-.3,.85,16,(.45,.65,1),1.1,.6,rot=(-pi/2,0,pi/2),g='tv')));rtable(s,.2,2.6,.38,.4,'#6b4630',base='wood',bc='#6b4630');cup(s,.1,2.55,.4);rug(s,.2,2.6,2.2,1.6,'#c9b99a');side(s,1,2.5,lambda:bookcase(s,0,0,1.4,2.0,.28,'#6b4630',6,mat='wood'));floorlamp(s,1.4,3.75,1.6,power=9);plant(s,'monstera',-1.25,3.8,0,.95)
def office(s,wall='#eceeed',back='#4f6a70',carpet='#7d8285',kind=0):
    shell(s,W,H,D,wall,back=back,skirt=.07,skc='#d5d7d6',ceil='#f3f4f3',doors=[(1.1,.85,2.1,'panel')] if kind!=2 else ());tiles(s,-w,w,0,D,carpet,.5,'rug',v=.04,gap=.001)
    for i in range(1,6):s.box('lacq',0,i*.7,H-.004,W,.018,.004,'#d9dbda')
    for i in(-1,0,1):s.box('lacq',i*1.0,D/2,H-.004,.018,D,.004,'#d9dbda')
    for x in(-.5+-.0,.5):
        for y in(1.05,2.45,3.85-.0):ceilpanel(s,x*1.0,y,H,.58,.58,15,e=5)
def desk(s,x,y,rz=0,i=0,two=False,col='#e9e2d4'):
    with s.at(x,y,0,rz):
        table(s,0,0,1.4,.7,.73,col,leg='metal',legc='#d5d7d8');[monitor(s,q,.12,.73,0 if q==0 else -q*.35,i+k) for k,q in enumerate((-.3,.32) if two else (0,))];s.box('matte',0,-.17,.73,.42,.13,.014,'#2a2b2e',b=.003);s.soft('matte',.3,-.17,.73,.06,.1,.03,.013,'#2a2b2e',n=4);cup(s,-.52,-.1,.73,saucer=False);stackbooks(s,.55,.05,.73,2,.22,.3,cols=['#f4f1ea','#d8d2c6'])
        officechair(s,.05,-.62,pi+s.u(-.4,.4))
def off1(s):
    office(s);desk(s,-.75,3.7,0,0,True);desk(s,-1.2,2.2,pi/2,1,True);desk(s,1.2,2.3,-pi/2,2);plant(s,'ficus',.45,3.8,0,1.05);side(s,1,3.6,lambda:pic(s,2,0,0,1.3,.8,.6,'#e9e4da'));side(s,-1,2.2,lambda:pic(s,9,0,0,1.4,1.0,.7,'#e9e4da'))
def off2(s):
    office(s,'#f0f1ef','#e4e6e3','#6a7a80',1);side(s,-1,3.0,lambda:shelfunit(s,0,0,1.9,1.9,.36,5,fill=binders,col='#eceeec'));desk(s,.0,2.6,pi,3,True,'#c9a67c');desk(s,.0,3.75,0,0,True,'#c9a67c');s.person('Male_Adult_08',.0,3.12,.0,pi,'sit',.4);plant(s,'snake',1.4,3.8,0,1.1);side(s,1,2.4,lambda:(s.box('gloss',0,-.015,1.0,1.4,.02,.95,'#fbfcfb',b=.003),s.box('lacq',0,-.01,.98,1.46,.015,.99,'#aab0b2'),[s.tube('matte',np.stack([np.linspace(-.5+i*.4,-.25+i*.4,8),np.full(8,-.028),1.6+.12*np.sin(np.linspace(0,4,8)+i)],1),.005,c) for i,c in enumerate(('#2f5a8a','#c0392b','#2b2b2e'))]))
def binders(s,i,a,b,y,z,h,d):
    x=a
    while x<b-.07:
        c=s.pick('#e9e4da','#2b2b2e','#3f5a68','#8f9a8c','#c9c4b8');n=s.rng.randint(2,6)
        for _ in range(n):
            if x+.07<b:s.box('gloss',x+.035,y+.15,z,.068,.27,min(.31,h*.95),c);s.box('matte',x+.035,y+.013,z+.16,.045,.004,.08,'#f4f1ea');x+=.071
        x+=s.u(0,.12)
def meet(s):
    office(s,'#eeefec','#c4b59a','#5f6a70',2);table(s,0,2.6,1.4,2.1,.74,'#b98a5a',leg='metal',legc='#2b2b2e',sq=False);[officechair(s,q*1.05,1.9+i*.7,-q*pi/2,'#4b5c64') for q in(-1,1) for i in range(3)];tv(s,0,D-.04,1.05,1.5,0,2,1.3);laptop(s,-.35,2.0,.74,pi/2,0);cup(s,.3,2.3,.74);cup(s,-.3,2.9,.74);plant(s,'olive',1.35,3.9,0,1.25);plant(s,'olive',-1.35,3.9,0,1.25);s.person('Female_Adult_14',.98,2.62,.02,-pi/2,'sit',.4);side(s,-1,2.6,lambda:pic(s,1,0,0,1.25,1.4,.8,'#e9e4da'));pendant(s,0,2.3,H,.8,'dome','#2b3036',.2,10);pendant(s,0,2.95,H,.8,'dome','#2b3036',.2,10)
def off3(s):
    office(s,'#e9e6e0','#7a4a3e','#8a8478',1);desk(s,-.6,3.65,0,4,True,'#d9c4a0');desk(s,1.15,2.5,-pi/2,1,False,'#d9c4a0');side(s,-1,2.4,lambda:(sofa(s,0,-.46,1.6,0,'#8f9a8c',cush=['#d9a441']),pic(s,4,-.4,0,1.35,.7,.9,'#e9e4da'),pic(s,12,.4,0,1.35,.7,.9,'#e9e4da')));rtable(s,-.45,2.3,.3,.42,'#e9e4da');plant(s,'palm',.5,3.9,0,1.1);pic(s,16,-.6,D-.01,1.5,1.1,.7,'#e9e4da')
EV={0:3.0,1:2.3,2:4.0,12:2.1,3:1.1,4:1.5,6:1.0,10:2.0,8:1.7,7:1.9,19:2.6,16:3.2,14:1.7,5:2.4}
HM=[live1,live2,live3,live4,kit1,kit2,kit3,bed1,bed2,bed3,study1,study2,dine1,dine2,child,hall,music,empty,boxes,live5,off1,off2,meet,off3]
if __name__=='__main__':
    ids=[int(i) for i in sys.argv[1].split(',')];k=float(sys.argv[2]);spp=int(sys.argv[3]);out=sys.argv[4]
    for i in ids:
        P={m:f'{out}/home_{m}_{i:02d}.png' for m in('day','eve')}
        if out.endswith('cells') and all(os.path.exists(p) for p in P.values()):continue
        t=time.time();s=Scene(500+i);HM[i](s);near(s,NEAR[i]);s.world((.8,.88,1),.3);s.light('AREA',0,-.03,H/2,85,(.88,.94,1),W*.98,H*.95,rot=(pi/2,0,0),g='day');s.flush();s.setup(int(384*k),int(320*k),spp);s.cam_persp(W,H,4.0)
        off=i>=20
        s.mode(True,off=() if off else('lamp','tv','screen'),k={'lamp':.55,'hall':1.2,'screen':.8} if off else {'hall':.7});s.bg.inputs[1].default_value=.3;s.sc.view_settings.exposure=-.12 if not off else -.2;s.render(P['day'])
        s.mode(True,off=('day',),k={'lamp':1.0 if off else EV.get(i,1.5),'hall':.8});s.bg.inputs[1].default_value=.012;s.sc.view_settings.exposure=.35 if not off else 0;s.render(P['eve']);print(i,HM[i].__name__,round(time.time()-t),flush=True)
