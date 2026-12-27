"""planar depth cells: value = y/D (0 opening, 255 back wall), 1 spp, no filtering. depth.py shops|homes ids out"""
import sys;sys.path.insert(0,'/home/claude/rooms')
from lib import *
def depth_render(s,D,w,h,p):
    for o in s.sc.objects:
        if o.name.startswith('glass'):o.hide_render=True
        if o.type=='LIGHT':o.hide_render=True
    m=bpy.data.materials.new('depth');m.use_nodes=True;N=m.node_tree.nodes;K=m.node_tree.links;N.clear();g=N.new('ShaderNodeNewGeometry');x=N.new('ShaderNodeSeparateXYZ');q=N.new('ShaderNodeMath');q.operation='DIVIDE';q.inputs[1].default_value=D;q.use_clamp=True;e=N.new('ShaderNodeEmission');o=N.new('ShaderNodeOutputMaterial')
    K.new(g.outputs['Position'],x.inputs[0]);K.new(x.outputs[1],q.inputs[0]);K.new(q.outputs[0],e.inputs[0]);K.new(e.outputs[0],o.inputs[0]);bpy.context.view_layer.material_override=m
    s.setup(w,h,1,bounces=0);c=s.sc.cycles;c.use_denoising=False;c.use_adaptive_sampling=False;c.pixel_filter_type='BOX';c.filter_width=.01;c.sample_clamp_indirect=0
    v=s.sc.view_settings;v.view_transform='Raw';v.look='None';v.exposure=0;s.sc.render.dither_intensity=0;s.sc.render.image_settings.color_mode='BW';s.render(p)
if __name__=='__main__':
    kind=sys.argv[1];ids=[int(i) for i in sys.argv[2].split(',')];out=sys.argv[3]
    if kind=='shops':import shops_final as M
    else:import homes as M
    for i in ids:
        p=f'{out}/{"shop" if kind=="shops" else "home"}_depth_{i:02d}.png'
        if kind=='shops':s=Scene(100+i);M.SH[i](s);s.world();s.flush();s.cam_persp(M.W,M.H,6.0);depth_render(s,6.0,768,224,p)
        else:s=Scene(500+i);M.HM[i](s);M.near(s,M.NEAR[i]);s.world();s.flush();s.cam_persp(M.W,M.H,4.0);depth_render(s,4.2,192,160,p)
        a=np.asarray(Image.open(p));print(i,a.shape,a.min(),a.max(),flush=True)
