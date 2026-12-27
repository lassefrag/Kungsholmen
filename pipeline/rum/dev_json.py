import sys;sys.path.insert(0,'/home/claude/rooms')
from wlib import *
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
k=sys.argv[1];ex=float(sys.argv[2]);J=json.load(open(f'{OUT}/{k}.json'));R=[];D=lambda s,t:np.frombuffer(base64.b64decode(s),t)
for g,q in J['meshes'].items():
    if g=='glass':continue
    u=D(q['uv'],'<u2').reshape(-1,2)/65535;I=D(q['i'],'<u4').reshape(-1,3).astype(int);_,ky=np.unique(np.round(u*65535).astype(int),axis=0,return_inverse=True);ky=ky.ravel();t=ky[I];n=ky.max()+1;_,c=connected_components(coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),shape=(n,n)),directed=False);c=c[ky];lo=np.full((c.max()+1,2),9.);hi=-lo;np.minimum.at(lo,c,u);np.maximum.at(hi,c,u);R.append(np.hstack([lo,hi-lo]))
class Q:pass
s=Scene(0);s.rects=np.vstack(R);s.sc.render.threads_mode='FIXED';s.sc.render.threads=2;print(len(s.rects));develop(s,k,ex);d=J['d'];w=J['w'];check(k,[('check',(0,-d/2+.35,1.9),(0,d/2,.95),20,True),('c2',(w/2-.6,d/2-1.7,1.9),(-w/2+1,-d/2+.5,.9),20,True),('c3',(0,-d/2-4.5,6.2),(0,0,.3),26,False)])
