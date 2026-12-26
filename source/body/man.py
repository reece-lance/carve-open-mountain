# the bare body in the game's own skeleton, in any pose
from mh import *
import re
NB=20; S=1.03
REST=np.array([[0,.98,0],[0,1.12,0],[0,1.6,0],[-.11,.95,0],[.11,.95,0],[-.11,.5,0],[.11,.5,0],[-.11,.04,0],[.11,.04,0],[-.22,1.435,0],[.22,1.435,0],[-.22,1.135,0],[.22,1.135,0],[-.22,.815,0],[.22,.815,0]])
def rot(q):
    x,y,z,w=np.asarray(q)/np.linalg.norm(q); return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def unit(v): return v/np.linalg.norm(v)
def frame(a,b,front):  # y up the limb (from b to a), z backwards
    y=unit(a-b); z=-front; z=unit(z-y*(z@y)); return np.stack([np.cross(y,z),y,z],1)
class Man:
    def __init__(s,sex='male',mix=None,scale=S,up=-.011):
        V,F,FG,UV,FT,J=obj(); mix=mix or {f'macrodetails/caucasian-{sex}-young':1,f'macrodetails/universal-{sex}-young-averagemuscle-averageweight':1}
        B=shape(V,mix); body=[f for f,g in zip(F,FG) if g=='body']; b=np.unique(np.concatenate(body)); y0=B[b,1].min(); X=(B-[0,y0,0])*.1*scale; X=X*[-1,1,-1]; X[:,1]+=up
        s.V=X; s.J={k:X[v].mean(0) for k,v in J.items()}; s.F=np.array(body); s.FG=FG; s.allF=F; s.used=b; s.UV=UV; s.FT=np.array([t for t,g in zip(FT,FG) if g=='body'])
        s.weigh()
    def weigh(s):
        W=np.zeros((len(s.V),NB)); y=s.V[:,1]
        def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
        TOR=np.zeros(len(s.V)); HD=np.zeros(len(s.V))
        for n,L in weights().items():
            i=np.array([a for a,_ in L],int); w=np.array([c for _,c in L]); side=(0 if n.endswith('.L') else 1); m=n.split('.')[0]
            if re.match('upperleg',m): W[i,3+side]+=w
            elif re.match('lowerleg',m): W[i,5+side]+=w
            elif re.match('foot|toe',m): W[i,7+side]+=w
            elif re.match('upperarm',m): W[i,9+side]+=w
            elif re.match('lowerarm',m): W[i,11+side]+=w
            elif re.match('wrist|metacarpal|finger',m): W[i,13+side]+=w
            elif re.match('shoulder01',m): W[i,9+side]+=w*.35; TOR[i]+=w*.65
            elif re.match('root|pelvis|spine|clavicle|breast',m): TOR[i]+=w
            elif m=='neck01': TOR[i]+=w*.7; HD[i]+=w*.3
            elif m=='neck02': TOR[i]+=w*.4; HD[i]+=w*.6
            else: HD[i]+=w
        k=ss(.93,1.33,y); W[:,0]+=TOR*(1-k); W[:,1]+=TOR*k; W[:,2]+=HD
        t=W.sum(1); W[t<1e-6,2]=1; s.W=W/W.sum(1,keepdims=True)
    def source(s):  # where each of our bones sits in the body as it comes: joint, frame, length to the next joint
        J=s.J; f=np.array([0,0,-1.]); o={}
        o[0]=(np.array([0,.98,.004]),np.eye(3),1); o[1]=(np.array([0,1.12,.0]),np.eye(3),1); o[2]=(np.array([0,1.6,-.012]),np.eye(3),1)
        for i,c in enumerate('lr'):
            H,K,A=J[c+'-upper-leg'],J[c+'-knee'],J[c+'-ankle']; o[3+i]=(H,frame(H,K,f),.45/np.linalg.norm(H-K)); o[5+i]=(K,frame(K,A,f),.41/np.linalg.norm(K-A))
            toe=J[c+'-foot-1']-A; toe[1]=0; toe=unit(toe); o[7+i]=(A,np.stack([np.cross([0,1,0],-toe),[0,1,0],-toe],1),1)
            Sh,E,Hn=J[c+'-shoulder'],J[c+'-elbow'],J[c+'-hand']; bendn=unit(np.cross(E-Sh,Hn-E)) # the crease of the elbow says which way the arm faces
            ya=unit(Sh-E); fr=np.cross(ya,bendn); fr=fr if fr@(Hn-E)>0 else -fr; o[9+i]=(Sh,frame(Sh,E,fr),.30/np.linalg.norm(Sh-E)); o[11+i]=(E,frame(E,Hn,fr),1); s.wrist=getattr(s,'wrist',{}); s.wrist[i]=(Hn,np.linalg.norm(E-Hn))
        return o
    def pose(s,J,Q,grip=True):
        o=s.source(); J=np.array(J); R=[rot(q) for q in Q]; T=np.zeros((NB,4,4)); T[:]=np.eye(4)
        def put(i,j,r,scale=1):
            M,F,_=o[i]; A=r@np.diag([1,scale,1])@F.T; T[i,:3,:3]=A; T[i,:3,3]=j-A@M
        for i in (0,1,2): put(i,J[i],R[i])
        for i in (3,4,5,6): put(i,J[i],R[i],o[i][2])
        for i in (7,8): put(i,J[i]+R[i]@np.array([0,.09,.015]),R[i])
        for i in (9,10): put(i,J[i],s.armframe(J[i],J[i+2],J[i+4]),o[i][2])
        for i in (11,12):
            k=i-11; put(i,J[i],s.armframe(J[i-2],J[i],J[i+2],1)); 
            w=J[i]+(J[i+2]-J[i])*(s.wrist[k][1]/np.linalg.norm(J[i+2]-J[i])); M=s.wrist[k][0]; A=T[i,:3,:3]; T[13+k,:3,:3]=A; T[13+k,:3,3]=w-A@M
        s.T=T; H=np.c_[s.V,np.ones(len(s.V))]; return np.einsum('vb,bij,vj->vi',s.W,T,H)[:,:3]
    def armframe(s,a,b,c,fore=0):  # the arm turns so that its elbow crease faces the way it is really bent
        y=unit(a-b) if not fore else unit(b-c); n=np.cross(b-a,c-b); n=unit(n) if np.linalg.norm(n)>1e-6 else np.array([1.,0,0]); fr=np.cross(unit(a-b),n); fr=fr if fr@(c-b)>0 else -fr; return frame(np.zeros(3),-y,fr)
