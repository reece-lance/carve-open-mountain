# car.py: ordinary cars and vans, of nobody's make. each is two smooth skins (the body, and the glasshouse on top of it) with the windows, lamps and doors cut into them
import numpy as np
from scipy.interpolate import PchipInterpolator as PI
from scipy.spatial import cKDTree
from mesh import *
def pc(L): L=np.asarray(L,float); L=L[np.argsort(L[:,0])]; f=PI(L[:,0],L[:,1]); a,b=L[0,0],L[-1,0]; return lambda x:f(np.clip(x,a,b))
def lean(n,a): return np.sign(np.cos(a))*np.abs(np.cos(a))**(2/n),np.abs(np.sin(a))**(2/n)
def ring(nf,nr,step,L,W,dense=()):
    """angles round half of the plan, spaced evenly along it, closer together at the corners"""
    a=np.linspace(0,np.pi,6001); n=np.where(a<np.pi/2,nf,nr); x,z=lean(n,a); P=np.stack([x*L/2,z*W],1); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-12; tu=np.r_[0,np.cumsum(np.linalg.norm(np.diff(T,axis=0),axis=1))]; g=d/step+tu*7.; m=int(np.ceil(g[-1])); return np.interp(np.linspace(0,g[-1],m+1),g,a)
def wheel(R,w,style=0,side=1):
    """outer face towards +z. style: how many spokes"""
    r=R*.68; t=lathe([(r*.985,-w*.30),(r*1.0,w*.43),(r*1.05,w*.5),(R*.86,w*.52),(R*.945,w*.47),(R*.99,w*.33),(R,w*.1),(R,-w*.25),(R*.96,-w*.5),(r,-w*.5)],28,BLACK,(.05,.05,.055)); t.K[:]=BLACK
    rr=np.r_[.10,.2,.32,.46,.6,.74,.86,.94,1.]*r; n=60; a=np.arange(n)/n*2*np.pi; q=rr/r; dish=np.array([.036,.036,.030,.018,.010,.010,.018,.040,.052])-.012+w*.30; k=[5,10,7,0][style]; P=np.stack([rr[:,None]*np.cos(a),rr[:,None]*np.sin(a),np.repeat(dish[:,None],n,1)],-1); f=grid(P,METAL,wrap=True,C=(.62,.64,.67)); 
    if f.N[:,2].mean()<0: f.flip()
    hub=lathe([(0,w*.30+.034),(.030,w*.30+.034),(.040,w*.30+.028),(.042,w*.30+.0)],16,METAL,(.5,.52,.55)); 
    if (hub.N[:,2].mean())<0: hub.flip()
    if style<3:
        def hole(m): x,y=m.V[:,0],m.V[:,1]; p=np.hypot(x,y)/r; an=np.arctan2(y,x)*k/(2*np.pi); s=np.abs(an-np.round(an))/k*2*np.pi*p*r; wd=.017+.020*(1-p)*(1 if style!=1 else .5); return np.maximum(np.maximum(wd-s,p-.86),.26-p)
        m=f.paint(hole,DARK,(.03,.03,.035)); f.V=f.V
        # the holes are set back
        back=Mesh(f.V.copy(),f.F[m],f.K[m],{},f.N.copy(),f.C[m]).tidy(); back.V[:,2]-=.06; f.drop(m); f=join([f,back])
    else:
        def hole(m): x,y=m.V[:,0],m.V[:,1]; p=np.hypot(x,y); an=np.arctan2(y,x)*12/(2*np.pi); s=np.abs(an-np.round(an))/12*2*np.pi*r*.66; return np.hypot(s,p-r*.66)-.017
        f.paint(hole,DARK,(.04,.04,.045))
    m=join([t,f,hub]); return m
def car(S):
    L,W,H,wb,R=S['L'],S['W']/2,S['H'],S['wb'],S['R']; fo=S['fo']; xf0=wb/2+fo; xr0=xf0-L; xm=(xf0+xr0)/2; ysh=pc(S['belt']); yb=S.get('yb',.24); nf,nr=S.get('nf',4.2),S.get('nr',5.5); base=float(ysh(0.)); parts=[]; bk=(.035,.036,.04); clad=S.get('clad',False)
    # ---- the body, from the sills to the shoulder
    A=ring(nf,nr,.062,L,W); nose=pc(S['nose']); tail=pc(S['tail']); side=pc(S['side']); cx,cz=lean(np.where(A<np.pi/2,nf,nr),A)
    t=np.r_[np.linspace(0,1,21)]; rows=[]; att={k:[] for k in('q','x0')}; mid=np.stack([cx*L/2,cz*W],1); q=np.r_[0,np.cumsum(np.linalg.norm(np.diff(mid,axis=0),axis=1))]; Q=q[-1]
    def at(u,inset=0.): # u: how high, as part of the way from the sill to the shoulder there
        x=xm+cx*L/2
        for _ in range(3): y=yb+(ysh(x)-.035-yb)*u; hh=y/base; xF=xf0+nose(hh)-inset; xR=xr0-tail(hh)+inset; w=W+side(hh)-inset; x=np.where(cx>0,xm+cx*(xF-xm),xm+cx*(xm-xR))
        z=cz*w; 
        for xw in(wb/2,-wb/2): r=np.hypot(x-xw,y-R); z=z+np.where(cz>.8,S.get('flare',.016)*np.exp(-((r-R-.09)/.085)**2)*ss(.8,.97,cz),0)
        return x,y,z
    for u in t: x,y,z=at(u); rows.append(np.stack([x,y,z],1))
    rs=.042
    for a in(.35,.75,1.1,np.pi/2): x,y,z=at(1.,rs*(1-np.cos(a))); rows.append(np.stack([x,y+rs*.85*np.sin(a),z],1))
    x,y,z=at(1.,rs+.05); rows.append(np.stack([x,y+rs*.85-.004,z],1)); x,y,z=at(1.,rs+.10); rows.append(np.stack([x,y+rs*.85-.06,z],1)); P=np.stack(rows); nr_=len(P)
    b=grid(P,PAINT,A={'q':np.tile(q,(nr_,1)),'row':np.repeat(np.arange(nr_),len(q)).reshape(nr_,-1)})
    if (b.N*[0,0,1])[b.V[:,2]>W*.9].sum()<0: b.flip()
    full=b.copy(); X=lambda m:m.V[:,0]; Y=lambda m:m.V[:,1]; Z=lambda m:m.V[:,2]; qf=lambda m:m.A['q']; qb=lambda m:Q-m.A['q']; sidey=lambda m:m.mid(m.V[:,2])>W*.72; low=lambda m:m.mid(m.A['row'])<20.5
    # wheel arches
    Ra=R+.052
    for xw in(wb/2,-wb/2): f=lambda m:np.hypot(X(m)-xw,Y(m)-R)-Ra; b.cut(f(b)); b.drop((b.mid(f(b))<0)&(b.mid(Z(b))>W*.5))
    # the parts that are bare black plastic, along the bottom
    sill=yb+(.115 if clad else .05); b.paint(lambda m:Y(m)-(sill+(S.get('bump',.12) if clad else .03)*ss(.62,1.,np.abs(X(m)-xm)/(L/2))),BLACK,bk,low)
    if clad:
        for xw in(wb/2,-wb/2): b.paint(lambda m:np.hypot(X(m)-xw,Y(m)-R)-Ra-.055,BLACK,bk,sidey)
    gap=lambda f,w=.0042,only=None:b.paint(lambda m:f(m)-w,DARK,(.02,.02,.022),(lambda m:low(m)&(only(m) if only else True)&(m.K==PAINT)))
    # doors
    for D in S['doors']: b.stroke(D,.0045,DARK,(.02,.02,.022),X,Y,lambda m:low(m)&sidey(m)&(m.K==PAINT))
    # front: grille, lower mouth, lamps, plate
    front=lambda m:m.mid(X(m))>xm+L*.3; rear=lambda m:m.mid(X(m))<xm-L*.3
    def patch(P_,k,c,far,who):
        P_=np.array(P_,float); lo=np.ptp(P_[:,1])
        if lo<.02: y_=P_[:,1].mean()*base; b.stroke([(max(P_[0,0],-.02),y_),(P_[:,0].max(),y_)],lo*base/2,k,c,far,Y,who)
        else: f=rpoly(P_,min(S.get('rd',.022),lo*.3)); b.paint(lambda m:f(far(m),Y(m)/base),k,c,who)
    for P_,k,c in S['front']: patch(P_,k,c,qf,front)
    for P_,k,c in S['rear']: patch(P_,k,c,qb,rear)
    # bonnet front edge and tailgate
    if 'gate' in S: b.stroke([(u,v*base) for u,v in S['gate']],.0045,DARK,(.02,.02,.022),qb,Y,lambda m:low(m)&rear(m)&(m.K==PAINT))
    parts.append(b.mirror())
    tr=cKDTree(full.V[:,:2][full.V[:,2]>W*.6]); fz=full.V[full.V[:,2]>W*.6][:,2]; zat=lambda x,y:(lambda d,i:(fz[i]/(d+1e-4)).sum(-1)/(1/(d+1e-4)).sum(-1))(*tr.query(np.stack([x,y],-1),4))
    # inside the arches
    for xw in(wb/2,-wb/2):
        y0=yb-.005; a0=np.arcsin(np.clip((y0-R)/Ra,-1,1)); a=np.linspace(a0,np.pi-a0,27); ex,ey=xw+Ra*np.cos(a),R+Ra*np.sin(a); ez=zat(ex,ey); rr=[(1.,.0),(.985,-.004),(.975,-.03),(.985,-.05),(1.0,-.30)]; G=np.stack([np.stack([xw+(ex-xw)*k,R+(ey-R)*k,ez+d],1) for k,d in rr]); m=grid(G,BLACK if clad else PAINT,C=bk if clad else (1,1,1)); rw=m.mid(m.V[:,2]-W); 
        if (m.N@np.array([0,-1,0]))[np.abs(m.V[:,0]-xw)<.1].sum()<0: m.flip()
        m.K[rw<-.03]=DARK; m.C[rw<-.03]=(.018,.018,.02); parts.append(m.mirror()); ce=np.array([xw,R*.8,W-.30]); c=np.stack([ex,ey,np.full(len(a),W-.31)],1); d=grid(np.stack([c,np.tile(ce,(len(a),1))]),DARK,C=(.015,.015,.017)); d=d if d.N[:,2].sum()>0 else d.flip(); parts.append(d.mirror())
    # underneath
    r0=P[0]; u=grid(np.stack([r0,r0*[1,1,.0]+[0,.0,0]]),DARK,C=(.015,.015,.017)); u=u if u.N[:,1].sum()<0 else u.flip(); parts.append(u.mirror())
    # ---- bonnet
    w0,w1,r0_,r1_=S['ws0'],S['ws1'],S['rw0'],S['rw1']; top=pc(S['roof']); x,y,z=at(1.,rs+.007); y=y+rs*.85+.003; k=x>w0-.42; ed=np.stack([x,y,z],1)[k]; zmax=lambda xx:np.interp(xx,np.sort(x[cx>=0]),z[cx>=0][np.argsort(x[cx>=0])]); cr=S.get('crown',.05); rows=[]; xfr=ed[:,0].max()
    for r in np.r_[0,.012,.05,.12,.22,.34,.46,.6,.74,.88,1.]: zz=ed[:,2]*(1-r); u=zz/np.maximum(zmax(ed[:,0]),.02); d=xfr-ed[:,0]+np.maximum(0,ed[:,2]*0); hy=ed[:,1]+cr*(1-u**2.4)*ss(0,.5,d+.35*r)*(r>0)-(.010 if r==0 else 0); rib=.010*np.exp(-((np.abs(u)-.52)/.05)**2)*ss(.1,.5,d); rows.append(np.stack([ed[:,0],hy+rib*(r>0),zz],1))
    h=grid(np.stack(rows),PAINT); h=h if h.N[:,1].sum()>0 else h.flip(); h.paint(lambda m:m.V[:,0]-(w0+.045+.0*m.V[:,2]-.22*(np.abs(m.V[:,2])/W)**3),BLACK,bk); parts.append(h.mirror())
    # ---- the glasshouse
    ng,nh=S.get('ng',6.),S.get('nh',7.); xg=w1-S.get('deep',.42); Lg=w0-r0_; B=ring(ng,nh,.062,Lg,W); gx,gz=lean(np.where(B<np.pi/2,ng,nh),B); wg0,tb=W+side(1.)-S.get('step',.045),S['tumble']; rows=[]; lv=[]; bow=S.get('bow',.03); 
    def gl(s_,inset=0.,up=0.):
        xF=w0+(w1-w0)*s_+bow*np.sin(np.pi*s_)-inset; xR=r0_+(r1_-r0_)*s_-S.get('bowr',.02)*np.sin(np.pi*s_)+inset; w=wg0-tb*s_**1.25-inset; x=np.where(gx>0,xg+gx*(xF-xg),xg+gx*(xg-xR)); lo=ysh(x)-.045; y=lo+(top(x)-.052-lo)*s_+up; return x,y,gz*w
    for s_ in np.r_[0,.04,np.linspace(.1,1,13)]: x,y,z=gl(s_); rows.append(np.stack([x,y,z],1)); lv.append(s_)
    for i,u in((.008,.022),(.024,.037),(.052,.046),(.09,.050)): x,y,z=gl(1.,i,u); rows.append(np.stack([x,y,z],1)); lv.append(1.+i)
    x,y,z=gl(1.,.09,.050); wt=wg0-tb-.09
    for r in(.12,.28,.46,.64,.82,1.): rows.append(np.stack([x,y+.022*(1-(1-r)**2),z*(1-r)],1)); lv.append(1.1+r)
    Pg=np.stack(rows); qg=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.stack([gx*Lg/2,gz*W],1),axis=0),axis=1))]; g=grid(Pg,PAINT,A={'s':np.repeat(np.array(lv)[:,None],len(B),1),'g':np.tile(gz,(len(lv),1)),'c':np.tile(gx,(len(lv),1))}); g=g if (g.N*[0,0,1])[g.V[:,2]>W*.7].sum()>0 else g.flip(); gfull=g.copy()
    up=lambda m:m.mid(m.A['s'])<1.003; sd=lambda m:up(m)&(m.mid(m.A['g'])>.93); fr=lambda m:up(m)&(m.mid(m.A['c'])>0)&(m.mid(m.A['g'])<.935); rr=lambda m:up(m)&(m.mid(m.A['c'])<0)&(m.mid(m.A['g'])<.95)
    ap=lambda y_:w0+(w1-w0)*np.clip((y_-base)/(H-.05-base),0,1); pil=S.get('pillar',.17); top_y=lambda x_:float(top(x_))-.085; by=lambda x_:float(ysh(x_))+.018; wr0,wr1=S['win']
    N=9; fx=ap(np.linspace(base,H-.13,N))-pil; Pw=[(fx[0]-.02,by(fx[0]))]+[(fx[i],np.linspace(base,H-.13,N)[i]) for i in range(2,N)]; tx=np.linspace(fx[-1]-.12,wr1,6); Pw+=[(a_,top_y(a_)) for a_ in tx]; Pw+=[(wr0,by(wr0))]+[(a_,by(a_)) for a_ in np.linspace(wr0,fx[0],7)[1:-1]]; fw=rpoly(Pw,.028)
    if S.get('windows',True):
        g.paint(lambda m:fw(X(m),Y(m))-.011,BLACK,bk,sd); pi=lambda m:np.min([np.abs(X(m)-(px+(Y(m)-base)*sl))-pw for px,pw,sl in S['pillars']],axis=0) if S['pillars'] else np.full(len(m.V),1.)
        for px,pw,sl in S['pillars']:
            for e in(-1,1): g.cut(X(g)-(px+(Y(g)-base)*sl)-e*pw,sd(g))
        g.paint(lambda m:np.maximum(fw(X(m),Y(m))+.006,-pi(m)),GLASS,(.02,.026,.034),sd)
    else:
        fc=rpoly([(p[0],p[1]) for p in Pw if p[0]>S['cab']]+[(S['cab'],top_y(S['cab'])),(S['cab'],by(S['cab']))],.028); g.paint(lambda m:fc(X(m),Y(m))-.011,BLACK,bk,sd); g.paint(lambda m:fc(X(m),Y(m))+.006,GLASS,(.02,.026,.034),sd)
    # windscreen: glass to the pillars, with a black border baked into it
    fs=lambda m:np.maximum(m.A['g']-.905,np.maximum(.03-m.A['s'],m.A['s']-.955))
    g.paint(lambda m:fs(m)-.004,BLACK,bk,fr); g.paint(lambda m:fs(m)+.012,GLASS,(.02,.026,.034),fr)
    a_,b_=S.get('back',(.16,.86)); fb=lambda m:np.maximum((m.A['g']-S.get('backw',.86))*1.,np.maximum(a_-m.A['s'],m.A['s']-b_)*.6)
    g.paint(lambda m:fb(m)-.006,BLACK,bk,rr); g.paint(lambda m:fb(m)+.012,GLASS,(.02,.026,.034),rr)
    parts.append(g.mirror())
    # ---- things fixed to it
    z1=lambda x_,y_:float(zat(np.array([x_]),np.array([y_]))[0]); add=lambda m:parts.append(m.mirror())
    mx=w0-.36; my=base+.10; zz=wg0+.0; sh=lathe([(0,-.045),(.060,-.043),(.084,-.034),(.092,0),(.082,.03),(.055,.048),(.02,.056),(0,.057)],20,PAINT,axis='x'); an=np.arctan2(sh.V[:,1],sh.V[:,2]); sq=(np.abs(np.cos(an))**4+np.abs(np.sin(an))**4)**-.25; sh.V=sh.V*np.stack([sq*0+1,sq*.74,sq*1.08],1); sh.normals(); add(sh.copy().move(mx,my,zz+.165)); gm=box(.004,.115,.185,GLASS,(.16,.19,.23),x=mx-.047,y=my,z=zz+.165); add(gm); add(rod((mx+.01,my-.055,zz-.0),(mx,my-.035,zz+.09),.022,BLACK,bk,8))
    for hx,hy in S['handles']: add(box(.19,.026,.022,PAINT,r=.008,x=hx,y=hy,z=z1(hx,hy)+.016)); add(box(.14,.045,.004,DARK,(.02,.02,.022),x=hx,y=hy-.004,z=z1(hx,hy)+.003))
    # plates
    for sg,yy in((1,S['pf']),(-1,S['pr'])):
        x_=full.V[(np.abs(full.V[:,1]-yy)<.05)&(full.V[:,2]<.05)][:,0]; x_=x_.max() if sg>0 else x_.min(); parts.append(box(.02,.125,.55,BLACK,bk,x=x_+sg*.006,y=yy)); parts.append(box(.02,.108,.52,PLATE,(.80,.80,.78),x=x_+sg*.009,y=yy)); 
        for e in(-1,1): parts.append(box(.02,.108,.042,PLATE,(.02,.10,.48),x=x_+sg*.0098,y=yy,z=e*.239))
        g_=np.random.default_rng(int(L*100)); o=-.185
        for ch in range(9):
            if ch in(2,6): parts.append(box(.02,.012,.018,PLATE,(.03,.03,.03),x=x_+sg*.0098,y=yy,z=o+.009)); o+=.032; continue
            for bar in g_.permutation(5)[:3]: d=[(.0,.011,.072),(.027,.011,.072),(.0135,.036,.012),(.0135,.036,.012),(.0135,.036,.012)][bar]; parts.append(box(.02,d[2],d[1],PLATE,(.03,.03,.03),x=x_+sg*.0098,y=yy+(0 if bar<2 else (bar-3)*.030),z=o+d[0]+.005))
            o+=.047
    # wipers
    for z0,z2 in((-.05,-.62),(.55,.02)):
        u=[]; 
        for f_ in np.linspace(0,1,6): z_=z0+(z2-z0)*f_; s_=.05+.10*f_; x,y,z=gl(s_); o=np.argsort(np.where(gx>0,z,9)); xx=np.interp(abs(z_),z[o][:len(o)//2],x[o][:len(o)//2]); yy=np.interp(abs(z_),z[o][:len(o)//2],y[o][:len(o)//2]); u.append((xx+.018,yy+.008,z_))
        parts.append(tube(u,.0085,BLACK,(.02,.02,.022),5))
    if S.get('rails'):
        for _ in(0,):
            xs=np.linspace(w1-.14,r1_+.12,14); yy=top(xs)+.012+.036*np.minimum(1,np.minimum(np.arange(14),13-np.arange(14))/1.2); add(tube(np.stack([xs,yy,np.full(14,wg0-tb-.085)],1),.014,METAL,(.45,.47,.5) if S['rails']==1 else bk,7))
    if S.get('exhaust',True): parts.append(rod((xr0+.10,yb+.02,-.45),(xr0-.012,yb+.0,-.45),.03,METAL,(.4,.41,.43),10))
    wh=wheel(R,S.get('tw',.215),S.get('spokes',0)); 
    for xw in(wb/2,-wb/2): m=wh.copy().move(xw,R,W-.125+S.get('track',0)); add(m)
    body=join(parts); 
    # ---- snow: a thick soft layer on whatever faces up
    G=np.random.default_rng(int(L*77)); ph=G.random(8)*6.28; nz=lambda x,z:.5*np.sin(x*2.3+ph[0]+z*1.1)+.3*np.sin(x*4.7+ph[1]-z*2.9)+.2*np.sin(x*8.1+z*6.3+ph[2]); snow=[]
    def slab(P0,cen,T,edge=.05):
        # P0: the rim of it on the metal. grows up and out a little, then closes over
        R_=[]; 
        for up,ins in((-.012,.0),(T*.30,-.018),(T*.62,-.012),(T*.86,.016),(T*.98,.055),(T*1.0,.11)): d=cen-P0; l=np.linalg.norm(d[:,[0,2]],axis=1)[:,None]+1e-6; q_=P0+d*[1,0,1]/l*np.minimum(ins,l*.9); q_=q_.copy(); q_[:,1]+=up*(1+.22*nz(q_[:,0],q_[:,2])*(up>0)); R_.append(q_)
        for r in(.25,.5,.75,1.): q_=R_[5]*(1-r)+cen*r; q_=q_.copy(); q_[:,1]=(P0[:,1]*(1-r)+cen[:,1]*r)+T*(1+.22*nz(q_[:,0],q_[:,2]))+.03*r; R_.append(q_)
        m=grid(np.stack(R_),SNOW,C=(.93,.95,.98)); m=m if m.N[:,1].sum()>0 else m.flip(); return m
    x,y,z=gl(1.,.035,.045); P0=np.stack([x,y,z],1); snow.append(slab(P0,np.stack([x,top(x)+.02,z*0],1),S.get('snow',.13)).mirror())
    x,y,z=at(1.,rs+.02); k=(x>w0+.03); y=y+rs*.85; e=np.stack([x,y,z],1)[k]; e=np.concatenate([e,[[w0+.03,e[-1,1],e[-1,2]]]]); e=np.concatenate([e,np.stack([np.full(6,w0+.03+.0),np.full(6,e[-1,1]+cr*.6),np.linspace(e[-1,2],0,7)[1:]],1)]); cc=np.stack([np.clip(e[:,0],w0+.25,xfr-.25),np.interp(e[:,0],[w0,xfr],[float(ysh(w0)),float(ysh(xfr))])+cr,e[:,2]*0],1); snow.append(slab(e,cc,S.get('snow',.13)*.72).mirror())
    # and a drift lying up the bottom of the windscreen
    R_=[]
    for s_,o_ in((.0,.10),(.05,.115),(.13,.085),(.22,.045),(.30,.004)): x,y,z=gl(s_); k=(gx>0)&(gz<.93); R_.append(np.stack([x[k]+o_,y[k]+o_*.55+.012*nz(z[k]*3,x[k]),z[k]],1))
    m=grid(np.stack(R_),SNOW,C=(.93,.95,.98)); m=m if m.N[:,1].sum()>0 else m.flip(); snow.append(m.mirror())
    return body,join(snow)
C_=(.035,.036,.04)
def specs():
    head=lambda a,b,lo,hi,d=.03:[(a,lo+d),(a+.05,lo),(b-.02,lo+d*1.6),(b,hi-.005),(a+.10,hi),(a,hi-.03)]
    suv=dict(L=4.42,W=1.84,H=1.66,wb=2.66,R=.352,fo=.86,yb=.27,belt=[(-2.2,1.10),(-1.2,1.075),(0,1.05),(.85,1.035),(1.5,.99),(2.0,.93),(2.25,.88)],nose=[(.2,-.09),(.32,-.02),(.48,.0),(.62,-.012),(.8,-.045),(.92,-.085),(1.0,-.13)],tail=[(.2,-.07),(.35,.0),(.5,.012),(.62,-.015),(.8,-.035),(1.0,-.055)],side=[(.2,-.05),(.32,-.012),(.5,.0),(.66,.0),(.79,-.010),(.81,-.022),(1.0,-.055)],
        ws0=.98,ws1=.20,rw0=-2.10,rw1=-1.86,roof=[(-2.0,1.585),(-1.2,1.63),(-.3,1.655),(.3,1.65),(1.,1.62)],tumble=.155,win=(-1.86,-1.62),pillars=[(-.12,.028,0),(-1.20,.034,-.12)],clad=True,flare=.02,rails=1,spokes=0,
        doors=[[(.93,1.02),(.90,.75),(.86,.42),(.80,.36),(-.10,.36)],[(-.12,1.06),(-.12,.36)],[(-1.13,1.07),(-1.10,.86),(-.96,.70),(-.88,.55),(-.86,.36),(-.12,.36)]],handles=[(.03,.90),(-.98,.925)],
        front=[(head(.44,.98,.70,.815),BLACK,C_),(head(.46,.965,.712,.805,.026),LAMP,(.80,.84,.88)),([(-.2,.70),(.42,.70),(.40,.80),(-.2,.80)],BLACK,C_),([(-.2,.725),(.40,.725),(.40,.732),(-.2,.732)],METAL,(.55,.57,.6)),([(-.2,.765),(.40,.765),(.40,.772),(-.2,.772)],METAL,(.55,.57,.6)),([(-.2,.30),(.55,.30),(.48,.42),(-.2,.42)],DARK,(.02,.02,.022)),([(.66,.38),(.80,.38),(.80,.45),(.66,.45)],LAMP,(.7,.74,.78))],
        rear=[([(.56,.74),(1.0,.76),(1.02,.93),(.86,.94),(.60,.90)],RED,(.42,.015,.02)),([(.62,.80),(.90,.805),(.90,.835),(.62,.83)],LAMP,(.8,.8,.8)),([(-.2,.26),(.62,.26),(.60,.36),(-.2,.36)],BLACK,C_),([(.64,.40),(.78,.40),(.78,.43),(.64,.43)],RED,(.42,.015,.02))],gate=[(-.1,.52),(.70,.52),(.76,.60),(.76,1.0)],pf=.50,pr=.80,snow=.15)
    hatch=dict(L=3.68,W=1.66,H=1.60,wb=2.32,R=.298,fo=.70,yb=.24,belt=[(-1.9,1.04),(-1,1.03),(0,1.01),(.8,.99),(1.3,.95),(1.7,.89),(1.9,.86)],nose=[(.2,-.07),(.35,-.0),(.5,.0),(.65,-.012),(.82,-.04),(.94,-.08),(1.,-.12)],tail=[(.2,-.05),(.38,.0),(.55,.004),(.7,-.012),(1.0,-.03)],side=[(.2,-.04),(.34,-.01),(.5,.0),(.7,.0),(.80,-.008),(.82,-.016),(1.0,-.04)],
        ws0=.92,ws1=.28,rw0=-1.76,rw1=-1.62,roof=[(-1.8,1.55),(-.8,1.585),(0,1.60),(.4,1.592),(1.,1.56)],tumble=.12,win=(-1.52,-1.42),pillars=[(-.16,.028,0),(-1.02,.030,-.05)],clad=True,bump=.09,flare=.014,rails=2,spokes=3,nf=4.0,nr=6.,
        doors=[[(.84,.98),(.82,.7),(.78,.36),(.72,.32),(-.14,.32)],[(-.16,1.01),(-.16,.32)],[(-.98,1.02),(-.95,.80),(-.84,.64),(-.78,.5),(-.76,.32),(-.16,.32)]],handles=[(.0,.87),(-.84,.89)],
        front=[(head(.40,.86,.71,.86),BLACK,C_),(head(.42,.845,.725,.845,.03),LAMP,(.80,.84,.88)),([(-.2,.745),(.38,.745),(.38,.80),(-.2,.80)],BLACK,C_),([(-.2,.30),(.50,.30),(.44,.44),(-.2,.44)],DARK,(.02,.02,.022)),([(.60,.40),(.70,.40),(.70,.46),(.60,.46)],LAMP,(.7,.74,.78))],
        rear=[([(.62,.72),(.86,.72),(.86,1.02),(.66,1.02)],RED,(.42,.015,.02)),([(.66,.80),(.80,.80),(.80,.84),(.66,.84)],LAMP,(.8,.8,.8)),([(-.2,.28),(.58,.28),(.56,.38),(-.2,.38)],BLACK,C_)],gate=[(-.1,.50),(.58,.50),(.60,.56),(.60,1.0)],pf=.44,pr=.74,snow=.14,deep=.38)
    wagon=dict(L=4.68,W=1.83,H=1.475,wb=2.78,R=.33,fo=.90,yb=.205,belt=[(-2.3,1.0),(-1.2,.985),(0,.955),(.9,.935),(1.5,.89),(2.0,.82),(2.35,.76)],nose=[(.2,-.09),(.34,-.01),(.48,.0),(.62,-.02),(.78,-.07),(.9,-.13),(1.0,-.20)],tail=[(.2,-.07),(.36,.0),(.52,.01),(.66,-.02),(.82,-.045),(1.0,-.085)],side=[(.2,-.05),(.34,-.012),(.52,.0),(.68,-.002),(.80,-.012),(.82,-.026),(1.0,-.062)],
        ws0=1.10,ws1=.16,rw0=-2.24,rw1=-1.80,roof=[(-2.2,1.36),(-1.8,1.40),(-1.0,1.445),(-.2,1.47),(.3,1.462),(1.,1.43)],tumble=.165,win=(-1.98,-1.62),pillars=[(-.10,.026,0),(-1.14,.030,-.18)],clad=False,flare=.018,rails=1,spokes=1,
        doors=[[(1.0,.93),(.96,.68),(.92,.36),(.86,.30),(-.08,.30)],[(-.10,.96),(-.10,.30)],[(-1.10,.98),(-1.06,.80),(-.94,.64),(-.88,.5),(-.86,.30),(-.10,.30)]],handles=[(.05,.81),(-.94,.835)],
        front=[(head(.44,1.04,.665,.775),BLACK,C_),(head(.46,1.02,.68,.765,.024),LAMP,(.80,.84,.88)),([(-.2,.58),(.40,.58),(.42,.74),(-.2,.76)],BLACK,C_)]+[([(-.2,a),(.38,a),(.38,a+.009),(-.2,a+.009)],METAL,(.5,.52,.55)) for a in(.61,.65,.69)]+[([(-.2,.29),(.62,.29),(.56,.42),(-.2,.42)],DARK,(.02,.02,.022)),([(.70,.33),(.86,.33),(.84,.44),(.72,.42)],DARK,(.02,.02,.022))],
        rear=[([(.44,.80),(.98,.80),(1.04,.92),(.50,.91)],RED,(.42,.015,.02)),([(.50,.835),(.74,.838),(.74,.862),(.50,.86)],LAMP,(.8,.8,.8)),([(-.2,.24),(.62,.24),(.60,.34),(-.2,.34)],BLACK,C_)],gate=[(-.1,.60),(.70,.60),(.74,.66),(.74,1.0)],pf=.40,pr=.66,snow=.13,crown=.045)
    van=dict(L=5.08,W=1.94,H=1.98,wb=3.10,R=.335,fo=.93,yb=.24,belt=[(-2.6,1.12),(-1,1.12),(0,1.11),(1.2,1.10),(1.7,1.06),(2.1,1.0),(2.45,.93)],nose=[(.2,-.07),(.32,.0),(.46,.0),(.62,-.02),(.78,-.07),(.9,-.13),(1.0,-.20)],tail=[(.2,-.04),(.32,.0),(.5,.0),(.7,-.012),(1.0,-.03)],side=[(.2,-.04),(.32,-.01),(.48,.0),(.7,.0),(.80,-.004),(.82,-.012),(1.0,-.022)],
        ws0=1.62,ws1=.86,rw0=-2.54,rw1=-2.44,roof=[(-2.6,1.93),(-1.5,1.965),(0,1.98),(.9,1.965),(1.6,1.92)],tumble=.115,win=(-2.30,-2.24),pillars=[(.40,.045,0),(-.96,.04,0)],clad=False,flare=.012,rails=0,spokes=3,nf=4.0,nr=8.,nh=9.,step=.03,pillar=.20,deep=.5,
        doors=[[(1.42,1.08),(1.36,.72),(1.18,.62),(1.13,.40),(1.10,.32),(.46,.32)],[(.44,1.11),(.44,.32)],[(-.90,1.12),(-.90,.32),(.44,.32)],[(-2.35,.86),(-.90,.86)]],handles=[(.60,.94),(.27,.94)],
        front=[(head(.50,1.02,.665,.80),BLACK,C_),(head(.52,1.0,.68,.79,.028),LAMP,(.80,.84,.88)),([(-.2,.67),(.48,.67),(.47,.76),(-.2,.77)],BLACK,C_),([(-.2,.705),(.46,.705),(.46,.714),(-.2,.714)],METAL,(.5,.52,.55)),([(-.2,.27),(.62,.27),(.56,.40),(-.2,.40)],DARK,(.02,.02,.022)),([(.70,.35),(.84,.35),(.84,.41),(.70,.41)],LAMP,(.7,.74,.78))],
        rear=[([(.80,.66),(1.02,.66),(1.02,1.0),(.84,1.0)],RED,(.42,.015,.02)),([(.84,.74),(.96,.74),(.96,.79),(.84,.79)],LAMP,(.8,.8,.8)),([(-.2,.24),(.70,.24),(.68,.32),(-.2,.32)],BLACK,C_)],gate=[(-.1,.40),(.70,.40),(.76,.44),(.76,1.0)],pf=.44,pr=.60,snow=.14,back=(.10,.80),backw=.80)
    return dict(suv=suv,hatch=hatch,wagon=wagon,van=van)
if __name__=='__main__':
    import sys,pickle; O={}
    for k,S in specs().items():
        if len(sys.argv)>1 and k not in sys.argv[1].split(','): continue
        b,s=car(S); print(k,'body',len(b.F),'snow',len(s.F),'size',(b.V.max(0)-b.V.min(0)).round(2)); O[k]=(b,s)
    pickle.dump(O,open('cars.pkl','wb'))
