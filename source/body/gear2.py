# headgear drawn as clean surfaces rather than carved: a helmet, big round goggles that sit tight under it, a strap, ear pads, a knitted hat. everything in the head's own space at rest
from field import *; from see import smooth_n
C0=np.array([0,1.708,-.044]); LC=np.array([0,1.685,-.054]); LR=np.array([.121,.112,.139]); GY=1.6875
def grid(P,wrap=True):  # P: rows x cols x 3
    r,c=P.shape[:2]; F=[]; idx=np.arange(r*c).reshape(r,c); a=idx[:-1]; b=idx[1:]; 
    if wrap: a2,b2=np.roll(a,-1,1),np.roll(b,-1,1)
    else: a,a2,b,b2=a[:,:-1],a[:,1:],b[:,:-1],b[:,1:]
    F=np.r_[np.stack([a.ravel(),b.ravel(),a2.ravel()],1),np.stack([a2.ravel(),b.ravel(),b2.ravel()],1)]; return P.reshape(-1,3),F
def facing(V,F,c):  # make every triangle look away from c
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); m=V[F].mean(1)-c; f=(n*m).sum(1)<0; F=F.copy(); 
    if f.mean()>.5: F=F[:,::-1]
    return F
def ring(n,g=0.):  # the outline of the lens, seen from the front. g: how much bigger
    t=np.linspace(0,2*np.pi,n,endpoint=False); t=t+.12*np.sin(4*t)*-1*.5; c,s=np.cos(t),np.sin(t); q=2/3.3; x=(.0925+g)*np.sign(c)*np.abs(c)**q; y=(.0545+g)*np.sign(s)*np.abs(s)**q; y=np.where(s<0,y+.0165*np.exp(-(np.abs(x)/.030)**2.4)+.005*np.exp(-((np.abs(x)-.060)/.03)**2)*0,y+.002*np.cos(x*17)); return x,y+GY
def onlens(x,y,o=0.):
    R=LR+o; k=1-(x/R[0])**2-((y-LC[1])/R[1])**2; return np.stack([x,y,LC[2]-R[2]*np.sqrt(np.maximum(k,.02))],-1)
def onface(x,y): k=1-(x/.100)**2-((y-1.684)/.135)**2; return np.stack([x,y,-.048-.102*np.sqrt(np.maximum(k,.03))],-1)
def goggles(n=44,m=5):
    cx,cy=0,GY; x,y=ring(n); rows=[]; 
    for r in np.linspace(0,1,m+1)[1:]: rows.append(onlens(cx+(x-cx)*r,cy+(y-cy)*r,.0022*(1-r**6)))
    V=np.concatenate([onlens(np.array([cx]),np.array([cy]),.0022)[None,0],np.concatenate(rows)]); F=[[0,1+j,1+(j+1)%n] for j in range(n)]; G=grid(np.array(rows))[1]+1; F=np.r_[np.array(F),G]; F=facing(V,F,LC); lens=(V,F,'LENS')
    X=[]; 
    for g,o in ((-.0006,-.0022),(.0002,.0012),(.0030,.0024),(.0062,.0012),(.0078,-.0030)): xx,yy=ring(n,g); X.append(onlens(xx,yy,o))
    xx,yy=ring(n,.0072); A=onlens(xx,yy,-.008); xx,yy=ring(n,.0030); B=onface(xx,yy); X+= [A,A*.5+B*.5,B]; V,F=grid(np.array(X)); F=facing(V,F,LC); return [lens,(V,F,'FRAME')]
# ---- the shell: for every direction round the head, how far out it is at each height
def out(ph,y,o=0.,low=.215):
    p=2.25; Y=y-C0[1]; H=np.where(Y>0,.1175+o,low); Yp=np.minimum(np.abs(Y)/H,1)**p; c,s=np.cos(ph),np.sin(ph); rz=np.where(s<0,.1375,.140)+o; r=(np.maximum(1-Yp,0)/(np.abs(c/(.107+o))**p+np.abs(s/rz)**p))**(1/p); return np.stack([r*c,np.broadcast_to(y,r.shape),C0[2]+r*s],-1)
def brim(ph):  # the edge of the shell: over the goggles, down in front of the ears, up a little at the nape. ph=-90 deg is straight ahead
    a=np.abs(((ph+np.pi/2+np.pi)%(2*np.pi))-np.pi); return 1.7455-.012*ss(.75,1.0,a)*0-.104*ss(1.02,1.30,a)+.022*ss(2.25,2.9,a)-.004*np.cos(a*3)*(a<1)
def shell(n=64,m=13):
    ph=np.linspace(0,2*np.pi,n,endpoint=False); b=brim(ph); X=[]; e0=np.arcsin(np.clip((b-C0[1])/.1175,-1,1)); 
    X.append(out(ph,b+.004,-.0195)*1.0); X.append(out(ph,b-.0010,-.0170)); X.append(out(ph,b-.0024,-.004)); X.append(out(ph,b-.0010,.0006))
    for k in np.linspace(.03,1,m)[:-1]: y=C0[1]+np.where(b<C0[1],(b-C0[1])*(1-k*2.2).clip(0) if k<.4545 else 0,0); 
    rows=[]
    for k in np.linspace(.035,.985,m):
        e=e0*(1-k)+np.pi/2*k; y=np.where(e<0,C0[1]+(b-C0[1])*(e/np.where(e0==0,-1,e0)),C0[1]+.1175*np.sin(e)); rows.append(out(ph,y))
    X+=rows; X.append(np.tile([0,C0[1]+.1175,C0[2]],(n,1))); V,F=grid(np.array(X)); F=facing(V,F,C0); a=V[F]; ok=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1)>1e-9; return V,F[ok],4*n
def pads(n=20):
    P=[]
    for sd in (1,-1):
        a=np.linspace(1.12,2.55,n); ph=-np.pi/2+sd*a; b=brim(ph); lowe=1.612+.026*ss(1.55,1.15,a)+.050*ss(2.05,2.5,a); X=[]
        for k,o in ((-.08,-.018),(0,-.0058),(.35,-.0035),(.75,-.0045),(1.0,-.010),(1.04,-.020),(.9,-.030)): X.append(out(ph,b+(lowe-b)*k,o))
        V,F=grid(np.array(X),False); F=facing(V,F,C0+[0,-.05,0]); P.append((V,F,'HATX'))
    return P
def strap(n=52,on=out,o=.0022):
    a=np.linspace(.86,2*np.pi-.86,n); ph=-np.pi/2+a; z=C0[2]+.139*np.sin(ph); y0=1.6885+.016*ss(-.08,.08,z); X=[]; rows=((-.0205,.0),(-.0198,.0028),(-.0165,.0034),(0,.0036),(.0165,.0034),(.0198,.0028),(.0205,.0))
    for dy,t in rows: X.append(on(ph,y0+dy,o+t-.0012))
    V,F=grid(np.array(X),False); F=facing(V,F,C0); r=F.min(1)//n; reg=np.where((r<=1)|(r>=4),'TRIM','STRAP'); return V,F,reg
def clips():
    o=[]; import trimesh
    for sd in (1,-1):
        ph=-np.pi/2+sd*.86; p=out(np.array([ph]),np.array([1.688]),.004)[0]; q=out(np.array([ph-sd*.12]),np.array([1.688]),.004)[0]; f=(p-q)/np.linalg.norm(p-q); u=np.array([0,1.,0]); w=np.cross(f,u); b=trimesh.creation.box((.030,.044,.007)); v=np.asarray(b.vertices); v[:,1]*=np.where(v[:,0]<0,.82,1); o.append((v@np.stack([f,u,w])+p*.75+q*.25,np.asarray(b.faces),'FRAME'))
    return o
def knit(ph,y,o=0.):  # the hat: a rounder, softer shape
    Y=y-1.700; H=np.where(Y>0,.1385+o,.30); k=np.sqrt(np.maximum(1-(np.minimum(np.abs(Y)/H,1))**2.1,0)); c,s=np.cos(ph),np.sin(ph); r=k/np.sqrt((c/(.0965+o))**2+(s/(.123+o))**2); return np.stack([r*c,np.broadcast_to(y,r.shape),C0[2]+r*s],-1)
def hatline(ph): a=np.abs(((ph+np.pi/2+np.pi)%(2*np.pi))-np.pi); return 1.7405-.072*ss(.95,1.6,a)+.012*ss(2.2,2.9,a)
def beanie(n=60,m=12):
    ph=np.linspace(0,2*np.pi,n,endpoint=False); b=hatline(ph); X=[knit(ph,b+.006,-.010),knit(ph,b-.001,-.003),knit(ph,b+.001,.006),knit(ph,b+.010,.0092),knit(ph,b+.030,.0095),knit(ph,b+.047,.0085),knit(ph,b+.0530,.004),knit(ph,b+.0535,.0005)]; k0=len(X); e0=np.arcsin(np.clip((b+.0535-1.700)/.1385,-1,1))
    for k in np.linspace(.08,.985,m): e=e0*(1-k)+np.pi/2*k; X.append(knit(ph,1.700+.1385*np.sin(e)))
    X.append(np.tile([0,1.8385,C0[2]],(n,1))); V,F=grid(np.array(X)); F=facing(V,F,C0); a=V[F]; ok=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1)>1e-9; F=F[ok]; r=F.min(1)//n; return V,F,np.where(r<k0-1,'TRIM','KNIT')
def tube(pts,r,n=6):
    p=np.array(pts,float); T=np.gradient(p,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); a=np.cross(T,[0,0,1.]); a/=np.linalg.norm(a,axis=1,keepdims=True); b=np.cross(T,a); t=np.linspace(0,2*np.pi,n,endpoint=False); X=p[:,None]+r*(np.cos(t)[None,:,None]*a[:,None]+np.sin(t)[None,:,None]*b[:,None]); V,F=grid(X); c=np.repeat(p,n,0); nn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); s=(nn*(V[F[:,0]]-c[F[:,0]])).sum(); return V,(F if s>0 else F[:,::-1])
def join(L):
    V=[];F=[];R=[];o=0
    for v,f,r in L: V.append(v); F.append(f+o); o+=len(v); R.append(np.full(len(f),r,dtype='<U6') if isinstance(r,str) else np.asarray(r).astype('<U6'))
    return np.concatenate(V),np.concatenate(F),np.concatenate(R)
VENT=((.021,.018,-.108,-.018),(.021,.016,.010,.080),(.057,.050,-.092,-.012),(.056,.044,.020,.074))
def helmet_mark(P,reg):  # slots for the air, a ridge along the top, a crease down each side
    x,y,z=P.T; ax=np.abs(x); h=np.zeros(len(P)); s=(reg=='HAT')&(y>1.752); reg=reg.copy()
    for x0,x1,za,zb in VENT:
        a=np.array([x0,za]); b=np.array([x1,zb]); q=np.c_[ax,z]; t=np.clip(((q-a)@(b-a))/((b-a)@(b-a)),0,1); d=np.linalg.norm(q-a-np.outer(t,b-a),axis=1); h-=np.where(s,.0022*ss(.0098,.0045,d),0); reg[s&(d<.0062)]='ZIP'
    s=reg=='HAT'; h+=np.where(s,.0016*ss(.0125,.0100,ax)*ss(1.755,1.775,y),0); g=ax-.083-.007*np.sin((z+.05)*15); h-=np.where(s&(y>1.725),.0016*np.exp(-(g/.0022)**2),0); h-=np.where(s,.0010*np.exp(-((y-1.722-.012*ss(-.05,.06,z))/.0016)**2)*(np.abs(z+.03)<.2)*(z>-.10),0); return reg,h
def knit_mark(P,reg):
    x,y,z=P.T; an=np.arctan2(z-C0[2],x); t=reg=='TRIM'; h=np.where(t,.0030*np.cos(an*46),.0024*np.cos(an*38)*(1-ss(1.80,1.83,y))+.0009*np.sin(y*560+np.cos(an*38)*1.4)); return reg,h
if __name__=='__main__':
    from see import *; from rig import *; r=Rig(); HV=r.V+REST[2]-r.src[2][0]; HF=tris(r.F); k=(HV[HF][:,:,1].min(1)>1.44)&(np.abs(HV[HF][:,:,0]).max(1)<.15)
    C={'HAT':(.16,.15,.14),'HATX':(.07,.07,.07),'FRAME':(.06,.06,.06),'LENS':(.75,.45,.15),'STRAP':(.85,.87,.9),'TRIM':(.25,.3,.9),'ZIP':(.02,.02,.02),'KNIT':(.2,.25,.8)}
    def pt(L,mk=None): V,F,R=join(L); o=[]; [o.append((V,F[R==q],C[q])) for q in np.unique(R)]; return o
    face=(HV,HF[k],(.24,.22,.2)); S=shell(); a=[face]+pt([(S[0],S[1],'HAT')]+pads()+[strap()]+clips()+goggles()); b=[face]+pt([beanie(),strap(on=knit,o=.0092)]+clips()+goggles()); print({'shell':len(S[1]),'gog':sum(len(q[1]) for q in goggles()),'strap':len(strap()[1]),'beanie':len(beanie()[1])})
    rowpic('/tmp/h.jpg',[shot(q,y,w=420,h=470,ao=8,c=(0,1.67,-.03),dist=1.5,fov=17,pitch=p) for q in (a,b) for y,p in ((0,.15),(.9,.1),(1.57,.05),(2.4,.05),(3.14,.05))],5)
