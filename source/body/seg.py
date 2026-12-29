from hiker import *; import see; from parts import adj,halve
def parts_of(h):
    V,F,UV=h['V'],h['F'],h['UV']; W=h['W']; nm=h['names']; g=lambda *k:sum(W[:,nm.index(q)] for q in k)
    B=np.array([[1,1,1],[4,1,1],[1,4,1],[1,1,4],[2,2,.6],[.6,2,2],[2,.6,2]],float); B/=B.sum(1,keepdims=True)
    c=np.stack([tex(h['col'],(UV[F]*b[None,:,None]).sum(1)) for b in B],1); c=np.median(c,1)/255; b_,g_,r_=c.T; L=c.mean(1); sat=(c.max(1)-c.min(1))/(c.max(1)+1e-6)
    C=V[F].mean(1); y=C[:,1]; ax=np.abs(C[:,0]); hw=g('LeftHand','RightHand')[F].mean(1); hd=g('Head','neck','head_end','headfront')[F].mean(1); ft=g('LeftFoot','RightFoot','LeftToeBase','RightToeBase')[F].mean(1); leg=g('LeftUpLeg','LeftLeg','RightUpLeg','RightLeg','Hips')[F].mean(1)+ft
    red=(r_>g_*1.75)&(sat>.55); skin=(r_>.55)&(g_>.38)&~red; hair=(r_>.35)&(g_>b_*1.6)&(r_>g_*1.2)&~red&(y>1.4); grey=~red&~skin&(sat<.35)
    k=np.zeros(len(F),int)  # 0 jacket 1 pack 2 trousers 3 head 4 hand 5 foot
    k[grey]=1; k[(y<.93)&~red]=2; k[(ft>.5)&(y<.14)]=5; k[skin&(y>1.4)]=3; k[hair]=3; k[(y>1.60)&(C[:,2]<.06)]=3; k[(hw>.45)&~red&(y<1.05)]=4; k[red]=0
    # settle the edges: every bit goes with what is round it
    i,Fw,inv=weld(V,F); A=adj(len(i),Fw)
    for _ in range(6):
        v=np.zeros((len(i),6)); [np.add.at(v,(Fw[:,q],k),1) for q in range(3)]; s=v[Fw].sum(1); s[np.arange(len(F)),k]+=1.5; k=s.argmax(1)
    return k,Fw,i,inv,dict(L=L,c=c)
if __name__=='__main__':
    h=load(); k,Fw,i,inv,q=parts_of(h); P=np.array([(.2,.2,.8),(.2,.2,.2),(.6,.4,.3),(.5,.8,.9),(.3,.9,.3),(.9,.2,.9)]); V=h['V'][h['F']].reshape(-1,3); F=np.arange(len(V)).reshape(-1,3); C=np.repeat(P[k],3,0); C2=np.repeat(q['c'],3,0); print(np.bincount(k))
    see.rowpic('/tmp/seg.jpg',[see.shot([(V,F,c)],y,flat=True,w=330,h=640,ao=4) for c in (C,) for y in (0,.9,1.6,3.14)]+[])
    # what lies under the pack?
    m=k==1; see.rowpic('/tmp/seg2.jpg',[see.shot([(V,F[~m],C)],y,flat=True,w=330,h=640,ao=4) for y in (0,.9,1.6,3.14)])
