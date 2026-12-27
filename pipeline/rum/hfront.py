"""24 window dressings, orthographic 1.4 x 1.4 m, alpha; cell bottom = sill. hfront.py ids scale spp out"""
import sys;sys.path.insert(0,'/home/claude/rooms')
from props import *
import time
W=H=1.3;w=W/2
def sides(s,col,mat='cloth',wd=.34,pl=5,depth=.035,tie=None,rod=BRASS,top=True,wd2=None,uvs=None):
    wd2=wd2 or wd;y=.16
    drape(s,mat,-w-.03,-w+wd,y,-.03,H-.035 if top else H+.02,col,pl,depth,tie=tie and (tie,.55,-1),uvs=uvs);drape(s,mat,w-wd2,w+.03,y,-.03,H-.035 if top else H+.02,col,pl,depth,tie=tie and (tie,.55,1),uvs=uvs)
    if tie:
        for q in(-1,1):s.soft('cloth',q*(w-.085),y-.03,tie-.03,.2,.1,.05,.02,col if col!='#ffffff' else '#dcd2c0',n=5,m=Ry(q*.25))
    if top:s.rod('metal',(-w-.1,y,H-.03),(w+.1,y,H-.03),.011,rod,12)
def f0(s):pass
def f1(s):sides(s,'#f1ede4',wd=.33,pl=6)
def f2(s):sides(s,'#c3ad8e',wd=.38,pl=4,depth=.05,top=False,tie=.55)
def f3(s):
    p=art.wallpaper('bot','#efe9dc','#7f9a78','#c0705a',seed=4);sides(s,'#ffffff','cloth:'+p,.3,5,.03,uvs=(1.1,3.4),top=False);ph=.5
    s.grid('cloth:'+p,lambda u,v:((u-.5)*(W+.06),.1+.025*np.sin(u*2*pi*13+.4*np.sin(u*9)),H+.02-(.24+.018*np.cos(u*2*pi*4))*(1-v)),200,8,uvs=(3.6,.62))
def f4(s):drape(s,'sheer',-w-.03,w+.03,.12,-.02,H+.02,'#fbfaf6',15,.024,n=16);s.box('cloth',0,.105,0,W,.004,.03,'#ffffff') if 0 else None
def f5(s):sides(s,'#8d9296',wd=.3,pl=5);plant(s,'fern',.12,.12,0,1.15,potm='ceramic',potc='#e9e4da')
def f6(s):sides(s,'#c0923a',wd=.36,pl=5,depth=.04,rod=BLACKM)
def f7(s):sides(s,'#7f98a8',wd=.34,pl=6,tie=.6)
def blind(s,k,col,tr='cloth'):
    z=H*(1-k);s.grid(tr,lambda u,v:((u-.5)*(W-.03),.06+0*u,z+(H-z)*v),2,2,col);s.box('lacq',0,.06,z-.02,W-.03,.014,.024,s.jit(col,0,.05),b=.004);s.rod('cloth',(-w+.02,.075,H-.02),(w-.02,.075,H-.02),.028,col,16);s.rod('matte',(.0,.05,z-.02),(.0,.05,z-.1),.0018,'#e9e4da',4);s.soft('lacq',0,.05,z-.13,.016,.016,.035,.007,'#e9e4da',n=3)
def f8(s):blind(s,.4,'#f0ece2');pot(s,.42,.12,0,.07,.13,'#b4643e','terra');plant(s,'succulent',.42,.12,.0,1.3)
def f9(s):blind(s,.7,'#8a9094')
def venetian(s,z0,col='#e9e7e0',tilt=.5):
    z=H-.05;p=.024
    while z>z0+.02:s.box('lacq',0,.06,z,W-.02,.025,.0014,col,m=Rx(tilt));z-=p
    s.box('lacq',0,.06,H-.035,W-.01,.035,.035,col,b=.003);s.box('lacq',0,.06,z0,W-.02,.026,.016,col,b=.003)
    n=int((H*.5-z0)/.004) if z0>.2 else 0
    for i in range(max(0,n//4)):s.box('lacq',0,.06,z0+.017+i*.0032,W-.02,.025,.0016,col)
    for x in(-.45,.0,.45):s.rod('matte',(x,.046,z0),(x,.046,H),.0018,'#f4f2ec',4);s.rod('matte',(x,.074,z0),(x,.074,H),.0018,'#f4f2ec',4)
    s.rod('gloss',(-.6,.03,H-.05),(-.59,.03,H-.75),.004,'#f4f2ec',6)
def f10(s):venetian(s,.0,tilt=.55)
def f11(s):venetian(s,.7,'#d8d2c4',.75);vase(s,-.35,.12,0,.24,'#53727d',0)
def f12(s):
    n=22;h=H*.52;s.grid('cloth',lambda u,v:((u-.5)*(W-.03),.06+.012*(np.abs(((v*n)%2)-1)*2-1),.01+(h-.01)*v),2,n*2,'#eee6d6');[s.box('lacq',0,.06,z,W-.03,.03,.016,'#f4f2ec',b=.003) for z in(0,h)]
    for x in(-.5,.5):s.rod('matte',(x,.06,h),(x,.06,H),.0015,'#f4f2ec',4)
def f13(s):
    plant(s,'pelargonium',-.43,.14,0,1.5,potm='terra',potc='#b4643e');
    with s.at(.0,.15,0,0,.5):plant(s,'monstera',0,0,0,1.0,potm='ceramic',potc='#e9e5db',potr=.17)
    plant(s,'succulent',.45,.12,0,1.5,potm='ceramic',potc='#5f7f8a')
def f14(s):
    for i in range(6):plant(s,'herb',-.55+i*.22,.12,0,1.0+.1*(i%3),potm='terra' if i%2 else 'ceramic',potc='#b4643e' if i%2 else '#e9e5db')
    s.box('wood',0,.12,-.0,1.36,.16,.012,'#a37348') if 0 else None
def f15(s):
    with s.at(-.3,.18,0,0,.72):plant(s,'ficus',0,0,0,1.0,potm='ceramic',potc='#e9e5db')
    lamp(s,.36,.15,0,.5)
def lamp(s,x,y,z,h=.5,c='#f0e2c4',b=BRASS):
    s.lathe('metal',x,y,z,[(0,0),(.075,0),(.075,.012),(.03,.03),(.012,.05),(.018,h*.3),(.01,h*.36),(.008,h*.6)],b,24)
    n=40;s.grid('shade',lambda u,v:(x+(.15-.075*v)*(1+.02*np.cos(u*2*pi*n))*np.cos(u*2*pi),y+(.15-.075*v)*(1+.02*np.cos(u*2*pi*n))*np.sin(u*2*pi),z+h*.56+h*.42*v),160,4,c);s.lathe('bulb_3_lamp',x,y,z+h*.65,[(0,0),(.03,.03),(.02,.07),(0,.09)],'#ffd9a4',12);s.light('POINT',x,y,z+h*.75,1.6,WARM,.04)
def f16(s):
    for q in(-1,1):
        x=q*.36;z=.62;s.rod('matte',(x,.15,H+.02),(x,.15,z+.2),.0035,'#2a2320',6);s.lathe('lacq',x,.15,z,[(.125,0),(.12,.02),(.085,.11),(.03,.16),(.018,.2),(0,.2)],'#3f5a4c',28);s.lathe('matte',x,.15,z,[(.12,.002),(.08,.105),(0,.14)],'#f4ecd8',24);s.lathe('bulb_12_lamp',x,.15,z-.02,[(0,0),(.028,.012),(.034,.04),(.015,.08)],'#ffd9a4',14);s.light('POINT',x,.15,z+.01,1.3,WARM,.03)
    vase(s,0,.13,0,.2,'#e9e4da',4)
def f17(s):
    plant(s,'orchid',-.25,.14,0,1.55,potm='ceramic',potc='#e9e5db');vase(s,.33,.14,0,.36,'#8a4a36',1);vase(s,.52,.12,0,.18,'#e4dccb',0)
def f18(s):
    z=stackbooks(s,-.32,.14,0,7,.19,.27);R=vase(s,-.32,.14,z,.17,'#7f9680',4);vase(s,.12,.15,0,.34,'#d8cfbc',0,'terra')
    for i in range(7):a=s.u(-.45,.45);t=np.linspace(0,1,8);P=np.stack([.12+a*t**1.4*.7,.15+0*t,.32+s.u(.35,.6)*t],1);s.tube('leaf',P,.0025,'#8a7a50',4);leaves(s,[(P[k],(s.u(-1,1),-.4,s.u(0,1)),s.u(.04,.07),.025) for k in range(2,8) for _ in range(2)],'oval',G4,n=3)
    candle(s,.42,.13,0,.42);candle(s,.54,.15,0,.32)
def f19(s):
    z=.72;s.rod('metal',(-w-.05,.08,z),(w+.05,.08,z),.008,BRASS,10);p=art.wallpaper('stripe','#f3efe5','#b8524a','#d8a9a0')
    n=70;s.grid('cloth',lambda u,v:((u-.5)*(W+.02),.08+.022*np.sin(u*2*pi*16+.6*np.sin(u*11))*(1-.55*v),.0+(z+.02)*v+.006*np.sin(u*2*pi*16)*(v<.05)),320,16,'#f3efe5')
    for zz in(.06,.09):s.grid('cloth',lambda u,v:((u-.5)*(W+.02),.0785+.022*np.sin(u*2*pi*16+.6*np.sin(u*11))*(1-.55*zz/.7)-.002,zz+.014*v),320,1,'#b8524a')
    for i in range(16):s.tube('metal',np.stack([np.full(12,-w+.04+i*.088),.08+.013*np.cos(np.linspace(0,2*pi,13)[:-1]),z+.013*np.sin(np.linspace(0,2*pi,13)[:-1])],1),.0022,BRASS,5,True)
    plant(s,'pelargonium',.38,.5,.0,1.75,potm='terra',potc='#b4643e')
def f20(s):
    cs=['#e0b04a','#f1ede2','#c0675a','#7fa5b0','#e0b04a','#f1ede2','#8aa57a']
    for i,(x,z,r) in enumerate(((-.5,1.0,.085),(-.3,1.17,.06),(-.08,.92,.1),(.15,1.12,.07),(.34,.88,.08),(.54,1.08,.09),(-.52,.68,.05))):
        s.rod('matte',(x,.08,z),(x,.08,H+.02),.0014,'#e9e4da',4);a=np.arange(10)*pi/5+pi/2+s.u(-.2,.2);R=np.where(np.arange(10)%2,r*.45,r);V=np.vstack([np.stack([x+R*np.cos(a),np.where(np.arange(10)%2,.088,.08),z+R*np.sin(a)],1),[[x,.066,z]]]);s.add('paper',V,[[k,(k+1)%10,10] for k in range(10)],cs[i])
    import homes;homes.teddy(s,-.2,.14,0,1.75,'#a87f50');s.box('lacq',.25,.13,0,.1,.1,.1,'#c0492f',b=.006);s.box('lacq',.36,.14,0,.1,.1,.1,'#5f8a96',b=.006);s.box('lacq',.3,.13,.1,.1,.1,.1,'#e0b04a',b=.006,rz=.3)
def cat(s,x,y,z=0,sc=1,c1='#6b6259'):
    """sitting cat, three-quarter profile towards +x: metaball body, tail along the sill"""
    mb=bpy.data.metaballs.new('cat');mb.resolution=.012;mb.render_resolution=.009;mb.threshold=.35;o=bpy.data.objects.new('cat',mb);s.sc.collection.objects.link(o);o.location=(x,y,z);o.scale=(sc,)*3
    def e(p,r,sz=(1,1,1),rot=0):
        from mathutils import Euler
        q=mb.elements.new(type='ELLIPSOID');q.co=p;q.radius=r*2.1;q.stiffness=2.5;q.size_x,q.size_y,q.size_z=[k*.62 for k in sz];q.rotation=Euler((0,rot,0)).to_quaternion()
    e((-.05,0,.085),.115,(1.0,.8,.85));e((-.01,0,.16),.1,(.8,.72,1.15),.35);e((.045,0,.235),.075,(.75,.75,1.1),.3);e((.07,0,.3),.055,(.8,.8,1.0),.2)
    e((.088,-.005,.355),.06,(1.0,1.0,.92));e((.12,-.036,.338),.03,(.9,1,.7))
    for q in(-1,1):[e((.072+.002*k,.035*q,.03+.03*k),.034,(.85,.85,1)) for k in range(7)];e((.09,.035*q,.018),.03,(1.5,.95,.65));e((-.02,.068*q,.06),.07,(1.15,.55,.95));e((.02,.075*q,.018),.03,(1.6,.9,.6))
    t=np.linspace(0,1,16)
    for k in t:e((-.13-.14*np.sin(k*2.2),-.02-.05*k,.028+.012*np.sin(k*3)),.024,(1,1,1))
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));n=len(me.vertices);V=np.zeros(n*3,'f');me.vertices.foreach_get('co',V);V=V.reshape(-1,3).astype(float)
    P=[list(p.vertices) for p in me.polygons];tri=np.array([p[:3] for p in P]+[[p[0],p[2],p[3]] for p in P if len(p)==4]);bpy.data.objects.remove(o)
    a=srgb(c1);b=srgb('#2d2926');wt=srgb('#e9e3d8');st=.5+.5*np.sin(V[:,2]*95+9*np.sin(V[:,0]*22)+3*np.sin(V[:,1]*30));C=a*(1-.6*st[:,None])+b*.6*st[:,None];f=np.clip((V[:,0]-.06)/.04+(V[:,2]>.33)*-.6,0,1)*(V[:,2]<.335)*(np.abs(V[:,1])<.05);C=C*(1-f[:,None])+wt*f[:,None];pw=(V[:,2]<.03)&(V[:,0]>.03);C[pw]=wt
    with s.at(x,y,z,0,sc):
        s.add('rug',V,tri,C,L=V,smooth=True)
        with s.at(.088,-.005,.355,.85):# head frame faces -y
            for q in(-1,1):
                V2=np.array([[q*.018,.0,.035],[q*.058,.005,.022],[q*.05,-.004,.088],[q*.036,.026,.03]]);s.add('rug',V2,[[0,1,2],[1,3,2],[3,0,2]],c1);s.add('matte',V2*[.92,1,.93]+[q*.003,-.004,.002],[[0,1,2]],'#b58a80')
                s.soft('gloss',q*.021,-.05,.004,.015,.01,.014,.0049,'#a8b04a',n=4);s.soft('gloss',q*.021,-.0545,.0055,.004,.004,.012,.0018,'#0d0d0d',n=3)
            s.soft('matte',0,-.066,-.012,.011,.008,.008,.003,'#a5685f',n=3)
            for q in(-1,1):[s.tube('matte',[(q*.012,-.058,-.02),(q*.05,-.055,-.018+k*.006),(q*.085,-.045,-.024+k*.012)],.0006,'#f1ede4',4) for k in range(3)]
def f21(s):cat(s,.02,.16,0,1.4);plant(s,'succulent',.5,.12,0,1.2)
def f22(s):drape(s,'cloth',-w-.03,-.05,.16,-.03,H+.02,'#5d4b46',7,.05);drape(s,'cloth',.07,w+.03,.16,-.03,H+.02,'#5d4b46',7,.05)
def f23(s):
    x=-.22;z=.72;c='#d9c9a8';plant(s,'pothos',x,.15,z,1.1,potm='ceramic',potc='#e9e5db')
    for a in np.arange(4)*pi/2+.5:
        p=np.array([math.cos(a),math.sin(a),0]);s.tube('fabric',[(x,.15,z-.05),tuple(np.array([x,.15,z+.02])+p*.075),tuple(np.array([x,.15,z+.14])+p*.09),tuple(np.array([x,.15,z+.4])+p*.03),(x,.15,z+.5)],.006,c,6)
    s.soft('fabric',x,.15,z-.09,.03,.03,.05,.012,c,n=3);[s.tube('fabric',[(x,.15,z-.07),(x+s.u(-.025,.025),.15+s.u(-.02,.02),z-.28)],.003,c,4) for _ in range(12)];s.rod('fabric',(x,.15,z+.48),(x,.15,H+.02),.006,c,6)
    zz=0
    for i in range(14):h=s.u(.005,.012);s.box('gloss',.34+s.u(-.008,.008),.14,zz,.23,.29,h,s.pick('#e9e4da','#c0675a','#39485c','#d9a441','#7f9680','#2b2b2e','#f4f1ea'),rz=s.u(-.08,.08));zz+=h
    s.lathe('ceramic',.34,.13,zz,[(0,0),(.03,0),(.042,.02),(.044,.09),(.04,.09),(.036,.02)],'#53727d',20)
FN=[globals()[f'f{i}'] for i in range(24)]
if __name__=='__main__':
    ids=[int(i) for i in sys.argv[1].split(',')];k=float(sys.argv[2]);spp=int(sys.argv[3]);out=sys.argv[4]
    for i in ids:
        p=f'{out}/home_front_{i:02d}.png'
        if os.path.exists(p) and out.endswith('cells'):continue
        t=time.time();s=Scene(700+i);s.world((.85,.91,1),.55);FN[i](s);s.light('AREA',-1.2,-3,2.6,88,(.97,.98,1),2.6,2.2,target=(0,.1,.6));s.flush();s.setup(int(384*k),int(384*k),spp,True,bounces=4);s.cam_ortho(W,H);s.render(p);print(i,round(time.time()-t),flush=True)
