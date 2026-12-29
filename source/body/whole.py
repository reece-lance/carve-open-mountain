# everybody's clothes and kit together, ready to be baked
from dress import *
def openings(F,V):  # how many separate open edges a garment has, and how long each is
    b=border(F); nx={}; [(nx.setdefault(a,[]).append(c),nx.setdefault(c,[]).append(a)) for a,c in b.tolist()]; left=set(nx); o=[]
    while left:
        q=[left.pop()]; g=[]
        while q: a=q.pop(); g.append(a); z=[c for c in nx[a] if c in left]; [left.discard(c) for c in z]; q+=z
        o.append(np.array(g))
    return sorted(o,key=len,reverse=True)
def finish(s,name,V,F,V0,W,mark,want,thick,extra):
    y0=V0[:,1]
    if name=='trousers' and 'boot' in s.P:  # the cloth goes round the boots, never through them
        b=s.P['boot']; bn=smooth_n(b['V'],b['F']); B=np.r_[b['V'],b['V']*[-1,1,1]]; N=np.r_[bn,bn*[-1,1,1]]; tr=KD(B)
        for _ in range(6): d,i=tr.query(V); g=((V-B[i])*N[i]).sum(1); mv=np.where((d<.045)&(g<.007),.007-g,0)[:,None]*N[i]; mv=spread(mv,F,3); V=V+np.where((d<.055)[:,None],mv,0)*1.15
        V=soften(V,F,2)
    if name=='trousers':  # and under the hem of the jacket, never out through it
        b=s.P['jacket']; bn=smooth_n(b['V'],b['F']); k=(b['at'][:,1]<1.03)&(b['W'][:,[0,1,3,4]].sum(1)>.6)&((bn[:,0]*b['at'][:,0]/.19**2+bn[:,2]*b['at'][:,2]/.15**2)>0); B,N=b['V'][k],bn[k]; tr=KD(B); lo_=np.percentile(b['at'][b['W'][:,[0,1,3,4]].sum(1)>.9][:,1],.5); up=ss(lo_-.02,lo_+.02,y0); print('hem of the jacket at',lo_.round(3))
        for _ in range(16): d,i=tr.query(V,5); g=((V[:,None]-B[i])*N[i]).sum(2).max(1); mv=(np.where((d[:,0]<.09)&(g>-.016),-.016-g,0)*up)[:,None]*(lambda q:q/(np.linalg.norm(q,axis=1)[:,None]+1e-9))(N[i].mean(1)); mv=spread(mv,F,3); V=V+mv
        print('trousers outside the hem',int(((g>-.004)&(d[:,0]<.04)&(up>.9)).sum()))
        tk=ss(lo_-.045,lo_-.012,y0)[:,None]; V=V*(1-tk)+soften(V,F,60)*tk; n=smooth_n(soften(V,F,20),F); V=V-n*(.006*ss(lo_-.02,lo_+.01,y0)+.022*ss(lo_+.02,lo_+.07,y0))[:,None]
        k=(V0[F][:,:,1].max(1)<lo_+.13); u=np.unique(F[k]); m=np.zeros(len(V),int); m[u]=np.arange(len(u)); V,V0,W,F=V[u],V0[u],W[u],m[F[k]]; extra={a:(c[u] if hasattr(c,'__len__') and len(c)==len(m) else c) for a,c in extra.items()}; y0=V0[:,1]
    mv,sl=HG.hang(s,name,V,W,say=False); V=V+mv; tor=np.clip(W[:,[0,1,3,4]].sum(1),0,1)
    if name=='jacket': sl=sl+tor*(.010*ss(1.34,1.16,y0)+.010*ss(1.0,.84,y0))*(1-.8*ss(1.02,.93,y0)*ss(.05,-.05,V0[:,2]))
    V=hems(V,F,120); o=openings(F,V); print(name,'openings',[(len(q),V0[q].mean(0).round(2).tolist()) for q in o]); s.add(name,V,F,W,mark,V0,want=want); p=s.P[name]; p['thick']=thick; p['slack']=spread(sl[:,None],F,6)[:,0]; p['flat']=(tor>.5) if name=='jacket' else np.zeros(len(V),bool); p.update(extra)
def jacket_mark(s,P):  # the panels an outfit can colour, with a stitched seam where two meet. everything else is already on him
    x,y,z=P.T; ax=np.abs(x); reg=np.full(len(P),'TOP',dtype='<U6'); h=np.zeros(len(P)); t,an,rad,lf=s.arm(P); sl=(t>.12)&(rad<.13)&(ax>.215); body=~sl; fb=ss(-.03,.03,z)
    yk=(1.352-.045*(ax/.2)**1.6)*(1-fb)+(1.318+.030*(ax/.2)**2)*fb; ty=.50+.16*np.cos(an-.25); dy=np.where(sl,(ty-t)*.3,y-yk); inn=sl&(np.abs(an)>1.9); yoke=(dy>0)&~inn; reg[yoke]='YOKE'; h+=np.where(~inn,seam(dy,.0017,.0012)-.0004*np.exp(-((dy-.005)/.0011)**2),0)
    zc=.004+.030*(1.2-y); wd=.040+.030*ss(1.25,.85,y); ds=np.abs(z-zc)-wd; sd=body&(ax>.10)&(y<yk-.03)&(ds<0); reg[sd&~yoke]='SIDE'; h+=np.where(body&(ax>.10)&~yoke,seam(ds,.0016,.0010),0)
    yb=1.030+.055*ss(.02,.17,ax)*(1-.4*fb); reg[body&(y<yb)&~sd]='LOW'; h+=np.where(body&~sd,seam(y-yb,.0016,.0010),0); te=1.30+.17*np.cos(an-.9); reg[sl&(t>te)]='CUFF'; h+=np.where(sl,seam((t-te)*.3,.0016,.0010),0); return reg,h
def trouser_mark(s,P):
    x,y,z=P.T; reg=np.full(len(P),'LEG',dtype='<U6'); h=np.zeros(len(P)); J=s.A[0]; k=(x>0).astype(int); H,Kn,A=J[3+k],J[5+k],J[7+k]; t=np.clip((H[:,1]-y)/(H[:,1]-Kn[:,1]),-1,1); t2=np.clip((Kn[:,1]-y)/(Kn[:,1]-A[:,1]),0,1.3); c=np.where((y>Kn[:,1])[:,None],H+(Kn-H)*t[:,None],Kn+(A-Kn)*t2[:,None]); q=P-c; an=np.arctan2(-q[:,2],q[:,0]*np.sign(x+1e-9)); r=np.hypot(q[:,0],q[:,2])
    d=an*r; h+=np.where(np.abs(an)<1.2,seam(d,.0016,.0014)-.0004*np.exp(-((d-.005)/.0011)**2),0); h+=np.where(np.abs(an)>2,seam((np.abs(an)-np.pi)*r,.0017),0)
    vent=(np.abs(an)<1.)&(y<.80)&(y>.56); dv=np.abs(d-.022); h+=np.where(vent,.0012*ss(.0095,.0080,dv)-.0018*ss(.0034,.0024,dv),0); reg[vent&(dv<.0022)]='ZIP'  # the long zip down the outside of the thigh
    for yy in (Kn[:,1]+.095,Kn[:,1]-.105): h+=np.where((an>.2)&(an<2.6),seam(y-yy-.02*np.sin((an-.2)*1.3),.0016),0)
    gd=(np.abs(an)>2.0); ed=y-.30+.05*np.cos((np.abs(an)-2.0)*2.6); h+=np.where(gd,seam(ed,.0016),0); h+=seam(y-.125,.0012,.0008); h+=seam(x,.0018)*(y>.80); g_=lambda a,b:np.exp(-(a/b)**2); am=.0005+.0018*g_(y-Kn[:,1]+.01,.085)+.0020*g_(y-.215,.075)
    h+=am*crease((y+.045*np.cos(an-1.0)+.022*np.sin(an*2+y*9))*30,an*1.15+(x>0)*11,y*3.); return reg,h
def tuck(s):  # the neck warmer goes down inside the collar
    p=s.P['face']; b=s.P['jacket']; bn=smooth_n(b['V'],b['F']); T=s.bones()[1]; ax=T[:3,:3]@np.array([0,1.,0]); c=T[:3,:3]@(np.array([0,1.45,-.01])-0)+T[:3,3]; r=b['V']-c; r=r-(r@ax)[:,None]*ax; k=(b['at'][:,1]>1.30)&(b['W'][:,9:13].sum(1)<.6)&((r*bn).sum(1)>.25*np.linalg.norm(r,axis=1)); B,N=b['V'][k],bn[k]; tr=KD(B); y=p['at'][:,1]; dn=ss(1.565,1.525,y); V=p['V']
    for _ in range(14): d,i=tr.query(V,4); g=((V[:,None]-B[i])*N[i]).sum(2).max(1); mv=(np.where((d[:,0]<.09)&(g>-.006),-.006-g,0)*dn)[:,None]*unit_(N[i].mean(1)); V=V+spread(mv,p['F'],3)
    p['V']=V; print('neck outside the collar',int(((g>0)&(d[:,0]<.03)&(dn>.9)).sum()))
unit_=lambda q:q/(np.linalg.norm(q,axis=1)[:,None]+1e-9)
def everything(sex='male'):
    import pack as PK; s=Skier(sex); s.boots(); s.gear(); N=dress(s); f=s.fit
    V,F,V0,W,ex,dt=N['jacket']; finish(s,'jacket',V,F,V0,W,lambda P:jacket_mark(s,P),6400,.006,dict(**ex,detail=dt)); V,F,V0,W,ex,dt=N['trousers']; finish(s,'trousers',V,F,V0,W,lambda P:trouser_mark(s,P),4600,.006,dict(**ex,detail=dt)); s.head(); s.hands(); tuck(s)
    V,F,V0,W,ex,dt=N['pack']; s.add('pack',V,F,W,lambda P:(np.where(P[:,2]<.105,'BAGX','BAG').astype('<U6'),np.zeros(len(P))),V0,.95,1900); fw=ex.pop('strap'); p=s.P['pack']; p['freg']=np.where(fw[F].mean(1)>.5,'BAGX','BAG').astype('<U6'); p['mark2']=lambda P,r:(r,np.zeros(len(P))); p.update(dict(**ex,detail=dt)); return s
COL=dict(jacket=(.2,.2,.8),trousers=(.30,.28,.26),pack=(.2,.2,.2),face=(.3,.3,.3),helmet=(.85,.85,.85),goggles=(.2,.3,.7),glove=(.15,.15,.15),boot=(.75,.75,.75))
def look(s,out,views,w=360,h=640,**k):
    ps=[]
    for n,c in COL.items(): p=s.P[n]; ps.append((p['V'],p['F'],c)); 
    for n in ('glove','boot'): p=s.P[n]; ps.append((p['V']*[-1,1,1],p['F'][:,::-1],COL[n]))
    see.rowpic(out,[see.shot(ps,y,w=w,h=h,ao=6,**k) for y in views])
if __name__=='__main__':
    s=everything(); look(s,'/tmp/e1.jpg',(0,.8,1.6,3.14),c=(0,1.0,0),dist=1.9); look(s,'/tmp/e2.jpg',(2.2,2.7,3.5,4.4),c=(0,1.05,-.1),dist=1.9); import pickle; 
