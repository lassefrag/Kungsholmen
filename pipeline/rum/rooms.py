"""The four walk-in rooms. rooms.py <kind> [quick]   local frame: x right, y inwards, z up, door at y=-d/2"""
import sys;sys.path.insert(0,'/home/claude/rooms')
from wlib import *
import shops as R
H=3.2;pi2=pi/2;WARM2=P.WARM2=(1,.9,.77);NEUT=P.NEUT=(1,.955,.9);WARM=P.WARM=(1,.82,.6)
_bl=P.bloom
def bloom(s,e,R,c,n=26,fl=.02):_bl(s,e,R,c,max(3,n//5),fl*1.9)
P.bloom=bloom
_ch=chair
def chair(s,x,y,rz=0,kind='wood',col='#8a5a36',seat=None):
    if kind!='shell':return _ch(s,x,y,rz,kind,col,seat)
    with s.at(x,y,0,rz):
        def f(u,v):
            k=np.clip((v-.72)/.28,0,1);j=np.clip((.12-v)/.12,0,1);W=.47*(1-.12*np.clip(v-.5,0,1))*np.sqrt(np.clip(1-.62*k**2.4,0,1))*(1-.12*j**2);q=2*u-1
            return q*W/2,-.21+np.clip(v*2,0,1)*.4+np.clip(v-.5,0,1)*.17-.05*q*q*np.clip(v*2-1,0,1),.45+.05*q*q*(1-np.clip(v*2-1,0,1)*.6)+np.where(v>.5,np.maximum(v-.5,0)**1.1*.8,0)-.02*np.sin(np.clip(v*2,0,1)*pi)-.03*j
        s.grid('gloss',f,16,36,col);legs(s,'wood',.36,.34,.44,.015,'#c9a273',splay=.06)
# ---------------------------------------------------------------- textures
_gn=None
def grain():
    global _gn
    if _gn is None:
        from scipy import ndimage as N
        r=np.random.default_rng(3);a=N.gaussian_filter(r.normal(size=(1024,2048)),(1.3,40),mode='wrap');b=N.gaussian_filter(r.normal(size=(1024,2048)),(14,160),mode='wrap');_gn=a/a.std()*.6+b/b.std()*.7
    return _gn
def floor_img(name,W,D,kind='plank',cols=('#a87848',),w=.14,L=2.2,ppm=190,v=.09,gap=.0022,gaink=.09):
    p=f'{TEX}/floor_{name}.png'
    if os.path.exists(p):return p
    nx,ny=int(W*ppm),int(D*ppm);X,Y=np.meshgrid((np.arange(nx)+.5)/ppm,(np.arange(ny)+.5)/ppm);r=np.random.default_rng(5);h=lambda a,b,k:(np.sin(a*127.1+b*311.7+k*74.7)*43758.5453)%1
    if kind=='herring':
        n=int(round(L/w));u=(X+Y)/math.sqrt(2)/w+100;q=(Y-X)/math.sqrt(2)/w+100;a=np.floor(u);b=np.floor(q);k=(a-b)%(2*n);hz=k<n
        al=np.where(hz,k+(u-a),(2*n-1-k)+(q-b));ac=np.where(hz,q-b,u-a);i1=np.where(hz,a-k,a+.37);i2=np.where(hz,b+.71,b-(2*n-1-k));al=al*w;ac=ac*w;e=np.minimum(np.minimum(ac,w-ac),np.minimum(al,n*w-al))
    elif kind=='tile':
        a=np.floor(X/w);b=np.floor(Y/w);ac=X-a*w;al=Y-b*w;i1,i2=a,b;e=np.minimum(np.minimum(ac,w-ac),np.minimum(al,w-al))
    else: # planks run inwards
        a=np.floor(X/w);off=h(a,3,1)*L;b=np.floor((Y+off)/L);ac=X-a*w;al=Y+off-b*L;i1,i2=a,b;e=np.minimum(np.minimum(ac,w-ac),np.minimum(al,L-al))
    C=np.array([srgb(c)**(1/2.2) for c in cols]);ix=(h(i1,i2,2)*len(C)).astype(int)%len(C)
    if kind=='tile' and len(C)==2 and gap<.004:ix=((i1+i2)%2).astype(int)
    c=C[ix]*(1+v*(h(i1,i2,5)*2-1))[...,None]*(1+.02*(h(i1,i2,7)-.5)[...,None]*np.array([1,0,-1]))
    if kind!='tile':
        g=grain();G=g[((ac*900+h(i1,i2,8)*1024).astype(int))%1024,((al*330+h(i1,i2,9)*2048).astype(int))%2048];c=c*(1+gaink*G)[...,None]
    else:
        from scipy import ndimage as N
        c=c*(1+.02*N.gaussian_filter(r.normal(size=X.shape),5)*10)[...,None]
    m=np.clip((e-gap*.4)/(gap*.9),0,1)[...,None];c=c*(m*(1-.38)+.38) if kind!='tile' else c*m+(1-m)*c*.72
    Image.fromarray((np.clip(c,0,1)*255).astype('uint8')).transpose(Image.FLIP_TOP_BOTTOM).save(p);return p
def street(k=0):
    """soft out-of-focus street outside the window"""
    p=f'{TEX}/street{k}.png'
    if os.path.exists(p):return p
    r=random.Random(40+k);w,h=1600,480;im=Image.new('RGB',(w,h),'#9fb0c0');d=ImageDraw.Draw(im);x=-40
    while x<w:
        ww=r.randint(260,420);c=r.choice(['#c9a070','#d8bf98','#b9876a','#cbb9a0','#a9b0a4','#d2a98a']);d.rectangle([x,0,x+ww,h*.78],fill=c);n=ww//62
        for i in range(n):
            for j in range(2):
                X=x+18+i*62;Y=18+j*118;d.rectangle([X-4,Y-4,X+36,Y+74],fill='#ece4d4');d.rectangle([X,Y,X+32,Y+70],fill=r.choice(['#4a5661','#5b6872','#f0c98a','#39434d']))
        d.rectangle([x,h*.5,x+ww,h*.78],fill=r.choice(['#6d5a4a','#4f5f58','#8a7a68','#5a4a44']));
        for i in range(ww//90):d.rectangle([x+14+i*90,h*.54,x+84+i*90,h*.74],fill=r.choice(['#e8c58a','#d8b98a','#5f6c74','#f2d8a8']))
        x+=ww
    d.rectangle([0,h*.78,w,h*.86],fill='#a39c92');d.rectangle([0,h*.86,w,h],fill='#6f7073')
    for i in range(5):X=r.randint(0,w-200);c=r.choice(['#7a2f2a','#2f4a5f','#d8d8d4','#3a3d40']);d.rounded_rectangle([X,h*.74,X+190,h*.9],24,fill=c);d.rounded_rectangle([X+35,h*.67,X+150,h*.8],20,fill='#39434d')
    for i in range(4):X=r.randint(0,w);d.rectangle([X-5,h*.3,X+5,h*.85],fill='#5a4a3a');[d.ellipse([X+a-50,h*.02+b,X+a+50,h*.02+b+110],fill='#6d8558') for a,b in((-40,20),(40,30),(0,0),(0,60))]
    im.filter(ImageFilter.GaussianBlur(9)).save(p);return p
PK=[('KAFFE','#5a2a1c','#e8c58a'),('PASTA','#2f5a8a','#f4e3a8'),('RIS','#f1ede2','#b8402f'),('HAVRE','#d8b98a','#4a3222'),('MÜSLI','#e2a63a','#ffffff'),('TE','#3f6a4a','#f1e6c8'),('KEX','#c0492f','#fff3df'),('MJÖL','#f4f1ea','#2f5a8a'),('SOCKER','#ffffff','#c5402f'),('BÖNOR','#7a2f2a','#f1e2c0'),('TOMAT','#c8352b','#ffffff'),('SOPPA','#e6b84a','#7a2f1f'),('CHIPS','#f0c33a','#b8302a'),('CHOKLAD','#4a2a4a','#e8c58a'),('KNÄCKE','#e4cfa4','#8a2f2a'),('MJÖLK','#f7f9fa','#2f6fae'),('FIL','#f4f6f2','#3f8a5a'),('YOGHURT','#f3dfe4','#b04a6a'),('JUICE','#f2a23a','#ffffff'),('SMÖR','#f3e2a0','#2f5a8a'),('OST','#f0c85a','#7a3a1f'),('HAVREDRYCK','#e9e2d2','#4a4a44'),('GRÄDDE','#eef3f8','#c5402f'),('LINSER','#c97a3a','#fff3df'),('KRYDDOR','#22333f','#d9b45a'),('TACO','#d8542f','#f7e27a'),('KAKOR','#8fb7b0','#5a2f2a'),('FLINGOR','#3f7ab0','#ffffff'),('GRÖT','#efe0c4','#a5402f'),('SYLT','#8a2f4a','#f7e6e0'),('NÖTTER','#6a7a3a','#f4ecd0'),('GODIS','#d95f8a','#ffffff')]
def packs():
    p=f'{TEX}/packs.png'
    if os.path.exists(p):return p
    W,Hh=192,256;im=Image.new('RGB',(W*8,Hh*4))
    for i,(t,bg,fg) in enumerate(PK):
        r=random.Random(i);c=Image.new('RGB',(W,Hh),bg);d=ImageDraw.Draw(c);k=i%4
        if k==0:d.rectangle([0,Hh*.12,W,Hh*.42],fill=fg);tc=bg;ty=.18
        elif k==1:d.ellipse([W*.08,Hh*.06,W*.92,Hh*.46],fill=fg);tc=bg;ty=.2
        elif k==2:d.polygon([(0,0),(W,0),(W,Hh*.34),(0,Hh*.48)],fill=fg);tc=bg;ty=.14
        else:d.rectangle([W*.08,Hh*.1,W*.92,Hh*.44],outline=fg,width=5);tc=fg;ty=.2
        s=52
        while d.textlength(t,font=font_(s))>W*.76:s-=2
        d.text((W/2,Hh*(ty+.09)),t,font=font_(s),fill=tc,anchor='mm')
        q=r.choice(['#d8a24a','#c8553d','#8aa05a','#e8d8b0','#a86a3a','#7a9ab0']);
        for _ in range(16):x,y=W/2+r.gauss(0,34),Hh*.72+r.gauss(0,15);z=r.randint(10,22);d.ellipse([x-z,y-z*.7,x+z,y+z*.7],fill=mixc(q,r.uniform(-.18,.18)))
        d.ellipse([W*.12,Hh*.72,W*.88,Hh*.93],fill=mixc(bg,-.12) if k%2 else '#f4f1ea');
        for _ in range(14):x,y=W/2+r.gauss(0,28),Hh*.76+r.gauss(0,7);z=r.randint(8,17);d.ellipse([x-z,y-z*.7,x+z,y+z*.7],fill=mixc(q,r.uniform(-.2,.2)))
        art.scrib(d,W*.2,Hh*.5,W*.6,2,11,fg,r,4);im.paste(c.filter(ImageFilter.GaussianBlur(.6)),(i%8*W,i//8*Hh))
    im.save(p);return p
def font_(s):return ImageFont.truetype(art.F1,s)
def mixc(c,k):
    a=np.array([int(c[i:i+2],16) for i in(1,3,5)],float);a=a*(1+k) if k<0 else a+(255-a)*k;return '#%02x%02x%02x'%tuple(int(v) for v in np.clip(a,0,255))
def boardimg(name,title,rows,w=768,h=300,bg='#22302a',fg='#f1ead8',f=art.F1,cols=1):
    p=f'{TEX}/board_{name}.png';im=Image.new('RGB',(w,h),bg);d=ImageDraw.Draw(im);r=np.random.default_rng(2);d.text((w/2,h*.15),title,font=ImageFont.truetype(f,int(h*.17)),fill=fg,anchor='mm');n=-(-len(rows)//cols);cw=w/cols
    for i,(a,b) in enumerate(rows):
        x=(i//n)*cw;y=h*.36+(i%n)*h*.58/n;fo=ImageFont.truetype(art.F1,int(min(h*.1,h*.42/n)));d.text((x+w*.05,y),a,font=fo,fill=fg);d.text((x+cw-w*.05,y),b,font=fo,fill=fg,anchor='ra')
    a=np.asarray(im).astype(float)+r.normal(0,3,(h,w,1));Image.fromarray(np.clip(a,0,255).astype('uint8')).save(p);return p
def imgquad(s,path,a,b,c,d,uv=((0,0),(1,0),(1,1),(0,1)),mat='img'):s.quad(mat+':'+path,a,b,c,d,uv=uv)
def product(s,i,x,y,z,w,d,h,key=None):
    """printed carton: front face carries the pack design, faces -y"""
    c,r=i%8,i//8;u0,v0=c/8+.002,1-(r+1)/4+.002;u1,v1=(c+1)/8-.002,1-r/4-.002;x0,x1,y0,y1=x-w/2,x+w/2,y,y+d;bg=PK[i][1]
    o=s.dw;s.dw=1.35;s.add('img:'+packs(),[(x0,y0,z),(x1,y0,z),(x1,y0,z+h),(x0,y0,z+h)],[[0,1,2,3]],uv=np.array([(u0,v0),(u1,v0),(u1,v1),(u0,v1)]),key=None if key is None else (key,0));s.dw=.7
    V=np.array([(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z),(x0,y0,z+h),(x1,y0,z+h),(x1,y1,z+h),(x0,y1,z+h)])
    s.add('matte',V,[[4,5,6,7],[1,2,6,5],[3,0,4,7]],mixc(bg,-.06),key=None if key is None else (key,1));s.dw=o
_pk=[0]
def facings(ids,wr=(.1,.17),dens=.97,front=True,bot=0):
    """fill function for shelves: runs of identical cartons, price rail"""
    def f(s,i,a,b,y,z,h,d):
        x=a+.005;hh=0
        while x<b-.07:
            k=s.pick(ids);w=s.u(*wr);H_=min(h*.9,max(.08,h*s.u(.6,.9)));n=s.rng.randint(3,6);_pk[0]+=1;key=('p',_pk[0])
            if s.rng.random()<bot:
                c=s.pick('#2c4a2a','#5a3416','#c9a24b','#b8302a','#e8ddc8','#2f6f8a','#d8762f');l=s.pick('#f1ead8','#ffffff','#e8c34a','#c5402f');w=.082
                for q in range(n):
                    if x+w>b:break
                    if s.rng.random()<dens:
                        with s.share(key):hb=min(h*.92,.29);s.lathe('gloss',x+w/2,y+.045,z,[(w*.44,0),(w*.44,hb*.6),(w*.16,hb*.84),(w*.16,hb),(0,hb)],c,8);s.lathe('gloss',x+w/2,y+.045,z,[(w*.455,hb*.2),(w*.455,hb*.5)],l,8)
                    x+=w+.004
                continue
            for q in range(n):
                if x+w>b:break
                if s.rng.random()<dens:product(s,k,x+w/2,y+s.u(0,.012),z,w-.004,min(d*.8,.2),H_,key)
                x+=w
            x+=s.u(.0,.012)
        s.box('matte',(a+b)/2,y-.016,z-.032,b-a,.004,.034,'#f7f6f1');x=a+.1
        while x<b-.06:s.box('matte',x,y-.02,z-.029,.055,.003,.026,s.pick('#ffffff','#f7e27a','#ffffff'));x+=s.u(.18,.34)
    return f
# ---------------------------------------------------------------- shell
def room(s,w,d,wall,floorp,skc='#f1eee7',cor=.14,ceil='#f3f0e8',left=None,right=None,back=None,front=None,fr='#2f3d35',trimw=.13,wains=None,st=0,backimg=None,fd=1.0,wd=.8):
    x0,x1,y0,y1=-w/2+.1,w/2-.1,-d/2+.1,d/2-.1;left,right,back,front=left or wall,right or wall,back or wall,front or wall
    with s.density(fd):imgquad(s,floorp,(x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0),mat='imgx')
    with s.density(wd):
        n=3 # split the long walls so the pack stays efficient
        s.quad('paint',(x0,y0,0),(x0,y1,0),(x0,y1,H),(x0,y0,H),left);s.quad('paint',(x1,y1,0),(x1,y0,0),(x1,y0,H),(x1,y1,H),right);s.quad('paint',(x0,y1,0),(x1,y1,0),(x1,y1,H),(x0,y1,H),back)
        for sg,c in((-1,left),(1,right)):s.box('paint',sg*(w/2),0,H,.2,d,.02,mixc(c,-.3))
        s.box('paint',0,d/2,H,w+.2,.2,.02,mixc(back,-.3))
        s.box('lacq',0,y1-.012,0,x1-x0,.024,trimw,skc)
        for sg in(-1,1):s.box('lacq',sg*(x1-.012),0,0,.024,y1-y0,trimw,skc)
        if wains:
            zc,cc=wains
            s.box('lacq',0,y1-.02,zc,x1-x0,.04,.05,cc)
            for sg in(-1,1):s.box('lacq',sg*(x1-.02),0,zc,.04,y1-y0,.05,cc)
    with s.group('ceiling'),s.density(.42):
        s.quad('paint',(x0,-d/2,H-.001),(x0,y1,H-.001),(x1,y1,H-.001),(x1,-d/2,H-.001),ceil)
        for a,b in((cor,cor*.45),(cor*.5,cor)):
            s.box('paint',0,y1-a/2,H-b,x1-x0,a,b,'#f7f5ee')
            for sg in(-1,1):s.box('paint',sg*(x1-a/2),0,H-b,a,y1-y0,b,'#f7f5ee')
    with s.group('front'):
        dw=1.6;zb,zt=.55,2.55;t=.2;s.box('stone',0,-d/2,-.03,1.84,.2,.036,'#8f8b84')
        for sg in(-1,1):
            a,b=dw/2+.12,x1;cx,ln=sg*(a+b)/2,b-a
            with s.density(.7):s.box('paint',cx,-d/2,0,ln,t,zb,front);s.box('lacq',cx,y0+.012,0,ln,.024,trimw,skc);s.box('wood',cx,y0+.03,zb,ln,.3,.04,fr if wall!='#f4efe4' else '#c9a273')
            n=max(2,int(round(ln/1.5)))
            for i in range(n+1):
                q=.07 if i in(0,n) else .05;s.box('lacq',sg*a+sg*(q/2 if i==0 else -q/2 if i==n else 0)+sg*ln*i/n,-d/2,zb+.04,q,.09,zt-zb-.04,fr)
            for z in(zb+.04,2.1,zt-.07):s.box('lacq',cx,-d/2,z,ln,.08,.06,fr)
            s.box('lacq',sg*(dw/2+.06),-d/2,0,.12,.22,zt,fr);s.quad('glass',(cx-ln/2,-d/2,zb),(cx+ln/2,-d/2,zb),(cx+ln/2,-d/2,zt),(cx-ln/2,-d/2,zt),'#dfeeee')
        with s.density(.7):s.box('paint',0,-d/2,zt,x1-x0,t,H-zt,front);s.box('lacq',0,-d/2,2.18,1.84,.2,.08,fr);s.box('lacq',0,y0-.012+.02,zt-.02,x1-x0,.05,.08,fr)
        s.quad('glass',(-.8,-d/2,2.26),(.8,-d/2,2.26),(.8,-d/2,zt),(-.8,-d/2,zt),'#dfeeee')
        with s.density(.16):
            Y=-d/2-3.2;X=w/2+9;imgquad(s,street(st),(X,Y,-.35),(-X,Y,-.35),(-X,Y,4.6),(X,Y,4.6),mat='back')
            s.quad('stone',(-X,Y,-.03),(X,Y,-.03),(X,-d/2-.1,-.03),(-X,-d/2-.1,-.03),'#8d8982')
            s.R[-1]['keep']=s.R[-2]['keep']=True
    with s.density(.7):s.box('rug',0,-d/2+.75,.004,1.5,.95,.012,'#3a3835')
def downl(s,pts,p=30,tint=NEUT):
    with s.group('ceiling'):
        for x,y in pts:s.cyl('lacq',x,y,H-.012,.06,.012,'#f2f0ea',14);s.cyl('bulb_8_lamp',x,y,H-.015,.042,.004,'#fff1dc',10);s.light('SPOT',x,y,H-.03,p,tint,.05,g='lamp',spot=2.3)
def pend(s,x,y,drop,kind='dome',col='#2d4a3e',r=.18,p=30,tint=WARM2):
    with s.group('ceiling'):o=s.lod;s.lod=1.15;pendant(s,x,y,H,drop,kind,col,r,p,tint=tint);s.lod=o
def rail(s,x0,x1,y,n,tg,p=40,col='#1c1c1e'):
    with s.group('ceiling'):spotrail(s,x0,x1,y,H,n,p,tgt=tg,col=col)
def fill(s,w,d,p=60,tint=WARM2,win=70):
    s.light('AREA',0,0,H-.25,p,tint,w*.75,d*.7,g='lamp');s.light('AREA',0,-d/2+.05,1.6,win,(1,.95,.88),w*.8,1.8,rot=(pi/2,0,0),g='day')
def on(s,sg,w,y=0):return s.at(sg*(w/2-.1),y,0,-pi2 if sg>0 else pi2)
def RZ(a):return pi-a
# ---------------------------------------------------------------- pastry & bread (few triangles)
def bun(s,x,y,z,k=0,sc=1):
    with s.at(x,y,z,s.u(0,6),sc):
        if k==0: # kanelbulle
            s.lathe('matte',0,0,0,[(.046,.0),(.056,.018),(.043,.036),(.02,.03),(.012,.042),(0,.043)],s.jit('#b5713a',.008,.1),13);[s.box('matte',s.u(-.035,.035),s.u(-.035,.035),.034,.007,.007,.007,'#f7f3ea') for _ in range(4)]
        elif k==1:s.lathe('matte',0,0,0,[(.045,0),(.055,.02),(.04,.046),(0,.056)],s.jit('#c4854a',.008,.1),13)
        elif k==2:s.lathe('matte',0,0,0,[(.03,0),(.03,.03),(.0,.056)],'#3a2015',10) # chokladboll
        elif k==3: # croissant
            t=np.linspace(-1.35,1.35,7);s.tube('matte',np.stack([.055*np.sin(t),.04*np.cos(t),.024+0*t],1),.007+.02*np.cos(t),s.jit('#c07f3a',.008,.08))
        elif k==4:s.box('matte',0,0,0,.065,.085,.032,'#4a2818');s.box('matte',0,0,.032,.065,.085,.007,'#6a3a24');[s.box('matte',s.u(-.025,.025),s.u(-.035,.035),.039,.008,.008,.004,'#f4efe6') for _ in range(4)]
        elif k==5:s.lathe('matte',0,0,0,[(.045,0),(.052,.02),(.045,.032),(.042,.05),(.03,.052),(.04,.054),(.0,.082)],'#d9a566',12);s.lathe('matte',0,0,.03,[(.046,0),(.05,.012),(.044,.022)],'#f9f5ea',12) # semla
def cake(s,x,y,z,k=0,r=.12):
    s.cyl('ceramic',x,y,z,r*1.18,.012,'#f7f5ef',24)
    if k==0:s.lathe('gloss',x,y,z+.012,[(r,0),(r*1.0,.05),(r*.85,.09),(r*.45,.115),(0,.12)],'#9cc27a',24);s.soft('petal',x,y,z+.125,.045,.045,.03,.014,'#e79ab0') # prinsesstarta
    else:
        c,t=[('#4a2818','#6a3a24'),('#f4e8d2','#e9cfa0'),('#f7e4e4','#d85a6a'),('#e8c98a','#b5713a')][k-1];s.cyl('matte',x,y,z+.012,r,.075,c,24);s.cyl('matte',x,y,z+.087,r*1.01,.008,t,24)
        for i in range(8):a=i*pi/4;s.soft('gloss',x+math.cos(a)*r*.8,y+math.sin(a)*r*.8,z+.093,.026,.026,.024,.012,s.pick('#c0303a','#f7f3ea','#5a2a1a') if k!=1 else '#c9433a')
def caseglass(s,x,y,z,w,d=.56,h=.36):
    s.box('glass',x,y-d/2,z,w,.006,h);s.box('glass',x,y,z+h,w,d,.006);[s.box('glass',x+q*w/2,y,z,.006,d,h) for q in(-1,1)];s.box('metal',x,y,z,w+.02,d+.02,.018,'#c9c9c6')
    for q in(-1,1):s.box('metal',x+q*w/2,y-d/2,z,.012,.012,h,'#bdbdb8')
def trays(s,x,y,z,w,kinds,d=.5):
    n=len(kinds);q=w/n
    for i,k in enumerate(kinds):
        cx=x-w/2+q*(i+.5)
        if k>=10:cake(s,cx,y,z,k-10,min(.13,q*.4));continue
        s.box('ceramic',cx,y,z,q-.03,d-.06,.012,s.pick('#f4f1ea','#e8e0d0','#3a3a3a'));m=max(2,int((q-.05)/.125))
        for a in range(m):
            for b in range(3):bun(s,cx-(q-.06)/2+(q-.06)*(a+.5)/m,y-.16+b*.16,z+.012,k,1.05)
def loaf(s,x,y,z,k,rz=0):
    c=s.jit(['#a86a35','#8a5228','#c48a4a','#6a4226'][k%4],.008,.1)
    with s.at(x,y,z,rz):
        if k%3==2:s.lathe('terra',0,0,0,[(.09,0),(.115,.035),(.085,.09),(0,.115)],c,16)
        else:s.soft('terra',0,0,0,.27,.13,.11,.052,c,puff=.1)
        for q in(-.06,0,.06):s.box('matte',q*(1 if k%3!=2 else .7),0,.105 if k%3!=2 else .1,.012,.085,.006,'#ecd2a4',rz=.5)
def baguette(s,x,y,z,L=.55,rz=0,tilt=None):
    with s.at(x,y,z,rz,m=tilt):
        t=np.linspace(0,1,7);s.tube('terra',np.stack([0*t,0*t,L*t],1),.036*np.array([.45,.85,1,1,1,.85,.4]),s.jit('#bd8445',.008,.08))
def basket_(s,x,y,z,w=.42,d=.34,h=.13,c='#b98a54'):
    s.box('rug',x,y,z,w-.03,d-.03,.03,mixc(c,-.3))
    for a,b,e,f in((0,-d/2,w,.02),(0,d/2,w,.02),(-w/2,0,.02,d),(w/2,0,.02,d)):s.box('rug',x+a,y+b,z,e,f,h,c)
def jar(s,x,y,z,c,r=.055,h=.16):s.lathe('gloss',x,y,z,[(r,0),(r,h*.8),(r*.8,h*.86)],mixc(c,.12),12);s.cyl('wood',x,y,z+h*.84,r*.86,h*.14,'#b98a5a',12)
def cups(s,x0,x1,y,z,cols,dx=.12):
    x=x0
    while x<x1:
        s.lathe('ceramic',x,y,z,[(.028,0),(.042,.03),(.044,.075),(.038,.074),(.03,.02),(0,.015)],s.pick(cols),12);x+=dx
def cupset(s,x,y,z,c='#f4f1ea'):s.lathe('ceramic',x,y,z,[(.04,0),(.075,.012),(.03,.006)],c,16);s.lathe('ceramic',x,y,z+.006,[(.022,0),(.04,.025),(.042,.06),(.036,.058),(.0,.05)],c,14);s.cyl('matte',x,y,z+.052,.034,.002,'#3b2115',10)
def barista(s,x,y,z,col):
    """espresso machine facing the staff (+y)"""
    with s.at(x,y,z,pi):
        s.soft('metal',0,0,.07,.72,.46,.36,.04,'#cfd1d2');s.box('lacq',0,0,.42,.74,.48,.05,col);s.box('matte',0,-.235,.14,.6,.01,.18,'#222224');s.box('metal',0,-.02,0,.68,.42,.07,'#8f9294')
        for q in(-.18,.18):s.cyl('metal',q,-.27,.2,.035,.06,'#b5b7b9',12);s.rod('matte',(q,-.28,.21),(q,-.42,.2),.014,'#1a1512')
    with s.at(x,y,z):s.box('lacq',0,-.232,.16,.5,.006,.14,mixc(col,-.15));[cups(s,-.28,.3,q,.48,['#f4f1ea','#e4dccb'],.095) for q in(-.12,.02,.14)]
def grinder_(s,x,y,z):s.box('lacq',x,y,z,.17,.24,.3,'#26272a',b=.02);s.lathe('gloss',x,y,z+.3,[(.05,0),(.09,.15),(0,.16)],'#4a2f1c',14)
def reg(s,x,y,z,rz=0):
    with s.at(x,y,z,rz):s.box('lacq',0,0,0,.12,.16,.02,'#222326');s.box('lacq',0,.02,.02,.03,.03,.16,'#222326');s.box('lacq',0,0,.14,.32,.022,.23,'#1b1c1f',m=Rx(-.25));s.pic(art.screen(0),0,-.016,.15,.29,.2,m=Rx(-.25));s.box('gloss',.27,-.04,0,.08,.15,.05,'#2c2d31')
def counter_(s,x,y,w,col,top,mat='lacq',topm='wood',slat=False,d=.7):
    """h 1.05 with panelled or slatted front (-y)"""
    s.box(mat,x,y,.08,w,d,.92,col);s.box('matte',x,y+.02,0,w-.08,d-.1,.08,'#1f1f1f');s.box(topm,x,y,1.0,w+.1,d+.1,.05,top,b=.015)
    if slat:
        n=int(w/.075)
        for i in range(n):s.box('wood',x-w/2+(i+.5)*w/n,y-d/2-.012,.1,.045,.024,.88,s.jit(slat,.006,.06))
    else:
        n=max(1,int(round(w/.6)));q=w/n
        for i in range(n):
            cx=x-w/2+q*(i+.5)
            for a,b,c,e in((cx,.16,q-.09,.035),(cx,.86,q-.09,.035)):s.box(mat,a,y-d/2-.008,b,c,.018,e,mixc(col if isinstance(col,str) else '#888888',.12))
            for k in(-1,1):s.box(mat,cx+k*(q/2-.06),y-d/2-.008,.16,.035,.018,.735,mixc(col if isinstance(col,str) else '#888888',.12))
def bookrow(s,x0,x1,y,z,h,d):
    x=x0
    while x<x1-.02:
        w=s.u(.018,.048);hh=h*s.u(.68,.96);c=s.jit(s.pick(BOOKS),.01,.08)
        for _ in range(s.rng.choice([1,1,2,3])):
            if x+w>x1:break
            s.box('matte',x+w/2,y+d*.45,z,w-.0015,d*.9,hh,c)
            if w>.03 and s.rng.random()<.5:s.box('matte',x+w/2,y-.0008,z+hh*.65,w*.7,.003,hh*.14,s.pick('#e8dfc8','#c9a24b','#f4f1ea'))
            x+=w
        if s.rng.random()<.06:x+=s.u(.03,.1)
def bcase(s,x,w,h,d,rows,col,back,extra=True):
    s.box('wood',x,-.008,0,w,.014,h,back);[s.box('wood',x+q*(w/2-.014),-d/2,0,.028,d,h,col) for q in(-1,1)];s.box('wood',x,-d/2,0,w-.05,d-.03,.09,col);s.box('wood',x,-d/2-.01,h-.02,w+.02,d+.04,.05,col)
    for i in range(rows):
        z=.09+(h-.12)*i/rows;s.box('wood',x,-d/2,z,w-.05,d-.01,.024,col);sh=(h-.12)/rows-.03;a,b=x-w/2+.035,x+w/2-.035;r=s.rng.random()
        if extra and r<.22:m=a+(b-a)*s.u(.45,.7);bookrow(s,a,m,-d+.03,z+.024,min(.29,sh),d-.06);vase(s,(m+b)/2,-d*.5,z+.024,min(.24,sh*.8))
        elif extra and r<.34:m=a+(b-a)*s.u(.4,.6);bookrow(s,m,b,-d+.03,z+.024,min(.29,sh),d-.06);stackbooks(s,(a+m)/2,-d*.5,z+.024,4,.16,.2)
        else:bookrow(s,a,b,-d+.03,z+.024,min(.29,sh),d-.06)
def candleh(s,x,y,z):s.cyl('gloss',x,y,z,.036,.06,'#c98a4a',12);s.cyl('bulb_3_lamp',x,y,z+.05,.026,.012,'#ffce8a',8)
def plant_(s,k,x,y,sc=1,**a):plant(s,k,x,y,0,sc,**a)
def menurows(k):return {'w':[('Bryggkaffe','35'),('Caffe latte','48'),('Flat white','46'),('Kärleksmums','45'),('Cannoli','45'),('Kanelbulle','38')],'c':[('Bryggkaffe','32'),('Caffe latte','45'),('Cappuccino','42'),('Te','30'),('Kanelbulle','35'),('Kärleksmums','42')],'b':[('Surdegsbröd','65'),('Kanelbulle','35'),('Kardemummabulle','37'),('Prinsesstårta','52'),('Baguette','39'),('Frallor','8')]}[k]
def framed(s,x,z,w,h,i,fr='#2a2320',mat=.05,y=0):pic(s,i,x,y,z,w,h,fr,mat)
# ================================================================ rooms
def wilmer(s):
    w,d=11,8;g='#4a6154';room(s,w,d,g,floor_img('wilmer',w-.2,d,'herring',('#8a5c38','#94643e','#7d5231'),.1,.6),skc='#26332c',ceil='#ece4d2',fr='#26332c',wains=(1.02,'#2c3b33'),st=0)
    cx=-w/2+2.6;cy=d/2-1.3;counter_(s,cx,cy,4.2,'#6a4429','#2f2622',mat='wood',topm='stone');caseglass(s,-w/2+1.8,cy,1.05,2.0);trays(s,-w/2+1.8,cy,1.07,1.9,[11,3,0,14,2]);barista(s,-w/2+3.6,cy+.02,1.05,'#7a2f26');grinder_(s,-w/2+4.15,cy+.05,1.05);reg(s,-w/2+3.02,cy,1.05,pi);candleh(s,-w/2+4.5,cy-.2,1.05)
    with s.at(cx,d/2-.1):
        s.box('wood',0,-.14,0,4.6,.28,.88,'#5b3c28');s.box('stone',0,-.15,.88,4.64,.3,.04,'#2f2622')
        for i in range(8):s.box('wood',-2.0+i*.575,-.285,.1,.54,.014,.72,'#64432d')
        for r in range(4): # tiles behind
            for i in range(31):s.box('tile',-2.25+i*.15,-.006,.95+r*.1,.147,.01,.097,s.jit('#4f7364',.012,.1))
        for z in(1.45,1.86):
            s.box('wood',0,-.13,z,4.2,.24,.035,'#8a5c38');x=-2.0
            while x<2.0:
                k=s.rng.randint(0,5)
                if k<3:cups(s,x,x+.34,-.13,z+.035,['#f1ead8','#c98a5a','#7f9680','#e4d3b5']);x+=.4
                elif k==3:jar(s,x+.05,-.13,z+.035,s.pick('#5a3a22','#b98a4a','#8a9a5a','#d8c8a4'));x+=.16
                elif k==4:bottle(s,x+.04,-.13,z+.035,.26,s.pick('#4a2a16','#a8641f','#2c4a2a'),mat='gloss');x+=.12
                else:s.cyl('lacq',x+.06,-.13,z+.035,.055,.17,s.pick('#2b2b2e','#a5402f','#c9b48f'),12);x+=.17
            s.box('bulb_4_lamp',0,-.03,z-.012,4.0,.012,.01,'#ffcf96');s.light('AREA',0,-.1,z-.03,9,WARM,4.0,.05,g='lamp')
        cups(s,-2.1,-.9,-.15,.92,['#f1ead8']);[jar(s,.3+i*.14,-.15,.92,c) for i,c in enumerate(('#5a3a22','#b98a4a','#7a8a4a','#d8c8a4','#6a2f22'))]
        s.pic(boardimg('wilmer','KAFFEBAR',menurows('w'),900,300,'#1f2a24','#efe4cc',cols=2),0,-.03,2.3,2.7,.72);s.box('wood',0,-.012,2.27,2.76,.022,.78,'#8a5c38')
    # living room
    with s.density(1.0):s.quad('imgx:'+art.wallpaper('rug','#86503f','#d2b896','#3c4f55',sz=1024 if 0 else 512),(0,-1.9,.012),(3.6,-1.9,.012),(3.6,.7,.012),(0,.7,.012));s.box('rug',1.8,-.6,0,3.62,2.62,.006,'#7a3526')
    sofa(s,1.8,.9,2.4,0,'#cdbb98',d=.85,cush=['#b5562f','#5f7a5c','#d8a94a'],seats=3);sofa(s,1.8,-2.2,2.4,pi,'#56786c',d=.85,cush=['#d9b98a','#a8573f'],seats=3);sofa(s,w/2-.6,-.6,1.0,-pi2,'#a8623f','leather',d=.85,seats=1)
    s.box('wood',1.8,-.65,.33,1.2,.7,.05,'#7a5030',b=.015);s.box('wood',1.8,-.65,.14,1.05,.55,.025,'#7a5030');[s.box('wood',1.8+a*.54,-.65+b*.29,0,.05,.05,.33,'#5b3c28') for a in(-1,1) for b in(-1,1)];stackbooks(s,1.42,-.5,.38,3,.2,.27);candleh(s,2.15,-.75,.38);cupset(s,1.75,-.8,.38,'#c98a5a');cupset(s,2.05,-.5,.38,'#7f9680');v=vase(s,1.75,-.52,.38,.16,'#e9e4da',0);stackbooks(s,1.6,-.65,.165,4,.22,.28)
    for x,y in((w/2-.5,d/2-.5),(-.6,-.2)):floorlamp(s,x,y,1.62,power=26,col='#e8cf9e')
    plant_(s,'monstera',w/2-.5,-d/2+.6,1.15,potc='#b4643e',potm='terra');plant_(s,'ficus',-w/2+.5,-d/2+.6,1.15,potm='ceramic',potc='#d8cdb8');plant_(s,'palm',.4,d/2-.5,.85,potm='terra',potc='#a85a38')
    gal=[(1.15,1.45,.62,.8,1),(1.95,1.3,.75,.55,0),(1.95,1.95,.5,.62,3),(2.75,1.4,.62,.82,4),(3.45,1.35,.5,.5,6),(3.45,1.95,.55,.7,2),(4.15,1.5,.6,.78,9),(1.15,2.35,.5,.42,5),(2.75,2.32,.55,.45,8),(4.15,2.38,.48,.4,13)]
    for x,z,a,b,i in gal:framed(s,x,z,a,b,i,s.pick('#a8823c','#2a2320','#6a4429'),.045,y=d/2-.1)
    with s.at(4.75,d/2-.1):R.sconce(s,0,0,1.75)
    with on(s,-1,w):
        for q in(-.8,0,.8):bcase(s,q,.8,2.45,.4,7,'#5b3c28','#3a271c')
        [stackbooks(s,q,-.2,2.48,s.rng.randint(3,6)) for q in(-1.0,.1)];plant(s,'pothos',.7,-.2,2.48,.8);framed(s,-1.9,1.35,.7,.9,7,'#a8823c');framed(s,1.75,1.5,.55,.7,10,'#2a2320');R.sconce(s,-2.7,0,1.8)
    with on(s,1,w):
        framed(s,1.35,1.35,1.0,.75,8,'#a8823c');framed(s,.3,1.35,.6,.8,11,'#2a2320');framed(s,-.55,1.35,.75,.95,15,'#6a4429');R.sconce(s,-1.5,0,1.8);R.sconce(s,2.2,0,1.8)
        for z in(1.35,1.75,2.15):s.box('wood',-2.5,-.12,z,1.3,.23,.03,'#8a5c38');bookrow(s,-3.1,-2.5,-.22,z+.03,.28,.19);vase(s,-2.25,-.12,z+.03,.22);jar(s,-2.0,-.12,z+.03,'#b98a4a')
    for tx,ty in((-2.2,-1.8),(-1.1,-.4)):
        s.lathe('wood',tx,ty,.70,[(0,0),(.34,0),(.345,.02),(.34,.035),(0,.035)],'#7a5030',28);s.cyl('lacq',tx,ty,0,.2,.025,BLACKM,20);s.cyl('lacq',tx,ty,.02,.028,.69,BLACKM,8);candleh(s,tx,ty,.735);cupset(s,tx-.13,ty-.13,.735,'#e9dfc8');chair(s,tx,ty-.65,RZ(0),'wood','#2f3d35');chair(s,tx,ty+.65,RZ(pi),'wood','#2f3d35')
    # in the window
    with s.group('front'):
        for x in(-4.2,-3.2,-2.0,2.0,3.0,4.0):plant(s,s.pick('fern','pelargonium','herb','succulent'),x,-d/2+.12,.59,1.1)
        for q in(-1,1):
            for a in(1.02,5.3):drape(s,'cloth',q*a-.16,q*a+.16,-d/2+.2,.62,2.62,'#8a4a34',4,.03)
        s.rod('metal',(-5.35,-d/2+.2,2.63),(5.35,-d/2+.2,2.63),.012,BRASS)
    for x in(-w/2+1.4,cx,-w/2+3.8):pend(s,x,cy-.05,1.15,'dome','#8a6a30',.17,42)
    pend(s,1.8,-.65,.72,'paper',r=.26,p=110);pend(s,-2.2,-1.8,1.35,'dome','#8a4a34',.2,70);pend(s,-1.1,-.4,1.35,'dome','#8a4a34',.2,70);pend(s,4.3,-2.4,1.0,'globe',r=.14,p=60);pend(s,-4.2,-2.2,1.0,'globe',r=.14,p=60)
    with s.group('ceiling'):rosette(s,1.8,-.65,H,.42)
    rail(s,.8,4.6,d/2-1.3,6,lambda x:(x,d/2-.1,1.8),38);rail(s,-4.2,-4.0,0,1,lambda x:(-w/2+.4,0,1.4),0) if 0 else None;fill(s,w,d,150,WARM2,70)
    return w,d,[(cx,cy,4.2,.7,1.4),(1.8,.9,2.4,.85,.9),(1.8,-2.2,2.4,.85,.9),(-w/2+.3,0,.4,2.4,2.5)]
def cafe(s):
    w,d=9,7;room(s,w,d,'#efe8da',floor_img('cafe',w-.2,d,'plank',('#cfae80','#c8a675','#d6b88c'),.15,2.4,gaink=.04),skc='#f4f0e6',cor=.08,fr='#2f3134',back='#f1ebdf',right='#b9c2b4',st=1)
    cx=-w/2+2.6;cy=d/2-1.3;counter_(s,cx,cy,4.2,'#d9c7a6','#efece4',topm='marble',slat='#c9a273');caseglass(s,-w/2+1.8,cy,1.05,2.0);trays(s,-w/2+1.8,cy,1.07,1.9,[0,12,2,3,4]);barista(s,-w/2+3.6,cy+.02,1.05,'#e9e6df');grinder_(s,-w/2+4.15,cy+.05,1.05);reg(s,-w/2+3.02,cy,1.05,pi);v=vase(s,-w/2+4.5,cy-.12,1.05,.22,'#c98a6a',1)
    with s.at(cx,d/2-.1):
        n=62
        for i in range(n):s.box('wood',-2.35+i*4.7/n,-.018,.92,.048,.036,2.2,s.jit('#bf9566',.008,.07))
        s.box('matte',0,-.002,.9,4.72,.004,2.24,'#3a2f26');s.box('lacq',0,-.14,0,4.6,.28,.86,'#e9e4d8');s.box('marble',0,-.15,.86,4.64,.3,.04,'#efece4')
        for i in range(8):s.box('lacq',-2.0+i*.575,-.285,.1,.55,.014,.72,'#f1ede3')
        for z in(1.42,1.8):
            s.box('wood',0,-.15,z,3.6,.24,.035,'#d6b88c');x=-1.7
            while x<1.65:
                k=s.rng.randint(0,5)
                if k<3:cups(s,x,x+.34,-.15,z+.035,['#f7f5ef','#9fb8b8','#e4d8c4','#c98a6a']);x+=.4
                elif k==3:jar(s,x+.05,-.15,z+.035,s.pick('#5a3a22','#c9a24b','#e4d3b5'));x+=.16
                elif k==4:plant(s,s.pick('herb','succulent'),x+.08,-.15,z+.035,.8);x+=.22
                else:product(s,0,x+.06,-.22,z+.035,.11,.09,.2);x+=.15
            s.light('AREA',0,-.12,z-.03,9,WARM2,3.4,.05,g='lamp')
        cups(s,-2.1,-.6,-.15,.9,['#f7f5ef','#9fb8b8']);s.pic(boardimg('cafe','KAFFE & FIKA',menurows('c'),900,300,'#2b2f30','#f4efe4',cols=2),0,-.05,2.28,2.6,.74);s.box('lacq',0,-.038,2.26,2.66,.02,.78,'#1d1f20')
    for i,(tx,ty) in enumerate(((1.5,1.4),(2.9,-.6),(.2,-1.6),(-2.4,-1.6))):
        s.lathe('wood',tx,ty,.71,[(0,0),(.36,0),(.38,.015),(.38,.03),(0,.03)],'#dcc39a',30);s.cyl('lacq',tx,ty,0,.2,.02,'#2b2d30',22);s.cyl('lacq',tx,ty,.02,.024,.69,'#2b2d30',8);chair(s,tx-.65,ty,RZ(pi2),'shell',['#e9e4da','#6f8a86','#e9e4da','#c98a5a'][i]);chair(s,tx+.65,ty,RZ(-pi2),'shell',['#2f3a3d','#e9e4da','#6f8a86','#e9e4da'][i])
        candleh(s,tx,ty+.12,.74)
        if i!=2:cupset(s,tx-.14,ty-.05,.74,'#f4f1ea')
        vase(s,tx+.05,ty,.74,.13,'#8ea08c',1);[s.rod('leaf',(tx+.05,ty,.84),(tx+.05+s.u(-.05,.05),ty+s.u(-.05,.05),1.02),.0025,'#7a8f5a') for _ in range(4)]
    with s.at(w/2-.35,.5,0,-pi2):
        s.box('wood',0,.02,.0,3.0,.42,.4,'#d0ae7e');s.soft('fabric',0,.02,.39,2.96,.42,.07,.03,'#7f938c');[s.soft('fabric',-1.2+i*.6,.18,.45,.5,.13,.42,.05,s.pick('#d8a94a','#e9e2d2','#c0755a','#5f7a80'),puff=.6,m=Rx(-.15)) for i in range(5)]
        n=40;[s.box('wood',-1.5+i*3/n+.02,.232,.46,.045,.02,.62,s.jit('#c9a273',.006,.06)) for i in range(n)]
    with on(s,1,w):[framed(s,-1.6+i*.95,1.35+.0*i,.72,.95,j,'#d6b88c',.05) for i,j in enumerate((3,4,0))];framed(s,2.2,1.3,.7,.9,17,'#d6b88c')
    with on(s,-1,w):
        framed(s,-2.0,1.2,1.1,1.4,4,'#2b2d30',.0);framed(s,-.7,1.35,.7,.9,9,'#d6b88c')
        for z in(1.2,1.6,2.0):s.box('wood',.75,-.14,z,1.6,.26,.03,'#d6b88c');x=.05
        for z in(1.2,1.6,2.0):
            x=.05
            while x<1.45:
                k=s.rng.randint(0,3)
                if k==0:product(s,s.pick(0,5,13,3),x+.06,-.22,z+.03,.11,.1,.21);x+=.13
                elif k==1:cups(s,x,x+.2,-.14,z+.03,['#f7f5ef','#9fb8b8','#c98a6a']);x+=.26
                elif k==2:stackbooks(s,x+.1,-.14,z+.03,3);x+=.24
                else:vase(s,x+.07,-.14,z+.03,.2);x+=.2
    with s.at(1.9,d/2-.1):framed(s,-.35,1.25,1.05,1.35,16,'#d6b88c',.06);framed(s,.75,1.45,.75,.95,1,'#d6b88c',.05);framed(s,1.65,1.35,.6,.8,12,'#2b2d30',.05)
    plant_(s,'olive',-w/2+.5,-d/2+.6,1.35,potm='ceramic',potc='#d8d2c6');plant_(s,'ficus',w/2-.5,d/2-.5,1.3,potm='ceramic',potc='#6f8a86')
    with s.group('front'):
        for x in(-3.6,-2.7,1.6,2.5,3.6):plant(s,s.pick('herb','succulent','fern','orchid'),x,-d/2+.12,.59,1.1)
    for tx,ty,c in((1.5,1.4,'#6f8a86'),(2.9,-.6,'#e9e4da'),(.2,-1.6,'#e9e4da'),(-2.4,-1.6,'#c98a5a')):pend(s,tx,ty,1.3,'dome',c,.21,45)
    for x in(-w/2+1.2,-w/2+2.2,-w/2+3.2,-w/2+4.2):pend(s,x,cy,1.05,'globe',r=.12,p=26)
    downl(s,[(x,y) for x in(-3,-1,1,3) for y in(-2.4,.4)],26);rail(s,.8,4.0,d/2-1.4,4,lambda x:(x,d/2-.1,1.7),34);fill(s,w,d,80,NEUT,60)
    return w,d,[(cx,cy,4.2,.7,1.4),(w/2-.35,.5,.4,3,.9)]
def bakery(s):
    w,d=8,6;room(s,w,d,'#f4ecdc',floor_img('bakery',w-.2,d,'tile',('#e9e2d2','#b9c4b8'),.3,ppm=200,v=.03,gap=.0035),skc='#f7f3ea',cor=.1,fr='#8a6240',front='#e9dcc4',st=2,back='#f4ecdc')
    cy=d/2-1.6;counter_(s,0,cy,5,'#b9d0c4','#e9d2a8',topm='wood');caseglass(s,-1.2,cy,1.05,2.2);trays(s,-1.2,cy,1.07,2.1,[10,0,12,5,14]);reg(s,.85,cy,1.05,pi);caseglass(s,1.75,cy,1.05,1.1);trays(s,1.75,cy,1.07,1.02,[3,1,0]);s.box('wood',.35,cy-.1,1.05,.4,.3,.025,'#a87848');[loaf(s,.35+q*.0,cy-.1,1.075+.0,0,.3) for q in(0,)]
    with s.at(0,d/2-.1):
        for r in range(22):
            for i in range(int(6.4/.3)):
                if r<4 or 0:s.box('tile',-3.05+i*.3+.0,-.006,.9+r*.0+.1*r-.9+.0,.296,.01,.097,s.jit('#f7f5ee',.004,.03))
        s.box('wood',0,-.012,.42,6.1,.02,1.95,'#c9a273')
        for q in(-3.02,-1.01,1.01,3.02):s.box('wood',q,-.2,0,.045,.4,2.36,'#9a6e44')
        s.box('wood',0,-.2,.0,6.0,.38,.42,'#b98a5a')
        for r in range(4):
            z=.5+r*.45;s.box('wood',0,-.2,z,6.0,.4,.035,'#a87848');s.box('wood',0,-.4,z+.02,6.0,.015,.05,'#8a5c38')
            for sec in range(3):
                x0=-2.95+sec*2.0;k=(r*3+sec)%6
                if k in(0,3):[loaf(s,x0+.19+i*.31,-.2+.02*(i%2),z+.035,(r+sec)%4 if k else 1,s.u(-.12,.12)+pi2*0) for i in range(6)]
                elif k==1:
                    for i in range(6):
                        for j in(0,1):loaf(s,x0+.18+i*.31,-.28+j*.0+.1,z+.035+j*.1,2,s.u(0,3))
                elif k==2:[ (basket_(s,x0+.32+i*.62,-.2,z+.035,.54,.33,.1),[bun(s,x0+.32+i*.62+a*.12,-.2+b*.11,z+.07+.04*((a+b)%2),1,1.15) for a in(-1.6,-.6,.4,1.4) for b in(-1,0,1)]) for i in range(3)]
                elif k==4:
                    for i in range(3):basket_(s,x0+.32+i*.62,-.2,z+.035,.5,.3,.12);[baguette(s,x0+.1+i*.62+.05*q,-.2+.06*((q%3)-1),z+.11+.05*(q%2),.44,tilt=Ry(pi2)) for q in range(5)] if 0 else [loaf(s,x0+.22+i*.62+.2*q,-.2,z+.07,3,.8) for q in(0,1)]
                else:[(s.box('ceramic',x0+.24+i*.47,-.2,z+.035,.42,.33,.015,'#3a3a3a'),[bun(s,x0+.24+i*.47+a*.13,-.2+b*.13,z+.05,0,1.15) for a in(-1,0,1) for b in(-.7,.7)]) for i in range(4)]
                for q in range(3):s.pic(art.sign(s.pick('RÅG','SURDEG','LEVAIN','DINKEL','FRALLOR'),160,64,'#f7f3e6','#5a3a26'),x0+.35+q*.62,-.412,z+.035,.15,.06)
            s.light('AREA',0,-.34,z+.42,8,WARM2,5.8,.04,g='lamp')
        s.pic(boardimg('bakery','BAGERI',menurows('b'),1000,300,'#5f7a6c','#fbf4e4',cols=2),1.55,-.03,2.42,2.5,.66);s.box('wood',1.55,-.012,2.39,2.56,.022,.72,'#a87848')
        s.pic(art.sign('NYBAKAT',640,150,'#f4ecdc','#8a5c38',art.F2,.8),-1.5,-.01,2.5,2.0,.47)
    s.box('wood',w/2-.6,-1,.74,.9,1.6,.05,'#a87848',b=.015);[s.box('wood',w/2-.6+a*.38,-1+b*.72,0,.07,.07,.74,'#8a5c38') for a in(-1,1) for b in(-1,1)];s.box('wood',w/2-.6,-1,.2,.8,1.5,.03,'#a87848')
    for i in range(3):basket_(s,w/2-.6,-1.52+i*.52,.79,.78,.46,.12);[(bun(s,w/2-.6+a*.13,-1.52+i*.52+b*.12,.83+.045*((a+b+4)%2),[1,0,3][i],1.2)) for a in(-2,-1,0,1,2) for b in(-1,0,1)]
    for i in(-1,0,1):s.box('rug',w/2-.6,-1+i*.48,.23,.6,.4,.2,'#c9a273')
    with on(s,1,w):
        for z in(1.5,1.9):s.box('wood',.9,-.13,z,1.9,.24,.03,'#a87848');[jar(s,.05+i*.17,-.13,z+.03,s.pick('#8a2f3a','#d8902f','#6a3a5a','#c9b45a','#b5402f'),.055,.15) for i in range(11)]
        framed(s,-1.2,1.3,.9,1.15,4,'#a87848')
    with on(s,-1,w):
        framed(s,.3,1.3,.7,.9,10,'#a87848');framed(s,-.6,1.3,.7,.9,3,'#a87848')
        for i in range(3):s.rod('metal',(1.2+i*.35,0,1.95),(1.2+i*.35,-.07,1.93),.007,BRASS);s.grid('cloth',lambda u,v:(1.2+i*.35+(u-.5)*.26*(1+.3*(1-v)),-.06-.02*np.sin(u*9),1.25+.68*v),8,6,['#f1ead8','#8aa396','#c98a6a'][i])
        for q in range(6):baguette(s,-1.85+.07*q,-.2+.05*(q%2),.35,.6,tilt=Ry(.05*(q-3)))
        s.lathe('rug',-1.68,-.2,0,[(0,0),(.17,0),(.22,.55),(.2,.55),(.17,.3),(0,.3)],'#b98a54',20)
    plant_(s,'olive',-w/2+.5,-d/2+.6,1.35,potm='terra',potc='#b4643e')
    with s.group('front'):
        for x in(-3.2,-2.3,-1.5,1.6,2.4,3.2):plant(s,s.pick('pelargonium','herb'),x,-d/2+.12,.59,1.1)
        drape(s,'cloth',-3.85,-1.0,-d/2+.12,2.12,2.56,'#f4ecdc',14,.02);drape(s,'cloth',1.0,3.85,-d/2+.12,2.12,2.56,'#f4ecdc',14,.02)
    for x in(-2,-1,0,1,2):pend(s,x,cy-.02,1.0,'dome',['#b9d0c4','#e9e4da'][int(x)%2],.18,36)
    pend(s,-1.6,-1.2,.72,'paper',r=.23,p=55);pend(s,1.2,-1.2,.72,'paper',r=.23,p=55);downl(s,[(3.4,-1.0),(-3.2,.6),(3.2,.8)],34);rail(s,-2.8,2.8,d/2-1.05,7,lambda x:(x,d/2-.2,1.3),40,'#f1eee7');fill(s,w,d,70,NEUT,60)
    return w,d,[(0,cy,5,.7,1.4),(w/2-.6,-1,.9,1.6,.9)]
def apples(s,x,y,z,w,d,c,r=.038,tilt=.3,k=None):
    """open crate, one visible layer of fruit"""
    with s.at(x,y,z,m=Rx(tilt)):
        s.box('matte',0,0,.05,w-.02,d-.02,.03,mixc(c,-.45))
        for a in(-1,1):s.box('wood',a*w/2,0,0,.014,d,.13,'#c9a273');s.box('wood',0,a*d/2,0,w,.014,.13,'#c9a273')
        V,F=softunit(2);V=V/np.linalg.norm(V,axis=1)[:,None];nx=int(w/(2.05*r));ny=int(d/(2*r));Ms=[];C=[]
        for l in(0,1):
            for i in range(nx-l):
                for j in range(ny-l):Ms.append(T(-w/2+r*1.15+(i+.5*l)*(w-2.3*r)/(nx-1),-d/2+r*1.1+(j+.5*l)*(d-2.2*r)/max(1,ny-1),.09+r*.6+l*r*1.3)@Rz(s.u(0,6))@Sc(r*(k or (1,1,.93))[0],r*(k or (1,1,.93))[1],r*(k or (1,1,.93))[2]));C.append(s.jit(c,.015,.1))
        s.inst('lacq',V,F,Ms,C,smooth=True)
def supermarket(s):
    w,d=16,12;red='#b5382f';room(s,w,d,'#f1ede4',floor_img('super',w-.2,d,'tile',('#ddd8cd','#d8d3c7','#e0dbd1'),.6,ppm=120,v=.025,gap=.005),skc='#8d8d88',cor=.06,ceil='#eeeeea',fr='#3a3d40',back='#5b3f33',st=3,fd=.72,wd=.45)
    food=[0,1,2,3,4,5,6,7,8,9,10,11,23,24,25,27,28,29];sweet=[12,13,26,31,30,6,14,12];bread=[14,3,4,28,6,7,27,26];milk=[15,16,17,19,20,21,22,15,21]
    def gondola(x,ids,bot):
        s.box('lacq',x,1.2,0,.88,5.0,.12,'#4a4c4e');s.box('lacq',x,1.2,.12,.05,5.0,1.6,'#e4e2dc')
        for sg in(-1,1):
            with s.at(x,1.2,0,-sg*pi2*-1):
                for i in range(4):
                    z=[.12,.55,.95,1.33][i];dd=[.42,.4,.36,.32][i]
                    s.box('lacq',0,-dd/2,z,4.98,dd,.025,'#f1f0ec');h=[.4,.37,.35,.34][i]
                    for q in range(4):facings(ids[sg<0],dens=.96,bot=bot)(s,i,-2.47+q*1.24,-2.47+(q+1)*1.24-.02,-dd+.015,z+.025,h,dd)
        for sg in(-1,1): # end caps
            with s.at(x,1.2+sg*2.5,0,0 if sg<0 else pi):
                s.box('lacq',0,-.012,.1,.9,.024,1.72,'#e4e2dc')
                if sg<0:s.pic(art.sign(['SKAFFERI','GODIS','BRÖD'][int(x/3)+1],384,96,red,'#ffffff'),0,-.03,1.52,.86,.215)
        with s.at(x,-1.3):
            for r in(0,1):s.box('lacq',0,-.13,.12+r*.44,.86,.24,.025,'#f1f0ec');facings(ids[0],wr=(.12,.16),dens=1,bot=0)(s,r,-.42,.42,-.24,.145+r*.44,.38,.2)
        with s.at(x,1.2):
            for y,rz in((-2.52,0),):s.pic(art.sign('REA' if x==0 else 'VECKANS',384,220,'#f2cf3f','#b5382f',fs=.3),0,y-.012,1.1,.5,.29)
        with s.group('ceiling'):
            for y in(-.6,):
                t=['SKAFFERI','GODIS & CHIPS','BRÖD'][int(x/3)+1];s.box('lacq',x,y,2.42,1.3,.03,.3,'#5b3f33')
                s.pic(art.sign(t,520,120,'#5b3f33','#fbf4e4'),x,y-.018,2.42,1.3,.3);s.pic(art.sign(t,520,120,'#5b3f33','#fbf4e4'),x,y+.018,2.42,1.3,.3,rz=pi);[s.rod('metal',(x+q,y,2.72),(x+q,y,H),.004,'#77777a') for q in(-.55,.55)]
    gondola(-3,(food,food),.12);gondola(0,(sweet,sweet),.05);gondola(3,(bread,food),.0)
    # chilled wall, right
    with on(s,1,w,1):
        s.box('lacq',0,-.03,0,8,.06,2.25,'#e9ecec');s.box('lacq',0,-.36,0,8,.72,.3,'#3a3d40');s.box('lacq',0,-.36,2.05,8,.72,.28,'#5b3f33');s.pic(art.sign('MEJERI',900,110,'#5b3f33','#fbf4e4'),-2,-.725,2.08,3,.23);s.pic(art.sign('KYLT',900,110,'#5b3f33','#fbf4e4'),2,-.725,2.08,3,.23)
        for i in range(9):s.box('lacq',-4+i,-.36,.3,.04,.7,1.75,'#d8dcdc')
        for r in range(4):
            z=.32+r*.43
            for i in range(8):s.box('lacq',-3.5+i,-.32,z,.95,.6,.02,'#eef0f0');facings(milk,wr=(.085,.13),dens=.97)(s,r,-3.96+i,-3.05+i,-.6,z+.02,.38,.5)
        for i in range(8):s.box('bulb_5_lamp',-3.5+i,-.66,2.035,.9,.03,.012,'#f4faff');s.quad('glass',(-3.98+i,-.72,.3),(-3.02+i,-.72,.3),(-3.02+i,-.72,2.05),(-3.98+i,-.72,2.05),'#e4f0f2');s.box('metal',-3.08+i,-.735,.9,.02,.025,.6,'#8f9396')
        s.light('AREA',0,-.62,2.0,130,(.95,.98,1),7.8,.08,g='lamp')
    with s.at(0,0):
        [framed(s,0,0,0.001,0.001,1) for _ in ()]
    # produce island
    X,Y=-w/2+2.2,-2.6;s.box('wood',X,Y,.1,2.4,1.2,.5,'#9a6e44');s.box('matte',X,Y,0,2.3,1.1,.1,'#2a2622')
    for i in range(9):s.box('wood',X-1.08+i*.27,Y-.606,.13,.25,.014,.44,s.jit('#a87848',.008,.08));s.box('wood',X-1.08+i*.27,Y+.606,.13,.25,.014,.44,s.jit('#a87848',.008,.08))
    fr=[('#c03328',.038,None),('#7fa83a',.038,None),('#e0a02c',.042,None),('#e6c63c',.034,(1,1.5,.9)),('#c8432c',.036,None),('#4f7f3a',.032,(1,1.9,.85)),('#6a3a56',.03,None),('#d8702c',.042,None),('#a9bf4a',.038,(1,1.2,1)),('#8a5a34',.036,(1,1.25,.9))]
    for sg in(-1,1):
        for i in range(5):f=fr[(i+(5 if sg>0 else 0))%10];
        with s.at(X,Y,0,0 if sg<0 else pi):
            for i in range(5):f=fr[i+(5 if sg>0 else 0)];apples(s,-.96+i*.48,-.32,.62,.46,.52,f[0],f[1],.28,f[2]);s.pic(art.sign(['19:-','25:-','29:-','15:-','22:-'][i],160,96,'#f7e27a','#222222'),-.96+i*.48,-.615,.6,.15,.09)
    s.box('wood',X,Y,.6,2.4,.08,.3,'#9a6e44')
    with s.group('ceiling'):
        s.box('lacq',X,Y,2.4,1.9,.03,.32,'#4f7a4a');s.pic(art.sign('FRUKT & GRÖNT',640,108,'#4f7a4a','#fbf4e4'),X,Y-.018,2.4,1.9,.32);s.pic(art.sign('FRUKT & GRÖNT',640,108,'#4f7a4a','#fbf4e4'),X,Y+.018,2.4,1.9,.32,rz=pi);[s.rod('metal',(X+q,Y,2.72),(X+q,Y,H),.004,'#77777a') for q in(-.8,.8)]
    # drinks, left
    with on(s,-1,w,2.5):
        s.box('lacq',0,-.012,0,4,.024,2.2,'#e4e2dc');s.box('lacq',0,-.35,0,4,.7,.12,'#4a4c4e');[s.box('lacq',q,-.35,.12,.03,.68,2.05,'#d8d8d4') for q in(-2,-.67,.67,2)]
        for r in range(4):
            z=.12+r*.47;s.box('lacq',0,-.35,z,3.98,.68,.025,'#f1f0ec')
            for q in range(3):facings([18,5,21,18],dens=.97,bot=.85 if r else .5)(s,r,-1.96+q*1.33,-.69+q*1.33,-.66,z+.025,.42,.5)
        s.pic(art.sign('DRYCK',700,90,'#5b3f33','#fbf4e4'),0,-.03,2.27,3.4,.42)
    with on(s,-1,w,-2.6):
        for z in(1.35,1.75):s.box('wood',0,-.16,z,2.6,.3,.03,'#a87848');[plant(s,s.pick('herb','pelargonium','herb','orchid'),-1.15+i*.33,-.16,z+.03,.85) for i in range(8)]
        s.pic(art.sign('BLOMMOR',500,110,'#f1ede4','#4f7a4a'),0,-.01,2.2,1.6,.35)
    # back wall: bread and deli
    with s.at(0,d/2-.1):
        s.box('wood',-3.6,-.012,.0,7.2,.02,2.35,'#a87848')
        for r in range(4):
            z=.35+r*.45;s.box('wood',-3.6,-.16,z,7.1,.3,.03,'#8a5c38')
            for sec in range(5):
                x0=-7.1+sec*1.42;k=(r+sec*2)%4
                if k==0:[loaf(s,x0+.18+i*.31,-.16,z+.03,1,s.u(-.1,.1)) for i in range(4)]
                elif k==1:[(basket_(s,x0+.36+i*.7,-.16,z+.03,.62,.27,.1),[bun(s,x0+.36+i*.7+a*.125,-.16+b*.1,z+.06,1,1.1) for a in(-2,-1,0,1,2) for b in(-.6,.6)]) for i in range(2)]
                elif k==2:[loaf(s,x0+.17+i*.29,-.16,z+.03,2,s.u(0,3)) for i in range(5)]
                else:facings([14,3,7],dens=1)(s,0,x0+.05,x0+1.35,-.29,z+.03,.34,.22)
        s.pic(art.sign('BRÖD & BAKAT',900,130,'#5b3f33','#fbf4e4'),-3.6,-.01,2.5,3.4,.49);s.light('AREA',-3.6,-.5,2.75,60,WARM2,7,.1,g='lamp')
        for q in(1.4,2.75,4.1,5.45):
            s.box('lacq',q,-.012,0,1.32,.024,2.25,'#e4e2dc');[s.box('lacq',q+a*.66,-.16,0,.025,.3,2.2,'#d8d8d4') for a in(-1,1)]
            for r in range(5):z=.12+r*.42;s.box('lacq',q,-.16,z,1.3,.3,.025,'#f1f0ec');facings(food,dens=.97,bot=.1)(s,r,q-.63,q+.63,-.3,z+.025,.37,.26)
        s.pic(art.sign('KUNGSHOLMENS LIVS',1100,130,'#5b3f33','#fbf4e4'),3.6,-.01,2.5,4.2,.49)
    # checkouts
    for i,x in enumerate((2.2,4.6)):
        y=-d/2+2;s.box('lacq',x,y,.08,.76,2.56,.72,'#54585a');s.box('wood',x-.39,y,.12,.02,2.5,.62,'#a87848');s.box('wood',x+.39,y,.12,.02,2.5,.62,'#a87848');s.box('metal',x,y,.8,.84,2.62,.05,'#c4c6c6');s.box('matte',x-.08,y-.0+.45,.85,.5,1.5,.012,'#1d1e20');s.box('gloss',x,y-.55,.85,.34,.34,.012,'#2a2c2f');s.box('lacq',x-.05,y-1.0,.85,.6,.5,.03,'#8d9092')
        reg(s,x+(.25 if i==0 else -.25),y-.45,.85,pi2 if i==0 else -pi2);s.box('lacq',x-.3 if i==0 else x+.3,y-.25,.85,.09,.12,.22,'#26272a')
        for q in range(4):product(s,s.pick(food),x-.2+.1*q,y+.35+.22*(q%3),.862,.1,.07,s.u(.12,.2),('ck',i,q))
        s.rod('metal',(x,y+1.2,.85),(x,y+1.2,2.0),.018,'#8f9396');s.box('bulb_3_lamp',x,y+1.2,2.0,.22,.08,.22,'#9fd08a');s.box('lacq',x,y+1.2,0,.74,.26,1.3,'#e4e2dc')
        with s.at(x,y+1.33,0,pi):[(s.box('lacq',0,-.06,.2+r*.27,.72,.12,.015,'#f1f0ec'),facings(sweet,wr=(.06,.09),dens=1)(s,r,-.34,.34,-.115,.216+r*.27,.22,.13)) for r in range(4)]
    with s.group('front'):
        for q in(-5.6,-3.4):s.pic(art.sign('ERBJUDANDE',360,480,'#f2cf3f','#b5382f',fs=.1),q,-d/2+.11,1.0,.8,1.05,rz=pi);s.box('matte',q,-d/2+.095,1.0,.8,.01,1.05,'#f4f1ea')
        for i in range(2):
            with s.at(-1.6-i*.0,-d/2+.45+0,0):[s.box('matte',0,0,.02+j*.055,.44,.3,.05,'#b5382f') for j in range(7)] if i==0 else None
    with s.group('ceiling'):
        for y in(-4.2,-1.8,.6,3.0,5.0):
            for x in(-6,-2.0 if 0 else -1.5,1.5,6):
                X_={-6:-6,-1.5:-1.5,1.5:1.5,6:5.6}[x];s.box('lacq',X_,y,H-.08,1.6,.2,.05,'#eeeeea');s.box('bulb_7_lamp',X_,y,H-.086,1.52,.13,.006,'#fff4e2');s.light('AREA',X_,y,H-.1,58,NEUT,1.5,.14,g='lamp')
        for y in(-3,1.8):s.rod('brushed',(-w/2+.1,y,H-.22),(w/2-.1,y,H-.22),.11,'#d8d8d4')
    rail(s,-6.8,-4.6,-1.4,3,lambda x:(x,-2.6,.7),45);fill(s,w,d,120,NEUT,90)
    return w,d,[(-3,1.2,.9,5,1.7),(0,1.2,.9,5,1.7),(3,1.2,.9,5,1.7),(w/2-.45,1,.8,8,2.2),(X,Y,2.4,1.2,.8),(-w/2+.45,2.5,.8,4,2.2),(2.2,-4,.8,2.6,.9),(4.6,-4,.8,2.6,.9)]
KS={'wilmer':(wilmer,.55),'bakery':(bakery,.05),'super':(supermarket,-.1),'cafe':(cafe,.1)}
def build(k):
    s=Walk(900+len(k));s.hi=k!='super';s.lod=.95 if s.hi else .62;w,d,so=KS[k][0](s);n={}
    for p in s.R:n[p['g']]=n.get(p['g'],0)+len(p['F'])*(p['F'].shape[1]-2)
    print(k,'built tris',n,flush=True);return s,w,d,so
if __name__=='__main__':
    k=sys.argv[1];q='quick' in sys.argv;t=time.time();s,w,d,so=build(k)
    if 'prev' in sys.argv: # fast look with ordinary rendering
        for p in s.R:s.P.setdefault(p['mat'],[]).append((p['W'],p['F'],p['C'],p['L'],p['U'],p['sm']))
        s.flush();s.world(k=.05);s.setup(960,600,16,exposure=KS[k][1]);s.sc.render.threads=2;s.cam_persp(1,1,1);c=s.sc.camera;c.data.lens=19;c.data.sensor_width=36;c.data.clip_start=.05
        from mathutils import Vector
        for i,(p,tt) in enumerate((((0,-d/2+.35,1.9),(0,d/2,.95)),((w/2-(2.1 if k=='super' else .6),d/2-1.6,1.9),(-w/2+1,-d/2+.5,.9)))):
            c.location=p;c.rotation_euler=(Vector(tt)-Vector(p)).to_track_quat('-Z','Y').to_euler();s.render(f'{ROOT}/test/w_{k}_{i}.png')
        print('prev',round(time.time()-t),flush=True);sys.exit()
    visibility(s,w,d,H,so);print('vis',round(time.time()-t),flush=True);pack(s,1024 if q else 4096);(develop(s,k,KS[k][1]) if 'dev' in sys.argv else bake(s,k,1024 if q else 4096,512 if q else 2048,24 if q else 48,KS[k][1]));export(s,k,w,d,H);check(k,[('check',(0,-d/2+.35,1.9),(0,d/2,.95),20,True),('c2',(w/2-(2.1 if k=='super' else .6),d/2-1.7,1.9),(-w/2+1,-d/2+.5,.9),20,True),('c3',(0,-d/2-4.5,6.2),(0,0,.3),32,False)]);print('done',k,round(time.time()-t),flush=True)
