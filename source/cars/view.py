# view.py pkl name "yaw,yaw" : a quick studio picture
import bpy,sys,pickle,numpy as np,os,math
from mesh import *
a=sys.argv[1:]; O=pickle.load(open(a[0],'rb')); names=a[1].split(','); yaws=[float(v) for v in a[2].split(',')]; snow='s' in (a[3] if len(a)>3 else ''); W,H,SP=int(os.environ.get('W',760)),int(os.environ.get('H',480)),int(os.environ.get('SP',24))
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=SP; sc.cycles.use_denoising=False; sc.render.resolution_x=W; sc.render.resolution_y=H; sc.view_settings.view_transform='AgX' if False else 'Standard'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); cr=nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'],sx.inputs[0]); mp=nt.nodes.new('ShaderNodeMath'); mp.operation='MULTIPLY_ADD'; mp.inputs[1].default_value=.5; mp.inputs[2].default_value=.5; nt.links.new(sx.outputs[2],mp.inputs[0]); nt.links.new(mp.outputs[0],cr.inputs[0]); nt.links.new(cr.outputs[0],bg.inputs[0]); e=cr.color_ramp.elements; e[0].position=.49; e[0].color=(.75,.8,.9,1); e[1].position=1; e[1].color=(.12,.25,.6,1); m=e.new(.505); m.color=(.12,.14,.17,1); m=e.new(.56); m.color=(.7,.8,.95,1); bg.inputs[1].default_value=.9
sun=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); sun.data.energy=3; sun.data.angle=.02; sun.rotation_euler=(.9,.2,.6); sc.collection.objects.link(sun)
mats=[]
pc=os.environ.get('PAINT','.35,.02,.03'); pc=tuple(float(v) for v in pc.split(','))
for k in range(10):
    m=bpy.data.materials.new(str(k)); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; at=m.node_tree.nodes.new('ShaderNodeVertexColor'); at.layer_name='c'; mats.append(m)
    if k==0 and os.environ.get('PAINT') : b.inputs['Base Color'].default_value=(*pc,1)
    elif k==0: m.node_tree.links.new(at.outputs[0],b.inputs['Base Color'])
    if k==0: b.inputs['Coat Weight'].default_value=1; b.inputs['Coat Roughness'].default_value=.03; b.inputs['Roughness'].default_value=.5
    if k: m.node_tree.links.new(at.outputs[0],b.inputs['Base Color'])
    if k==1: b.inputs['Roughness'].default_value=.02; b.inputs['Coat Weight'].default_value=1
    if k==2: b.inputs['Roughness'].default_value=.6
    if k==3: b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=.25
    if k in(4,5,8): b.inputs['Roughness'].default_value=.05; b.inputs['Coat Weight'].default_value=1
    if k==6: b.inputs['Roughness'].default_value=.9
def obj(m,name):
    me=bpy.data.meshes.new(name); me.from_pydata([(v[0],-v[2],v[1]) for v in m.V],[],m.F.tolist()); 
    for q in mats: me.materials.append(q)
    me.polygons.foreach_set('material_index',m.K.astype(np.int32)); me.polygons.foreach_set('use_smooth',np.ones(len(m.F),bool)); c=me.color_attributes.new('c','FLOAT_COLOR','CORNER'); q=np.ones((len(m.F)*3,4)); q[:,:3]=np.repeat(m.C,3,0); c.data.foreach_set('color',q.ravel()); me.normals_split_custom_set_from_vertices([(n[0],-n[2],n[1]) for n in m.N]) if m.N is not None else None; o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
bpy.ops.mesh.primitive_plane_add(size=60); g=bpy.context.object; gm=bpy.data.materials.new('g'); gm.use_nodes=True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.8,.83,.88,1); g.data.materials.append(gm)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.lens=float(os.environ.get('LENS',50)); fs=[]
from mathutils import Vector
for n in names:
    q=O[n]; obs=[obj(q[0],n)]+([obj(q[1],n+'s')] if snow and len(q)>1 else []); c=(q[0].V.max(0)+q[0].V.min(0))/2; D=float(os.environ.get('D',1.75))*np.ptp(q[0].V[:,0])
    for y in yaws:
        t=math.radians(y); p=Vector((c[0]+math.cos(t)*D,-c[2]-math.sin(t)*D,float(os.environ.get('UP',1.5)))); cam.location=p; cam.rotation_euler=(Vector((c[0],-c[2],c[1]*float(os.environ.get('LOOK',1.0))))-p).to_track_quat('-Z','Y').to_euler(); f=f'/tmp/_v{len(fs)}.png'; sc.render.filepath=f; bpy.ops.render.render(write_still=True); fs.append(f)
    for o in obs: bpy.data.objects.remove(o)
os.system(f"montage {' '.join(fs)} -tile {len(yaws)}x -geometry +2+2 -quality 90 /tmp/view.jpg")
