"""assemble finished cells into out/. assemble.py [which...]; missing cells are left grey/transparent"""
import sys,os,numpy as np
from PIL import Image
from scipy import ndimage as N
C='/home/claude/rooms/cells/';O='/home/claude/rooms/out/'
def grid(pre,n,cols,cw,ch,mode,bg):
    im=Image.new(mode,(cols*cw,(n+cols-1)//cols*ch),bg);miss=[]
    for i in range(n):
        p=f'{C}{pre}_{i:02d}.png'
        if not os.path.exists(p):miss.append(i);continue
        c=Image.open(p)
        if c.size!=(cw,ch):raise SystemExit(f'{p} {c.size}')
        c=c.convert(mode)
        if mode=='RGBA':c=bleed(c)
        im.paste(c,(i%cols*cw,i//cols*ch))
    print(pre,'missing',miss);return im,miss
def bleed(c):
    """fill rgb under transparent pixels with the nearest solid colour so mipmaps get no dark fringes; alpha untouched"""
    a=np.asarray(c).copy();s=a[...,3]>=128
    if not s.any():a[...,:3]=128;return Image.fromarray(a)
    ix=N.distance_transform_edt(~s,return_distances=False,return_indices=True);f=a[...,3]<8;a[...,:3][f]=a[ix[0],ix[1]][...,:3][f];return Image.fromarray(a)
W=sys.argv[1:] or['shops_room','shops_depth','shops_front','homes_day','homes_eve','homes_depth','homes_front']
for w in W:
    if w=='shops_room':grid('shop_room',12,2,1536,448,'RGB',(120,120,120))[0].save(O+w+'.jpg',quality=86,subsampling=0,optimize=True)
    if w=='shops_depth':grid('shop_depth',12,2,768,224,'L',255)[0].save(O+w+'.png',optimize=True)
    if w=='shops_front':grid('shop_front',12,2,1536,448,'RGBA',(128,128,128,0))[0].save(O+w+'.webp',quality=88,alpha_quality=100,exact=True,method=6)
    if w in('homes_day','homes_eve'):grid('home_'+w[-3:],24,6,384,320,'RGB',(120,120,120))[0].save(O+w+'.jpg',quality=88,subsampling=0,optimize=True)
    if w=='homes_depth':grid('home_depth',24,6,192,160,'L',255)[0].save(O+w+'.png',optimize=True)
    if w=='homes_front':grid('home_front',24,6,384,384,'RGBA',(128,128,128,0))[0].save(O+w+'.webp',quality=90,alpha_quality=100,exact=True,method=6)
    f=[x for x in os.listdir(O) if x.startswith(w)];print(f,[os.path.getsize(O+x)//1024 for x in f],'KB')
