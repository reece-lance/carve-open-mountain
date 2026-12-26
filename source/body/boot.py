# a ski boot, in the space of the ankle: z forward is minus, the shin leans the way it does in the ski stance
from rig import *; from field import *; from head import rbox,seg,ell,make
from see import *
from creases import crease
def boot(P,s):  # s: which way the shin goes from the ankle (unit)
    X,Y,Z=P; full=np.broadcast(X,Y,Z).shape; reg=np.full(full,'BOOT',dtype='<U6'); ax=np.abs(X); s=np.asarray(s); t=X*s[0]+Y*s[1]+Z*s[2]; fr=unit(np.cross([1.,0,0],s)); fr=fr if fr[2]<0 else -fr; rt=np.cross(s,fr); u=X*fr[0]+Y*fr[1]+Z*fr[2]; v=X*rt[0]+Y*rt[1]+Z*rt[2]  # t up the shin, u forwards, v sideways
    # lower shell: a toe box, a high instep, a round heel
    toe=rbox(P,(0,-.043,-.105),(.049,.036,.085),.033); toe=smax(toe,(Y+.0165)-(.0)+(-.075-Z)*.30,.022); ins=cone(P,(0,-.040,-.115),(0,.022,-.018),.041,.053); heel=cone(P,(0,-.045,.040),(0,.020,.020),.040,.049); low=smin(smin(smin(toe,ins,.03),heel,.035),rbox(P,(0,-.040,-.015),(.041,.034,.075),.022),.02); low=smax(low,-.072-Y,.004)
    a=np.sqrt((v/1.0)**2+((u+.006)/1.13)**2); sp=.012*ss(.0,-.05,u)  # higher at the back
    r=.0555+.036*np.clip(t,0,.25)-.0; cuff=a-r; cuff=cuff+.016*ss(.035,.10,t); cuff=smax(cuff,np.maximum(t-.150-sp*1.2,-.012-t+.40*np.maximum(u,0)),.005); cuff=np.maximum(cuff,-(a-r+.0065)*1+0*t) if 0 else cuff
    lin=np.maximum(a-r+.0135,np.maximum(t-.165-sp*1.4,-t)); tong=np.maximum(np.maximum(a-r+.010,np.maximum(t-.170,-t)),np.maximum(-u+.015,np.abs(v)-.040)); d=smin(low,cuff+.0,.004); reg=np.where(cuff<low-.0008,'BOOTC',reg)
    # the overlap: one side of the shell laps over the other, down the front
    fl=np.abs(v-.012-.10*0)-.0; g=(u>.02)&(t<.21); d=d+.0020*ss(.0022,.0008,np.abs(X-.010-.10*np.maximum(0,-Z-.06)*0))*(Y>-.035)*(Z<-.0)
    li=np.minimum(lin,tong); reg=np.where(li<d-.0005,'BOOTX',reg); d=np.minimum(d,li)
    # sole and lugs
    so=rbox(P,(0,-.0745,-.048),(.043,.0105,.122),.008); lg=rbox(P,(0,-.0745,-.0485),(.0345,.0105,.1465),.006); so=np.minimum(so,lg); reg=np.where(so<d,'SOLE',reg); d=np.minimum(d,so); gr=np.abs(Y+.0655)<.0012
    # pivot at the ankle
    for q in (-1,1): pv=np.maximum(np.sqrt((Y-.004)**2+(Z-.012)**2)-.0105,np.abs(X-q*.0545)-.0035); reg=np.where(pv<d,'METAL',reg); d=np.minimum(d,pv)
    # buckles: a strap across the front and a lever on the outside, twice on the foot and twice on the shin
    def band(base,c,w,h,side): return np.maximum(np.maximum(np.abs(base-h*.5)-h*.5,np.abs(c)-w),side)
    for c,(cx,cy,cz),tl in (((Z+.100)*.96+(Y+.02)*.30,(.030,-.0085,-.101),.55),((Z+.055)*.90+(Y-.0)*.42,(.036,.0165,-.060),.62)):
        b=band(low,c,.0065,.0042,-.030-Y); reg=np.where(b<d,'BOOTX',reg); d=np.minimum(d,b); q=[(X-cx),(Y-cy),(Z-cz)]; co,si=np.cos(tl),np.sin(tl); p=(q[0]*co-q[1]*si,q[0]*si+q[1]*co,q[2]); lv=rbox(p,(0,0,0),(.0165,.0038,.0072),.0024); lv=np.minimum(lv,rbox(p,(-.017,-.0008,0),(.0055,.0030,.0092),.002)); reg=np.where(lv<d,'METAL',reg); d=np.minimum(d,lv)
    for c0 in (.078,):
        b=band(cuff,t-c0,.0072,.0042,-.012-u); reg=np.where(b<d,'BOOTX',reg); d=np.minimum(d,b); an=np.arctan2(v,u); rr=.0555+.036*c0-.0028; q=(an-.62)*rr; p=(q,a-rr-.0062,t-c0); lv=rbox(p,(0,0,0),(.021,.0036,.0080),.0024); lv=np.minimum(lv,rbox(p,(-.024,-.0008,0),(.006,.0030,.0102),.002)); reg=np.where(lv<d,'METAL',reg); d=np.minimum(d,lv)
    ps=band(cuff,t-.130,.0165,.0034,-9+0*u); reg=np.where(ps<d,'STRAPB',reg); d=np.minimum(d,ps)
    return d*.8,reg
def soft(P,s):  # a snowboard boot: padded, laced, with a thick rubber sole
    X,Y,Z=P; full=np.broadcast(X,Y,Z).shape; reg=np.full(full,'BOOT',dtype='<U6'); s=np.asarray(s); t=X*s[0]+Y*s[1]+Z*s[2]; fr=unit(np.cross([1.,0,0],s)); fr=fr if fr[2]<0 else -fr; rt=np.cross(s,fr); u=X*fr[0]+Y*fr[1]+Z*fr[2]; v=X*rt[0]+Y*rt[1]+Z*rt[2]
    w=.0025*crease((Y*1.0+.4*Z)*46,X*9,Z*9)
    toe=ell(P,(0,-.040,-.112),(.052,.046,.084)); toe=smax(toe,-.066-Y,.004); ins=cone(P,(0,-.036,-.100),(0,.030,-.022),.043,.057); heel=cone(P,(0,-.040,.044),(0,.030,.024),.045,.055); low=smin(smin(smin(toe,ins,.035),heel,.04),rbox(P,(0,-.040,-.015),(.045,.034,.080),.025),.02)
    a=np.sqrt(v**2+((u+.004)/1.12)**2); sh=np.maximum(a-(.0590+.030*np.clip(t,0,.25)),np.maximum(t-.205-.012*ss(.0,-.05,u),-.02-t)); sh=smax(sh,t-.205-.012*ss(.0,-.05,u),.012); d=smin(low,sh,.03)-w*.8; lin=np.maximum(a-(.0500+.030*np.clip(t,0,.25)),np.maximum(t-.222,-t)); li=lin<d; reg=np.where(li,'BOOTX',reg); d=np.minimum(d,lin)
    cap=(Z<-.140+.35*np.maximum(0,Y+.02))&(Y<.02); reg=np.where(cap,'BOOTX',reg); d=d-.0014*ss(.003,-.001,Z+.140-.35*np.maximum(0,Y+.02))*(Y<.02)
    hc=(Z>.030-.3*(Y+.04))&(Y<.015); reg=np.where(hc,'BOOTX',reg)
    # laces, zigzag down the front between two facings
    f=(u>.0)&(np.abs(v)<.040)&(Z<-.0); q=np.where(t>.02,t,t); al=np.where(Z<-.055,(-.055-Z)*-1.0,t); fc=np.abs(np.abs(v)-.030)-.0055; d=np.where((Z<.0)&(u>-.01)&(fc<0)&(Y>-.012),d-.0016,d); l=np.abs(np.abs(((al*28+np.abs(v)*0+v*13)%1.)-.5)-.0)*.034-.0026; l2=np.abs((((al*28-v*13)%1.)-.5))*.034-.0026; la=(np.minimum(l,l2)<0)&(np.abs(v)<.0285)&(Y>-.006)&(Z<.0)&(u>.0); d=np.where(la,d-.0026,d); reg=np.where(la,'METAL',reg); tn=(np.abs(v)<.0245)&~la&(Y>-.006)&(Z<.0)&(u>.0); reg=np.where(tn,'BOOTX',reg)
    so=rbox(P,(0,-.0735,-.044),(.0465,.0125,.1440),.011); o=np.sqrt((X/.0480)**2+((np.maximum(np.abs(Z+.044)-.098,0))/.0480)**2); so=np.maximum(so,(o-1)*.046); so=so+.0014*(np.sin(Z*260)>.55)*(Y<-.068); reg=np.where(so<d,'SOLE',reg); d=np.minimum(d,so); return d*.75,reg
COL={'BOOT':(.88,.90,.92),'BOOTC':(.86,.88,.90),'BOOTX':(.16,.15,.14),'SOLE':(.09,.09,.09),'METAL':(.75,.75,.72),'STRAPB':(.08,.08,.09)}
if __name__=='__main__':
    D=json.load(open('ride.json'))['ride']; J=np.array(D['J']); k=1; A=J[7+k]+[0,.09,.015]; s=unit(J[5+k]-A); print(s); V,F,R=make(lambda P:boot(P,s),(-.075,-.09,-.21),(.075,.27,.13),.0021,1); print(len(F)); c=np.array([COL[q] for q in R])
    rowpic('/tmp/b.jpg',[shot([(V,F,c)],y,w=420,h=520,ao=8,c=(0,.07,-.04),dist=1.6,fov=18,pitch=p) for y,p in ((0,.2),(.8,.2),(1.57,.12),(2.5,.3),(3.14,.4))])
