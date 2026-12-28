"""Lawns and hard ground read from the aerial photo, given the calm, straight edges that kerbed lawns have. In: gmask_*0.png. Out: site/gmask_*.png"""
import cv2,json,numpy as np
D=json.load(open('/home/claude/kreal/site/kungsholmen.json')); GM=D['gmask']; TR=[(np.array(q[2:],float).reshape(-1,2),q[1]+.35) for q in D['plan']['surf']] # no lawn on the cycle tracks
for k,mn in (('grass',90),('hard',70)):
    a=cv2.imread(f'/home/claude/kreal/nivaer/gmask_{k}0.png',cv2.IMREAD_UNCHANGED); m=(a[:,:,3]>110).astype('u1')*255
    e=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)); m=cv2.morphologyEx(cv2.morphologyEx(m,cv2.MORPH_CLOSE,e),cv2.MORPH_OPEN,e)
    m=(cv2.GaussianBlur(m,(0,0),3.2)>127).astype('u1'); C,H=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); o=np.zeros_like(m); n=0
    sh=3; keep=[]
    for c,h in zip(C,H[0]):
        if cv2.contourArea(c)<mn*(1 if h[3]<0 else .6): continue
        p=cv2.approxPolyDP(c,1.9,True)
        if len(p)<3: continue
        # round the corners a little: two passes of corner cutting
        q=p[:,0].astype('f4')
        for _ in range(2): b=np.roll(q,-1,0); L=np.hypot(*(b-q).T)[:,None]+1e-6; t=np.minimum(.25,2.2/L); q=np.stack([q+(b-q)*t,b-(b-q)*t],1).reshape(-1,2)
        keep.append(np.round(q*(1<<sh)).astype('i4')[:,None]); n+=1
    cv2.fillPoly(o,keep,255,cv2.LINE_AA,sh)
    import strand; Z_=np.round(np.array([((x-GM['x0'])/GM['res'],(GM['y1']-y)/GM['res']) for x,y in strand.zone(.3,3).exterior.coords])*(1<<sh)).astype('i4'); cv2.fillPoly(o,[Z_],255 if k=='grass' else 0,cv2.LINE_AA,sh)
    for q,hw in TR: cv2.polylines(o,[np.round(np.c_[(q[:,0]-GM['x0'])/GM['res'],(GM['y1']-q[:,1])/GM['res']]*(1<<sh)).astype('i4')],False,0,int(round(2*hw/GM['res'])),cv2.LINE_AA,sh)
    out=np.zeros_like(a); out[:,:,:3]=255; out[:,:,3]=o; cv2.imwrite(f'/home/claude/kreal/site/gmask_{k}.png',out,[cv2.IMWRITE_PNG_COMPRESSION,9]); print(k,n,'cover',(a[:,:,3]>110).mean().round(4),(o>127).mean().round(4))
