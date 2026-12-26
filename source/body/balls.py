# the shape of somebody in ski clothes as a few dozen balls, each fixed to a bone: enough to keep a pole out of an arm, a leg or a pack
from parts import *; from field import Grid; import trimesh; from scipy.spatial import cKDTree as KD
def closed(V,F):  # every opening gets a lid
    b=border(F); nx={}; [nx.setdefault(int(a),[]).append(int(c)) or nx.setdefault(int(c),[]).append(int(a)) for a,c in b]; left=set(nx); X=[]; G=[]
    while left:
        q=[left.pop()]; g=[]
        while q: a=q.pop(); g.append(a); z=[c for c in nx[a] if c in left]; [left.discard(c) for c in z]; q+=z
        s=set(g); e=len(V)+len(X); X.append(V[g].mean(0)); G+=[[a,c,e] for a,c in b if int(a) in s]
    print('lids',len(X)); return np.r_[V,np.array(X).reshape(-1,3)],np.r_[F,np.array(G,int).reshape(-1,3)]
def blend(T,W): return np.einsum('...k,kij->...ij',W,T)
def balls(s,move=None,names=('jacket','trousers','pack'),h=.008,grow=.009,near=.008,cap={'pack':6}):  # each ball: where it is at rest, how big, and the one or two bones that carry it, as they carry the cloth round it
    T=s.bones(); out=[]
    for n in names:
        p=s.P[n]; V,F=p['V'],p['F']; W=p['W']; SL=p.get('slack'); SL=np.zeros(len(V)) if SL is None else SL
        if move is not None and n!='pack': d,i=KD(move[0]).query(V[::1],8); w=1/(d+.02)**2; w/=w.sum(1,keepdims=True); V=V+np.einsum('pk,pkc->pc',w,move[1][i])*.92
        cV,cF=closed(V,F); G=Grid(cV.min(0)-.03,cV.max(0)+.03,h); f=-G.solid(cV,cF); X=np.stack(np.broadcast_arrays(*G.pts()),-1).reshape(-1,3); dep=f.reshape(-1); q=dep>.0; X,dep=X[q],dep[q]; trV=KD(V); nb=trV.query(X,24)[1]; wx=W[nb].mean(1); o=wx.argmax(1); rng=np.random.default_rng(3); tot=0
        S=V[rng.choice(len(V),min(len(V),9000),replace=False)]; so=W[trV.query(S)[1]].argmax(1); far=np.full(len(S),9.); trS=KD(S)
        for b in np.unique(o):
            if b==2 or (b in(7,8) and n!='trousers'): continue  # the collar and the boots are never in the way
            m=o==b; P,D,wp=X[m],dep[m],wx[m]
            if len(P)<60: continue
            c=rng.choice(len(P),min(1100,len(P)),replace=False,p=(D**1.3)/(D**1.3).sum()); R=D[c]+grow; mine=np.nonzero(so==b)[0]; dist=np.linalg.norm(S[mine][:,None]-P[c][None],axis=2)-R[None]  # how far each bit of cloth is outside each ball
            left=far[mine]>near
            for k in range(7 if b in(7,8) else cap.get(n,17)):
                g=(dist[left]<near).sum(0)+R*20; i=int(np.argmax(g)); 
                if (dist[left][:,i]<near).sum()<max(3,.006*len(mine)): break
                far[mine]=np.minimum(far[mine],dist[:,i]); left=far[mine]>near; w=wp[c[i]].copy(); w[w<np.sort(w)[-2]]=0; w/=w.sum(); b1=int(w.argmax()); b2=int(np.argsort(w)[-2]); q=np.linalg.inv(blend(T,w))@np.r_[P[c[i]],1]; out.append([n,b1,*[round(float(v),4) for v in q[:3]],round(float(R[i]),4),b2,round(float(w[b2]),3),round(float(SL[nb[m][c[i]]].mean()),4)]); tot+=1
                if left.mean()<.012: break
        u=far[far<9]; print(n,tot,'balls; cloth outside them: half %.1f mm, 95%% %.1f mm, most %.1f mm'%tuple(np.percentile(u,(50,95,99.8))*1000),flush=True)
    for k,x in ((11,-.22),(12,.22)): out+=[['jacket',k,x,.815+d,0.,r,k,0,.012] for d,r in ((.084,.049),(.100,.058),(.135,.052))]  # the end of each sleeve, right behind the glove
    return out
def pack_(b): return [[q[1],*q[2:6],int(q[0]=='pack'),q[6],q[7],q[8]] for q in b]
if __name__=='__main__':
    import json; from pack import *; from bake2 import woman; s=Skier(); s.boots(); s.cloth('jacket','jacket3.npz',s.jacket_mark,5600,smooth=7); s.cloth('trousers','trousers2.npz',s.trouser_mark,4400,smooth=1); pack(s); json.dump([pack_(balls(s)),pack_(balls(s,woman(s)))],open('balls.json','w'))
