# loose clothes. each sleeve and leg is put back in the middle of the limb inside it, and every point is told how much slack there is there: how far the cloth can drop before the top of it is resting on the arm. the game then lets it hang that far, whichever way down is
from parts import *
def rings(P,a,d,L,rad,T,w=.06):  # the middle and the size of what goes round a limb, at places T along it
    e1=np.cross(d,[0,0,1.]); e1=e1 if np.linalg.norm(e1)>.3 else np.cross(d,[1.,0,0]); e1/=np.linalg.norm(e1); e2=np.cross(d,e1); q=P-a; t=q@d/L; x,y=q@e1,q@e2; r=np.hypot(x,y); C=[];R=[]
    for u in T:
        m=(np.abs(t-u)<w)&(r<rad)
        if m.sum()<20: C.append([np.nan]*2); R.append(np.nan); continue
        X,Y=x[m],y[m]; c=np.array([X.mean(),Y.mean()])
        for _ in range(4): an=np.arctan2(Y-c[1],X-c[0]); k=((an+np.pi)/(2*np.pi)*14).astype(int)%14; g=[i for i in range(14) if (k==i).any()]; mx=np.array([X[k==i].mean() for i in g]); my=np.array([Y[k==i].mean() for i in g]); c=np.array([mx.mean(),my.mean()])
        C.append(c); R.append(np.hypot(mx-c[0],my-c[1]).mean())
    C,R=np.array(C),np.array(R); ok=np.isfinite(R); C=np.stack([np.interp(T,np.array(T)[ok],C[ok,i]) for i in (0,1)],1); R=np.interp(T,np.array(T)[ok],R[ok]); return C,R,e1,e2
def smooth1(A,n=2):
    for _ in range(n): A=np.concatenate([A[:1],(A[:-2]+2*A[1:-1]+A[2:])/4,A[-1:]])
    return A
def hang(s,name,V,W,say=True):
    J=s.J; bd=s.r.skin(s.B); used=np.unique(tris(s.r.F)); bd=bd[used]; bw=s.r.W[used].argmax(1); own=W.argmax(1); mv=np.zeros_like(V); sl=np.zeros(len(V)); T=np.linspace(0,1,13); boot=s.P['boot']['V'] if 'boot' in s.P else None
    limbs={'jacket':[(9,11,.13,.058,.030),(11,13,.12,.046,.034)],'trousers':[(3,5,.18,.098,.030),(5,7,.19,.062,.034)]}[name]
    for i0,j0,rad,_,top in limbs:
        for k in (0,1):
            i,j=i0+k,j0+k; a=J[i]; d=J[j]-a; L=np.linalg.norm(d); d=d/L; B=bd[np.isin(bw,[i])]
            if i0==5 and boot is not None: B=np.r_[B,boot*([1,1,1] if k else [-1,1,1])]
            c,r,e1,e2=rings(V[own==i],a,d,L,rad,T); cb,rb,_,_=rings(B,a,d,L,rad,T); c,cb,r,rb=[smooth1(q,3) for q in (c,cb,r,rb)]; 
            if i0==11: cb[T>.72]=cb[T<=.72][-1]; rb[T>.72]=np.minimum(rb[T>.72],.040)
            lo,hi=dict([(9,(.30,.80)),(11,(.12,.70)),(3,(.36,.86)),(5,(.10,.56))])[i0]; o_=cb-c; o_=np.stack([np.interp(np.clip(T,lo,hi),T,o_[:,q]) for q in (0,1)],1)*(ss(.05,.35,T) if i0 in(3,9) else 1+0*T)[:,None]; o_*=np.minimum(1,.016/np.maximum(np.linalg.norm(o_,axis=1),1e-9))[:,None]; cb=c+o_
            gap=np.clip(r-rb-.006,0,top); gap=np.interp(np.clip(T,.0,hi),T,gap); gap=smooth1(np.maximum(gap,{9:.007,11:.012,3:.010,5:.018}[i0]*(ss(.0,.3,T) if i0 in(3,9) else 1)),2)
            t=np.clip((V-a)@d/L,0,1); w=W[:,i]/np.maximum(W.sum(1),1e-9); off=cb-c; off*=np.minimum(1,.035/np.maximum(np.linalg.norm(off,axis=1),1e-9))[:,None]; o=np.stack([np.interp(t,T,off[:,q]) for q in (0,1)],1); mv+=w[:,None]*(o[:,:1]*e1+o[:,1:]*e2); sl+=w*np.interp(t,T,gap)
            if say and k: print(name,i,'moved to the middle by (mm)',(np.linalg.norm(off,axis=1)*1000).round().astype(int),'slack',(gap*1000).round().astype(int))
    return mv,sl
def torso(s,V,V0,W,inner):  # the belly and the hem of a jacket: how far each point is from what is underneath, going straight in
    from scipy.spatial import cKDTree as KD
    y=V0[:,1]; w=np.clip(W[:,0]+W[:,1]+W[:,3]+W[:,4],0,1); IV,IF=inner; n=smooth_n(IV,IF); d,i=KD(IV).query(V,6); g=np.abs(((V[:,None]-IV[i])*n[i]).sum(2)).mean(1); return w,g,y
if __name__=='__main__':
    s=Skier(); s.boots(); s.cloth('jacket','jacket3.npz',s.jacket_mark,5600,smooth=7); s.cloth('trousers','trousers2.npz',s.trouser_mark,4400,smooth=1)
    for n in ('jacket','trousers'): p=s.P[n]; hang(s,n,p['V'],p['W'])
    p=s.P['jacket']; q=s.P['trousers']; bd=s.r.skin(s.B); F=tris(s.r.F); IV=np.r_[q['V'],bd]; IF=np.r_[q['F'],F+len(q['V'])]; w,g,y=torso(s,p['V'],p['at'],p['W'],(IV,IF)); z=p['at'][:,2]
    for lo in np.arange(.78,1.5,.06):
        m=(y>lo)&(y<lo+.06)&(w>.9)&(np.abs(p['at'][:,0])<.2)
        for nm,k in (('front',z<-.03),('back',z>.03)): 
            if (m&k).sum()>20: print('%.2f %s gap mm half %.0f most %.0f'%(lo,nm,np.median(g[m&k])*1000,np.percentile(g[m&k],90)*1000),end='   ')
        print()
