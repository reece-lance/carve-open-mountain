# fliers.py: the rescue helicopter and the snowmobile. noses towards +x here
import bpy, numpy as np, pickle
from scipy.interpolate import PchipInterpolator as PI
from mesh import *
from car import lean, pc
from basher import RED_,BK,GR,AL,ST,GL,extrude,sheet,track,turny,turnz,turnx,beltline
WH=(.80,.80,.78)
def hull(S,n=2.5,na=22,step=.07,k=PAINT,c=RED_,caps=True,nb=None):
    """S: rows of (x, middle height, half width, top, bottom). smooth along its length"""
    S=np.asarray(S,float); S=S[np.argsort(S[:,0])]; x=S[:,0]; d=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.abs(np.diff(S[:,3]))+np.abs(np.diff(S[:,2]))*.5))]; m=int(np.ceil(d[-1]/step)); xs=np.interp(np.linspace(0,d[-1],m+1),d,x); f=[PI(x,S[:,i])(xs) for i in range(1,S.shape[1])]; yc,w,t,b=f[:4]; nn=f[4] if len(f)>4 else np.full(len(xs),n)
    a=np.linspace(0,np.pi,2*na+1); P=[]; 
    for i in range(len(xs)):
        e=lean(nn[i],np.arccos(np.clip(np.cos(a),-1,1))); P.append(np.stack([np.full(len(a),xs[i]),yc[i]+np.where(e[0]>0,t[i],b[i])*e[0],w[i]*e[1]],1))
    P=[np.tile([xs[0]-.004,yc[0],0],(len(a),1))]+P+[np.tile([xs[-1]+.004,yc[-1],0],(len(a),1))]; P=np.stack(P); m=grid(P,k,A={'a':np.tile(a,(len(P),1))},C=c); m=m if (m.N*[0,0,1])[m.V[:,2]>w.max()*.7].sum()>0 else m.flip()
    return m
X=lambda m:m.V[:,0]; Y=lambda m:m.V[:,1]; Z=lambda m:m.V[:,2]
def band(m,f,w,k,c,only=None):
    """an even stripe along f=0"""
    m.cut(f(m)-w); m.cut(f(m)+w); q=np.abs(m.mid(f(m)))<w
    if only is not None: q&=only(m)
    m.K[q]=k; m.C[q]=c
def bend(P,n=22):
    from scipy.interpolate import CubicSpline as CS
    P=np.array(P,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; return CS(t,P)(np.linspace(0,t[-1],n))
def heli():
    o=[]; add=o.append; mir=lambda m:Mesh(m.V*[1,1,-1],m.F[:,::-1],m.K.copy(),{},(m.N if m.N is not None else m.normals().N)*[1,1,-1],m.C.copy()); two=lambda m:(add(m),add(mir(m)))
    H=[(2.38,1.30,.03,.03,.03),(2.33,1.31,.20,.14,.14),(2.2,1.33,.40,.31,.27),(2.0,1.36,.60,.50,.37),(1.7,1.42,.79,.72,.48),(1.35,1.47,.90,.90,.58),(1.0,1.51,.965,.985,.64),(.5,1.55,1.0,1.02,.71),(0,1.56,1.0,1.02,.73),(-.55,1.58,.98,1.0,.74),(-1.05,1.66,.86,.90,.70),(-1.45,1.77,.69,.74,.62),(-1.85,1.90,.49,.53,.47),(-2.25,1.99,.34,.36,.33),(-2.8,2.06,.27,.27,.26),(-3.6,2.13,.215,.21,.205),(-4.7,2.22,.155,.15,.145),(-5.6,2.29,.11,.11,.10),(-5.75,2.30,.04,.04,.04)]
    b=hull(H,2.7,26,.055); sw=pc([(-5.8,2.24),(-4,2.06),(-2.6,1.90),(-1.4,1.44),(-.4,1.16),(.8,1.08),(1.8,1.10),(2.5,1.16)])
    # white underneath, with a sweep up the tail, and a thin line above it
    b.paint(lambda m:Y(m)-sw(X(m)),PAINT,WH); f1=lambda m:np.abs(Y(m)-sw(X(m))-.075)-.017; b.cut(Y(b)-sw(X(b))-.058); b.cut(Y(b)-sw(X(b))-.092); k=np.abs(b.mid(Y(b))-sw(b.mid(X(b)))-.075)<.017; b.C[k]=WH
    sd=lambda m:m.mid(Z(m))>.30
    # the bubble: two big panes with a post between them, smaller ones low down to see the ground through
    W1=rpoly([(2.36,1.36),(2.18,1.70),(1.82,2.08),(1.42,2.33),(1.10,2.40),(1.00,1.62),(1.06,1.34),(1.7,1.27)],.05); top=pc([(h[0],h[1]+h[3]) for h in H]); fw=lambda m:np.maximum(np.maximum(1.33-Y(m)+.06*np.clip(Z(m)-.3,0,1),1.06-X(m)+np.clip(Y(m)-2.0,0,1)*.0),np.maximum(X(m)*0+Y(m)-(2.40),.028-Z(m)))
    b.paint(lambda m:fw(m)-.022,BLACK,BK,lambda m:m.mid(X(m))>.98); b.paint(lambda m:fw(m)+.004,GLASS,GL,lambda m:m.mid(X(m))>.98)
    W2=rpoly([(2.14,1.20),(1.62,1.18),(1.66,1.02),(1.95,1.06)],.04); b.paint(lambda m:W2(X(m),Y(m))-.012,BLACK,BK,lambda m:m.mid(Z(m))>.1); b.paint(lambda m:W2(X(m),Y(m)),GLASS,GL,lambda m:m.mid(Z(m))>.1)
    D1=[(.98,2.38),(.98,1.30),(.86,1.02),(.16,.98),(.16,2.42),(.98,2.38)]; D2=[(.14,2.44),(.14,.96),(-.86,1.02),(-.86,2.42),(.14,2.44)]
    for D,wn in((D1,[(.90,1.52),(.26,1.50),(.26,2.26),(.86,2.26)]),(D2,[(.04,1.50),(-.76,1.50),(-.70,2.24),(.04,2.26)])):
        b.stroke(D,.007,DARK,(.02,.02,.022),X,Y,sd); w=rpoly(wn,.07); b.paint(lambda m:w(X(m),Y(m))-.016,BLACK,BK,sd); b.paint(lambda m:w(X(m),Y(m)),GLASS,GL,sd)
    b.stroke([(-.9,1.86),(-1.55,1.92)],.008,DARK,(.02,.02,.022),X,Y,sd); b.stroke([(-1.05,1.3),(-1.05,2.35)],.005,DARK,(.02,.02,.022),X,Y,sd); b.stroke([(-2.3,1.6),(-2.3,2.4)],.005,DARK,(.03,.03,.03),X,Y,lambda m:m.mid(Z(m))>0)
    two(b)
    for x in(.62,-.62): two(box(.17,.035,.03,METAL,AL,r=.008,x=x,y=1.36,z=1.0)); 
    two(box(.44,.03,.24,METAL,ST,r=.01,x=.1,y=.74,z=1.0)); add(mir(box(.05,.05,.05,LAMP,(.05,.8,.15),r=.01,x=.75,y=1.18,z=.985))); add(box(.05,.05,.05,RED,(.7,.02,.02),r=.01,x=.75,y=1.18,z=.985))
    # engines, with intakes at the front and the exhausts behind, and the mast
    E=hull([(.92,2.48,.10,.04,.08),(.80,2.55,.30,.14,.16),(.55,2.62,.42,.24,.24),(.2,2.67,.475,.30,.30),(-.5,2.70,.48,.32,.38),(-1.1,2.62,.42,.30,.40),(-1.6,2.46,.28,.20,.30),(-1.9,2.34,.08,.06,.16)],3.6,16,.07); it=rpoly([(.86,2.50),(.62,2.52),(.60,2.72),(.74,2.70)],.02); E.paint(lambda m:it(X(m),Y(m)),BLACK,(.012,.012,.014),lambda m:m.mid(Z(m))>.06)
    lv=rpoly([(.25,2.60),(-.42,2.60),(-.42,2.82),(.25,2.80)],.03); E.paint(lambda m:lv(X(m),Y(m)),BLACK,(.015,.015,.017),sd); E.stroke([(-.52,2.36),(-.52,3.0)],.005,DARK,(.02,)*3,X,Y,sd); two(E)
    for x in np.arange(-.36,.24,.085): two(box(.05,.20,.016,PAINT,RED_,M=turny(.5)).move(x,2.71,.478))
    ex=lathe([(.085,-.02),(.115,-.02),(.125,.0),(.135,-.52)],16,METAL,(.30,.27,.24),axis='x'); inn=lathe([(0,-.12),(.10,-.12),(.112,-.01)],16,DARK,(.01,.01,.01),axis='x'); 
    for q in(ex,inn): q=q if q is ex else q; q.turn(turny(0.)); 
    exh=join([ex if ((ex.V-[0,0,0])*ex.N)[:,1:].sum()>0 else ex.flip(),inn if inn.N[:,0].sum()>0 else inn.flip()]); exh.turn(turny(np.pi-.30)); exh.turn(turnz(-.12)); two(exh.move(-1.52,2.66,.42))
    for r0,r1,y0,y1,c,k in((.30,.20,2.98,3.10,GR,BLACK),(.09,.075,3.0,3.44,AL,METAL),(.15,.15,3.14,3.17,AL,METAL),(.15,.15,3.28,3.31,ST,METAL)): add(rod((0,y0,0),(0,y1,0),r0,k,c,18,r2=r1))
    for i in range(4): a=i*np.pi/2+.4; add(rod((np.cos(a)*.13,3.16,np.sin(a)*.13),(np.cos(a)*.12,3.40,np.sin(a)*.12),.013,METAL,AL,6))
    # tail: fin, level wing with its end plates, gearbox, a hoop to keep the little rotor off the snow
    F_=[(-5.02,2.24),(-5.68,3.70),(-5.82,3.82),(-6.12,3.80),(-6.20,3.68),(-5.76,2.24),(-5.80,1.72),(-5.72,1.62),(-5.44,1.78)]; f=extrude(F_,-.030,.030,PAINT,RED_); f.stroke([(-5.4,3.28),(-6.2,3.20)],.05,PAINT,WH,X,Y); f.stroke([(-5.4,3.42),(-6.2,3.34)],.02,PAINT,WH,X,Y); f.stroke([(-5.42,2.3),(-6.02,3.78)],.006,DARK,(.02,)*3,X,Y); add(f)
    for sg in(1,-1):
        P=[(-4.72,2.27),(-4.80,2.295),(-4.98,2.292),(-5.16,2.27),(-4.98,2.252),(-4.80,2.248)]; w=extrude(P,.05*sg,.94*sg,PAINT,WH); add(w); e=extrude([(-4.74,2.06),(-4.66,2.30),(-4.80,2.58),(-5.10,2.58),(-5.22,2.34),(-5.16,2.10)],.93*sg,.955*sg,PAINT,RED_); add(e)
    add(rod((-5.75,2.55,.02),(-5.75,2.55,.30),.075,METAL,ST,14)); add(tube([(-5.15,1.98,0),(-5.45,1.62,0),(-5.75,1.50,0),(-6.05,1.60,0)],.02,METAL,AL,8)); add(rod((-6.0,3.82,0),(-6.0,3.90,0),.035,RED,(.8,.05,.02),10)); 
    # skids
    from scipy.interpolate import CubicSpline as CS
    def bend(P,n=22): P=np.array(P,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; return CS(t,P)(np.linspace(0,t[-1],n))
    two(tube(bend([(-1.80,.07,1.15),(-1.2,.07,1.15),(.4,.07,1.15),(1.5,.07,1.15),(2.0,.11,1.15),(2.32,.24,1.15),(2.5,.42,1.15)],26),.05,METAL,(.42,.44,.47),10))
    for x in(1.0,-.9): two(tube(bend([(x,.09,1.15),(x*.97,.35,1.08),(x*.92,.66,.85),(x*.88,.82,.40),(x*.88,.86,0)],14),.040,METAL,(.42,.44,.47),9)); two(rod((x-.09,.075,1.15),(x+.09,.075,1.15),.072,BLACK,BK,12))
    two(sheet([(.62,.32),(.10,.32)],1.02,1.24,BLACK,BK,.025)); two(rod((.35,.32,1.12),(.35,.86,.84),.02,METAL,ST,8))
    # what hangs off a rescue machine: a winch over the door, a searchlight, aerials, a wire cutter
    add(tube(bend([(.10,2.50,-.55),(.10,2.62,-.95),(.10,2.56,-1.32)],8),.045,METAL,(.65,.52,.05),9)); add(rod((.10,2.60,-1.18),(.10,2.26,-1.18),.085,METAL,(.65,.52,.05),14)); add(rod((.10,2.26,-1.18),(.10,2.02,-1.18),.008,METAL,ST,5))
    L=lathe([(0,.10),(.085,.10),(.095,.08),(.10,-.02),(.06,-.09),(0,-.10)],16,LAMP,(.9,.92,.95),axis='x',ks=[LAMP,METAL,METAL,METAL,METAL]); L.C[L.K==METAL]=ST; L=L if ((L.V)*L.N).sum()>0 else L.flip(); L.turn(turnz(-.4)); add(L.move(1.62,.86,.0)); add(rod((1.58,.94,0),(1.52,1.02,0),.03,METAL,ST,8))
    add(rod((1.32,2.36,0),(1.12,2.78,0),.022,BLACK,BK,6)); add(rod((.9,2.52,.2),(.7,2.95,.2),.008,BLACK,BK,5)); add(box(.30,.05,.12,PAINT,WH,r=.015,x=-3.1,y=2.36)); 
    return join(o)
def rotor():
    o=[]
    for i in range(4):
        P=[]; 
        for z,w,t in((.55,.055,.024),(.72,.12,.020),(1.0,.135,.018),(3.2,.135,.016),(4.60,.135,.014),(4.90,.12,.012),(4.96,.05,.005)): a=np.linspace(0,2*np.pi,11)[:-1]; P.append(np.stack([np.cos(a)*w-.02,np.sin(a)*t+.05+.0-(z/5)**2*.16+.10*np.cos(a)*w*.8,np.full(10,z)],1))
        m=grid(np.stack(P),BLACK,wrap=True,C=(.045,.048,.055)); m=m if m.N[m.V[:,1]>m.V[:,1].mean()][:,1].sum()>0 else m.flip(); m.cut(Z(m)-4.35); q=m.mid(Z(m)); m.C[q>4.35]=(.75,.52,.02); m.cut(Z(m)-4.62); q=m.mid(Z(m)); m.C[q>4.62]=(.6,.02,.02)
        m=join([m,box(.13,.055,.34,METAL,ST,r=.012,z=.40,y=.05),rod((0,.05,.12),(0,.05,.62),.035,METAL,AL,10),rod((.10,-.06,.18),(.10,.03,.42),.012,METAL,AL,6)]); m.turn(turny(i*np.pi/2)); o.append(m)
    o.append(rod((0,-.04,0),(0,.11,0),.17,METAL,ST,18,r2=.15)); o.append(rod((0,.10,0),(0,.19,0),.10,METAL,AL,14,r2=.05)); return join(o)
def small():
    o=[]
    for i in range(2): m=box(.10,.62,.016,BLACK,(.70,.70,.68),r=.006,y=.42); m.cut(Y(m)-.60); m.C[m.mid(Y(m))>.60]=(.6,.02,.02); m.turn(turnz(i*np.pi)); o.append(m)
    o.append(box(.05,.26,.03,METAL,ST)); o.append(rod((0,0,-.05),(0,0,.06),.06,METAL,ST,12)); return join(o)
def skidoo(c=(1,1,1),c2=WH):
    """painted parts are white here, and are given their colour in the game"""
    o=[]; add=o.append; mir=lambda m:Mesh(m.V*[1,1,-1],m.F[:,::-1],m.K.copy(),{},(m.N if m.N is not None else m.normals().N)*[1,1,-1],m.C.copy()); two=lambda m:(add(m),add(mir(m)))
    for m in track([(-1.36,.19,.13),(-.9,.115,.06),(.0,.115,.06),(.34,.30,.17)],-.19,.19,.10,.035,th=.012,bar=(.016,.042),bc=(.035,.036,.04),bk=BLACK): add(m)
    # rails and wheels inside the track
    for z in(.10,): two(tube([(.18,.17,z),(.0,.125,z),(-1.2,.125,z),(-1.36,.19,z)],.016,METAL,AL,6))
    for x,y,r in((-1.36,.19,.105),(-.75,.145,.055),(-.25,.145,.055),(.34,.30,.12)): w=lathe([(0,.02),(r*.4,.022),(r*.75,.012),(r*.8,.02),(r,.018),(r,-.02)],16,METAL,GR,ks=[METAL,METAL,METAL,BLACK,BLACK]); w.C[w.K==BLACK]=BK; w=w if w.N[:,2].sum()>0 else w.flip(); two(w.copy().move(x,y,.155)); two(w.copy().move(x,y,.05))
    def coil(a,b,r,t,n,w=.007,c=(.55,.03,.03)): a,b=np.array(a),np.array(b); d=b-a; L=np.linalg.norm(d); d/=L; u=np.cross(d,[1,0,0]); u/=np.linalg.norm(u); v=np.cross(d,u); s=np.linspace(0,1,n*9+1); return tube([a+d*L*(.12+.76*q)+r*(u*np.cos(q*n*2*np.pi)+v*np.sin(q*n*2*np.pi)) for q in s],w,PAINT,c,5)
    for a,b in(((-.35,.15,.0),(-.62,.40,.0)),((-.95,.15,.0),(-1.10,.40,.0))): add(rod(a,b,.018,METAL,AL,8)); add(coil(a,b,.034,0,6))
    # the tunnel over it, with a snow flap, and boards to stand on
    T_=[(-1.66,.30),(-1.60,.44),(.12,.46)]; add(sheet(T_,-.235,.235,METAL,(.36,.38,.40),.014,1)); two(sheet([(-1.60,.44),(-1.60,.25),(.12,.25)][0:1]+[(.12,.46)],.229,.241,METAL,(.36,.38,.40),.02)); two(extrude([(-1.62,.27),(-1.58,.45),(.14,.46),(.14,.26),(-1.2,.24)],.228,.242,METAL,(.36,.38,.40)))
    for x0,x1 in((-1.50,-.95),(-.86,-.35)): two(extrude([(x0,.30),(x0+.04,.40),(x1-.04,.40),(x1,.30)],.240,.2455,PAINT,c))
    two(box(1.42,.018,.17,METAL,ST,x=-.42,y=.275,z=.325)); two(tube([(.30,.34,.40),(.20,.295,.415),(-1.05,.295,.415),(-1.16,.30,.36)],.016,BLACK,BK,7))
    for x in np.arange(-1.06,.22,.064): two(box(.020,.018,.13,BLACK,(.05,.052,.056),x=x,y=.292,z=.325))
    add(sheet([(-1.62,.42),(-1.72,.28),(-1.76,.10)],-.215,.215,BLACK,(.03,.031,.034),.012,1)); add(tube([(-1.45,.46,.20),(-1.72,.52,.20),(-1.80,.52,.10),(-1.80,.52,-.10),(-1.72,.52,-.20),(-1.45,.46,-.20)],.015,BLACK,BK,7)); add(box(.03,.045,.26,RED,(.75,.02,.015),r=.008,x=-1.775,y=.565)); add(box(.08,.05,.30,BLACK,BK,r=.012,x=-1.74,y=.555))
    add(box(.42,.09,.26,BLACK,(.04,.042,.046),r=.02,x=-1.36,y=.50)); 
    # seat
    st=hull([(.02,.60,.06,.10,.10),(-.06,.60,.10,.125,.14),(-.30,.60,.135,.105,.15),(-.62,.60,.155,.10,.15),(-.88,.61,.160,.125,.16),(-1.06,.62,.150,.15,.16),(-1.16,.61,.115,.13,.14),(-1.20,.60,.05,.06,.08)],3.2,14,.045,BLACK,(.040,.042,.046)); st.paint(lambda m:(Y(m)-.555-.05*np.sin(X(m)*4)),BLACK,(.022,.023,.026)); band(st,lambda m:Y(m)-.60-.05*np.sin(X(m)*4),.011,PAINT,c,lambda m:m.mid(Z(m))>.05); two(st)
    # the body: a sharp nose, side panels with vents, dark underneath
    B=hull([(1.26,.41,.03,.02,.03,2.2),(1.21,.42,.15,.05,.08,2.4),(1.08,.44,.24,.10,.13,2.6),(.92,.455,.295,.155,.16,2.8),(.70,.475,.33,.225,.185,3.),(.46,.49,.345,.30,.20,3.),(.24,.50,.325,.36,.205,2.9),(.08,.50,.275,.365,.20,2.7),(-.04,.50,.19,.30,.17,2.6),(-.08,.50,.06,.12,.08,2.5)],2.7,24,.035,PAINT,c)
    lo=pc([(1.3,.42),(.9,.40),(.5,.40),(.1,.47),(-.1,.52)]); B.paint(lambda m:Y(m)-lo(X(m)),BLACK,BK)
    # a black flash along the side with vents in it, and a pale one along the top
    fl=rpoly([(.98,.475),(.36,.62),(.10,.70),(.02,.66),(.30,.50),(.60,.44)],.012); B.paint(lambda m:fl(X(m),Y(m)),BLACK,(.028,.029,.032),lambda m:m.mid(Z(m))>.12); cs=pc([(1.3,.0),(1.1,.055),(.5,.095),(.2,.115),(.0,.10)]); B.paint(lambda m:np.maximum(Z(m)-cs(X(m)),-(Y(m)-.5)),PAINT,c2); band(B,lambda m:Z(m)-cs(X(m))-.010,.009,BLACK,BK,lambda m:m.mid(Y(m))>.46)
    B.stroke([(.40,.30),(.44,.60),(.30,.86)],.0035,DARK,(.02,)*3,X,Y,lambda m:m.mid(Z(m))>.15); two(B)
    for i in range(5): two(box(.085,.012,.012,DARK,(.008,.008,.009),M=turnz(-.25)).move(.46-.0*i+.09*(i-2),.535-.022*(i-2),.345-.008*abs(i-2)))
    for sg in(1,): 
        L=lathe([(0,.03),(.06,.026),(.085,.010),(.095,-.012)],20,LAMP,(.86,.89,.93),axis='x'); L=L if L.N[:,0].sum()>0 else L.flip(); L.V*=[1,.62,1.25]; L.normals(); L=L if L.N[:,0].sum()>0 else L.flip(); L.turn(turnz(.75)); L.turn(turny(-.40)); R_=lathe([(.095,-.012),(.107,.0),(.112,-.03)],20,BLACK,BK,axis='x'); R_.V*=[1,.64,1.25]; R_.normals(); R_=R_ if R_.N[:,0].sum()>0 else R_.flip(); R_.turn(turnz(.75)); R_.turn(turny(-.40)); two(L.move(1.07,.535,.145)); two(R_.move(1.07,.535,.145))
    add(tube([(.98,.34,.25),(1.18,.31,.20),(1.26,.31,.10),(1.26,.31,-.10),(1.18,.31,-.20),(.98,.34,-.25)],.017,BLACK,BK,8)); two(rod((1.22,.31,.16),(1.14,.40,.13),.012,BLACK,BK,6))
    # screen, dials, bars with guards
    ws=[]; 
    for f_ in np.linspace(0,1,7): a=np.linspace(0,1.12,12); r=.255-.02*f_; ws.append(np.stack([.16+.20*(1-f_)+np.cos(a)*r*.62-.02,np.full(12,.80+.185*f_)-.06*f_*(a/1.12)**2,np.sin(a)*r],1))
    g=grid(np.stack(ws),GLASS,C=(.03,.034,.042)); g=g if g.N[:,0].sum()>0 else g.flip(); bkf=g.copy().flip(); two(g); two(bkf); two(tube(ws[-1],.007,BLACK,BK,5))
    add(box(.10,.11,.24,BLACK,(.03,.031,.034),r=.02,M=turnz(.7)).move(.13,.87,0)); add(box(.008,.07,.15,GLASS,(.10,.26,.34),M=turnz(.7)).move(.092,.905,0))
    add(rod((.10,.70,0),(.0,.98,0),.032,BLACK,BK,10)); two(tube([(-.02,.985,0),(-.02,.985,.15),(-.05,1.0,.26),(-.085,.992,.40)],.0145,METAL,(.10,.105,.115),8)); add(box(.075,.075,.18,BLACK,(.035,.036,.04),r=.02,x=-.02,y=1.0)); add(box(.080,.02,.12,PAINT,c,r=.006,x=-.02,y=1.036)); two(rod((-.052,1.0,.268),(-.088,.991,.398),.0215,BLACK,(.03,.031,.034),10)); 
    two(rod((-.02,1.0,.24),(.0,.985,.38),.006,METAL,AL,6)); G=[(.035,1.0,.22),(.055,.995,.31),(.03,.985,.41),(-.06,.985,.432)]; two(tube(G,.011,BLACK,BK,6)); 
    gd=[]; 
    for y,dx in((-.055,-.006),(0,.004),(.045,-.004)): gd.append(np.array([(p[0]+.012+dx,p[1]+y,p[2]) for p in [(.035,1.0,.22),(.052,.995,.27),(.055,.995,.33),(.030,.985,.41),(-.02,.985,.428)]]))
    g=grid(np.stack(gd),PAINT,C=c); g=g if g.N[:,0].sum()>0 else g.flip(); two(g); two(g.copy().move(-.004).flip())
    # skis in front, on arms and springs
    z=.52; pr=[(1.66,.245,.02),(1.61,.18,.048),(1.50,.10,.066),(1.34,.05,.074),(1.10,.030,.074),(.72,.030,.068),(.50,.040,.058),(.45,.05,.03)]; q=np.array(pr)[::-1]; xs=np.linspace(q[0,0],q[-1,0],24); yy=PI(q[:,0],q[:,1])(xs); ww=PI(q[:,0],q[:,2])(xs); R=[]
    for zz,dy in((-1,.012),(-.93,.026),(-.35,.022),(-.25,.034),(.25,.034),(.35,.022),(.93,.026),(1,.012)): R.append(np.stack([xs,yy+dy,z+ww*zz],1))
    g=grid(np.stack(R),PAINT,C=c); g=g if g.N[:,1].sum()>0 else g.flip(); two(g); u=grid(np.stack([np.stack([xs,yy+.012,z+ww*s_],1) for s_ in(-1,1)]),BLACK,C=BK); u=u if u.N[:,1].sum()<0 else u.flip(); two(u); two(rod((1.3,.008,z),(.62,.0,z),.008,METAL,AL,5))
    two(tube(bend([(1.63,.24,z),(1.63,.30,z),(1.55,.325,z),(1.45,.27,z),(1.36,.10,z)],14),.012,BLACK,BK,7)); two(box(.22,.085,.055,BLACK,(.04,.042,.046),r=.015,x=.93,y=.10,z=z)); two(rod((.93,.10,z),(.84,.42,.475),.030,METAL,(.30,.31,.33),10)); 
    for x,y in((.70,.40),(1.0,.40)): two(rod((.86,y-.02,.48),(x,.44,.26),.016,METAL,(.10,.105,.115),7)); two(rod((.89,.24,.495),(x,.33,.24),.016,METAL,(.10,.105,.115),7))
    two(rod((.86,.27,.47),(.78,.64,.27),.020,METAL,AL,9)); two(coil((.86,.27,.47),(.78,.64,.27),.036,0,7)); two(rod((.95,.18,.50),(1.02,.38,.14),.010,METAL,AL,6))
    # your skis along the side
    for k in(-1,1): s_=box(1.40,.020,.074,PAINT,(.50,.03,.02),r=.005,M=turnz(.045)); s_.move(-.98,.505,.315+k*.042); add(s_); s_=box(.18,.018,.072,PAINT,(.50,.03,.02),r=.005,M=turnz(.5)); add(s_.move(-.21,.575,.315+k*.042)); add(box(.17,.05,.055,BLACK,BK,r=.012,x=-.95,y=.532,z=.315+k*.042))
    for x in(-.55,-1.35): add(box(.03,.075,.19,BLACK,BK,r=.01,x=x,y=.50+(-.98-x)*-.045,z=.315))
    return join(o)
if __name__=='__main__':
    O={'heli':(heli(),),'rotor':(rotor(),),'small':(small(),),'skidoo':(skidoo(c=(1,1,1)),)}
    for k,v in O.items(): print(k,len(v[0].F),v[0].V.min(0).round(2),v[0].V.max(0).round(2))
    pickle.dump(O,open('fliers.pkl','wb'))
