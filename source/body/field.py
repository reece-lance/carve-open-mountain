import numpy as np, trimesh, numba as nb
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf
from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
from skimage.measure import marching_cubes
class Grid:
    def __init__(g,lo,hi,h): g.lo=np.array(lo,float); g.h=h; g.n=np.ceil((np.array(hi)-g.lo)/h).astype(int)+1
    def axes(g): return [g.lo[k]+g.h*np.arange(g.n[k]) for k in range(3)]
    def pts(g): x,y,z=g.axes(); return np.meshgrid(x,y,z,indexing='ij',sparse=True)
    def solid(g,V,F):
        """how far every cell is from the surface of a closed shape, minus inside"""
        m=trimesh.Trimesh(V,F,process=False); I=RI(m); x,y,z=g.axes(); X,Y=np.meshgrid(x+1.3e-5,y+1.7e-5,indexing='ij'); O=np.stack([X.ravel(),Y.ravel(),np.full(X.size,g.lo[2]-.1)],1); D=np.tile([0,0,1.],(len(O),1)); loc,ray,_=I.intersects_location(O,D,multiple_hits=True)
        d=np.zeros((g.n[0]*g.n[1],g.n[2]+1),np.int16); k=np.clip(np.ceil((loc[:,2]-g.lo[2])/g.h).astype(int),0,g.n[2]); np.add.at(d,(ray,k),1); ins=(np.cumsum(d,1)[:,:-1]%2==1).reshape(*g.n); return g.dist(ins)
    def dist(g,ins): return (edt(~ins)-edt(ins))*g.h
    def close(g,f,r):  # fill hollows narrower than about 2r, the way cloth bridges them
        a=g.dist(f<r); return a+r
    def mesh(g,f,smooth=0):
        if smooth: f=gf(f,smooth)
        V,T,_,_=marching_cubes(f,0,spacing=(g.h,)*3); V=V+g.lo; n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); return V,(T if np.einsum('ij,ij->',n,V[T[:,0]]-V.mean(0))>0 else T[:,::-1])
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def cone(P,a,b,ra,rb,sz=1.,ax=None):
    a=np.asarray(a,float); b=np.asarray(b,float); ba=b-a; X,Y,Z=P; t=np.clip(((X-a[0])*ba[0]+(Y-a[1])*ba[1]+(Z-a[2])*ba[2])/(ba@ba),0,1); return np.sqrt((X-a[0]-ba[0]*t)**2+(Y-a[1]-ba[1]*t)**2+((Z-a[2]-ba[2]*t)/sz)**2)-(ra+(rb-ra)*t)
def remesh(V,F,l,it=8):
    import pymeshlab as ml; m=ml.MeshSet(); m.add_mesh(ml.Mesh(V,F)); m.meshing_isotropic_explicit_remeshing(targetlen=ml.PureValue(l),iterations=it,checksurfdist=False); q=m.current_mesh(); return q.vertex_matrix().copy(),q.face_matrix().copy()
def biggest(V,F,keep=1):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    lab=cc(coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(len(V),)*2),directed=False)[1]; c=np.bincount(lab[F[:,0]]); ok=np.isin(lab[F[:,0]],np.argsort(-c)[:keep]); return drop(V,F[ok])
def drop(V,F): u=np.unique(F); m=np.zeros(len(V),int); m[u]=np.arange(len(u)); return V[u],m[F]
