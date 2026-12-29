# the clothes themselves: whole again, a bit more of them, and made for snow
from fit import *; import hang as HG
def clean(V,F):
    used=np.unique(F); m=np.full(len(V),-1); m[used]=np.arange(len(used)); return used,m[F]
def biggest(V,F,n=1):
    from scipy.sparse.csgraph import connected_components as cc; A=adj(len(V),F); c,l=cc(A,False); b=np.bincount(l[F[:,0]],minlength=c); keep=np.argsort(b)[::-1][:n]; return F[np.isin(l[F[:,0]],keep)]
class Wear(Fit):
    def skin(f,kinds,fill,drop,depth=9,far=.05):
        """a closed skin through one garment, cut open again where the body comes out of it"""
        import os; nm='/tmp/skin_%s_%s_%s.npz'%(kinds,depth,far); 
        if os.path.exists(nm): q=np.load(nm); return q['S'],q['G']
        h=f.h; V,F,N=h['V']*K,h['F'],h['N']; m=np.isin(f.dk,kinds); i=np.nonzero(m)[0]; i=i[np.random.default_rng(1).permutation(len(i))[:420000]]; C=V[F].mean(1); n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
        P=f.P[i]; tr=KD(C[np.isin(f.k,kinds)]); q=np.nonzero(np.isin(f.k,kinds))[0][tr.query(P)[1]]; Nn=n[q]
        S,G=solid(P,Nn,depth); own=KD(C)
        # which part of him is each bit of this skin nearest to?
        c=S[G].mean(1); d,j=own.query(c,3); kk=f.k[j]; ok=np.isin(kk,list(kinds)+list(fill)).sum(1)>=2; G=G[ok&(d[:,0]<far+.0)]; G=biggest(S,G); u,G=clean(S,G); S=S[u]; m_=ml.MeshSet(); m_.add_mesh(ml.Mesh(S,G)); m_.meshing_repair_non_manifold_edges(); m_.meshing_repair_non_manifold_vertices(); m_.meshing_close_holes(maxholesize=70,selfintersection=False); q_=m_.current_mesh(); S,G=q_.vertex_matrix().copy(),q_.face_matrix().copy(); G=biggest(S,G); u,G=clean(S,G); S=S[u]; m_=ml.MeshSet(); m_.add_mesh(ml.Mesh(S,G)); m_.meshing_decimation_quadric_edge_collapse(targetfacenum=230000,qualitythr=.6,preserveboundary=True,preservenormal=True,planarquadric=True,planarweight=.01); q_=m_.current_mesh(); S,G=q_.vertex_matrix().copy(),q_.face_matrix().copy(); G=biggest(S,G); u,G=clean(S,G); S=S[u]; print('skin',kinds,len(S),len(G)); np.savez(nm,S=S,G=G); return S,G
    def carry(f,S,kinds,n=10):
        h=f.h; use=np.unique(h['F'][np.isin(f.k,kinds)]); W=f.weights(); d,i=KD(h['V'][use]*K).query(S,n); w=1/(d+.006)**2; w/=w.sum(1,keepdims=True); return np.einsum('vk,vkb->vb',w,W[use][i])
    def put(f,V,W,Fr): return np.einsum('vb,bij,vj->vi',W,f.mats(Fr),np.c_[V,np.ones(len(V))])[:,:3]
if __name__=='__main__':
    s=Skier(); f=Wear(s); J,Fj=f.skin([0],[1],[]); T,Ft=f.skin([2],[],[]); Wj=f.carry(J,[0]); Wt=f.carry(T,[2]); np.savez('/tmp/wear.npz',J=J,Fj=Fj,T=T,Ft=Ft)
    A=lambda V,W:f.put(V,W,s.B); q=f.h['F'][f.k==1]; W=f.weights(); hv=f.h['V']*K
    see.rowpic('/tmp/w1.jpg',[see.shot([(J,Fj,(.2,.2,.8)),(T,Ft,(.6,.4,.3))],y,w=330,h=640,ao=5) for y in (0,.9,1.6,3.14)]+[see.shot([(A(J,Wj),Fj,(.2,.2,.8)),(A(T,Wt),Ft,(.6,.4,.3))],y,w=330,h=640,ao=5) for y in (0,1.6,3.14)])
