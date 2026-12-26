# cut the jacket and trousers on the standing body
from rig import *; from field import *; import sys,time; LEN=float(sys.argv[1]) if len(sys.argv)>1 else .0072; from see import *
t0=time.time(); r=Rig(); A=r.frames(*start()); V=r.skin(A); F=tris(r.F); J,_=A
g=Grid((-.72,-.02,-.45),(.72,1.72,.30),.006); P=g.pts(); X,Y,Z=P; body=g.solid(V,F); print('solid',time.time()-t0)
# --- the shaft of the boots, which the trousers have to go round
boots=np.full(g.n,9.); 
for i in (7,8): boots=np.minimum(boots,cone(P,J[i]+[0,-.03,-.01],J[i]+(J[i-2]-J[i])*.62,.064,.075,1.10)); boots=np.minimum(boots,np.sqrt(((X-J[i][0])/.082)**2+((Y-J[i][1]+.050)/.052)**2+((Z-J[i][2]+.035)/.150)**2)*.06-.06)
ax=np.abs(X)
# trousers
shaft=np.minimum(cone(P,J[7]+[0,0,0],J[7]+(J[5]-J[7])*.62,.062,.073,1.08),cone(P,J[8]+[0,0,0],J[8]+(J[6]-J[8])*.62,.062,.073,1.08)); b=g.close(np.minimum(np.where(Y>.2,body,9),shaft-.004),.035); e=.018+.016*ss(.92,.66,Y)-.012*ss(.46,.30,Y); f=gf(b-e,1.2); f=np.maximum(f,Y-1.03); f=np.maximum(f,.135-Y); f=np.where(ax>.42,9,f); 
VT,FT=g.mesh(f)
def open_at(V,F,tests):
    c=V[F].mean(1); n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12; k=np.ones(len(F),bool)
    for p,q in tests: k&=~((np.abs((c-p)@q)<.0065)&(n@q>.6))
    return drop(V,F[k])
VT,FT=open_at(VT,FT,[(np.array([0,1.03,0]),np.array([0,1.,0])),(np.array([0,.135,0]),np.array([0,-1.,0]))]); VT,FT=biggest(VT,FT)
VT,FT=remesh(VT,FT,LEN)
# jacket: torso and arms, hem over the hips, a collar that stands up to the chin
low=np.maximum(body,.68-Y); b=g.close(np.minimum(low,np.where(Y<1.0,cone(P,(-.09,.70,.0),(-.07,1.0,.0),.10,.10),9)*0+low),.06); wrist=[]; 
e=.030+.012*ss(1.05,.82,Y)-.020*ss(1.38,1.50,Y)*(ax<.3)+.006*ss(.25,.4,ax); f=gf(b-e,1.4)
# collar: an upright band round the neck
nk=np.array([0,1.52,-.012]); col=np.sqrt(X**2+((Z-nk[2]+.012*(Y-1.5)/.1)/1.02)**2)-(.078+.008*ss(1.5,1.6,Y)); col=np.maximum(np.maximum(col,Y-1.60),1.45-Y); f=np.where((Y>1.535)&(np.sqrt(X**2+(Z+.012)**2)>.074),9,f); f=smin(f,col,.05)
f=np.maximum(f,Y-1.592+.12*np.clip(-Z-.02,0,.1)); hem=.800+.10*np.clip(-Z,-.1,.12); f=np.maximum(f,hem-Y); tests=[(np.array([0,.800,0]),unit(np.array([0,-1.,-.10]))),(np.array([0,1.592,-.02]),unit(np.array([0,1.,.12])*[1,1,-1])),(np.array([0,1.592,0]),np.array([0,1.,0]))]
for i in (13,14): a=unit(J[i]-J[i-2]); w=J[i]-a*.012; f=np.where(np.sign(X)==np.sign(J[i][0]),np.maximum(f,(X-w[0])*a[0]+(Y-w[1])*a[1]+(Z-w[2])*a[2]),f); tests.append((w,a))
VJ,FJ=g.mesh(f); VJ,FJ=open_at(VJ,FJ,tests); VJ,FJ=biggest(VJ,FJ); VJ,FJ=remesh(VJ,FJ,LEN)
VB,FB=g.mesh(boots)
# what the clothes rest on: the body with a layer or two already on it
u=gf(np.minimum(g.close(low,.05),body)-.005,1.6); VU,FU=g.mesh(np.maximum(u,.6-Y)); VU,FU=remesh(VU,FU,.016)
ul=gf(np.minimum(g.close(np.minimum(body,9),.03),body)-.003,1.2); VL,FL=g.mesh(np.maximum(np.minimum(ul,9),Y-1.12)); VL,FL=remesh(VL,FL,.014)
print('jacket',len(VJ),len(FJ),'trousers',len(VT),len(FT),time.time()-t0)
np.savez('cut2.npz',VJ=VJ,FJ=FJ,VT=VT,FT=FT,VB=VB,FB=FB,VU=VU,FU=FU,VL=VL,FL=FL)
ims=[shot([(V,F,(.62,.7,.86)),(VJ,FJ,(.85,.9,.95)),(VT,FT,(.25,.22,.2)),(VB,FB,(.3,.3,.8))],y,w=420,h=700,ao=6,c=(0,.9,0),dist=4.4) for y in (0,.8,1.57,3.14,3.9)]; rowpic('/tmp/cut2.jpg',ims)
