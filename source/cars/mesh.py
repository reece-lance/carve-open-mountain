# mesh.py: small tools for building smooth, crisp-edged shapes: grids, cutting a surface along any line drawn on it, normals, shelter from the sky
import numpy as np
PAINT,GLASS,BLACK,METAL,LAMP,RED,SNOW,PLATE,AMBER,DARK=range(10)
def ss(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
class Mesh:
    # V points, F triangles, K what each triangle is made of, A anything else known at each point (kept while cutting)
    def __init__(s,V=None,F=None,K=0,A=None,N=None,C=None):
        s.V=np.zeros((0,3)) if V is None else np.asarray(V,float); s.F=np.zeros((0,3),int) if F is None else np.asarray(F,int)
        s.K=np.full(len(s.F),K,int) if np.isscalar(K) else np.asarray(K,int); s.A={} if A is None else A; s.N=N; s.C=np.ones((len(s.F),3)) if C is None else (np.tile(np.asarray(C,float),(len(s.F),1)) if np.ndim(C)==1 else C)
    def normals(s,w=None):
        a,b,c=(s.V[s.F[:,i]] for i in range(3)); n=np.cross(b-a,c-a); N=np.zeros_like(s.V)
        for i in range(3): np.add.at(N,s.F[:,i],n)
        s.N=N/(np.linalg.norm(N,axis=1)[:,None]+1e-12); return s
    def cut(s,f,where=None):
        """split every triangle that the line f=0 runs through. afterwards each triangle lies wholly on one side"""
        f=np.where(np.abs(f)<1e-7,1e-7,f); F=s.F; sg=f[F]>0; mix=(sg.any(1))&(~sg.all(1)); mix=mix if where is None else mix&where; keep=~mix; T=F[mix]; S=sg[mix]
        if not len(T): return s
        lone=np.where(S.sum(1)==1,S.argmax(1),(~S).argmax(1)); r=np.arange(len(T)); a=T[r,lone]; b=T[r,(lone+1)%3]; c=T[r,(lone+2)%3]
        E=np.concatenate([np.sort(np.stack([a,b],1),1),np.sort(np.stack([a,c],1),1)]); U,inv=np.unique(E,axis=0,return_inverse=True); inv=inv.ravel(); t=(f[U[:,0]]/(f[U[:,0]]-f[U[:,1]]))[:,None]; n0=len(s.V); lerp=lambda q:np.concatenate([q,q[U[:,0]]*(1-(t if q.ndim>1 else t[:,0]))+q[U[:,1]]*(t if q.ndim>1 else t[:,0])])
        ab=n0+inv[:len(T)]; ac=n0+inv[len(T):]; s.V=lerp(s.V); s.A={k:lerp(v) for k,v in s.A.items()}
        if s.N is not None: s.N=lerp(s.N); s.N/=np.linalg.norm(s.N,axis=1)[:,None]+1e-12
        new=np.concatenate([np.stack([a,ab,ac],1),np.stack([ab,b,c],1),np.stack([ab,c,ac],1)]); s.F=np.concatenate([F[keep],new]); s.K=np.concatenate([s.K[keep]]+[s.K[mix]]*3); s.C=np.concatenate([s.C[keep]]+[s.C[mix]]*3); return s
    def mid(s,q): return (q[s.F].sum(1))/3
    def paint(s,f,k,col=None,only=None):
        """cut along f=0 and make everything inside (f<0) of k"""
        # f: a function of the mesh, so that it can be worked out again after cutting
        s.cut(f(s)); m=s.mid(f(s))<0
        if only is not None: m&=only(s)
        s.K[m]=k
        if col is not None: s.C[m]=col
        return m
    def stroke(s,D,w,k,col,fx,fy,only=None):
        """a thin line of k, w either side of the way D, however large the triangles are"""
        D=np.asarray(D,float); near=lambda t,l,p:(s.mid(t)>-.25)&(s.mid(t)<l+.25)&(np.abs(s.mid(p))<.25)&(True if only is None else only(s))
        for a,b in zip(D[:-1],D[1:]):
            l=np.linalg.norm(b-a); e=(b-a)/l
            for sg in(-1,1): p=(fx(s)-a[0])*-e[1]+(fy(s)-a[1])*e[0]; t=(fx(s)-a[0])*e[0]+(fy(s)-a[1])*e[1]; s.cut(p-sg*w,near(t,l,p))
            for q in(0.,l): p=(fx(s)-a[0])*-e[1]+(fy(s)-a[1])*e[0]; t=(fx(s)-a[0])*e[0]+(fy(s)-a[1])*e[1]; s.cut(t-q,near(t,l,p)&(np.abs(s.mid(p))<w*1.01)) if False else None
        m=(line(D)(s.mid(fx(s)),s.mid(fy(s)))<w*1.02)&(True if only is None else only(s)); s.K[m]=k; s.C[m]=col; return m
    def drop(s,m): s.F=s.F[~m]; s.K=s.K[~m]; s.C=s.C[~m]; return s
    def tidy(s):
        u,i=np.unique(s.F,return_inverse=True); s.F=i.reshape(-1,3); s.V=s.V[u]; s.A={k:v[u] for k,v in s.A.items()}; s.N=None if s.N is None else s.N[u]; return s
    def flip(s): s.F=s.F[:,::-1]; s.N=None if s.N is None else -s.N; return s
    def mirror(s):
        m=Mesh(s.V*[1,1,-1],s.F[:,::-1],s.K.copy(),{k:v.copy() for k,v in s.A.items()},None if s.N is None else s.N*[1,1,-1],s.C.copy()); return join([s,m])
    def move(s,x=0,y=0,z=0): s.V=s.V+[x,y,z]; return s
    def turn(s,M): s.V=s.V@np.asarray(M).T; s.N=None if s.N is None else s.N@np.asarray(M).T; return s
    def copy(s): return Mesh(s.V.copy(),s.F.copy(),s.K.copy(),{k:v.copy() for k,v in s.A.items()},None if s.N is None else s.N.copy(),s.C.copy())
def join(L):
    o=0; V=[];F=[];K=[];N=[];C=[]
    for m in L:
        if m.N is None: m.normals()
        V.append(m.V);F.append(m.F+o);K.append(m.K);N.append(m.N);C.append(m.C);o+=len(m.V)
    ks=set.intersection(*[set(m.A) for m in L]) if L else set(); return Mesh(np.concatenate(V),np.concatenate(F),np.concatenate(K),{k:np.concatenate([m.A[k] for m in L]) for k in ks},np.concatenate(N),np.concatenate(C))
def grid(P,K=0,wrap=False,A=None,C=None,flip=False):
    """P: rows x points x 3"""
    r,c=P.shape[:2]; i=np.arange(r*c).reshape(r,c); a=i[:-1]; b=i[1:]
    if wrap: a0,a1,b0,b1=a,np.roll(a,-1,1),b,np.roll(b,-1,1)
    else: a0,a1,b0,b1=a[:,:-1],a[:,1:],b[:,:-1],b[:,1:]
    F=np.concatenate([np.stack([a0,b0,a1],-1).reshape(-1,3),np.stack([a1,b0,b1],-1).reshape(-1,3)]); 
    if flip: F=F[:,::-1]
    V=P.reshape(-1,3); m=Mesh(V,F,K,{k:np.asarray(v,float).reshape(-1) for k,v in (A or {}).items()},None,C); m.normals()
    if wrap: pass
    ar=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1); m.drop(ar<1e-10); return m
def box(w,h,d,k=0,c=(1,1,1),r=.0,x=0,y=0,z=0,M=None):
    """a box with softened edges. w along x, h up, d across"""
    if r<=0:
        s=np.array([[-1,-1],[1,-1],[1,1],[-1,1]])*.5; V=[];F=[];N=[]
        for ax in range(3):
            for sg in(-1,1):
                q=np.zeros((4,3)); q[:,ax]=sg*.5; o=[i for i in range(3) if i!=ax]; q[:,o[0]]=s[:,0]; q[:,o[1]]=s[:,1]; b=len(V); V+=list(q); n=np.zeros(3); n[ax]=sg; N+=[n]*4; f=[[0,1,2],[0,2,3]]; nn=np.cross(q[1]-q[0],q[2]-q[0]); f=f if nn[ax]*sg>0 else [t[::-1] for t in f]; F+=[[b+i for i in t] for t in f]
        m=Mesh(np.array(V)*[w,h,d],F,k,{},np.array(N),c)
    else:
        # inset each face, and join them with a sloping edge and one normal per corner of each face: round to the eye
        V=[];F=[];N=[]; H=np.array([w,h,d])/2; idx={}
        for ax in range(3):
            for sg in(-1,1):
                o=[i for i in range(3) if i!=ax]; ids=[]
                for a,b in((-1,-1),(1,-1),(1,1),(-1,1)):
                    p=np.zeros(3); p[ax]=sg*H[ax]; p[o[0]]=a*(H[o[0]]-r); p[o[1]]=b*(H[o[1]]-r); n=np.zeros(3); n[ax]=sg; idx[(ax,sg,a,b)]=len(V); ids.append(len(V)); V.append(p); N.append(n)
                nn=np.cross(V[ids[1]]-V[ids[0]],V[ids[2]]-V[ids[0]]); t=[[0,1,2],[0,2,3]]; F+=[[ids[i] for i in (q if nn[ax]*sg>0 else q[::-1])] for q in t]
        def quad(a,b,c_,d_,out):
            n=np.cross(V[b]-V[a],V[c_]-V[a]); q=[[a,b,c_],[a,c_,d_]]; F.extend(q if n@out>0 else [t[::-1] for t in q])
        I=lambda ax,sg,co:idx[(ax,sg)+tuple(co[i] for i in range(3) if i!=ax)]
        for a in range(3):
            b,c_=[i for i in range(3) if i!=a]
            for sb in(-1,1):
                for sc in(-1,1):
                    out=np.zeros(3); out[b]=sb; out[c_]=sc; co=lambda s_:{a:s_,b:sb,c_:sc}; quad(I(b,sb,co(-1)),I(b,sb,co(1)),I(c_,sc,co(1)),I(c_,sc,co(-1)),out)
        for sx in(-1,1):
            for sy in(-1,1):
                for sz in(-1,1):
                    co={0:sx,1:sy,2:sz}; t=[I(0,sx,co),I(1,sy,co),I(2,sz,co)]; n=np.cross(V[t[1]]-V[t[0]],V[t[2]]-V[t[0]]); F.append(t if n@np.array([sx,sy,sz])>0 else t[::-1])
        m=Mesh(np.array(V),F,k,{},np.array(N),c)
    if M is not None: m.turn(M)
    return m.move(x,y,z)
def lathe(P,n=24,k=0,c=(1,1,1),axis='z',ks=None):
    """P: (r, along) going outwards or along. turned about the axis"""
    P=np.asarray(P,float); a=np.arange(n)/n*2*np.pi; r,h=P[:,0][:,None],P[:,1][:,None]; X=r*np.cos(a); Y=r*np.sin(a); Z=np.repeat(h,n,1); G=np.stack([X,Y,Z],-1); m=grid(G,k,wrap=True,A={'row':np.repeat(np.arange(len(P)),n).reshape(len(P),n)},C=c)
    if ks is not None: rw=np.floor(m.mid(m.A['row'])).astype(int); m.K=np.asarray(ks)[np.clip(rw,0,len(ks)-1)]
    if axis=='y': m.turn([[1,0,0],[0,0,1],[0,-1,0]])
    if axis=='x': m.turn([[0,0,1],[0,1,0],[-1,0,0]])
    return m
def rod(a,b,r=.01,k=0,c=(1,1,1),n=8,r2=None):
    a,b=np.asarray(a,float),np.asarray(b,float); d=b-a; L=np.linalg.norm(d); d/=L; u=np.cross(d,[0,1,0] if abs(d[1])<.9 else [1,0,0]); u/=np.linalg.norm(u); v=np.cross(d,u); r2=r if r2 is None else r2; t=np.arange(n)/n*2*np.pi; o=np.cos(t)[:,None]*u+np.sin(t)[:,None]*v
    P=np.stack([np.tile(a,(n,1)),a+o*r,a+o*r,b+o*r2,b+o*r2,np.tile(b,(n,1))]); m=grid(P,k,wrap=True,C=c)
    q=((m.V-(a+b)/2)*m.N).sum(1).mean(); return m.flip() if q<0 else m
def tube(P,r=.02,k=0,c=(1,1,1),n=8):
    P=np.asarray(P,float); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; u=np.cross(T[0],[0,1,0] if abs(T[0][1])<.9 else [1,0,0]); R=[]; r=np.full(len(P),r) if np.isscalar(r) else np.asarray(r)
    for i in range(len(P)): u=u-T[i]*(u@T[i]); u/=np.linalg.norm(u); v=np.cross(T[i],u); t=np.arange(n)/n*2*np.pi; R.append(P[i]+(np.cos(t)[:,None]*u+np.sin(t)[:,None]*v)*r[i])
    R=[np.tile(P[0],(n,1))]+R+[np.tile(P[-1],(n,1))]; m=grid(np.stack(R),k,wrap=True,C=c); a=m.V.reshape(len(R),n,3); ce=np.repeat(np.concatenate([P[:1],P,P[-1:]])[:,None],n,1).reshape(-1,3); return m.flip() if ((m.V-ce)*m.N).sum()<0 else m
def poly(P,r=0.):
    """how far a point is from the edge of a many-cornered shape (less than nothing: inside), with its corners rounded"""
    P=np.asarray(P,float)
    def f(x,y):
        q=np.stack([np.asarray(x,float),np.asarray(y,float)],-1); d=np.full(len(q),1e9); ins=np.zeros(len(q),bool); n=len(P)
        for i in range(n):
            a,b=P[i],P[(i+1)%n]; e=b-a; w=q-a; t=np.clip((w@e)/(e@e),0,1); d=np.minimum(d,np.linalg.norm(w-t[:,None]*e,axis=1)); c=((a[1]>q[:,1])!=(b[1]>q[:,1])); ins^=c&(q[:,0]<(b[0]-a[0])*(q[:,1]-a[1])/((b[1]-a[1]) if b[1]!=a[1] else 1e-12)+a[0])
        return np.where(ins,-d,d)-r
    return f
def shrink(P,r):
    """the same shape with every side moved in by r: rounding it by r afterwards brings the sides back to where they were"""
    P=np.asarray(P,float); n=len(P); ar=sum(P[i][0]*P[(i+1)%n][1]-P[(i+1)%n][0]*P[i][1] for i in range(n)); s=1 if ar>0 else -1; L=[]
    for i in range(n): a,b=P[i],P[(i+1)%n]; e=(b-a)/np.linalg.norm(b-a); nn=np.array([-e[1],e[0]])*s; L.append((a+nn*r,e))
    o=[]
    for i in range(n):
        (p,d),(q,e)=L[i-1],L[i]; den=d[0]*e[1]-d[1]*e[0]
        if abs(den)<.02: o.append(q); continue
        t=((q-p)[0]*e[1]-(q-p)[1]*e[0])/den; o.append(p+d*t)
    return np.array(o)
def rpoly(P,r): return poly(shrink(P,r),r)
def line(P):
    P=np.asarray(P,float)
    def f(x,y):
        q=np.stack([x,y],-1); d=np.full(len(q),1e9)
        for a,b in zip(P[:-1],P[1:]): e=b-a; w=q-a; t=np.clip((w@e)/(e@e),0,1); d=np.minimum(d,np.linalg.norm(w-t[:,None]*e,axis=1))
        return d
    return f
def shelter(m,ground=0.,rays=72,reach=2.2,seed=1):
    """how much of the sky (and the snow round about) each point can see"""
    import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector
    b=BVHTree.FromPolygons([tuple(v) for v in m.V],[tuple(int(i) for i in f) for f in m.F]); g=np.random.default_rng(seed); u=g.random((rays,2)); i=np.arange(rays)+.5; ph=np.arccos(1-2*i/rays); th=np.pi*(1+5**.5)*i; D=np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],1); o=np.zeros(len(m.V))
    for q,(p,n) in enumerate(zip(m.V,m.N)):
        c=D@n; k=c>.05; s=Vector(p+n*.006); hit=0.
        for d,w in zip(D[k],c[k]):
            h=b.ray_cast(s,Vector(d),reach); dist=h[3]
            if dist is None and d[1]<-.02: t=(p[1]-ground)/-d[1]; dist=t if t<.35 else None  # close to the ground: dark
            if dist is None: hit+=w
            else: hit+=w*min(1,dist/reach)**1.2*.8
        o[q]=hit/max(1e-6,c[k].sum())
    return o
