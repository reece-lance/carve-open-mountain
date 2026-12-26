# a gloved fist round a pole, made from the real hand
from rig import *; from field import *; from see import tris
from trimesh.smoothing import filter_taubin
import trimesh
def curl(r,side=0,a=(62,88,48),thumb=True):
    """the hand of one side with its fingers closed. returns points of the whole body mesh (only the hand is right), the line of the grip (a point and an upward direction) and the wrist"""
    c='lr'[side]; J={k[2:]:v for k,v in r.J.items() if k.startswith(c+'-')}; W=J['hand']; V=r.V.copy(); wt=weights(); S='.L' if side==0 else '.R'; mcp=[J[f'finger-{n}-1'] for n in (2,3,4,5)]; n=unit(np.cross(mcp[0]-W,mcp[3]-W)); tips=np.mean([J[f'finger-{k}-4'] for k in (2,3,4,5)],0); f=unit(np.mean(mcp,0)-W); 
    n=n if (tips-np.mean(mcp,0))@n>0 else -n  # out of the palm
    T={}; out=V.copy(); acc=np.zeros((len(V),3)); wsum=np.zeros(len(V))
    def rotm(p,ax,deg): R=Ro.from_rotvec(unit(ax)*np.radians(deg)).as_matrix(); M=np.eye(4); M[:3,:3]=R; M[:3,3]=p-R@p; return M
    tip={}
    for k in (2,3,4,5):
        M=np.eye(4); d=unit(J[f'finger-{k}-4']-J[f'finger-{k}-1']); ax=np.cross(d,n); s=1
        for q in (1,2,3): g=a[q-1]-[0,0,3,6,8,0][k]*(q==1)*(-1); M=M@rotm(J[f'finger-{k}-{q}'],ax,g); T[f'finger{k}-{q}{S}']=M.copy()
        tip[k]=(M@np.r_[J[f'finger-{k}-3'],1])[:3]
    u=unit(mcp[0]-mcp[3]); u=unit(u-f*(u@f)); M=np.eye(4)  # the thumb: out from the wrist, then across the closed fingers
    for q,t in ((1,(.80,.62,.02)),(2,(.60,.42,-.66)),(3,(.26,-.10,-.96))):
        p=(M@np.r_[J[f'finger-1-{q}'],1])[:3]; e=(M@np.r_[J[f'finger-1-{q+1}'],1])[:3]; a0=unit(e-p); a1=unit(f*t[0]+n*t[1]+u*t[2]); x=np.cross(a0,a1); M=rotm(p,x,np.degrees(np.arctan2(np.linalg.norm(x),a0@a1)))@M; T[f'finger1-{q}{S}']=M.copy()
    for name,L in wt.items():
        if not name.endswith(S) or not re.match('finger|wrist|metacarpal|lowerarm',name): continue
        i=np.array([q for q,_ in L],int); w=np.array([q for _,q in L]); M=T.get(name,np.eye(4)); acc[i]+=w[:,None]*(V[i]@M[:3,:3].T+M[:3,3]); wsum[i]+=w
    ok=wsum>.5; out[ok]=acc[ok]/wsum[ok][:,None]
    up=unit(mcp[0]-mcp[3]); g=np.mean([ (T[f'finger{k}-1{S}']@np.r_[J[f'finger-{k}-2'],1])[:3]+tip[k]+mcp[k-2] for k in (2,3,4,5)],0)/3; g=g-f*.017+n*.001
    return out,ok,g,up,W,f,n
def glove(r,side,thick=.0052,h=.0019):
    V,ok,g,up,W,f,n=curl(r,side); F=tris(r.F); k=ok[F].all(1); 
    # cut the forearm off a little above the wrist and close it, so there is an inside
    lo=np.minimum(V[ok].min(0),W)-.03; hi=V[ok].max(0)+.03; mn=W-f*.075; keep=((V[F]-mn)@f>-.02).all(1)&k; Vk,Fk=drop(V,F[keep]); m=trimesh.Trimesh(Vk,Fk,process=False); m.fill_holes(); lo=Vk.min(0)-.03; hi=Vk.max(0)+.03
    G=Grid(lo,hi,h); s=G.solid(np.asarray(m.vertices),np.asarray(m.faces)); X,Y,Z=G.pts(); P=np.stack(np.broadcast_arrays(X,Y,Z),-1); t=(P-W)@f
    s=gf(s-thick-.0010,1.1); s=np.minimum(s,gf(G.close(s,.0022),1.0)) 
    # the gauntlet: a wider cuff over the end of the sleeve
    c=np.sqrt(np.maximum(0,((P-W)**2).sum(-1)-t**2)); cf2=np.maximum(np.maximum(c-.0345+.0055*ss(-.006,-.018,t),t-.016),-.062-t); d=smin(s,cf2,.012); bd=np.maximum(np.abs(t-.004)-.010,np.abs(c-.0345)-.0045); d=np.minimum(d,bd)
    d=np.maximum(d,-.064-t); gx=np.linalg.norm(np.cross(P-g,up),axis=-1)-.0128; d=smax(d,-gx,.003)
    Vg,Fg=G.mesh(d,.6); Vg,Fg=biggest(Vg,Fg); tt=(Vg-W)@f; reg=np.full(len(Vg),'GLOVE',dtype='<U6'); reg[(tt<.0145)&(tt>-.0065)]='GLOVEX'; hh=(Vg-W)@n; mc=(Vg-W)@f; reg[(hh<-.020)&(mc>.050)&(mc<.085)&(np.abs((Vg-g)@up)<.030)]='GLOVEX'
    return Vg,Fg,reg,(g,up,W,f,n)
if __name__=='__main__':
    from see import *; r=Rig(); ims=[]
    V,ok,g,up,W,f,n=curl(r,1); J={k[2:]:v for k,v in r.J.items() if k.startswith('r-')}; print({k:[round(float((J[k]-W)@a),3) for a in (f,n,up)] for k in ('finger-1-1','finger-1-2','finger-1-3','finger-1-4','finger-2-1','finger-5-1')}); Vg,Fg,reg,_=glove(r,1); print(len(Fg),np.linalg.norm(g-W),(g-W)@f,(g-W)@n)
    st=trimesh.creation.cylinder(.012,.3,sections=16); R=np.stack([unit(np.cross(up,f)),unit(np.cross(up,np.cross(up,f))),up],1); Vs=st.vertices@R.T+g
    # look along: palm side, back, thumb side
    Q=np.stack([n,-f,np.cross(n,-f)],1); q=lambda v:(v-W)@Q
    F=tris(r.F); F=F[ok[F].all(1)]; cc=np.where((reg=='GLOVEX')[:,None],np.array([.6,.75,.85]),np.array([.25,.25,.27]))
    for parts in ([(q(V),F,(.6,.7,.86)),(q(Vs),st.faces,(.2,.2,.7))],[(q(Vg),Fg,cc),(q(Vs),st.faces,(.2,.2,.7))]):
        for y in (0,1.57,3.14,4.71): ims.append(shot(parts,y,w=330,h=360,ao=6,c=(0,-.05,0),dist=.9,fov=20))
    rowpic('/tmp/g.jpg',ims,4)
