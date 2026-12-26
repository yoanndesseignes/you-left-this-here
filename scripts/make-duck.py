# Canard de bain : formes douces fondues l'une dans l'autre, puis surface extraite.
import numpy as np, trimesh
# Usage : python3 scripts/make-duck.py, puis node scripts/fix-models.mjs duck.glb
from skimage.measure import marching_cubes
def grid(lo,hi,n):
    lo,hi=np.array(lo),np.array(hi);h=(hi-lo).max()/n
    a=[np.arange(l,u+h,h) for l,u in zip(lo,hi)];return np.stack(np.meshgrid(*a,indexing='ij'),-1).astype(np.float32),lo,h
def ell(p,c,r,rz=0,ry=0):
    q=p-np.array(c,np.float32)
    if rz:c1,s1=np.cos(rz),np.sin(rz);q=np.stack([q[...,0]*c1+q[...,1]*s1,-q[...,0]*s1+q[...,1]*c1,q[...,2]],-1)
    if ry:c1,s1=np.cos(ry),np.sin(ry);q=np.stack([q[...,0]*c1+q[...,2]*s1,q[...,1],-q[...,0]*s1+q[...,2]*c1],-1)
    r=np.array(r,np.float32);k0=np.linalg.norm(q/r,axis=-1);k1=np.linalg.norm(q/(r*r),axis=-1);return k0*(k0-1)/np.maximum(k1,1e-6)
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
# x : avant, y : haut, z : côté
def body(p):
    d=ell(p,(0,0,0),(1.0,.62,.74))
    d=smin(d,ell(p,(.42,.05,0),(.62,.56,.62)),.25)
    d=smin(d,ell(p,(-.86,.34,0),(.42,.20,.34),-.75),.30)     # la queue
    d=smin(d,ell(p,(-1.10,.60,0),(.17,.09,.18),-.9),.16)
    for s in(1,-1):
        w=ell(p,(-.12,.12,s*.66),(.52,.27,.15),-.18,s*-.06)     # les ailes
        w=smin(w,ell(p,(-.60,.27,s*.62),(.22,.11,.10),-.55),.10)
        d=smin(d,w,.055)
    d=smin(d,ell(p,(.50,.58,0),(.36,.34,.36)),.16)            # le cou
    d=smin(d,ell(p,(.58,1.02,0),(.50,.485,.475)),.10)          # la tête
    d=smin(d,ell(p,(.42,1.50,0),(.13,.07,.06),.7),.10)       # une petite houppe
    return smax(d,-.50-p[...,1],.07)                          # le dessous est plat
def beak(p):
    up=ell(p,(1.10,.985,0),(.30,.075,.235),.16);lo=ell(p,(1.06,.90,0),(.23,.055,.18),-.10)
    return smin(up,lo,.03)
def surf(f,lo,hi,n):
    p,o,h=grid(lo,hi,n);v,t,_,_=marching_cubes(f(p),0,spacing=(h,h,h));v=v+o
    m=trimesh.Trimesh(v,t[:,::-1] if False else t);
    if m.volume<0:m.invert()
    # normales exactes, par le champ
    e=.004;N=np.stack([f((m.vertices+np.eye(3)[i]*e).astype(np.float32))-f((m.vertices-np.eye(3)[i]*e).astype(np.float32)) for i in range(3)],-1)
    return m.vertices,m.faces,N/np.linalg.norm(N,axis=1,keepdims=True)
parts={'body':surf(body,(-1.4,-.7,-1),(1.3,1.75,1),130),'beak':surf(beak,(.7,.7,-.35),(1.5,1.2,.35),70)}
def eyes(r,off):
    V,F,N=[],[],[];n=0
    for s in(1,-1):
        c=np.array([.875,1.155,s*.29]);d=np.array([.62,.28,s*.73]);d/=np.linalg.norm(d)
        # sur la surface de la tête
        q=c-d*.2
        for _ in range(200):
            q=q+d*.004
            if body(q[None].astype(np.float32))[0]>0:break
        m=trimesh.creation.icosphere(3);v=m.vertices*r
        z=v@d;v=v-np.outer(z,d)*.62          # aplatie contre la tête
        nn=m.vertices-np.outer(m.vertices@d,d)*.0
        V.append(v+q+d*off);F.append(m.faces+n);N.append(nn);n+=len(v)
    return np.vstack(V),np.vstack(F),np.vstack(N)
parts['white']=eyes(.115,-.008);parts['pupil']=eyes(.068,.030)
S=trimesh.Scene()
import json
col={'body':[0.86,0.52,0.02],'beak':[0.80,0.15,0.01],'white':[.85,.85,.82],'pupil':[.008,.008,.012]}
for k,(v,f,n) in parts.items():
    print(k,len(f));m=trimesh.Trimesh(v,f,vertex_normals=n,process=False)
    m.visual=trimesh.visual.TextureVisuals(material=trimesh.visual.material.PBRMaterial(name=k,baseColorFactor=[*[int(255*c) for c in col[k]],255],roughnessFactor=.45,metallicFactor=0))
    S.add_geometry(m,k)
S.export('duck.glb')
