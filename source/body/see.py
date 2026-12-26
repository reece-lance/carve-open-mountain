# a quick, honest picture of a shape: sun, sky, shadow
import numpy as np, cv2, trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
def tris(F): F=np.asarray(F); return F if F.shape[1]==3 else np.r_[F[:,[0,1,2]],F[:,[0,2,3]]]
def smooth_n(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); o=np.zeros_like(V); [np.add.at(o,F[:,k],n) for k in range(3)]; return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
def shot(parts,yaw,pitch=.12,c=(0,.9,0),dist=4.2,fov=26,w=430,h=720,ao=10,sun=(-.5,.8,-.35),bg=(214,190,170),flat=False):
    """parts: [(V,F,colour or per-vertex colours)] bgr 0-1"""
    Vs=[];Fs=[];Cs=[];o=0
    for V,F,col in parts:
        V=np.asarray(V,float); F=tris(F); Vs.append(V); Fs.append(F+o); o+=len(V); col=np.asarray(col,float); Cs.append(np.tile(col,(len(V),1)) if col.ndim==1 else col)
    V=np.concatenate(Vs); F=np.concatenate(Fs); C=np.concatenate(Cs); N=smooth_n(V,F); I=RI(trimesh.Trimesh(V,F,process=False)); c=np.asarray(c,float)
    # yaw 0: from behind (+z), pi/2: from its right
    d=np.array([np.sin(yaw)*np.cos(pitch),np.sin(pitch),np.cos(yaw)*np.cos(pitch)]); eye=c+d*dist; f=-d; r=np.cross(f,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,f); t=np.tan(np.radians(fov/2)); ys,xs=np.mgrid[0:h,0:w]; X=(xs+.5-w/2)/(h/2)*t; Y=-(ys+.5-h/2)/(h/2)*t
    D=(f+X[...,None]*r+Y[...,None]*u).reshape(-1,3); D/=np.linalg.norm(D,axis=1,keepdims=True); O=np.tile(eye,(len(D),1)); tri=I.intersects_first(O,D); hit=tri>=0; q=np.nonzero(hit)[0]; T=F[tri[q]]
    a,b,e=V[T[:,0]],V[T[:,1]],V[T[:,2]]; n=np.cross(b-a,e-a); s=((a-O[q])*n).sum(1)/(D[q]*n).sum(1); P=O[q]+D[q]*s[:,None]; nn=n/np.linalg.norm(n,axis=1,keepdims=True)
    A=np.linalg.norm(np.cross(b-P,e-P),axis=1); B=np.linalg.norm(np.cross(e-P,a-P),axis=1); G=np.linalg.norm(np.cross(a-P,b-P),axis=1); S=(A+B+G)[:,None]; Ns=(N[T[:,0]]*A[:,None]+N[T[:,1]]*B[:,None]+N[T[:,2]]*G[:,None])/S; col=(C[T[:,0]]*A[:,None]+C[T[:,1]]*B[:,None]+C[T[:,2]]*G[:,None])/S
    if flat: Ns=nn.copy()
    Ns/=np.linalg.norm(Ns,axis=1,keepdims=True); fl=(Ns*D[q]).sum(1)>0; Ns[fl]*=-1; g=(nn*D[q]).sum(1)>0; nn[g]*=-1; L=np.array(sun,float); L/=np.linalg.norm(L); P2=P+nn*.002; lit=np.clip(Ns@L,0,1)*~I.intersects_any(P2,np.tile(L,(len(P),1)))
    rng=np.random.default_rng(1); occ=np.zeros(len(P))
    for k in range(ao):
        v=rng.normal(size=(len(P),3)); v/=np.linalg.norm(v,axis=1,keepdims=True); v=v+Ns; v/=np.linalg.norm(v,axis=1,keepdims=True); occ+=~I.intersects_any(P2,v)
    amb=(occ/max(ao,1))*(.62+.38*Ns[:,1])*np.array([1.05,1.,.92])[:,None]; L3=lit*np.array([.95,1.05,1.12])[:,None]*1.0; out=np.tile(np.array(bg,float)/255,(w*h,1)); out[q]=np.clip(col**2.2*(amb*.62+L3).T,0,None)**(1/2.2); return (np.clip(out.reshape(h,w,3),0,1)*255).astype(np.uint8)
def rowpic(path,ims,cols=0): cols=cols or len(ims); rows=[np.hstack(ims[i:i+cols]) for i in range(0,len(ims),cols)]; W=max(r.shape[1] for r in rows); cv2.imwrite(path,np.vstack([np.pad(r,((0,0),(0,W-r.shape[1]),(0,0))) for r in rows]),[1,88])
