from man import *; from scipy.spatial.transform import Rotation as Ro, Slerp
PAR={0:None,1:0,2:1,3:0,4:0,5:3,6:4,7:5,8:6,9:1,10:1,11:9,12:10,13:11,14:12}
class Rig(Man):
    """frames: for every bone a joint and a full set of axes (x right, y back up the limb, z behind)"""
    def __init__(s,**k): super().__init__(**k); s.src=s.source()
    def frames(s,J,Q):
        J=np.array(J,float)[:15].copy(); R=np.array([rot(q) for q in Q[:15]])
        for i in (7,8): J[i]=J[i]+R[i]@np.array([0,.09,.015])
        for i in (9,10): R[i]=s.armframe(J[i],J[i+2],J[i+4]); R[i+2]=s.armframe(J[i],J[i+2],J[i+4],1); w=J[i+2]+unit(J[i+4]-J[i+2])*s.wrist[i-9][1]; J[i+4]=w; R[i+4]=R[i+2]
        return J,R
    def between(s,A,B,t):
        (Ja,Ra),(Jb,Rb)=A,B; R=np.empty_like(Ra); J=np.empty_like(Ja)
        for i in range(15):
            R[i]=Slerp([0,1],Ro.from_matrix([Ra[i],Rb[i]]))(t).as_matrix(); p=PAR[i]
            if p is None: J[i]=Ja[i]*(1-t)+Jb[i]*t
            else: J[i]=J[p]+R[p]@((Ra[p].T@(Ja[i]-Ja[p]))*(1-t)+(Rb[p].T@(Jb[i]-Jb[p]))*t)
        return J,R
    def mats(s,Fr):
        J,R=Fr; T=np.zeros((NB,4,4)); T[:]=np.eye(4)
        for i in range(15):
            if i<13: M,F,sc=s.src[i]
            else: M=s.wrist[i-13][0]; F=s.src[i-2][1]; sc=1
            if i<3 or 7<=i<9: sc=1
            A=R[i]@np.diag([1,sc,1])@F.T; T[i,:3,:3]=A; T[i,:3,3]=J[i]-A@M
        return T
    def skin(s,Fr,V=None,W=None):
        V=s.V if V is None else V; W=s.W if W is None else W; return np.einsum('vb,bij,vj->vi',W,s.mats(Fr),np.c_[V,np.ones(len(V))])[:,:3]
def start():  # an easy A-shaped stand to cut the clothes on
    J=REST.copy(); Q=np.tile([0,0,0,1.],(15,1)); J[3:5,1]=.95
    for k,d in enumerate((-1,1)):
        J[3+k]=[d*.1,.95,0]; f=np.array([d*.15,.04,0]); J[7+k]=f; a=f+[0,.09,.015]; h=np.array([d*.05,.1,-1]); J[5+k]=mid(J[3+k],a,.45,.41,h)
        for i,b in ((3+k,J[5+k]),(5+k,a)): Q[i]=Ro.from_matrix(frame(J[i],b,unit(h))).as_quat()
        J[9+k]=[d*.188,1.425,0]; e=J[9+k]+.3*unit(np.array([d*.68,-.73,.03])); J[11+k]=e; J[13+k]=e+.32*unit(np.array([d*.52,-.74,-.42]))
    return J,Q
def mid(a,c,l1,l2,hint):
    t=c-a; d=min(np.linalg.norm(t),(l1+l2)*.998); t=unit(t); x=(l1*l1-l2*l2+d*d)/(2*d); h=np.sqrt(max(0,l1*l1-x*x)); b=hint-t*(hint@t); return a+t*x+unit(b)*h
def ride(r,D=None):  # the ski stance, with the hands properly round the poles
    import hand; D=D or json.load(open('work/ride.json'))['ride']; J,R=r.frames(D['J'],D['Q']); r.grip={}
    for k in (0,1):
        V,ok,g,up,W,f,n=hand.curl(r,k); d=-1 if k==0 else 1; Rh=rot(D['Q'][18+k]); Jh=np.array(D['J'][13+k]); uw=Rh@np.array([0,1.,0]); nw=np.array([-d*1.,-.22,.0]); nw=unit(nw-uw*(nw@uw))
        nl=unit(n-up*(n@up)); src=np.stack([np.cross(up,nl),up,nl],1); dst=np.stack([np.cross(uw,nw),uw,nw],1); A=dst@src.T
        tw=A@f; want=np.cross(nw,tw); A=Ro.from_rotvec(nw*np.radians(20)*(1 if (Ro.from_rotvec(nw*.1).as_matrix()@tw)[1]>tw[1] else -1)).as_matrix()@A  # held loosely: the pole leans back out of the fist
        T=np.eye(4); T[:3,:3]=A; T[:3,3]=Jh-A@g; w=(T@np.r_[W,1])[:3]; r.grip[k]=(T,V,ok,g,up,W,f,n)
        F=r.src[11+k][1]; J[13+k]=w; R[13+k]=A@F; el=J[11+k]; R[11+k]=r.armframe(J[9+k],el,w,1); R[9+k]=r.armframe(J[9+k],el,w)
    return J,R
if __name__=='__main__':
    from see import *; r=Rig(); D=json.load(open('ride.json'))['ride']; A=r.frames(*start()); B=r.frames(D['J'],D['Q']); ims=[]
    for t in (0,.33,.66,1): V=r.skin(r.between(A,B,t)); ims+=[shot([(V,r.F,(.62,.7,.86))],y,w=300,h=560,ao=4,c=(0,.9,0),dist=4.6) for y in (0,1.2)]
    rowpic('/tmp/r.jpg',ims)
