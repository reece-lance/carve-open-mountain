# pack.py out.b64 a.pkl b.pkl ... : shelter for every point, then lighter copies, then the lot squeezed into one file
import sys,pickle,json,gzip,base64,subprocess,os,numpy as np
from mesh import *
FIN={'near':.0022,'mid':.012,'far':.05}
def flat(m):
    """one point for each different combination of place, make and colour"""
    m.tidy(); V=m.F.ravel(); K=np.repeat(m.K,3); C=np.repeat(np.round(np.sqrt(np.clip(m.C,0,1))*255).astype(int),3,0); key=np.stack([V,K,C[:,0]*65536+C[:,1]*256+C[:,2]],1); u,i,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); return m.V[u[:,0]],m.N[u[:,0]],u[:,1],C[i],inv.ravel().reshape(-1,3)
def main(out,files,targets):
    M={}; [M.update(pickle.load(open(f,'rb'))) for f in files]; os.makedirs('/tmp/cl',exist_ok=True); J={}
    for n,ms in M.items():
        ms=ms if isinstance(ms,tuple) else (ms,);
        if n not in('suv','hatch','wagon','van','bus'): ms=tuple(m.turn([[0,0,1],[0,1,0],[-1,0,0]]) for m in ms)  # noses towards -z, as everything that is driven or flown has it
        m=join(list(ms)); ao=shelter(join([ms[0]]),rays=56); 
        if len(ms)>1: ao=np.r_[ao,np.ones(len(ms[1].V))*.96]
        m.A={'ao':ao}; m.tidy(); vi=None; V=m.F.ravel(); K=np.repeat(m.K,3); C=np.repeat(np.round(np.sqrt(np.clip(m.C,0,1))*255).astype(int),3,0); key=np.stack([V,K,C[:,0]*65536+C[:,1]*256+C[:,2]],1); u,i,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); q=u[:,0]
        a=np.concatenate([m.V[q],m.N[q],u[:,1:2],C[i]/255.,m.A['ao'][q][:,None]],1).astype(np.float32); a.tofile(f'/tmp/cl/{n}.v'); inv.ravel().astype(np.uint32).tofile(f'/tmp/cl/{n}.i'); J[n]=dict(n=len(a),t=targets.get(n,targets['*'])); print(n,len(a),'points',len(inv)//3,'triangles')
    json.dump(J,open('/tmp/cl/j.json','w')); subprocess.check_call(['node','lod.mjs']); R=json.load(open('/tmp/cl/o.json')); H={}; blob=b''
    def put(b):
        nonlocal blob
        blob+=b'\0'*(-len(blob)%4); o=len(blob); blob+=b; return o
    for n,L in R.items():
        a=np.fromfile(f'/tmp/cl/{n}.v',np.float32).reshape(-1,11); H[n]=[]
        for k in L:
            ix=np.fromfile(k,np.uint32); u,inv=np.unique(ix,return_inverse=True)
            # points in the order they are first wanted, which squeezes better and draws faster
            f=np.full(len(u),1<<30); np.minimum.at(f,inv,np.arange(len(inv))); o=np.argsort(f); r=np.empty_like(o); r[o]=np.arange(len(o)); inv=r[inv]; b=a[u[o]]; nn=b[:,3:6]/(np.linalg.norm(b[:,3:6],axis=1)[:,None]+1e-9)
            H[n].append([len(b),len(ix),put(np.round(b[:,:3]*4000).astype(np.int16).tobytes()),put(np.concatenate([np.round(nn*127),b[:,6:7]],1).astype(np.int8).tobytes()),put(np.round(np.concatenate([b[:,7:10],b[:,10:11]],1)*255).clip(0,255).astype(np.uint8).tobytes()),put(inv.astype(np.uint16).tobytes())]); print(n,len(b),len(ix)//3)
    h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*(-(4+len(h))%4); z=gzip.compress(len(h).to_bytes(4,'little')+h+blob,9); open(out,'wb').write(base64.b64encode(z)); print('packed',len(z))
if __name__=='__main__':
    main(sys.argv[1],[a for a in sys.argv[2:] if a.endswith('.pkl')],{'*':[6500,1500,330],'basher':[17000,2900,620],'heli':[9500,2400,480],'skidoo':[8500,1900,420],'rotor':[1360],'small':[212]}|json.loads(os.environ.get('T','{}')))
