import sys;from PIL import Image
o=sys.argv[1];c=int(sys.argv[2]);fs=sys.argv[3:];ims=[Image.open(f) for f in fs];bg=[Image.new('RGB',i.size,(110,120,125)) for i in ims]
for b,i in zip(bg,ims): b.paste(i,(0,0),i if i.mode=='RGBA' else None)
w,h=bg[0].size;S=Image.new('RGB',(c*(w+4),(len(fs)+c-1)//c*(h+4)),'red')
for k,b in enumerate(bg):S.paste(b,(k%c*(w+4),k//c*(h+4)))
S.save(o)
