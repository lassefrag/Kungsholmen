"""Thin things (chair legs, rails, lamp cords) are given the depth of what stands behind them, so they stay whole when seen from the side."""
import cv2,numpy as np,sys
D='/home/claude/kreal/site/assets/rooms/'
for f,c,r,m in(('shops_depth.png',2,6,10.5),('homes_depth.png',6,4,3.3)):
    d=cv2.imread('/tmp/dep0/'+f,0); H,W=d.shape; h,w=H//r,W//c; k=3; print(f,d.shape,'px',k)
    for i in range(r):
        for j in range(c):
            s=np.s_[i*h:(i+1)*h,j*w:(j+1)*w]; q=cv2.morphologyEx(d[s],cv2.MORPH_CLOSE,np.ones((k,k),np.uint8),borderType=cv2.BORDER_REPLICATE); d[s]=cv2.medianBlur(q,3)
    cv2.imwrite(D+f,d)
