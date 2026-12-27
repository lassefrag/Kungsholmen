"""Walk-in rooms: Scene subclass that remembers natural unwraps, culls what the player never sees, packs one atlas per room, bakes light and exports."""
import sys;sys.path.insert(0,'/home/claude/rooms')
import lib
from lib import *
import props as P, art, base64, time, ctypes
from props import *
OUT=ROOT+'/walk';os.makedirs(OUT,exist_ok=True)
_l0=P._leaf;P._leaf=lambda kind='oval',n=5,bend=.25,fold=.15:_l0(kind,min(n,3),bend,fold)
def _m2(n=0):
    a=np.linspace(-pi*.93,pi*.93,27);V=[(0,.18,0)]
    for i,q in enumerate(a):
        r=.62*(1-.18*abs(q)/pi)*(1+.12*math.cos(q))*(.55 if i%4==2 and .5<abs(q)<2.5 else 1);V.append((math.sin(q)*r,.18+math.cos(q)*r*(1.15 if abs(q)<1.6 else .5),-.24*r*r))
    return np.array(V),np.array([[0,i+2,i+1] for i in range(26)])
P._mon=_m2
class Walk(Scene):
    def __init__(s,seed=0):super().__init__(seed);s.R=[];s.grp='room';s.dw=1.0;s.sh=None;s.lod=.62;s.hi=False
    def density(s,k):
        S=s
        class C:
            def __enter__(c):c.o=S.dw;S.dw*=k
            def __exit__(c,*a):S.dw=c.o
        return C()
    def group(s,g):
        S=s
        class C:
            def __enter__(c):c.o=S.grp;S.grp=g
            def __exit__(c,*a):S.grp=c.o
        return C()
    def share(s,k):
        """parts emitted inside reuse the texels of the first block with the same key (same order, same topology)"""
        S=s
        class C:
            def __enter__(c):c.o=S.sh;S.sh=[k,0]
            def __exit__(c,*a):S.sh=c.o
        return C()
    def add(s,mat,V,F,col='#ffffff',L=None,uv=None,smooth=False,lin=False,cuv=None,cid=None,key=None):
        n0=len(s.P.get(mat,[]));super().add(mat,V,F,col,L,uv,smooth,lin);W,F,C,L,U,sm=s.P[mat][n0]
        if len(F)==0:s.P[mat].pop();return
        if cuv is None:cuv,cid=planar(W,F)
        if key is None and s.sh:key=(s.sh[0],s.sh[1]);s.sh[1]+=1
        g='glass' if mat=='glass' else s.grp
        s.R.append(dict(mat=mat,W=W,F=F,C=C,L=L,U=U,sm=sm,cuv=cuv,cid=cid,key=key,g=g,dw=s.dw));s.P={}
    def box(s,mat,x,y,z,sx,sy,sz,col='#ffffff',b=0,rz=0,m=None):
        super().box(mat,x,y,z,sx,sy,sz,col,0 if b<.012 or min(sx,sy,sz)<.05 else b,rz,m)
    def soft(s,mat,x,y,z,sx,sy,sz,r=.05,col='#ffffff',puff=0,n=6,rz=0,m=None,wr=0):
        big=max(sx,sy,sz);n=(1 if big<.03 else 2 if big<.16 else 3 if big<.45 else 4 if big<1 else 5)+(s.hi and big>.05)
        if n==1:return s.box(mat,x,y,z,sx,sy,sz,col,0,rz,m)
        super().soft(mat,x,y,z,sx,sy,sz,r,col,puff,n,rz,m,0)
    def lathe(s,mat,x,y,z,prof,col='#ffffff',n=20,sq=(1,1),rz=0,m=None,sm=True,wob=0):
        prof=np.asarray(prof,float);R=prof[:,0].max();n=int(np.clip(round(n*s.lod*(.75 if R<.05 else 1)),5,36));n=min(n,5 if R<.012 else (13 if s.hi else 8) if R<.06 else (18 if s.hi else 14) if R<.2 else 34)
        if len(prof)>9:
            k=[0]
            for i in range(1,len(prof)-1):
                a=prof[i]-prof[k[-1]];b=prof[i+1]-prof[i];sn=abs(a[0]*b[1]-a[1]*b[0])/(np.linalg.norm(a)*np.linalg.norm(b)+1e-12)
                if sn>.3 or np.linalg.norm(a)>.35*np.ptp(prof[:,1]):k.append(i)
            prof=prof[k+[len(prof)-1]]
        k=len(prof);a=np.arange(n)*2*pi/n-pi/2+pi/n;r=prof[:,0][:,None];V=np.stack([r*np.cos(a)*sq[0],r*np.sin(a)*sq[1],np.repeat(prof[:,1][:,None],n,1)],-1).reshape(-1,3)
        t=T(x,y,z)@Rz(rz)
        if m is not None:t=t@m
        fs=np.linalg.norm((s.M[-1]@t)[:3,0]);d=np.diff(prof,axis=0);ln=np.hypot(d[:,0],d[:,1]);flat=(np.abs(d[:,0])>1.3*np.abs(d[:,1]));cid=[];cuv=[];F=[];c=-1;pv=None;cum=np.r_[0,np.cumsum(ln)]
        for i in range(k-1):
            if ln[i]<1e-6:continue
            kd=(bool(flat[i]),d[i,0]>0) if flat[i] else (False,)
            if kd!=pv:c+=1;pv=kd
            for j in range(n):
                q=[i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j];F.append(q);cid.append(c)
                if flat[i]:cuv.append(V[q][:,:2]*fs)
                else:w=2*pi*R/n;cuv.append(np.array([[j*w,cum[i]],[(j+1)*w,cum[i]],[(j+1)*w,cum[i+1]],[j*w,cum[i+1]]])*fs)
        uv=np.stack([np.tile(np.arange(n)/n,k),np.repeat(np.linspace(0,1,k),n)],1)
        s.add(mat,V@t[:3,:3].T+t[:3,3],np.array(F),col,V+s.nr.uniform(-20,20,3),uv,sm,cuv=np.array(cuv),cid=np.array(cid))
    def tube(s,mat,pts,r,col='#ffffff',n=8,closed=False):
        Q=np.asarray(pts,float);r=np.broadcast_to(np.asarray(r,float),(len(Q),)).copy();R=r.max();mx=5 if R<.008 else 7
        if len(Q)>mx+(9 if closed else 0):
            ix=np.unique(np.linspace(0,len(Q)-(1 if not closed else len(Q)/(mx+9)),mx+(9 if closed else 0)).round().astype(int));Q=Q[ix];r=r[ix]
        n=3 if R<.006 else 4 if R<.012 else 5 if R<.02 else 6 if R<.05 else 10;k=len(Q)
        t=np.gradient(Q,axis=0) if not closed else np.roll(Q,-1,0)-np.roll(Q,1,0);t/=np.linalg.norm(t,axis=1)[:,None]+1e-9
        up=np.array([0,0,1.]) if abs(t[0][2])<.9 else np.array([1.,0,0]);u=np.cross(t[0],up);u/=np.linalg.norm(u);N=[]
        for i in range(k):u=u-t[i]*u.dot(t[i]);u/=np.linalg.norm(u)+1e-9;N.append(u.copy())
        N=np.array(N);B=np.cross(t,N);a=np.arange(n)*2*pi/n;V=(Q[:,None]+r[:,None,None]*(np.cos(a)[None,:,None]*N[:,None]+np.sin(a)[None,:,None]*B[:,None])).reshape(-1,3)
        fs=np.linalg.norm(s.M[-1][:3,0]);ln=np.linalg.norm(np.diff(np.vstack([Q,Q[:1]]) if closed else Q,axis=0),axis=1);cum=np.r_[0,np.cumsum(ln)];F=[];cuv=[];w=2*pi*R/n
        for i in range(k if closed else k-1):
            for j in range(n):F.append([i*n+j,i*n+(j+1)%n,(i+1)%k*n+(j+1)%n,(i+1)%k*n+j]);cuv.append(np.array([[j*w,cum[i]],[(j+1)*w,cum[i]],[(j+1)*w,cum[i+1]],[j*w,cum[i+1]]])*fs)
        cid=[0]*len(F);s.add(mat,V,np.array(F),col,smooth=True,cuv=np.array(cuv),cid=np.array(cid))
        if not closed and R>.018:
            for i,o in((0,-1),(k-1,1)):
                c=np.vstack([V[i*n:(i+1)*n],Q[i]]);s.add(mat,c,[[j,(j+1)%n,n] if o>0 else [(j+1)%n,j,n] for j in range(n)],col)
    def pic(s,path,x,y,z,w,h,rz=0,mat='img',m=None):
        o=s.dw;s.dw=max(o,1.5);super().pic(path,x,y,z,w,h,rz,mat,m);s.dw=o
    def grid(s,mat,f,nu,nv,col='#ffffff',uvs=(1,1),colf=None):
        nu=max(1,int(nu*(.5 if nu>24 else .8)));nv=max(1,int(nv*(.4 if nv>10 else .7)));u,v=np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1),indexing='ij');u=u.ravel();v=v.ravel();V=np.stack(np.broadcast_arrays(*f(u,v)),-1).astype(float)
        i,j=np.meshgrid(np.arange(nu),np.arange(nv),indexing='ij');i=i.ravel();j=j.ravel();q=nv+1;F=np.stack([i*q+j,(i+1)*q+j,(i+1)*q+j+1,i*q+j+1],1);G=V.reshape(nu+1,nv+1,3);fs=np.linalg.norm(s.M[-1][:3,0])
        lu=np.linalg.norm(np.diff(G,axis=0),axis=2).sum(0).mean()*fs;lv=np.linalg.norm(np.diff(G,axis=1),axis=2).sum(1).mean()*fs;c=np.stack([u*lu,v*lv],1)
        s.add(mat,V,F,col,None,np.stack([u*uvs[0],v*uvs[1]],1),True,cuv=c[F],cid=np.zeros(len(F),int))
    def inst(s,mat,V,F,Ms,cols,smooth=False,uv=None):
        Ms=np.asarray(Ms,float);N=len(Ms)
        if not N:return
        V=np.asarray(V,float);F=np.asarray(F,int);C=cols if isinstance(cols,np.ndarray) else np.array([srgb(c) for c in cols]);sz=np.linalg.norm(Ms[:,:3,1],axis=1).mean()*np.linalg.norm(s.M[-1][:3,0]);u=max(1,N if sz>.2 else N//2 if sz>.09 else min(N,24));closed=np.ptp(V[:,2])>.9 and np.ptp(V[:,0])>.9
        kk=s.nr.integers(1<<40);cu,ci=(None,None) if closed else ((V[:,:2])[F]*1.0,np.zeros(len(F),int));sv=s.sh;s.sh=None
        for i in range(N):
            m=Ms[i];W=V@m[:3,:3].T+m[:3,3];c=None if cu is None else cu*[np.linalg.norm(m[:3,0]),np.linalg.norm(m[:3,1])]*np.linalg.norm(s.M[-1][:3,0])
            s.add(mat,W,F,np.repeat(C[i%u][None],len(V),0),V+i%u,uv,smooth,cuv=c,cid=ci,key=(kk,i%u) if sv is None else (sv[0],kk*0+sv[1]+i%u))
        if sv is not None:sv[1]+=u;s.sh=sv
def planar(W,F):
    """charts by dominant normal axis; quads keep exact lengths"""
    X=W[F];N=np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]);N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
    if len(F)<=6 and F.shape[1]==4:
        a=np.linalg.norm(X[:,1]-X[:,0],axis=1);b=np.linalg.norm(X[:,3]-X[:,0],axis=1);z=np.zeros_like(a);return np.stack([np.stack([z,z],1),np.stack([a,z],1),np.stack([a,b],1),np.stack([z,b],1)],1),np.arange(len(F))
    ax=np.abs(N).argmax(1);sg=N[np.arange(len(F)),ax]>0;cid=ax*2+sg;cuv=np.zeros((len(F),F.shape[1],2))
    for k in range(3):
        m=ax==k;o=[i for i in range(3) if i!=k];cuv[m]=X[m][:,:,o]
    return cuv,cid
# ---------------------------------------------------------------- atlas
def pack(S,A=4096,target=.985,floorw=None):
    """charts: (part, faces, bbox). finds the largest px/m that fits"""
    ch=[];first={}
    for pi_,p in enumerate(S.R):
        if p['g']=='glass' or p.get('drop'):continue
        if p['key'] is not None:
            if p['key'] in first and len(S.R[first[p['key']]]['F'])==len(p['F']):p['src']=first[p['key']];continue
            first.setdefault(p['key'],pi_)
    # faces needed = union over sharers
    for i,p in enumerate(S.R):
        if 'src' in p:q=S.R[p['src']];q['need']=q.get('need',q['vis'].copy())|p['vis']
    for i,p in enumerate(S.R):
        if p['g']=='glass' or 'src' in p:continue
        n=p.get('need',p['vis'])
        for c in np.unique(p['cid'][n]):
            f=np.where((p['cid']==c)&n)[0];u=p['cuv'][f].reshape(-1,2);lo=u.min(0);sz=u.max(0)-lo;ch.append([i,f,lo,sz[0],sz[1],p['dw']])
    wh=np.array([[c[3],c[4]] for c in ch]);dw=np.array([c[5] for c in ch]);rot=wh[:,1]>wh[:,0];wh[rot]=wh[rot][:,::-1]
    def trial(d,place=False):
        px=np.ceil(wh*(d*dw)[:,None])+1;px=np.clip(px,2,A-20);mg=np.where(px.min(1)>64,14,np.where(px.min(1)>16,6,3));q=px+mg[:,None];o=np.lexsort((-q[:,0],-q[:,1]))
        # skyline-lite: shelves, each shelf filled with columns of smaller charts
        x=4;y=4;h=0;pos=np.zeros((len(px),2));col_x=0;col_y=0;col_w=0
        for i in o:
            w_,h_=q[i]
            if h and col_w and w_<=col_w and col_y+h_<=y+h:pos[i]=(col_x,col_y);col_y+=h_;continue
            if x+w_>A-4:
                y+=h;x=4;h=0
            if h==0:h=h_
            pos[i]=(x,y);col_x=x;col_w=w_;col_y=y+h_;x+=w_
            if y+h>A-4:return None
        return (px,pos) if place else True
    lo,hi=20,900
    for _ in range(13):
        m=(lo+hi)/2
        if trial(m):lo=m
        else:hi=m
    px,pos=trial(lo,True);S.ppm=lo;S.rects=np.hstack([pos,px])/A
    for p in S.R:p['auv']=np.zeros(p['cuv'].shape)
    for k,c in enumerate(ch):
        p=S.R[c[0]];u=(p['cuv'][c[1]]-c[2])/np.maximum([c[3],c[4]],1e-9)
        if rot[k]:u=u[...,::-1]
        p['auv'][c[1]]=(pos[k]+.5+u*(px[k]-1))/A
    for p in S.R:
        if 'src' in p:p['auv']=S.R[p['src']]['auv']
    print('charts',len(ch),'px/m',round(lo),'fill',round((px.prod(1)).sum()/A/A,2),flush=True)
def visibility(S,w,d,H,solids):
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    R=[p for p in S.R if p['g'] not in('glass',)];eye=[]
    for x in np.linspace(-w/2+.6,w/2-.6,max(5,int(w/1.3))):
        for y in np.linspace(-d/2+.5,d/2-.5,max(4,int(d/1.3))):
            for z in(1.0,1.75,2.7):
                if not any(abs(x-a)<c/2+.05 and abs(y-b)<e/2+.05 and z<hh for a,b,c,e,hh in solids):eye.append((x,y,z))
    oe=[(x,-d/2-k,z) for x in(-w*.4,0,w*.4) for k,z in((1.5,4),(4,6),(8,8))];eye=np.array(eye);oe=np.array(oe)
    def tree(Q):
        V=[];F=[];n=0;ids=[]
        for i,p in enumerate(Q):V+=p['W'].tolist();F+=(p['F']+n).tolist();n+=len(p['W']);ids+=[(id(p),k) for k in range(len(p['F']))]
        return BVHTree.FromPolygons(V,F),ids
    ta,ia=tree(R);to,io=tree([p for p in R if p['g']=='room']);rg=np.random.default_rng(1);tot=vis=0
    for p in R:
        X=p['W'][p['F']];c=X.mean(1);v=np.zeros(len(c),bool);N=np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]);N/=np.linalg.norm(N,axis=1)[:,None]+1e-12;closed=not(p['mat'].startswith(('leaf','petal','cloth','sheer','shade','paper')) or p.get('open'))
        if p.get('keep'):p['vis']=~v;continue
        for i in range(len(c)):
            for t,E,k in((ta,eye,30),(to,oe,12)):
                if v[i] or (t is to and p['g']!='room'):continue
                e=E[rg.permutation(len(E))[:k*3]];dv=e-c[i];ds=np.linalg.norm(dv,axis=1)
                if closed:m=(dv@N[i])>1e-4;e,dv,ds=e[m],dv[m],ds[m]
                pts=(c[i],X[i,0]*.8+c[i]*.2,X[i,2]*.8+c[i]*.2)
                for j in range(min(k,len(e))):
                    q=pts[j%3];dd=e[j]-q;l=np.linalg.norm(dd);dd/=l;h=t.ray_cast(Vector(q+dd*.004),Vector(dd),l-.01)
                    if h[0] is None:v[i]=True;break
        if p['g']=='ceiling' and v.any():v[:]=True
        p['vis']=v;tot+=len(v);vis+=v.sum()
    print('faces',tot,'visible',vis,flush=True)
# ---------------------------------------------------------------- bake
def simplify_mats(S):
    """pure diffuse (+emission) versions of every material"""
    for n,m in S.mats.items():
        nt=m.node_tree;N=nt.nodes;K=nt.links;out=[q for q in N if q.type=='OUTPUT_MATERIAL'][0];pr=[q for q in N if q.type=='BSDF_PRINCIPLED'];d=N.new('ShaderNodeBsdfDiffuse')
        if pr:
            i=pr[0].inputs['Base Color'];src=i.links[0].from_socket if i.links else None
            mx=N.new('ShaderNodeVectorMath');mx.operation='MAXIMUM';mx.inputs[1].default_value=(.012,.012,.012);k=1.0
            if src:K.new(src,mx.inputs[0])
            K.new(mx.outputs[0],d.inputs[0])
        kind=n.split(':')[0].split('_')[0];m['alb']=d.name
        if kind in('bulb','shade','back'):
            e=N.new('ShaderNodeEmission');K.new(src,e.inputs[0]);e.inputs[1].default_value={'shade':.6,'back':1.0}.get(kind) or min(8,float(n.split('_')[1]));a=N.new('ShaderNodeAddShader');K.new(d.outputs[0],a.inputs[0]);K.new(e.outputs[0],a.inputs[1])
            K.new((e if kind in('bulb','back') else a).outputs[0],out.inputs[0])
        else:K.new(d.outputs[0],out.inputs[0])
def dilate(im,mask):
    from scipy import ndimage as N
    ix=N.distance_transform_edt(~mask,return_distances=False,return_indices=True);return im[ix[0],ix[1]]
def denoise_lm(a):
    """OIDN 2 (the copy inside bpy) through its C api, lightmap filter"""
    C=ctypes;l=C.CDLL('/home/claude/bl/lib/python3.13/site-packages/bpy/lib/libOpenImageDenoise.so.2');V=C.c_void_p;Z=C.c_size_t
    def fn(n,res,*ar):f=getattr(l,n);f.restype=res;f.argtypes=ar;return f
    d=fn('oidnNewDevice',V,C.c_int)(1);fn('oidnSetDeviceInt',None,V,C.c_char_p,C.c_int)(d,b'numThreads',2);fn('oidnCommitDevice',None,V)(d);h,w=a.shape[:2];a=np.ascontiguousarray(a.astype('f4'));n=a.nbytes
    nb=fn('oidnNewBuffer',V,V,Z);gd=fn('oidnGetBufferData',V,V);bi,bo=nb(d,n),nb(d,n);C.memmove(gd(bi),a.ctypes.data,n)
    er=fn('oidnGetDeviceError',C.c_int,V,C.POINTER(C.c_char_p))
    for kind in(b'RTLightmap',b'RT'):
        f=fn('oidnNewFilter',V,V,C.c_char_p)(d,kind)
        if not f:er(d,C.byref(C.c_char_p()));continue
        si=fn('oidnSetFilterImage',None,V,C.c_char_p,V,C.c_int,Z,Z,Z,Z,Z);si(f,b'color',bi,3,w,h,0,0,0);si(f,b'output',bo,3,w,h,0,0,0)
        if kind==b'RT':fn('oidnSetFilterBool',None,V,C.c_char_p,C.c_bool)(f,b'hdr',True)
        fn('oidnCommitFilter',None,V)(f);fn('oidnExecuteFilter',None,V)(f);m=C.c_char_p();e=er(d,C.byref(m));print('oidn',kind,e,m.value,flush=True)
        if e==0:return np.frombuffer(C.string_at(gd(bo),n),'f4').reshape(a.shape).copy()
    raise Exception('oidn failed')
def bake(S,k,A=4096,LQ=2048,spp=64,exposure=0,threads=2):
    t0=time.time();sc=S.sc;tgt=[];occ=[]
    for p in S.R:
        if p['g']=='glass':continue
        if 'src' in p:occ.append((p,np.ones(len(p['F']),bool)));continue
        n=p.get('need',p['vis']);tgt.append((p,n))
        if (~n).any():occ.append((p,~n))
    def mk(items,name,uv):
        bym={};V=[];C=[];L=[];U=[];nv=0;li=[];ls=[];lt=0;mi=[];sm=[];uvs=[];mats=[]
        for p,m in items:
            F=p['F'][m]
            if not len(F):continue
            if p['mat'] not in bym:bym[p['mat']]=len(mats);mats.append(p['mat'])
            V.append(p['W']);C.append(p['C']);L.append(p['L']);U.append(p['U']);q=F.shape[1];li.append((F+nv).ravel());ls.append(lt+np.arange(len(F))*q);lt+=F.size;nv+=len(p['W']);mi.append(np.full(len(F),bym[p['mat']]));sm.append(np.full(len(F),p['sm']))
            if uv:uvs.append(p['auv'][m].reshape(-1,2))
        me=bpy.data.meshes.new(name);V=np.vstack(V);li=np.concatenate(li);ls=np.concatenate(ls);me.vertices.add(len(V));me.vertices.foreach_set('co',V.astype('f').ravel());me.loops.add(len(li));me.loops.foreach_set('vertex_index',li.astype('i'));me.polygons.add(len(ls));me.polygons.foreach_set('loop_start',ls.astype('i'));me.update(calc_edges=True)
        for n,t,D in(('Col','FLOAT_COLOR',np.hstack([np.vstack(C),np.ones((len(V),1))])),('loc','FLOAT_VECTOR',np.vstack(L)),('uvp','FLOAT_VECTOR',np.hstack([np.vstack(U),np.zeros((len(V),1))]))):me.attributes.new(n,t,'POINT').data.foreach_set('color' if t=='FLOAT_COLOR' else 'vector',D.astype('f').ravel())
        me.polygons.foreach_set('material_index',np.concatenate(mi).astype('i'));me.polygons.foreach_set('use_smooth',np.concatenate(sm).astype(bool));me.set_sharp_from_angle(angle=math.radians(50))
        for m in mats:me.materials.append(S.material(m))
        if uv:l=me.uv_layers.new(name='atlas');l.data.foreach_set('uv',np.vstack(uvs).astype('f').ravel());l.active=True
        o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);return o
    ob=mk(tgt,'bake',True);oc=mk(occ,'occ',False) if occ else None;simplify_mats(S)
    S.setup(64,64,spp);c=sc.cycles;sc.render.threads=threads;c.use_denoising=False;c.use_adaptive_sampling=False;c.max_bounces=4;c.diffuse_bounces=4;c.sample_clamp_indirect=6;c.use_auto_tile=False
    bpy.context.view_layer.objects.active=ob;ob.select_set(True);b=sc.render.bake;b.margin=0;b.use_clear=True;b.use_selected_to_active=False
    def run(kind,size,n,**f):
        t=time.time();im=bpy.data.images.new(kind,size,size,alpha=True,float_buffer=True);im.colorspace_settings.name='Linear Rec.709' if 'Linear Rec.709' in [x.name for x in bpy.types.Image.bl_rna.properties['colorspace_settings'].fixed_type.properties['name'].enum_items] else 'Non-Color'
        for m in ob.data.materials:
            N=m.node_tree.nodes;q=N.get('BK') or N.new('ShaderNodeTexImage');q.name='BK';q.image=im;N.active=q
        c.samples=n
        for a in('direct','indirect','color'):setattr(b,'use_pass_'+a,f.get(a,False))
        bpy.ops.object.bake(type=kind,margin=0,use_clear=True);a=np.zeros(size*size*4,'f4');im.pixels.foreach_get(a);bpy.data.images.remove(im);print(k,kind,size,n,round(time.time()-t),'s',flush=True);return a.reshape(size,size,4)
    alb=run('DIFFUSE',A,4,color=True);em=run('EMIT',A,1);L=run('DIFFUSE',LQ,spp,direct=True,indirect=True)
    np.savez(f'{ROOT}/log/bake_{k}.npz',alb=alb.astype('f2'),em=em.astype('f2'),L=L)
    S.obs=(ob,oc);print(k,'bake total',round(time.time()-t0),'s',flush=True);develop(S,k,exposure)
def smooth_lm(S,L):
    from scipy import ndimage as N
    m=L[...,3]>.5;Q=L.shape[0];v=np.minimum(L[...,:3],6);ds,ix=N.distance_transform_edt(~m,return_indices=True);a=v[ix[0],ix[1]];w=N.gaussian_filter(m.astype('f4'),16)+1e-4;far=np.stack([N.gaussian_filter(v[...,i]*m,16) for i in range(3)],-1)/w[...,None];k=np.clip((ds-5)/8,0,1)[...,None];a=a*(1-k)+far*k
    a=denoise_lm(a);out=a.copy()
    for x,y,w,h in S.rects*Q: # smooth inside each chart only, so nothing bleeds between objects
        s=min(w,h)
        if s<7:continue
        x0,y0,x1,y1=int(x),int(y),int(math.ceil(x+w)),int(math.ceil(y+h));c=a[y0:y1,x0:x1];g=.9 if s<24 else 1.7 if s<350 else 1.0;out[y0:y1,x0:x1]=N.gaussian_filter(c,(g,g,0),mode='nearest')
    return out
def develop(S,k,exposure=0):
    z=np.load(f'{ROOT}/log/bake_{k}.npz');alb,em,L=[z[n].astype('f4') for n in('alb','em','L')];A=alb.shape[0]
    lm=smooth_lm(S,L);r=A//lm.shape[0]
    im=Image.fromarray;up=np.stack([np.asarray(im(lm[...,i]).resize((A,A),Image.BILINEAR)) for i in range(3)],-1)
    m=alb[...,3]>.5;x=dilate(np.maximum(alb[...,:3],0)*up+np.maximum(em[...,:3],0)*.8,m)
    im=bpy.data.images.new('dev',A,A,float_buffer=True);im.colorspace_settings.name='Linear Rec.709';im.pixels.foreach_set(np.dstack([x,np.ones((A,A),'f4')]).ravel().astype('f4'));im.update()
    v=S.sc.view_settings;v.view_transform='AgX';v.look='AgX - Medium High Contrast';v.exposure=exposure;st=S.sc.render.image_settings;st.file_format='PNG';st.color_mode='RGB';p=f'{ROOT}/log/dev_{k}.png';im.save_render(p,scene=S.sc);bpy.data.images.remove(im);Image.open(p).convert('RGB').save(f'{OUT}/{k}.jpg',quality=86,subsampling=0,optimize=True)
# ---------------------------------------------------------------- export + check
def export(S,k,w,d,h):
    b=lambda a:base64.b64encode(a.tobytes()).decode();J={'w':w,'d':d,'h':h,'meshes':{}}
    for g in('room','front','ceiling','glass'):
        Vs=[];Us=[];Cs=[]
        for p in S.R:
            if p['g']!=g:continue
            m=np.ones(len(p['F']),bool) if g=='glass' else p['vis']
            F=p['F'][m]
            if not len(F):continue
            T3=[[0,1,2]] if F.shape[1]==3 else [[0,1,2],[0,2,3]]
            for t in T3:
                Vs.append(p['W'][F[:,t]].reshape(-1,3))
                if g=='glass':Cs.append(p['C'][F[:,t]].reshape(-1,3))
                else:Us.append(p['auv'][m][:,t].reshape(-1,2))
        if not Vs:continue
        V=np.vstack(Vs);q=np.round(np.stack([V[:,0],V[:,2],-V[:,1]],1)/.002).astype(np.int64);e=np.round((np.vstack(Cs)**(1/2.2)*255) if g=='glass' else np.vstack(Us)*65535).astype(np.int64);K=np.hstack([q,e]);U,ix=np.unique(K,axis=0,return_inverse=True);ix=ix.reshape(-1,3);t=U[ix][:,:,:3];ok=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)>0;ix=ix[ok]
        o={'p':b(U[:,:3].astype('<i2')),'i':b(ix.astype('<u4').ravel())};o['c' if g=='glass' else 'uv']=b(U[:,3:].astype('u1' if g=='glass' else '<u2'));J['meshes'][g]=o;print(k,g,'tris',len(ix),'verts',len(U),flush=True)
    json.dump(J,open(f'{OUT}/{k}.json','w'),separators=(',',':'));print(k,'json',os.path.getsize(f'{OUT}/{k}.json')//1024,'KB jpg',os.path.getsize(f'{OUT}/{k}.jpg')//1024,'KB',flush=True)
def check(k,cams=None,wh=(1280,800),out=None):
    J=json.load(open(f'{OUT}/{k}.json'));bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;mt=bpy.data.materials.new('m');mt.use_nodes=True;N=mt.node_tree.nodes;N.clear();im=N.new('ShaderNodeTexImage');im.image=bpy.data.images.load(f'{OUT}/{k}.jpg');e=N.new('ShaderNodeEmission');o=N.new('ShaderNodeOutputMaterial');mt.node_tree.links.new(im.outputs[0],e.inputs[0]);mt.node_tree.links.new(e.outputs[0],o.inputs[0]);D=lambda s,t:np.frombuffer(base64.b64decode(s),t)
    for g,q in J['meshes'].items():
        if g=='glass':continue
        P_=D(q['p'],'<i2').reshape(-1,3)*.002;u=D(q['uv'],'<u2').reshape(-1,2)/65535;I=D(q['i'],'<u4').reshape(-1,3).astype(int);me=bpy.data.meshes.new(g);me.from_pydata(np.stack([P_[:,0],-P_[:,2],P_[:,1]],1).tolist(),[],I.tolist());l=me.uv_layers.new();l.data.foreach_set('uv',u[I.ravel()].astype('f').ravel());me.materials.append(mt);ob=bpy.data.objects.new(g,me);sc.collection.objects.link(ob)
    w,d=J['w'],J['d'];r=sc.render;r.engine='CYCLES';r.threads_mode='FIXED';r.threads=2;c=sc.cycles;c.samples=16;c.max_bounces=0;c.use_denoising=False;r.resolution_x,r.resolution_y=wh;sc.view_settings.view_transform='Standard';r.image_settings.file_format='PNG'
    from mathutils import Vector
    cams=cams or [('check',(0,-d/2+.35,1.9),(0,d/2,.95),20,True)]
    for nm,p,t,ln,ceil in cams:
        cd=bpy.data.cameras.new('c');cd.lens=ln;cd.clip_start=.05;co=bpy.data.objects.new('c',cd);co.location=p;co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(co);sc.camera=co
        for g in('ceiling','front'):
            if g in bpy.data.objects:bpy.data.objects[g].hide_render=not ceil
        r.filepath=f'{OUT}/{k}_{nm}.png' if nm=='check' else f'{ROOT}/test/{k}_{nm}.png';bpy.ops.render.render(write_still=True)
