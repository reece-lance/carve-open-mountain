// The skier as a signed distance field: how far is this point from the surface, and what is it made of?
// Rest pose as in skier.js: arms and legs straight down, facing -z, metres.
#include <math.h>
#include <string.h>
#include <stdint.h>
#include <stdlib.h>
typedef struct{float x,y,z;}V; typedef float F;
enum{SKIN,TOP,LOW,TRIM,LEG,LEGX,BOOT,BOOTX,METAL,GLOVE,GLOVEX,HAT,HATX,FRAME,LENS,STRAP,BAG,BAGX,BAGO,HAIR,NECK,ZIP,LIP,SOLE,KNIT,POM};
static inline V v(F a,F b,F c){return(V){a,b,c};} static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);} static inline F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline F len(V a){return sqrtf(dot(a,a));} static inline F len2(F a,F b){return sqrtf(a*a+b*b);}
static inline F cl(F a,F l,F h){return a<l?l:a>h?h:a;} static inline F mx(F a,F b){return a>b?a:b;} static inline F mn(F a,F b){return a<b?a:b;} static inline F mix(F a,F b,F t){return a+(b-a)*t;}
static inline F ss(F a,F b,F x){F t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);} static inline F smin(F a,F b,F k){F h=mx(k-fabsf(a-b),0)/k;return mn(a,b)-h*h*k*.25f;} static inline F smax(F a,F b,F k){return -smin(-a,-b,k);}
static inline F gs(F x,F w){x/=w;return expf(-x*x);}
static F h3(int x,int y,int z){uint32_t h=(uint32_t)x*374761393u^(uint32_t)y*668265263u^(uint32_t)z*2147483647u;h=(h^(h>>13))*1274126177u;h^=h>>16;return(h&0xffffff)/8388607.5f-1;}
static F no(F x,F y,F z){int i=floorf(x),j=floorf(y),k=floorf(z);F u=x-i,w=y-j,t=z-k;u=u*u*(3-2*u);w=w*w*(3-2*w);t=t*t*(3-2*t);F r[2];for(int c=0;c<2;c++)r[c]=mix(mix(h3(i,j,k+c),h3(i+1,j,k+c),u),mix(h3(i,j+1,k+c),h3(i+1,j+1,k+c),u),w);return mix(r[0],r[1],t);}
static inline F ridge(F n){n=1-fabsf(n)*1.7f;return n>0?n*n*(3-2*n):0;} // cloth folds: rounded crests between soft valleys
static F ell(V p,V c,V r){p=sub(p,c);V a=v(p.x/r.x,p.y/r.y,p.z/r.z),b=v(a.x/r.x,a.y/r.y,a.z/r.z);F k0=len(a),k1=len(b);return k1<1e-6f?-mn(r.x,mn(r.y,r.z)):k0*(k0-1)/k1;}
static F rbox(V p,V c,V h,F r){p=sub(p,c);V q=v(fabsf(p.x)-h.x+r,fabsf(p.y)-h.y+r,fabsf(p.z)-h.z+r);V m=v(mx(q.x,0),mx(q.y,0),mx(q.z,0));return len(m)+mn(mx(q.x,mx(q.y,q.z)),0)-r;}
static F cone(V p,V a,V b,F r1,F r2){V ba=sub(b,a),pa=sub(p,a);F t=cl(dot(pa,ba)/dot(ba,ba),0,1);t=t;V q=v(pa.x-ba.x*t,pa.y-ba.y*t,pa.z-ba.z*t);return len(q)-mix(r1,r2,t);}
static F seg(V p,V a,V b){return cone(p,a,b,0,0);}
static F prof(const F*P,int n,F y,int c){int i=0;while(i<n-2&&y>P[(i+1)*4])i++;const F*a=P+i*4,*b=a+4,*z=i?a-4:a,*w=i<n-2?b+4:b;F t=cl((y-a[0])/(b[0]-a[0]),0,1);F m0=(b[c]-z[c])/mx(b[0]-z[0],1e-4f)*(b[0]-a[0]),m1=(w[c]-a[c])/mx(w[0]-a[0],1e-4f)*(b[0]-a[0]);F t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*a[c]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[c]+(t3-t2)*m1;}
static F tube(V p,const F*P,int n){F rx=prof(P,n,p.y,1),rz=prof(P,n,p.y,2),cz=prof(P,n,p.y,3);F a=p.x/rx,b=(p.z-cz)/rz,k0=sqrtf(a*a+b*b),k1=sqrtf(a*a/(rx*rx)+b*b/(rz*rz));return k1<1e-5f?-mn(rx,rz):k0*(k0-1)/k1;}
static const F JK[]={.74,.196,.15,.014,.80,.202,.155,.012,.88,.196,.150,.008,.98,.182,.138,.002,1.08,.180,.134,-.002,1.2,.192,.142,-.006,1.32,.202,.148,-.006,1.41,.196,.142,0,1.47,.158,.122,.006,1.515,.108,.1,.008,1.55,.088,.088,.004,1.62,.086,.086,0};
static F torso(V p){F ax=fabsf(p.x);F d=smax(tube(p,JK,12),p.y-1.555f,.012f);return smin(d,cone(v(ax,p.y,p.z),v(.05f,1.475f,.012f),v(.178f,1.418f,.004f),.052f,.062f),.05f);}
static F arms(V p){F ax=fabsf(p.x);V q=v(ax,p.y,p.z);F d=cone(q,v(.15f,1.415f,.004f),v(.214f,1.365f,0),.066f,.068f);d=smin(d,cone(q,v(.216f,1.375f,0),v(.222f,1.16f,.004f),.067f,.059f),.03f);d=smin(d,cone(q,v(.222f,1.16f,.004f),v(.221f,.925f,0),.06f,.05f),.03f);return smax(d,.897f-p.y,.008f);}
static F cap(V p){F ax=fabsf(p.x);V q=v(ax,p.y,p.z);return smin(cone(q,v(.15f,1.415f,.004f),v(.2f,1.372f,.001f),.066f,.066f),cone(q,v(.2f,1.372f,.001f),v(.204f,1.33f,.001f),.066f,.058f),.02f);}
static F jacket(V p,int*rg,int isarm){
  F ax=fabsf(p.x),t=torso(p),hem=.852f-.022f*ss(-.05f,.12f,p.z);t=smax(t,hem-p.y,.016f);
  F a=isarm?arms(p):cap(p),d=isarm?a:smin(t,a,.05f);if(isarm)t=9;
  // hood lying on the shoulders
  F hd=ell(p,v(0,1.485f,.105f),v(.122f,.07f,.062f));hd=smax(hd,-ell(p,v(0,1.55f,.085f),v(.085f,.045f,.05f)),.02f);if(isarm)hd=9;hd+=.004f*sinf(p.y*95+fabsf(p.x)*40)*ss(1.42f,1.47f,p.y);d=smin(d,hd,.022f);
  // stand-up collar
  F col=fabsf(tube(p,JK,12)+.001f)-.0085f;col=mx(col,1.5f-p.y);if(isarm)col=9;col=smax(col,p.y-(1.592f+.012f*p.z/.09f),.01f);d=smin(d,col,.012f);
  F arm=isarm;
  // folds: broad ones pulling from the armpits and round the waist, tighter ones at the elbow and wrist
  F w=no(p.x*7,p.y*6,p.z*7+3),n1=no(p.x*9+w*.8f+(p.x>0?4:0),p.y*17+ax*22+w,p.z*8),n2=no(p.x*17+2,p.y*30-ax*26+w*1.6f,p.z*15);
  F low=ss(1.2f,.95f,p.y),pit=gs(ax-.17f,.06f)*gs(p.y-1.3f,.11f);
  F ft=ridge(n1)*(.0035f+.0065f*low+.006f*pit)+ridge(n2)*(.0015f+.0025f*low);ft+=.0055f*ridge(sinf(p.y*52+p.z*12+w*2.2f)*.9f)*gs(p.y-1.06f,.075f);
  F el=gs(p.y-1.165f,.075f),wr=gs(p.y-.965f,.05f),an=atan2f(p.z,ax-.222f);F fa=ridge(no(an*1.3f+(p.x>0?7:2),p.y*32+sinf(an)*1.4f+w,1))*(.002f+.0085f*el+.006f*wr)+.0045f*el*sinf(p.y*165+an*1.3f+w*3)+ridge(no(an*1.1f+5,p.y*15,p.x>0?3:9))*.0045f;
  d-=mix(ft,fa,arm)-.004f;
  // zip, storm flap, pockets, cuffs, shoulder seams: grooves and ridges a few millimetres deep
  int r=arm>.5f?TOP:(p.y>1.205f?TOP:LOW);if(p.y>1.19f&&p.y<1.215f&&arm<.5f)r=TRIM;
  if(p.z<0&&arm<.5f){F f=ss(.021f,.017f,ax);d-=.0035f*f;d+=.0035f*gs(ax,.0035f);if(ax<.0042f)r=ZIP;}
  if(p.z<0&&p.y<1.12f){F q=seg(v(ax,p.y,0),v(.118f,.93f,0),v(.095f,1.06f,0));if(p.z<0){d+=.004f*gs(q,.004f);d-=.003f*gs(q-.012f,.006f);if(q<.0038f)r=ZIP;}}
  if(p.z<0){F q=seg(v(p.x,p.y,0),v(-.105f,1.28f,0),v(-.105f,1.40f,0));d+=.0035f*gs(q,.0035f);if(q<.0034f&&arm<.5f)r=TRIM;}
  if(arm<.5f&&fabsf(p.y-hem-.016f)<.0028f)d+=.0025f; F yoke=1.415f-.05f*ss(0,.12f,p.z)-ax*.12f; if(arm<.6f)d+=.0028f*gs(p.y-yoke,.0035f);
  if(arm>.5f){F cf=ss(.945f,.94f,p.y);d-=.0035f*cf;if(p.y<.942f)r=LOW;F tab=rbox(v(ax,p.y,p.z),v(.25f,.923f,-.03f),v(.03f,.011f,.03f),.004f);if(tab<.012f&&p.y<.936f&&p.y>.91f){d-=.003f;r=TRIM;}
    if(p.x<0&&p.y>1.24f&&p.y<1.32f&&p.x<-.25f&&fabsf(p.z)<.028f){F b=rbox(p,v(-.29f,1.28f,0),v(.05f,.034f,.024f),.006f);if(b<0){d-=.002f;r=TRIM;}}}
  if(hd<t+.004f&&hd<a&&p.y>1.44f)r=p.y>1.53f?TRIM:TOP; if(p.y>1.535f&&!isarm)r=TOP; if(p.y>1.582f)r=LOW; *rg=r;return d*.8f;}
static F trousers(V p,int*rg){
  F ax=fabsf(p.x);V q=v(ax,p.y,p.z);F d=ell(p,v(0,.955f,.012f),v(.168f,.12f,.132f));F l=cone(q,v(.093f,.9f,.004f),v(.108f,.52f,-.012f),.107f,.081f);l=smin(l,cone(q,v(.108f,.52f,-.012f),v(.11f,.2f,.012f),.081f,.088f),.05f);d=smin(d,l,.035f);
  d=smin(d,ell(q,v(.075f,.9f,.068f),v(.085f,.09f,.075f)),.05f); d=smax(d,.158f-p.y,.012f);d=smax(d,p.y-1.02f,.02f);d=smax(d,.0045f*ss(.84f,.78f,p.y)-ax-.02f*ss(.78f,.84f,p.y),.012f);
  F an=atan2f(p.z+.005f,ax-.108f),w=no(p.x*8+9,p.y*7,p.z*8),sd=p.x>0?6:1;
  F kn=gs(p.y-.5f,.085f)*ss(-.06f,.05f,p.z),fr=gs(p.y-.52f,.07f)*ss(.02f,-.06f,p.z),st=gs(p.y-.255f,.07f),cr=gs(p.y-.88f,.07f)*ss(.12f,.02f,ax);
  F f=ridge(no(an*1.2f+sd,p.y*26+sinf(an+sd)*1.6f+w,2))*(.002f+.012f*st+.009f*kn)+.0055f*st*sinf(p.y*118+an*1.5f+w*3)+.005f*kn*sinf(p.y*130+an)+ridge(no(an*1.5f+sd,p.y*9+an*.9f+w,7))*(.0065f-.002f*fr)+ridge(no(p.x*22,p.y*20+ax*34,p.z*14))*.007f*cr;
  d-=f-.004f; int r=LEG;
  F kp=gs(len2(ax-.108f,(p.y-.51f)*.7f),.055f)*ss(.0f,-.05f,p.z);d-=.004f*kp; // shaped knee
  // side vent, cargo pocket with a flap, taped cuff
  if(ax>.15f){F vz=fabsf(p.z-.0f);if(p.y>.28f&&p.y<.86f){d+=.0038f*gs(vz,.0038f);d-=.0025f*gs(vz-.011f,.005f);if(vz<.0035f)r=LEGX;}}
  {F b=rbox(q,v(.178f,.68f,-.052f),v(.05f,.075f,.045f),.012f);F fl=rbox(q,v(.18f,.735f,-.052f),v(.052f,.022f,.05f),.01f);F pk=d-.009f;if(ax>.13f){if(b<.004f)d=mn(d,smax(pk,b,.006f));if(fl<.004f){F z=smax(d-.005f,fl,.005f);if(z<d){d=z;}}if(b<.01f&&fabsf(b)<.0022f)d+=.0015f;}}
  if(p.y<.192f){d-=.0015f;}if(fabsf(p.y-.193f)<.0025f)d+=.002f; *rg=r;return d*.8f;}
static F boot(V p,int*rg){
  F ax=fabsf(p.x)-.11f,s=p.x<0?-1:1;V q=v(ax,p.y,p.z);F sh=rbox(q,v(0,.064f,-.04f),v(.049f,.048f,.158f),.04f);sh=smax(sh,(p.y-.115f)+(-.02f-p.z)*.28f,.02f);
  F hl=cone(q,v(0,.09f,.045f),v(0,.09f,.02f),.052f,.056f);sh=smin(sh,hl,.03f);F cf=cone(q,v(0,.115f,.018f),v(0,.285f,-.006f),.06f,.071f);cf=smax(cf,p.y-.262f,.01f);F d=smin(sh,cf,.012f);
  F ov=cone(q,v(0,.12f,.018f),v(0,.285f,-.006f),.064f,.075f);ov=smax(ov,smax(p.y-.25f,(.105f-p.y)+(p.z>-.02f?0:(-.02f-p.z)*.5f),.006f),.006f);int r=BOOT;if(ov<d){d=ov;r=BOOTX;}d=smin(d,ov,.003f);
  F lg=rbox(q,v(0,.022f,-.04f),v(.034f,.02f,.176f),.008f),sl=rbox(q,v(0,.026f,-.04f),v(.05f,.022f,.155f),.01f);sl=mn(sl,lg);if(sl<d){r=SOLE;}d=smin(d,sl,.004f);
  F bk=9;for(int i=0;i<2;i++){V c=i==0?v(-.012f,.092f,-.118f):i==1?v(-.01f,.112f,-.075f):i==2?v(-.004f,.165f,-.052f):v(-.004f,.215f,-.06f);F yy=i<2?.35f:.05f;V e=sub(q,c);F ry=e.y*cosf(yy)-e.z*sinf(yy),rz=e.y*sinf(yy)+e.z*cosf(yy);F b=rbox(v(e.x,ry,rz),v(0,0,0),v(.053f,.0085f,.012f),.004f);F lv=rbox(v(e.x,ry,rz),v(.038f,.001f,-.004f),v(.022f,.0065f,.013f),.003f);bk=mn(bk,mn(b,lv));}if(bk<d){d=bk;r=METAL;}
  *rg=r;return d*.85f;}
static F glove(V p,int*rg){ // a fist round a grip that runs straight down at z = -.05
  F ax=fabsf(p.x);V q=v(ax-.22f,p.y,p.z+.05f);F d=rbox(q,v(-.004f,-.0f+.857f,.041f),v(.026f,.044f,.026f),.022f);d=smin(d,cone(q,v(0,.9f,.05f),v(.001f,.868f,.045f),.036f,.036f),.03f);
  for(int i=0;i<4;i++){F y=.891f-i*.0225f,r=i==3?.0108f:.0125f,k=i==3?.92f:1;V a=v(.029f,y,.034f),b=v(.033f,y-.001f,.002f),c=v(.018f,y-.001f,-.027f*k),e=v(-.012f,y,-.026f*k),f=v(-.02f,y,-.006f);F g=mn(mn(cone(q,a,b,r*1.1f,r),cone(q,b,c,r,r)),mn(cone(q,c,e,r,r*.95f),cone(q,e,f,r*.95f,r*.8f)));d=smin(d,g,.006f);}
  F th=mn(cone(q,v(-.026f,.868f,.035f),v(-.036f,.9f,.008f),.0165f,.0145f),cone(q,v(-.036f,.9f,.008f),v(-.012f,.907f,-.022f),.0145f,.0125f));d=smin(d,th,.008f);
  int r=GLOVE;F kn=rbox(q,v(.032f,.857f,.03f),v(.012f,.04f,.018f),.008f);if(kn<d+.002f&&q.x>.02f){d=smin(d,kn+.001f,.004f);r=GLOVEX;}
  F cf=cone(q,v(0,.9f,.05f),v(0,.932f,.05f),.043f,.049f);cf=smax(cf,p.y-.93f,.006f);if(cf<d)r=GLOVE;d=smin(d,cf,.008f);if(fabsf(p.y-.905f)<.006f&&q.z>.005f){d-=.0025f;r=GLOVEX;}
  d-=.0012f*no(p.x*70,p.y*70,p.z*70);*rg=r;return d*.85f;}
static F face(V p,int*rg){F ax=fabsf(p.x);V q=v(ax,p.y,p.z);F d=ell(p,v(0,1.735f,-.002f),v(.078f,.1f,.095f));d=smin(d,ell(p,v(0,1.665f,-.03f),v(.056f,.055f,.062f)),.04f);d=smin(d,ell(p,v(0,1.638f,-.07f),v(.022f,.018f,.018f)),.03f);
  F ns=cone(p,v(0,1.742f,-.088f),v(0,1.704f,-.112f),.0085f,.0125f);d=smin(d,ns,.014f);d=smin(d,ell(q,v(.0105f,1.7f,-.1f),v(.0085f,.007f,.01f)),.008f);d=smin(d,ell(q,v(.04f,1.705f,-.066f),v(.026f,.022f,.024f)),.025f);
  F lu=ell(p,v(0,1.6755f,-.0925f),v(.021f,.0052f,.008f)),ll=ell(p,v(0,1.6675f,-.091f),v(.018f,.006f,.008f));F li=mn(lu,ll);int r=SKIN;if(li<d+.0012f)r=LIP;d=smin(d,li,.006f);d+=.002f*gs(p.y-1.6718f,.0014f)*ss(.024f,.018f,ax)*(p.z<-.07f);
  F nk=cone(p,v(0,1.5f,.012f),v(0,1.67f,.004f),.058f,.056f);d=smin(d,nk,.03f);*rg=r;return d*.85f;}
static F gaiter(V p,int*rg){F r=mix(.079f,.067f,ss(1.55f,1.63f,p.y));F d=len2(p.x*1.04f,p.z-.0f+.004f-.012f*ss(1.6f,1.64f,p.y))-r;F w=no(p.x*20,p.y*20,p.z*20);d-=.0055f*ridge(no(atan2f(p.z,p.x)*1.6f,p.y*42+w*1.5f,4))+.002f*sinf(p.y*190+w*4);F fr=1.635f+.012f*ss(.02f,-.08f,p.z);d=smax(d,p.y-fr,.012f);d=smax(d,1.5f-p.y,.01f);*rg=NECK;return d*.8f;}
static F upper(V p,int*rg){int r,b;F d=jacket(p,&b,0),e;if(p.y>1.42f){e=face(p,&r);if(e<d){d=e;b=r;}e=gaiter(p,&r);if(e<d){d=e;b=r;}}*rg=b;return d;}
static F sleeves(V p,int*rg){int r,b;F d=jacket(p,&b,1);if(p.y<1.05f){F e=glove(p,&r);if(e<d){d=e;b=r;}}*rg=b;return d;}
static F lower(V p,int*rg){int r,b;F d=trousers(p,&b);if(p.y<.4f){F e=boot(p,&r);if(e<d){d=e;b=r;}}*rg=b;return d;}
// ---- worn on the head
static const V HC={0,1.757f,.012f};
static F shell(V p){F d=ell(p,HC,v(.127f,.125f,.148f));return smin(d,ell(p,v(0,1.735f,.05f),v(.124f,.12f,.112f)),.03f);}
static F helmet(V p,int*rg){
  F ax=fabsf(p.x),d=shell(p);V q=v(ax,p.y,p.z);int r=HAT;
  F cut=(1.795f-p.y)*.93f+(p.z+.098f)*.35f; F fc=smax(p.z+.052f-.55f*(p.y-1.70f),p.y-1.792f,.02f); // the opening for the face
  d=smax(d,-smax(fc,-2.f,.01f),.012f);(void)cut;F ln=1.672f+.055f*ss(.03f,-.1f,p.z)-.0f*ax;d=smax(d,ln-p.y,.012f);
  F ear=ell(q,v(.112f,1.712f,-.012f),v(.026f,.05f,.05f));if(ear<d&&p.y<1.752f)r=HATX;d=smin(d,ear,.006f);
  for(int i=0;i<3;i++){F xx=i*.036f;V a=v(xx,1.88f-i*.006f,-.045f+i*.012f),b=v(xx,1.88f-i*.006f,.055f-i*.01f);F g=seg(v(ax,0,p.z),v(a.x,0,a.z),v(b.x,0,b.z));if(p.y>1.8f){d+=.009f*ss(.0105f,.0065f,g);if(g<.0085f)r=ZIP;}}
  {F g=fabsf(ax-.074f-.02f*ss(.0f,-.12f,p.z));if(p.y>1.77f){d-=.0035f*ss(.012f,.0f,g);}}for(int i=0;i<2;i++){F g=seg(v(ax,p.y,0),v(.028f,1.80f-i*.03f,0),v(.07f,1.795f-i*.03f,0));if(p.z>.1f){d+=.008f*ss(.0095f,.006f,g);if(g<.008f)r=ZIP;}}
  F br=ell(p,v(0,1.805f,-.105f),v(.1f,.012f,.052f));br=smax(br,-(p.z+.175f),.01f);if(br<d)r=HATX;d=smin(d,br,.006f);
  if(fabsf(p.y-1.757f)<.0022f&&p.z>-.03f)d+=.0016f; *rg=r;return d*.85f;}
static F goggles(V p,int*rg){
  F ax=fabsf(p.x);V q=v(ax,p.y,p.z);F o=ell(p,v(0,1.742f,-.012f),v(.112f,.1f,.142f));F yb=1.7f+.012f*ss(.05f,.0f,ax)*1.f,yt=1.788f;F b=smax(yb-p.y,p.y-yt,.02f);b=smax(b,ax-.098f,.03f);F d=smax(smax(o,b,.012f),p.z+.045f,.01f);d=smax(d,-(o+.03f),.004f);int r=FRAME;
  F in=smax(smax(yb+.0115f-p.y,p.y-yt+.0115f,.018f),ax-.086f,.03f);if(in<0&&p.z<-.05f){d-=.0035f*ss(.0f,-.004f,in);r=LENS;}
  F st=shell(p)-.0055f;F bw=fabsf(p.y-(1.747f+.012f*ss(-.05f,.12f,p.z)))-.0195f;F s=smax(smax(st,bw,.004f),-(p.z+.078f),.006f);s=smax(s,-(st+.012f),.003f);if(s<d){d=s;r=STRAP;if(fabsf(bw+.0195f)<.0045f)r=TRIM;}F cl2=rbox(q,v(.118f,1.744f,-.062f),v(.009f,.018f,.02f),.004f);if(cl2<d){d=cl2;r=FRAME;}
  *rg=r;return d*.85f;}
static F beanie(V p,int*rg){F d=ell(p,v(0,1.757f,.008f),v(.119f,.13f,.137f));d=smax(d,1.745f+.03f*ss(.02f,-.1f,p.z)-.035f*ss(.02f,.11f,p.z)-p.y,.012f);F an=atan2f(p.z,p.x);d-=.0024f*cosf(an*44)*ss(1.885f,1.86f,p.y);int r=KNIT;F lo=1.745f+.03f*ss(.02f,-.1f,p.z)-.035f*ss(.02f,.11f,p.z);F c=ell(p,v(0,1.757f,.008f),v(.1245f,.135f,.1425f))-.0012f*cosf(an*44);c=smax(c,mx(lo-.002f-p.y,p.y-lo-.05f),.012f);if(c<d)r=TRIM;d=smin(d,c,.004f);F pm=len(sub(p,v(0,1.905f,.01f)))-.032f-.0045f*no(p.x*120,p.y*120,p.z*120);if(pm<d){d=pm;r=POM;}*rg=r;return d*.8f;}
static F hair(V p,int*rg){V a=v(0,1.675f,.125f),b=v(.012f,1.6f,.182f),c=v(.016f,1.5f,.205f),e=v(.004f,1.4f,.195f);F d=mn(cone(p,a,b,.026f,.032f),mn(cone(p,b,c,.032f,.029f),cone(p,c,e,.029f,.006f)));d-=.0035f*sinf(atan2f(p.z-.19f,p.x)*9+p.y*18)+.002f*sinf(atan2f(p.z-.19f,p.x)*21+p.y*30);F bn=cone(p,v(0,1.672f,.128f),v(.004f,1.652f,.143f),.03f,.03f);*rg=HAIR;if(bn<d){d=bn;*rg=ZIP;}return d*.75f;}
// ---- a touring pack, its straps following the jacket
static F pack(V p,int*rg){
  F ax=fabsf(p.x);V q=v(ax,p.y,p.z);F bulge=.018f*gs(p.y-1.2f,.17f);F d=rbox(p,v(0,1.265f,.212f+bulge*.5f),v(.128f,.225f,.074f+bulge*.5f),.05f);F w=no(p.x*12,p.y*10,p.z*12);d-=.004f*ridge(no(p.x*14+w,p.y*22,p.z*14))+.003f*ridge(no(p.x*8,p.y*9+ax*12,2));int r=BAG;if(p.y<1.075f)r=BAGX;
  F ld=rbox(p,v(0,1.475f,.2f),v(.122f,.042f,.082f),.034f);ld-=.003f*ridge(no(p.x*16,p.y*20,p.z*14+5));if(ld<d)r=p.y<1.452f?BAGX:BAG;d=smin(d,ld,.006f);
  F pk=rbox(p,v(0,1.2f,.3f+bulge),v(.088f,.105f,.032f),.028f);pk-=.003f*ridge(no(p.x*20,p.y*18,8));if(pk<d)r=BAG;d=smin(d,pk,.006f);{F g=seg(v(p.x,p.y,0),v(-.07f,1.275f,0),v(.07f,1.275f,0));if(p.z>.3f){d+=.004f*gs(g,.004f);if(g<.0042f)r=ZIP;}}
  for(int i=0;i<3;i++){F yy=1.15f+i*.115f;F s=rbox(q,v(.128f,yy,.2f),v(.012f,.009f,.075f),.003f);if(s<d){d=s;r=BAGX;}F bc=rbox(q,v(.136f,yy,.165f+i*.02f),v(.008f,.013f,.014f),.003f);if(bc<d){d=bc;r=ZIP;}}
  {F s=rbox(q,v(.045f,1.41f,.29f),v(.008f,.085f,.012f),.003f);if(s<d){d=s;r=BAGX;}} // webbing on the back
  // straps: the jacket's own surface pushed out a centimetre and cut to a band
  F jk=smin(torso(p),arms(p),.05f);F th=smax(jk-.0205f,-(jk-.006f),.003f);F band=fabsf(ax-(.108f+.022f*ss(1.28f,1.1f,p.y)*(p.z<0)))-mix(.0265f,.013f,ss(1.24f,1.14f,p.y));F st=smax(th,band,.006f);st=smax(st,1.085f-p.y,.01f);st=smax(st,p.z-.15f,.01f);if(st<d){d=st;r=BAGX;if(fabsf(band+.0265f)<.0035f&&p.y>1.24f)r=BAGO;}
  F sm=smax(smax(jk-.017f,-(jk-.006f),.003f),smax(fabsf(p.y-1.345f)-.0085f,mx(ax-.1f,p.z),.004f),.004f);if(sm<d){d=sm;r=BAGX;if(ax<.018f)r=ZIP;}if(ax<.02f&&p.z<0&&fabsf(p.y-1.345f)<.013f){F b=smax(jk-.022f,smax(ax-.018f,fabsf(p.y-1.345f)-.012f,.004f),.004f);if(b<d){d=b;r=ZIP;}}
  F tr=torso(p);F hb=smax(smax(tr-.022f,-(tr-.006f),.003f),fabsf(p.y-1.045f+.02f*ss(.05f,-.1f,p.z))-mix(.013f,.03f,ss(-.09f,.03f,p.z)),.006f);if(hb<d){d=hb;r=BAGX;}{F b=smax(tr-.027f,smax(ax-.024f,fabsf(p.y-1.025f)-.017f,.004f),.004f);if(p.z<0&&b<d){d=b;r=ZIP;}}
  // shovel shaft and grip, and a rolled rope
  F sf=mn(cone(p,v(.082f,1.12f,.312f),v(.074f,1.6f,.268f),.0125f,.0125f),cone(p,v(.036f,1.606f,.268f),v(.112f,1.606f,.268f),.0135f,.0135f));if(sf<d){d=sf;r=p.y>1.588f?ZIP:BAGO;}
  *rg=r;return d*.8f;}
typedef F(*Fn)(V,int*);static Fn PART[]={upper,sleeves,lower,helmet,goggles,beanie,hair,pack};
#define NP 8
F side(F x,F y,F z){V p=v(x,y,z);return torso(p)-arms(p);}
F at(int part,F x,F y,F z,int*rg){return PART[part](v(x,y,z),rg);}
void grid(int part,F x0,F y0,F z0,F s,int nx,int ny,int nz,float*out){
#pragma omp parallel for schedule(dynamic,2)
  for(int i=0;i<nx;i++)for(int j=0;j<ny;j++)for(int k=0;k<nz;k++){int r;out[((size_t)i*ny+j)*nz+k]=PART[part](v(x0+i*s,y0+j*s,z0+k*s),&r);}}
static V grad(int part,V p,F e){int r;F a=PART[part](v(p.x+e,p.y-e,p.z-e),&r),b=PART[part](v(p.x-e,p.y-e,p.z+e),&r),c=PART[part](v(p.x-e,p.y+e,p.z-e),&r),d=PART[part](v(p.x+e,p.y+e,p.z+e),&r);V g=v(a-b-c+d,-a-b+c+d,-a+b-c+d);F l=len(g);l=l>1e-9f?l:1;return v(g.x/l,g.y/l,g.z/l);}
// for each point near the low model: slide onto the true surface along n, and read its slope, material and how open it is to the sky
void bake(int part,int n,const float*P,const float*Nn,float*No,uint8_t*R,float*A,float reach){
#pragma omp parallel for schedule(dynamic,256)
  for(int i=0;i<n;i++){V p=v(P[i*3],P[i*3+1],P[i*3+2]),m=v(Nn[i*3],Nn[i*3+1],Nn[i*3+2]);int r=0;F t=reach,best=1e9,bt=0;V o=v(p.x+m.x*reach,p.y+m.y*reach,p.z+m.z*reach);F s=0;int hit=0;for(int k=0;k<40&&s<reach*2.2f;k++){V q=v(o.x-m.x*s,o.y-m.y*s,o.z-m.z*s);F d=PART[part](q,&r);if(fabsf(d)<best){best=fabsf(d);bt=s;}if(d<.0003f){hit=1;bt=s;break;}s+=mx(d*.8f,.0003f);}(void)t;(void)hit;V q=v(o.x-m.x*bt,o.y-m.y*bt,o.z-m.z*bt);PART[part](q,&r);R[i]=r;V g=grad(part,q,.0009f);if(dot(g,m)<.05f)g=m;No[i*3]=g.x;No[i*3+1]=g.y;No[i*3+2]=g.z;
    F oc=0;static const F ST[4]={.008f,.02f,.045f,.08f};for(int k=0;k<4;k++){int rr;V c=v(q.x+g.x*ST[k],q.y+g.y*ST[k],q.z+g.z*ST[k]);F d=PART[part](c,&rr);oc+=mx(0,ST[k]*.8f-d)/(ST[k]*.8f)*(k<2?.3f:.2f);}A[i]=cl(1-oc,0,1);}}
// a quick look: walk rays through the chosen parts
void look(int mask,F yaw,F pitch,F cx,F cy,F cz,F span,int w,int h,const float*pal,uint8_t*out){
  F cyw=cosf(yaw),syw=sinf(yaw),cp=cosf(pitch),sp=sinf(pitch);V f=v(-syw*cp,-sp,-cyw*cp),rt=v(cyw,0,-syw),up=v(-syw*sp,cp,-cyw*sp);
#pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<h;j++)for(int i=0;i<w;i++){F a=((i+.5f)/w-.5f)*span*w/h,b=(.5f-(j+.5f)/h)*span;V o=v(cx+rt.x*a+up.x*b-f.x*1.2f,cy+rt.y*a+up.y*b-f.y*1.2f,cz+rt.z*a+up.z*b-f.z*1.2f);F s=0;int R=-1,pt=0;for(int k=0;k<140&&s<2.6f;k++){V q=v(o.x+f.x*s,o.y+f.y*s,o.z+f.z*s);F m=9;int mr=0,mp=0;for(int c=0;c<NP;c++)if(mask>>c&1){int r;F d=PART[c](q,&r);if(d<m){m=d;mr=r;mp=c;}}if(m<.0005f){R=mr;pt=mp;break;}s+=mx(m*.85f,.0004f);}
    uint8_t*O=out+(j*w+i)*3;if(R<0){F t=(F)j/h;O[0]=205-20*t;O[1]=215-20*t;O[2]=228-14*t;continue;}V q=v(o.x+f.x*s,o.y+f.y*s,o.z+f.z*s),g=grad(pt,q,.0008f);V L=v(-.45f,.62f,-.64f);if(syw*0==0){V l2=v(rt.x*-.5f+up.x*.62f-f.x*.6f,rt.y*-.5f+up.y*.62f-f.y*.6f,rt.z*-.5f+up.z*.62f-f.z*.6f);F ll=len(l2);L=v(l2.x/ll,l2.y/ll,l2.z/ll);}F df=mx(dot(g,L),0),hm=.5f+.5f*g.y,oc=1;for(int k=1;k<5;k++){F st=.014f*k*k*.6f;V c=v(q.x+g.x*st,q.y+g.y*st,q.z+g.z*st);F m=9;for(int e=0;e<NP;e++)if(mask>>e&1){int r;m=mn(m,PART[e](c,&r));}oc-=mx(0,st*.8f-m)/(st*.8f)*.16f;}F lit=(.95f*df+.42f*hm+.1f)*cl(oc,.2f,1);V hv=v(L.x-f.x,L.y-f.y,L.z-f.z);F hl=len(hv);F sp2=powf(mx(dot(g,v(hv.x/hl,hv.y/hl,hv.z/hl)),0),40)*(R==LENS||R==HAT||R==BOOT||R==METAL?.7f:.04f);for(int c=0;c<3;c++)O[c]=255*cl(powf(cl(powf(pal[R*3+c],2.2f)*lit*1.25f+sp2,0,1),.4545f),0,1);}}

// fill the atlas: for every texel of every low triangle, where on the model it sits
void raster(int nt,const uint32_t*T,const float*P,const float*Nn,const float*UV,int S,float*oP,float*oN,int32_t*oT){
  for(int t=0;t<nt;t++){const uint32_t*q=T+t*3;F x[3],y[3];for(int k=0;k<3;k++){x[k]=UV[q[k]*2]*S-.5f;y[k]=UV[q[k]*2+1]*S-.5f;}F ar=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]);if(fabsf(ar)<1e-6f)continue;int x0=mx(0,floorf(mn(x[0],mn(x[1],x[2]))-1)),x1=mn(S-1,ceilf(mx(x[0],mx(x[1],x[2]))+1)),y0=mx(0,floorf(mn(y[0],mn(y[1],y[2]))-1)),y1=mn(S-1,ceilf(mx(y[0],mx(y[1],y[2]))+1));F tol=.75f*sqrtf(mx((x[1]-x[0])*(x[1]-x[0])+(y[1]-y[0])*(y[1]-y[0]),mx((x[2]-x[0])*(x[2]-x[0])+(y[2]-y[0])*(y[2]-y[0]),(x[2]-x[1])*(x[2]-x[1])+(y[2]-y[1])*(y[2]-y[1]))))/fabsf(ar);
    for(int j=y0;j<=y1;j++)for(int i=x0;i<=x1;i++){F b=((i-x[0])*(y[2]-y[0])-(x[2]-x[0])*(j-y[0]))/ar,c=((x[1]-x[0])*(j-y[0])-(i-x[0])*(y[1]-y[0]))/ar,a=1-b-c;F lo=mn(a,mn(b,c));int I=j*S+i;if(lo<-tol||(lo<0&&oT[I]>=0))continue;F w[3]={mx(a,0),mx(b,0),mx(c,0)};{F q_=w[0]+w[1]+w[2];w[0]/=q_;w[1]/=q_;w[2]/=q_;}for(int e=0;e<3;e++){oP[I*3+e]=oN[I*3+e]=0;for(int k=0;k<3;k++){oP[I*3+e]+=w[k]*P[q[k]*3+e];oN[I*3+e]+=w[k]*Nn[q[k]*3+e];}}F l=sqrtf(oN[I*3]*oN[I*3]+oN[I*3+1]*oN[I*3+1]+oN[I*3+2]*oN[I*3+2]);for(int e=0;e<3;e++)oN[I*3+e]/=l;oT[I]=lo<0?-2-t:t;}}
  for(int i=0;i<S*S;i++)if(oT[i]<-1)oT[i]=-2-oT[i];}
