"""PIL-made pictures: abstract art, sheets, chalk menus, screens, wallpapers. Generic Swedish words only."""
from lib import *
F1='/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf';F2='/usr/share/fonts/truetype/google-fonts/Lora-Italic-Variable.ttf';F3='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def font(p,s): return ImageFont.truetype(p,s)
PAL=[['#e9e2d4','#c7593b','#24384a','#d9a441','#7d9087'],['#f1ece2','#2f4b3f','#a9b79b','#d8c3a0','#5b4a3b'],['#ece7e1','#1d1d1f','#b8b0a4','#8a3b2c','#d5cdbf'],['#dfe5e8','#38586e','#8fb0c0','#e7c9a9','#1f2c36'],['#f3e9df','#d98c7a','#7c3f4a','#eac7a6','#4b5d6b']]
def save(im,n): p=f'{TEX}/{n}.png';im.save(p);return p
def art(i,w=256,h=320):
    n=f'art{i}_{w}x{h}'
    if os.path.exists(f'{TEX}/{n}.png'):return f'{TEX}/{n}.png'
    r=random.Random(i*77+5);p=PAL[i%len(PAL)];S=2;W,H=w*S,h*S;im=Image.new('RGB',(W,H),p[0]);d=ImageDraw.Draw(im);k=i%7
    if k==0:
        for _ in range(6):
            x,y,a=r.uniform(.1,.9)*W,r.uniform(.1,.9)*H,r.uniform(.1,.35)*W;d.ellipse([x-a,y-a*r.uniform(.6,1.3),x+a,y+a],fill=r.choice(p[1:]))
    elif k==1: # landscape
        d.rectangle([0,0,W,H],fill=p[4] if i%2 else p[0]);d.ellipse([W*.55,H*.15,W*.75,H*.15+W*.2],fill=p[3])
        for q in range(5):
            y=H*(.45+.12*q);pts=[(0,H)]+[(x,y+math.sin(x/W*5+q*2+i)*H*.06+math.sin(x/W*13+q)*H*.015) for x in range(0,W+8,8)]+[(W,H)];c=np.array(srgb(p[1+q%4]));d.polygon(pts,fill=p[1+q%4])
    elif k==2:
        for q in range(5):
            y=q*H*.17+H*.08;d.rectangle([W*.12,y,W*r.uniform(.4,.88),y+H*.12],fill=p[1+q%4])
    elif k==3:
        for q in range(26):
            a=r.uniform(-.8,.8);x0=W*.5;y0=H*.92;L=H*r.uniform(.4,.8);pts=[(x0+math.sin(a*t)*L*t*.6,y0-L*t) for t in [j/14 for j in range(15)]];d.line(pts,fill=p[1+q%2],width=5);x,y=pts[-1];z=W*r.uniform(.02,.06);d.ellipse([x-z,y-z,x+z,y+z],fill=p[1+q%4])
    elif k==4:
        a=np.asarray(im).astype(float);yy,xx=np.mgrid[0:H,0:W]
        g=np.sin(xx/W*4+i)+np.sin(yy/H*6+np.sin(xx/W*5+i)*1.4)
        for q,t in enumerate((-.9,-.1,.7,1.3)):a[g>t]=[int(p[1+q].lstrip('#')[z:z+2],16) for z in(0,2,4)]
        im=Image.fromarray(a.astype('uint8'))
    elif k==5: # b/w photo-like
        yy,xx=np.mgrid[0:H,0:W];g=150+70*np.sin(xx/W*3+i)-90*yy/H;im=Image.fromarray(np.clip(g,20,240).astype('uint8')).convert('RGB');d=ImageDraw.Draw(im)
        for q in range(9):
            x=q*W/9;b=H*r.uniform(.3,.6);d.rectangle([x,b,x+W/9*1.02,H],fill=(int(60+q*7),)*3)
    else:
        for q in range(9):
            a=(1-q/9)*W*.45;d.ellipse([W/2-a,H*.48-a,W/2+a,H*.48+a],fill=p[q%5])
    a=np.asarray(im.filter(ImageFilter.GaussianBlur(1.5))).astype(float);a+=np.random.default_rng(i).normal(0,6,a.shape[:2])[...,None];im=Image.fromarray(np.clip(a,0,255).astype('uint8')).resize((w,h),Image.LANCZOS);return save(im,n)
def scrib(d,x,y,w,n,lh,c,r,th=None):
    for i in range(n):
        xx=x
        e=x+w*r.uniform(.55,1)
        while xx<e: q=r.uniform(.05,.16)*w;d.rectangle([xx,y+i*lh,min(xx+q,e),y+i*lh+(th or lh*.42)],fill=c);xx+=q+w*.025
def menu(title,seed=0,w=256,h=384,bg='#20262a',fg='#e9e4d8'):
    r=random.Random(seed);im=Image.new('RGB',(w,h),bg);d=ImageDraw.Draw(im);f=font(F1,int(w*.15));t=d.textlength(title,font=f);d.text(((w-t)/2,h*.05),title,font=f,fill=fg)
    for k in range(3):
        y=h*(.25+k*.24);scrib(d,w*.1,y,w*.5,5,h*.04,fg,r,3);
        for i in range(5):d.rectangle([w*.78,y+i*h*.04,w*.9,y+i*h*.04+3],fill=fg)
    return save(im,f'menu_{title}_{seed}_{w}x{h}')
def sign(text,w=512,h=128,bg='#f4f1ea',fg='#222222',f=F1,fs=.55):
    im=Image.new('RGB',(w,h),bg);d=ImageDraw.Draw(im);fo=font(f,int(h*fs));b=d.textbbox((0,0),text,font=fo);d.text(((w-b[2]-b[0])/2,(h-b[3]-b[1])/2),text,font=fo,fill=fg);return save(im,f'sign_{text.replace(" ","_")}_{bg[1:]}_{w}x{h}')
def photo(r,w,h):
    """little fake interior/house photograph"""
    im=Image.new('RGB',(w,h),r.choice(['#e8e4dc','#dfe3e2','#d8cfc0','#cfd8dc']));d=ImageDraw.Draw(im)
    if r.random()<.45: # facade
        d.rectangle([0,0,w,h],fill=r.choice(['#a9c4dc','#c9d6df']));c=r.choice(['#d9b26a','#c98a5a','#e3d3b4','#b9604a','#d8cdb8']);d.rectangle([w*.08,h*.12,w*.92,h*.9],fill=c)
        for i in range(6):
            for j in range(4):d.rectangle([w*(.13+i*.13),h*(.2+j*.17),w*(.19+i*.13),h*(.31+j*.17)],fill='#39434d')
        d.rectangle([0,h*.9,w,h],fill='#7d8276')
    else:
        d.polygon([(0,h),(w*.25,h*.65),(w*.8,h*.65),(w,h)],fill=r.choice(['#b98d5d','#a87c50','#cbb08a']));d.rectangle([w*.42,h*.15,w*.62,h*.5],fill='#f7fbff');d.rectangle([w*.1,h*.55,w*.42,h*.82],fill=r.choice(['#6d7b80','#8b9a86','#b7a894','#3f4b57']));d.ellipse([w*.68,h*.35,w*.85,h*.7],fill='#4b6b45');d.rectangle([w*.5,h*.72,w*.7,h*.76],fill='#5a4030')
    return im.filter(ImageFilter.GaussianBlur(.8))
def sheet(i,w=210,h=297):
    r=random.Random(i);im=Image.new('RGB',(w,h),'#fbfaf7');d=ImageDraw.Draw(im);im.paste(photo(r,w-20,int(h*.5)),(10,10))
    if i%2:
        im.paste(photo(r,(w-26)//2,int(h*.16)),(10,int(h*.55)));im.paste(photo(r,(w-26)//2,int(h*.16)),(16+(w-26)//2,int(h*.55)))
    scrib(d,14,h*.75,w*.6,1,12,'#22303c',r,8);scrib(d,14,h*.81,w*.8,3,9,'#8b8f94',r,3);d.rectangle([14,h*.92,w*.45,h*.955],fill='#9c3b2e' if i%3 else '#22506b');return save(im,f'sheet{i}')
def screen(i,w=320,h=190):
    r=random.Random(i+9);k=i%5;im=Image.new('RGB',(w,h),['#f3f5f7','#1e2430','#ffffff','#eef1f0','#2a3b4f'][k]);d=ImageDraw.Draw(im)
    if k==0:
        d.rectangle([0,0,w,14],fill='#2f5d50');
        for a in range(14):
            for b in range(8):
                d.rectangle([4+b*39,20+a*12,40+b*39,29+a*12],fill='#dfe5e3' if (a+b)%5 else '#b9d2c4')
    elif k==1:
        for a in range(17):scrib(d,18+r.randint(0,3)*12,8+a*10.5,w*r.uniform(.25,.7),1,8,r.choice(['#7fb0d8','#d8a07f','#9ccf8f','#c8ccd4']),r,4)
    elif k==2:
        d.rectangle([0,0,w*.2,h],fill='#e6ebf2');scrib(d,8,14,w*.14,10,15,'#9aa6b8',r,5);
        for b in range(8):q=r.uniform(.2,.7)*h;d.rectangle([w*.28+b*26,h*.85-q,w*.28+b*26+16,h*.85],fill=['#3f78a8','#e08d4a'][b%2])
    elif k==3:im=photo(r,w,h)
    else: # tv: blue-ish landscape
        yy,xx=np.mgrid[0:h,0:w];a=np.stack([60+60*yy/h+30*np.sin(xx/40),110+40*np.sin(xx/70+2)-30*yy/h,190-90*yy/h],-1);a[(yy>h*.6+12*np.sin(xx/25))]=[40,80,60];im=Image.fromarray(np.clip(a,0,255).astype('uint8'));d=ImageDraw.Draw(im);d.ellipse([w*.55,h*.3,w*.72,h*.62],fill='#e7b48c');d.rectangle([w*.5,h*.6,w*.78,h],fill='#8f3535')
    return save(im,f'screen{i}')
def wallpaper(kind='bot',bg='#dfe4d8',c1='#6f8a6c',c2='#c08a6a',sz=512,seed=1):
    n=f'wp_{kind}_{bg[1:]}_{c1[1:]}_{seed}'
    if os.path.exists(f'{TEX}/{n}.png'):return f'{TEX}/{n}.png'
    r=random.Random(seed);im=Image.new('RGB',(sz,sz),bg);d=ImageDraw.Draw(im)
    def tile(f):
        for ox in(-sz,0,sz):
            for oy in(-sz,0,sz):f(ox,oy)
    if kind=='bot':
        for i in range(4):
            for j in range(4):
                cx=(i+.5*(j%2)+.25)*sz/4;cy=(j+.5)*sz/4;a0=r.uniform(-.6,.6);
                def sprig(ox,oy):
                    for q in range(7):
                        t=q/7*sz*.17;x=cx+ox+math.sin(a0+q*.13)*t;y=cy+oy-math.cos(a0)*t+sz*.07
                        for sg in(-1,1):
                            e=9-q*.7;xx=x+sg*(e+3);d.ellipse([xx-e,y-e*.45,xx+e,y+e*.45],fill=c1)
                    x=cx+ox+math.sin(a0+.9)*sz*.17;y=cy+oy-math.cos(a0)*sz*.17+sz*.07;d.ellipse([x-9,y-9,x+9,y+9],fill=c2);d.ellipse([x-3,y-3,x+3,y+3],fill=bg)
                tile(sprig)
    elif kind=='stripe':
        for i in range(8):d.rectangle([i*64,0,i*64+30,sz],fill=c1);d.rectangle([i*64+44,0,i*64+47,sz],fill=c2)
    elif kind=='rug':
        d.rectangle([16,16,sz-16,sz-16],outline=c1,width=14);d.rectangle([44,44,sz-44,sz-44],outline=c2,width=6)
        for q in range(5,0,-1):
            a=q*38;d.polygon([(sz/2,sz/2-a*1.05),(sz/2+a*.8,sz/2),(sz/2,sz/2+a*1.05),(sz/2-a*.8,sz/2)],fill=[c1,c2,bg][q%3])
        for i in range(9):
            for sx in(70,sz-70):
                y=70+i*46;d.polygon([(sx,y-12),(sx+12,y),(sx,y+12),(sx-12,y)],fill=c2 if i%2 else c1)
    return save(im,n)
