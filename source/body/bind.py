# bindings. ski: x across from the middle of the ski, y up from the snow, z back. board: the toes point to -x, z across the foot
from rig import *; from field import *; from head import rbox,seg,ell,make; from boot import soft; import json as _j
_J=np.array(_j.load(open('ride.json'))['ride']['J']); SHIN=unit(_J[6]-_J[8]-[0,.09,.015])  # how the shin leans
def lay(d,reg,e,name,k=0.):
    reg=np.where(e<d,name,reg); return (smin(d,e,k) if k else np.minimum(d,e)),reg
def rx(P,c,a):  # turn about the sideways axis through c, by a
    X,Y,Z=P; y,z=Y-c[1],Z-c[2]; co,si=np.cos(a),np.sin(a); return X-c[0],y*co-z*si,y*si+z*co
def tube(P,c,r,h):  # a cylinder lying along the ski, with rounded ends
    X,Y,Z=P; a=np.sqrt((X-c[0])**2+(Y-c[1])**2)-r; b=np.abs(Z-c[2])-h; q=.0025; return np.minimum(np.maximum(a+q,b+q),0)+np.sqrt(np.maximum(a+q,0)**2+np.maximum(b+q,0)**2)-q
def ski(P):
    X,Y,Z=P; full=np.broadcast(X,Y,Z).shape; ax=np.abs(X); A=(ax,Y,Z); reg=np.full(full,'ZIP',dtype='<U6'); d=np.full(full,9.)
    # the plate, with two rails the pieces slide on
    d,reg=lay(d,reg,rbox(A,(0,.0195,-.035),(.031,.0045,.215),.003),'ZIP'); d,reg=lay(d,reg,rbox(A,(.0215,.0245,.150),(.0045,.0035,.088),.0015),'STEEL'); d,reg=lay(d,reg,rbox(A,(0,.0245,-.222),(.029,.0040,.052),.002),'STEEL')
    d,reg=lay(d,reg,rbox(A,(0,.0300,-.205),(.0265,.0100,.0560),.003),'ZIP'); Y0,A0=Y,A; Y=Y-.0130; A=(ax,Y,Z)  # everything here stands on a block, as high as the sole of the boot
    # the toe piece: a spring in a housing that falls away to the front, a hood, two wings, and the pad the boot slides on
    h=rbox(A,(0,.0430,-.232),(.0245,.0200,.0360),.010); h=smax(h,(Y-.052)*.80+(-.236-Z)*.62,.006); d,reg=lay(d,reg,h,'ZIP',.002); d,reg=lay(d,reg,tube((X,Y,Z),(0,.0385,-.272),.0125,.0150),'STEEL'); d,reg=lay(d,reg,tube((X,Y,Z),(0,.0385,-.2885),.0085,.0030),'METAL')
    c=rbox(A,(0,.0635,-.220),(.0275,.0055,.0230),.0045); c=smax(c,(Y-.0655)*.80+(-.222-Z)*.62,.003); d,reg=lay(d,reg,c,'SKIX'); w=rx((ax,Y,Z),(.0335,.0560,-.196),0.); co,si=np.cos(.42),np.sin(.42); w=(w[0]*co+w[2]*si,w[1],-w[0]*si+w[2]*co); d,reg=lay(d,reg,rbox(w,(0,0,0),(.0065,.0110,.0185),.0050),'STEEL',.003); d,reg=lay(d,reg,rbox(A,(0,.0310,-.150),(.0265,.0040,.0260),.0020),'STEEL')
    Y,A=Y0,A0; Y=Y+.0100; Z=Z+.0280; A=(ax,Y,Z)
    # the heel piece: a sledge, a tower, a spring lying along the ski, a jaw over the boot's heel, and the lever
    d,reg=lay(d,reg,rbox(A,(0,.0330,.176),(.0285,.0060,.0480),.003),'ZIP'); s=rbox(A,(.0235,.0500,.172),(.0050,.0230,.0270),.004); s=smax(s,(Y-.050)*.55+(Z-.190)*.83,.004); d,reg=lay(d,reg,s,'STEEL',.003)
    b=rx((ax,Y,Z),(0,.0690,.172),-.22); b=rbox(b,(0,0,0),(.0195,.0240,.0240),.009); d,reg=lay(d,reg,b,'ZIP',.002); d,reg=lay(d,reg,tube((X,Y,Z),(0,.0660,.208),.0135,.0190),'STEEL'); d,reg=lay(d,reg,tube((X,Y,Z),(0,.0660,.2290),.0095,.0030),'METAL')
    j=rbox(A,(0,.0940,.146),(.0265,.0095,.0150),.005); j=smax(j,-(np.sqrt(X**2+(Z-.112)**2)-.033),.002); d,reg=lay(d,reg,j,'ZIP',.004); d,reg=lay(d,reg,rbox(A,(0,.0715,.1470),(.0190,.0050,.0090),.003),'STEEL')
    l=rx((ax,Y,Z),(0,.1065,.190),.50); q=rbox((l[0]*(1+4*np.maximum(l[2],0)),l[1],l[2]),(0,0,0),(.0205,.0045,.0400),.004); q=smax(q,-(np.sqrt(l[0]**2+(l[2]-.022)**2+((l[1]-.0085)*1.6)**2)-.0105),.002); d,reg=lay(d,reg,q,'SKIX',.002)
    d,reg=lay(d,reg,rbox(A,(0,.0500,.113),(.0270,.0090,.0170),.003),'ZIP')
    # the brake: two arms and the feet that dig in when the ski comes off
    d,reg=lay(d,reg,seg(A,(.030,.030,.120),(.0465,.0335,.090),.0044),'METAL'); d,reg=lay(d,reg,seg(A,(.0465,.0335,.090),(.0480,.0520,.174),.0044),'METAL'); f=rx((ax,Y,Z),(.0480,.0560,.186),.22); d,reg=lay(d,reg,rbox(f,(0,0,0),(.0062,.0080,.0190),.004),'ZIP')
    return d*.8,reg
def board(P):
    X,Y,Z=P; full=np.broadcast(X,Y,Z).shape; az=np.abs(Z); reg=np.full(full,'ZIP',dtype='<U6'); d=np.full(full,9.); A=(X,Y,az)
    # the base under the foot, its two sides, and the hoop round the heel
    b=rbox(A,(-.008,.0290,0),(.128,.0065,.0540-.004*0),.005); b=smax(b,.006-np.abs(np.sqrt((X+.010)**2+Z**2)-.034),.002) if 0 else b; d,reg=lay(d,reg,b,'ZIP'); d,reg=lay(d,reg,rbox(A,(-.020,.0385,0),(.100,.0040,.0430),.003),'BOOTX')
    ht=.052+.030*ss(-.06,.09,X); s=np.maximum(np.abs(az-.0590)-.0045,np.maximum(np.abs(X-.000)-.092,np.maximum(Y-ht,.024-Y))); d,reg=lay(d,reg,s*.9,'ZIP',.004); r=np.sqrt((X-.080)**2+Z**2); hp=np.maximum(np.maximum(np.abs(r-.0590)-.0050,.078-X),np.maximum(np.abs(Y-.071)-.0150,0*X-1)); d,reg=lay(d,reg,hp,'STEEL',.004)
    # the high back: a curved shell leaning over the toes a little, narrow at the waist
    lean=.20; y=Y-.055; xc=X+lean*y; r=np.sqrt((xc-.074)**2+(Z*.94)**2); an=np.arctan2(Z,xc-.074); wd=1.02-.26*ss(.03,.10,y)+.10*ss(.12,.19,y); top=.205-.030*(an/.9)**2; hb=np.maximum(np.maximum(np.abs(r-.0640)-.0034,(np.abs(an)-wd)*.060),np.maximum(y-top,-y)); 
    hole=np.maximum(np.abs(np.abs(an)-.30)*.062-.0095,np.abs(y-.115+.02*np.abs(an))-.045); hb=smax(hb,-hole,.003); d,reg=lay(d,reg,hb,'ZIP',.002); pad=np.maximum(np.maximum(np.abs(r-.0590)-.0030,(np.abs(an)-wd*.80)*.060),np.maximum(np.abs(y-.115)-.078,-9)); 
    rb=np.maximum(np.maximum(np.abs(r-.0680)-.0028,np.abs(an)*.066-.0065),np.maximum(y-.17,.02-y)); d,reg=lay(d,reg,rb,'SKIX',.002)
    # straps: pulled tight over the instep and over the toes of the boot itself, padded, each with a buckle on the outside
    bt=soft((-Z,Y-.1275,X-.015),SHIN)[0]/.75; ab=np.maximum(.030-Y,np.maximum(Y-.190,X-.075))
    def strap(cx,cy,w,tilt,th,y0,wm):
        nonlocal d,reg; x=(X-cx+tilt*(Y-cy))/np.sqrt(1+tilt**2); up=ss(cy,cy+wm,Y); ww=w*(.50+.50*up); o=bt-.0025; st=np.maximum(np.maximum(np.abs(o-th*.5)-th*.5,np.abs(x)-ww),ab); q=.0035; d,reg=lay(d,reg,smax(np.maximum(-o,ab),smax(o-th,np.abs(x)-ww,q*2),q),'SKIX'); rg=np.maximum(np.maximum(np.abs(o-th)-.0018,np.abs(x)-ww*.46),ab); d,reg=lay(d,reg,rg,'BOOTX')
        k=np.maximum(np.maximum(np.abs(x)-.0135,np.abs(Y-y0)-.0175),Z+.02); d,reg=lay(d,reg,smax(np.abs(o-th-.0045)-.0045,k,.003),'METAL'); d,reg=lay(d,reg,smax(np.abs(o-th-.0110)-.0030,np.maximum(np.maximum(np.abs(x)-.0095,np.abs(Y-y0-.008)-.0185),Z+.02),.003),'SKIX')
    strap(.054,.050,.028,1.28,.0085,.092,.05); strap(-.102,.050,.0215,.22,.0070,.078,.03)
    return d*.8,reg
SKI=((-.062,.012,-.30),(.062,.132,.245),.0016); BOARD=((-.145,.018,-.092),(.160,.285,.092),.0020)
if __name__=='__main__':
    from see import *; C={'ZIP':(.07,.06,.06),'STEEL':(.42,.40,.38),'METAL':(.75,.75,.72),'SKIX':(.2,.2,.85),'BOOTX':(.2,.18,.17)}; ims=[]
    for fn,(lo,hi,h),c,ds in ((ski,SKI,(0,.06,-.02),2.2),(board,BOARD,(0,.13,0),1.9)):
        V,F,R=make(fn,lo,hi,h,9); print(len(F)); c_=np.array([C[k] for k in R]); ims+=[shot([(V,F,c_)],y,w=560,h=430,ao=8,c=c,dist=ds,fov=15,pitch=p) for y,p in ((.5,.35),(1.57,.2),(2.6,.35),(3.9,.5))]
    rowpic('/tmp/bind.jpg',ims,4)
