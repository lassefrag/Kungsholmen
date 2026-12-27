from lib import *
import art
WOODS=['#b98a5a','#8a5a36','#d2b083','#5a3a26','#a37348','#c9a273']
BOOKS=['#7a2f2a','#24405c','#e6dfcf','#2f4a3c','#c9a24b','#1f1f22','#8c5a3a','#d8d2c6','#4b5c6e','#a63d2f','#5a4a63','#c7b299','#3b6a72','#b7603c','#efe9dc','#26333f','#93a08a','#d6b8a4']
MUTED=['#8c8f88','#c4b5a0','#5c6b73','#a8836a','#3f4a45','#d9d2c5','#7b5c50','#9aa79c','#2e3440','#b59b86']
CLOTHES_W=['#d9cbb8','#2b2b30','#b7826f','#e9e4da','#7f8f86','#c9a7a0','#39485c','#8a3f45','#cdbf9f','#5d5148','#f1eee8','#a8b4bd']
CLOTHES_M=['#2a3340','#5b6350','#3a3a3c','#8a7a5e','#b06a35','#51606b','#c4bba8','#6d3a33','#1f2a26','#7d8a92','#d3cbbb','#c0492f']
STEEL='#b9bcc0';BRASS='#c9a04e';BLACKM='#1b1b1d';WARM=(1,.78,.52);WARM2=(1,.86,.68);NEUT=(1,.94,.86);COOL=(.82,.9,1)
# ---------- shells
def planks(s,x0,x1,y0,y1,col='#b98a5a',w=.14,L=1.8,mat='floor',gap=.0025,h=.03,v=.09,dirx=False,z=0):
    s.quad('matte',(x0,y0,z-.012),(x1,y0,z-.012),(x1,y1,z-.012),(x0,y1,z-.012),'#2a1d14')
    a0,a1,b0,b1=(y0,y1,x0,x1) if dirx else (x0,x1,y0,y1);n=int(math.ceil((a1-a0)/w))
    for i in range(n):
        a=a0+i*w;b=b0-s.u(0,L)
        while b<b1:
            l=L*s.u(.7,1.2);p,q=max(b,b0),min(b+l,b1);aa=min(a+w,a1)
            if q>p+.01:
                sx,sy=aa-a-gap,q-p-gap;c=s.jit(col,h*.3,v)
                if dirx:s.box(mat,(p+q)/2,(a+aa)/2,z-.01,sy,sx,.01,c)
                else:s.box(mat,(a+aa)/2,(p+q)/2,z-.01,sx,sy,.01,c)
            b+=l
def herring(s,x0,x1,y0,y1,col='#b5834f',w=.09,L=.45,v0=.1):
    s.quad('matte',(x0,y0,-.012),(x1,y0,-.012),(x1,y1,-.012),(x0,y1,-.012),'#2a1d14')
    n=max(3,int(round(L/w)));R=(x1-x0+y1-y0);N=int(R/w)+n;cx,cy=(x0+x1)/2,(y0+y1)/2;r=math.sqrt(.5)
    for q in range(-N//2-n,N//2+n):
        for k in range(-N//(2*n)-1,N//(2*n)+2):
            for hz in(0,1):
                u,v=((q+2*n*k+n/2)*w,(q+.5)*w) if hz else ((q+.5)*w,(q+1+2*n*k+n/2)*w)
                x,y=cx+(u-v)*r,cy+(u+v)*r
                if x<x0-L*.4 or x>x1+L*.4 or y<y0-L*.4 or y>y1+L*.4:continue
                s.box('floor',x,y,-.011,n*w-.0022,w-.0022,.01,s.jit(col,.008,v0),rz=pi/4 if hz else -pi/4)
def tiles(s,x0,x1,y0,y1,col='#c9c4ba',sz=.6,mat='tile',col2=None,grout='#8d8a84',v=.03,gap=.004):
    s.quad('matte',(x0,y0,-.004),(x1,y0,-.004),(x1,y1,-.004),(x0,y1,-.004),grout)
    for i in range(int(math.ceil((x1-x0)/sz))):
        for j in range(int(math.ceil((y1-y0)/sz))):
            a,b=x0+i*sz,min(x0+(i+1)*sz,x1);c,d=y0+j*sz,min(y0+(j+1)*sz,y1);k=col2 if col2 and (i+j)%2 else col
            s.box(mat,(a+b)/2,(c+d)/2,-.01,b-a-gap,d-c-gap,.01,s.jit(k,.004,v))
def walltiles(s,x0,x1,z0,z1,y,col='#eeeae2',w=.15,h=.075,mat='tile',grout='#a9a59c',off=.5,m=None,v=.05):
    """on a wall facing -y at depth y (use s.at with rz for side walls)"""
    s.quad('matte',(x0,y-.001,z0),(x1,y-.001,z0),(x1,y-.001,z1),(x0,y-.001,z1),grout);r=0;z=z0
    while z<z1-.005:
        x=x0-(w*off if r%2 else 0);zz=min(z+h,z1)
        while x<x1:
            a,b=max(x,x0),min(x+w,x1)
            if b-a>.01:s.box(mat,(a+b)/2,y-.005,z+.001,b-a-.003,.008,zz-z-.003,s.jit(col,.004,v))
            x+=w
        z+=h;r+=1
def shell(s,W,H,D,wall='#ece8df',floor=None,ceil='#f3f1ec',left=None,right=None,back=None,skirt=.12,skc='#f1eee7',cornice=0,doors=(),mat='paint',backuv=None,matb=None,matl=None,matr=None,rail=0,railc=None,ceilmat='paint'):
    """open box. doors: (xcentre,w,h,kind) in back wall. kind open|panel|glass"""
    w=W/2;left=left or wall;right=right or wall;back=back or wall
    def wq(m,a,b,c,d,col,uv): s.quad(m,a,b,c,d,col,uv=uv)
    wq(matl or mat,(-w,-.0,0),(-w,D,0),(-w,D,H),(-w,0,H),left,[(0,0),(D,0),(D,H),(0,H)]);wq(matr or mat,(w,D,0),(w,0,0),(w,0,H),(w,D,H),right,[(0,0),(D,0),(D,H),(0,H)])
    s.quad(ceilmat,(-w,0,H),(-w,D,H),(w,D,H),(w,0,H),ceil)
    x=-w;mb=matb or mat
    def seg(a,b,z0,z1):
        if b-a>.001:s.quad(mb,(a,D,z0),(b,D,z0),(b,D,z1),(a,D,z1),back,uv=[(a+w,z0),(b+w,z0),(b+w,z1),(a+w,z1)])
    def sk(a,b):
        if skirt and b-a>.02:s.box('lacq',(a+b)/2,D-.01,0,b-a,.02,skirt,skc,b=.005)
    for dx,dw,dh,kind in sorted(doors):
        a,b=dx-dw/2,dx+dw/2;seg(x,a,0,H);sk(x,a-.09);seg(a,b,dh,H)
        for q in(a-.045,b+.045):s.box('lacq',q,D-.015,0,.09,.05,dh+.09,skc,b=.01)
        s.box('lacq',dx,D-.018,dh,dw+.22,.06,.11,skc,b=.012)
        if kind=='panel':door(s,dx,D+.03,dw,dh,skc)
        else:
            # room behind
            e=1.6;z=2.6;X0,X1=dx-1.3,dx+1.3;s.quad('paint',(X0,D+e+.8,0),(X1,D+e+.8,0),(X1,D+e+.8,H),(X0,D+e+.8,H),'#d9d2c4');s.quad('paint',(X0,D+.05,0),(X0,D+e+.8,0),(X0,D+e+.8,H),(X0,D+.05,H),'#d9d2c4');s.quad('paint',(X1,D+e+.8,0),(X1,D+.05,0),(X1,D+.05,H),(X1,D+e+.8,H),'#d9d2c4')
            s.quad('paint',(X0,D+.05,H),(X0,D+e+.8,H),(X1,D+e+.8,H),(X1,D+.05,H),'#eeeeea');s.quad('floor',(X0,D-.02,-.002),(X1,D-.02,-.002),(X1,D+e+.8,-.002),(X0,D+e+.8,-.002),'#9b7348')
            s.pic(art.art(int(abs(dx*7))+3),dx+.05,D+e+.76,1.2,.5,.62);s.light('POINT',dx+.3,D+1.1,H-.5,18,WARM2,.15,g='hall')
            for q in(a,b):s.box('lacq',q,D+.06,0,.02,.14,dh,skc)
        x=b
    seg(x,w,0,H);sk(x+(.09 if doors else 0),w)
    if skirt:
        for q in(-1,1):s.box('lacq',q*(w-.01),D/2,0,.02,D,skirt,skc,b=.005)
    if cornice:
        c=cornice
        for k,(o,h) in enumerate(((.0,1),(.35,.66),(.7,.3))):
            d=c*(1-o);s.box('paint',0,D-d/2,H-c*h*.999,W,d,c*.36,'#f7f5f0',b=.012)
            for q in(-1,1):s.box('paint',q*(w-d/2),D/2-.3,H-c*h*.999,d,D+.6,c*.36,'#f7f5f0',b=.012)
    if rail:
        s.box('lacq',0,D-.012,rail,W,.024,.05,railc or skc,b=.008)
        for q in(-1,1):s.box('lacq',q*(w-.012),D/2,rail,.024,D,.05,railc or skc,b=.008)
def rosette(s,x,y,H,r=.3):
    s.lathe('paint',x,y,H-.05,[(0,0),(r*.25,0),(r*.3,.02),(r*.55,.012),(r*.6,.03),(r*.9,.02),(r,.05)],'#f7f5f0',28,wob=.05)
def door(s,x,y,w=.85,h=2.1,col='#f1eee7',handle=BRASS,glass=False):
    s.box('lacq',x,y,0,w,.04,h,col,b=.004)
    for z0,z1 in((.18,.78),(.95,h-.18)):
        for sg in(-1,1):
            cx=x+sg*w*.24;pw=w*.34;ph=z1-z0
            if glass and z0>.9:s.box('glass',cx,y-.022,z0,pw,.01,ph)
            for a,b,c,d in((cx,z0,pw,.025),(cx,z1-.025,pw,.025)):s.box('lacq',a,y-.025,b,c,.02,d,col,b=.008)
            for q in(-1,1):s.box('lacq',cx+q*(pw/2-.012),y-.025,z0,.025,.02,ph,col,b=.008)
            s.box('lacq',cx,y-.023,z0+.05,pw-.1,.012,ph-.1,col,b=.006)
    s.box('metal',x+w*.43,y-.03,1.0,.035,.015,.18,handle,b=.005);s.rod('metal',(x+w*.43,y-.06,1.1),(x+w*.3,y-.06,1.1),.009,handle)
def pic(s,i,x,y,z,w,h,frame='#2a2320',mat=.05,rz=0,path=None):
    """framed picture, back against y, z bottom"""
    with s.at(x,y,z,rz):
        t=.022
        for a,b,c,d in((0,0,w,t),(0,h-t,w,t)):s.box('lacq',a,-.015,b,c,.03,d,frame,b=.004)
        for q in(-1,1):s.box('lacq',q*(w/2-t/2),-.015,0,t,.03,h,frame,b=.004)
        s.box('matte',0,-.006,.01,w-.02,.008,h-.02,'#f6f4ee');a=max(mat,.001);iw,ih=w-2*t-2*a,h-2*t-2*a;s.pic(path or art.art(i,256,int(256*ih/iw/8)*8 or 8),0,-.012,t+a,iw,ih)
def window_cool(s,x,y,z,w,h,rz=0,cols=2,rows=3,power=25,g='day'):
    with s.at(x,y,z,rz):
        s.quad('bulb_1.6_'+g,(-w/2,-.004,0),(w/2,-.004,0),(w/2,-.004,h),(-w/2,-.004,h),'#dfe9f2')
        for i in range(cols+1):s.box('lacq',-w/2+w*i/cols,-.03,0,.06,.05,h,'#f4f2ec',b=.008)
        for j in range(rows+1):s.box('lacq',0,-.03,h*j/rows-.02,w+.06,.05,.04,'#f4f2ec',b=.008)
        s.box('lacq',0,-.1,-.06,w+.2,.2,.04,'#f4f2ec',b=.008)
        s.light('AREA',0,-.12,h/2,power,COOL,w*.9,h*.9,rot=(pi/2+pi,0,rz) if 0 else (-pi/2,0,rz),g=g)
# ---------- furniture
def legs(s,mat,w,d,h,r,col,taper=.6,inset=.04,splay=0,sq=False):
    for a in(-1,1):
        for b in(-1,1):
            x,y=a*(w/2-inset),b*(d/2-inset)
            if sq:s.box(mat,x,y,0,r*2,r*2,h,col,b=.004)
            else:s.tube(mat,[(x+a*splay,y+b*splay,0),(x,y,h)],[r*taper,r],col,10)
def table(s,x,y,w=1.2,d=.75,h=.74,col='#a37348',rz=0,leg='wood',mat='wood',splay=.0,legc=None,top=.03,sq=True):
    with s.at(x,y,0,rz):
        s.box(mat,0,0,h-top,w,d,top,col,b=.006);
        if sq:s.box(mat if leg=='wood' else leg,0,0,h-top-.08,w-.14,d-.14,.08,legc or col)
        legs(s,leg,w,d,h-top,.026,legc or col,inset=.05,splay=splay,sq=sq)
def rtable(s,x,y,r=.35,h=.74,col='#a37348',base='metal',bc=BLACKM,mat='wood'):
    s.cyl(mat,x,y,h-.03,r,.03,col,36,b=.006);s.cyl(base,x,y,0,.21,.02,bc,28,b=.006);s.cyl(base,x,y,.02,.028,h-.05,bc,14);s.cyl(base,x,y,h-.05,.12,.02,bc,16)
def chair(s,x,y,rz=0,kind='wood',col='#8a5a36',seat=None):
    """rz=0: sitter looks at -y (backrest at +y)"""
    with s.at(x,y,0,rz):
        if kind=='bent': # vienna cafe chair
            s.cyl('wood',0,0,.44,.2,.03,col,24,b=.008);a=np.linspace(0,2*pi,25)
            for q in(-1,1):s.tube('wood',[(q*.17,-.15,0),(q*.15,-.13,.44)],.014,col)
            t=np.linspace(0,1,22);s.tube('wood',np.stack([.19*np.cos(pi*t)*(1+.12*np.sin(pi*t)),.17+.05*np.sin(pi*t),.44+.46*np.sin(pi*t)**.6],1),.013,col)
            s.tube('wood',np.stack([.11*np.cos(pi*t),.17+.04*np.sin(pi*t),.44+.33*np.sin(pi*t)**.6],1),.01,col)
            for q in(-1,1):s.tube('wood',[(q*.19,.22,0),(q*.19,.17,.46)],.014,col)
            s.tube('wood',np.stack([.16*np.cos(a),.16*np.sin(a),np.full(25,.22)],1),.008,col)
        elif kind=='shell':
            c=col;f=lambda u,v:(((u-.5)*.46*(1-.15*np.clip(v-.5,0,1))),(-.2+np.clip(v*2,0,1)*.4+np.clip(v-.5,0,1)*.14),(.46+.06*(2*u-1)**2+np.where(v>.5,(v-.5)*.74,0)-.03*np.sin(np.clip(v*2,0,1)*pi)));s.grid('gloss',f,10,14,c);legs(s,'wood',.36,.34,.44,.014,'#c9a273',splay=.06)
        elif kind=='uph':
            s.soft('fabric',0,0,.38,.5,.48,.12,.05,seat or col,puff=.15);s.soft('fabric',0,.23,.46,.48,.1,.44,.05,seat or col,m=Rx(-.12),puff=.2);legs(s,'wood',.46,.44,.4,.017,'#3a281c',splay=.03)
        else:
            s.box('wood',0,0,.43,.43,.42,.03,col,b=.01)
            if seat:s.soft('fabric',0,0,.45,.4,.39,.05,.02,seat,puff=.3)
            for a in(-1,1):
                s.tube('wood',[(a*.19,-.18,0),(a*.185,-.175,.44)],[.012,.018],col);s.tube('wood',[(a*.19,.2,0),(a*.19,.185,.45),(a*.185,.25,.88)],[.012,.018,.014],col)
            for z in(.62,.8):s.box('wood',0,.215+(z-.62)*.15,z,.37,.018,.07 if z>.7 else .04,col,b=.006)
            for a in(-1,1):s.rod('wood',(a*.19,-.17,.2),(a*.19,.19,.2),.009,col)
def stool(s,x,y,h=.65,col='#a37348',lc=BLACKM):
    s.cyl('wood',x,y,h-.035,.17,.035,col,24,b=.008)
    with s.at(x,y):
        legs(s,'metal',.26,.26,h-.03,.011,lc,1,inset=.02,splay=.05);a=np.linspace(0,2*pi,21)[:-1];s.tube('metal',np.stack([.165*np.cos(a),.165*np.sin(a),np.full(20,.24)],1),.008,lc,6,True)
def sofa(s,x,y,w=2.1,rz=0,col='#7f8a8c',mat='fabric',d=.9,leg='#6a4a32',cush=None,seats=None,low=0):
    n=seats or max(2,int(round(w/.85)));
    with s.at(x,y,0,rz):
        for a in(-1,1):
            for b in(-1,1):s.tube('wood',[(a*(w/2-.1),b*(d/2-.1),0),(a*(w/2-.1),b*(d/2-.1),.14)],[.014,.024],leg)
        s.soft(mat,0,.02,.13,w-.06,d-.06,.18,.04,col);s.soft(mat,0,d/2-.11,.2,w-.1,.2,.58-low,.08,col,n=8)
        for a in(-1,1):s.soft(mat,a*(w/2-.09),-.0,.14,.18,d-.02,.46,.075,col,n=8)
        cw=(w-.38)/n
        for i in range(n):
            cx=-w/2+.19+cw*(i+.5);s.soft(mat,cx,-.07,.29,cw-.012,d-.28,.16,.05,s.jit(col,.003,.03),puff=.18,n=8);s.soft(mat,cx,d/2-.27,.43,cw-.02,.18,.4-low,.07,s.jit(col,.003,.03),puff=.25,n=8,m=Rx(-.16))
        for i,c in enumerate(cush or []):
            q=-1 if i%2 else 1;s.soft('fabric',q*(w/2-.42-.2*(i//2)),.02-.06*(i//2),.46,.44,.13,.42,.05,c,puff=.9,n=8,m=Rx(-.35)@Ry(q*.12))
def armchair(s,x,y,rz=0,col='#a5673f',mat='leather',leg='#6a4a32'):
    with s.at(x,y,0,rz):
        legs(s,'wood',.62,.62,.2,.018,leg,splay=.03);s.soft(mat,0,0,.17,.68,.68,.14,.05,col);s.soft(mat,0,-.04,.29,.5,.58,.14,.05,col,puff=.2,n=8);s.soft(mat,0,.29,.28,.66,.17,.6,.07,col,puff=.15,n=8,m=Rx(-.2))
        for a in(-1,1):s.soft(mat,a*.32,-.01,.2,.12,.62,.38,.055,col,n=8)
def bed(s,x,y,w=1.6,L=2.0,rz=0,frame='#a37348',sheet='#eeeae2',duvet='#dfe3e2',throw=None,head='wood',pill=None,hc=None):
    """headboard at +y"""
    with s.at(x,y,0,rz):
        s.box('wood',0,0,.12,w,L,.16,frame,b=.01);legs(s,'wood',w,L,.13,.025,frame);s.soft('fabric',0,0,.27,w-.03,L-.03,.22,.06,sheet)
        if head=='wood':s.box('wood',0,L/2+.02,.1,w+.04,.04,.9,frame,b=.012)
        else:s.soft('fabric',0,L/2+.05,.1,w+.06,.12,1.02,.05,hc or '#8c8f88',puff=.1,n=8)
        ph=s.u(0,6);f=lambda u,v:((u-.5)*(w+.24),(-L/2-.02+v*L*.7),.52+.02*np.sin(u*9+ph)*np.sin(v*7+ph)+.012*np.sin(u*31+v*13)-.30*np.clip(np.abs(u-.5)*2-.86,0,1)/.14*.8-np.where(v<.04,.22*(1-v/.04),0))
        s.grid('fabric',f,40,28,duvet)
        s.soft('fabric',0,L*.7-L/2-.05,.5,w+.06,.3,.07,.03,sheet,wr=.006,n=10)
        for q in(-1,1):s.soft('fabric',q*w*.24,L/2-.24,.47,w*.44,.42,.16,.07,(pill or [sheet])[0],puff=.7,n=9,wr=.006,m=Rx(.35))
        for q,c in zip((-.17,.2,0),(pill or [])[1:]):s.soft('fabric',q*w,L/2-.46,.5,.42,.14,.38,.05,c,puff=.9,n=8,m=Rx(-.5))
        if throw:s.grid('fabric',lambda u,v:((u-.5)*(w+.27),-L/2+.12+v*.55+.03*np.sin(u*6),.545+.015*np.sin(v*20+u*3)-.32*np.clip(np.abs(u-.5)*2-.86,0,1)/.14),30,14,throw)
def rug(s,x,y,w,d,col='#a8836a',path=None,rz=0):
    with s.at(x,y,.0,rz):
        if path:s.quad('imgx:'+path,(-w/2,-d/2,.012),(w/2,-d/2,.012),(w/2,d/2,.012),(-w/2,d/2,.012))
        else:s.box('rug',0,0,0,w,d,.014,col,b=.004)
def books(s,x0,x1,y,z,h=.27,d=.18,lean=True,cols=None,fill=1.0,seed=None):
    """row of spines facing -y, front edge at y"""
    x=x0;c=cols or BOOKS
    while x<x1-.03:
        if s.rng.random()>fill:x+=s.u(.04,.16);continue
        run=s.rng.choice([1,1,1,2,3,5]);w=s.u(.014,.045);hh=h*s.u(.62,.97);col=s.pick(c);lab=s.pick('#e8dfc8','#c9a24b','#f4f1ea','#222222');dd=d*s.u(.75,1)
        for _ in range(run):
            if x+w>x1:break
            cc=s.jit(col,.01,.05);s.box('gloss' if s.rng.random()<.4 else 'matte',x+w/2,y+dd/2+s.u(0,.012),z,w-.0015,dd,hh,cc)
            if w>.02:
                zz=hh*s.u(.55,.75);s.box('matte',x+w/2,y+.0005+.0,z+zz,w*.72,.004,hh*s.u(.06,.18),lab)
            x+=w
        if lean and s.rng.random()<.08:x+=.03
def stackbooks(s,x,y,z,n=4,w=.17,d=.24,rz=0,cols=None):
    for i in range(n):
        h=s.u(.015,.04);k=s.u(.8,1);s.box('matte',x,y,z,w*k,d*k,h,s.jit(s.pick(cols or BOOKS)),rz=rz+s.u(-.15,.15),b=.002);s.box('matte',x,y-.002,z+.003,w*k-.01,d*k-.001,h-.006,'#efe9dc',rz=rz);z+=h
    return z
def bookcase(s,x,y,w=.9,h=2.1,d=.3,col='#f1eee7',rows=6,rz=0,fill=.95,mat='lacq',deco=True,back=None,cols=None,base=.08):
    """front at y-d.. back at y; faces -y"""
    with s.at(x,y,0,rz):
        t=.022
        for a in(-1,1):s.box(mat,a*(w/2-t/2),-d/2,0,t,d,h,col,b=.002)
        s.box(mat,0,-.006,0,w,.01,h,back or col);s.box(mat,0,-d/2,0,w-.04,d-.02,base,col)
        for i in range(rows+1):
            z=base+(h-base-t)*i/rows;s.box(mat,0,-d/2,z,w-2*t,d-.004,t,col,b=.002)
            if i<rows:
                sh=(h-base)/rows-t;q=s.rng.random();a,b=-w/2+t+.01,w/2-t-.01
                if deco and q<.13:
                    vase(s,s.u(a+.12,b-.12),-d/2,z+t,sh*.7);books(s,a,a+(b-a)*.35,-d+.03,z+t,min(.29,sh*.95),d-.06,cols=cols)
                elif deco and q<.25:
                    box_basket(s,(a+b)/2,-d/2,z+t,(b-a)*.8,d-.06,sh*.7)
                elif q<.6 and deco:
                    m=a+(b-a)*s.u(.5,.8);books(s,a,m,-d+.03,z+t,min(.29,sh*.95),d-.06,cols=cols);stackbooks(s,(m+b)/2+.03,-d/2,z+t,s.rng.randint(2,5),min(.17,(b-m)*.8),.2,cols=cols)
                else:books(s,a,b,-d+.03,z+t,min(.3,sh*.95),d-.06,fill=fill,cols=cols)
def box_basket(s,x,y,z,w,d,h,col='#b59468'):
    s.soft('rug',x,y,z,w,d,h,.03,col,n=6)
def vase(s,x,y,z,h=.25,col=None,k=None,mat='ceramic'):
    k=s.rng.randint(0,4) if k is None else k;c=col or s.pick('#e9e4da','#3d5a68','#b5653f','#2b2b2e','#8ea08c','#c9b48f','#6d3b36');r=h*[.3,.42,.22,.38,.3][k]
    P=[[(0,0),(.55,0),(.95,.35),(1,.55),(.5,.82),(.4,.92),(.52,1)],[(0,0),(.6,0),(1,.3),(.85,.6),(.4,.8),(.45,1)],[(0,0),(.8,0),(1,.1),(1,.9),(.9,1)],[(0,0),(.4,0),(.9,.4),(1,.7),(.8,1)],[(0,0),(.9,0),(.6,.3),(.95,.6),(.35,.85),(.45,1)]][k]
    p=[(a*r,b*h) for a,b in P];pp=[]
    from scipy.interpolate import PchipInterpolator as I
    t=np.arange(len(p));q=np.linspace(0,len(p)-1,18);p=np.array(p);pp=np.stack([I(t,p[:,0])(q),I(t,p[:,1])(q)],1);pp=np.vstack([pp,[[pp[-1][0]*.85,h],[pp[-1][0]*.7,h*.7]]]);s.lathe(mat,x,y,z,pp,c,24);return r
def cup(s,x,y,z,col='#f4f1ea',saucer=True,coffee=True,sc=1):
    if saucer:s.lathe('ceramic',x,y,z,[(0,0),(.04,0),(.07,.012),(.068,.014),(.03,.004)],col,20);z+=.005
    s.lathe('ceramic',x,y,z,[(0,0),(.022*sc,0),(.034*sc,.02*sc),(.04*sc,.06*sc),(.037*sc,.06*sc),(.032*sc,.05*sc)],col,18);a=np.linspace(-pi/2,pi/2,8);s.tube('ceramic',np.stack([x+.036*sc+.022*sc*np.cos(a),np.full(8,y),z+.032*sc+.018*sc*np.sin(a)],1),.004*sc,col,6)
    if coffee:s.cyl('gloss',x,y,z+.048*sc,.033*sc,.003,'#3a2114',14)
def glassware(s,x,y,z,h=.17):
    s.lathe('glass',x,y,z,[(.001,.004),(.032,0),(.03,.004),(.004,.012),(.004,h*.5),(.03,h*.62),(.037,h*.78),(.031,h)],'#ffffff',16)
def bottle(s,x,y,z,h=.3,col='#2c4a2a',r=.036,lab='#ece4d0',mat='bottle',cap='#7a2f2a'):
    s.lathe(mat,x,y,z,[(0,0),(r,0),(r,h*.6),(r*.75,h*.7),(r*.36,h*.8),(r*.34,h*.96)],col,12);s.cyl('gloss',x,y,z+h*.93,r*.4,h*.07,cap,10)
    if lab:s.lathe('matte',x,y,z,[(r*1.03,h*.18),(r*1.03,h*.46)],lab,12)
def plate(s,x,y,z,r=.13,col='#f3f0e8',food=None):
    s.lathe('ceramic',x,y,z,[(0,0),(r*.6,0),(r,.018),(r*.98,.02),(r*.6,.006),(0,.005)],col,24)
    if food:
        for _ in range(5):s.soft('matte',x+s.u(-.05,.05),y+s.u(-.05,.05),z+.006,.05,.05,.03,.02,s.pick(food),n=3)
def garland_bulbs(s,p0,p1,n=14,sag=.25,g='lamp',k=14):
    t=np.linspace(0,1,40);P=np.array(p0)*(1-t)[:,None]+np.array(p1)*t[:,None];P[:,2]-=sag*4*t*(1-t);s.tube('matte',P,.004,'#222222',5)
    for i in range(n):
        q=P[int((i+.5)/n*39)];s.cyl('matte',q[0],q[1],q[2]-.03,.01,.03,'#222222',8);s.lathe(f'bulb_{k}_{g}',q[0],q[1],q[2]-.085,[(0,0),(.018,.008),(.026,.028),(.015,.05),(.008,.058)],'#ffd29a',10)
def pendant(s,x,y,H,drop=1.2,kind='dome',col='#22252a',r=.2,power=35,g='lamp',tint=WARM2,e=14):
    z=H-drop;s.rod('matte',(x,y,H),(x,y,z+.1),.004,'#1a1a1a',6);s.cyl('lacq',x,y,H-.025,.05,.025,col,16)
    if kind=='dome':
        s.lathe('lacq',x,y,z,[(r,0),(r*.98,.02),(r*.85,r*.42),(r*.5,r*.72),(r*.14,r*.85),(r*.1,r*1.05),(0,r*1.05)],col,28);s.lathe('matte',x,y,z,[(r*.96,.004),(r*.82,r*.4),(r*.46,r*.68),(0,r*.75)],'#f2ead8',28);s.lathe(f'bulb_{e}_{g}',x,y,z+.02,[(0,0),(.035,.015),(.045,.05),(.02,.09)],'#ffdcae',14)
        s.light('SPOT',x,y,z+.04,power,tint,.06,g=g,spot=2.6)
    elif kind=='globe':
        s.lathe(f'bulb_{e*.35:.2f}_{g}',x,y,z-r,[(0,0)]+[(r*math.sin(a),r-r*math.cos(a)) for a in np.linspace(.15,pi-.15,14)]+[(0,2*r)],'#ffe6c4',24);s.cyl('metal',x,y,z+r*.95,r*.25,.05,BRASS,14);s.light('POINT',x,y,z,power,tint,r*.9,g=g)
        # unlit look by day
        s.lathe('ceramic',x,y,z-r,[(0,0)]+[(r*1.004*math.sin(a),r-r*1.004*math.cos(a)) for a in np.linspace(.15,pi-.15,14)],'#f5f1e8',24) if False else None
    elif kind=='paper':
        s.lathe('shade',x,y,z-r,[(.03,0)]+[(r*math.sin(a)*(1+.012*(-1)**i),r-r*.92*math.cos(a)) for i,a in enumerate(np.linspace(.2,pi-.2,24))],'#f6efe0',28);s.light('POINT',x,y,z,power,tint,.09,g=g);s.lathe(f'bulb_{e}_{g}',x,y,z-.05,[(0,0),(.04,.03),(.04,.07),(0,.1)],'#ffdcae',12)
    elif kind=='bulb':
        s.cyl('metal',x,y,z+.06,.02,.05,BRASS,12);s.lathe(f'bulb_{e}_{g}',x,y,z-.06,[(0,0),(.035,.015),(.048,.05),(.03,.09),(.015,.12)],'#ffc98a',14);s.light('POINT',x,y,z,power,tint,.05,g=g)
    elif kind=='drum':
        s.lathe('shade',x,y,z,[(r,0),(r,r*.9)],col,32);s.light('POINT',x,y,z+r*.4,power,tint,.08,g=g);s.lathe(f'bulb_{e}_{g}',x,y,z+r*.3,[(0,0),(.04,.03),(.04,.07),(0,.1)],'#ffdcae',12)
def chandelier(s,x,y,H,drop=1.0,power=40,g='lamp',r=.3,col=BRASS):
    z=H-drop;s.rod('metal',(x,y,H),(x,y,z-.05),.008,col);s.lathe('metal',x,y,z-.12,[(0,0),(.02,.01),(.05,.05),(.02,.1),(.03,.16),(.012,.3)],col,16)
    for i in range(6):
        a=i*pi/3+.2;t=np.linspace(0,1,10);R=r*t;P=np.stack([x+R*math.cos(a),y+R*math.sin(a),z-.04-.09*np.sin(t*pi)+.07*t**2],1);s.tube('metal',P,.006,col,6);q=P[-1];s.cyl('ceramic',q[0],q[1],q[2],.011,.08,'#f4efe2',8);s.lathe(f'bulb_20_{g}',q[0],q[1],q[2]+.08,[(0,0),(.011,.012),(.007,.035),(0,.05)],'#ffcf94',8)
        for k in range(3):s.soft('glass',q[0]+.02*k-.02,q[1],q[2]-.06-.02*k,.012,.012,.03,.005,n=2)
    s.light('POINT',x,y,z+.1,power,WARM2,.2,g=g)
def floorlamp(s,x,y,h=1.55,kind='shade',col='#e9dcc2',power=22,g='lamp',base=BLACKM):
    s.cyl('metal',x,y,0,.14,.02,base,24,b=.005);s.cyl('metal',x,y,.02,.009,h-.2,base,8)
    if kind=='shade':s.lathe('shade',x,y,h-.28,[(.2,0),(.14,.26)],col,28);s.light('POINT',x,y,h-.15,power,WARM,.06,g=g);s.lathe(f'bulb_10_{g}',x,y,h-.2,[(0,0),(.03,.03),(.03,.06),(0,.09)],'#ffd9a4',10)
    else:
        s.tube('metal',[(x,y,h-.2),(x-.05,y-.03,h),(x-.25,y-.1,h+.02)],.008,base);s.lathe('lacq',x-.27,y-.11,h-.13,[(.1,0),(.06,.12),(.02,.16),(0,.16)],base,20);s.lathe(f'bulb_16_{g}',x-.27,y-.11,h-.13,[(0,0),(.035,.02),(.03,.05)],'#ffdcae',10);s.light('SPOT',x-.27,y-.11,h-.1,power,WARM,.05,g=g,spot=2.3)
def tablelamp(s,x,y,z,h=.45,col='#efe3cc',bc=None,power=9,g='lamp',mat='ceramic'):
    s.lathe(mat,x,y,z,[(0,0),(h*.14,0),(h*.18,h*.12),(h*.13,h*.32),(h*.04,h*.42),(h*.03,h*.55)],bc or s.pick('#4d6a78','#e3dccb','#a8552f','#2c2c2e','#7f9680'),20);s.lathe('shade',x,y,z+h*.5,[(h*.32,0),(h*.2,h*.45)],col,26);s.light('POINT',x,y,z+h*.68,power,WARM,.05,g=g);s.lathe(f'bulb_9_{g}',x,y,z+h*.6,[(0,0),(.025,.02),(.02,.06),(0,.07)],'#ffd9a4',10)
def spotrail(s,x0,x1,y,H,n=5,power=30,tgt=None,col='#1c1c1e',tint=NEUT,g='lamp',spot=1.3):
    s.box('lacq',(x0+x1)/2,y,H-.03,abs(x1-x0),.035,.03,col)
    for i in range(n):
        x=x0+(x1-x0)*(i+.5)/n;t=np.array(tgt(x) if tgt else (x,y+1.2,1.0),float);p=np.array([x,y,H-.13]);d=t-p;d/=np.linalg.norm(d);s.rod('lacq',(x,y,H-.03),(x,y,H-.12),.008,col);s.rod('lacq',p-d*.07,p+d*.09,.036,col,14);q=p+d*.0935
        s.rod(f'bulb_30_{g}',q-d*.004,q+d*.002,.028,'#fff0dc',12);s.light('SPOT',*(q+d*.02),power,tint,.03,g=g,target=t,spot=spot)
def ceilpanel(s,x,y,H,w=.6,d=.6,power=22,g='lamp',tint=(1,.97,.93),e=5):
    s.box('lacq',x,y,H-.012,w+.04,d+.04,.012,'#f2f2f0');s.quad(f'bulb_{e}_{g}',(x-w/2,y+d/2,H-.014),(x+w/2,y+d/2,H-.014),(x+w/2,y-d/2,H-.014),(x-w/2,y-d/2,H-.014),'#fff8ee');s.light('AREA',x,y,H-.03,power,tint,w,d,g=g)
def downlight(s,x,y,H,power=14,g='lamp',tint=NEUT):
    s.cyl('lacq',x,y,H-.008,.055,.008,'#f2f0ea',18);s.cyl(f'bulb_22_{g}',x,y,H-.011,.036,.004,'#fff1dc',14);s.light('SPOT',x,y,H-.02,power,tint,.04,g=g,spot=2.0)
# ---------- plants
def _leaf(kind='oval',n=5,bend=.25,fold=.15):
    """unit leaf along +y, length 1, width 1 (scaled later); drops with -z"""
    t=np.linspace(0,1,n+1);w={'oval':np.sin(pi*t**.8)*.5,'lance':(np.sin(pi*t**.6))*.5,'round':np.sqrt(np.clip(1-(2*t-1)**2,0,1))*.5,'blade':np.where(t<.7,.5,.5*(1-t)/.3)*(.6+.4*np.sin(pi*np.clip(t+.2,0,1)))}[kind]
    w[-1]=.01
    if kind!='blade':w[0]=.02
    V=[]
    for a,b in zip(t,w):
        z=-bend*a*a
        V+=[(-b,a,z+fold*b),(0,a,z),(b,a,z+fold*b)]
    F=[]
    for i in range(n):F+=[[i*3,i*3+1,i*3+4,i*3+3],[i*3+1,i*3+2,i*3+5,i*3+4]]
    return np.array(V),np.array(F)
def _mon(n=22):
    """monstera leaf with cuts: fan of lobes"""
    V=[(0,.18,0)];a=np.linspace(-pi*.93,pi*.93,73);
    for i,q in enumerate(a):
        r=.62*(1-.18*abs(q)/pi)*(1+.12*math.cos(q))
        cut=abs(math.sin(q*3.6))<.33 and .5<abs(q)<2.4;r*=.5 if cut else 1
        V.append((math.sin(q)*r,.18+math.cos(q)*r*(1.15 if abs(q)<1.6 else .5),-.12*r*r*2+.05*abs(math.sin(q))))
    return np.array(V),np.array([[0,i+1,i+2] for i in range(72)])
def frame(p,d,up=(0,0,1),roll=0):
    """matrix mapping +y to d, z near up"""
    d=np.array(d,float);d/=np.linalg.norm(d)+1e-9;x=np.cross(d,up);n=np.linalg.norm(x);x=x/n if n>1e-3 else np.array([1.,0,0]);z=np.cross(x,d);m=np.eye(4);m[:3,0]=x;m[:3,1]=d;m[:3,2]=z;m[:3,3]=p
    return m@Ry(roll) if roll else m
def leaves(s,items,kind,cols,bend=.25,fold=.15,n=5,mat='leaf',jit=.08):
    """items: (pos,dir,length,width)"""
    if not items:return
    V,F=_mon() if kind=='mon' else _leaf(kind,n,bend,fold);Ms=[];C=[]
    for p,d,l,w in items:Ms.append(frame(p,d,roll=s.u(-.4,.4))@Sc(w,l,l));C.append(s.jit(s.pick(cols),.012,jit))
    s.inst(mat,V,F,Ms,C,smooth=True)
G1=['#3f6b35','#2f5a2e','#527a3c','#456f3a'];G2=['#5f8a45','#7a9c50','#4f7f45'];G3=['#254a2c','#2e5533','#1f4028'];G4=['#8aa07c','#758f70','#93a889']
def pot(s,x,y,z,r=.13,h=.22,col=None,mat=None,soil=True):
    m=mat or s.pick('ceramic','terra','matte');c=col or {'terra':'#b4643e','ceramic':s.pick('#e9e5db','#36454d','#c8b79c','#76897a'),'matte':s.pick('#d8d2c6','#55585a','#a59a8b')}[m]
    s.lathe(m,x,y,z,[(0,0),(r*.72,0),(r*.76,.01),(r,h*.86),(r*1.04,h*.88),(r*1.04,h),(r*.93,h),(r*.9,h*.85),(0,h*.85)],c,26)
    if soil:s.cyl('matte',x,y,z+h*.84,r*.9,.012,'#2c2018',18)
    return z+h*.86
def rd(s,el0=.1,el1=1.2):a=s.u(0,2*pi);e=s.u(el0,el1);return np.array([math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e)])
def plant(s,kind,x,y,z=0,sc=1,potr=None,potc=None,potm=None,nopot=False):
    """z = floor/sill height; sc overall scale. sizes at sc=1 are floor plants (~1.5 m) or small sill plants (~.4 m)"""
    with s.at(x,y,z,s.u(0,6),sc):
        big=kind in('ficus','monstera','palm','snake','olive','banana')
        r=potr or (.17 if big else .075);h=r*1.75 if big else r*1.6;z0=0 if nopot else pot(s,0,0,0,r,h,potc,potm);L=[]
        if kind=='ficus':
            for b in range(3):
                a=s.u(0,6);t=np.linspace(0,1,9);H=s.u(1.0,1.45);P=np.stack([.05*np.cos(a)+.13*t*np.cos(a+t),.05*np.sin(a)+.13*t*np.sin(a+t),z0+H*t],1);s.tube('wood',P,np.linspace(.014,.007,9),'#6b5640',6)
                for i in range(28):q=P[int(s.u(3,8.99))];d=rd(s,-.1,.9);p=q+d*.05;L.append((p,d+[0,0,-.1],s.u(.2,.33),s.u(.1,.17)))
            leaves(s,L,'oval',G3,.35)
        elif kind=='monstera':
            for i in range(13):
                d=rd(s,.35,1.25);l=s.u(.4,.95);t=np.linspace(0,1,8)[:,None];e=np.array([0,0,z0])+d*l+np.array([0,0,-.1]);P=np.array([0,0,z0])*(1-t)+e*t+np.array([0,0,.12])*np.sin(t*pi);s.tube('leaf',P,.007,'#4b7040',5);o=d.copy();o[2]=-.35;L.append((e,o,s.u(.3,.42),s.u(.32,.44)))
            leaves(s,L,'mon',G1+G3)
        elif kind=='palm':
            for i in range(12):
                d=rd(s,.7,1.45);l=s.u(.8,1.25);t=np.linspace(0,1,14)[:,None];p0=np.array([0,0,z0]);P=p0+d*l*t+np.array([d[0],d[1],-1.1])*(t**2.6)*.42;s.tube('leaf',P,np.linspace(.008,.003,14),'#55703c',5);tt=np.gradient(P,axis=0)
                for k in range(4,14):
                    for q in(-1,1):
                        f=tt[k]/np.linalg.norm(tt[k]);sd=np.cross(f,[0,0,1]);sd/=np.linalg.norm(sd)+1e-6;L.append((P[k],f*.7+sd*q*.8+np.array([0,0,-.25]),.30*(1-.5*abs(k-8)/7),.032))
            leaves(s,L,'lance',G1,.35,.1,4)
        elif kind=='snake':
            for i in range(15):a=s.u(0,6);rr=s.u(0,.09);L.append(((math.cos(a)*rr,math.sin(a)*rr,z0),(math.cos(a)*.13,math.sin(a)*.13,1),s.u(.45,.85),.065))
            leaves(s,L,'blade',['#4b6b48','#6d8a58','#3e5d45'],.03,.5,6)
        elif kind=='olive':
            s.tube('wood',[(0,0,z0),(.02,.01,z0+.4),(-.01,0,z0+.75)],[.016,.014,.012],'#8a7a66',8)
            for b in range(16):
                d=rd(s,-.1,1.4);p=np.array([0,0,z0+s.u(.65,.85)]);l=s.u(.25,.5);s.rod('wood',p,p+d*l,.004,'#8a7a66',5)
                for i in range(20):L.append((p+d*l*s.u(.25,1),d*.6+rd(s,-.5,.8),s.u(.05,.075),.017))
            leaves(s,L,'lance',G4,.1,.1,3)
        elif kind=='banana':
            for i in range(9):
                d=rd(s,.95,1.45);l=s.u(.4,.8);p=np.array([0,0,z0]);e=p+d*l;s.rod('leaf',p,e,.011,'#6f8f4b',6);o=d.copy();o[2]*=.45;L.append((e,o,s.u(.5,.75),s.u(.2,.27)))
            leaves(s,L,'oval',G2+G1,.45,.2,8)
        elif kind=='fern':
            for i in range(26):
                d=rd(s,.5,1.4);l=s.u(.2,.36);t=np.linspace(0,1,14)[:,None];P=np.array([0,0,z0])+d*l*t+np.array([d[0]*.5,d[1]*.5,-1.2])*(t**2)*l*.7;tt=np.gradient(P,axis=0)
                for k in range(2,14):
                    for q in(-1,1):f=tt[k]/np.linalg.norm(tt[k]);sd=np.cross(f,[0,0,1]);sd/=np.linalg.norm(sd)+1e-6;L.append((P[k],f*.35+sd*q,.07*(1-(k/15)**2)+.008,.022))
            leaves(s,L,'lance',G2,.2,.05,2)
        elif kind=='pothos':
            for i in range(14):
                a=s.u(0,6.3);l=s.u(.3,.9);t=np.linspace(0,1,16)[:,None];o=np.array([math.cos(a),math.sin(a),0]);P=np.array([0,0,z0])+o*(r+.03)*np.minimum(1,t*4)+np.array([0,0,.05])*np.sin(np.minimum(1,t*3)*pi)-np.array([0,0,l])*np.clip(t-.2,0,1)+o*.05*np.sin(t*9+i);s.tube('leaf',P,.0025,'#5a7a40',4)
                for k in range(2,16):q=o*.6+rd(s,-1.2,.2);L.append((P[k],q,s.u(.055,.09),s.u(.045,.065)))
            for i in range(20):L.append((np.array([0,0,z0]),rd(s,.3,1.2),s.u(.08,.13),.07))
            leaves(s,L,'oval',G2+G1,.3)
        elif kind=='pelargonium':
            for i in range(60):
                d=rd(s,.2,1.45);l=s.u(.08,.24);p=np.array([0,0,z0])+d*l*np.array([.8,.8,1]);
                if i%3==0:s.rod('leaf',(0,0,z0),p,.003,'#64823f',4)
                L.append((p,d*[1,1,.1]+rd(s,-.2,.2)*.3,s.u(.05,.085),s.u(.06,.09)))
            leaves(s,L,'round',G2,.1,.35,5);c=s.pick('#c4263a','#d95f78','#e9a3a8','#c9382a')
            for i in range(6):
                d=rd(s,.8,1.4);e=np.array([0,0,z0])+d*s.u(.27,.36);s.rod('leaf',(0,0,z0+.05),e,.002,'#7a9050',4);bloom(s,e,.045,c,26)
        elif kind=='succulent':
            for k,(n,R,e) in enumerate(((8,.075,.25),(8,.06,.6),(6,.045,.95),(5,.03,1.25))):
                for i in range(n):a=i*2*pi/n+k*.4;L.append(((0,0,z0+.005*k),(math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e)),R,.034))
            leaves(s,L,'oval',['#7e9f8c','#8fae96','#9bb39a'],-.25,.5)
        elif kind=='herb':
            k=s.rng.randint(0,2)
            for i in range(26):
                d=rd(s,.7,1.5);l=s.u(.1,.24);e=np.array([0,0,z0])+d*l;s.rod('leaf',(d[0]*.03,d[1]*.03,z0),e,.0016,'#6f9048',4)
                for q in range(8 if k!=1 else 12):p=e-d*l*.7*s.rng.random();L.append((p,rd(s,-.3,.9),*( (s.u(.03,.055),s.u(.02,.035)) if k==0 else (s.u(.02,.035),.005) if k==1 else (s.u(.015,.026),s.u(.014,.024)))))
            leaves(s,L,'oval' if k!=1 else 'lance',[G2,G4,['#5c9440','#6ba34a']][k],.3,.2,3)
        elif kind=='orchid':
            for i in range(6):a=i*pi/3+.3;L.append(((0,0,z0),(math.cos(a),math.sin(a),.35),s.u(.13,.2),.055))
            leaves(s,L,'oval',G3,.4,.2);c=s.pick('#f3eef0','#d58cb0','#eadff0')
            for st in(-1,1):
                t=np.linspace(0,1,18)[:,None];P=np.array([0,0,z0])+np.array([st*.16,.0,.42])*t+np.array([st*.13,-.02,-.13])*t**3;s.tube('leaf',P,.0028,'#5c7440',5);PT=[]
                for k in range(8,18):
                    p=P[k]+[0,-.012,(-1)**k*.012]
                    for q in range(5):a=q*2*pi/5+pi/2;PT.append((p,(math.cos(a),-.25,math.sin(a)),.032 if q else .028,.03 if q in(1,4) else .02))
                    s.soft('petal',*p,.01,.012,.01,.004,'#b5407a',n=2)
                leaves(s,PT,'round',[c],.1,.1,4,'petal',.02)
def bloom(s,e,R,c,n=26,fl=.02):
    I=[]
    for i in range(n):
        d=rd(s,-.5,1.5);p=np.array(e)+d*R*.8
        for q in range(4):I.append((p,d*.4+rd(s,-1.4,1.4)*.8,fl,fl*.9))
    leaves(s,I,'round',[c],.1,.1,3,'petal',.06)
def flower(s,p,d,kind,c,sc=1):
    """flower head at p facing d"""
    I=[];M=frame(p,d);x,y,z=M[:3,0],M[:3,1],M[:3,2];p=np.array(p,float)
    if kind=='rose':
        for k,(n,a,l) in enumerate(((5,.25,.045),(5,.6,.046),(5,1.0,.044))):
            for i in range(n):q=i*2*pi/n+k*.6;I.append((p,y*math.cos(a)+(x*math.cos(q)+z*math.sin(q))*math.sin(a),l*sc,.042*sc))
        leaves(s,I,'round',[c],-.35,.25,4,'petal',.07);s.soft('petal',*(p+y*.018*sc-[0,0,.018*sc]),.03*sc,.03*sc,.036*sc,.014,c,n=3)
    elif kind=='tulip':
        for i in range(6):q=i*pi/3;I.append((p+(x*math.cos(q)+z*math.sin(q))*.006,y+(x*math.cos(q)+z*math.sin(q))*.28,.055*sc,.035*sc))
        leaves(s,I,'oval',[c],-.12,.4,5,'petal',.06)
    elif kind in('daisy','sun','gerbera'):
        n,l,w,cc={'daisy':(12,.03,.011,'#d9a62e'),'sun':(20,.055,.018,'#3a2414'),'gerbera':(18,.045,.013,'#5a3a20')}[kind]
        for i in range(n):q=i*2*pi/n;I.append((p+(x*math.cos(q)+z*math.sin(q))*l*.3,(x*math.cos(q)+z*math.sin(q))+y*.2,l*sc,w*sc))
        leaves(s,I,'oval',[c],.1,.1,3,'petal',.06);s.soft('matte',*(p-[0,0,l*.35]),l*.8,l*.8,l*.7,l*.3,cc,n=3)
    elif kind=='ball':bloom(s,p,.055*sc,c,34,.018)
    else:bloom(s,p,.016*sc,c,5,.008)
FLW=[('rose',['#c5303c','#e7b7b4','#f0e6d8','#d9756a']),('tulip',['#d8432f','#e9b13a','#c8568a','#f1ece2']),('daisy',['#f5f2ea','#f1e6ee']),('sun',['#e3a420']),('gerbera',['#dd6b3a','#d2446a','#efc84a']),('ball',['#8fa8cf','#c9a3c4','#eef0e6','#a9c3a0']),('rose',['#e8c9a0','#f4efe6']),('tiny',['#f6f4ee','#b48ac0'])]
def bucket(s,x,y,z=0,k=0,n=14,h=.3,r=.13,col='#6d757a',mat='brushed',st=.3):
    s.lathe(mat,x,y,z,[(0,0),(r*.75,0),(r,h),(r*1.03,h+.004),(r*.97,h),(r*.9,h*.8),(0,h*.8)],col,22);kind,cols=FLW[k%len(FLW)];c=s.pick(cols);L=[]
    for i in range(n):
        a=s.u(0,2*pi);q=math.sqrt(s.rng.random());d=np.array([math.cos(a)*q*.42,math.sin(a)*q*.42,1]);p0=np.array([x+math.cos(a)*q*r*.6,y+math.sin(a)*q*r*.6,z+h*.8]);e=p0+d*st*s.u(.8,1.15);s.rod('leaf',p0,e,.003,'#5c7f42',4);flower(s,e,d+[0,-.55,0],kind,c)
        for _ in range(5):L.append((p0+d*st*s.u(.1,.75),d*.7+rd(s,-.2,.8),s.u(.08,.13),s.u(.02,.035)))
    leaves(s,L,'lance',G2+G1,.25)
# ---------- cloths
def drape(s,mat,x0,x1,y,z0,z1,col='#ffffff',pleats=8,depth=.045,flare=1.0,tie=None,uvs=None,seed=0,open_=None,n=14):
    """pleated curtain facing viewer. flare: how folds widen downwards; tie=(z,k,side) gathers"""
    ph=s.u(0,6);nu=pleats*n;W=x1-x0
    def f(u,v):
        z=z0+(z1-z0)*v;t=1-v;a=u*pleats*2*pi;uu=u+.012*np.sin(3*u*pi*2+ph)*t+.006*np.sin(t*6+u*20+ph)
        x=x0+W*uu
        if tie:
            zt,k,sd=tie;g=np.exp(-((z-zt)/(.42 if 1 else 1))**2) ;cx=x0 if sd<0 else x1;x=cx+(x-cx)*(1-(1-k)*g)
        w=.55+.45*np.minimum(1,t*3);am=depth*w*(1+.35*np.sin(u*11+ph)+.2*np.sin(t*4+u*7))
        yy=y+am*(np.sin(a+.5*np.sin(a)+.25*np.sin(t*3+u*9+ph)))+.012*np.sin(t*5+u*13)
        x=x+depth*.35*np.sin(2*a+ph)*w*(W/pleats)/.12*.3
        return x,yy,z+.004*np.sin(a)*(v<.01)
    s.grid(mat,f,nu,26,col,uvs=uvs or (1,1))
def rodc(s,x0,x1,y,z,col=BRASS,r=.011,rings=0,mat='metal'):
    s.rod(mat,(x0,y,z),(x1,y,z),r,col,12)
    for x in(x0,x1):s.soft(mat,x,y,z-r*1.8,r*3.6,r*3.6,r*3.6,r*1.7,col,n=4)
# ---------- garments
def hanger(s,col='#8a6a4a'):
    s.tube('metal',[(0,0,.0),(0,0,.05),(.02,0,.075),(.0,0,.1),(-.02,0,.08)],.0025,STEEL,5);s.tube('wood',[(-.2,0,-.075),(-.1,0,-.02),(0,0,0),(.1,0,-.02),(.2,0,-.075)],.008,col,6)
def garment(s,x,y,z,rz=0,kind='shirt',col='#39485c',L=None,mat='fabric',w=.23):
    """hanging from a rail at height z. plane is local x; rz=pi/2 -> seen edge on"""
    with s.at(x,y,z-.1,rz):
        hanger(s);ph=s.u(0,6);L=L or {'shirt':.72,'coat':1.05,'dress':1.1,'pants':.95,'skirt':.65,'jacket':.7}[kind];th={'coat':.075,'jacket':.08}.get(kind,.045);n=28
        if kind in('pants','skirt'):
            f=lambda u,v:((.17+(.07*v if kind=='skirt' else -.02*v))*np.cos(u*2*pi)*(1+.03*np.sin(5*u*2*pi+ph)*v),(.03+.02*v)*np.sin(u*2*pi)*(1+.3*np.sin(6*u*2*pi+ph)*v),-.07-L*v);s.grid(mat,f,n,12,col);return
        fl={'dress':.14,'coat':.05}.get(kind,.02)
        def f(u,v):
            a=u*2*pi;d=v*L;sh=np.clip(d/.09,0,1);hw=.055+(w-.055)*sh**.8*(1-.08*np.sin(np.clip(d/L,0,1)*pi))+fl*np.clip(v-.4,0,1);tt=.022+th*np.clip(d/.15,0,1)
            fo=1+.16*np.sin(7*a+ph+v*2)*np.clip(v*1.5,0,1);return hw*np.cos(a),tt*np.sin(a)*fo,-.005-d+.02*np.cos(a)**2*0
        s.grid(mat,f,n,16,col)
        if kind!='dress' or s.rng.random()<.5:
            Ls=.56 if kind!='dress' else .2
            for q in(-1,1):t=np.linspace(0,1,9);P=np.stack([q*(w-.035+.055*np.sin(t*1.9)),.01*np.sin(t*5+ph),-.085-Ls*t],1);s.tube(mat,P,np.linspace(.055,.036,9)*(1.1 if kind in('coat','jacket') else .9),col,10)
        if kind in('coat','jacket','shirt'):s.box('matte',0,-th-.012,-L+.04,.006,.004,L-.12,s.jit(col,0,.2));s.soft(mat,0,-.02,-.06,.17,.07,.07,.025,col,n=4)
def rack(s,x,y,L=1.4,h=1.45,rz=0,cols=CLOTHES_W,kinds=('shirt','dress','coat','jacket'),n=None,edge=True,tilt=.35,col=BLACKM,wheels=True,group=3):
    """rail along local x; garments hang perpendicular (seen edge-on, rotated a bit)"""
    with s.at(x,y,0,rz):
        s.rod('metal',(-L/2,0,h),(L/2,0,h),.014,col,10)
        for a in(-1,1):s.rod('metal',(a*L/2,0,.05),(a*L/2,0,h),.013,col,10);s.rod('metal',(a*L/2,-.24,.06),(a*L/2,.24,.06),.012,col,8)
        s.rod('metal',(-L/2,0,.2),(L/2,0,.2),.009,col,8);n=n or int(L/.075);i=0
        while i<n:
            k=s.pick(kinds);c=s.pick(cols);g=s.rng.randint(1,group)
            for _ in range(g):
                if i<n:garment(s,-L/2+.08+(L-.16)*i/max(1,n-1),0,h,pi/2+s.u(-tilt,tilt)*.6,k,s.jit(c,.005,.04));i+=1
def folded(s,x,y,z,n=5,col='#8c8f88',w=.26,d=.32,h=.035,vary=True):
    for i in range(n):s.soft('fabric',x+s.u(-.006,.006),y+s.u(-.006,.006),z+i*h*.94,w,d,h,.015,s.jit(col,.01,.06) if vary else col,puff=.15,n=4)
def shoes(s,x,y,z,col='#5a3a26',rz=0,kind='shoe'):
    with s.at(x,y,z,rz):
        for a in(-1,1):
            s.soft('leather',a*.055,0,.012,.085,.27,.055,.035,col,n=6);s.soft('leather',a*.055,.075,.03,.075,.11,.09 if kind=='shoe' else .24,.03,col,n=5);s.soft('matte',a*.055,0,0,.09,.28,.022,.01,'#e6e1d6' if kind=='shoe' else '#241a14',n=5)
def bag(s,x,y,z,col='#7a4a2e',w=.3,h=.24,d=.12,rz=0):
    with s.at(x,y,z,rz):
        s.soft('leather',0,0,0,w,d,h,.04,col,n=6);t=np.linspace(0,pi,14);s.tube('leather',np.stack([w*.28*np.cos(t),0*t,h-.02+.17*np.sin(t)],1),.007,col,6)
# ---------- shop fixtures
def shelfunit(s,x,y,w,h=2.1,d=.35,rows=5,rz=0,col='#f1efe9',mat='lacq',fill=None,back=None,base=.1,light=False,g='lamp',posts=True):
    """fill(s,row,x0,x1,yfront,z,height,depth). front faces -y; back at y"""
    with s.at(x,y,0,rz):
        t=.024
        if posts:
            for a in(-1,1):s.box(mat,a*(w/2-t/2),-d/2,0,t,d,h,col,b=.002)
        s.box(mat,0,-.008,0,w,.012,h,back or col);s.box(mat,0,-d/2,0,w-2*t,d-.03,base,col)
        for i in range(rows+1):
            z=base+(h-base-t)*i/rows;s.box(mat,0,-d/2,z,w-2*t,d-.005,t,col,b=.002)
            if light and i>0:s.box(f'bulb_6_{g}',0,-d+.03,z-.004,w-.08,.012,.004,'#ffe9c8')
            if i<rows and fill:fill(s,i,-w/2+t+.01,w/2-t-.01,-d+.015,z+t,(h-base)/rows-t,d-.04)
PACK=[['#c5402f','#f1e8d8'],['#2f5f86','#e9eef2'],['#e2b23a','#7a3a20'],['#4f7a4a','#f2efe2'],['#e9e4da','#b0402f'],['#6a3f63','#ead9e6'],['#d8743a','#fff3df'],['#22333f','#d9b45a'],['#8fb7b0','#ffffff'],['#f0ece2','#3f7a5a'],['#a8c4d8','#22405c'],['#e6b8b0','#8a2f3a']]
def products(kinds=('box','can','bag','bottle','jar'),pal=PACK,dens=1.0,scale=1.0):
    def f(s,i,a,b,y,z,h,d):
        x=a
        while x<b-.05:
            k=s.pick(kinds);p=s.pick(pal);n=s.rng.randint(2,5);hh=min(h*.9,h*s.u(.55,.9));w={'box':s.u(.09,.2),'can':.075,'bag':s.u(.12,.18),'bottle':.075,'jar':.08,'tube':.05,'small':.06}[k]*scale
            for q in range(n):
                if x+w>b:break
                cx=x+w/2;v=s.jit(p[0],.004,.03)
                if s.rng.random()>dens:x+=w+.004;continue
                if k in('box','small'):
                    H=hh if k=='box' else min(h*.6,.11);s.box('gloss',cx,y+d*.4,z,w*.95,d*.75,H,v,b=.002);s.box('matte',cx,y+d*.025-.002,z+H*.5,w*.7,.004,H*.28,p[1]);s.box('matte',cx,y+d*.025-.002,z+H*.12,w*.5,.004,H*.12,s.pick('#ffffff','#222222',p[1]))
                elif k=='can':
                    H=.11 if h<.3 else .12;m=int(max(1,min(2,h*.95//H)))
                    for j in range(m):s.cyl('gloss',cx,y+.05,z+j*H,w*.46,H*.97,v,12);s.lathe('gloss',cx,y+.05,z+j*H,[(w*.465,H*.3),(w*.465,H*.7)],p[1],12)
                elif k=='bag':s.soft('gloss',cx,y+.06,z,w*.93,.09,hh,.03,v,n=4,puff=.3,wr=.003);s.box('matte',cx,y+.004,z+hh*.45,w*.55,.01,hh*.25,p[1])
                elif k=='bottle':bottle(s,cx,y+.05,z,min(h*.93,.29*scale+.03),s.pick('#2c4a2a','#5a3416','#dfe8e6',v),w*.45,p[1],cap=p[0])
                elif k=='jar':H=min(h*.8,.13);s.lathe('bottle',cx,y+.05,z,[(0,0),(w*.44,0),(w*.46,H*.1),(w*.46,H*.75),(w*.38,H*.84)],v,12);s.cyl('gloss',cx,y+.05,z+H*.82,w*.4,H*.18,p[1],12)
                elif k=='tube':H=min(h*.85,.17);s.lathe('gloss',cx,y+.04,z,[(0,0),(w*.4,0),(w*.42,H*.72),(w*.25,H*.78),(w*.22,H),(0,H)],v,10);s.lathe('matte',cx,y+.04,z,[(w*.43,H*.3),(w*.43,H*.55)],p[1],10)
                x+=w+.004
            x+=s.u(.004,.02)
        s.box('matte',(a+b)/2,y-.012,z-.026,b-a,.004,.022,'#f4f2ea')
    return f
def counter(s,x,y,w,d=.65,h=.95,rz=0,col='#4c5b52',top='#b98a5a',mat='lacq',topm='wood',panels=True,kick=True):
    with s.at(x,y,0,rz):
        s.box(mat,0,0,.08,w,d,h-.12,col,b=.004);s.box('matte',0,.02,0,w-.08,d-.08,.08,'#1f1f1f');s.box(topm,0,0,h-.04,w+.06,d+.06,.04,top,b=.007)
        if panels:
            n=max(1,int(round(w/.55)));q=w/n
            for i in range(n):
                cx=-w/2+q*(i+.5)
                for a,b,c,e in((cx,.14,q-.08,.03),(cx,h-.13,q-.08,.03)):s.box(mat,a,-d/2-.006,b,c,.014,e,col,b=.005)
                for k in(-1,1):s.box(mat,cx+k*(q/2-.055),-d/2-.006,.14,.03,.014,h-.24,col,b=.005)
def espresso(s,x,y,z,rz=0,col='#c43a2c'):
    with s.at(x,y,z,rz):
        s.soft('metal',0,0,.06,.78,.5,.4,.05,'#c6c8ca',n=6);s.box('lacq',0,.0,.4,.8,.52,.07,col,b=.02);s.box('metal',0,-.02,0,.74,.46,.06,'#8d9093',b=.01);s.box('matte',0,-.26,.16,.6,.02,.16,'#1b1b1d',b=.005)
        for q in(-.2,.2):s.cyl('metal',q,-.26,.2,.035,.07,'#a8abad',14);s.rod('matte',(q,-.28,.215),(q,-.42,.2),.013,'#17130f');s.cyl('ceramic',q,-.27,.07,.035,.06,'#f3f0e8',12)
        for q in(-.36,.36):s.tube('metal',[(q,-.24,.36),(q,-.32,.3),(q,-.33,.12)],.006,'#d0d2d4')
        for i in range(7):cup(s,-.3+i*.1,.02,.47,saucer=False,coffee=False,sc=.9);cup(s,-.27+i*.09,.14,.47,saucer=False,coffee=False,sc=.9)
def grinder(s,x,y,z):
    s.soft('lacq',x,y,z,.18,.26,.3,.03,'#26272a',n=4);s.lathe('bottle',x,y,z+.3,[(.05,0),(.09,.14),(.09,.17)],'#4a2f1c',16);s.cyl('matte',x,y,z+.47,.09,.015,'#17171a',16)
def register(s,x,y,z,rz=0):
    with s.at(x,y,z,rz):s.box('lacq',0,0,0,.1,.14,.02,'#222326',b=.004);s.rod('lacq',(0,0,0),(0,.02,.2),.014,'#222326');s.box('lacq',0,.0,.16,.34,.022,.24,'#1b1c1f',b=.006,m=Rx(-.25));s.box('gloss',.26,-.05,0,.08,.15,.05,'#2c2d31',b=.01)
def pastry(s,x,y,z,n=8,w=.8,d=.25,kinds=None):
    for i in range(n):
        for j in range(2):
            cx=x-w/2+w*(i+.5)/n;cy=y-d/4+j*d/2;k=(kinds or i//3)%4 if kinds is None else kinds
            if k==0:s.lathe('matte',cx,cy,z,[(0,0),(.035,.002),(.043,.018),(.034,.035),(.015,.036),(.0,.03)],s.jit('#b5713a'),10,wob=.05)
            elif k==1:t=np.linspace(-1.2,1.2,9);s.tube('matte',np.stack([cx+.045*np.sin(t),cy+.03*np.cos(t),z+.022+0*t],1),.008+.014*np.cos(t),s.jit('#c98a45'),8)
            elif k==2:s.box('matte',cx,cy,z,.06,.08,.04,'#4a2a1a',b=.005);s.box('matte',cx,cy,z+.04,.06,.08,.006,'#f0dcd0')
            else:s.cyl('matte',cx,cy,z,.035,.035,'#d9b27a',12);s.lathe('matte',cx,cy,z+.035,[(.036,0),(.03,.02),(0,.03)],s.pick('#e7c4c0','#f2ead8','#6a3a22'),12)
def vitrine(s,x,y,w=1.4,h=1.25,d=.65,rz=0,col='#3a4a42',fill=None,g='lamp'):
    """glass display counter: base + glass box, front -y"""
    with s.at(x,y,0,rz):
        b0=.55;s.box('lacq',0,0,.06,w,d,b0-.06,col,b=.004);s.box('matte',0,.02,0,w-.06,d-.06,.06,'#1c1c1c');s.box('metal',0,0,b0,w,d,.02,'#c8c9c9')
        for a in(-1,1):s.box('glass',a*(w/2-.005),0,b0+.02,.008,d-.02,h-b0-.04)
        s.box('glass',0,-d/2+.005,b0+.02,w,.008,h-b0-.04);s.box('metal',0,0,h-.025,w+.02,d+.02,.025,'#d5d5d3',b=.004);s.box(f'bulb_9_{g}',0,-d/2+.06,h-.035,w-.1,.02,.008,'#fff0d8');s.light('AREA',0,-d/2+.12,h-.05,w*5,WARM2,w-.1,.05,g=g)
        zz=[b0+.02,b0+.02+(h-b0)*.46]
        s.box('glass',0,.05,zz[1]-.01,w-.03,d-.2,.008)
        for z in zz:
            if fill:fill(s,z,w-.12,d-.25)
            else:
                for i in range(int(w/.33)):s.box('ceramic',-w/2+.2+i*.33,.0,z,.29,d-.28,.012,'#efeae0',b=.004);pastry(s,-w/2+.2+i*.33,.0,z+.012,3,.27,d-.34,kinds=s.rng.randint(0,3))
def fridge(s,x,y,w=.7,h=2.0,d=.65,rz=0,col='#e9ebec',kinds=('bottle','can','box'),pal=PACK,g='lamp',head='#3f6a72'):
    with s.at(x,y,0,rz):
        for a in(-1,1):s.box('lacq',a*(w/2-.02),-d/2,0,.04,d,h,col,b=.005)
        s.box('lacq',0,-.02,0,w,.04,h,'#dfe3e5');s.box('lacq',0,-d/2,0,w,d,.14,'#33383b',b=.005);s.box('lacq',0,-d/2,h-.2,w,d,.2,head,b=.006);f=products(kinds,pal)
        for i in range(5):
            z=.16+i*(h-.38)/5;s.box('metal',0,-d/2+.02,z,w-.08,d-.12,.01,'#cfd2d3');f(s,i,-w/2+.05,w/2-.05,-d+.12,z+.012,(h-.38)/5-.03,d-.2)
        for a in(-1,1):s.box(f'bulb_7_{g}',a*(w/2-.05),-d+.07,.18,.012,.012,h-.42,'#eef6ff')
        s.light('AREA',0,-d+.08,h-.23,w*9,(.93,.97,1),w-.12,.06,g=g);s.box('glass',0,-d+.02,.15,w-.05,.01,h-.36);s.box('metal',0,-d+.012,.14,w,.022,.03,'#9da1a3');s.box('metal',w/2-.05,-d-.02,.8,.02,.02,.5,'#9da1a3',b=.004)
def crate(s,x,y,z,w=.5,d=.35,h=.16,fruit='#d8432f',r=.036,tilt=0,col='#c9a273',n=None,shape=None):
    with s.at(x,y,z,m=Rx(tilt)):
        for a in(-1,1):s.box('wood',a*w/2,0,0,.014,d,h,col);
        for a in(-1,1):
            for k in(0,1):s.box('wood',0,a*d/2,.01+k*h*.5,w,.012,h*.42,s.jit(col))
        s.box('matte',0,0,.0,w,d,h*.55,'#4a3826');nx=int(w/(2.05*r));ny=int(d/(2.0*r))
        V,F=softunit(4);V=V/np.linalg.norm(V,axis=1)[:,None];Ms=[];C=[]
        for l in range(2):
            for i in range(nx-l):
                for j in range(ny-l):
                    zz=h*.55+r+l*r*1.5;k=shape or (1,1,.92);Ms.append(T(-w/2+r*1.1+(i+l*.5)*2.05*r+s.u(-.004,.004),-d/2+r*1.1+(j+l*.5)*2*r,zz+s.u(-.005,.005))@Rz(s.u(0,6))@Ry(s.u(-.4,.4))@Sc(r*k[0],r*k[1],r*k[2]));C.append(s.jit(fruit,.02,.1))
        s.inst('lacq',V,F,Ms,C,smooth=True)
def bike(s,x,y,z=0,rz=0,col='#2f5a6a',kind='city',m=None):
    """side view along local x, stands at y=0"""
    with s.at(x,y,z,rz,m=m):
        R=.335;a=np.linspace(0,2*pi,49)[:-1]
        for cx in(-.52,.52):
            s.tube('matte',np.stack([cx+R*np.cos(a),0*a,R+R*np.sin(a)],1),.016 if kind=='city' else .021,'#17181a',8,True);s.tube('metal',np.stack([cx+(R-.025)*np.cos(a),0*a,R+(R-.025)*np.sin(a)],1),.009,'#aeb2b6',6,True)
            for i in range(24):b=i*2*pi/24;s.rod('metal',(cx+.02*math.cos(b+1.2),(-1)**i*.02,R+.02*math.sin(b+1.2)),(cx+(R-.03)*math.cos(b),0,R+(R-.03)*math.sin(b)),.0013,'#c4c7ca',3)
            s.rod('metal',(cx,-.045,R),(cx,.045,R),.018,'#8f9396')
        bb=(-.1,0,.29);st=(-.24,0,.76);hd=(.36,0,.8);hb=(.39,0,.68);r=.016
        for p,q in((bb,st),(st,hd) if kind!='city' else (( -.19,0,.55),(.375,0,.74)),(bb,hb),(hd,hb)):s.rod('lacq',p,q,r,col,12)
        for w in(-.03,.03):s.rod('lacq',(bb[0],w*.5,bb[2]),(-.52,w*1.5,R),.009,col);s.rod('lacq',(st[0],w*.4,st[2]-.05),(-.52,w*1.5,R),.008,col);s.tube('lacq',[(hb[0],w,hb[2]-.02),(.45,w*1.4,.5),(.52,w*1.5,R)],.01,col)
        s.rod('metal',st,(-.275,0,.9),.012,'#c0c3c6');s.soft('leather',-.28,0,.89,.26,.14 if kind=='city' else .1,.055,.025,'#2a1c14' if kind!='city' else '#6a4226',n=5);s.rod('metal',hd,(.33,0,.93),.012,'#c0c3c6')
        if kind=='city':
            for q in(-1,1):s.tube('metal',[(.33,0,.95),(.33,q*.18,.98),(.2,q*.28,.95)],.011,'#c0c3c6');s.rod('leather',(.24,q*.255,.955),(.13,q*.3,.94),.016,'#6a4226')
            t=np.linspace(.25,2.9,20)
            for cx in(-.52,.52):s.tube('lacq',np.stack([cx+(R+.035)*np.cos(t),0*t,R+(R+.035)*np.sin(t)],1),.014,col,6)
            for k in range(9):s.rod('rug',(.5,-.16,.76+k*.022),(.78,-.16,.76+k*.022),.012,'#a57f4e',5)
            s.soft('rug',.63,0,.74,.3,.34,.22,.03,'#a57f4e',n=5)
        else:
            for q in(-1,1):s.tube('metal',[(.33,0,.93),(.38,q*.2,.93),(.45,q*.21,.93),(.48,q*.21,.87),(.44,q*.21,.81),(.37,q*.21,.8)],.012,'#1d1d1f')
        s.tube('metal',np.stack([bb[0]+.09*np.cos(a),0*a-.03,bb[2]+.09*np.sin(a)],1),.004,'#8f9396',5,True);s.rod('metal',(bb[0],-.05,bb[2]),(bb[0]+.1,-.06,bb[2]-.13),.009,'#a9acaf');s.box('matte',bb[0]+.1,-.1,bb[2]-.145,.09,.08,.02,'#222222');s.rod('matte',(bb[0],-.03,bb[2]+.088),(-.52,-.03,R+.035),.004,'#2a2a2a',4);s.rod('matte',(bb[0],-.03,bb[2]-.088),(-.52,-.03,R-.035),.004,'#2a2a2a',4)
        if kind=='city':s.rod('metal',(bb[0]-.02,.03,bb[2]),(bb[0]-.1,.16,0),.008,'#888888')
# ---------- kitchen / electronics
def cabinets(s,x,y,w,rz=0,col='#e9e7e0',top='#c9c4ba',topm='stone',upper=True,uh=.72,uz=1.45,hood=None,sink=None,oven=None,splash=None,under=True,mat='lacq',handle=BLACKM,open_shelf=False,d=.6,udoors=None,shaker=False,g='lamp',clutter=True,H=None):
    """run against y (back), facing -y; x centre"""
    with s.at(x,y,0,rz):
        n=max(1,int(round(w/.6)));q=w/n;s.box('matte',0,-d/2+.03,0,w,d-.08,.1,'#2a2a2a');s.box(mat,0,-d/2+.01,.1,w,d-.02,.76,col);s.box(topm,0,-d/2-.01,.87,w+.01,d+.02,.035,top,b=.004)
        def front(cx,z,ww,hh,yy):
            s.box(mat,cx,yy,z+.002,ww-.004,.02,hh-.004,s.jit(col,.002,.012),b=.003)
            if shaker:
                for a,b,c,e in((cx,z+.004,ww-.01,.06),(cx,z+hh-.064,ww-.01,.06)):s.box(mat,a,yy-.012,b,c,.008,e,col,b=.002)
                for k in(-1,1):s.box(mat,cx+k*(ww/2-.035),yy-.012,z+.004,.06,.008,hh-.008,col,b=.002)
        for i in range(n):
            cx=-w/2+q*(i+.5)
            if oven==i:
                front(cx,.1,q,.12,-d-.0);s.box('gloss',cx,-d-.0,.22,q-.01,.03,.5,'#17181a',b=.004);s.rod('metal',(cx-q*.35,-d-.04,.68),(cx+q*.35,-d-.04,.68),.008,STEEL);s.box('metal',cx,-d,.73,q-.01,.025,.12,'#b9bcc0',b=.003)
                for k in range(4):s.cyl('matte',cx-q*.3+k*q*.2,-d-.02,.775,.014,.02,'#222222',10,m=Rx(pi/2))
                s.box('gloss',cx,-d/2-.02,.905,q-.06,d-.12,.006,'#101114');cook(s,cx-.12,-d/2+.08,.911)
            elif i%3==0:
                for z,hh in((.1,.3),(.4,.3),(.7,.16)):front(cx,z,q,hh,-d);s.rod('metal',(cx-.07,-d-.03,z+hh-.05),(cx+.07,-d-.03,z+hh-.05),.006,handle)
            else:front(cx,.1,q,.76,-d);s.rod('metal',(cx+q*.38,-d-.03,.62),(cx+q*.38,-d-.03,.78),.006,handle)
            if sink==i:s.box('metal',cx,-d/2,.885,q-.1,d-.2,.022,'#9fa2a5',b=.006);s.box('matte',cx,-d/2,.9,q-.16,d-.26,.0085,'#4e5154');s.tube('metal',[(cx,-.09,.9),(cx,-.09,1.18),(cx,-.13,1.23),(cx,-.22,1.22),(cx,-.25,1.15)],.012,STEEL,10)
        if splash:splash(s,-w/2,w/2,.905,uz if upper else 1.5)
        if upper:
            for i in range(n):
                cx=-w/2+q*(i+.5)
                if hood==i:s.box('metal',cx,-.24,uz+.12,q-.02,.46,.06,'#b9bcc0',b=.006);s.box('metal',cx,-.15,uz+.18,.26,.26,uh-.18,'#b9bcc0',b=.004);continue
                if open_shelf and i>=n-open_shelf:
                    for zz in(uz+.05,uz+.4):
                        s.box('wood',cx,-.12,zz,q+.001,.24,.03,'#a37348',b=.004)
                        for k in range(4):
                            xx=cx-q/2+.09+k*.14
                            if k%2:cup(s,xx,-.12,zz+.03,s.pick('#e9e4da','#7f9680','#c98a6a'),False,False,1.1)
                            else:vase(s,xx,-.12,zz+.03,.16)
                    continue
                s.box(mat,cx,-.17,uz,q,.33,uh,col);front(cx,uz,q,uh,-.345);s.rod('metal',(cx+q*.38,-.375,uz+.05),(cx+q*.38,-.375,uz+.18),.006,handle)
            if under:s.box(f'bulb_8_{g}',0,-.3,uz-.012,w-.1,.02,.01,'#ffe2b6');s.light('AREA',0,-.27,uz-.03,8*w,WARM2,w-.1,.05,g=g)
        if clutter:
            for i in range(max(2,int(w/.55))):
                cx=-w/2+.2+i*(w-.4)/max(1,int(w/.55)-1)
                if oven is not None and abs(cx-(-w/2+q*(oven+.5)))<.3:continue
                if sink is not None and abs(cx-(-w/2+q*(sink+.5)))<.3:continue
                k=s.rng.randint(0,5)
                if k==0:vase(s,cx,-.15,.905,.2);[s.rod('wood',(cx,-.15,1.0),(cx+s.u(-.05,.05),-.15+s.u(-.03,.03),1.2),.006,'#a37348',5) for _ in range(5)]
                elif k==1:s.box('wood',cx,-.03,.905,.26,.02,.36,'#a37348',b=.006,m=Rx(-.1))
                elif k==2:plant(s,'herb',cx,-.2,.905)
                elif k==3:s.lathe('metal',cx,-.2,.905,[(0,0),(.08,0),(.085,.02),(.06,.17),(.02,.19),(.015,.21),(0,.21)],'#c4c6c8',18);s.tube('matte',[(cx+.06,-.2,1.08),(cx+.12,-.2,1.06),(cx+.11,-.2,.95)],.009,'#1c1c1c')
                elif k==4:bottle(s,cx,-.15,.905,.28,'#55602a');bottle(s,cx+.08,-.13,.905,.22,'#c9a24b')
                else:
                    s.lathe('ceramic',cx,-.24,.905,[(0,0),(.05,0),(.13,.07),(.125,.07),(.04,.01)],s.pick('#e9e4da','#53727d'),22)
                    for _ in range(6):a=s.u(0,6);s.soft('lacq',cx+.05*math.cos(a),-.24+.05*math.sin(a),.93+s.u(0,.03),.07,.07,.065,.03,s.pick('#c9382a','#d99a2b','#8aa63a'),n=4)
def cook(s,x,y,z):s.lathe('lacq',x,y,z,[(0,0),(.1,0),(.105,.01),(.105,.11),(.1,.115),(.02,.13),(.02,.15),(0,.15)],s.pick('#b5402f','#3a4a55','#d9d2c2'),24);[s.soft('lacq',x+a*.12,y,z+.085,.05,.03,.015,.007,'#222222',n=2) for a in(-1,1)]
def fridgewhite(s,x,y,rz=0,col='#eceded',h=1.95):
    with s.at(x,y,0,rz):s.box('lacq',0,-.31,.03,.6,.6,h,col,b=.012);s.box('matte',0,-.613,.72,.59,.004,.008,'#777777');s.rod('metal',(-.24,-.65,.8),(-.24,-.65,1.2),.009,STEEL);s.rod('metal',(-.24,-.65,.4),(-.24,-.65,.66),.009,STEEL)
def tv(s,x,y,z,w=1.2,rz=0,i=4,e=1.0):
    with s.at(x,y,z,rz):h=w*.57;s.box('gloss',0,0,0,w,.035,h,'#0d0e10',b=.004);s.pic(art.screen(i),0,-.0185,.012,w-.024,h-.024,mat=f'screen:{e}')
def monitor(s,x,y,z,rz=0,i=0,w=.56,e=1.2,g=None):
    with s.at(x,y,z,rz):s.box('metal',0,.06,0,.24,.18,.01,'#9a9da0',b=.003);s.box('metal',0,.08,0,.05,.02,.3,'#9a9da0');s.box('gloss',0,.045,.14,w,.025,w*.59,'#111214',b=.004);s.pic(art.screen(i),0,.0315,.148,w-.02,w*.59-.02,mat=f'screen:{e}')
def laptop(s,x,y,z,rz=0,i=0):
    with s.at(x,y,z,rz):s.box('metal',0,0,0,.32,.22,.014,'#a9acb0',b=.003);s.box('matte',0,.02,.0142,.27,.1,.001,'#2a2b2e');s.box('metal',0,.115,.012,.32,.008,.21,'#a9acb0',b=.003,m=Rx(-.25));s.pic(art.screen(i),0,.085,.03,.29,.18,mat='screen:1.2',m=Rx(-.25))
def officechair(s,x,y,rz=0,col='#2b2d31'):
    with s.at(x,y,0,rz):
        for i in range(5):a=i*2*pi/5;s.rod('lacq',(0,0,.09),(.28*math.cos(a),.28*math.sin(a),.06),.016,'#1b1c1e');s.soft('matte',.28*math.cos(a),.28*math.sin(a),0,.05,.05,.055,.024,'#111111',n=3)
        s.cyl('metal',0,0,.08,.025,.36,'#77797c',12);s.soft('fabric',0,0,.43,.5,.48,.09,.04,col,puff=.15);s.soft('fabric',0,.23,.56,.46,.07,.52,.033,col,puff=.2,m=Rx(-.1));s.rod('lacq',(0,.2,.45),(0,.27,.7),.02,'#1b1c1e')
        for a in(-1,1):s.tube('lacq',[(a*.2,.02,.45),(a*.28,.02,.47),(a*.28,.02,.66)],.012,'#1b1c1e');s.soft('matte',a*.28,-.02,.66,.06,.25,.025,.01,'#1b1c1e',n=3)
def wardrobe(s,x,y,w=1.2,h=2.1,d=.58,rz=0,col='#eceae4',n=2,knob=BRASS,mat='lacq'):
    with s.at(x,y,0,rz):
        s.box(mat,0,-d/2,0,w,d,h,col,b=.005);s.box(mat,0,-d/2-.01,h,w+.06,d+.06,.05,col,b=.012);q=w/n
        for i in range(n):
            cx=-w/2+q*(i+.5);s.box(mat,cx,-d-.008,.08,q-.012,.018,h-.12,col,b=.004)
            for z0,z1 in((.16,.8),(.9,h-.14)):
                for a,b,c,e in((cx,z0,q-.14,.02),(cx,z1-.02,q-.14,.02)):s.box(mat,a,-d-.022,b,c,.012,e,col,b=.004)
                for k in(-1,1):s.box(mat,cx+k*(q/2-.08),-d-.022,z0,.02,.012,z1-z0,col,b=.004)
            s.soft('metal',cx+(q/2-.04)*(1 if i%2==0 else -1),-d-.03,1.0,.026,.026,.026,.012,knob,n=3)
def dresser(s,x,y,w=1.0,h=.8,d=.45,rz=0,col='#a37348',rows=3,cols=2,mat='wood',legh=.14,knob=BRASS):
    with s.at(x,y,0,rz):
        with s.at(0,-d/2):legs(s,'wood',w,d,legh+.01,.02,'#4a3222' if mat!='wood' else col)
        s.box(mat,0,-d/2,legh,w,d,h-legh,col,b=.006);a=(w-.04)/cols;b=(h-legh-.04)/rows
        for i in range(cols):
            for j in range(rows):
                cx=-w/2+.02+a*(i+.5);z=legh+.02+b*j;s.box(mat,cx,-d-.004,z+.005,a-.01,.014,b-.01,s.jit(col,.004,.04),b=.004);s.soft('metal',cx,-d-.022,z+b/2-.01,.024,.024,.024,.011,knob,n=3)
def kakelugn(s,x,y,H,r=.42,col='#e6e6dc',w=None):
    """round Swedish tiled stove"""
    n=20;z=.0;s.lathe('tile',x,y,0,[(r*1.08,0),(r*1.08,.1),(r*1.0,.14)],col,40);rows=9;h=(H-.75)/rows
    for i in range(rows):
        for j in range(n):
            a=(j+.5*(i%2))*2*pi/n
            if math.sin(a)>.35:continue
            with s.at(x+math.cos(a)*r*.96,y+math.sin(a)*r*.96,.14+i*h,a+pi/2):
                if 1<=i<=2 and abs(math.sin(a)+1)<.09:continue
                s.box('tile',0,0,0,2*pi*r/n-.004,.05,h-.004,s.jit(col,.004,.035),b=.005)
    s.lathe('matte',x,y,.14,[(r*.93,0),(r*.93,h*rows)],'#a8a498',40)
    with s.at(x,y-r*.93,.14+h):
        s.box('metal',0,-.03,.02,.36,.03,h*2-.04,'#b08a3c',b=.006);s.box('metal',-.09,-.05,.05,.16,.02,h*2-.1,'#c9a04e',b=.005);s.box('metal',.09,-.05,.05,.16,.02,h*2-.1,'#c9a04e',b=.005);s.soft('metal',.02,-.07,h-.02,.03,.03,.03,.014,'#c9a04e',n=3)
    zz=.14+h*rows;s.lathe('tile',x,y,zz,[(r*.98,0),(r*1.12,.04),(r*1.14,.1),(r*1.0,.14),(r*.96,.3),(r*1.1,.36),(r*1.1,.42),(r*.6,.5),(0,.52)],col,40)
def piano(s,x,y,rz=0,col='#1a1512'):
    with s.at(x,y,0,rz):
        s.box('gloss',0,-.18,0,1.48,.34,1.2,col,b=.008);s.box('gloss',0,-.47,.6,1.48,.3,.06,col,b=.006)
        for a in(-1,1):s.box('gloss',a*.71,-.47,0,.06,.28,.72,col,b=.008)
        s.box('matte',0,-.5,.66,1.34,.15,.018,'#f3efe4')
        for i in range(36):
            if i%7 not in(2,6):s.box('gloss',-.655+i*.0375,-.46,.678,.018,.09,.012,'#111111')
        s.box('gloss',0,-.37,.85,.7,.02,.24,col,m=Rx(-.2));s.box('matte',-.12,-.4,.86,.22,.004,.3,'#f5f1e6',m=Rx(-.2));s.box('matte',.12,-.4,.86,.22,.004,.3,'#f5f1e6',m=Rx(-.2));s.box('gloss',0,-.18,1.2,1.52,.38,.025,col,b=.006)
def guitar(s,x,y,z,rz=0,col='#b5713a',tilt=-.15):
    with s.at(x,y,z,rz,m=Rx(tilt)):
        t=np.linspace(0,2*pi,41)[:-1];zz=np.cos(t);w=.14+.045*(zz<0)*np.abs(zz)**.5+0;px=np.sin(t)*(.17-.035*np.clip(zz,0,1)-.05*np.exp(-((zz-.15)/.25)**2));pz=.24+.24*zz
        for yy,c in((0,1),):
            k=len(t);V=np.vstack([np.stack([px,0*t,pz],1),np.stack([px,0*t+.09,pz],1),[[0,0,.24]],[[0,.09,.24]]]);i=np.arange(k);j=(i+1)%k;s.add('gloss',V,np.stack([i,j,j+k,i+k],1),'#6a3a1e');s.add('gloss',V,np.stack([j,i,np.full(k,2*k)],1),col);s.add('gloss',V,np.stack([i+k,j+k,np.full(k,2*k+1)],1),'#6a3a1e')
        s.cyl('matte',0,-.001,.3,.045,.002,'#1a100a',20,m=Rx(pi/2));s.box('wood',0,-.01,.4,.05,.025,.56,'#3a2418',b=.004);s.box('wood',0,-.005,.96,.07,.02,.15,'#3a2418',b=.004);s.box('wood',0,-.006,.13,.14,.012,.025,'#2a1a10')
def cardbox(s,x,y,z,w=.5,d=.4,h=.38,rz=0,open_=False,col='#b98d5c'):
    with s.at(x,y,z,rz):
        c=s.jit(col,.006,.05);s.box('matte',0,0,0,w,d,h,c,b=.004)
        if not open_:s.box('gloss',0,0,h,.06,d+.004,.0015,'#c9ab7a');s.box('gloss',0,-d/2-.0012,h-.08,.06,.002,.08,'#c9ab7a')
        else:
            for a in(-1,1):s.box('matte',a*(w/2+.09),0,h-.04,.2,d,.005,c,m=Ry(a*.5));s.box('matte',0,a*(d/2+.07),h-.05,w,.16,.005,c,m=Rx(-a*.7))
            s.box('matte',0,0,h-.02,w-.03,d-.03,.022,'#3a2a1a')
        s.box('matte',-.1,-d/2-.001,h*.3,.13,.002,.05,'#3a3530')
def radiator(s,x,y,w=1.0,h=.55,rz=0,z=.12):
    with s.at(x,y,z,rz):
        for i in range(int(w/.05)):s.soft('lacq',-w/2+.025+i*.05,-.07,0,.042,.09,h,.018,'#f3f1ec',n=4)
def coathooks(s,x,y,z,w=1.0,rz=0,cols=CLOTHES_M):
    with s.at(x,y,z,rz):
        s.box('wood',0,-.012,0,w,.024,.09,'#a37348',b=.006);n=int(w/.2)
        for i in range(n):
            cx=-w/2+w*(i+.5)/n;s.rod('metal',(cx,-.02,.04),(cx,-.08,.06),.007,BRASS)
            if s.rng.random()<.85:garment(s,cx,-.11,.06,s.u(-.3,.3),s.pick('coat','jacket','coat'),s.jit(s.pick(cols)),w=.17)
def basket(s,x,y,z,r=.2,h=.25,col='#b08a58',mat='rug'):s.lathe(mat,x,y,z,[(0,0),(r*.8,0),(r,h*.5),(r*.95,h),(r*.88,h),(r*.9,h*.5),(0,h*.4)],col,24)
def candle(s,x,y,z,h=.28,col=BRASS):s.lathe('metal',x,y,z,[(0,0),(.045,0),(.045,.008),(.01,.02),(.008,h*.4),(.018,h*.43),(.012,h*.46)],col,16);s.cyl('ceramic',x,y,z+h*.45,.01,h*.55,'#efe7d4',10)
