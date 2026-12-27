# a slim touring pack: sits against the back of the jacket, with straps that lie on the cloth
from parts import *; from head import rbox,seg,ell; from scipy.spatial import cKDTree; from scipy.interpolate import CubicSpline
import trimesh
def noise(P,f,sd=0): X,Y,Z=np.broadcast_arrays(*P); k=f/9.; return crease((Y+.25*X)*k*2.6,X*k*1.1+sd,Z*k*1.1)*2-.6
def body(P,z0):
    X,Y,Z=P; ax=np.abs(X); z=Z-z0; full=np.broadcast(X,Y,Z).shape; reg=np.full(full,'BAG',dtype='<U6'); y=(Y-1.212)*1.09; taper=.012*ss(-.05,.22,y)+.010*ss(-.1,-.22,y)
    d=rbox((ax,y,z),(0,0,.058),(.128,.212,.058),.042)+taper; d=d-.0034*noise(P,55)*ss(.02,.05,z)-.0018*noise(P,120,3)*ss(.02,.05,z)
    bt=y<-.150; reg=np.where(bt,'BAGX',reg); d=d+.0012*np.where(np.abs(y+.150)<.004,1,0)
    # lid
    ld=rbox((ax,y,z),(0,.185,.066),(.118,.040,.062),.034)-.0030*noise(P,70,1); reg=np.where(ld<d,'BAG',reg); d=smin(d,ld,.004); 
    # front pocket with a curved zip
    pk=rbox((ax,y,z),(0,-.035,.112),(.092,.098,.028),.026)-.0030*noise(P,65,2)-.0012*noise(P,130,4); reg=np.where(pk<d,'BAG',reg); d=smin(d,pk,.004); zy=.040-.25*ax**2*4; gz=np.abs(y-zy); k=(z>.10)&(ax<.082); d=d+np.where(k,.0022*ss(.0045,.0025,gz)-.001*ss(.011,.009,gz),0); reg=np.where(k&(gz<.0030),'ZIP',reg)
    lz=np.abs(y-.170); k=(z>.05)&(ax<.125); d=d+np.where(k,.0022*ss(.0045,.0025,lz),0); reg=np.where(k&(lz<.0028),'ZIP',reg)
    # compression straps down each side, a daisy chain, a haul loop
    for yy in (-.095,.085):
        st=np.maximum(np.maximum(np.abs(y-yy)-.008,np.abs(rbox((ax,y,z),(0,0,.058),(.128,.212,.058),.042)+taper-.0012)-.0018),np.maximum(.02-z,z-.150)); st=np.maximum(st,.085-ax); reg=np.where(st<d,'BAGX',reg); d=np.minimum(d,st); bk=rbox((ax,y,z),(.1295,yy,.060),(.0055,.0125,.013),.003); reg=np.where(bk<d,'ZIP',reg); d=np.minimum(d,bk)
    dc=np.maximum(np.maximum(np.abs(ax-.052)-.0055,np.abs(pk-.0008)-.0016),np.abs(y+.035)-.080); reg=np.where((dc<d)&(z>.12),'BAGX',reg); d=np.where(z>.12,np.minimum(d,dc),d)
    hl=np.maximum(np.abs(np.sqrt(X**2+(y-.222)**2)-.022)-.0035,np.abs(z-.020)-.007); reg=np.where(hl<d,'BAGX',reg); d=np.minimum(d,hl)
    pl=rbox((X,y,z),(.0,.196,.1285),(.020,.0065,.004),.0015); reg=np.where(pl<d,'BAGO',reg); d=np.minimum(d,pl); return d*.75,reg
def ribbon(p,n,w,th,step=.006,round_=20):  # a strap along points p, lying on normals n
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; m=int(d[-1]/step)+2; q=np.linspace(0,d[-1],m); P=CubicSpline(d,p)(q); Nn=CubicSpline(d,n)(q); Nn/=np.linalg.norm(Nn,axis=1,keepdims=True); W=np.interp(q,d,w); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); S=np.cross(T,Nn); S/=np.linalg.norm(S,axis=1,keepdims=True); Nn=np.cross(S,T)
    a=np.linspace(0,2*np.pi,round_,endpoint=False)+(np.pi/4 if round_==4 else 0); c=np.sign(np.cos(a))*np.abs(np.cos(a))**.45; s=np.sign(np.sin(a))*np.abs(np.sin(a))**.6; V=(P[:,None]+S[:,None]*(c[None,:,None]*W[:,None,None]*.5)+Nn[:,None]*(s[None,:,None]*th*.5)).reshape(-1,3); k=len(a); F=[]
    for i in range(m-1):
        for j in range(k): A,B,C,D=i*k+j,i*k+(j+1)%k,(i+1)*k+j,(i+1)*k+(j+1)%k; F+=[[A,C,B],[B,C,D]]
    for e,fl in ((0,0),(m-1,1)): V=np.r_[V,P[e][None]]; z=len(V)-1; F+=[([z,e*k+j,e*k+(j+1)%k] if not fl else [z,e*k+(j+1)%k,e*k+j]) for j in range(k)]
    F=np.array(F); nn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); c0=V.mean(0); return V,(F if np.einsum('ij,ij->',nn,V[F[:,0]]-c0)>0 else F[:,::-1])
def hoodf(P):  # thrown back: a thick roll round the back of the collar, and the bag of it hanging behind
    X,Y,Z=P; x,z=X,Z+.004; ax=np.abs(x); a=np.arctan2(z,ax+1e-9); r=np.sqrt((x/1.12)**2+z**2); back=ss(-.6,1.1,a); ry=1.500+.022*back-.046*ss(.2,-.8,a); rr=.100+.012*back; th=(.021+.017*back-.012*ss(-.2,-.9,a))*(.42+.58*ss(-.62,.25,a)); d=np.sqrt((r-rr)**2+((Y-ry)/1.15)**2)-th; d=np.maximum(d,-.62-a)
    bag=np.sqrt((x/.112)**2+((Y-1.462+.25*(Z-.12))/.070)**2+((Z-.128)/.044)**2); bag=(bag-1)*.044; f=smin(d,bag,.030); w=np.sin(x*17+2*np.sin(Y*21+Z*9)); rg=lambda q:np.maximum(0,1-np.abs(q)*1.4)**1.3; X_,Y_,Z_=np.broadcast_arrays(X,Y,Z); f=f-.0062*crease((Y_+.35*np.abs(X_)-.2*Z_)*24,X_*9,Z_*9)*ss(-.02,.08,Z)-.0045*crease(np.arctan2(Z_,X_)*5.5,Y_*9,3.+0*X_)*back; f=np.maximum(f,.0-(np.sqrt(x**2+(Z+.012)**2)-.0835)); return f*.7,np.full(np.broadcast(X,Y,Z).shape,'YOKE',dtype='<U6')
def hood(s):
    T=s.bones(); V,F,_=HD.make(hoodf,(-.17,1.36,-.10),(.17,1.60,.20),.0028,1); JK=s.P['jacket']; tr=cKDTree(JK['at']); W=JK['W'][tr.query(V,8)[1]].mean(1); W[:,2]=0; W[:,1]=np.maximum(W[:,1],.5); W/=W.sum(1,keepdims=True); 
    def mark(P): x,y,z=P.T; return np.full(len(P),'YOKE',dtype='<U6'),-.0010*np.exp(-(x/.0016)**2)-.0009*np.exp(-((np.abs(x)-.062)/.0016)**2)
    s.add('hood',V@T[1][:3,:3].T+T[1][:3,3],F,W,mark,V,1.,900); s.P['hood']['slack']=.020*ss(.02,.15,V[:,2])*ss(1.60,1.44,V[:,1])
def pack(s):
    T=s.bones(); back=lambda V,b=1:(V-T[b][:3,3])@T[b][:3,:3]; JK=s.P['jacket']; Vj=back(JK['V']); V0=JK['at']; N=smooth_n(Vj,JK['F']); q=(np.abs(Vj[:,0])<.10)&(Vj[:,1]>1.06)&(Vj[:,1]<1.44)&(Vj[:,2]>0)&(np.abs(V0[:,0])<.2); z0=np.percentile(Vj[q,2],55)-.004; print('back at',z0,Vj[q,2].min(),Vj[q,2].max())
    V,F,_=HD.make(lambda P:body(P,z0),(-.17,.99,z0-.02),(.17,1.47,z0+.19),.0028,1); reg=body(tuple(V.T),z0)[1]; Vs=[V]; Fs=[F]; Rs=[reg]; Ws=[s.one(len(V),1)]; Lv=[]; Lf=[]; lo=0; nb=len(V); nf=len(F); k0=(np.abs(V0[:,0])<.26); tr=cKDTree(V0[k0]); o=len(V)
    press=[]
    def lay(path,w,th,lift,c='BAGX',ends=None,sides=8):
        nonlocal o,lo; path=np.array(path,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]; m=max(6,int(d[-1]/.022)); q=np.linspace(0,d[-1],m); pp=np.stack([np.interp(q,d,path[:,i]) for i in range(3)],1); dd,ii=tr.query(pp,10); I=np.nonzero(k0)[0][ii]; p=Vj[I].mean(1); n=N[I].mean(1); 
        for _ in range(3): p[1:-1]=(p[:-2]+2*p[1:-1]+p[2:])/4; n[1:-1]=(n[:-2]+2*n[1:-1]+n[2:])/4
        n/=np.linalg.norm(n,axis=1,keepdims=True); p=p+n*lift
        if ends: 
            if ends[0] is not None: p[0]=ends[0]
            if ends[1] is not None: p[-1]=ends[1]
        w=np.interp(q/d[-1],np.linspace(0,1,len(w)),w); a,b=ribbon(p,n,w,th,.021,sides); Lv.append(a); Lf.append(b+lo); lo+=len(a); A,B=ribbon(p,n,w,th); Vs.append(A); Fs.append(B+o); Rs.append(np.full(len(A),c,dtype='<U6')); press.append((p,n,w,th)); W=JK['W'][I[np.clip((cKDTree(p).query(A)[1]),0,len(p)-1)]].mean(1); Ws.append(W/W.sum(1,keepdims=True)); o+=len(A); return p,n
    for g in (-1,1):
        p,n=lay([(g*.072,1.39,.13),(g*.075,1.43,.12),(g*.078,1.475,.10),(g*.084,1.505,.03),(g*.092,1.475,-.06),(g*.105,1.40,-.11),(g*.118,1.30,-.13),(g*.135,1.21,-.12)],[.044,.050,.058,.060,.058,.052,.046,.040],.012,.0065,ends=(np.array([g*.070,1.375,z0+.012]),None))
        lay([(g*.135,1.225,-.12),(g*.155,1.15,-.10),(g*.185,1.09,-.03),(g*.180,1.06,.05),(g*.13,1.05,.11)],[.022,.022,.022,.022,.022],.004,.0085,'BAGX',ends=(None,np.array([g*.118,1.050,z0+.018])),sides=4)
    lay([(-.112,1.345,-.12),(0,1.35,-.145),(.112,1.345,-.12)],[.018,.018,.018],.004,.0110,'BAGX',sides=4)
    p,n=lay([(-.016,1.35,-.145),(.016,1.35,-.145)],[.026,.026],.009,.0125,'BAGO')
    # the straps are pulled tight: the cloth is pressed flat under them, and never comes up through them
    for p,n,w,th in press:
        m=len(p)*8; q=np.linspace(0,len(p)-1,m); g_=np.arange(len(p)); pp=np.stack([np.interp(q,g_,p[:,i]) for i in range(3)],1); nn=np.stack([np.interp(q,g_,n[:,i]) for i in range(3)],1); nn/=np.linalg.norm(nn,axis=1,keepdims=True); ww=np.interp(q,g_,w); t3=cKDTree(pp)
        k_=ss(.115,.045,t3.query(Vj)[0])*ss(.94,1.0,V0[:,1]); JW=JK['W']; q_=JW[:,0]*k_; JW[:,1]+=q_; JW[:,0]-=q_; kk_=.9*ss(.10,.035,t3.query(Vj)[0])[:,None]; qa_=JW[:,9:13]*kk_; JW[:,1]+=qa_.sum(1); JW[:,9:13]-=qa_  # a strap goes with the pack, and holds the cloth under it there too
        for _ in range(3): dd,ii=t3.query(Vj); r=Vj-pp[ii]; d=(r*nn[ii]).sum(1); la=np.linalg.norm(r-nn[ii]*d[:,None],axis=1); ok=(dd<.085)&(np.abs(d)<.07)&(N*nn[ii]).sum(1).__gt__(.2); lim=-(th*.5+.0030)+.30*np.maximum(0,la-ww[ii]*.5-.006); mv=np.where(ok&(d>lim)&(la<ww[ii]*.5+.030),d-lim,0); JK['slack']=JK['slack']*np.where((dd<.09)&(np.abs(d)<.05),ss(ww[ii]*.5-.004,ww[ii]*.5+.045,la),1); Vj=Vj-nn[ii]*(mv*ss(1.475,1.42,V0[:,1])*ss(.060,.085,np.abs(V0[:,0])+.1*(V0[:,1]<1.40)))[:,None]
    JK['V']=Vj@T[1][:3,:3].T+T[1][:3,3]
    V=np.concatenate(Vs); F=np.concatenate(Fs); R=np.concatenate(Rs); W=np.concatenate(Ws); W[nb:,1]+=W[nb:][:,[0,3,4]].sum(1); W[nb:,0]=W[nb:,3]=W[nb:,4]=0; t2=cKDTree(V); 
    def mark(P):
        i=t2.query(P)[1]; reg=R[i].copy(); m=i<nb; reg[m]=body(tuple(P[m].T),z0)[1]; return reg,np.zeros(len(P))
    s.add('pack',V@T[1][:3,:3].T+T[1][:3,3],F,W,mark,V,.9,1150); s.P['pack']['plus']=(nb,nf,np.concatenate(Lv)@T[1][:3,:3].T+T[1][:3,3],np.concatenate(Lf))
