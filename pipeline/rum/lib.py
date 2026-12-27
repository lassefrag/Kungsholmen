"""Core: geometry accumulator, materials, lights, camera, people skinner. Metres, Z up, +y = depth away from the viewer."""
import bpy, numpy as np, math, random, json, base64, os, re
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT='/home/claude/rooms'; TEX=ROOT+'/tex'; os.makedirs(TEX,exist_ok=True)
PPL='/home/claude/kreal/site/assets/people/'
pi=math.pi
def srgb(c):
    if isinstance(c,str): c=c.lstrip('#'); c=[int(c[i:i+2],16)/255 for i in (0,2,4)]
    c=np.asarray(c,float)[:3]; return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def T(x=0,y=0,z=0): m=np.eye(4); m[:3,3]=(x,y,z); return m
def Rz(a): m=np.eye(4); c,s=math.cos(a),math.sin(a); m[0,0]=c;m[0,1]=-s;m[1,0]=s;m[1,1]=c; return m
def Rx(a): m=np.eye(4); c,s=math.cos(a),math.sin(a); m[1,1]=c;m[1,2]=-s;m[2,1]=s;m[2,2]=c; return m
def Ry(a): m=np.eye(4); c,s=math.cos(a),math.sin(a); m[0,0]=c;m[0,2]=s;m[2,0]=-s;m[2,2]=c; return m
def Sc(x,y=None,z=None): m=np.eye(4); m[0,0]=x;m[1,1]=x if y is None else y;m[2,2]=x if z is None else z; return m
_soft={}
def softunit(n):
    """welded subdivided cube, coords -1..1"""
    if n in _soft: return _soft[n]
    idx={};V=[];F=[]
    def v(p):
        k=tuple(np.round(p,5)); 
        if k not in idx: idx[k]=len(V);V.append(p)
        return idx[k]
    for ax in range(3):
        for sg in (-1,1):
            u,w=(ax+1)%3,(ax+2)%3
            for i in range(n):
                for j in range(n):
                    q=[]
                    for a,b in ((0,0),(1,0),(1,1),(0,1)):
                        p=np.zeros(3);p[ax]=sg;p[u]=-1+2*(i+a)/n;p[w]=-1+2*(j+b)/n;q.append(v(p))
                    F.append(q if sg>0 else q[::-1])
    _soft[n]=(np.array(V),np.array(F)); return _soft[n]
_BOX_F=np.array([[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])
class Scene:
    def __init__(s,seed=0):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        s.P={};s.M=[np.eye(4)];s.rng=random.Random(seed);s.nr=np.random.default_rng(seed);s.mats={};s.lamps=[];s.emis=[];s.sc=bpy.context.scene
    # ---- transforms
    def at(s,x=0,y=0,z=0,rz=0,sc=1,m=None):
        S=s
        class C:
            def __enter__(c): 
                t=T(x,y,z)@Rz(rz)@Sc(sc); 
                if m is not None: t=t@m
                S.M.append(S.M[-1]@t)
            def __exit__(c,*a): S.M.pop()
        return C()
    def jit(s,c,h=.012,v=.08):
        """small random variation of an srgb colour"""
        import colorsys
        c=c if not isinstance(c,str) else [int(c.lstrip('#')[i:i+2],16)/255 for i in (0,2,4)]
        a,b,d=colorsys.rgb_to_hsv(*c); r=s.rng
        return colorsys.hsv_to_rgb((a+r.uniform(-h,h))%1,min(1,max(0,b*(1+r.uniform(-v,v)*1.5))),min(1,max(0,d*(1+r.uniform(-v,v)))))
    def pick(s,*a): return s.rng.choice(a[0] if len(a)==1 else a)
    def u(s,a,b): return s.rng.uniform(a,b)
    # ---- raw add
    def add(s,mat,V,F,col='#ffffff',L=None,uv=None,smooth=False,lin=False):
        V=np.asarray(V,float);F=np.asarray(F,int);M=s.M[-1];W=V@M[:3,:3].T+M[:3,3]
        n=len(V); 
        if isinstance(col,np.ndarray) and col.ndim==2: C=col
        else: C=np.tile(np.asarray(col,float) if lin else srgb(col),(n,1))
        if L is None: L=V+s.nr.uniform(-20,20,3)
        if uv is None: uv=np.zeros((n,2))
        if np.linalg.det(M[:3,:3])<0: F=F[:,::-1]
        s.P.setdefault(mat,[]).append((W,F,C,L,np.asarray(uv,float),smooth))
    # ---- primitives
    def box(s,mat,x,y,z,sx,sy,sz,col='#ffffff',b=0,rz=0,m=None):
        """centre x,y ; z = bottom ; b = chamfer"""
        h=np.array([sx,sy,sz])/2+s.nr.uniform(0,.0005,3)*(min(sx,sy,sz)>.0035) # tiny jitter avoids coplanar z-fighting
        if b<=0:
            V=np.array([[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],float)*h; Fs=[_BOX_F]
        else:
            b=min(b,h.min()*.9);V=[];ix={}
            for a in (-1,1):
                for c in (-1,1):
                    for d in (-1,1):
                        for k in range(3):
                            p=np.array([a,c,d],float)*(h-b); p[k]=[a,c,d][k]*h[k]; ix[(a,c,d,k)]=len(V);V.append(p)
            Q=[];Tt=[]
            for k in range(3):
                u,w=(k+1)%3,(k+2)%3
                for sg in (-1,1):
                    q=[]
                    for a,c in ((-1,-1),(1,-1),(1,1),(-1,1)):
                        t=[0,0,0];t[k]=sg;t[u]=a;t[w]=c;q.append(ix[(*t,k)])
                    Q.append(q if sg>0 else q[::-1])
                    for sw in (-1,1): # edge between faces u=sg and w=sw running along k... 
                        t0=[0,0,0];t0[u]=sg;t0[w]=sw;t0[k]=-1;t1=list(t0);t1[k]=1
                        q=[ix[(*t0,u)],ix[(*t1,u)],ix[(*t1,w)],ix[(*t0,w)]]
                        Q.append(q[::-1] if sg*sw>0 else q)
            for a in (-1,1):
                for c in (-1,1):
                    for d in (-1,1):
                        q=[ix[(a,c,d,k)] for k in range(3)];Tt.append(q if a*c*d>0 else q[::-1])
            V=np.array(V);Fs=[np.array(Q),np.array(Tt)]
        o=np.argsort(-h,kind='stable');L=V[:,o]+s.nr.uniform(-20,20,3)
        t=T(x,y,z+sz/2)@Rz(rz)
        if m is not None:t=t@m
        V=V@t[:3,:3].T+t[:3,3]
        for F in Fs: s.add(mat,V,F,col,L)
    def soft(s,mat,x,y,z,sx,sy,sz,r=.05,col='#ffffff',puff=0,n=6,rz=0,m=None,wr=0):
        """rounded soft box (cushions); z=bottom; puff bulges the thin axis"""
        U,F=softunit(n);h=np.array([sx,sy,sz])/2;r=min(r,h.min()*.98)
        P=U*h; 
        # concentrate vertices near edges
        P=np.sign(U)*(np.abs(U)**.6)*h
        I=np.clip(P,-(h-r),h-r);d=P-I;l=np.linalg.norm(d,axis=1);l[l==0]=1;V=I+d/l[:,None]*r
        k=int(np.argmin(h))
        if puff:
            u,w=(k+1)%3,(k+2)%3;V[:,k]*=1+puff*(1-(V[:,u]/h[u])**2)*(1-(V[:,w]/h[w])**2)-puff*.35
        if wr:
            ph=s.nr.uniform(0,6,3);V=V+wr*np.sin(V[:,[1,2,0]]*23+ph)*np.sin(V[:,[2,0,1]]*17+ph[::-1])
        L=V+s.nr.uniform(-20,20,3);t=T(x,y,z+sz/2)@Rz(rz)
        if m is not None:t=t@m
        s.add(mat,V@t[:3,:3].T+t[:3,3],F,col,L,smooth=True)
    def lathe(s,mat,x,y,z,prof,col='#ffffff',n=20,sq=(1,1),rz=0,m=None,sm=True,wob=0):
        prof=np.asarray(prof,float);k=len(prof);a=np.arange(n)*2*pi/n
        r=prof[:,0][:,None];V=np.stack([r*np.cos(a)*sq[0],r*np.sin(a)*sq[1],np.repeat(prof[:,1][:,None],n,1)],-1)
        if wob: V[...,:2]*=1+wob*np.sin(a*5+prof[:,1][:,None]*9)[...,None]
        V=V.reshape(-1,3);i,j=np.meshgrid(np.arange(k-1),np.arange(n),indexing='ij');i=i.ravel();j=j.ravel();j2=(j+1)%n
        F=np.stack([i*n+j,i*n+j2,(i+1)*n+j2,(i+1)*n+j],1)
        uv=np.stack([np.tile(np.arange(n)/n,k),np.repeat(np.linspace(0,1,k),n)],1);t=T(x,y,z)@Rz(rz)
        if m is not None:t=t@m
        s.add(mat,V@t[:3,:3].T+t[:3,3],F,col,V+s.nr.uniform(-20,20,3),uv,sm)
    def cyl(s,mat,x,y,z,r,h,col='#ffffff',n=20,r2=None,b=.0,m=None):
        r2=r if r2 is None else r2
        p=[(0,0),(r-b,0),(r,b),(r2,h-b),(r2-b,h),(0,h)] if b else [(0,0),(r,0),(r2,h),(0,h)]
        s.lathe(mat,x,y,z,p,col,n,m=m)
    def tube(s,mat,pts,r,col='#ffffff',n=8,closed=False):
        P=np.asarray(pts,float);k=len(P);r=np.broadcast_to(np.asarray(r,float),(k,))
        t=np.gradient(P,axis=0) if not closed else np.roll(P,-1,0)-np.roll(P,1,0);t/=np.linalg.norm(t,axis=1)[:,None]+1e-9
        up=np.array([0,0,1.]) if abs(t[0][2])<.9 else np.array([1.,0,0]);N=[];u=np.cross(t[0],up);u/=np.linalg.norm(u)
        for i in range(k):
            u=u-t[i]*u.dot(t[i]);u/=np.linalg.norm(u)+1e-9;N.append(u.copy())
        N=np.array(N);B=np.cross(t,N);a=np.arange(n)*2*pi/n
        V=(P[:,None]+r[:,None,None]*(np.cos(a)[None,:,None]*N[:,None]+np.sin(a)[None,:,None]*B[:,None])).reshape(-1,3)
        m=k if closed else k-1;i,j=np.meshgrid(np.arange(m),np.arange(n),indexing='ij');i=i.ravel();j=j.ravel();j2=(j+1)%n;i2=(i+1)%k
        F=np.stack([i*n+j,i*n+j2,i2*n+j2,i2*n+j],1)
        if not closed:
            V=np.vstack([V,P[0],P[-1]]);jj=np.arange(n);j2=(jj+1)%n;c0=k*n
            s.add(mat,V,F,col,smooth=True);s.add(mat,V,np.vstack([np.stack([j2,jj,np.full(n,c0)],1),np.stack([jj+(k-1)*n,j2+(k-1)*n,np.full(n,c0+1)],1)]),col)
        else: s.add(mat,V,F,col,smooth=True)
    def rod(s,mat,a,b,r,col='#ffffff',n=8): s.tube(mat,[a,b],r,col,n)
    def grid(s,mat,f,nu,nv,col='#ffffff',uvs=(1,1),colf=None):
        """f(u,v) vectorised -> (...,3)"""
        u,v=np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1),indexing='ij');u=u.ravel();v=v.ravel();V=np.stack(np.broadcast_arrays(*f(u,v)),-1).astype(float)
        i,j=np.meshgrid(np.arange(nu),np.arange(nv),indexing='ij');i=i.ravel();j=j.ravel();q=nv+1
        F=np.stack([i*q+j,(i+1)*q+j,(i+1)*q+j+1,i*q+j+1],1)
        s.add(mat,V,F,col if colf is None else colf(u,v),None,np.stack([u*uvs[0],v*uvs[1]],1),True)
    def quad(s,mat,a,b,c,d,col='#ffffff',uv=((0,0),(1,0),(1,1),(0,1))): s.add(mat,[a,b,c,d],[[0,1,2,3]],col,uv=np.array(uv,float))
    def pic(s,path,x,y,z,w,h,rz=0,mat='img',m=None):
        """image quad facing -y (towards viewer), z=bottom"""
        t=T(x,y,z)@Rz(rz)
        if m is not None:t=t@m
        V=np.array([[-w/2,0,0],[w/2,0,0],[w/2,0,h],[-w/2,0,h]])@t[:3,:3].T+t[:3,3]
        s.add(mat+':'+path,V,[[0,1,2,3]],uv=[[0,0],[1,0],[1,1],[0,1]])
    def inst(s,mat,V,F,Ms,cols,smooth=False,uv=None):
        """many copies of a small mesh. Ms (N,4,4), cols (N,3) linear or list of srgb"""
        Ms=np.asarray(Ms,float);N=len(Ms)
        if N==0:return
        V=np.asarray(V,float);F=np.asarray(F,int);k=len(V);W=np.einsum('nij,kj->nki',Ms[:,:3,:3],V)+Ms[:,None,:3,3]
        C=cols if isinstance(cols,np.ndarray) else np.array([srgb(c) for c in cols]);C=np.repeat(C,k,0)
        FF=(F[None]+(np.arange(N)*k)[:,None,None]).reshape(-1,F.shape[1])
        s.add(mat,W.reshape(-1,3),FF,C,L=np.tile(V,(N,1))+np.repeat(s.nr.uniform(-9,9,(N,3)),k,0),uv=None if uv is None else np.tile(uv,(N,1)),smooth=smooth)
    # ---- flush to blender
    def flush(s):
        for mn,parts in s.P.items():
            nv=0;Vs=[];Cs=[];Ls=[];Us=[];li=[];ls=[];sm=[];st=0
            for V,F,C,L,U,smooth in parts:
                Vs.append(V);Cs.append(C);Ls.append(L);Us.append(U);k=F.shape[1];li.append((F+nv).ravel());ls.append(st+np.arange(len(F))*k);st+=F.size;sm.append(np.full(len(F),smooth));nv+=len(V)
            V=np.vstack(Vs);li=np.concatenate(li);ls=np.concatenate(ls);sm=np.concatenate(sm)
            me=bpy.data.meshes.new(mn[:40]);me.vertices.add(len(V));me.vertices.foreach_set('co',V.astype('f').ravel());me.loops.add(len(li));me.loops.foreach_set('vertex_index',li.astype('i'));me.polygons.add(len(ls));me.polygons.foreach_set('loop_start',ls.astype('i'))
            me.update(calc_edges=True)
            a=me.attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.hstack([np.vstack(Cs),np.ones((len(V),1))]).astype('f').ravel())
            a=me.attributes.new('loc','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',np.vstack(Ls).astype('f').ravel())
            a=me.attributes.new('uvp','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',np.hstack([np.vstack(Us),np.zeros((len(V),1))]).astype('f').ravel())
            me.polygons.foreach_set('use_smooth',sm.astype(bool))
            if sm.any(): me.set_sharp_from_angle(angle=math.radians(38 if not mn.startswith(('ppl','leaf')) else 80))
            o=bpy.data.objects.new(mn[:40],me);me.materials.append(s.material(mn));s.sc.collection.objects.link(o)
            if mn.startswith('bulb'): o.visible_shadow=False
        s.P={}
    # ---- materials
    def material(s,mn):
        if mn in s.mats:return s.mats[mn]
        m=bpy.data.materials.new(mn[:50]);s.mats[mn]=m;m.use_nodes=True;nt=m.node_tree;N=nt.nodes;K=nt.links;N.clear();out=N.new('ShaderNodeOutputMaterial')
        def nd(t,**k):
            q=N.new(t)
            for a,b in k.items():
                if a.startswith('_'): setattr(q,a[1:],b)
                else:
                    q.inputs[int(a[1:]) if a[0]=='i' and a[1:].isdigit() else a.replace('0',' ')].default_value=b
            return q
        def attr(n): q=N.new('ShaderNodeAttribute');q.attribute_name=n;return q
        col=attr('Col').outputs['Color'];loc=attr('loc').outputs['Vector'];uvp=attr('uvp').outputs['Vector']
        def noise(scale,detail=3,rough=.6,vec=None,map=None):
            v=vec or loc
            if map: q=nd('ShaderNodeMapping');q.inputs['Scale'].default_value=map;K.new(v,q.inputs[0]);v=q.outputs[0]
            q=nd('ShaderNodeTexNoise',Scale=scale,Detail=detail,Roughness=rough);K.new(v,q.inputs['Vector']);return q.outputs['Fac']
        def ramp(f,a,b,lo,hi): q=nd('ShaderNodeMapRange',i1=a,i2=b,i3=lo,i4=hi);K.new(f,q.inputs[0]);return q.outputs[0]
        def mul(c,f): 
            q=N.new('ShaderNodeVectorMath');q.operation='SCALE';K.new(c,q.inputs[0]);K.new(f,q.inputs['Scale']);return q.outputs[0]
        def bump(h,st,d=.002): q=nd('ShaderNodeBump',Strength=st,Distance=d);K.new(h,q.inputs['Height']);return q.outputs[0]
        def pr(c,rough=.5,metal=0,spec=.5,nrm=None,**k):
            q=N.new('ShaderNodeBsdfPrincipled');K.new(c,q.inputs['Base Color'])
            if isinstance(rough,(int,float)): q.inputs['Roughness'].default_value=rough
            else: K.new(rough,q.inputs['Roughness'])
            q.inputs['Metallic'].default_value=metal;q.inputs['Specular IOR Level'].default_value=spec
            if nrm: K.new(nrm,q.inputs['Normal'])
            for a,b in k.items(): q.inputs[a.replace('_',' ')].default_value=b
            K.new(q.outputs[0],out.inputs[0]);return q
        def img(path,vec=uvp,ext='REPEAT',cs=None):
            q=N.new('ShaderNodeTexImage');q.image=bpy.data.images.load(path,check_existing=True);q.extension=ext;K.new(vec,q.inputs[0])
            if cs:q.image.colorspace_settings.name=cs
            return q
        kind=mn.split(':')[0].split('_')[0]
        if kind=='wood':
            g=noise(6,5,.65,map=(1.2,16,16));w=noise(1.5,2,.5,map=(.5,3,3));f=ramp(g,.25,.75,.68,1.2);f2=ramp(w,.3,.7,.85,1.12);pr(mul(mul(col,f),f2),ramp(g,.3,.7,.55,.36),nrm=bump(g,.12))
        elif kind=='floor': # glossy varnished planks
            g=noise(5,5,.65,map=(1.2,14,14));pr(mul(col,ramp(g,.25,.75,.74,1.18)),ramp(noise(3),.3,.7,.3,.42),nrm=bump(g,.06))
        elif kind=='paint': # walls, painted wood
            pr(mul(col,ramp(noise(1.2,4),.3,.7,.95,1.04)),.62,spec=.35,nrm=bump(noise(60,2),.06))
        elif kind=='gloss': pr(col,.28)
        elif kind=='lacq': pr(mul(col,ramp(noise(2),.3,.7,.96,1.03)),.38)
        elif kind=='matte': pr(mul(col,ramp(noise(9),.3,.7,.93,1.05)),.8,spec=.25)
        elif kind=='fabric':
            w=noise(420,1);n=noise(14,3);pr(mul(mul(col,ramp(w,.3,.7,.78,1.18)),ramp(n,.3,.7,.9,1.08)),.95,spec=.15,nrm=bump(noise(7,3),.35,.02),Sheen_Weight=.25,Sheen_Roughness=.5)
        elif kind=='rug': pr(mul(col,ramp(noise(160,2),.3,.7,.6,1.25)),1,spec=0,nrm=bump(noise(120,2),.7,.01))
        elif kind=='leather': pr(mul(col,ramp(noise(7,4),.3,.7,.75,1.15)),.42,nrm=bump(noise(90,3),.25))
        elif kind=='metal': pr(col,ramp(noise(8),.3,.7,.2,.34),1)
        elif kind=='brushed': pr(col,ramp(noise(9,3,map=(1,30,30)),.3,.7,.28,.45),1)
        elif kind=='ceramic': pr(col,.12)
        elif kind=='marble': pr(mul(col,ramp(noise(3,6,.7),.42,.52,.72,1.04)),.15)
        elif kind=='stone': pr(mul(col,ramp(noise(25,5,.7),.3,.7,.8,1.12)),.45,nrm=bump(noise(40,4),.1))
        elif kind=='tile': pr(mul(col,ramp(noise(2),.3,.7,.95,1.04)),.16)
        elif kind=='terra': pr(mul(col,ramp(noise(12,4),.3,.7,.8,1.12)),.85,nrm=bump(noise(50),.2))
        elif kind=='brick':
            q=nd('ShaderNodeTexBrick',Scale=1.0);q.inputs['Brick Width'].default_value=.25;q.inputs['Row Height'].default_value=.075;q.inputs['Mortar Size'].default_value=.006;q.inputs['Mortar Smooth'].default_value=.3;q.inputs['Bias'].default_value=-.2
            q.inputs['Color1'].default_value=(1,1,1,1);q.inputs['Color2'].default_value=(.55,.5,.5,1);q.inputs['Mortar'].default_value=(1.7,1.8,1.9,1);K.new(uvp,q.inputs[0])
            x=N.new('ShaderNodeVectorMath');x.operation='MULTIPLY';K.new(col,x.inputs[0]);K.new(q.outputs[0],x.inputs[1]);pr(mul(x.outputs[0],ramp(noise(18,4),.3,.7,.75,1.2)),.85,nrm=bump(q.outputs[1],-.6,.01))
        elif kind=='skin': pr(col,.55)
        elif kind in('leaf','petal'):
            c=mul(col,ramp(noise(14 if kind=='leaf' else 30,2),.3,.7,.75,1.2));q=pr(c,.42 if kind=='leaf' else .7,spec=.4 if kind=='leaf' else .15);t=N.new('ShaderNodeBsdfTranslucent');K.new(c,t.inputs[0]);x=nd('ShaderNodeMixShader',Fac=.3);K.new(q.outputs[0],x.inputs[1]);K.new(t.outputs[0],x.inputs[2]);K.new(x.outputs[0],out.inputs[0])
        elif kind in('cloth','sheer','shade','paper'): # translucent textile; optional image pattern
            c=col
            if ':' in mn: c=img(mn.split(':',1)[1]).outputs[0]
            if kind!='paper': c=mul(c,ramp(noise(300,1),.3,.7,.88,1.1))
            q=pr(c,.95,spec=.1);t=N.new('ShaderNodeBsdfTranslucent');K.new(c,t.inputs[0]);x=nd('ShaderNodeMixShader',Fac={'cloth':.25,'sheer':.4,'shade':.55,'paper':.35}[kind]);K.new(q.outputs[0],x.inputs[1]);K.new(t.outputs[0],x.inputs[2]);o=x.outputs[0]
            if kind=='sheer':
                tr=N.new('ShaderNodeBsdfTransparent');lw=nd('ShaderNodeLayerWeight',Blend=.35);x2=N.new('ShaderNodeMixShader');K.new(ramp(lw.outputs[1],0,1,.52,1),x2.inputs[0]);K.new(tr.outputs[0],x2.inputs[1]);K.new(o,x2.inputs[2]);o=x2.outputs[0]
            K.new(o,out.inputs[0])
        elif kind in('glass','bottle'):
            tr=N.new('ShaderNodeBsdfTransparent');gl=nd('ShaderNodeBsdfGlossy',Roughness=.04);fr=nd('ShaderNodeFresnel',IOR=1.45);x=N.new('ShaderNodeMixShader')
            if kind=='bottle':
                K.new(col,tr.inputs[0]);d=N.new('ShaderNodeBsdfPrincipled');K.new(col,d.inputs[0]);d.inputs['Roughness'].default_value=.1;x0=nd('ShaderNodeMixShader',Fac=.62);K.new(tr.outputs[0],x0.inputs[1]);K.new(d.outputs[0],x0.inputs[2]);K.new(x0.outputs[0],x.inputs[1])
            else: tr.inputs[0].default_value=(.95,.98,.97,1);K.new(tr.outputs[0],x.inputs[1])
            ge=N.new('ShaderNodeNewGeometry');mm=N.new('ShaderNodeMath');mm.operation='MULTIPLY';iv=N.new('ShaderNodeMath');iv.operation='SUBTRACT';iv.inputs[0].default_value=1;K.new(ge.outputs['Backfacing'],iv.inputs[1]);K.new(fr.outputs[0],mm.inputs[0]);K.new(iv.outputs[0],mm.inputs[1]);K.new(mm.outputs[0],x.inputs[0]);K.new(gl.outputs[0],x.inputs[2]);K.new(x.outputs[0],out.inputs[0])
        elif kind=='mirror': pr(col,.02,1)
        elif kind=='bulb': # bulb_<strength>_<group>
            p=mn.split('_');e=pr(col,.35);K.new(col,e.inputs['Emission Color']);ei=e.inputs['Emission Strength'];ei.default_value=float(p[1]);s.emis.append((ei,float(p[1]),p[2] if len(p)>2 else 'a'))
        elif kind in('img','back'): pr(img(mn.split(':',1)[1],ext='EXTEND').outputs[0],.6,spec=.2)
        elif kind=='imgx': pr(img(mn.split(':',1)[1]).outputs[0],.75,spec=.2) # repeating (wallpaper)
        elif kind.startswith('screen'):
            g=mn.split(':');i=img(g[2],ext='EXTEND');q=pr(i.outputs[0],.15);K.new(i.outputs[0],q.inputs['Emission Color']);q.inputs['Emission Strength'].default_value=float(g[1]);s.emis.append((q.inputs['Emission Strength'],float(g[1]),'screen'))
        elif kind=='ppl': # ppl:color:normal or ppl:opacity
            g=mn.split(':');i=img(g[1])
            q=pr(i.outputs[0],float(g[3]) if len(g)>3 else .8,spec=.25)
            if len(g)>2 and g[2]: n=N.new('ShaderNodeNormalMap');n.uv_map='';b=img(g[2],cs='Non-Color')
            if g[1].endswith('_opacity.png'):
                q.inputs['Roughness'].default_value=.6;x=N.new('ShaderNodeMixShader');tr=N.new('ShaderNodeBsdfTransparent');K.new(ramp(i.outputs[1],.3,.45,0,1),x.inputs[0]);K.new(tr.outputs[0],x.inputs[1]);K.new(q.outputs[0],x.inputs[2]);K.new(x.outputs[0],out.inputs[0])
        else: raise Exception('mat '+mn)
        return m
    # ---- lights ('g' group: day / eve / both)
    def light(s,kind,x,y,z,power,col=(1,1,1),size=.2,size2=None,rot=(0,0,0),g='a',spread=None,cam=False,target=None,spot=None):
        d=bpy.data.lights.new('l',kind);d.energy=power;d.color=col
        if kind=='AREA':
            d.size=size
            if size2: d.shape='RECTANGLE';d.size_y=size2
            if spread:d.spread=spread
        elif kind=='SUN': d.angle=size
        else: d.shadow_soft_size=size
        if kind=='SPOT': d.spot_size=spot or 1.2;d.spot_blend=.6
        o=bpy.data.objects.new('l',d);M=s.M[-1];p=M[:3,:3]@np.array([x,y,z])+M[:3,3];o.location=p;o.rotation_euler=rot
        if target is not None:
            from mathutils import Vector
            o.rotation_euler=(Vector(target)-Vector(p)).to_track_quat('-Z','Y').to_euler()
        o.visible_camera=cam;s.sc.collection.objects.link(o);s.lamps.append((d,power,g));return o
    def mode(s,on,off=(),k=None):
        """switch light groups: groups in off go dark"""
        for d,p,g in s.lamps: d.energy=0 if g in off else p*(k or {}).get(g,1)
        for i,p,g in s.emis: i.default_value=0 if g in off else p*(k or {}).get(g,1)
    # ---- render setup
    def setup(s,w,h,spp,alpha=False,exposure=0,look='AgX - Medium High Contrast',bounces=5):
        r=s.sc.render;r.engine='CYCLES';c=s.sc.cycles;c.device='CPU';c.samples=spp;c.use_adaptive_sampling=True;c.adaptive_threshold=.025;c.adaptive_min_samples=max(12,spp//4)
        r.threads_mode='FIXED';r.threads=1;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.denoising_input_passes='RGB_ALBEDO_NORMAL';c.denoising_prefilter='ACCURATE'
        c.max_bounces=bounces;c.diffuse_bounces=4;c.glossy_bounces=3;c.transmission_bounces=4;c.transparent_max_bounces=16;c.caustics_reflective=False;c.caustics_refractive=False;c.sample_clamp_indirect=4;c.sample_clamp_direct=0;c.blur_glossy=1
        r.resolution_x=w;r.resolution_y=h;r.resolution_percentage=100;r.film_transparent=alpha;r.image_settings.file_format='PNG';r.image_settings.color_mode='RGBA' if alpha else 'RGB'
        r.use_persistent_data=False;v=s.sc.view_settings;v.view_transform='AgX'
        try:v.look=look
        except Exception as e:print('look',e)
        v.exposure=exposure
    def world(s,col=(.75,.85,1),k=.4):
        w=bpy.data.worlds.new('w');s.sc.world=w;w.use_nodes=True;b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
        o=w.node_tree.nodes.get('World Output') or w.node_tree.nodes.new('ShaderNodeOutputWorld');w.node_tree.links.new(b.outputs[0],o.inputs[0]);b.inputs[0].default_value=(*col,1);b.inputs[1].default_value=k;s.bg=b
    def cam_persp(s,W,H,dist):
        c=bpy.data.cameras.new('c');c.type='PERSP';c.sensor_fit='HORIZONTAL';c.sensor_width=36;c.lens=36*dist/W;c.clip_start=.1;o=bpy.data.objects.new('c',c);o.location=(0,-dist,H/2);o.rotation_euler=(pi/2,0,0);s.sc.collection.objects.link(o);s.sc.camera=o
    def cam_ortho(s,W,H):
        c=bpy.data.cameras.new('c');c.type='ORTHO';c.sensor_fit='HORIZONTAL';c.ortho_scale=W;o=bpy.data.objects.new('c',c);o.location=(0,-8,H/2);o.rotation_euler=(pi/2,0,0);s.sc.collection.objects.link(o);s.sc.camera=o
    def render(s,path): s.sc.render.filepath=path;bpy.ops.render.render(write_still=True)
    # ---- people
    def person(s,name,x,y,z=0,rz=0,clip='idle',t=.3,sc=1,aims=None,mann=None,hair=True,tint=None,face=True):
        """rz=0 looks at the viewer (-y). aims: list of (bone,child,(dx,dy,dz)) in blender local axes."""
        P=pose(name,clip,t,aims);V=P['V']@np.array([[1,0,0],[0,0,1],[0,-1,0]]);t_=T(x,y,z)@Rz(rz)@Sc(sc);V=V@t_[:3,:3].T+t_[:3,3]
        uv=P['uv'];s.hand={k:(t_@np.append(m[:3,3]@np.array([[1,0,0],[0,0,1],[0,-1,0]]),1))[:3] for k,m in P['hand'].items()}
        body=PPL+name+'_body_color.jpg';head=PPL+name+'_head_color.jpg'
        if mann or tint: body=body_variant(name,mann is not None,tint,mann or '#ecebe7')
        for k,I in enumerate(P['idx']):
            if len(I)==0:continue
            used,inv=np.unique(I,return_inverse=True);F=inv.reshape(-1,3)
            if mann:
                if k==2:continue
                m='lacq' if k==1 else f'ppl:{body}::.8'; c=mann if k==1 else '#ffffff'
            else:
                if k==2 and not hair:continue
                m=f'ppl:{[body,head,PPL+name+"_opacity.png"][k]}::{[.85,.6,.6][k]}';c='#ffffff'
            s.add(m,V[used],F,c,uv=uv[used],smooth=True)
def upper_mask(name):
    """uv mask of the triangles that follow spine/arm bones, so a tint only recolours the upper garment"""
    V,uv,si,sw,I,B=_pc[name];up={i for i,b in enumerate(B) if re.search('Spine|Clav|Arm|Forearm|Neck',b['n'])};im=Image.new('L',(512,512),0);d=ImageDraw.Draw(im);dom=si[np.arange(len(si)),sw.argmax(1)]
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    tr=I[0].reshape(-1,3);_,key=np.unique(np.round(uv,3),axis=0,return_inverse=True);key=key.ravel();a=key[tr];n=key.max()+1
    _,cc=connected_components(coo_matrix((np.ones(len(a)*2),(np.r_[a[:,0],a[:,1]],np.r_[a[:,1],a[:,2]])),shape=(n,n)),directed=False);c=cc[a[:,0]];u=np.isin(dom[tr],list(up)).mean(1);tot=np.bincount(c);sc=np.bincount(c,u)/np.maximum(tot,1)
    for t,q in zip(tr,c):
        if sc[q]>.5:d.polygon([(uv[k][0]%1*512,(1-uv[k][1]%1)*512) for k in t],fill=255)
    return np.asarray(im.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1)))/255.
def body_variant(name,mann,tint,sk='#ecebe7'):
    p=f'{TEX}/{name}_{"m2"+sk[1:] if mann else "p2"}_{(tint or "x").strip("#")}.png'
    if os.path.exists(p):return p
    im=Image.open(PPL+name+'_body_color.jpg').convert('RGB').resize((512,512),Image.LANCZOS);a=np.asarray(im).astype(float)/255
    hsv=np.asarray(im.convert('HSV')).astype(float)/255;h,sa,v=hsv[...,0],hsv[...,1],hsv[...,2]
    skin=((h<.095)|(h>.97))&(sa>.2)&(sa<.62)&(v>.62)
    skin=np.asarray(Image.fromarray((skin*255).astype('uint8')).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1)))/255.
    if name in('Female_Adult_05','Female_Adult_01'): skin=skin*0
    if tint:
        c=np.array([int(tint.lstrip('#')[i:i+2],16)/255 for i in(0,2,4)]);l=a.mean(-1,keepdims=True);m=np.median(l[(l[...,0]>.08)]);b=np.clip(c*(l/m)**.8,0,1);k=.88*(1-skin[...,None])*upper_mask(name)[...,None];dark=(l<.12);a=np.where(dark,a,a*(1-k)+b*k)
    if mann: g=np.array([int(sk[1:][i:i+2],16)/255 for i in(0,2,4)])*(.75+.35*a.mean(-1,keepdims=True));a=a*(1-skin[...,None])+g*skin[...,None]
    Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save(p);return p
_pc={};_clips=None
def qm(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def _rb(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a.dot(b);K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c+1e-9)
def pose(name,clip,t,aims=None):
    global _clips
    if _clips is None:_clips=json.load(open(PPL+'clips.json'))
    if name not in _pc:
        j=json.load(open(PPL+name+'.json'));b=base64.b64decode(j['bin']);n=j['nv'];o=0;V=np.frombuffer(b,'f4',n*3).reshape(-1,3).astype(float);o=n*16;uv=np.frombuffer(b,'f4',n*2,o).reshape(-1,2).astype(float);o+=n*8;si=np.frombuffer(b,'u1',n*4,o).reshape(-1,4);o+=n*4;sw=np.frombuffer(b,'u1',n*4,o).reshape(-1,4)/255.;o+=n*4;I=[]
        for c in j['idx']:I.append(np.frombuffer(b,'<u2',c,o).astype(int));o+=c*2
        _pc[name]=(V,uv,si,sw,I,j['bones'])
    V,uv,si,sw,I,B=_pc[name];nb=len(B)
    def world(R,Tt):
        W=[None]*nb
        def g(i):
            if W[i] is None:
                L=np.eye(4);L[:3,:3]=R[i];L[:3,3]=Tt[i];W[i]=L if B[i]['p']<0 else g(B[i]['p'])@L
            return W[i]
        return np.array([g(i) for i in range(nb)])
    R0=[qm(b['q']) for b in B];T0=[np.array(b['t']) for b in B];W0=world(R0,T0)
    ck=('f_' if name[0]=='F' else 'm_')+clip;c=_clips['clips'][ck];q=np.frombuffer(base64.b64decode(c['q']),'<i2').reshape(c['f'],-1,4)/32767.;f=int(t*(c['f']-1));names=_clips['bones'];R=list(R0);Tt=list(T0)
    for i,b in enumerate(B):
        if b['n'] in names: x=q[f][names.index(b['n'])];R[i]=qm(x/np.linalg.norm(x))
        if b['n']=='Bip01_Pelvis':Tt[i]=np.array(c['r'][f*3:f*3+3]);Tt[i][0]=0;Tt[i][2]=0
    W=world(R,Tt);ix={b['n']:i for i,b in enumerate(B)}
    for a,b,d in aims or []:
        i,k=ix['Bip01_'+a],ix['Bip01_'+b];d=np.array([d[0],d[2],-d[1]],float);cur=W[k][:3,3]-W[i][:3,3];Q=_rb(cur,d)@W[i][:3,:3];p=B[i]['p'];R[i]=W[p][:3,:3].T@Q;W=world(R,Tt)
    S=W@np.linalg.inv(W0);H=np.hstack([V,np.ones((len(V),1))]);out=np.zeros_like(V)
    for k in range(4): out+=sw[:,k,None]*np.einsum('nij,nj->ni',S[si[:,k]],H)[:,:3]
    return {'V':out,'uv':uv,'idx':I,'hand':{k:W[ix[f'Bip01_{k}_Hand']] for k in 'LR'}}
