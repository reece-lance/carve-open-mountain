# the free MakeHuman body (public domain, CC0): load it, shape it, find its joints and who carries which point
import numpy as np, json, os
D='mh/makehuman/data/'
def obj():
    V=[];F=[];FG=[];UV=[];FT=[];g='';J={}
    for l in open(D+'3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): UV.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '):
            q=[p.split('/') for p in l.split()[1:]]; i=[int(p[0])-1 for p in q]
            if g.startswith('joint-'): J.setdefault(g[6:],set()).update(i)
            else: F.append(i); FT.append([int(p[1])-1 for p in q]); FG.append(g)
    return np.array(V),F,FG,np.array(UV),FT,{k:np.array(sorted(v)) for k,v in J.items()}
def target(name):
    i=[];d=[]
    for l in open(D+'targets/'+name+'.target'):
        if l[0] in '#\n': continue
        a=l.split(); i.append(int(a[0])); d.append([float(x) for x in a[1:4]])
    return np.array(i,int),np.array(d,float).reshape(-1,3)
def shape(V,mix):
    V=V.copy()
    for n,w in mix.items():
        i,d=target(n); V[i]+=d*w
    return V
def weights(): return json.load(open(D+'rigs/default_weights.mhw'))['weights']
