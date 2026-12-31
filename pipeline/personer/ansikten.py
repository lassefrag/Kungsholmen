"""Clean faces and soft hairlines for the character chooser, so that any hair can sit on any face.
Reads site/assets/people/*_head_color.jpg and masks.png, writes face_<name>.jpg (the face with its own hair painted away) and hairline.jpg (one matte per hair, and one for the beard)."""
import numpy as np, cv2, os
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','site','assets','people','')
FACES=['Male_Adult_08','Male_Adult_02','Male_Adult_10','Male_Adult_12','Male_Adult_07','Female_Adult_15','Female_Adult_04','Female_Adult_01','Female_Adult_09']
HAIR=['Male_Adult_08','Male_Adult_02','Male_Adult_10','Male_Adult_12','Male_Adult_05','Female_Adult_13','Female_Adult_05','Female_Adult_15','Female_Adult_01','Female_Adult_04']
S=512; yy,xx=np.mgrid[0:S,0:S]; X=(xx+.5)/S; Y=(yy+.5)/S; M=cv2.imread(A+'masks.png',0)
head=lambda n:cv2.resize(cv2.imread(A+n+'_head_color.jpg'),(S,S),interpolation=cv2.INTER_AREA).astype(np.float32)
def cell(n): i=HAIR.index(n); w,h=M.shape[1]//5,M.shape[0]//4; return cv2.resize(M[i//5*h:(i//5+1)*h,i%5*w:(i%5+1)*w],(S,S)).astype(np.float32)/255
el=lambda cx,cy,rx,ry:np.hypot((X-cx)/rx,(Y-cy)/ry)
def nconv(I,W,s): w=cv2.GaussianBlur(W,(0,0),s); return cv2.GaussianBlur(I*W[...,None],(0,0),s)/np.maximum(w,1e-5)[...,None],w
def fill(I,T): # smooth skin carried out from where it is known
    out=None; got=None
    for s in (4,8,16,32,64,128):
        a,w=nconv(I,T,s); 
        if out is None: out=a; got=np.clip(w/.25,0,1)
        else: k=np.clip(w/.12,0,1)*(1-got); out=out*got[...,None]/np.maximum(got+k,1e-5)[...,None]+a*(k/np.maximum(got+k,1e-5))[...,None]; got=np.maximum(got,np.clip(got+k,0,1))
    return out
for n in FACES:
    I=head(n); L=cv2.cvtColor(I/255,cv2.COLOR_BGR2LAB); core=el(.5,.328,.150,.165); ring=(el(.5,.30,.10,.05)<1)|(el(.42,.40,.03,.04)<1)|(el(.58,.40,.03,.04)<1); m=np.median(L[ring],0)
    d=np.sqrt(((L-m)*[.75,1.25,1.25])**2@np.ones(3)).astype(np.float32); d=cv2.GaussianBlur(d,(0,0),1.5); bad=(d>14)|(I.sum(2)<30)
    bad&=core>.93; bad=cv2.dilate(bad.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)))>0; bad&=core>.86; T=(~bad)&(el(.5,.33,.24,.25)<1)
    T=T.astype(np.float32); F=fill(I,T); hf=I-cv2.GaussianBlur(I,(0,0),5); fr=hf[int(.185*S):int(.225*S),int(.42*S):int(.58*S)]; tile=np.tile(np.vstack([np.hstack([fr,fr[:,::-1]]),np.hstack([fr[::-1],fr[::-1,::-1]])]),(14,4,1))[:S,:S]
    k=cv2.GaussianBlur(cv2.erode(T,np.ones((5,5))),(0,0),5)[...,None]; k=np.maximum(k,np.clip((.98-core)/.08,0,1)[...,None]); O=I*k+(F+tile*.8)*(1-k)
    O[(X<.36)&(Y>.55)]=I[(X<.36)&(Y>.55)]; lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); print(n,np.round(lin(np.median(O[ring],0)[::-1]/255),4).tolist()); cv2.imwrite(A+'face_'+n+'.jpg',np.clip(O,0,255),[cv2.IMWRITE_JPEG_QUALITY,88])
def matte(I,hair,skin,s=13):
    a,wa=nconv(I,hair,s); b,wb=nconv(I,skin,s); v=a-b; al=((I-b)*v).sum(2)/np.maximum((v*v).sum(2),60); al=np.clip((al-.18)/.62,0,1); al[hair>0]=1; al[skin>0]=0; al[(wb<.004)&(hair<=0)]=1; return np.where(wa<.002,0,al)
C=384; out=np.zeros((C*3,C*4),np.float32)
def put(i,a): out[i//4*C:(i//4+1)*C,i%4*C:(i%4+1)*C]=cv2.resize(a.astype(np.float32),(C,C),interpolation=cv2.INTER_AREA)
E=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
for i,n in enumerate(HAIR):
    I=head(n); m=cell(n); 
    if n=='Male_Adult_05': b=m*(Y>.335)*(el(.5,.44,.27,.17)<1); m=m*(1-(b>0)); 
    hi=cv2.erode((m>.9).astype(np.uint8),E(7)).astype(np.float32); sk=1-cv2.dilate((m>.08).astype(np.uint8),E(9)).astype(np.float32); sk*=(I.sum(2)>60); al=matte(I,hi,sk); al=np.where(I.sum(2)<20,m,al); al=np.where(Y>.56,m,al); far=cv2.distanceTransform((sk<.5).astype(np.uint8),cv2.DIST_L2,5)>24; al=np.where(far&(Y<.5),np.maximum(al,m),al); t=np.where(Y<.24,al,0); t=np.maximum.accumulate(t[::-1],0)[::-1]; al=np.where(Y<.24,np.maximum(al,np.clip(t*1.1,0,1)),al); al=np.maximum(al,np.clip((.118-Y)/.02,0,1)); put(i,cv2.GaussianBlur(al.astype(np.float32),(0,0),.7))
    if n=='Male_Adult_05':
        g=cv2.GaussianBlur((b>.5).astype(np.float32),(0,0),9); L=cv2.cvtColor(I/255,cv2.COLOR_BGR2LAB); chroma=np.hypot(L[...,1],L[...,2]); ck=np.median(chroma[(el(.41,.36,.03,.03)<1)]); al=np.clip((ck*.86-chroma)/(ck*.42),0,1); lips=el(.5,.408,.052,.016)<1.; al=np.maximum(al,cv2.GaussianBlur(b.astype(np.float32),(0,0),2.2)*.85)*np.clip(g*2.6,0,1)*(1-cv2.GaussianBlur(lips.astype(np.float32),(0,0),2)); put(10,cv2.GaussianBlur(al.astype(np.float32),(0,0),1.1))
cv2.imwrite(A+'hairline.jpg',np.clip(out*255,0,255),[cv2.IMWRITE_JPEG_QUALITY,90])
if __name__=='__main__':
    V=np.hstack([cv2.resize(cv2.imread(A+'face_'+n+'.jpg'),(330,330)) for n in FACES[:5]]),np.hstack([cv2.resize(cv2.imread(A+'face_'+n+'.jpg'),(330,330)) for n in FACES[5:]]+[np.zeros((330,330,3),np.uint8)]); cv2.imwrite('/tmp/faces.jpg',np.vstack(V))
