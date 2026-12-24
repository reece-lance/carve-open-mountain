from common import *; import time,json,gzip,base64,struct
from skimage.measure import marching_cubes; import fast_simplification as FS, xatlas
L.side.restype=f; S=1024; STRIP=72; T0=time.time()
BOX={'upper':(0,(-.30,.76,-.20),(.30,1.86,.24),.005,2500),'sleeves':(1,(-.32,.77,-.15),(.32,1.50,.12),.0042,2800),'lower':(2,(-.26,-.01,-.26),(.26,1.05,.20),.005,3100),'helmet':(3,(-.17,1.64,-.20),(.17,1.90,.19),.004,1100),'goggles':(4,(-.16,1.66,-.18),(.16,1.83,.18),.0035,760),'beanie':(5,(-.16,1.66,-.18),(.16,1.96,.18),.0038,900),'hair':(6,(-.07,1.36,.05),(.07,1.74,.26),.0035,360),'pack':(7,(-.24,.96,-.22),(.24,1.65,.40),.005,2400)}
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def normals(V,T):
    n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); o=np.zeros_like(V); [np.add.at(o,T[:,k],n) for k in range(3)]; return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-9)
def bake(part,P,N,reach):
    n=len(P); P=np.ascontiguousarray(P,np.float32); N=np.ascontiguousarray(N,np.float32); o=np.zeros((n,3),np.float32); R=np.zeros(n,np.uint8); A=np.zeros(n,np.float32); L.bake(part,n,P.ctypes.data_as(fp),N.ctypes.data_as(fp),o.ctypes.data_as(fp),R.ctypes.data_as(up),A.ctypes.data_as(fp),f(reach)); return o,R,A
low={}
for name,(pt,lo,hi,st,want) in BOX.items():
    n=[int(np.ceil((hi[k]-lo[k])/st))+1 for k in range(3)]; g=np.zeros(n,np.float32); L.grid(pt,f(lo[0]),f(lo[1]),f(lo[2]),f(st),*n,g.ctypes.data_as(fp)); V,T,_,_=marching_cubes(g,0,spacing=(st,)*3); V=(V+np.array(lo)).astype(np.float32); T=T.astype(np.int32)
    # keep the pieces that matter, drop crumbs
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    lab=cc(coo_matrix((np.ones(len(T)*2),(np.r_[T[:,0],T[:,1]],np.r_[T[:,1],T[:,2]])),shape=(len(V),)*2),directed=False)[1]; cnt=np.bincount(lab); T=T[cnt[lab[T[:,0]]]>150]
    if np.einsum('ij,ij->i',np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]),V[T[:,0]]-0).sum()<0: T=T[:,::-1]
    v,t=FS.simplify(V,T.copy(),target_count=want,agg=4); v=v.astype(np.float32); t=t.astype(np.uint32); u=np.unique(t); m=np.zeros(len(v),np.int64); m[u]=np.arange(len(u)); v=v[u]; t=m[t].astype(np.uint32); low[name]=(v,t,normals(v,t)); print(name,n,'high',len(T),'low',len(t),'verts',len(v),'%.0fs'%(time.time()-T0))
at=xatlas.Atlas(); [at.add_mesh(v,t,n) for v,t,n in low.values()]
co=xatlas.ChartOptions(); co.max_iterations=3; co.normal_deviation_weight=1.6; po=xatlas.PackOptions(); po.resolution=S; po.padding=3; po.bilinear=True; po.bruteForce=False; at.generate(co,po); print('atlas',at.width,at.height,at.atlas_count,'%.0f%% used'%(at.utilization*100))
oP=np.zeros((S*S,3),np.float32); oN=oP.copy(); Nt=oP.copy(); Nt[:,2]=1; RG=np.zeros(S*S,np.uint8)+255; AO=np.ones(S*S,np.float32); out={}; W=np.array([1.0,(S-STRIP)/S])
if at.atlas_count>1: print('MORE THAN ONE PAGE')
for i,(name,(v,t,n)) in enumerate(low.items()):
    vm,idx,uv=at[i]; uv=(uv*W).astype(np.float32); P=v[vm]; N=n[vm].astype(np.float32); idx=idx.astype(np.uint32); own=np.full(S*S,-1,np.int32); L.raster(len(idx),idx.ctypes.data_as(C.POINTER(C.c_uint32)),np.ascontiguousarray(P).ctypes.data_as(fp),np.ascontiguousarray(N).ctypes.data_as(fp),np.ascontiguousarray(uv).ctypes.data_as(fp),S,oP.ctypes.data_as(fp),oN.ctypes.data_as(fp),own.ctypes.data_as(C.POINTER(C.c_int32)))
    q=np.nonzero(own>=0)[0]; o,R,A=bake(BOX[name][0],oP[q],oN[q],.011); tr=idx[own[q]]; e1=P[tr[:,1]]-P[tr[:,0]]; e2=P[tr[:,2]]-P[tr[:,0]]; d1=uv[tr[:,1]]-uv[tr[:,0]]; d2=uv[tr[:,2]]-uv[tr[:,0]]; Nn=oN[q]; p1=np.cross(e2,Nn); p0=np.cross(Nn,e1); Tg=p1*d1[:,:1]+p0*d2[:,:1]; Bt=p1*d1[:,1:]+p0*d2[:,1:]; k=1/np.sqrt(np.maximum(np.maximum((Tg**2).sum(1),(Bt**2).sum(1)),1e-20))[:,None]; Tg*=k; Bt*=k
    M=np.stack([Tg,Bt,Nn],2); x=np.linalg.solve(M+np.eye(3)*1e-6,o[...,None])[...,0]; x/=np.linalg.norm(x,axis=1,keepdims=True); x[~np.isfinite(x).all(1)]=[0,0,1]; Nt[q]=x; RG[q]=R; AO[q]=np.nan_to_num(A,nan=1)
    # who carries each vertex
    nv=len(P); J=np.zeros((nv,2),np.uint8); w=np.zeros(nv); y=P[:,1]; ax=np.abs(P[:,0]); L_=(P[:,0]<0)
    if name=='upper': J[:]=[0,1]; w=ss(.96,1.17,y); hd=y>1.5; J[hd]=[1,2]; w[hd]=ss(1.54,1.63,y[hd]); 
    elif name=='pack': J[:]=[0,1]; w=np.where(P[:,2]>.145,1,ss(.96,1.17,y))
    elif name=='sleeves': a=np.where(L_,9,10); f_=np.where(L_,11,12); h=np.where(L_,13,14); J[:,0]=a; J[:,1]=f_; w=ss(1.225,1.095,y); sh=y>1.3; J[sh,0]=1; J[sh,1]=a[sh]; w[sh]=ss(.12,.19,ax[sh]+(1.42-y[sh])*.35); isg=np.isin(bake(1,P,N,.006)[1],[9,10]); J[isg,0]=h[isg]; J[isg,1]=h[isg]; w[isg]=0
    elif name=='lower': th=np.where(L_,3,4); sh=np.where(L_,5,6); ft=np.where(L_,7,8); J[:,0]=th; J[:,1]=sh; w=ss(.575,.43,y); hp=y>.72; J[hp,0]=0; J[hp,1]=th[hp]; w[hp]=ss(1.0,.80,y[hp]); bt=y<.2; J[bt,0]=sh[bt]; J[bt,1]=ft[bt]; w[bt]=ss(.165,.10,y[bt])
    else: J[:]=[2,2]
    out[name]=(P,N,uv,J,w,idx)
have=RG<255; img=lambda a:a.reshape(S,S,*a.shape[1:]); dt,lb=cv2.distanceTransformWithLabels((~img(have)).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); src=np.zeros(lb.max()+1,np.int64); hv=np.nonzero(have)[0]; src[lb.reshape(-1)[hv]]=hv; near=src[lb.reshape(-1)]; Nt=Nt[near]; RG=RG[near]; AO=AO[near]
R2=img(RG).copy(); A2=img(AO).copy(); N2=img(Nt).copy(); R2[S-STRIP+2:]=0; A2[S-STRIP+2:]=1; N2[S-STRIP+2:]=[0,0,1]; NR=30; cw=S//NR
for k in range(NR): R2[S-STRIP+4:,k*cw:(k+1)*cw]=k
g8=lambda a:np.clip(np.round(a*255),0,255).astype(np.uint8); sheet=np.vstack([g8(N2[...,0]*.5+.5),g8(N2[...,1]*.5+.5),g8(cv2.GaussianBlur(A2,(0,0),.8))]); cv2.imwrite('sheet.webp',sheet,[cv2.IMWRITE_WEBP_QUALITY,80]); cv2.imwrite('atlas.jpg',cv2.resize(np.hstack([np.dstack([g8(N2[...,2]),g8(N2[...,1]*.5+.5),g8(N2[...,0]*.5+.5)]),(np.vstack([pal,[[1,0,1]]*230])[R2]*A2[...,None]*255).astype(np.uint8)[...,::-1]]),None,fx=.75,fy=.75),[1,85])
hdr={'S':S,'parts':{}}; blob=b''
def put(a):
    global blob; blob+=b'\0'*(-len(blob)%4); o=len(blob); blob+=a.tobytes(); return o
for name,(P,N,uv,J,w,idx) in out.items(): hdr['parts'][name]=[len(P),len(idx)*3,put(np.round(P*8000).astype(np.int16)),put(np.round(N*127).astype(np.int8)),put(np.round(uv*65535).astype(np.uint16)),put(J.astype(np.uint8)),put(np.round(w*255).astype(np.uint8)),put(idx.astype(np.uint16))]
hdr['region']=put(R2); j=json.dumps(hdr).encode(); j+=b' '*(-len(j)%4); raw=struct.pack('<I',len(j))+j+blob; z=gzip.compress(raw,9); open('../src/body.gz.b64','w').write(base64.b64encode(z).decode()); open('../src/body.webp.b64','w').write(base64.b64encode(open('sheet.webp','rb').read()).decode())
import os; print('tris',{k:len(v[5]) for k,v in out.items()},'model %.0f KB, maps %.0f KB'%(len(z)/1e3,os.path.getsize('sheet.webp')/1e3),'%.0fs'%(time.time()-T0))
