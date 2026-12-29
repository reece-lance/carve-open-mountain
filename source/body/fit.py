# the hiker's clothes, cut off him one by one, closed where the pack lay on them, and put on the game's skeleton
from seg import *; from parts import *; import pymeshlab as ml; from scipy.spatial import cKDTree as KD
K=1.02
def skeleton(h):  # joints down the middle of what is there, in the hiker's own stand
    J={k:v*K for k,v in h['J'].items()}; V=h['V']*K; nm=h['names']; W=h['W']; w=lambda *k:sum(W[:,nm.index(q)] for q in k)
    def mid(at,ax,who,r=.02): d=(V-at)@ax; m=(np.abs(d)<r)&(who>.4); return (V[m].min(0)+V[m].max(0))/2-ax*(((V[m].min(0)+V[m].max(0))/2-at)@ax) if m.sum()>8 else at
    o={}; y=np.array([0,1.,0])
    for i,c in enumerate(('Left','Right')):
        lg=w(c+'UpLeg',c+'Leg',c+'Foot'); H,Kn,A=J[c+'UpLeg'].copy(),J[c+'Leg'],J[c+'Foot']; Kn=mid(Kn,y,lg); A=mid(A,y,lg); H[2]=mid(np.array([H[0],.86,H[2]]),y,lg)[2]; o[3+i]=H; o[5+i]=Kn; o[7+i]=A
        ar=w(c+'Arm',c+'ForeArm'); S,E,Hn=J[c+'Arm'],J[c+'ForeArm'],J[c+'Hand']; E=mid(E,unit(S-Hn),ar,.012); o[9+i]=S; o[11+i]=E; o[13+i]=Hn
    return o
def frames_of(o,zc,y0):
    f=np.array([0,0,-1.]); s={}; s[0]=(np.array([0,y0,zc]),np.eye(3)); s[1]=(np.array([0,y0+.14,zc]),np.eye(3)); s[2]=(np.array([0,y0+.62,zc]),np.eye(3))
    for i in (0,1):
        H,Kn,A=o[3+i],o[5+i],o[7+i]; s[3+i]=(H,frame(H,Kn,f)); s[5+i]=(Kn,frame(Kn,A,f)); s[7+i]=(A,np.eye(3)); S,E,Hn=o[9+i],o[11+i],o[13+i]; n=unit(np.cross(E-S,Hn-E)); ya=unit(S-E); fr=np.cross(ya,n); fr=fr if fr@(Hn-E)>0 else -fr; s[9+i]=(S,frame(S,E,fr)); s[11+i]=(E,frame(E,Hn,fr))
    return s
class Fit:
    def __init__(f,s):
        f.s=s; f.h=h=load(); f.k,f.Fw,f.i,f.inv,_=parts_of(h); f.o=skeleton(h); C=h['V'][h['F']].mean(1)*K; k=f.k
        dark=k==1; f.k=k=np.where(dark&(np.abs(C[:,0])<.026)&(C[:,2]<-.04)&(C[:,1]<1.56),0,k); f.k=k=np.where((k==1)&(C[:,1]>1.40)&(np.abs(C[:,0])<.085)&(C[:,2]<.0),0,k); f.k=k=np.where((k==1)&(C[:,1]>1.405)&(np.abs(C[:,0])<.115)&(C[:,2]<.035),0,k); f.k=k=np.where((k==0)&(C[:,1]>1.50)&(h['W'][h['F']].mean(1)[:,h['names'].index('Head')]>.75),3,k)
        t=C[(k==0)&(np.abs(C[:,1]-1.18)<.05)&(np.abs(C[:,0])<.05)]; zf=np.percentile(t[:,2],20); zc=zf+.128; f.zf=zf; print('front of the chest',zf.round(3))
        f.zc=zc; f.src=frames_of(f.o,zc,.962); print('middle',round(zc,3),{a:b.round(3) for a,b in f.o.items()}); f.dense()
    def mats(f,Fr):
        J,R=Fr; T=np.tile(np.eye(4),(NB,1,1)); L=lambda a,b:np.linalg.norm(a-b); o=f.o
        for i in range(15):
            sc=1.
            if i in(3,4,5,6): sc=L(J[i],J[i+2])/L(o[i],o[i+2])
            if i in(9,10): sc=L(J[i],J[i+2])/L(o[i],o[i+2])
            if i in(11,12): sc=L(J[i],J[i+2])/L(o[i],o[i+2])
            M,F=f.src[i if i<13 else i-2]; A=R[i if i<13 else i-2]@np.diag([1,sc,1])@F.T; j=J[i if i<13 else i-2]
            T[i,:3,:3]=A; T[i,:3,3]=j-A@M
        return T
    def weights(f):  # of the hiker's own points, in the game's bones
        h=f.h; nm=h['names']; g=lambda n:h['W'][:,nm.index(n)]; W=np.zeros((len(h['V']),NB)); y=h['V'][:,1]*K-.962+.98; tor=g('Hips')+g('Spine02')+g('Spine01')+g('Spine')+g('neck')
        for i,c in enumerate(('Left','Right')): W[:,3+i]+=g(c+'UpLeg'); W[:,5+i]+=g(c+'Leg'); W[:,7+i]+=g(c+'Foot')+g(c+'ToeBase'); W[:,9+i]+=g(c+'Arm')+.35*g(c+'Shoulder'); tor+=.65*g(c+'Shoulder'); W[:,11+i]+=g(c+'ForeArm')+g(c+'Hand')
        W[:,1]+=g('Head')+g('head_end')+g('headfront'); k=ss(.93,1.33,y); W[:,0]+=tor*(1-k); W[:,1]+=tor*k; return W/W.sum(1,keepdims=True)
    def dense(f,n=2600000):  # close-set points all over him, each knowing how the light falls on the weave there and how bright it is
        h=f.h; V,F,UV,N=h['V']*K,h['F'],h['UV'],h['N']; rg=np.random.default_rng(3); use=np.nonzero(f.k<=2)[0]; a=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)[use]; q=use[np.searchsorted(np.cumsum(a)/a.sum(),rg.random(n)).clip(0,len(use)-1)]
        r=np.sqrt(rg.random(n)); u=rg.random(n); b=np.stack([1-r,r*(1-u),r*u],1)[...,None]; mx=lambda A:(A[F[q]]*b).sum(1); P=mx(V); uv=mx(UV); Nn=mx(N); Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)
        e1=V[F[:,1]]-V[F[:,0]]; e2=V[F[:,2]]-V[F[:,0]]; d1=UV[F[:,1]]-UV[F[:,0]]; d2=UV[F[:,2]]-UV[F[:,0]]; D=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]; D=np.where(np.abs(D)<1e-14,1e-14,D)[:,None]; T=(e1*d2[:,1:]-e2*d1[:,1:])/D; B=(e2*d1[:,:1]-e1*d2[:,:1])/D
        T,B=T[q],B[q]; T=T-Nn*(T*Nn).sum(1)[:,None]; T/=np.linalg.norm(T,axis=1)[:,None]+1e-9; B=B-Nn*(B*Nn).sum(1)[:,None]; B/=np.linalg.norm(B,axis=1)[:,None]+1e-9
        t=tex(h['nor'],uv)[:,::-1]/127.5-1; f.dn=(T*t[:,:1]-B*t[:,1:2]).astype(np.float32)   # glTF: green is up, and v runs down
        c=tex(h['col'],uv)[:,::-1]/255; f.lum=(c@np.array([.35,.45,.2])).astype(np.float32); f.red=((c[:,0]>c[:,1]*1.75)&(c[:,0]>.25)); f.P=P; f.dk=f.k[q]; f.rough=(tex(h['rm'],uv)[:,1]/255).astype(np.float32); f.tr={}
    def look(f,kind,H,near=.012):  # what the weave does at these places of the hiker, and how light it is there against the rest of that cloth
        m=np.isin(f.dk,kind); key=tuple(kind)
        if key not in f.tr: f.tr[key]=(KD(f.P[m]),np.nonzero(m)[0])
        tr,ix=f.tr[key]; d,i=tr.query(H,workers=-1); i=ix[i]; ok=d<near; return i,ok
def solid(P,N,depth=9,pw=6.):  # one closed skin through a cloud of points
    m=ml.MeshSet(); m.add_mesh(ml.Mesh(P,v_normals_matrix=N)); m.generate_surface_reconstruction_screened_poisson(depth=depth,samplespernode=1.2,pointweight=pw,preclean=False); q=m.current_mesh(); return q.vertex_matrix().copy(),q.face_matrix().copy()
