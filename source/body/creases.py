import numpy as np
_G=np.random.default_rng(11).random((64,64,64)).astype(np.float32)*2-1
def vn(X,Y,Z):  # smooth random hills, with no pattern to them
    i=[np.floor(a).astype(int) for a in (X,Y,Z)]; f=[a-b for a,b in zip((X,Y,Z),i)]; f=[a*a*a*(a*(a*6-15)+10) for a in f]; o=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): o=o+_G[(i[0]+a)&63,(i[1]+b)&63,(i[2]+c)&63]*(f[0] if a else 1-f[0])*(f[1] if b else 1-f[1])*(f[2] if c else 1-f[2])
    return o
def crease(u,v,w,k=1.):  # u: across the creases, v and w: along them, all in creases to the unit. sharp crests, soft valleys, wandering about
    q=vn(v*.9+3,w*.9,u*.35)*.85; n=vn(u+q,v*.8+q*.5,w*.8+7); n2=vn(u*2.1+q*1.6+9,v*1.5,w*1.5+2); r=lambda n:np.clip(1-np.abs(n)*2.3,0,1)**1.7; m=np.clip(.55+vn(u*.33+5,v*.7,w*.7)*1.5,0,1); return (r(n)*m+.32*r(n2)*(1-.4*m))*k
