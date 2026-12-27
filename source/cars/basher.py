# basher.py: a piste basher. nose towards +x here
import bpy, numpy as np, pickle
from mesh import *
from car import lean, ring, pc
RED_=(.50,.020,.022); BK=(.03,.031,.034); GR=(.09,.095,.105); AL=(.50,.52,.55); ST=(.24,.25,.27); GL=(.02,.026,.034)
def loft(R,step=.07,ns=6.,nr=6.,k=PAINT,c=RED_,W=1.,L=2.,xm=None,cap=True,crown=.02):
    """R: rows of (y, front, back, half width), bottom to top. plan is a rounded box"""
    R=np.asarray(R,float); A=ring(ns,nr,step,L,W); cx,cz=lean(np.where(A<np.pi/2,ns,nr),A); rows=[]; s=[]; 
    for i,(y,f,b,w) in enumerate(R): m=(f+b)/2 if xm is None else xm; rows.append(np.stack([np.where(cx>0,m+cx*(f-m),m+cx*(m-b)),np.full(len(A),y),cz*w],1)); s.append(i/(len(R)-1))
    n=len(R)
    if cap:
        t=rows[-1]
        for r in(.02,.1,.3,.55,.8,1.): rows.append(np.stack([t[:,0],t[:,1]+crown*(1-(1-r)**2),t[:,2]*(1-r)],1)); s.append(1+r)
    m=grid(np.stack(rows),k,A={'s':np.repeat(np.array(s)[:,None],len(A),1),'g':np.tile(cz,(len(s),1)),'c':np.tile(cx,(len(s),1))},C=c); return m if (m.N*[0,0,1])[m.V[:,2]>W*.6].sum()>0 else m.flip()
def soften(R,r=.05,n=3):
    """round the top edge of a loft"""
    y,f,b,w=R[-1]; o=list(R[:-1])+[(y-r,f,b,w)]
    for a in np.linspace(0,np.pi/2,n+1)[1:]: o.append((y-r+r*np.sin(a),f-r*(1-np.cos(a)),b+r*(1-np.cos(a)),w-r*(1-np.cos(a))))
    return o
def extrude(P,z0,z1,k,c,r=0.,cap=True):
    """a flat outline in x,y made solid between z0 and z1"""
    P=np.asarray(P,float); n=len(P); Q=[]
    for z,i in((z0,0.),(z1,0.)): Q.append(np.concatenate([P,np.full((n,1),z)],1))
    m=[]; e=np.roll(P,-1,0)-P; 
    for i in range(n):
        a,b=i,(i+1)%n; V=np.array([Q[0][a],Q[0][b],Q[1][b],Q[1][a]]); g=Mesh(V,[[0,1,2],[0,2,3]],k,{},None,c).normals(); m.append(g)
    ar=np.sum(P[:,0]*np.roll(P[:,1],-1)-np.roll(P[:,0],-1)*P[:,1]); s=join(m); s=s if ar>0 else s.flip()
    if cap:
        from mathutils.geometry import tessellate_polygon; from mathutils import Vector
        T=np.array(tessellate_polygon([[Vector((*p,0)) for p in P]]))
        for q,up in((Q[0],-1),(Q[1],1)):
            g=Mesh(q,T,k,{},None,c).normals(); g=g if g.N[:,2].mean()*up>0 else g.flip(); m.append(g)
        cp=m[-2:]; return join([s]+cp)
    return s
def sheet(P,z0,z1,k,c,th=.03,nz=1,fz=None):
    """a curved plate: the line P (x,y) carried across from z0 to z1. fz: shift along x for each z"""
    P=np.asarray(P,float); zs=np.linspace(z0,z1,nz+1); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; N=np.stack([-T[:,1],T[:,0]],1); o=[]
    for sg in(1,-1): q=P+N*th/2*sg; G=np.stack([np.stack([q[:,0]+(fz(z) if fz else 0),q[:,1],np.full(len(q),z)],1) for z in zs]); g=grid(G,k,C=c); want=np.array([N[len(N)//2,0],N[len(N)//2,1],0])*sg; o.append(g if (g.N@want).sum()>0 else g.flip())
    for z in(z0,z1): a=np.stack([P+N*th/2,P-N*th/2]); g=grid(np.stack([np.stack([q[:,0]+(fz(z) if fz else 0),q[:,1],np.full(len(q),z)],1) for q in a]),k,C=c); up=1 if z==max(z0,z1) else -1; o.append(g if g.N[:,2].sum()*up>0 else g.flip())
    for e in(0,-1): a=np.stack([np.stack([[p[0]+(fz(z) if fz else 0),p[1],z] for z in zs]) for p in(P[e]+N[e]*th/2,P[e]-N[e]*th/2)]); g=grid(a,k,C=c); d=(T[e] if e else -T[e]); o.append(g if (g.N@np.array([d[0],d[1],0])).sum()>0 else g.flip())
    return join(o)
def turny(a): c,s=np.cos(a),np.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def turnz(a): c,s=np.cos(a),np.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def turnx(a): c,s=np.cos(a),np.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def beltline(C,n=11):
    """a belt pulled tight round a row of wheels: (x,y,r), anticlockwise from the front bottom"""
    out=[]; m=len(C)
    for i in range(m):
        a,b,c=C[i-1],C[i],C[(i+1)%m]
        def nrm(p,q): d=np.array(q[:2])-np.array(p[:2]); L=np.linalg.norm(d); t=np.arctan2(d[1],d[0]); return t-np.pi/2+np.arcsin(np.clip((p[2]-q[2])/L,-1,1))
        a0,a1=nrm(a,b),nrm(b,c)
        while a1<a0-1e-6: a1+=2*np.pi
        for t in np.linspace(a0,a1,max(2,int(np.ceil((a1-a0)/.28))+1)): out.append((b[0]+b[2]*np.cos(t),b[1]+b[2]*np.sin(t)))
    return np.array(out)
def along(P,step):
    Q=np.concatenate([P,P[:1]]); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; n=int(round(d[-1]/step)); t=(np.arange(n)+.5)*d[-1]/n; x,y=np.interp(t,d,Q[:,0]),np.interp(t,d,Q[:,1]); i=np.searchsorted(d,t)-1; e=Q[i+1]-Q[i]; return np.stack([x,y,np.arctan2(e[:,1],e[:,0])],1)
def track(C,z0,z1,step,h,k=BLACK,th=.03,bar=(.035,.05),bc=AL,bk=METAL,grips=False):
    P=beltline(C); o=[]; cl=np.concatenate([P,P[:1]])
    for sg in(1,-1):
        T=np.gradient(cl,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-9; N=np.stack([T[:,1],-T[:,0]],1); q=cl+N*(th if sg>0 else 0); g=grid(np.stack([np.concatenate([q,np.full((len(q),1),z)],1) for z in(z0,z1)]),k,C=BK); c0=P.mean(0); w=np.stack([N[:,0],N[:,1],N[:,0]*0],1); s_=(g.N.reshape(2,-1,3)[0]*w).sum()*sg; o.append(g if s_>0 else g.flip())
    for z in(z0,z1): T=np.gradient(cl,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-9; N=np.stack([T[:,1],-T[:,0]],1); g=grid(np.stack([np.concatenate([cl+N*t,np.full((len(cl),1),z)],1) for t in(0,th)]),k,C=BK); up=1 if z==max(z0,z1) else -1; o.append(g if g.N[:,2].sum()*up>0 else g.flip())
    for x,y,a in along(P,step): nx,ny=np.sin(a),-np.cos(a); o.append(box(bar[0],bar[1],abs(z1-z0)*1.02,bk,bc,x=0,M=turnz(a)).move(x+nx*(th+bar[1]/2-.004),y+ny*(th+bar[1]/2-.004),(z0+z1)/2))
    return o
def build():
    o=[]; add=o.append; two=lambda m:(add(m),add(Mesh(m.V*[1,1,-1],m.F[:,::-1],m.K.copy(),{},m.N*[1,1,-1],m.C.copy())))
    # running gear
    WH=[(1.95,.62,.33)]; BEL=[(-2.05,.70,.40),(-1.45,.36,.30),(1.40,.36,.30),(2.02,.66,.33)]; Z0,Z1=.86,1.98
    for m in track(BEL,Z0,Z1,.165,.05): two(m)
    for x,y,r,s in[(-2.05,.70,.37,0),(-1.45,.36,.285,1),(-.74,.36,.285,1),(-.02,.36,.285,1),(.69,.36,.285,1),(1.40,.36,.285,1),(2.02,.66,.31,1)]:
        w=lathe([(0,.050),(r*.30,.052),(r*.34,.030),(r*.62,.012),(r*.70,.045),(r*.74,.050),(r*.97,.050),(r,.035),(r,-.05)],20,METAL,GR,ks=[METAL,METAL,PAINT,PAINT,METAL,BLACK,BLACK,BLACK]); w.C[w.K==PAINT]=RED_ if s else GR; w.C[w.K==BLACK]=BK; w=w if w.N[:,2].sum()>0 else w.flip()
        if not s:
            w.C[w.K==PAINT]=AL; w.K[w.K==PAINT]=METAL
        two(w.copy().move(x,y,Z1-.055)); two(w.copy().move(x,y,Z1-.62))
        for e in np.arange(6)/6*2*np.pi: two(box(.03,.03,.02,METAL,AL,x=x+np.cos(e)*r*.48,y=y+np.sin(e)*r*.48,z=Z1-.03)) if s and x>-2 and abs(x)<9 else None
    # chassis between them
    c=loft(soften([(.46,1.9,-2.1,.80),(1.02,2.05,-2.2,.86)],.03,2),.12,9,9,BLACK,BK,.86,4.2); two(c); two(box(3.9,.10,.10,METAL,ST,r=.01,x=-.02,y=.62,z=.86))
    # fenders: a long shelf over each track, turned down at the front
    F_=[(-2.42,.98),(-2.36,1.10),(-2.22,1.155),(-1.2,1.165),(1.55,1.165),(1.95,1.135),(2.25,1.04),(2.40,.90)]; f=sheet(F_,.80,2.02,PAINT,RED_,.045,1); two(f)
    two(sheet([(p[0],p[1]-.035) for p in F_],1.99,2.03,PAINT,RED_,.10,1)); 
    for a,b in((-1.05,.60),(.72,1.55)): two(box(b-a,.012,.72,BLACK,(.045,.046,.05),x=(a+b)/2,y=1.196,z=1.52))
    for x in np.arange(-.98,1.5,.12): two(box(.03,.012,.68,BLACK,(.075,.077,.08),x=x,y=1.203,z=1.52)) if not .56<x<.74 else None
    two(sheet([(1.62,.52),(1.70,.60),(1.84,.62)],1.62,1.96,METAL,ST,.03)); 
    # cab: nearly all glass
    Rw=[(1.06,1.98,-.02,.80),(1.16,2.06,-.05,.86),(1.42,2.12,-.06,.915),(1.66,2.08,-.05,.93),(1.95,1.94,-.02,.92),(2.25,1.76,.02,.895),(2.52,1.58,.06,.86),(2.66,1.48,.09,.835)]
    yy=[r[0] for r in Rw]; ys=np.r_[1.06,1.10,np.linspace(1.16,2.66,17)]; from scipy.interpolate import PchipInterpolator as PI; q=[PI(yy,[r[i] for r in Rw]) for i in(1,2,3)]; R=[(y,*[float(v(y)) for v in q]) for y in ys]
    cb=loft(R,.06,6.,8.,PAINT,RED_,.9,2.1,xm=1.0,crown=.03); X=lambda m:m.V[:,0]; Y=lambda m:m.V[:,1]; Z=lambda m:m.V[:,2]
    side=lambda m:(m.mid(m.A['g'])>.945)&(m.mid(m.A['s'])<1); front=lambda m:(m.mid(m.A['c'])>0)&(m.mid(m.A['g'])<.95)&(m.mid(m.A['s'])<1); back=lambda m:(m.mid(m.A['c'])<0)&(m.mid(m.A['g'])<.95)&(m.mid(m.A['s'])<1)
    cb.stroke([(.12,1.08),(.12,2.60),(1.30,2.60),(1.62,2.0),(1.72,1.70),(1.60,1.25),(1.30,1.08)],.005,DARK,(.02,.02,.022),X,Y,side)
    w1=rpoly([(.18,1.52),(.60,1.50),(1.00,1.30),(1.45,1.28),(1.60,1.62),(1.52,2.05),(1.27,2.54),(.18,2.54)],.05); cb.paint(lambda m:w1(X(m),Y(m))-.016,BLACK,BK,side); cb.paint(lambda m:w1(X(m),Y(m))+.006,GLASS,GL,side)
    fw=lambda m:np.maximum((m.A['g']-.915)*1.,np.maximum(1.40+.10*np.abs(Z(m))-Y(m),Y(m)-2.56)*.8); cb.paint(lambda m:fw(m)-.012,BLACK,BK,front); cb.paint(lambda m:fw(m)+.012,GLASS,GL,front)
    bw=lambda m:np.maximum((m.A['g']-.86),np.maximum(1.86-Y(m),Y(m)-2.5)*.8); cb.paint(lambda m:bw(m)-.012,BLACK,BK,back); cb.paint(lambda m:bw(m)+.010,GLASS,GL,back)
    # nose: headlamps and a black mask between them
    hp=rpoly([(.42,1.17),(.70,1.19),(.72,1.31),(.44,1.29)],.03); mk=rpoly([(-.2,1.18),(.38,1.18),(.40,1.32),(-.2,1.32)],.03); cb.paint(lambda m:mk(Z(m),Y(m)),BLACK,BK,front); cb.paint(lambda m:hp(Z(m),Y(m))-.014,BLACK,BK,front); cb.paint(lambda m:hp(Z(m),Y(m)),LAMP,(.8,.84,.88),front); two(cb)
    for y in(1.215,1.25,1.285): add(box(.02,.012,.72,METAL,AL,x=float(q[0](y))+.002,y=y))
    # roof: a flat lid with a peak, and a row of lamps in it
    rf=loft(soften([(2.62,1.66,.0,.90),(2.655,1.74,-.03,.93),(2.75,1.70,-.02,.92)],.05,3),.08,7.,8.,PAINT,RED_,.93,1.8,crown=.025); rf.paint(lambda m:Y(m)-2.668,BLACK,BK); two(rf)
    for z in(.18,.45,.72):
        two(box(.10,.085,.18,BLACK,BK,r=.012,x=1.735,y=2.70,z=z)); two(box(.012,.060,.15,LAMP,(.85,.88,.92),x=1.79,y=2.70,z=z)); two(box(.09,.08,.17,BLACK,BK,r=.012,x=-.035,y=2.72,z=z)) if z>.4 else None; two(box(.012,.055,.14,LAMP,(.85,.88,.92),x=-.085,y=2.72,z=z)) if z>.4 else None
    for z in(.62,): b=lathe([(.075,0),(.075,.03),(.062,.035),(.062,.13),(.045,.155),(0,.16)],14,AMBER,(.85,.30,.01),axis='y',ks=[BLACK,BLACK,AMBER,AMBER,AMBER]); b.C[b.K==BLACK]=BK; b=b if (b.N[:,1].sum()>0) else b.flip(); two(b.move(.5,2.82,z))
    add(rod((.18,2.82,.0),(.10,3.55,.0),.008,BLACK,BK,5,r2=.004))
    # mirrors on long arms, wipers, a rail to climb in by
    two(tube([(1.70,2.36,.86),(1.82,2.40,1.06),(1.84,2.36,1.22)],.016,BLACK,BK,6)); two(box(.07,.40,.24,BLACK,BK,r=.03,x=1.84,y=2.16,z=1.24)); two(box(.01,.34,.19,GLASS,(.16,.19,.23),x=1.80,y=2.16,z=1.24))
    for z0,z1 in((.12,.62),(-.62,-.10)): fx=lambda y,z:float(q[0](y))-.0-.10*abs(z/.9)**5; add(tube([(fx(y,z)+.03,y,z) for y,z in zip(np.linspace(1.44,2.12,5),np.linspace(z0,z1,5))],.010,BLACK,BK,5))
    two(tube([(.02,1.30,.95),(.0,1.34,1.0),(.0,2.2,1.0),(.02,2.24,.94)],.016,METAL,AL,6)); two(box(.42,.03,.30,METAL,ST,r=.008,x=.95,y=.93,z=2.10)); 
    # engine: a low deck with louvres, and an exhaust standing up behind the cab
    en=loft(soften([(1.05,-.10,-2.16,.90),(1.16,-.08,-2.20,.93),(1.60,-.08,-2.12,.90),(1.74,-.08,-2.05,.87)],.07,3),.09,12.,5.5,PAINT,RED_,.93,2.1,crown=.03); sd=lambda m:(m.mid(m.A['g'])>.93)&(m.mid(m.A['s'])<1)
    lv=rpoly([(-1.75,1.24),(-.75,1.24),(-.75,1.58),(-1.68,1.58)],.03); en.paint(lambda m:lv(X(m),Y(m)),BLACK,(.018,.018,.02),sd); en.stroke([(-.42,1.10),(-.42,1.70)],.005,DARK,(.02,)*3,X,Y,sd)
    tp=rpoly([(-1.9,-.2),(-.6,-.2),(-.6,.62),(-1.9,.62)],.04); en.paint(lambda m:tp(X(m),Z(m)),BLACK,(.018,.018,.02),lambda m:m.mid(m.A['s'])>1.0); tl=rpoly([(.60,1.20),(.80,1.20),(.80,1.46),(.60,1.46)],.02); en.paint(lambda m:tl(Z(m),Y(m)),RED,(.45,.015,.02),lambda m:(m.mid(m.A['c'])<0)&(m.mid(m.A['g'])<.95)&(m.mid(m.A['s'])<.9)); two(en)
    for y in np.arange(1.27,1.58,.045): two(box(.94,.014,.022,PAINT,RED_,x=-1.22,y=y,z=.927-.05*(y-1.2),M=None))
    for x in np.arange(-1.84,-.62,.10): add(box(.022,.02,1.18,METAL,GR,x=x,y=1.775,z=0))
    add(rod((-.30,1.70,-.62),(-.30,2.62,-.62),.075,METAL,ST,14)); add(tube([(-.30,2.60,-.62),(-.30,2.72,-.62),(-.36,2.82,-.62),(-.46,2.88,-.62)],.052,METAL,AL,10)); 
    for y in np.arange(1.9,2.5,.12): add(rod((-.30,y,-.62),(-.30,y+.05,-.62),.088,METAL,AL,14))
    two(tube([(-2.05,1.18,1.9),(-2.05,1.62,1.9),(-1.4,1.62,1.9),(-1.4,1.18,1.9)],.018,METAL,AL,6)); 
    # blade on its arms
    cur=[(2.98,.10),(2.90,.24),(2.86,.42),(2.87,.62),(2.93,.82),(3.03,1.00),(3.16,1.13)]; add(sheet(cur,-1.62,1.62,PAINT,(.60,.27,.012),.045,1)); 
    for sg in(1,-1):
        w=sheet(cur,0,.86,PAINT,(.60,.27,.012),.045,1); w.turn(turny(-.42)); w.V+=np.array([2.98,0,1.60])-np.array([2.98,0,0])@turny(-.42).T; st=box(.02,.30,.10,PAINT,(.75,.75,.73),x=0); 
        m=w if sg>0 else Mesh(w.V*[1,1,-1],w.F[:,::-1],w.K,{},w.N*[1,1,-1],w.C); add(m)
    ed=[(3.005,-.02),(2.985,.13)]; add(sheet(ed,-1.62,1.62,METAL,AL,.03,1))
    for z in np.arange(-1.55,1.6,.155): add(box(.05,.09,.07,METAL,AL,x=3.03,y=-.02,z=z))
    for z in(.0,.55,1.1,1.55): two(box(.09,.86,.05,BLACK,GR,r=.01,x=2.80,y=.58,z=z)) if z else add(box(.09,.86,.05,BLACK,GR,r=.01,x=2.80,y=.58))
    add(box(.10,.10,3.2,BLACK,GR,r=.015,x=2.77,y=.36)); add(box(.10,.10,3.2,BLACK,GR,r=.015,x=2.80,y=.86))
    two(rod((1.95,.58,.62),(2.76,.36,.55),.065,BLACK,GR,8)); two(rod((1.98,.98,.40),(2.36,.92,.42),.055,BLACK,BK,10)); two(rod((2.34,.92,.42),(2.77,.84,.45),.030,METAL,(.75,.77,.8),10)); add(box(.30,.34,.9,BLACK,GR,r=.03,x=2.08,y=.72))
    two(rod((2.93,1.02,1.62),(2.93,1.55,1.62),.012,PAINT,(.75,.10,.02),6)); 
    # tiller: arms, a hood, the drum under it, and the comb that leaves the corduroy
    two(rod((-2.05,.86,.55),(-2.95,.80,.62),.06,BLACK,GR,8)); add(rod((-2.1,1.10,.0),(-2.58,1.02,0),.055,BLACK,BK,10)); add(rod((-2.56,1.02,0),(-3.02,.90,0),.03,METAL,(.75,.77,.8),10))
    hd=[(-2.72,.34),(-2.70,.56),(-2.80,.76),(-3.0,.86),(-3.22,.84),(-3.42,.70),(-3.52,.50)]
    for sg in(1,-1): t=sheet(hd,.03*sg,2.18*sg,PAINT,RED_,.04,1); add(t)
    for z in(.02,2.17): two(extrude(hd[::-1]+[(-3.12,.20)],z-.02,z+.02,BLACK,GR))
    for sg in(1,-1):
        d=rod((-3.10,.42,.06*sg),(-3.10,.42,2.14*sg),.20,METAL,ST,16); add(d)
        for i,z in enumerate(np.arange(.14,2.12,.13)): 
            for e in range(3): a=e*2.094+i*.55; add(box(.10,.035,.03,METAL,AL,M=turnz(a)).move(-3.10+np.cos(a)*.23,.42+np.sin(a)*.23,z*sg))
        fl=sheet([(-3.50,.52),(-3.62,.36),(-3.80,.20),(-4.05,.11),(-4.30,.075)],.04*sg,2.20*sg,BLACK,(.028,.029,.032),.022,1); add(fl)
        for z in np.arange(.06,2.2,.058): add(box(.34,.028,.026,BLACK,(.045,.046,.05),x=-4.30,y=.055,z=z*sg))
    two(box(.03,.12,.12,RED,(.45,.015,.02),x=-3.545,y=.62,z=2.02))
    m=join(o); return m
if __name__=='__main__': m=build(); print(len(m.F),m.V.min(0).round(2),m.V.max(0).round(2)); pickle.dump({'basher':(m,)},open('basher.pkl','wb'))
