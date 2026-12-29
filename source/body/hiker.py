# the free hiker by Grab3D (CC0): read him in, turn him to face the way the game faces, and say what every bit of him is made of
import json,struct,numpy as np,cv2
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
HK='hiker2.glb'
def load(f=HK):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]; ty={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}; nc={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t=np.dtype(ty[a['componentType']]); c=nc[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',t.itemsize*c)
        q=np.ndarray((a['count'],c),t,B,o,(st,t.itemsize)).copy(); return q/np.iinfo(t).max if a.get('normalized') else q
    p=j['meshes'][0]['primitives'][0]; A=p['attributes']; V=acc(A['POSITION']).astype(float); N=acc(A['NORMAL']).astype(float); UV=acc(A['TEXCOORD_0']).astype(float); Jt=acc(A['JOINTS_0']).astype(int); W=acc(A['WEIGHTS_0']).astype(float); F=acc(p['indices']).reshape(-1,3).astype(int)
    sk=j['skins'][0]; names=[j['nodes'][q]['name'] for q in sk['joints']]; ib=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1); jp=np.linalg.inv(ib)[:,:3,3]
    im={}
    for q in j['images']: v=j['bufferViews'][q['bufferView']]; o=v.get('byteOffset',0); im[q['name']]=cv2.imdecode(np.frombuffer(B[o:o+v['byteLength']],np.uint8),1)
    turn=np.array([-1,1,-1.]); V*=turn; N*=turn; jp=jp*turn; W/=W.sum(1,keepdims=True); D=np.zeros((len(V),len(names))); np.add.at(D,(np.arange(len(V))[:,None],Jt),W)
    return dict(V=V,N=N,UV=UV,F=F,W=D,names=names,J=dict(zip(names,jp)),col=im['rig_basecolor'],nor=im['rig_normal'],rm=im['rig_metallic-rig_roughness'])
def tex(im,uv): 
    h,w=im.shape[:2]; x=np.clip((uv[:,0]%1)*w,0,w-1).astype(int); y=np.clip((uv[:,1]%1)*h,0,h-1).astype(int); return im[y,x].astype(float)
def weld(V,F,e=1e-5): k=np.round(V/e).astype(np.int64); u,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); return i,inv.reshape(-1)[F],inv.reshape(-1)
if __name__=='__main__':
    h=load(); print(len(h['V']),len(h['F']),h['V'].min(0),h['V'].max(0)); [print(n,h['J'][n].round(3)) for n in h['names']]
    i,F,_=weld(h['V'],h['F']); print('welded',len(i)); m=coo_matrix((np.ones(len(F)*3),(F.ravel(),np.roll(F,1,1).ravel())),shape=(len(i),)*2); c,l=connected_components(m,False); print('pieces',c,np.sort(np.bincount(l))[::-1][:12])
