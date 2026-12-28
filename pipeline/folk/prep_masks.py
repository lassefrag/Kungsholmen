"""Masks for the character maker: where the hair is on each head texture and where bare skin is on each body texture, in one atlas."""
import json,base64,numpy as np,cv2
S='/home/claude/kreal/site/assets/people/'
MH=['Male_Adult_08','Male_Adult_02','Male_Adult_10','Male_Adult_12','Male_Adult_05']; WH=['Female_Adult_13','Female_Adult_05','Female_Adult_15','Female_Adult_01','Female_Adult_04']
MB=['Male_Adult_08','Male_Adult_13','Male_Adult_10','Male_Adult_12','Male_Adult_07']; WB=['Female_Adult_14','Female_Adult_05','Female_Adult_15','Female_Adult_01','Female_Adult_04']
T=256; at=np.zeros((T*4,T*5),'u1'); info={'heads':{},'bodies':{}}; lin=lambda c:np.where((c:=np.asarray(c)/255.)<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def lab(im): return cv2.cvtColor((im/255.).astype('f4'),cv2.COLOR_BGR2LAB)
def load(n):
    j=json.load(open(S+n+'.json')); b=base64.b64decode(j['bin']); nv=j['nv']; o=0; P=np.frombuffer(b,'f4',nv*3,0).reshape(-1,3); o=nv*12+nv*4; uv=np.frombuffer(b,'f4',nv*2,o).reshape(-1,2); o+=nv*8; si=np.frombuffer(b,'u1',nv*4,o).reshape(-1,4); o+=nv*4; sw=np.frombuffer(b,'u1',nv*4,o).reshape(-1,4); o+=nv*4; ix=np.frombuffer(b,'u2',sum(j['idx']),o); return j,P,uv,si,sw,ix
def raster(uv,ix,vals,W):
    out=np.zeros((W,W),'f4')
    for t in ix.reshape(-1,3):
        p=uv[t]; p=np.c_[p[:,0]%1.0001,1-p[:,1]%1.0001]*W; cv2.fillConvexPoly(out,np.round(p*8).astype('i4'),float(vals[t].mean()),cv2.LINE_8,3)
    return out
ref=None
for r,(L,kind) in enumerate(((MH,'h'),(WH,'h'),(MB,'b'),(WB,'b'))):
    for c,n in enumerate(L):
        j,P,uv,si,sw,ix=load(n); names=[b['n'] for b in j['bones']]; key='M' if n[0]=='M' else 'F'
        if kind=='h':
            im=cv2.resize(cv2.imread(S+n+'_head_color.jpg'),(512,512),interpolation=cv2.INTER_AREA); Lb=lab(im); H=ix[j['idx'][0]:j['idx'][0]+j['idx'][1]]; y=raster(uv,H,P[:,1],512); z=raster(uv,H,P[:,2],512); x=raster(uv,H,np.abs(P[:,0]),512); cov=y>0
            top=P[H][:,1].max(); fc=(slice(150,190),slice(225,290)); sk=np.median(Lb[185:215,235:245].reshape(-1,3),0); sk=np.median(np.r_[Lb[150:175,200:215].reshape(-1,3),Lb[150:175,297:312].reshape(-1,3)],0)
            d=np.sqrt(((Lb-sk)*np.array([.75,1.1,1.1]))**2).sum(2); d=np.linalg.norm((Lb-sk)*np.array([.75,1.,1.]),axis=2); BL=n[-2:] in('13','01','04')
            if BL: d=np.maximum(0,sk[1]-Lb[:,:,1])*3.2+np.maximum(0,Lb[:,:,2]-sk[2])*.8
            d=cv2.GaussianBlur(d,(0,0),3. if BL else 1.6)
            m=np.clip((d-13)/12,0,1)*cov; face=(z>z[cov].max()-.075)&(x<.062)&(y<top-.055)
            m[face]=0
            m[290:,:190]=0; be0=m.copy(); ear=(x>.066)&(y<top-.095)&(y>top-.175)&(z>-.045)&(z<.03)
            dark=np.clip((sk[0]*.5-cv2.GaussianBlur(Lb[:,:,0],(0,0),2.))/6,0,1)*cov
            if key=='M': m[ear]=(m*dark)[ear]; m[(y<top-.2)&(z>-.02)]=0
            if not BL: q=(y>top-.1)&face; m[q]=dark[q]
            m[y<top-.36]*=.0 if key=='M' else 1.; 
            if n=='Male_Adult_05': # his beard follows the hair
                be=(z>z[cov].max()-.13)&(x<.075)&(y<top-.155)&(y>top-.25); m=np.maximum(m,np.clip((np.abs(Lb[:,:,1]-sk[1])+np.maximum(0,sk[2]-Lb[:,:,2])-10)/12,0,1)*be)
            if key=='F': m[(y<top-.27)&(z>0.03)&(x<.12)]=0
            if key=='F':
                m=cv2.GaussianBlur(cv2.morphologyEx(m.astype('f4'),cv2.MORPH_CLOSE,np.ones((21,21),'u1')),(0,0),2.); m=np.clip(m*1.5-.15,0,1); m[face]=0
                if n=='Female_Adult_01': rr=np.clip((y-top+.13)/.03,0,1)*np.clip((.035-z)/.02,0,1)+np.clip((-.03-z)/.02,0,1)*np.clip((y-top+.2)/.03,0,1); m=np.maximum(m,cv2.GaussianBlur(np.clip(rr,0,1).astype('f4'),(0,0),4)*cov)
                q=np.zeros_like(m); q[330:,(190 if n=='Female_Adult_15' else 345):]=1; q*=(im.sum(2)>25)*(1 if n!='Female_Adult_05' else 0)
                if n=='Female_Adult_15': q*=np.clip((cv2.GaussianBlur(np.linalg.norm((Lb-sk)*np.array([.75,1.,1.]),axis=2),(0,0),4.)-15)/6,0,1)
                q*=(cv2.GaussianBlur((im.sum(2)>25).astype('f4'),(0,0),4)>.5); m=np.maximum(m,q*((y>top-.6)|True)*(np.arange(512)[:,None]>(395 if n!='Female_Adult_15' else 325)))
            m=cv2.GaussianBlur(m.astype('f4'),(0,0),1.); w=m>.6; hair=lin(np.median(im[w].reshape(-1,3),0)[::-1]) if w.any() else np.zeros(3); lum=float((lin(im[w].reshape(-1,3)[:,::-1])@[.2126,.7152,.0722]).mean())
            op=cv2.imread(S+n+'_opacity.png',-1); ol=lum
            if op is not None: a=op[:,:,3]>150; ol=float((lin(op[:,:,:3][a][:,::-1])@[.2126,.7152,.0722]).mean())
            skin=lin(cv2.cvtColor(sk[None,None].astype('f4'),cv2.COLOR_LAB2BGR)[0,0][::-1]*255); info['heads'][n]={'c':[c,r],'lum':round(lum,4),'olum':round(ol,4),'skin':[round(float(v),4) for v in skin]}
        else:
            im=cv2.resize(cv2.imread(S+n+'_body_color.jpg'),(512,512),interpolation=cv2.INTER_AREA); Lb=lab(im); Bd=ix[:j['idx'][0]]; dom=si[np.arange(len(si)),sw.argmax(1)]
            cls=np.array([3. if ('Hand' in names[b] or 'Finger' in names[b]) else 2. if 'Forearm' in names[b] or 'Calf' in names[b] or 'UpperArm' in names[b] or 'Thigh' in names[b] else 1. for b in dom]); k=raster(uv,Bd,cls,512)
            hand=k>2.7; sk=np.median(Lb[hand],0); d=np.linalg.norm((Lb-sk)*np.array([.45,1.,1.]),axis=2); d=cv2.GaussianBlur(d,(0,0),1.2); m=np.where(hand,np.clip((26-d)/8,0,1),np.where(k>0,np.clip(((21 if n in('Female_Adult_01','Female_Adult_15') else 12.5)-d)/4,0,1),0)); 
            if n=='Female_Adult_14': m=m*hand
            m=cv2.GaussianBlur(m.astype('f4'),(0,0),.8)
            skin=lin(cv2.cvtColor(sk[None,None].astype('f4'),cv2.COLOR_LAB2BGR)[0,0][::-1]*255); info['bodies'][n]={'c':[c,r],'skin':[round(float(v),4) for v in skin]}
        at[r*T:(r+1)*T,c*T:(c+1)*T]=cv2.resize((m*255).astype('u1'),(T,T),interpolation=cv2.INTER_AREA)
info['necks']={}
for n in MB+WB:
    im=cv2.resize(cv2.imread(S+n+'_head_color.jpg'),(512,512),interpolation=cv2.INTER_AREA); info['necks'][n]=[round(float(v),4) for v in lin(np.median(im[270:300,215:300].reshape(-1,3),0)[::-1])]
cv2.imwrite(S+'masks.png',at,[cv2.IMWRITE_PNG_COMPRESSION,9]); json.dump(info,open(S+'mix.json','w')); print(json.dumps(info)[:1500])
Bs={}
for n in set(MH+WH+MB+WB): j=json.load(open(S+n+'.json')); Bs[n]=j['bones']
for k in 'MF':
    L=[n for n in Bs if n[0]==k]; a=Bs[L[0]]; print(k,[(n,[q['n'] for q in Bs[n]]==[q['n'] for q in a],round(max(np.abs(np.array(q['t'])-np.array(w['t'])).max() for q,w in zip(Bs[n],a)),4),round(max(min(np.abs(np.array(q['q'])-np.array(w['q'])).max(),np.abs(np.array(q['q'])+np.array(w['q'])).max()) for q,w in zip(Bs[n],a)),4)) for n in L])
