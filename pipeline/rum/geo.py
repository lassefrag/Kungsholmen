import json,base64,numpy as np
D=lambda s,t:np.frombuffer(base64.b64decode(s),t)
def load(k):
    J=json.load(open(f'walk/{k}.json'));m=J['meshes']['room'];P=D(m['p'],'<i2').reshape(-1,3)*.002;I=D(m['i'],'<u4').reshape(-1,3).astype(int);return J,np.stack([P[:,0],-P[:,2],P[:,1]],1)[I]
def top(T,x,y,zm=.62):
    a,b,c=T[:,0],T[:,1],T[:,2];d=(b[:,1]-c[:,1])*(a[:,0]-c[:,0])+(c[:,0]-b[:,0])*(a[:,1]-c[:,1]);ok=abs(d)>1e-9;d=np.where(ok,d,1);u=((b[:,1]-c[:,1])*(x-c[:,0])+(c[:,0]-b[:,0])*(y-c[:,1]))/d;v=((c[:,1]-a[:,1])*(x-c[:,0])+(a[:,0]-c[:,0])*(y-c[:,1]))/d;h=ok&(u>=0)&(v>=0)&(u+v<=1);z=(u*a[:,2]+v*b[:,2]+(1-u-v)*c[:,2])[h];z=z[z<zm];return round(float(z.max()),3) if len(z) else None
_,W=load('wilmer');_,C=load('cafe')
print('wilmer sofas',[top(W,1.8+o,y) for y in(.8,-2.1) for o in(-.375,.375)],'armchair',top(W,4.8,-.6),'chairs',[top(W,tx,ty+q*.6) for tx,ty in((-2.2,-1.8),(-1.1,-.4)) for q in(-1,1)])
print('cafe chairs',[top(C,tx+q*.6,ty) for tx,ty in((1.5,1.4),(2.9,-.6),(.2,-1.6),(-2.4,-1.6)) for q in(-1,1)],'bench',[top(C,3.95,-.4+i*.9) for i in range(3)])
_,S=load('super');c=S.reshape(-1,3);lo=c[(c[:,2]>.08)&(c[:,2]<1.7)]
for n,x,hw,y0,y1 in(('gondola',-3,.6,-2.2,4.5),('gondola',0,.6,-2.2,4.5),('gondola',3,.6,-2.2,4.5)):
    q=lo[(abs(lo[:,0]-x)<hw)&(lo[:,1]>y0)&(lo[:,1]<y1)];print(n,x,'x',q[:,0].min().round(2),q[:,0].max().round(2),'y',q[:,1].min().round(2),q[:,1].max().round(2))
