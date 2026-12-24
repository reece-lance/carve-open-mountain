import json,numpy as np,collections
from PIL import Image,ImageDraw
LAT0,LON0=45.575,6.807; MX=111320*np.cos(np.radians(LAT0)); MY=111320.; W,H=10240,8192
h=np.frombuffer(open('raw/N45E006.hgt','rb').read(),'>i2').reshape(3601,3601).astype(np.float32)
print('voids',(h<-1000).sum())
def base(x,n): # metres east, north -> height, smooth
    from scipy.ndimage import map_coordinates
    return map_coordinates(h,[(46-(LAT0+n/MY))*3600,((LON0+x/MX)-6)*3600],order=3,mode='nearest')
if __name__=='__main__':
    R=json.load(open('raw/resort.json'))
    g=8; X,N=np.meshgrid(np.arange(-W/2,W/2,g),np.arange(H/2,-H/2,-g)); Z=base(X,N); print('height range',Z.min(),Z.max())
    gy,gx=np.gradient(Z,g); s=np.clip(.55+(-gx*.6-gy*.6)/np.sqrt(1+gx**2+gy**2)*.9,0,1); im=Image.fromarray((np.dstack([s,s,s*1.02]).clip(0,1)*255).astype('uint8')).resize((1600,1280)); d=ImageDraw.Draw(im); k=1600/W
    P=lambda c:((( c[0]-LON0)*MX+W/2)*k,(H/2-(c[1]-LAT0)*MY)*k)
    C={'novice':'#2f9e4f','easy':'#1c62d1','intermediate':'#d3202f','advanced':'#111','expert':'#111','freeride':'#f0a000'}
    t=collections.Counter(); names=collections.Counter()
    for r in R['runs']:
        t[(r['t'],r['d'])]+=1; names[(r.get('n'),r['d'])]+=1
        if r['t']=='LineString': d.line([P(c) for c in r['c']],fill=C.get(r['d'],'#888'),width=3)
        else:
            for ring in (r['c'] if r['t']=='Polygon' else [q for p in r['c'] for q in p]): d.line([P(c) for c in ring],fill=C.get(r['d'],'#888'),width=1)
    for l in R['lifts']: d.line([P(c) for c in l['c']],fill='#ff7a14',width=2); a=P(l['c'][len(l['c'])//2]); d.text(a,l['n'] or '?',fill='#7a2a00')
    im.save('map.png'); print(t); print(len(names),'names'); print([k for k in R['runs'][0]],[k for k in R['lifts'][0]]); print(collections.Counter(l['k'] for l in R['lifts']))
    for l in sorted(R['lifts'],key=lambda l:l['n'] or ''):
        a,b=l['c'][0],l['c'][-1]; f=lambda c:float(base((c[0]-LON0)*MX,(c[1]-LAT0)*MY)); L=np.hypot((a[0]-b[0])*MX,(a[1]-b[1])*MY); print('  ',(l['n'] or '?').ljust(26),l['k'].ljust(12),f'{f(a):.0f} -> {f(b):.0f}  {L:.0f} m')
