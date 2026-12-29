# full detail in, game model out: a light mesh for every piece, one map of folds and seams, one map of what each point is made of
import sys,time,json,gzip,struct,base64,os; from whole import *; import cv2,xatlas,pymeshlab as ml; from scipy.spatial import cKDTree as KD
sys.path.insert(0,'body'); import ctypes as C; L=C.CDLL('body/sculpt.so'); fp=C.POINTER(C.c_float)
from embreex import rtcore_scene as rtcs; from embreex.mesh_construction import TriangleMesh; T0=time.time(); S,STRIP=int(os.environ.get('S',1536)),108
NAMES='SKIN TOP LOW TRIM LEG LEGX BOOT BOOTX METAL GLOVE GLOVEX HAT HATX FRAME LENS STRAP BAG BAGX BAGO HAIR NECK ZIP LIP SOLE KNIT POM SKI SKIX STEEL SPARE'.split()+['YOKE','CUFF','SIDE']; ID={n:i for i,n in enumerate(NAMES) if n}
def thin(V,F,want):
    m=ml.MeshSet(); m.add_mesh(ml.Mesh(V,F)); m.meshing_decimation_quadric_edge_collapse(targetfacenum=int(want),qualitythr=.35,preserveboundary=False,boundaryweight=1.6,preservenormal=True,preservetopology=False,optimalplacement=True,planarquadric=True,planarweight=.0006); q=m.current_mesh(); v,f=q.vertex_matrix().copy(),q.face_matrix().copy(); a=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1); return drop(v,f[a>1e-10])
def loops(b):  # the separate openings among some edges
    nx={}; [nx.setdefault(a,[]).append(c) or nx.setdefault(c,[]).append(a) for a,c in b]; left=set(nx); o=[]
    while left:
        q=[left.pop()]; g=[]
        while q: a=q.pop(); g.append(a); z=[c for c in nx[a] if c in left]; [left.discard(c) for c in z]; q+=z
        o.append(np.array(g))
    return o
def rim(V,F,th=.0055,deep=.028,short=None,hi=None,shut=None):  # turn the open edges of a garment inwards, so cloth has a thickness and an inside
    N=smooth_n(V,F); b=border(F); bv=np.unique(b); ix={v:i for i,v in enumerate(bv)}; inn=np.zeros((len(bv),3)); cnt=np.zeros(len(bv)); 
    for t in F[np.isin(F,bv).any(1)]:
        c=V[t].mean(0)
        for v in t:
            if v in ix: inn[ix[v]]+=c-V[v]; cnt[ix[v]]+=1
    for a,c in b: d=unit(V[c]-V[a]); [inn.__setitem__(ix[v],inn[ix[v]]-d*(inn[ix[v]]@d)) for v in (a,c)]
    nb=N[bv].copy(); m=len(bv); L=[[] for _ in range(m)]
    for a,c in b: L[ix[a]].append(ix[c]); L[ix[c]].append(ix[a])
    inn-=nb*(inn*nb).sum(1)[:,None]; inn/=np.linalg.norm(inn,axis=1,keepdims=True)+1e-9
    for _ in range(12): inn=np.array([inn[i]*.4+.6*np.mean(inn[L[i]],0) if L[i] else inn[i] for i in range(m)]); nb=np.array([nb[i]*.5+.5*np.mean(nb[L[i]],0) if L[i] else nb[i] for i in range(m)])
    nb/=np.linalg.norm(nb,axis=1,keepdims=True)+1e-9; inn-=nb*(inn*nb).sum(1)[:,None]; inn/=np.linalg.norm(inn,axis=1,keepdims=True)+1e-9; n0=len(V); dp=np.full(len(bv),deep) if short is None else np.where(short(V[bv]),.004,deep); A=V[bv]-nb*th; B=V[bv]-nb*(th+.003)+inn*dp[:,None]; k=len(bv); G=[]
    for a,c in b: i,j=ix[a],ix[c]; G+=[[c,a,n0+i],[c,n0+i,n0+j],[n0+j,n0+i,n0+k+i],[n0+j,n0+k+i,n0+k+j]]
    if hi is not None:  # and never out through the cloth itself
        hV,hN=hi; tr=KD(hV)
        for _ in range(4):
            for Q,m_ in ((A,th*.8),(B,th+.0015)): dd,ii=tr.query(Q); g=((Q-hV[ii])*hN[ii]).sum(1); mv=np.where(g>-m_,g+m_,0); Q-=hN[ii]*mv[:,None]
    X=[]; 
    if shut:  # a sleeve is closed inside, round the wrist: nobody sees through it
        for g in loops(b):
            c=V[g].mean(0)
            if np.linalg.norm(V[g]-c,axis=1).mean()<.075:
                i=np.array([ix[a] for a in g]); ax_=inn[i].mean(0); ax_/=np.linalg.norm(ax_); r=B[i]-c; r-=ax_*(r@ax_)[:,None]; A[i]=V[g]-nb[i]*th; B[i]=c+ax_*.022+r*.86; e=n0+2*k+len(X); X.append(c+ax_*.050); s_=set(i.tolist()); G+=[[n0+k+j,n0+k+i_,e] for i_,j in [(ix[a],ix[q]) for a,q in b] if i_ in s_]
    return np.r_[V,A,B,np.array(X).reshape(-1,3)],np.r_[F,np.array(G)],bv
class Scene:
    def __init__(s,V,F): s.V=V.astype(np.float32); s.F=F; s.sc=rtcs.EmbreeScene(); s.m=TriangleMesh(s.sc,s.V[F])
    def near(s,O,D,far): return s.sc.run(O.astype(np.float32),D.astype(np.float32),dists=np.full(len(O),far,np.float32),output=True)
    def blocked(s,O,D,far): return s.sc.run(O.astype(np.float32),D.astype(np.float32),dists=np.full(len(O),far,np.float32),query='OCCLUDED')!=-1
def bake(s,out='src/',skip=()):
    P=s.P; low={}; ao_all={}
    for n,p in P.items():
        if p.get('plus'): a_,b_,c_,d_=p['plus']; v,f=thin(p['V'][:a_],p['F'][:b_],p['want']); f=np.r_[f,d_+len(v)]; v=np.r_[v,c_]
        else: v,f=p['low'] if p.get('low') else thin(p['V'],p['F'],p['want'])
        nr=0; hiN=(p['V'],smooth_n(p['V'],p['F']))
        if p.get('thick'): v=hems(v,f,14)

        if p.get('thick') and n=='trousers': yb=border(f); 
        n00=len(v)
        if p.get('thick'): v,f,bv=rim(v,f,p['thick'],short=(lambda q:(q[:,1]>.85)&(q[:,2]<-.2)) if n=='jacket' else None,hi=hiN,shut=n=='jacket'); nr=len(v)-n00
        low[n]=(v.astype(np.float32),f.astype(np.uint32),smooth_n(v,f),nr); print(n,'full',len(p['F']),'light',len(f),'%.0fs'%(time.time()-T0),flush=True)
    tpu=None; good=None; full=False
    for go in range(14):
        at=xatlas.Atlas(); [at.add_mesh(v*P[n]['scale'],f,N.astype(np.float32)) for n,(v,f,N,_) in low.items()]; co=xatlas.ChartOptions(); co.max_iterations=6; co.normal_deviation_weight=.7; co.normal_seam_weight=1.; co.roundness_weight=.02; co.straightness_weight=3.; co.max_cost=6.; po=xatlas.PackOptions(); po.padding=3; po.bilinear=True; po.bruteForce=True; po.resolution=S
        if tpu: po.texels_per_unit=tpu
        at.generate(co,po); w_,h_=at.width,at.height; tpu=tpu or at.texels_per_unit; print('atlas',w_,h_,at.atlas_count,'%.0f%% used'%(at.utilization*100),'%.0f dots a metre'%tpu,'%.0fs'%(time.time()-T0),flush=True)
        fits=at.atlas_count==1 and w_<=S and h_<=S
        if go and fits: good=(at,tpu); 
        if go and fits and full: break
        if go and not fits: full=True
        if good and full: at,tpu=good; break
        tpu*=.94*((S*S)/(w_*h_))**.5 if not go else (.975 if full else 1.035)
    assert good; at=good[0]; w_,h_=at.width,at.height; print('kept',w_,h_,round(tpu)); size_=np.array([w_/S,h_/S*(S-STRIP)/S])
    n2=S*S; nt=np.zeros((n2,3),np.float32); nt[:,2]=1; RG=np.full(n2,255,np.uint8); AO=np.ones(n2,np.float32); H=np.zeros(n2,np.float32); OWN=np.full(n2,-1,np.int32); res={}; slk={}; sc=np.array([1.,(S-STRIP)/S]); rng=np.random.default_rng(4)
    base=[k for k in ('jacket','trousers','face','goggles','glove','boot','hood') if k in P]; both=lambda n:[(P[n]['V'],P[n]['F'])]+([(P[n]['V']*[-1,1,1],P[n]['F'][:,::-1])] if n in('glove','boot','soft') else [])
    def scene(names): vs=[];fs=[];o=0; [(vs.append(v),fs.append(f+o),o:=o+len(v)) for n in names for v,f in both(n)]; return Scene(np.concatenate(vs),np.concatenate(fs))
    dirs=rng.normal(size=(56,3)); dirs/=np.linalg.norm(dirs,axis=1,keepdims=True); occ={}
    for i,(n,(v,f,N,nr)) in enumerate(low.items()):
        p=P[n]; vm,idx,uv=at[i]; uv=(uv*size_).astype(np.float32); pv=v[vm]; pn=N[vm].astype(np.float32); idx=idx.astype(np.uint32); oP=np.zeros((n2,3),np.float32); oN=oP.copy(); own=np.full(n2,-1,np.int32); ptr=lambda a,t=C.c_float:np.ascontiguousarray(a).ctypes.data_as(C.POINTER(t))
        L.raster(len(idx),ptr(idx,C.c_uint32),ptr(pv.astype(np.float32)),ptr(pn),ptr(uv),S,ptr(oP),ptr(oN),ptr(own,C.c_int32)); q=np.nonzero((own>=0)&(OWN<0))[0]; OWN[q]=i
        hi=Scene(p['V'],p['F']); O,D=oP[q],oN[q]; reach=.012 if n!='pack' else .009; r1=hi.near(O+D*reach,-D,reach*2.2); tri=r1['primID'].astype(int); ok=tri>=0; far=~ok; hN=smooth_n(p['V'],p['F']); hp=O.copy().astype(float); hn=D.copy().astype(float); ha=np.zeros((len(q),3))
        t=p['F'][tri[ok]]; u,w=r1['u'][ok][:,None],r1['v'][ok][:,None]; mixp=lambda A:A[t[:,0]]*(1-u-w)+A[t[:,1]]*u+A[t[:,2]]*w; hp[ok]=mixp(p['V']); hn[ok]=mixp(hN); ha[ok]=mixp(p['at'])
        if far.any(): dd,ii=KD(p['V']).query(O[far]); ha[far]=p['at'][ii]; hn[far]=np.where((dd<.004)[:,None],hN[ii],D[far]); hp[far]=O[far]
        lit=np.ones(len(q)); dk_=None
        if p.get('detail'):  # the weave, seams and creases drawn on the hiker himself
            vi=np.zeros(len(q),int); hs=np.zeros((len(q),3)); vi[ok]=t[:,0]; hs[ok]=mixp(p['src']); un=np.zeros(len(q))
            if 'under' in p: un[ok]=mixp(p['under'][:,None])[:,0]
            if far.any(): vi[far]=ii; hs[far]=p['src'][ii]; un[far]=p['under'][ii] if 'under' in p else 0
            hn/=np.linalg.norm(hn,axis=1,keepdims=True)+1e-9; dn,lit,ix_,ok_=p['detail'](hs,p['rot'][vi]); g_=(1-np.clip(un*1.5,0,1))*(.0 if n=='trousers' else 1.05); hn=hn+dn*g_[:,None]; fi=s.fit; dk_=(~fi.red[ix_])&ok_&(un<.3)&(n=='jacket')&(((np.abs(ha[:,0])<.03)&(ha[:,2]<0))|((ha[:,1]>1.40)&(un<.1))); lit=np.where(n=='jacket',np.where((~fi.red[ix_])&~dk_,1,lit),lit); lit=1+(lit-1)*np.where(un<.5,1,0)*(0 if n=='trousers' else 1); lit=np.where(dk_,1,lit)
        back=(hn*D).sum(1)<.15; hn[back]=D[back]; hn/=np.linalg.norm(hn,axis=1,keepdims=True)+1e-9
        if p.get('freg') is not None: r0=np.full(len(q),p['freg'][0],dtype='<U6'); r0[ok]=p['freg'][tri[ok]]; r0[far]=p['freg'][KD(p['V'][p['F']].mean(1)).query(O[far])[1]] if far.any() else r0[far]; reg,h=p['mark2'](ha,r0)
        else: reg,h=p['mark'](ha)
        inside=np.zeros(len(q),bool)
        if dk_ is not None and n=='jacket': reg=reg.copy(); nk=(ha[:,1]>1.44); reg[dk_&nk]='NECK'; reg[dk_&~nk]='ZIP'; h=np.where(dk_,0,h)
        if nr: rimtri=len(f)-4*(len(border(f[:0])) if 0 else 0); isr=(vm[idx]>=len(v)-nr).any(1); inside=isr[own[q]]; h=np.where(inside,0,h); reg=np.where(inside&(reg=='TRIM'),'TOP',reg)
        RG[q]=[ID[k] for k in reg]; H[q]=h
        # the lie of the map on the surface, exactly as the game works it out
        tr=idx[own[q]]; e1=pv[tr[:,1]]-pv[tr[:,0]]; e2=pv[tr[:,2]]-pv[tr[:,0]]; d1=uv[tr[:,1]]-uv[tr[:,0]]; d2=uv[tr[:,2]]-uv[tr[:,0]]; Nn=D; p1=np.cross(e2,Nn); p0=np.cross(Nn,e1); Tg=p1*d1[:,:1]+p0*d2[:,:1]; Bt=p1*d1[:,1:]+p0*d2[:,1:]; k=1/np.sqrt(np.maximum(np.maximum((Tg**2).sum(1),(Bt**2).sum(1)),1e-20))[:,None]; Tg*=k; Bt*=k
        M=np.stack([Tg,Bt,Nn],2); x=np.linalg.solve(M+np.eye(3)*1e-6,hn[...,None])[...,0]
        # seams and zips: how steep they are, map square by map square
        det=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]; det=np.where(np.abs(det)<1e-12,1e-12,det); dPu=(e1*d2[:,1:]-e2*d1[:,1:])/det[:,None]/S; dPv=(e2*d1[:,:1]-e1*d2[:,:1])/det[:,None]/S; mu=np.maximum(np.linalg.norm(dPu,axis=1),4e-4); mv=np.maximum(np.linalg.norm(dPv,axis=1),4e-4); own2=OWN==i; X=q%S; Y=q//S
        gx=lambda a,b:np.where(own2[a]&own2[b],H[b]-H[a],0); hx=gx(Y*S+np.maximum(X-1,0),Y*S+np.minimum(X+1,S-1))/(2*mu); hy=gx(np.maximum(Y-1,0)*S+X,np.minimum(Y+1,S-1)*S+X)/(2*mv); x[:,0]-=np.clip(hx,-1.1,1.1)*np.sign(1); x[:,1]-=np.clip(hy,-1.1,1.1); x/=np.linalg.norm(x,axis=1,keepdims=True); x[~np.isfinite(x).all(1)]=[0,0,1]; nt[q]=x
        # how sheltered: sky seen from here
        names=tuple(dict.fromkeys((base if n in base else base+[n]) if n not in('beanie','hair','pom','bind','strapin','soft') else [n] if n in('bind','strapin') else [k for k in base if k!='boot']+[n] if n=='soft' else ['face','goggles',n])); 
        if names not in occ: occ[names]=scene(names)
        o3=occ[names]; geo=hn; a=np.zeros(len(q)); st=hp+D*.0035
        for d in dirs: v3=d+geo; v3/=np.linalg.norm(v3,axis=1,keepdims=True); a+=~o3.blocked(st,v3,.30)
        far_=np.zeros(len(q)); D2=dirs[::2]
        for d in D2: v3=d+geo; v3/=np.linalg.norm(v3,axis=1,keepdims=True); far_+=~o3.blocked(st,v3,1.1)
        a/=len(dirs); far_/=len(D2); a=np.clip(a*1.06,0,1)**1.15*(.30+.70*np.clip(far_*1.12,0,1)**1.1); a=np.where(inside,.16,a*np.clip(.06+.94*lit,.3,1.15)); AO[q]=a  # shade as well from the rest of the body: under the arms, between the legs, below the jacket
        # who carries it, and back to the game's rest pose
        W=p['W'][KD(p['V']).query(v)[1]]; 
        if p.get('slack') is not None: slk[n]=(np.clip(np.round(p['slack'][(q_:=KD(p['V']).query(v)[1])]/.06*127),0,127)*np.where(p['flat'][q_] if 'flat' in p else 0,-1,1)).astype(np.int8).view(np.uint8)[vm]
        if n in('jacket','trousers','face'): W=spread(W,f.astype(int),1)
        j,w=four(W); w8=np.round(w*255); w8[:,0]+=255-w8.sum(1); T=s.bones(); Mx=np.einsum('vk,vkij->vij',w8/255,T[j]); iv=np.linalg.inv(Mx); rest=np.einsum('vij,vj->vi',iv,np.c_[v,np.ones(len(v))])[:,:3]; rn=np.einsum('vij,vj->vi',np.linalg.inv(Mx[:,:3,:3]),N); rn/=np.linalg.norm(rn,axis=1,keepdims=True)+1e-9; res[n]=(rest[vm],rn[vm],uv,j[vm],w8[vm],idx); print('baked',n,'%.1f%% of the map'%(len(q)/n2*100),'far',int(far.sum()),'%.0fs'%(time.time()-T0),flush=True)
        if p.get('twin'): fl,mp=p['twin']; jj_=j.copy(); [jj_.__setitem__(j==a_,b_) for a_,b_ in mp.items()]; res[n+'2']=(rest[vm]*fl,rn[vm]*fl,uv,jj_[vm],w8[vm],idx[:,::-1])
        if n in('glove','boot','soft'): sw=np.array([0,1,2,4,3,6,5,8,7,10,9,12,11,14,13]+list(range(15,NB))); res[n+'2']=(rest[vm]*[-1,1,1],rn[vm]*[-1,1,1],uv,sw[j[vm]],w8[vm],idx[:,::-1])
    A,D=woman(s); tr=KD(A); fem={}
    for n in ('jacket','trousers','face','hood'):
        if n not in low: continue
        v,f,N,nr=low[n]; d,i=tr.query(v,3 if n=='face' else 24); w=1/(d+(.002 if n=='face' else .02))**2; w/=w.sum(1,keepdims=True); m=np.einsum('pk,pkc->pc',w,D[i]); 
        if n!='face': m=spread(m,f.astype(int),10)*.92; m[:,0]*=1.0
        if n=='trousers': m=m*ss(.24,.46,v[:,1])[:,None]  # her boots are as big as his
        T=s.bones(); vm,idx,_=at[list(low).index(n)]; W8=res[n][4]/255; Mx=np.einsum('vk,vkij->vij',W8,T[res[n][3]]); v2=v+m; N2_=smooth_n(v2,f.astype(int)); fem[n]=(np.einsum('vij,vj->vi',np.linalg.inv(Mx),np.c_[v2[vm],np.ones(len(vm))])[:,:3],np.einsum('vij,vj->vi',np.linalg.inv(Mx[:,:3,:3]),N2_[vm])); fem[n]=(fem[n][0],fem[n][1]/(np.linalg.norm(fem[n][1],axis=1,keepdims=True)+1e-9))
    have=OWN>=0; img=lambda a:a.reshape(S,S,*a.shape[1:]); dt,lb=cv2.distanceTransformWithLabels((~img(have)).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); src=np.zeros(lb.max()+1,np.int64); hv=np.nonzero(have)[0]; src[lb.reshape(-1)[hv]]=hv; near=src[lb.reshape(-1)]; nt=nt[near]; RG=RG[near]; AO=AO[near]
    bend=np.zeros(S*S,np.float32); N_=img(nt); ow=img(OWN)
    for a,c in ((0,1),(1,0)): d=np.zeros((S,S),np.float32); k=N_[...,a]; 
    dx=np.zeros((S,S),np.float32); dy=np.zeros((S,S),np.float32); same=ow[:,2:]==ow[:,:-2]; dx[:,1:-1]=np.where(same,N_[:,2:,0]-N_[:,:-2,0],0); same=ow[2:]==ow[:-2]; dy[1:-1]=np.where(same,N_[2:,:,1]-N_[:-2,:,1],0); cv_=dx+dy; soft=np.isin(ow,[i for i,n in enumerate(low) if n in('jacket','trousers','face','hood','pack','glove','soft')]); fine_=cv2.GaussianBlur(cv_,(0,0),1.0); wide_=cv2.GaussianBlur(cv_,(0,0),3.2); cr=np.tanh(fine_*3.2)*.10+np.tanh(wide_*9)*.24; AO=np.clip(AO*np.where(soft,1+cr,1+cr*.35).reshape(-1),0.02,1.)
    R2=img(RG).copy(); A2=img(AO).copy(); N2=img(nt).copy(); R2[S-STRIP+2:]=0; A2[S-STRIP+2:]=1; N2[S-STRIP+2:]=[0,0,1]; NR=30; cw=S//NR
    for k in range(NR): R2[S-STRIP+4:,k*cw:(k+1)*cw]=k
    g8=lambda a:np.clip(np.round(a*255),0,255).astype(np.uint8); sheet=np.vstack([g8(N2[...,0]*.5+.5),g8(N2[...,1]*.5+.5),g8(cv2.GaussianBlur(A2,(0,0),.8))]); cv2.imwrite('sheet.webp',sheet,[cv2.IMWRITE_WEBP_QUALITY,76]); np.savez('last.npz',R=R2,A=A2,N=N2)
    hdr={'S':S,'parts':{}}; blob=[b'']; size=[0]
    def put(a): pad=-size[0]%4; blob.append(b'\0'*pad); size[0]+=pad; o=size[0]; blob.append(a.tobytes()); size[0]+=len(blob[-1]); return o
    for n,(Pp,Nn,uv,j,w,idx) in res.items(): print(n,len(Pp),len(idx),np.abs(Pp).max().round(2)); hdr['parts'][n]=[len(Pp),len(idx)*3,put(np.round(np.clip(Pp,-4,4)*8000).astype(np.int16)),put(np.round(Nn*127).astype(np.int8)),put(np.round(uv*65535).astype(np.uint16)),put(j.astype(np.uint8)),put(w.astype(np.uint8)),put(idx.astype(np.uint16))]
    hdr['woman']={n:[put(np.round(np.clip(a,-4,4)*8000).astype(np.int16)),put(np.round(b*127).astype(np.int8))] for n,(a,b) in fem.items()}; import balls as BL; hdr['balls']=[BL.pack_(BL.balls(s)),BL.pack_(BL.balls(s,(A,D)))]; hdr['region']=put(R2); hdr['slack']={n:put(a) for n,a in slk.items()}; jj=json.dumps(hdr).encode(); jj+=b' '*(-len(jj)%4); raw=struct.pack('<I',len(jj))+jj+b''.join(blob); z=gzip.compress(raw,9); open(out+'body.gz.b64','w').write(base64.b64encode(z).decode()); open(out+'body.webp.b64','w').write(base64.b64encode(open('sheet.webp','rb').read()).decode()); print('model %.0f KB, maps %.0f KB'%(len(z)/1e3,os.path.getsize('sheet.webp')/1e3),'%.0fs'%(time.time()-T0))
def woman(s):  # how far every point of the body moves to become a woman's, standing just the same way
    r=s.r; mix={'macrodetails/caucasian-female-young':1,'macrodetails/universal-female-young-averagemuscle-averageweight':1}; q=Man(sex='female',scale=1.); hip=lambda m:m.J['l-upper-leg'][1]; k=(r.J['head'][1]-hip(r))/(q.J['head'][1]-hip(q)); f=Rig(sex='female',scale=k,up=0.); up=hip(r)-hip(f); f=Rig(sex='female',scale=k,up=up); print('woman scale',round(k,3),'up',round(up,3)); A=r.skin(s.B); B=f.skin(ride(f)); D=B-A; used=np.unique(r.F); print('moves: most',np.abs(D[used]).max(0).round(3)); return A[used],D[used]
TRO,JAC=os.environ.get('TRO','trousers2.npz'),os.environ.get('JAC','jacket3.npz')
if __name__=='__main__': bake(everything(),sys.argv[1] if len(sys.argv)>1 else 'src/')
