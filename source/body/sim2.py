# drape a piece of clothing over the moving body. sim.py trousers|jacket
import bpy,sys,time,numpy as np,json; from rig import *; from field import *; from scipy.spatial import cKDTree
what=sys.argv[1]; opt=dict(a.split('=') for a in sys.argv[2:]); O=lambda k,d:float(opt.get(k,d)); C=np.load('cut2.npz'); r=Rig(); A=r.frames(*start()); B=ride(r); V0=r.skin(A); MOVE,HOLD=int(O('move',48)),int(O('hold',30)); NK=13; E=lambda t:t*t*(3-2*t)
used=np.unique(r.F); tree=cKDTree(V0[used])
def carry(P,k=6,blur=0):  # who carries a point of cloth: whoever carries the skin nearest to it
    d,i=tree.query(P,k); w=1/(d+.004)**2; w/=w.sum(1,keepdims=True); return np.einsum('pk,pkb->pb',w,r.W[used[i]])
Mi=np.linalg.inv; M0=r.mats(A)
def moved(P,W,t): T=r.mats(r.between(A,B,t))@Mi(M0); return np.einsum('vb,bij,vj->vi',W,T,np.c_[P,np.ones(len(P))])[:,:3]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.fps=24; sc.frame_start=1; sc.frame_end=1+MOVE+HOLD; sc.gravity=(0,-9.8,0)
def thing(name,V,F,W=None,keys=None):
    me=bpy.data.meshes.new(name); me.from_pydata(V.tolist(),[],F.tolist()); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    if keys is None and W is not None: keys=[(1+MOVE*k/(NK-1),moved(V,W,E(k/(NK-1)))) for k in range(NK)]
    if keys:
        o.shape_key_add(name='b'); 
        for f,P in keys[1:]: s=o.shape_key_add(name='k%d'%f); s.data.foreach_set('co',P.astype(np.float32).ravel()); s.value=0
        ks=o.data.shape_keys.key_blocks
        for q,(f,_) in enumerate(keys[1:],1):
            for ff,v in ((keys[q-1][0],0),(f,1))+(((keys[q+1][0],0),) if q+1<len(keys) else ()): ks[q].value=v; ks[q].keyframe_insert('value',frame=ff)
        from_an=o.data.shape_keys.animation_data.action
        for fc in [c for l in from_an.layers for st in l.strips for cb in st.channelbags for c in cb.fcurves]:
            for kp in fc.keyframe_points: kp.interpolation='LINEAR'
    return o
def solid(o,fr=8,out=.003): m=o.modifiers.new('c','COLLISION'); c=o.collision; c.thickness_outer=out; c.thickness_inner=.03; c.cloth_friction=fr; c.use_culling=True
def rigid(P,i): W=np.zeros((len(P),NB)); W[:,i]=1; return W
VB=C['VB']; WB=np.zeros((len(VB),NB)); left=VB[:,0]<0; up=ss(.16,.2,VB[:,1]); WB[:,5]=left*up; WB[:,6]=~left*up; WB[:,7]=left*(1-up); WB[:,8]=~left*(1-up)
if what=='trousers':
    V,F=C['VT'],C['FT']; solid(thing('legs',C['VL'],C['FL'],carry(C['VL']))); solid(thing('boots',VB,C['FB'],WB)); pin=ss(1.0,1.02,V[:,1])
else:
    V,F=C['VJ'],C['FJ']; solid(thing('body',C['VU'],C['FU'],carry(C['VU']))); q=np.load(opt.get('over','trousers.npz')); fr=q['frames']; solid(thing('tr',fr[0],q['F'],keys=[(1+i*int(q['step']),fr[i]) for i in range(len(fr))]),3,.002)
    J=A[0]; pin=ss(1.565,1.585,V[:,1])*(np.abs(V[:,0])<.12); 
    for i in (13,14): a=unit(J[i]-J[i-2]); d=(V-J[i])@a; pin=np.maximum(pin,ss(-.045,-.022,d)*(np.sign(V[:,0])==np.sign(J[i][0]))*(np.linalg.norm(V-J[i],axis=1)<.12))
W=carry(V); g=thing(what,V,F,W)
def roomy(P,W,al,ar,tv,tr):  # the pattern the cloth is cut to: longer and wider than the body, so there is something to crease
    J,_=A; out=np.zeros_like(P)
    for b in range(15):
        w=W[:,b:b+1]
        if b in PAR and b in (3,4,5,6,9,10,11,12): c=J[b]; e={3:5,4:6,5:7,6:8,9:11,10:12,11:13,12:14}[b]; ax=unit(J[e]-J[b]); q=P-c; t=(q@ax)[:,None]*ax; L,Rr=al.get(b,1),ar.get(b,1); base=J[b]+sum(((al.get(p,1)-1)*(J[k]-J[p]) for p,k in ((3,5),(4,6),(9,11),(10,12)) if k==b),0*c); out+=w*(base+t*L+(q-t)*Rr)
        else: q=P-[0,1.0,0]; out+=w*(np.c_[q[:,0]*tr,q[:,1]*tv,q[:,2]*tr]+[0,1.0,0])
    return out
aL,aR=O('long',1.10),O('wide',1.07); RS=roomy(V,W,{9:aL,10:aL,11:aL,12:aL,3:O('thigh',1.05),4:O('thigh',1.05),5:O('shin',1.13),6:O('shin',1.13)},{b:aR for b in range(3,13)},O('body',1.05),O('girth',1.045)); k=g.shape_key_add(name='pattern'); k.data.foreach_set('co',RS.astype(np.float32).ravel()); k.value=0
vg=g.vertex_groups.new(name='pin')
for i in np.nonzero(pin>.01)[0]: vg.add([int(i)],float(pin[i]),'REPLACE')
m=g.modifiers.new('cloth','CLOTH'); s=m.settings; s.rest_shape_key=k; s.quality=int(O('q',8)); s.mass=O('mass',.28); s.air_damping=1.5; s.tension_stiffness=s.compression_stiffness=O('stiff',22); s.shear_stiffness=O('shear',6); s.bending_stiffness=O('bend',1.2); s.tension_damping=s.compression_damping=s.shear_damping=6; s.bending_damping=.6; s.vertex_group_mass='pin'; s.shrink_min=O('shrink',0)
if O('press',0): s.use_pressure=True; s.uniform_pressure_force=O('press',0)
c=m.collision_settings; c.collision_quality=int(O('cq',3)); c.distance_min=.004; c.use_self_collision=bool(O('self',0)); c.self_distance_min=.004; c.self_friction=3
m.point_cache.frame_start=1; m.point_cache.frame_end=sc.frame_end; step=3; out=[]; t0=time.time()
for f in range(1,sc.frame_end+1):
    sc.frame_set(f); 
    if (f-1)%step==0 or f==sc.frame_end:
        e=g.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P=np.empty(len(V)*3,np.float32); e.vertices.foreach_get('co',P); out.append(P.reshape(-1,3))
        if f%12==1: print(what,'frame',f,'%.0fs'%(time.time()-t0),flush=True)
if what=='trousers' or 1: np.savez(what+opt.get('to','')+'.npz',V0=V,F=F,W=W,V=out[-1],frames=np.array(out[:-1] if (sc.frame_end-1)%step else out),step=step)
