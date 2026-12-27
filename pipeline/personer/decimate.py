import bpy,json,base64,numpy as np
from PIL import Image
P='/home/claude/kreal/site/assets/people/'; J=json.load(open('/tmp/posed.json')); out=[]; TX={}
def tex(n):
    if n not in TX: TX[n]=np.asarray(Image.open(P+n).convert('RGB').resize((256,256)))
    return TX[n]
for q in J:
    p=np.frombuffer(base64.b64decode(q['p']),'f4').reshape(-1,3); uv=np.frombuffer(base64.b64decode(q['uv']),'f4').reshape(-1,2); ix=np.frombuffer(base64.b64decode(q['ix']),'u2').reshape(-1,3).astype(int)
    col=np.zeros((len(p),3)); keep=np.zeros(len(ix),bool)
    for g in q['gr']:
        a,b=g['start']//3,(g['start']+g['count'])//3
        if g['materialIndex']==2: continue
        keep[a:b]=True; t=tex(q['av']+('_body_color.jpg' if g['materialIndex']==0 else '_head_color.jpg')); vi=np.unique(ix[a:b]); u=np.clip((uv[vi,0]%1*256).astype(int),0,255); v=np.clip(((uv[vi,1])%1*256).astype(int),0,255); 
        col[vi]=t[v if FLIP else 255-v,u] if False else t[255-v,u]
    ix=ix[keep]; me=bpy.data.meshes.new('m'); me.from_pydata(p.tolist(),[],ix.tolist()); ob=bpy.data.objects.new('o',me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    ca=me.color_attributes.new('C','BYTE_COLOR','POINT'); ca.data.foreach_set('color_srgb',np.c_[col/255,np.ones(len(col))].astype('f4').ravel())
    w=ob.modifiers.new('w','WELD'); w.merge_threshold=.0015; bpy.ops.object.modifier_apply(modifier='w'); n=len(ob.data.polygons); d=ob.modifiers.new('d','DECIMATE'); d.ratio=min(1,560/n); bpy.ops.object.modifier_apply(modifier='d')
    m=ob.data; m.calc_loop_triangles(); V=np.zeros(len(m.vertices)*3,'f4'); m.vertices.foreach_get('co',V); T=np.zeros(len(m.loop_triangles)*3,'i4'); m.loop_triangles.foreach_get('vertices',T); C=np.zeros(len(m.vertices)*4,'f4'); m.color_attributes['C'].data.foreach_get('color_srgb',C)
    e=lambda a,t:base64.b64encode(a.astype(t).tobytes()).decode(); out.append({'f':q['fig'],'p':q['pose'],'v':e(np.round(V*1000),'<i2'),'c':e(np.clip(C.reshape(-1,4)[:,:3]*255,0,255).ravel(),'u1'),'t':e(T,'<u2')}); print(q['av'],q['pose'],n,len(T)//3,V.reshape(-1,3).min(0).round(2),V.reshape(-1,3).max(0).round(2),flush=True); bpy.data.objects.remove(ob)
json.dump(out,open('/home/claude/kreal/site/assets/people/far.json','w'))
