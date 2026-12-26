# helmet, goggles, hat, hair, neck warmer and face, all in the head's own space at rest
from rig import *; from field import *; from see import *; import sys
r=Rig(); HV=r.V+REST[2]-r.src[2][0]; HF=tris(r.F); keep=(HV[HF][:,:,1].min(1)>1.44)&(np.abs(HV[HF][:,:,0]).max(1)<.15); 
def pt(P): return [np.asarray(a,float) for a in P]
def ell(P,c,q): X,Y,Z=P; a,b,e=(X-c[0]),(Y-c[1]),(Z-c[2]); k0=np.sqrt((a/q[0])**2+(b/q[1])**2+(e/q[2])**2); k1=np.sqrt((a/q[0]**2)**2+(b/q[1]**2)**2+(e/q[2]**2)**2)+1e-9; return k0*(k0-1)/k1
def rbox(P,c,h,r): q=[np.abs(P[k]-c[k])-h[k]+r for k in range(3)]; return np.sqrt(sum(np.maximum(a,0)**2 for a in q))+np.minimum(np.maximum(np.maximum(q[0],q[1]),q[2]),0)-r
def seg(P,a,b,ra,rb=None): return cone(P,a,b,ra,ra if rb is None else rb)
C0=(0,1.708,-.044)
def shell(P,o=0):  # the outside of the helmet: rounder at the back, a touch flat on top and at the temples
    X,Y,Z=P; z=Z-C0[2]; f=np.where(z<0,.1345,.139)+o; p=2.25; a=np.abs(X)/(.107+o); b=np.abs(Y-C0[1])/(.117+o); c=np.abs(z)/f; k=(a**p+b**p+c**p)**(1/p); return (k-1)*np.where(k>1e-3,np.sqrt(X**2+(Y-C0[1])**2+z**2)/np.maximum(k,1e-3),.1)
def rim(P):  # below this line there is no shell: brow, round the ears, nape
    X,Y,Z=P; z=Z-C0[2]; return Y-(1.7325+.004*np.cos(X*20)-.108*ss(-.045,-.005,z)+.0*z+.030*ss(.045,.11,z))
def helmet(P):
    X,Y,Z=P; ax=np.abs(X); d=shell(P); reg=np.full(np.broadcast(X,Y,Z).shape,'HAT',dtype='<U6'); ear=-rim(P)
    # vents: long slots running back over the crown
    for x0,x1,za,zb in ((.020,.018,-.105,-.02),(.020,.016,.005,.075),(.056,.050,-.088,-.01),(.055,.044,.016,.07)):
        g=seg((ax,0*Y,Z),(x0,0,za),(x1,0,zb),.0062); up=Y>1.75; m=(g<0)&up; d=np.where(up,d+.011*ss(.0022,-.0022,g),d); reg=np.where(m,'ZIP',reg)
    # a raised spine and a crease along each side
    d=d-.0022*ss(.013,.008,ax)*ss(1.76,1.79,Y); cr=np.abs(ax-.079-.006*np.sin((Z+.05)*14)); d=d+.0016*ss(.004,.001,cr)*(Y>1.72)
    d=smax(d,-shell(P,-.021-.02*ss(-.09,-.13,Z)),.003); d=smax(d,ear,.005)
    # the soft part: ear pads and the pad at the nape
    pads=smax(shell(P,-.006),-shell(P,-.026),.006); low=Y-(1.638+.055*ss(-.03,-.075,Z)-.012*np.cos((Z+.02)*40)*(Z>-.06)*(Z<.05)+.012*ss(.03,.07,Z)); pads=smax(pads,-low,.008); pads=smax(pads,rim(P)-.012,.004); pads=smax(pads,-(Z+.088-.02*ss(1.70,1.66,Y)),.008); reg=np.where(pads<d,'HATX',reg); d=np.minimum(d,pads)
    # brow edge trim
    tr=np.maximum(np.abs(rim(P)-.003)-.004,np.abs(shell(P)-.0005)-.0022); reg=np.where(tr<d,'HATX',reg); d=np.minimum(d,tr)
    st,e=strap(P,shell(P)); reg=np.where(st<d,np.where(e,'TRIM','STRAP'),reg); d=np.minimum(d,st)
    # chin strap
    ch=np.minimum(seg((ax,Y,Z),(.086,1.63,-.055),(.060,1.575,-.092),.0035),seg((ax,Y,Z),(.060,1.575,-.092),(.0,1.553,-.108),.0035)); reg=np.where(ch<d,'ZIP',reg); d=np.minimum(d,ch)
    return d*.8,reg
def strap(P,sh):  # the goggle strap, pulled round whatever is on the head
    X,Y,Z=P; y0=1.690+.014*ss(-.08,.07,Z); return np.maximum(np.maximum(np.abs(sh-.0026)-.0018,np.abs(Y-y0)-.0185),-(Z+.100)),np.abs(np.abs(Y-y0)-.0185)<.0035
LC=(0,1.682,-.058); LR=(.118,.108,.131)
def outline(P,g=0):  # the shape of the lens seen from the front, with room for the nose
    X,Y,Z=P; ax=np.abs(X); w=.089+g; hh=.046+g; y=Y-1.683; q=(np.abs(ax)/w)**3.4+(np.abs(y)/hh)**3.0; d=(q**(1/3.2)-1)*hh; nose=.030-np.sqrt((ax*.95)**2+(Y-1.622)**2); return smax(d,nose+g,.012)
def goggles(P):
    X,Y,Z=P; ax=np.abs(X); o=ell(P,LC,LR); a=outline(P); reg=np.full(np.broadcast(X,Y,Z).shape,'FRAME',dtype='<U6'); front=Z+.052
    fr=smax(smax(o,a,.005),-(o+.034+.02*ss(.05,.085,ax)),.004); fr=smax(fr,front,.006); fr=smax(fr,-(np.sqrt(np.maximum(0,(o+.004)))*0+smin(-outline(P,-.0065),-(o+.0035),.001)),.0015)  # the frame is a rim
    ln=np.maximum(np.maximum(np.abs(o+.0026)-.0022,outline(P,-.0055)),front); reg=np.where(ln<fr,'LENS',reg); d=np.minimum(fr,ln)
    cl=rbox((ax,Y,Z),(.0985,1.688,-.098),(.0075,.0165,.019),.004); reg=np.where(cl<d,'FRAME',reg); d=np.minimum(d,cl); return d*.8,reg
def beanie(P):
    X,Y,Z=P; c=(0,1.706,-.044); z=Z-c[2]; an=np.arctan2(z,X); hi=ss(1.80,1.83,Y); d=ell(P,c,(.0925,.128,.121))-.0022*np.cos(an*40)*(1-hi)-.0012*np.sin(Y*420)*(1-hi)*.6; lo=1.700+.018*ss(-.03,-.10,Z)-.046*ss(-.05,.0,Z)+.008*ss(.03,.07,Z); d=smax(d,lo-Y,.006); reg=np.full(np.broadcast(X,Y,Z).shape,'KNIT',dtype='<U6')
    cf=ell(P,c,(.0985,.134,.127))-.0026*np.cos(an*40); cf=smax(cf,np.maximum(lo-.003-Y,Y-lo-.052),.007); reg=np.where(cf<d,'TRIM',reg); d=smin(d,cf,.004); st,ed=strap(P,ell(P,c,(.0985,.134,.127))+.0008); reg=np.where(st<d,np.where(ed,'TRIM','STRAP'),reg); d=np.minimum(d,st); rng=np.sin(X*310)*np.sin(Y*290+1)*np.sin(Z*300+2); pm=np.sqrt(X**2+(Y-1.846)**2+(z-.0)**2)-.030-.0035*rng; reg=np.where(pm<d,'POM',reg); d=np.minimum(d,pm); return smax(d,-ell(P,c,(.084,.112,.110)),.003)*.75,reg
def hair(P):
    X,Y,Z=P; pts=[(0,1.625,.060),(.004,1.578,.105),(.010,1.50,.128),(.014,1.42,.128),(.004,1.33,.112)]; rr=[.021,.027,.027,.022,.005]; d=np.min([cone(P,pts[i],pts[i+1],rr[i],rr[i+1]) for i in range(4)],0); a=np.arctan2(Z-.12,X); d=d-.0030*np.sin(a*8+Y*20)-.0018*np.sin(a*19+Y*34); reg=np.full(np.broadcast(X,Y,Z).shape,'HAIR',dtype='<U6'); bn=cone(P,(0,1.622,.064),(.001,1.616,.071),.0232,.0238); reg=np.where(bn<d,'ZIP',reg); return np.minimum(d,bn)*.75,reg
def make(fn,lo,hi,h,keep=1,smooth=.5):
    g=Grid(lo,hi,h); f,_=fn(g.pts()); f=np.broadcast_to(f,tuple(g.n)).copy(); V,F=g.mesh(f,smooth); V,F=biggest(V,F,keep); reg=fn(tuple(V.T))[1]; return V,F,reg
if __name__=='__main__':
    T=[make(helmet,(-.13,1.53,-.21),(.13,1.85,.12),.0022,3),make(goggles,(-.13,1.61,-.21),(.13,1.75,.02),.0018,4)]; B=[make(beanie,(-.12,1.62,-.19),(.12,1.90,.10),.002,2)]; H=[make(hair,(-.06,1.3,.0),(.06,1.67,.19),.002,2)]
    COL={'HAT':(.22,.2,.18),'HATX':(.1,.1,.1),'ZIP':(.04,.04,.04),'FRAME':(.07,.07,.08),'LENS':(.25,.6,.95),'STRAP':(.6,.75,.85),'TRIM':(.3,.3,.9),'KNIT':(.2,.25,.8),'POM':(.9,.9,.9),'HAIR':(.15,.28,.42)}; c=lambda R:np.array([COL[k] for k in R]); face=(HV,HF[keep],(.55,.66,.84))
    a=[face]+[(V,F,c(R)) for V,F,R in T]+[(V,F,c(R)) for V,F,R in H]; b=[face]+[(V,F,c(R)) for V,F,R in B+T[1:]]
    ims=[shot(q,y,w=420,h=470,ao=8,c=(0,1.66,-.03),dist=1.5,fov=18,pitch=p) for q in (a,b) for y,p in ((0,.15),(.9,.1),(1.57,.05),(2.4,.05),(3.14,.05))]; rowpic('/tmp/h.jpg',ims,5); print([len(t[1]) for t in T])
