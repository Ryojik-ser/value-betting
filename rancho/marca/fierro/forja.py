# Quema el fierro en cuero con Blender (Cycles).
import bpy, sys, numpy as np, json, math
from PIL import Image
out,R,mu=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
sd=(np.asarray(Image.open('sdf.png')).astype('float32')/65535-.5)*16
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def nodo(m,tipo,**k):
    n=m.node_tree.nodes.new(tipo)
    for a,v in k.items(): setattr(n,a,v)
    return n
def mat(n):
    m=bpy.data.materials.new(n); m.use_nodes=True; return m,m.node_tree.nodes['Principled BSDF'],m.node_tree.links.new
def rejilla(z,s,n):
    xs=np.linspace(-5.4,5.4,n); X,Y=np.meshgrid(xs,-xs)
    v=np.stack([X,Y,z],-1).reshape(-1,3); i=np.arange(n*n).reshape(n,n)
    f=np.stack([i[1:,:-1],i[1:,1:],i[:-1,1:],i[:-1,:-1]],-1).reshape(-1,4)
    me=bpy.data.meshes.new('p'); me.from_pydata(v.tolist(),[],f.tolist()); a=me.attributes.new('s','FLOAT','POINT'); a.data.foreach_set('value',s.ravel())
    me.polygons.foreach_set('use_smooth',[True]*len(f)); o=bpy.data.objects.new('p',me); sc.collection.objects.link(o); return o
n=1000; ix=np.linspace(0,sd.shape[0]-1,n).astype(int); s=sd[np.ix_(ix,ix)]
def rampa(m,pts,ent):
    r=nodo(m,'ShaderNodeValToRGB'); e=r.color_ramp.elements
    while len(e)<len(pts): e.new(.5)
    for q,(p,c) in zip(e,pts): q.position=p; q.color=[((int(c[i:i+2],16)/255+.055)/1.055)**2.4 if int(c[i:i+2],16)>10 else int(c[i:i+2],16)/3295 for i in (1,3,5)]+[1]
    m.node_tree.links.new(ent,r.inputs[0]); return r
z=-.27*smooth(-.1,1.0,s)+.085*np.exp(-np.clip(-s,0,99)/1.0)*(s<0)+.085*(s>=0)*(1-smooth(0,.6,s))
o=rejilla(z,s,n); m,b,L=mat('cuero'); o.data.materials.append(m)
at=nodo(m,'ShaderNodeAttribute',attribute_name='s'); co=nodo(m,'ShaderNodeTexCoord')
ns=nodo(m,'ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=1.7; ns.inputs['Detail'].default_value=8; L(co.outputs['Object'],ns.inputs['Vector'])
ad=nodo(m,'ShaderNodeMath',operation='MULTIPLY_ADD'); L(ns.outputs[0],ad.inputs[0]); ad.inputs[1].default_value=4.2; ad.inputs[2].default_value=-2.1
a2=nodo(m,'ShaderNodeMath',operation='ADD'); L(at.outputs['Fac'],a2.inputs[0]); L(ad.outputs[0],a2.inputs[1])
mr=nodo(m,'ShaderNodeMapRange'); L(a2.outputs[0],mr.inputs[0]); mr.inputs[1].default_value=-5; mr.inputs[2].default_value=3
r=rampa(m,[(0,'#D08A41'),(.26,'#C67B34'),(.44,'#9C5420'),(.56,'#5A2810'),(.66,'#22100A'),(1,'#0E0706')],mr.outputs[0])
n2=nodo(m,'ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=.9; n2.inputs['Detail'].default_value=6; L(co.outputs['Object'],n2.inputs['Vector'])
hs=nodo(m,'ShaderNodeHueSaturation'); L(r.outputs[0],hs.inputs['Color']); m2=nodo(m,'ShaderNodeMapRange'); L(n2.outputs[0],m2.inputs[0]); m2.inputs[3].default_value=.66; m2.inputs[4].default_value=1.26; L(m2.outputs[0],hs.inputs['Value']); L(hs.outputs[0],b.inputs['Base Color'])
b.inputs['Roughness'].default_value=.52
vo=nodo(m,'ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value=7.5; L(co.outputs['Object'],vo.inputs['Vector'])
n3=nodo(m,'ShaderNodeTexNoise'); n3.inputs['Scale'].default_value=26; n3.inputs['Detail'].default_value=6; L(co.outputs['Object'],n3.inputs['Vector'])
mm=nodo(m,'ShaderNodeMapRange'); L(vo.outputs[0],mm.inputs[0]); mm.inputs[2].default_value=.12
ab=nodo(m,'ShaderNodeMath',operation='ADD'); L(mm.outputs[0],ab.inputs[0]); L(n3.outputs[0],ab.inputs[1])
bu=nodo(m,'ShaderNodeBump'); bu.inputs['Strength'].default_value=.38; bu.inputs['Distance'].default_value=.05; L(ab.outputs[0],bu.inputs['Height']); L(bu.outputs[0],b.inputs['Normal'])
def luz(x,y,z,e,t,c=(1,1,1)):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=t; l.color=c; q=bpy.data.objects.new('l',l); q.location=(x,y,z); sc.collection.objects.link(q)
    from mathutils import Vector; q.rotation_euler=(-Vector((x,y,z))).to_track_quat('-Z','Y').to_euler()
luz(-6,7,6,900,3,(1,.95,.86)); luz(7,-3,6,170,6,(.85,.9,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.97,.92,1); w.node_tree.nodes['Background'].inputs[1].default_value=.32
c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=10.8; k=bpy.data.objects.new('c',c); k.location=(0,0,20); sc.collection.objects.link(k); sc.camera=k
sc.render.engine='CYCLES'; sc.cycles.samples=mu; sc.cycles.use_denoising=True; sc.render.resolution_x=sc.render.resolution_y=R; sc.view_settings.view_transform='Standard'; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
