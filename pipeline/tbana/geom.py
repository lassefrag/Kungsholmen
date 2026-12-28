import json,math,base64,numpy as np
from PIL import Image,ImageDraw
import trace as T
SITE='/home/claude/kreal/site'
D=json.load(open(SITE+'/kungsholmen.json')); G=json.load(open(SITE+'/ground.json'))
H=D['heights']; t=G['t']; FNX=int((H['nx']-1)*H['c']//t); FNY=int((H['ny']-1)*H['c']//t)
u8=np.frombuffer(base64.b64decode(G['b']),dtype='<i2'); FMAP={(i,j):k for k,(i,j) in enumerate(G['tiles'])}
HV=np.frombuffer(base64.b64decode(H['b64']),dtype='<i2') if 'b64' in H else None
def gbase(x,y):
    ux,uy=x-H['x0'],y-H['y0']; ti,tj=int(ux//t),int(uy//t); k=FMAP.get((ti,tj))
    if k is not None:
        lx,ly=ux-ti*t,uy-tj*t; i,j=int(lx),int(ly); fx,fy=lx-i,ly-j; n=t+1; o=k*n*n+j*n+i
        return float((u8[o]*(1-fx)+u8[o+1]*fx)*(1-fy)+(u8[o+n]*(1-fx)+u8[o+n+1]*fx)*fy)/100
    gx,gy=ux/H['c'],uy/H['c']; i,j=int(gx),int(gy); fx,fy=gx-i,gy-j; n=H['nx']; v=HV
    return float((v[j*n+i]*(1-fx)+v[j*n+i+1]*fx)*(1-fy)+(v[(j+1)*n+i]*(1-fx)+v[(j+1)*n+i+1]*fx)*fy)/10
X0,Y0,X1,Y1=-1450,-200,0,180; S=2
def _asph():
    im=np.zeros(((Y1-Y0)*S,(X1-X0)*S),bool)
    for q in D['asph']:
        for r in [q['p'],*q['o']]:
            P=[((r[i]/10-X0)*S,(r[i+1]/10-Y0)*S) for i in range(0,len(r),2)]
            if max(a for a,b in P)<0 or min(a for a,b in P)>im.shape[1]: continue
            m=Image.new('1',(im.shape[1],im.shape[0])); ImageDraw.Draw(m).polygon(P,fill=1); im^=np.array(m)
    return im
A=_asph()
def asph(x,y):
    i,j=int((x-X0)*S),int((y-Y0)*S); return 0<=i<A.shape[1] and 0<=j<A.shape[0] and bool(A[j,i])
