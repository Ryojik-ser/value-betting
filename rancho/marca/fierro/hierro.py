# El fierro completo, apoyado de cara sobre la mesa y visto desde el mango (asi se lee derecho).
import bpy, sys, math
from mathutils import Vector
import marca as K
out,R,mu=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; u=.1   # 1 cm = 1
def mate(n,c,r,me=0,b=.4,esc=6):
    m=bpy.data.materials.new(n); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links.new; p=N['Principled BSDF']
    no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=esc; no.inputs['Detail'].default_value=9; co=N.new('ShaderNodeTexCoord'); L(co.outputs['Object'],no.inputs['Vector'])
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; L(no.outputs[0],mx.inputs[0]); mx.inputs[6].default_value=(*[v*.45 for v in c],1); mx.inputs[7].default_value=(*[min(1,v*1.5) for v in c],1); L(mx.outputs[2],p.inputs['Base Color'])
    p.inputs['Metallic'].default_value=me; p.inputs['Roughness'].default_value=r
    bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=b; bu.inputs['Distance'].default_value=.05; L(no.outputs[0],bu.inputs['Height']); L(bu.outputs[0],p.inputs['Normal']); return m
ac=mate('acero',(.16,.15,.145),.42,.9); mesa=mate('mesa',(.70,.68,.63),.95,0,.05,.4)
cx,cy=(K.b[0]+K.b[2])/2,(K.b[1]+K.b[3])/2
def pon(o,m): sc.collection.objects.link(o); o.data.materials.append(m); return o
for g in K.M.geoms:                                   # letras: solera de canto, 25 mm de fondo
    c=bpy.data.curves.new('l','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=1.25-.05; c.bevel_depth=.05; c.bevel_resolution=2
    for a in K.anillos(g.simplify(.02)):
        q=list(a.coords)[:-1]; s=c.splines.new('POLY'); s.points.add(len(q)-1); s.use_cyclic_u=True
        for p,(x,y) in zip(s.points,q): p.co=((x-cx)*u,-(y-cy)*u,0,1)
    o=pon(bpy.data.objects.new('l',c),ac); o.location.z=1.25
def tubo(ps,r):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=8; c.use_fill_caps=True; s=c.splines.new('POLY'); s.points.add(len(ps)-1)
    for p,v in zip(s.points,ps): p.co=(*v,1)
    return pon(bpy.data.objects.new('t',c),ac)
Y=lambda y:-(y-cy)*u; X=lambda x:(x-cx)*u; z=2.5+.3
tubo([(X(37),Y(63),z),(X(87),Y(63),z)],.32); tubo([(X(4),Y(24),z),(X(84),Y(24),z)],.32)      # dos varillas por detras que unen las letras
tubo([(0,Y(63),z+.3),(0,Y(24),z+.3)],.36)
ym=(Y(63)+Y(24))/2; tubo([(0,ym,z+.2),(0,ym,z+75)],.5)
import math
an=[(1.9*math.sin(t),ym,z+76.9-1.9*math.cos(t)) for t in [i*2*math.pi/40 for i in range(41)]]; tubo(an,.4)
for x,y in ((0,Y(63)),(0,Y(24)),(0,ym)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.62,location=(x,y,z+.25)); bpy.context.object.scale.z=.55; bpy.context.object.data.materials.append(ac); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_plane_add(size=600,location=(0,0,0)); bpy.context.object.data.materials.append(mesa)
def luz(p,e,t,c):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=t; l.color=c; q=bpy.data.objects.new('l',l); q.location=p; q.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(q)
luz((-30,18,40),26000,14,(1,.95,.88)); luz((30,-20,25),7000,20,(.86,.92,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.98,.95,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
c=bpy.data.cameras.new('c'); c.lens=66; k=bpy.data.objects.new('c',c); k.location=(7,-21,29); k.rotation_euler=(Vector((.4,.9,2.4))-Vector(k.location)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(k); sc.camera=k
sc.render.engine='CYCLES'; sc.cycles.samples=mu; sc.cycles.use_denoising=True; sc.render.resolution_x=R; sc.render.resolution_y=int(R*.8); sc.view_settings.view_transform='Standard'; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
