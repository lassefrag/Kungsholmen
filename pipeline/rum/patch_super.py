import sys;sys.path.insert(0,'/home/claude/rooms')
from wlib import *
J=json.load(open(f'{ROOT}/walk_tmp/super_ok/super.json'));m=J['meshes']['room'];D=lambda s,t:np.frombuffer(base64.b64decode(s),t);b=lambda a:base64.b64encode(a.tobytes()).decode()
P=D(m['p'],'<i2').reshape(-1,3);U=D(m['uv'],'<u2').reshape(-1,2);I=D(m['i'],'<u4').reshape(-1,3).astype(int);W=P*.002;X,Y,Z=W[:,0],-W[:,2],W[:,1]
v=(abs(X)<.44)&(Y<-1.317)&(Y>-1.6)&(Z>.1)&(Z<1.0);t=I[v[I].all(1)];u,r=np.unique(t,return_inverse=True);r=r.reshape(-1,3);print('copied tris',len(t))
Ps=[P];Us=[U];Is=[I];n=len(P)
for x in(2.2,4.6):
    q=np.stack([x-X[u]*.76,-2.449-(Y[u]+1.31)*.4,.28+(Z[u]-.12)*.98],1) # half turn: faces the aisle
    Ps.append(np.round(np.stack([q[:,0],q[:,2],-q[:,1]],1)/.002).astype('<i2'));Us.append(U[u]);Is.append(r+n);n+=len(u)
m['p'],m['uv'],m['i']=b(np.vstack(Ps).astype('<i2')),b(np.vstack(Us).astype('<u2')),b(np.vstack(Is).astype('<u4').ravel())
json.dump(J,open(f'{OUT}/super.json','w'),separators=(',',':'));print('room tris',sum(map(len,Is)))
d=12;check('super',[('check',(0,-d/2+.35,1.9),(0,d/2,.95),20,True),('r1',(3.4,-.6,1.8),(3.4,-3.6,.8),24,True),('r2',(-3.2,-5.2,1.9),(-6.2,-2.4,.7),24,True)],(1000,625))
