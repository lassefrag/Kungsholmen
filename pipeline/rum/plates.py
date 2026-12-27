"""Empty versions of the window rooms: everything that stands in front of walls, floor and ceiling is painted over from the surface around it.
The shader shows them where the view goes past a piece of furniture."""
import numpy as np, cv2
D='/home/claude/kreal/site/assets/rooms/'
def plates(col,dep,cols,rows,W,H,DE,cam,cw,ch):
    out=np.zeros((rows*ch,cols*cw,3),np.uint8); C=cv2.resize(col,(cols*cw,rows*ch),interpolation=cv2.INTER_AREA); Z=cv2.resize(dep,(cols*cw,rows*ch),interpolation=cv2.INTER_NEAREST).astype('f4')/255*DE
    u,v=np.meshgrid((np.arange(cw)+.5)/cw-.5,(np.arange(ch)+.5)/ch-.5); X,Y=u*W,v*H  # on the opening plane, metres from its centre
    # depth where the ray from the reference camera meets the empty box
    t=np.minimum(np.minimum((W/2)/np.maximum(abs(X),1e-6)-1,(H/2)/np.maximum(abs(Y),1e-6)-1)*cam,DE); surf=np.where(t>=DE-1e-3,0,np.where((W/2)/np.maximum(abs(X),1e-6)<(H/2)/np.maximum(abs(Y),1e-6),1+(X>0),3+(Y>0)))
    for r in range(rows):
        for c in range(cols):
            s=np.s_[r*ch:(r+1)*ch,c*cw:(c+1)*cw]; im=C[s].copy(); m=(t-Z[s]>.08).astype(np.uint8); m=cv2.dilate(m,np.ones((7,7),np.uint8)); res=im.copy()
            for k in range(5): # each surface is filled from itself only
                sk=(surf==k); hole=(m>0)&sk
                if not hole.any(): continue
                good=sk&(m==0)
                if good.sum()<40: res[hole]=np.median(im[sk],0); continue
                g=good.astype('f4'); acc=np.zeros(im.shape,'f4'); wt=np.zeros(g.shape,'f4')
                for sig,w in ((3,1.),(9,.05),(28,.002),(90,.00005)):
                    b=cv2.GaussianBlur(im.astype('f4')*g[...,None],(0,0),sig); a=cv2.GaussianBlur(g,(0,0),sig); acc+=b*w; wt+=a*w
                f=acc/np.maximum(wt,1e-9)[...,None]; res[hole]=np.clip(f[hole],0,255)
            n=np.random.RandomState(c+r*9).normal(0,1.6,im.shape[:2]); res=np.where(m[...,None]>0,np.clip(res+n[...,None],0,255),res); out[s]=res
    return out
rd=lambda f,g=1:cv2.imread(D+f,g)
s=plates(rd('shops_room.jpg'),rd('shops_depth.png',0),2,6,10.5,3.06,6.,6.,768,224); cv2.imwrite(D+'shops_empty.jpg',s,[1,86])
h=[plates(rd(f),rd('homes_depth.png',0),6,4,3.3,2.75,4.2,4.,192,160) for f in ('homes_day.jpg','homes_eve.jpg')]; cv2.imwrite(D+'homes_empty.jpg',np.vstack(h),[1,88])
cv2.imwrite('/tmp/pl.jpg',np.vstack([s[:672],cv2.resize(h[0],(1536,853))]))
