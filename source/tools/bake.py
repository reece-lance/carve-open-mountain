"""Turns the raw public data into one small file for the game.
Heights: NASA SRTM. Pistes, lifts, buildings: OpenStreetMap contributors (ODbL). Trees: ESA WorldCover 2021 (CC BY 4.0)."""
import json,gzip,base64,struct,math,numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter,gaussian_filter1d,distance_transform_edt,zoom,median_filter
from PIL import Image,ImageDraw
PLACE=__import__('sys').argv[1] if len(__import__('sys').argv)>1 else 'arcs'
SRC={'arcs':('raw/',45.5755,6.8064,10752,8192),'plagne':('raw2/',45.50788,6.70208,11520,12032)}[PLACE]
RAW,LAT0,LON0,W,H=SRC; G=8; MX=111320*math.cos(math.radians(LAT0)); MY=111320.; NX,NY=W//G+1,H//G+1
def hgt(n): return np.frombuffer(open(n,'rb').read(),'>i2').reshape(3601,3601).astype(np.float32)
A=hgt('raw/N45E006.hgt'); B=hgt('tvaucher/cs108/data/HGT/N46E006.hgt'); BIG=np.vstack([B[:-1],A]) # row 0 is 47N
def srtm(x,n,order=3):
    lon=LON0+x/MX; lon=np.where(lon>7,14-lon,lon); lat=LAT0+n/MY # east of 7 degrees we hold no data: mirror it, it is only the far skyline
    return map_coordinates(BIG,[(47-lat)*3600,(lon-6)*3600],order=order,mode='nearest')
def XY(c): return np.array([((p[0]-LON0)*MX,(p[1]-LAT0)*MY) for p in c])
gx=np.arange(NX)*G-W/2; gn=H/2-np.arange(NY)*G; X,N=np.meshgrid(gx,gn)
Z=srtm(X,N)
# the survey has a seam along one line of longitude, about four metres high in places: find it and spread it over 200 m each side
dx=np.diff(Z,axis=1); st=np.median(np.abs(dx),axis=0); c=int(np.argmax(st)); lo,hi=c-3,c+3; j=(dx[:,lo:hi+1].sum(1)-(dx[:,lo-8:lo].mean(1)+dx[:,hi+1:hi+9].mean(1))/2*(hi-lo+1)); j=gaussian_filter1d(np.clip(j,-14,14),4)
print('seam at column',c,'typical step',np.abs(j).mean().round(1),'m'); k=np.arange(NX)-(lo+.5); r=np.clip((k+0)/(hi-lo),0,1); f=np.where(k<0,.5*np.clip(1+k/25,0,1),r*0-.5*np.clip(1-(k-(hi-lo))/25,0,1)); mid=(k>=0)&(k<=hi-lo); f[mid]=.5-r[mid]
seam=st[c]>1.6*np.median(st); print('there is a seam' if seam else 'no seam'); Z=Z+j[:,None]*f[None,:]*(1 if seam else 0); Z0=gaussian_filter(Z,1.1); print('after',np.median(np.abs(np.diff(Z,axis=1)),axis=0)[c].round(2),'was',st[c].round(2),'typical',np.median(st).round(2))
R=json.load(open(RAW+'resort.json')); F=json.load(open(RAW+'features.json'))
def at(a,x,n):
    v=map_coordinates(a,[(H/2-np.atleast_1d(n))/G,(np.atleast_1d(x)+W/2)/G],order=1,mode='nearest'); return v if np.ndim(x) else float(v[0])
def resample(p,s):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; k=max(2,int(round(d[-1]/s))+1); t=np.linspace(0,d[-1],k); return np.c_[np.interp(t,d,p[:,0]),np.interp(t,d,p[:,1])],d[-1]
def pava(y): # best falling line through y
    v,w=[],[]
    for q in y:
        v.append(q); w.append(1.)
        while len(v)>1 and v[-2]<v[-1]: a=(v[-2]*w[-2]+v[-1]*w[-1])/(w[-2]+w[-1]); w[-2]+=w[-1]; v[-2]=a; v.pop(); w.pop()
    return np.repeat(v,np.array(w,int))
runs=[]; polys=[]
for r in R['runs']:
    if r['t']!='LineString':
        rings=[r['c'][0]] if r['t']=='Polygon' else [q[0] for q in r['c']]
        polys+= [(r,XY(q)) for q in rings]; continue
    if r['d'] in('unknown','other','freeride'): continue
    p,L=resample(XY(r['c']),8)
    if L<30: continue
    if len(p)>8: e=p[[0,-1]].copy(); p=np.c_[gaussian_filter1d(p[:,0],1.6),gaussian_filter1d(p[:,1],1.6)]; p[0],p[-1]=e
    z=gaussian_filter1d(at(Z0,p[:,0],p[:,1]),4,mode='nearest')
    if z[-1]>z[0]: p=p[::-1]; z=z[::-1]
    drop=z[0]-z[-1]; zz=pava(z)-np.arange(len(z))*0.02 if drop>L*.03 else z; zz=gaussian_filter1d(zz+(z.mean()-zz.mean()),2.5,mode='nearest')
    sl=np.abs(np.gradient(zz,L/(len(p)-1))); g=np.gradient(p,axis=0); an=np.unwrap(np.arctan2(g[:,1],g[:,0])); cur=np.abs(gaussian_filter1d(np.gradient(an),2))
    # how wide: open runs are broad, linking tracks across a slope are narrow
    side=np.hypot(*[np.abs(at(q,p[:,0],p[:,1])) for q in np.gradient(Z0,G)]); track=np.clip((gaussian_filter1d(side,5)-gaussian_filter1d(sl,5)-.10)/.18,0,1)*np.clip((.2-sl.mean())/.1,0,1)
    hw={'novice':17,'easy':15,'intermediate':14.5,'advanced':13,'expert':11}[r['d']]*(1-.55*track)*(1-.25*np.clip(cur*4,0,1)); hw=gaussian_filter1d(hw*(1+.12*np.sin(np.arange(len(p))*.13+len(runs))),4,mode='nearest')
    runs.append({'n':r.get('n') or '','d':r['d'],'p':p,'z':zz,'hw':hw,'L':L})
print('pistes',len(runs),'areas',len(polys),'km',round(sum(r['L'] for r in runs)/1000))
# distance to the nearest piste edge, height the piste wants, and which way it runs
SD=np.full(Z.shape,99.,np.float32); TW=np.zeros(Z.shape); TZ=np.zeros(Z.shape); C2=np.zeros(Z.shape); S2=np.zeros(Z.shape)
for r in runs:
    q,L=resample(np.c_[r['p']],4); k=np.linspace(0,1,len(q)); kk=np.linspace(0,1,len(r['p'])); z=np.interp(k,kk,r['z']); hw=np.interp(k,kk,r['hw']); g=np.gradient(q,axis=0); th=np.arctan2(g[:,1],g[:,0])
    for i in range(len(q)):
        ci=int(round((q[i,0]+W/2)/G)); cj=int(round((H/2-q[i,1])/G)); m=8; a,b,c,d=max(0,cj-m),min(NY,cj+m+1),max(0,ci-m),min(NX,ci+m+1)
        if a>=b or c>=d: continue
        D=np.hypot(X[a:b,c:d]-q[i,0],N[a:b,c:d]-q[i,1]); SD[a:b,c:d]=np.minimum(SD[a:b,c:d],D-hw[i]); w=1/(D*D+30)**2*(D<62); TW[a:b,c:d]+=w; TZ[a:b,c:d]+=w*z[i]; C2[a:b,c:d]+=w*np.cos(2*th[i]); S2[a:b,c:d]+=w*np.sin(2*th[i])
mask=Image.new('L',(NX*2,NY*2),0); dr=ImageDraw.Draw(mask)
for r,p in polys: dr.polygon([((x+W/2)/G*2,(H/2-n)/G*2) for x,n in p],fill=255)
M=np.array(mask.resize((NX,NY),Image.BOX))>127; inn=distance_transform_edt(M)*G; out=distance_transform_edt(~M)*G; SD=np.minimum(SD,np.where(M,-inn+4,out-4))
T=np.where(TW>0,TZ/np.maximum(TW,1e-12),Z0); near=np.clip((34-SD)/30,0,1); K=near*near*(3-2*near)*(TW>0); Z1=Z0*(1-K)+T*K
on=np.clip((6-SD)/12,0,1); Z1=Z1*(1-on)+gaussian_filter(Z1,1.4)*on
def pad(z,x,n,r,lev):
    D=np.hypot(X-x,N-n); k=np.clip((r+16-D)/16,0,1); k=k*k*(3-2*k); return z*(1-k)+lev*k
lifts=[]
seen=set()
for l in R['lifts']:
    p=XY(l['c'])
    if np.abs(p[:,0]).max()>W/2-20 or np.abs(p[:,1]).max()>H/2-20 or not l['n']: print('  left out',l['n'],l['k']); continue
    key=(round(p[0,0]/30),round(p[0,1]/30),round(p[-1,0]/30),round(p[-1,1]/30))
    if key in seen: continue
    seen.add(key)
    if at(Z1,*p[0])>at(Z1,*p[-1]): p=p[::-1]
    p=resample(p,40)[0] if l['k'] in('drag_lift','platter','t-bar','rope_tow','magic_carpet') else np.array([p[0],p[-1]])
    for e in (0,-1): Z1=pad(Z1,p[e,0],p[e,1],11 if 'lift' in l['k'] or 'cab' in l['k'] or 'gond' in l['k'] else 6,float(at(Z1,*p[e])))
    lifts.append({'n':l['n'],'k':l['k'],'p':p,'o':l.get('o') or 0,'dur':l.get('dur') or 0,'L':float(np.hypot(*(p[-1]-p[0])))})
print('lifts',len(lifts))
# trees, in 16 m squares
lc=np.array(Image.open(RAW+'landcover.png')); z=R['win']['z']; cr=R['win']['crop']; TX=W//16; TY=H//16
xs=(np.arange(TX*4)+.5)*4-W/2; ns=H/2-(np.arange(TY*4)+.5)*4; lon=LON0+xs/MX; lat=LAT0+ns/MY; px=(lon+180)/360*256*2**z; py=(1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*256*2**z
ci=np.clip(((px-cr[0])/(cr[2]-cr[0])*lc.shape[1]).astype(int),0,lc.shape[1]-1); cj=np.clip(((py-cr[1])/(cr[3]-cr[1])*lc.shape[0]).astype(int),0,lc.shape[0]-1); wood=(lc[np.ix_(cj,ci)]==10).astype(np.float32); print('woodland',wood.mean().round(3),'inside the tree map:',((px>cr[0])&(px<cr[2])).mean(),((py>cr[1])&(py<cr[3])).mean())
bm=Image.new('L',(TX*4,TY*4),0); bd=ImageDraw.Draw(bm); ox,on_,omx,omy=F['o']; bl=[]
for b in F['b']:
    c=np.array(b[1:],float).reshape(-1,2); x=(ox-LON0)*MX+c[:,0]; n=(on_-LAT0)*MY+c[:,1]
    if abs(x.mean())>W/2-60 or abs(n.mean())>H/2-60 or len(c)<4: continue
    pts=np.c_[x,n][:-1]; keep=[pts[0]]
    for q in pts[1:]:
        if np.hypot(*(q-keep[-1]))>1.2: keep.append(q)
    pts=np.array(keep)
    if len(pts)<3: continue
    a=.5*abs(np.dot(pts[:,0],np.roll(pts[:,1],1))-np.dot(pts[:,1],np.roll(pts[:,0],1)))
    if a<18: continue
    bl.append((float(b[0]),pts,a)); bd.polygon([((x+W/2)/4,(H/2-n)/4) for x,n in pts],fill=255)
for l in lifts: bd.line([((x+W/2)/4,(H/2-n)/4) for x,n in l['p']],fill=255,width=5)
def up(a): return map_coordinates(a,np.meshgrid((H/2-ns)/G,(xs+W/2)/G,indexing='ij'),order=1)
sd4=up(SD); Z4=up(Z1); wood*=(sd4>5)*(np.array(bm)==0)*np.clip((2250-Z4)/220,0,1); dens=wood.reshape(TY,4,TX,4).mean((1,3)); print('buildings',len(bl),'corners',sum(len(b[1]) for b in bl),'woodland kept',dens.mean().round(3))
# the skyline: 80 km across, 320 m squares
fx=np.arange(251)*320-40000.; FX,FN=np.meshgrid(fx,-fx); FZ=gaussian_filter(srtm(FX,FN,1),.6)
ch={}; blob=b''
def put(name,a):
    global blob
    a=np.ascontiguousarray(a); blob+=b'\0'*(-len(blob)%4); ch[name]=[len(blob),a.size,a.dtype.str[1:]]; blob+=a.tobytes()
q=np.round((Z1-600)*20).clip(0,65535).astype(np.int32); print('height range',Z1.min(),Z1.max())
d=np.diff(q,axis=1,prepend=0); d[:,0]=np.diff(q[:,0],prepend=0); d=((d+32768)%65536-32768).astype(np.int16) # neighbour differences pack smaller
u=d.view(np.uint16); put('hlo',(u&255).astype(np.uint8)); put('hhi',(u>>8).astype(np.uint8))
put('sdf',np.round(np.clip(SD,-20,43)*4+80).astype(np.uint8)); pass
put('wood',np.round(dens*255).astype(np.uint8)); put('far',np.round(FZ.clip(0)*10).astype(np.uint16))
def line(P): return np.round(np.concatenate(P)*2).astype(np.int16)
put('runp',line([r['p'] for r in runs])); put('runw',np.round(np.concatenate([r['hw'] for r in runs])*5).astype(np.uint8)); put('liftp',line([l['p'] for l in lifts])); put('bp',line([b[1] for b in bl])); put('bn',np.array([len(b[1]) for b in bl],np.uint8)); put('bh',np.round(np.array([b[0] for b in bl])*4).clip(0,255).astype(np.uint8))
P=json.load(open(RAW+'places.json')); pl=lambda L:[[v[0],round((v[1]-LON0)*MX),round((v[2]-LAT0)*MY),v[3]] for v in L]
head={'W':W,'H':H,'G':G,'NX':NX,'NY':NY,'TX':TX,'TY':TY,'far':[251,320],'lat':LAT0,'lon':LON0,'runs':[[r['n'],['novice','easy','intermediate','advanced','expert'].index(r['d']),len(r['p'])] for r in runs],'lifts':[[l['n'],l['k'],len(l['p']),int(l['o'] or 0),int(l['dur'] or 0)] for l in lifts],'peaks':pl(P['k']),'places':pl(P['v']),'chunks':ch}
hj=json.dumps(head,ensure_ascii=False,separators=(',',':')).encode(); hj+=b' '*(-len(hj)%4); raw=struct.pack('<I',len(hj))+hj+blob; gz=gzip.compress(raw,9)
open('data/'+('mountain' if PLACE=='arcs' else PLACE)+'.bin','wb').write(raw); print('raw',len(raw)//1024,'KB  packed',len(gz)//1024,'KB'); 
for k,(o,c,t) in ch.items(): print('  ',k,c,len(gzip.compress(blob[o:o+c*int(t[1])],6))//1024,'KB')
import os; os.makedirs('src',exist_ok=True); open('src/mountain.gz.b64' if PLACE=='arcs' else 'src/'+PLACE+'.gz.b64','w').write(base64.b64encode(gz).decode())
np.savez_compressed('data/check'+('' if PLACE=='arcs' else '-'+PLACE)+'.npz',Z=Z1.astype(np.float32),Z0=Z0.astype(np.float32),SD=SD,dens=dens)
s=.55+(-np.gradient(Z1,G,axis=1)*.6-np.gradient(Z1,G,axis=0)*.6)/np.sqrt(1+np.gradient(Z1,G,axis=1)**2+np.gradient(Z1,G,axis=0)**2)*.9; im=np.dstack([s,s,s])*.9; w=np.clip((-SD+1)/3,0,1)[...,None]; im=im*(1-w*.35)+np.array([.35,.62,1.])*w*.35; dz=zoom(dens,2,order=0); dz=np.pad(dz,((0,1),(0,1)),mode='edge')[...,None]; im=im*(1-dz*.6)+np.array([.1,.25,.15])*dz*.6
Image.fromarray((im.clip(0,1)*255).astype('uint8')).save('shots/baked-'+PLACE+'.png')
