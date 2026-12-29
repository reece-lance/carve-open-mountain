# the hiker's jacket and pack, and ski trousers cut from his own, on the game's skeleton
from wear import *
def quiet(V,F,m,n,lam=.5):  # smooth only where told to, everything else stays put
    M=adj(len(V),F); d=np.asarray(M.sum(1)).ravel(); m=m[:,None]
    for _ in range(n): V=V+((M@V)/d[:,None]-V)*lam*m
    return V
def level(V,F,y,below=False):  # cut straight across
    c=V[F][:,:,1]; k=(c<=y).all(1) if below else (c>=y).all(1); return k
def own(f,name,H,kinds,dm):  # what the map needs to know: the way the weave leans, and how light it is
    def detail(h,rot):
        i,ok=f.look(kinds,h,.010 if name=='trousers' else .008); dn=np.einsum('vij,vj->vi',rot,f.dn[i].astype(float)); dn[~ok]=0; l=np.ones(len(h)); l[ok]=np.clip(f.lum[i[ok]]/dm(i[ok]),.42,1.22); return dn,l,i,ok
    return detail
def slice_(V,F,p,n):  # a clean straight cut: keep what is on the side n points to
    g=(V-p)@n; g=np.where(np.abs(g)<1e-9,1e-9,g); up=g>0; c=up[F].sum(1); out=[F[c==3]]; new={}; X=[]; o=len(V)
    e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; e=e[up[e[:,0]]!=up[e[:,1]]]; e=np.unique(np.sort(e,1),axis=0); t=g[e[:,0]]/(g[e[:,0]]-g[e[:,1]]); X=V[e[:,0]]+(V[e[:,1]]-V[e[:,0]])*t[:,None]; new={(a,b):o+q for q,(a,b) in enumerate(e)}; at=lambda a,b:new[(min(a,b),max(a,b))]; G=[]
    for f in F[(c==1)|(c==2)]:
        q=up[f]; r=int(np.argmax(q)) if q.sum()==1 else int(np.argmin(q)); a,b,d=f[r],f[(r+1)%3],f[(r+2)%3]
        if q.sum()==1: G.append([a,at(a,b),at(a,d)])
        else: ab,ad=at(a,b),at(a,d); G+=[[ab,b,d],[ab,d,ad]]
    V=np.r_[V,X]; F=np.r_[out[0],np.array(G,int).reshape(-1,3)]; F=biggest(V,F); u,F=clean(V,F); V=V[u]
    # short edges left by the cut are drawn together
    q=ml.MeshSet(); q.add_mesh(ml.Mesh(V,F)); q.meshing_merge_close_vertices(threshold=ml.PureValue(.0009)); q.meshing_remove_null_faces(); q.meshing_repair_non_manifold_edges(); c=q.current_mesh(); V,F=c.vertex_matrix().copy(),c.face_matrix().copy(); F=biggest(V,F); u,F=clean(V,F); return V[u],F
def mend(V,F,most=40):  # sew up every small hole
    from whole import openings
    for _ in range(3):
        b=border(F); o=[g for g in openings(F,V) if len(g)<most]; 
        if not o: break
        lab=np.full(len(V),-1); [lab.__setitem__(g,i) for i,g in enumerate(o)]; e=b[(lab[b[:,0]]>=0)&(lab[b[:,0]]==lab[b[:,1]])]; c=np.array([V[g].mean(0) for g in o]); n=len(V); V=np.r_[V,c]; F=np.r_[F,np.c_[e[:,1],e[:,0],n+lab[e[:,0]]]]
    return V,F
def turn(f,W,Fr): M=f.mats(Fr)[:,:3,:3]; U,_,Vt=np.linalg.svd(np.einsum('vb,bij->vij',W,M)); return U@Vt
def hem_goes_with(s,V0,W,F,T0,TW):  # below the waist a jacket goes with the hips and the thighs, never with the chest
    y0,z0=V0[:,1],V0[:,2]; tor=np.clip(W[:,[0,1,3,4]].sum(1),0,1); fr=ss(.03,-.07,z0); m=(W[:,1]*(ss(1.075,.955,y0)*(1-fr)+ss(1.16,.93,y0)*fr)*tor)[:,None]; W=W.copy(); W[:,0]+=m[:,0]; W[:,1]-=m[:,0]; t_=.62*ss(.95,.80,y0)*ss(.07,-.07,z0)*tor; R_=ss(-.08,.08,V0[:,0]); g_=np.maximum(np.stack([t_*(1-R_),t_*R_],1)-W[:,3:5],0); g_*=np.minimum(1,W[:,0]/np.maximum(g_.sum(1),1e-9))[:,None]; W[:,3:5]+=g_; W[:,0]-=g_.sum(1)
    td,ti=KD(T0).query(V0,6); tw=(TW[ti]/(td+.01)[...,None]).sum(1); tw/=tw.sum(1)[:,None]; bl=(ss(.96,.83,y0)*.85*tor)[:,None]; W=W*(1-bl)+tw*bl; return spread(W,F,6)
def dress(s,show=False):
    f=Wear(s); y_=np.array([0,1.,0])
    # ---- trousers: his own legs and creases, with the walking pockets and knee patches pressed out, cut wider and longer, for snow
    H,F=f.skin([2],[],[]); H,F=slice_(H,F,np.array([0,.128,-.05]),unit(np.array([0,1.,.20]))); H,F=mend(H,F); u,F=clean(H,F); H=H[u]; src=H.copy(); V=hems(H,F,60); sx=np.where(V[:,0]<0,-1,1); n=smooth_n(soften(V,F,20),F); y=V[:,1]; front=ss(.35,-.25,n[:,2])
    pr=ss(.40,.52,y)*ss(.90,.80,y)*np.maximum(front,.35)+ss(.30,.42,y)*ss(.66,.56,y)*np.maximum(front,.2); pr=np.clip(pr,0,1); V=quiet(V,F,pr,60); V=quiet(V,F,np.full(len(V),.6),4)
    W=f.carry(src,[2]); W=spread(W,F,10); n=smooth_n(soften(V,F,40),F); x,y,z=V.T; inn=np.clip(-n[:,0]*sx,0,1); hill=lambda q,p:np.sin(x*q*1.3+p)*np.sin(y*q*.8+p*2.1)*.5+np.sin(z*q*1.7+p*3.3+y*q*.5)*.5
    d=.013+.006*np.exp(-((y-.55)/.12)**2)+.013*ss(.46,.16,y)+.010*inn*ss(.45,.62,y)*ss(.90,.80,y); d=d*ss(.94,.86,y); V=V+n*d[:,None]; V=V-y_*(.035*np.exp(-(x/.055)**2)*ss(.70,.80,y)*ss(.93,.86,y))[:,None]; V=V-y_*(.040*ss(.42,.12,y))[:,None]
    ring=lambda c,w,l,a,p:a*np.exp(-((y-c)/w)**2)*np.sin((y-c)/l*2*np.pi+1.9*hill(8,p)+p*sx); V=V+n*(ring(.20,.075,.062,.0060,.6)+ring(.56,.08,.080,.0040,1.7)+.0032*hill(14,1.1)*ss(.86,.74,y))[:,None]
    T0=f.put(V,W,s.A); T1=f.put(V,W,s.B); keep=dict(src=src,rot=turn(f,W,s.B)); lo=np.median(f.lum[f.dk==2])
    s.new={'trousers':(T1,F,T0,W,keep,own(f,'trousers',H,[2],lambda i:lo))}
    # ---- jacket: closed where the pack was, smoothed there, a touch longer and fuller
    H,F=f.skin([0],[1],[],far=.17); o=f.o
    for i in (0,1): d_=o[13+i]-o[11+i]; H,F=slice_(H,F,o[11+i]+d_*.93,-unit(d_))
    bq=np.unique(border(F)); bq=bq[(H[bq,1]<1.02)&(np.abs(H[bq,0])<.25)]; print('ragged edge of the jacket',np.percentile(H[bq,1],[0,5,50,95,100]).round(3)); cut_=float(np.percentile(H[bq,1],97))+.006; H,F=slice_(H,F,np.array([0,cut_,0]),np.array([0,1.,0])); H,F=mend(H,F); src=H.copy(); C=f.h['V'][f.h['F']].mean(1)*K; pk=KD(C[f.k==1]); jk=KD(C[f.k==0]); dp_,dj_=pk.query(H)[0],jk.query(H)[0]; bkz=H[:,2]>f.zc+.03; under=(dp_<dj_+.004)|((dp_<.034)&bkz); V=hems(H,F,60)
    # where the pack lay there is nothing to go by: that part of the back is drawn tight like a drum skin between what is round it, then eased
    from scipy.sparse import diags; from scipy.sparse.linalg import spsolve; A_=adj(len(V),F); dg=np.asarray(A_.sum(1)).ravel(); fx=np.ones(len(V),bool); fx[under]=False; fx[np.unique(border(F))]=True; L_=(diags(dg)-A_).tocsr(); fr0=~fx; V[fr0]=np.stack([spsolve(L_[fr0][:,fr0].tocsc(),-(L_[fr0][:,fx]@V[fx])[:,c]) for c in range(3)],1); print('back redrawn',int(fr0.sum()))
    m=under.astype(float)[:,None]; m=spread(m,F,8)[:,0]; m=np.clip(m*2.2,0,1); V=quiet(V,F,m,60,.6); V=quiet(V,F,np.full(len(V),.5),3)
    W=f.carry(src,[0]); W=spread(W,F,14); n=smooth_n(soften(V,F,40),F); x,y,z=V.T; tor=np.clip(W[:,[0,1,3,4]].sum(1),0,1); fr_=ss(.0,-.10,z-f.zc); V=V+n*(.007*ss(1.50,1.42,y)*tor+.006*(1-tor)+tor*np.exp(-((y-1.045)/.085)**2)*(.040*fr_+.012*(1-fr_)))[:,None]; V=V-y_*((.035+(cut_-.936)+.036*ss(-.02,-.12,z-f.zc))*ss(cut_+.13,cut_,y)*tor)[:,None]; bk=ss(-.12,.0,z-f.zc); hd=np.maximum(0,y-1.475); V[:,1]-=hd*(.52*bk+.22*(1-bk)); V[:,2]+=.10*hd*bk
    J0=f.put(V,W,s.A); W=hem_goes_with(s,J0,W,F,T0,s.new['trousers'][3]); J0=f.put(V,W,s.A); J1=f.put(V,W,s.B); lr=np.median(f.lum[(f.dk==0)&f.red]); s.new['jacket']=(J1,F,J0,W,dict(src=src,rot=turn(f,W,s.B),under=m),own(f,'jacket',H,[0],lambda i:lr))
    # ---- the pack: his, but a day's worth
    h=f.h; Fp=h['F'][f.k==1]; i,Fw,inv=weld(h['V'],h['F']); Fp=Fw[f.k==1]; Hp=h['V'][i]*K; Fp=biggest(Hp,Fp,2); u,Fp=clean(Hp,Fp); Hp=Hp[u]; src=Hp.copy(); s.pack_raw=(Hp,Fp); back=np.percentile(J_z(H,src),50) if False else None
    zb=f.zc+.125; g=ss(zb-.02,zb+.05,Hp[:,2]); V=Hp.copy(); top=1.20; q=V-[0,top,zb]; up=np.maximum(0,q[:,1]-.165); q[:,1]-=up*.50; q[:,0]*=1-.9*np.minimum(up,.12); q[:,2]*=1-1.6*np.minimum(up,.14); q=q*[.86,.82,.58]; q=q+[0,top-.030,zb]; V=V*(1-g[:,None])+q*g[:,None]
    W=np.zeros((len(V),NB)); W[:,1]=1; JV,JF,J0_,JW=s.new['jacket'][:4]; jt=KD(s.new['jacket'][4]['src']); dd,ii=jt.query(src,16); ww=1/(dd+.006)**2; ww/=ww.sum(1,keepdims=True); c=np.einsum('vk,vkb->vb',ww,JW[ii]); fw=1-ss(zb-.05,zb+.02,Hp[:,2]); arm=c[:,9:13].sum(1); lim=np.minimum(arm,.25); k_=1-lim/np.maximum(arm,1e-9); c[:,1]+=(c[:,9:13]*k_[:,None]).sum(1); c[:,9:13]*=(1-k_)[:,None]; W=W*(1-fw)[:,None]+c*fw[:,None]; F=Fp; fwv=fw[:,None]; F,V,src,W,fwv=halve(F,V,src,W,fwv)
    W=spread(W,F,4); ld=np.median(f.lum[f.dk==1]); s.new['pack']=(f.put(V,W,s.B),F,f.put(V,W,s.A),W,dict(src=src,rot=turn(f,W,s.B),strap=np.maximum(fwv[:,0],np.maximum(np.abs(src[:,0])>.172,src[:,2]<zb+.022))),own(f,'pack',H,[1],lambda i:ld)); s.fit=f; return s.new
if __name__=='__main__':
    s=Skier(); N=dress(s); col={'jacket':(.2,.2,.8),'trousers':(.30,.28,.26),'pack':(.2,.2,.2)}
    ps=lambda k,q:[(N[n][k],N[n][1],col[n]) for n in q]; al=('jacket','trousers','pack')
    see.rowpic('/tmp/d1.jpg',[see.shot(ps(0,al),y,w=360,h=640,ao=6) for y in (0,.8,1.6,3.14)]+[see.shot(ps(0,al[:2]),y,w=360,h=640,ao=6) for y in (0,.8)])
