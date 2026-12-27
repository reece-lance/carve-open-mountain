# every piece of a skier at full detail, standing in the ski stance. each piece: points, triangles, normals, who carries each point, and `mark(points)` saying what the cloth there is made of and how far a seam or zip stands out
from rig import *; from field import *; import head as HD, hand, boot as BT, gear2 as G2; from see import smooth_n, tris; from scipy.sparse import coo_matrix
def adj(n,F): e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; e=np.r_[e,e[:,::-1]]; e=np.unique(e,axis=0); return coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr()
def border(F):  # ordered open edges
    e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; k=np.sort(e,1); u,i,c=np.unique(k,axis=0,return_index=True,return_counts=True); return e[i[c==1]]
def halve(F,*A):  # every triangle into four; anything known at the corners is known half way
    e=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1); u,i=np.unique(e,axis=0,return_inverse=True); i=i.reshape(3,-1).T+len(A[0]); a,b,c=F.T; x,y,z=i.T; return (np.r_[np.c_[a,x,z],np.c_[x,b,y],np.c_[z,y,c],np.c_[x,y,z]],)+tuple(np.r_[q,(q[u[:,0]]+q[u[:,1]])/2] for q in A)
def soften(V,F,n,lam=.5):
    M=adj(len(V),F); b=border(F); bv=np.unique(b); B=adj(len(V),np.c_[b,b[:,:1]]) if len(b) else None; inn=np.ones(len(V),bool); inn[bv]=False; d=np.asarray(M.sum(1)).ravel(); 
    for _ in range(n):
        L=M@V/d[:,None]; W=V.copy(); W[inn]+=(L-V)[inn]*lam
        if len(bv): db=np.asarray(B.sum(1)).ravel()[bv]; W[bv]+=((B@V)[bv]/db[:,None]-V[bv])*lam
        V=W
    return V
def hems(V,F,n=30):  # draw the open edges into clean lines, and let the cloth beside them follow
    M=adj(len(V),F); d=np.asarray(M.sum(1)).ravel(); b=border(F); bv=np.unique(b); B=adj(len(V),np.c_[b,b[:,:1]]); db=np.asarray(B.sum(1)).ravel()[bv]; V0=V.copy(); V=V.copy()
    for i in range(n*2): V[bv]+=((B@V)[bv]/db[:,None]-V[bv])*(.55 if i%2==0 else -.565)
    D=V-V0; fix=np.zeros(len(V),bool); fix[bv]=True; k=np.zeros(len(V)); k[bv]=1
    for _ in range(8): L=M@D/d[:,None]; D[~fix]=L[~fix]*.96
    return V0+D
def spread(W,F,n): M=adj(len(W),F); d=np.asarray(M.sum(1)).ravel(); [W:=W*.4+.6*(M@W)/d[:,None] for _ in range(n)]; return W
def four(W):  # at most four carriers
    k=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,k,1); w/=w.sum(1,keepdims=True); return k,w
_G=np.random.default_rng(11).random((64,64,64)).astype(np.float32)*2-1
def vn(X,Y,Z):  # smooth random hills, with no pattern to them
    i=[np.floor(a).astype(int) for a in (X,Y,Z)]; f=[a-b for a,b in zip((X,Y,Z),i)]; f=[a*a*a*(a*(a*6-15)+10) for a in f]; o=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): o=o+_G[(i[0]+a)&63,(i[1]+b)&63,(i[2]+c)&63]*(f[0] if a else 1-f[0])*(f[1] if b else 1-f[1])*(f[2] if c else 1-f[2])
    return o
def crease(u,v,w,k=1.):  # u: across the creases, v and w: along them, all in creases to the unit. sharp crests, soft valleys, wandering about
    q=vn(v*.9+3,w*.9,u*.35)*.85; n=vn(u+q,v*.8+q*.5,w*.8+7); n2=vn(u*2.1+q*1.6+9,v*1.5,w*1.5+2); r=lambda n:np.clip(1-np.abs(n)*2.3,0,1)**1.7; m=np.clip(.55+vn(u*.33+5,v*.7,w*.7)*1.5,0,1); return (r(n)*m+.32*r(n2)*(1-.4*m))*k
def seam(d,w=.0016,deep=.0011): return -deep*np.exp(-(d/w)**2)
def line(P,a,b): a=np.array(a,float); b=np.array(b,float); t=np.clip(((P-a)@(b-a))/((b-a)@(b-a)),0,1); return np.linalg.norm(P-a-np.outer(t,b-a),axis=1),t
def pom(P): X,Y,Z=P; z=Z+.044; rng=np.sin(X*310)*np.sin(Y*290+1)*np.sin(Z*300+2); d=np.sqrt(X**2+(Y-1.852)**2+z**2)-.029-.0035*rng; return d*.7,np.full(np.broadcast(X,Y,Z).shape,'POM',dtype='<U6')
class Skier:
    def __init__(s,sex='male'):
        s.r=r=Rig(sex=sex); s.A=r.frames(*start()); s.B=ride(r); s.D=json.load(open('ride.json'))['ride']; s.J=np.array(s.D['J']); s.R=np.array([rot(q) for q in s.D['Q']]); s.P={}
    def bones(s):  # from the game's rest pose to the ski stance, one matrix a bone, exactly as the game works it out
        T=np.tile(np.eye(4),(NB,1,1)); 
        for i in range(15): T[i,:3,:3]=s.R[i]; T[i,:3,3]=s.J[i]-s.R[i]@REST[i]
        return T
    def rigid(s,b,V): T=s.bones()[b]; return V@T[:3,:3].T+T[:3,3]
    def add(s,name,V,F,W,mark,at,scale=1.,want=1000,detail=1.): s.P[name]=dict(V=V,F=F,W=W,mark=mark,at=at,scale=scale,want=want)
    def one(s,n,b): W=np.zeros((n,NB)); W[:,b]=1; return W
    # ---- clothes
    def cloth(s,name,file,mark,want,smooth=2,thick=.006):
        q=np.load(file); V,F,V0,W=q['V'].astype(float),q['F'],q['V0'].astype(float),q['W']; W[:,11]+=W[:,13]; W[:,12]+=W[:,14]; W[:,13:15]=0; W=spread(W,F,14); V=soften(V,F,1); V=hems(V,F,70); V0=hems(V0,F,70); F,V,V0,W=halve(F,V,V0,W); V=soften(V,F,smooth); 
        if name=='trousers': V=s.flare(V)
        if name=='jacket':
            V=s.cuffs(V); y0=V0[:,1]; tor=np.clip(W[:,[0,1,3,4]].sum(1),0,1)
            W0=W; z0=V0[:,2]; fr=ss(.03,-.07,z0); m=(W[:,1]*(ss(1.075,.955,y0)*(1-fr)+ss(1.16,.93,y0)*fr)*tor)[:,None]; W=W.copy(); W[:,0]+=m[:,0]; W[:,1]-=m[:,0]; t_=.62*ss(.95,.80,y0)*ss(.07,-.07,z0)*tor; R_=ss(-.08,.08,V0[:,0]); g_=np.maximum(np.stack([t_*(1-R_),t_*R_],1)-W[:,3:5],0); g_*=np.minimum(1,W[:,0]/np.maximum(g_.sum(1),1e-9))[:,None]; W[:,3:5]+=g_; W[:,0]-=g_.sum(1)  # the front of the hem is lifted by the thighs
            import os as _o; from scipy.spatial import cKDTree as _K; tq=np.load(_o.environ.get('TRO','trousers2.npz')); tW=spread(tq['W'].astype(float),tq['F'],14); td,ti=_K(tq['V0']).query(V0,6); tw=(tW[ti]/(td+.01)[...,None]).sum(1); tw/=tw.sum(1)[:,None]; bl=(ss(.96,.83,y0)*.85*tor)[:,None]; W=W*(1-bl)+tw*bl; W=spread(W,F,6)  # and all of the hem goes with whatever part of the trousers is under it, so that one never comes out through the other
             # below the waist it goes with the hips, not with the chest: otherwise it stands out behind like a tail when somebody bends
            h=W0[:,0]>.85; A_,B_=V0[h]-V0[h].mean(0),V[h]-V[h].mean(0); U_,_,Vt=np.linalg.svd(A_.T@B_); Q_=U_@np.diag([1,1,np.sign(np.linalg.det(U_@Vt))])@Vt  # how the hips are turned
            n=np.stack([V0[:,0]/.19**2,0*y0,(V0[:,2]-V0[h][:,2].mean())/.15**2],1); n/=np.linalg.norm(n,axis=1)[:,None]+1e-9; V=V+(n@Q_)*(tor*(.004*ss(1.10,1.0,y0)+.012*ss(.99,.84,y0)))[:,None]  # a bit of room round the waist, more at the hem. straight out from the middle, so that both sides of the hem go together

        V=s.bulk(name,V,F,V0,W,Q_ if name=='jacket' else None)
        if name=='trousers' and 'boot' in s.P:  # the cloth goes round the boots, never through them
            from scipy.spatial import cKDTree; b=s.P['boot']; bn=smooth_n(b['V'],b['F']); B=np.r_[b['V'],b['V']*[-1,1,1]]; N=np.r_[bn,bn*[-1,1,1]]; tr=cKDTree(B)
            for _ in range(4): d,i=tr.query(V); g=((V-B[i])*N[i]).sum(1); mv=np.where((d<.035)&(g<.005),.005-g,0)[:,None]*N[i]; mv=spread(mv,F,2); V=V+np.where((d<.045)[:,None],mv,0)*1.15
            V=soften(V,F,1)
        if name=='trousers' and 'jacket' in s.P:  # and under the hem of the jacket, never out through it
            from scipy.spatial import cKDTree; b=s.P['jacket']; bn=smooth_n(b['V'],b['F']); r=b['V']-np.array([0,0,s.J[0][2]]); k=(b['at'][:,1]<1.02)&(b['W'][:,[0,1,3,4]].sum(1)>.6)&((bn[:,0]*b['at'][:,0]/.19**2+bn[:,2]*b['at'][:,2]/.15**2)>0); B,N=b['V'][k],bn[k]; tr=cKDTree(B); up=ss(.785,.825,V0[:,1])
            for _ in range(16): d,i=tr.query(V,5); g=((V[:,None]-B[i])*N[i]).sum(2).max(1); mv=(np.where((d[:,0]<.08)&(g>-.018),-.018-g,0)*up)[:,None]*(lambda q:q/(np.linalg.norm(q,axis=1)[:,None]+1e-9))(N[i].mean(1)); mv=spread(mv,F,3); V=V+mv
            print('trousers outside the hem',int(((g>-.004)&(d[:,0]<.04)&(up>.9)).sum()),'deepest %.1f mm'%(g[(d[:,0]<.04)&(up>.9)].max()*1000))
        if name=='trousers': n=smooth_n(V,F); tk=ss(.76,.80,V0[:,1])[:,None]; V=V*(1-tk)+soften(V,F,30)*tk; n=smooth_n(soften(V,F,20),F); V=V-n*(.012*ss(.775,.81,V0[:,1])+.036*ss(.815,.86,V0[:,1]))[:,None]; k=(V0[F][:,:,1].max(1)<.925); u=np.unique(F[k]); m=np.zeros(len(V),int); m[u]=np.arange(len(u)); V,V0,W,F=V[u],V0[u],W[u],m[F[k]]
        if name=='jacket': k=(ss(.80,.86,y0)*ss(1.03,.95,y0)*ss(.06,-.02,V0[:,2])*tor)[:,None]; V=V*(1-k)+soften(V,F,24)*k  # no tight folds where the belly meets the thighs
        import hang as HG; mv,sl=HG.hang(s,name,V,W,say=False); V=V+mv; y0=V0[:,1]
        if name=='jacket': tor=np.clip(W[:,[0,1,3,4]].sum(1),0,1); sl=sl+tor*(.010*ss(1.34,1.16,y0)+.010*ss(1.0,.84,y0))*(1-.8*ss(1.02,.93,y0)*ss(.05,-.05,V0[:,2]));  # the front of the hem lies on the thighs: it has nowhere to drop to

        s.add(name,V,F,W,mark,V0,want=want); s.P[name]['thick']=thick; sl=spread(sl[:,None],F,6)[:,0]; s.P[name]['slack']=sl; s.P[name]['flat']=(tor>.5) if name=='jacket' else np.zeros(len(V),bool)  # flat: all of it drops as one, not the underneath further than the top
    def bulk(s,name,V,F,V0,W,Qh=None):
        """winter clothes stand well off whoever is in them: padding, air, and folds you can see from across the piste"""
        n=smooth_n(soften(V,F,45),F); x0,y0,z0=V0.T; T=s.bones(); hill=lambda f,k:np.sin(x0*f*1.3+k)*np.sin(y0*f*.8+k*2.1)*.5+np.sin(z0*f*1.7+k*3.3+y0*f*.5)*.5
        if name=='jacket':
            aw=np.clip(W[:,9:13].sum(1),0,1); arm=.020*ss(.86,1.0,y0)+.010*ss(1.33,1.42,y0)-.002; tor=.013+.012*np.exp(-((y0-1.03)/.12)**2)
            tor=tor*ss(1.515,1.44,y0); V=V+n*(arm*aw+tor*(1-aw))[:,None]
            r=np.stack([x0/.19**2,0*y0,(z0-.01)/.15**2],1); r/=np.linalg.norm(r,axis=1)[:,None]+1e-9; up=np.array([0,1.,0])@Qh; t=(1-aw)
            V=V-(r@Qh)*(t*(.004*ss(.90,.815,y0)))[:,None]+up*(t*.010*ss(.99,.82,y0))[:,None]  # drawn in at the hem, and no longer than it need be: a jacket, not a frock
            for b,side in((11,-1),(12,1)): a=np.array([0,1.,0])@T[b][:3,:3].T; V=V+a*(((x0*side)>0)*aw*.024*ss(.95,.85,y0))[:,None]  # the cuff stops short of the pole
            ring=lambda c,w,l,a,p:a*np.exp(-((y0-c)/w)**2)*np.sin((y0-c)/l*2*np.pi+1.6*hill(9,p)+p)
            f=aw*(ring(1.12,.075,.058,.0062,.4)+ring(.93,.06,.045,.0045,2.))+(1-aw)*(ring(.965,.075,.066,.0050,1.)+ring(1.30,.12,.12,.0030,3.)*ss(.0,.06,np.abs(z0)))
            V=V+n*(f+.0035*hill(16,.7))[:,None]
        else:
            sx=np.where(x0<0,-1,1); inn=np.clip(-n[:,0]*sx,0,1); th=ss(.42,.60,y0)*ss(.93,.84,y0); d=.012+.008*np.exp(-((y0-.50)/.13)**2)+.004*ss(.4,.2,y0)+.016*inn*th; d=d*ss(.86,.76,y0); V=V+n*d[:,None]
            V=V-np.array([0,1.,0])*(.050*np.exp(-(x0/.055)**2)*ss(.70,.80,y0)*ss(.93,.86,y0))[:,None]  # and cut low between the legs
            for b,side in((5,-1),(6,1)): a=np.array([0,-1.,0])@T[b][:3,:3].T; V=V+a*(((x0*side)>0)*.050*ss(.36,.13,y0))[:,None]  # long enough to stand on the boots
            ring=lambda c,w,l,a,p:a*np.exp(-((y0-c)/w)**2)*np.sin((y0-c)/l*2*np.pi+1.9*hill(8,p)+p*sx)
            V=V+n*(ring(.24,.085,.060,.0075,.6)+ring(.50,.09,.075,.0055,1.7)+ring(.72,.05,.06,.004,2.6)*ss(.80,.72,y0)+.004*hill(13,1.1)*ss(.80,.70,y0))[:,None]
        return V
    def flare(s,V):  # the legs are cut wide from the knee down, to go over the boots
        J=s.A[0]; k=(V[:,0]>0).astype(int); K,A=J[5+k],J[7+k]; d=A-K; t=np.clip(((V-K)*d).sum(1)/(d*d).sum(1),0,1.4); c=K+d*t[:,None]; r=V-c; r-=d*((r*d).sum(1)/(d*d).sum(1))[:,None]; l=np.linalg.norm(r,axis=1)+1e-9; V=V+r/l[:,None]*((.011*ss(.10,.60,t)+.014*ss(.70,1.02,t))*ss(.16,.05,l-.02))[:,None]; q=V-K; V[:,0]+=np.clip(q[:,0]/.06,-1,1)*.014*np.exp(-((q[:,1]/.13)**2+(q[:,2]/.12)**2)); return V
    def cuffs(s,V):  # the ends of the sleeves hang clear of the gloves inside them
        J=s.A[0]; k=(V[:,0]>0).astype(int); E,H=J[11+k],J[13+k]; d=H-E; l=np.linalg.norm(d,axis=1); d=d/l[:,None]; t=((V-E)*d).sum(1); c=E+d*t[:,None]; r=V-c; n=np.linalg.norm(r,axis=1)+1e-9; g=ss(-.105,-.055,t-l)*(n<.12)*(np.abs(V[:,0])>.17); w=np.maximum(n,.0425+.10*np.maximum(n-.030,0)*(n<.0425)); return c+r/n[:,None]*(n*(1-g)+w*g)[:,None]
    def arm(s,P):  # for points of a sleeve: how far down the arm (0 shoulder, 1 elbow, 2 wrist), how far round, how far out
        J=s.A[0]; k=(P[:,0]>0).astype(int); S,E,H=J[9+k],J[11+k],J[13+k]; u=(E-S); lu=np.linalg.norm(u,axis=1); f=H-E; lf=np.linalg.norm(f,axis=1); tu=((P-S)*u).sum(1)/lu**2; tf=((P-E)*f).sum(1)/lf**2; low=tf>0; t=np.where(low,1+tf,np.minimum(tu,1)); ax=np.where(low[:,None],f/lf[:,None],u/lu[:,None]); o=np.where(low[:,None],E,S); q=P-o; q=q-ax*(q*ax).sum(1)[:,None]; rad=np.linalg.norm(q,axis=1); out=np.stack([np.where(k,1.,-1.)*.73,np.full(len(P),.68),0*rad],1); out-=ax*(out*ax).sum(1)[:,None]; out/=np.linalg.norm(out,axis=1,keepdims=True); fr=np.cross(ax,out)*np.where(k,1,-1)[:,None]; return t,np.arctan2((q*fr).sum(1),(q*out).sum(1)),rad,lf
    def jacket_mark(s,P):
        x,y,z=P.T; ax=np.abs(x); reg=np.full(len(P),'TOP',dtype='<U6'); h=np.zeros(len(P)); t,an,rad,lf=s.arm(P); J=s.A[0]; sl=(t>.12)&(rad<.125)&(ax>.215-.0*y); body=~sl; front=z<-.0
        # panels: across the shoulders and down the outside of the arm, under the arms, the lower body, the forearms
        fb=ss(-.03,.03,z); R0=lambda c,k:np.where(c,k,reg)
        yk=(1.352-.045*(ax/.2)**1.6)*(1-fb)+(1.318+.030*(ax/.2)**2)*fb; ty=.50+.16*np.cos(an-.25); dy=np.where(sl,(ty-t)*.3,y-yk); inn=sl&(np.abs(an)>1.9); yoke=(dy>0)&~inn; reg=R0(yoke,'YOKE'); h+=np.where(~inn,seam(dy,.0017,.0014)-.0004*np.exp(-((dy-.005)/.0011)**2)-.0004*np.exp(-((dy+.005)/.0011)**2),0)
        zc=.004+.030*(1.2-y); wd=.040+.030*ss(1.25,.85,y); ds=np.abs(z-zc)-wd; sd=body&(ax>.10)&(y<yk-.03)&(ds<0); reg=R0(sd&~yoke,'SIDE'); h+=np.where(body&(ax>.10)&~yoke,seam(ds,.0016,.0012),0)
        yb=1.030+.055*ss(.02,.17,ax)*(1-.4*fb); reg=R0(body&(y<yb)&~sd,'LOW'); h+=np.where(body&~sd,seam(y-yb,.0016,.0012)-.0004*np.exp(-((y-yb-.005)/.0011)**2),0)
        te=1.30+.17*np.cos(an-.9); reg=R0(sl&(t>te),'CUFF'); h+=np.where(sl,seam((t-te)*.3,.0016,.0012)-.0004*np.exp(-(((t-te)*.3+.005)/.0011)**2),0)
        d=np.abs(np.abs(an)-np.pi)*rad; h+=np.where(sl,seam(d,.0017),0)
        # the front: storm flap, zip, chest pocket, hand pockets
        fz=front&(ax<.05); h+=np.where(fz,.0016*ss(.021,.019,ax),0); h+=np.where(fz,seam(ax-.0165,.0010,.0006),0); reg[fz&(ax<.0036)&(y>.865)]='ZIP'; h+=np.where(fz&(ax<.0045),-.0012,0)
        for a,b in (((.070,1.315),(.074,1.165)),((-.098,1.010),(-.150,.905)),((.098,1.010),(.150,.905))):
            q=np.array([a,b]); d,tt=line(np.c_[x,y],q[0],q[1]); k=front&body; h+=np.where(k,.0011*ss(.0105,.0090,d)-.0018*ss(.0034,.0024,d),0); pass
        g_=lambda a,b:np.exp(-(a/b)**2); bk=ss(-.02,.05,z); am=np.where(sl,.0014+.0036*g_(t-1.02,.26)+.0026*g_(t-1.78,.20)+.0016*g_(t-.30,.18),.0009+.0034*g_(y-1.055,.085)+.0022*g_(y-.90,.07)+.0030*g_(ax-.165,.055)*g_(y-1.27,.10)+.0012*bk*g_(y-1.20,.12))*np.where(yoke,.75,1)*np.where(fz,.35,1)
        L1=np.where(sl,(t*.31+.018*np.cos(an-.6))*31,(y+.32*ax*np.where(y>1.12,1,-.35)+.03*np.sin(x*9))*29); h+=np.where(front,.16,.30)*am*crease(L1,np.where(sl,an*1.2+(x>0)*9,x*8),np.where(sl,2.,z*8))
        # hem, cuffs, collar
        hem=.800+.10*np.clip(-z,-.1,.12); h+=np.where(body,seam(y-hem-.024,.0012,.0008)+.0008*ss(.026,.022,y-hem),0); ct=(2-t)*lf; k=sl; h+=np.where(k,seam(ct-.055,.0016),0)+np.where(k&(ct<.054),.0008,0); tab=k&(np.abs(ct-.034)<.013)&(an>-.5)&(an<1.3); reg[tab]='TRIM'; h+=np.where(tab,.0018,0)
        nb=np.sqrt(x**2+(z+.012)**2); cb=1.505-.18*np.clip(-z-.02,0,.1); h+=np.where((nb<.125)&(y>1.42),seam(y-cb,.002,.0016),0); h+=np.where((nb<.12)&(y>1.42),seam(y-1.578+.12*np.clip(-z-.02,0,.1),.0012,.0007),0)
        return reg,h
    def trouser_mark(s,P):
        x,y,z=P.T; reg=np.full(len(P),'LEG',dtype='<U6'); h=np.zeros(len(P)); J=s.A[0]; k=(x>0).astype(int); H,K,A=J[3+k],J[5+k],J[7+k]; t=np.clip((H[:,1]-y)/(H[:,1]-K[:,1]),-1,1); t2=np.clip((K[:,1]-y)/(K[:,1]-A[:,1]),0,1.3); c=np.where((y>K[:,1])[:,None],H+(K-H)*t[:,None],K+(A-K)*t2[:,None]); q=P-c; an=np.arctan2(-q[:,2],q[:,0]*np.sign(x+1e-9)); r=np.hypot(q[:,0],q[:,2])  # 0 on the outside of the leg, a quarter turn at the front
        d=an*r; h+=seam(d,.0016,.0014)-.0004*np.exp(-((d-.005)/.0011)**2); h+=np.where(np.abs(an)>2,seam((np.abs(an)-np.pi)*r,.0017),0)
        for yy in (K[:,1]+.085,K[:,1]-.095): h+=np.where((an>.2)&(an<2.6),seam(y-yy-.02*np.sin((an-.2)*1.3),.0016),0)
        kn=(an>.25)&(an<2.5)&(np.abs(y-K[:,1])<.085); h+=np.where(kn,.0005,0)
        a=np.array([.055,.80]); b=np.array([.010,.67]); u=np.c_[d-.02,y]; dd,_=line(u,a,b); fr=(an>-.2)&(an<1.4); h+=np.where(fr,.0011*ss(.0105,.0090,dd)-.0018*ss(.0034,.0024,dd),0); pass
        g_=lambda a,b:np.exp(-(a/b)**2); ky=K[:,1]; bh=.5-.5*np.cos(an-np.pi*.5+np.pi); am=.0012+.0034*g_(y-ky+.01,.075)*(.35+.9*bh)+.0046*g_(y-.215,.075)+.0018*g_(y-.80,.08)+.0014*g_(y-.62,.10); h+=am*crease((y+.045*np.cos(an-1.0)+.022*np.sin(an*2+y*9))*30,an*1.15+(x>0)*11,y*3.)
        g=(np.abs(an)>2.0)&(y<.30-.05*np.cos((np.abs(an)-2.0)*2.6)); h+=np.where(np.abs(an)>1.9,seam(y-.30+.05*np.cos((np.abs(an)-2.0)*2.6),.0016),0)*(np.abs(an)>2.0); h+=seam(y-.158,.0012,.0008); h+=np.where(z<0,seam(x,.0018)*(y>.80),seam(x,.0018)*(y>.80)); return reg,h
    # ---- the hard things and the head
    def fields(s,name,fn,lo,hi,h,keep,b,want,scale=1.,smooth=.5):
        V,F,_=HD.make(fn,lo,hi,h,keep,smooth); s.add(name,s.rigid(b,V),F,s.one(len(V),b),lambda P:(fn(tuple(P.T))[1],np.zeros(len(P))),V,scale,want)
    def drawn(s,name,fine,light,b,mark,scale):  # a piece made of clean surfaces: the light one is the same drawing with fewer lines
        V,F,Rg=G2.join(fine); v,f,rg=G2.join(light); from scipy.spatial import cKDTree; tr=cKDTree(V[F].mean(1)); s.add(name,s.rigid(b,V),F,s.one(len(V),b),lambda P:mark(P,Rg[tr.query(P)[1]]),V,scale,len(f)); s.P[name]['low']=(s.rigid(b,v),f); s.P[name]['freg']=Rg; s.P[name]['mark2']=mark
    def head(s):
        plain=lambda P,reg:(reg,np.zeros(len(P))); S,L=G2.shell(192,40),G2.shell(56,11)
        s.drawn('helmet',[(S[0],S[1],'HAT')]+G2.pads(50)+[G2.strap(140)],[(L[0],L[1],'HAT')]+G2.pads(14)+[G2.strap(40)],2,G2.helmet_mark,1.9); s.drawn('goggles',G2.goggles(140,12)+G2.clips(),G2.goggles(40,4)+G2.clips(),2,plain,1.6)
        s.drawn('beanie',[G2.beanie(230,40),G2.strap(140,G2.knit,.0092)],[G2.beanie(44,8),G2.strap(36,G2.knit,.0092)],2,G2.knit_mark,1.5)
        s.fields('hair',HD.hair,(-.06,1.3,.0),(.06,1.67,.19),.0019,2,2,320,1.2); s.fields('pom',lambda P:pom(P),(-.05,1.78,-.10),(.05,1.90,.01),.0016,1,2,200,1.2)
        # the face mask: the shape of the face under it, but as cloth lies over a nose and a chin
        r=s.r; V=r.V+REST[2]-r.src[2][0]; F=tris(r.F); q=V[F]; c=q.mean(1); k=(q[:,:,1].min(1)>1.475)&(np.abs(q[:,:,0]).max(1)<.14)&(q[:,:,1].max(1)<1.752)&~((np.abs(c[:,0])<.075)&(np.abs(c[:,1]-1.690)<.036)&(c[:,2]<-.10)); u=np.unique(F[k]); m=np.zeros(len(V),int); m[u]=np.arange(len(u)); V,W,F=V[u],r.W[u],m[F[k]]; F,V,W=halve(F,V,W); M=adj(len(V),F); dg=np.asarray(M.sum(1)).ravel(); bd=np.unique(border(F)); y=V[:,1]; wt=(ss(1.685,1.66,y)*ss(-.06,-.10,V[:,2])*.9+.25)[:,None]; wt[bd]=0
        for _ in range(26): V=V+((M@V)/dg[:,None]-V)*wt
        n=smooth_n(V,F); V=V+n*(.0050-.0150*ss(1.555,1.505,V[:,1]))[:,None]; F,V,W=halve(F,V,W); V=soften(V,F,1); F,V,W=halve(F,V,W); n=smooth_n(V,F); x,y,z=V.T; ax=np.abs(x); lo=ss(1.60,1.56,y); fr=ss(-.03,-.10,z)
        w=np.sin(x*23+y*31+2.1*np.sin(y*24+z*19)); rg=lambda a:np.maximum(0,1-np.abs(a)*1.5)**1.4
        d=lo*(.0052*rg(np.sin(y*118+w*1.5+x*14))+.0026*rg(np.sin(y*205-x*52+w*2)))+(1-lo)*fr*(.0034*rg(np.sin((y-1.60)*95+ax*44+w*.8))*ss(.012,.045,ax)+.0016*rg(np.sin(y*150-ax*70+w)))*ss(1.668,1.64,y); V=V+n*d[:,None]; V=soften(V,F,1)
        def mark(P):
            x,y,z=P.T; ax=np.abs(x); reg=np.full(len(P),'NECK',dtype='<U6'); h=.00035*np.sin(x*2600)*np.sin(y*2600)*0; line=1.640-.020*ss(.0,.05,z)+.050*ss(-.028,-.055,z); hr=(y>line)&(z>-.020); reg[hr]='HAIR'; h=h+np.where(hr,.0012*np.sin(x*520+7*np.sin(y*90))*np.sin(y*260+3*np.sin(x*140+z*160)),0); h+=np.where(~hr,seam(x,.0014,.0009)*(z>-.0),0); return reg,h
        T=s.bones(); s.add('face',np.einsum('vb,bij,vj->vi',W/W.sum(1,keepdims=True),T,np.c_[V,np.ones(len(V))])[:,:3],F,W,mark,V,1.5,1100)
    def hands(s):
        for k in (1,):
            V,F,reg,(g,up,W0,f,n)=hand.glove(s.r,k); T=s.r.grip[k][0]; t=(V-W0)@f; w=ss(.012,-.040,t); W=np.zeros((len(V),NB)); W[:,13+k]=1-w; W[:,11+k]=w
            def mark(P,W0=W0,f=f,n=n,g=g,up=up):
                q=P-W0; a=q@f; b=q@n; c=(P-g)@up; reg=np.full(len(P),'GLOVE',dtype='<U6'); h=np.zeros(len(P)); back=b<-.012; reg[(np.abs(a-.004)<.0085)]='GLOVEX'; h+=np.where(np.abs(a-.004)<.0085,.0012,0); reg[(np.abs(a-.004)<.0085)&(np.abs(c)<.012)&back]='ZIP'
                pn=back&(a>.040)&(a<.098)&(np.abs(c)<.034-.10*np.abs(a-.069)**1.0*.2); dp=np.minimum(np.minimum(a-.040,.098-a),.034-np.abs(c)); h+=np.where(back,.0014*ss(-.0005,.0015,dp),0); 
                for k in (-.021,0,.021): h+=np.where(back&(a>.035)&(a<.105),-.0016*np.exp(-((c-k)/.0017)**2),0)
                for k in (.058,.078): h+=np.where(back,-.0011*np.exp(-((a-k)/.0015)**2)*ss(0,.002,dp),0)
                h+=np.where(a<-.004,-.0010*np.exp(-(((a+.022)/.0016))**2),0); return reg,h
            s.add('glove',V@T[:3,:3].T+T[:3,3],F,W,mark,V,1.6,900)
    def gear(s):  # what the boots are clipped into: one ski binding, one snowboard binding, and the boot for a board
        import bind as BD; from boot import soft
        V,F,_=HD.make(BD.ski,*BD.SKI,9); s.add('bind',V+[.11,0,0],F,s.one(len(V),17),lambda P:(BD.ski(tuple(P.T))[1],np.zeros(len(P))),V,.95,1150); s.P['bind']['twin']=([-1,1,1],{17:16})
        V,F,_=HD.make(BD.board,*BD.BOARD,9); a=.2; c,q=np.cos(a),np.sin(a); s.add('strapin',np.c_[-V[:,0]*c+V[:,2]*q,V[:,1],-V[:,0]*q-V[:,2]*c+.27],F,s.one(len(V),15),lambda P:(BD.board(tuple(P.T))[1],np.zeros(len(P))),V,.70,1150); s.P['strapin']['twin']=([1,1,-1],{})
        k=1; A=s.J[7+k]+[0,.09,.015]; sh=unit(s.J[5+k]-A); fn=lambda P:soft(P,sh); V,F,_=HD.make(fn,(-.08,-.095,-.215),(.08,.30,.14),.0020,1); t=V@sh; b=ss(.02,.09,t-.25*np.maximum(0,-V[:,2]-.03)); W=np.zeros((len(V),NB)); W[:,7+k]=1-b; W[:,5+k]=b; s.add('soft',V+A,F,W,lambda P:((lambda g:np.where(g=='METAL','STRAP',g))(fn(tuple(P.T))[1]),np.zeros(len(P))),V,1.0,1000)
    def boots(s):
        k=1; A=s.J[7+k]+[0,.09,.015]; sh=unit(s.J[5+k]-A); fn=lambda P:BT.boot(P,sh); V,F,_=HD.make(fn,(-.075,-.09,-.21),(.075,.27,.13),.0020,1); t=V@sh; b=ss(.0,.05,t-.25*np.maximum(0,-V[:,2]-.03)); W=np.zeros((len(V),NB)); W[:,7+k]=1-b; W[:,5+k]=b
        def mark(P): g=fn(tuple(P.T))[1]; g=np.where(g=='BOOTC','BOOT',g); return np.where(g=='STRAPB','ZIP',g),np.zeros(len(P))
        s.add('boot',V+A,F,W,mark,V,1.15,900)
