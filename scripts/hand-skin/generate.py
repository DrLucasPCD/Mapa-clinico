"""Original procedural hand surface. Generate using NumPy and scikit-image.
From repo root: node scripts/hand-skin/rest.mjs | python scripts/hand-skin/generate.py
Output is quantized indexed geometry in app/hand-skin-asset.ts.
"""
import base64
import json
import sys
from pathlib import Path
import numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter

digits=json.load(sys.stdin)
sp=1.32
offset=np.array([-83.,-36.,-38.])
x,y,z=np.indices((159,235,80),dtype=np.float32)*sp+offset[:,None,None,None]
grid=np.array([x,y,z]).reshape(3,-1).T
def merge(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k
    return np.minimum(a,b)-h*h*k*.25
def ellipsoid(x,y,z,ax,ay,az):
    return (np.sqrt((x/ax)**2+(y/ay)**2+(z/az)**2)-1)*min(ax,ay,az)
# Metacarpal body + heel of the hand + wrist. Each pad is sculpted separately
# and smoothly unioned into the same closed surface.
palm=ellipsoid(x,y-48,z-0.2,43,42,13.8)
palm=merge(palm,ellipsoid(x-8,y-18,z-1,34,37,15.4),9)
palm=merge(palm,ellipsoid(x-1,y+19,z-1,23.0,36,12.8),6)
palm=np.maximum(palm,-y-24) # flat cross-section behind wrist
palm=merge(palm,ellipsoid(x-21,y-25,z-6.6,16,29,11),8)
palm=merge(palm,ellipsoid(x+26,y-28,z-6.7,12,29,10.5),7)
# Curve across the palm; sculpt furrows only on the volar half. Avoid dark painted outlines.
for h,c,depth,width,xx in [(55,-.15,.67,1.05,-5),(70,.20,.54,.91,-5)]:
    curve=h+c*x+.005*x*x+1.6*np.sin((x-5)/10)
    palm+=depth*np.exp(-((y-curve)/width)**2-((x-xx)/27)**4)*np.clip(z/9,0,1)
palm+=.55*np.exp(-((x-(11+.012*(y-34)**2))/1.55)**2-((y-42)/19)**4)*np.clip(z/10,0,1)
field=palm.copy()
def shaft(coords,bone,r0,r1,cap0,cap1,distal=False):
    a,b,n,side=map(lambda p:np.asarray(p,dtype=float),[bone['start'],bone['end'],bone['normal'],bone['radial']])
    direction=b-a
    length=np.linalg.norm(direction)
    direction/=length
    loc=coords-a
    along=loc@direction
    t=np.clip(along/length,0,1)
    rad=r0+(r1-r0)*t
    if distal:
        # Distal pads get rounder toward their tips and slightly fuller
        # on the palmar surface; the free nail edge remains on the dorsum.
        rad=rad*(1-.115*np.clip((t-.74)/.26,0,1)**2)
    du=loc@side
    dv=loc@n
    depth=np.where(along<0,along/cap0,np.where(along>length,(along-length)/cap1,0))
    signed=(np.sqrt((du/rad)**2+(dv/(rad*(.90+np.clip(dv*.007,-.07,.04))))**2+depth**2)-1)*rad
    return signed,t
size=[[16,12.8,11.1,8.75],[11,11.2,10.4,8.9,7.25],[11,11.6,10.3,8.9,7.45],[11,10.9,9.8,8.36,6.9],[10,9.45,8.25,7.25,6.0]]
for i,chain in enumerate(digits):
    dlevel=None
    for j,bone in enumerate(chain):
        if i and not j: continue
        r0,r1=size[i][j:j+2]
        shape,t=shaft(grid,bone,r0,r1, r0*.78, r1*((.78,.92,.87,.83,.85)[i] if j==len(chain)-1 else .67),j==len(chain)-1)
        shape=shape.reshape(x.shape)
        dlevel=shape if dlevel is None else merge(dlevel,shape,3.6)
    # Reduce neighboring-digit blend beyond the bases, so gaps stay open.
    field=merge(field,dlevel,np.where(y<94, 6.9 if i else 8.2,2.2))
vert,faces,_,_=marching_cubes(gaussian_filter(field,.67),0,spacing=(sp,sp,sp),step_size=1,allow_degenerate=False)
vert+=offset
# Select a single finger, then weight across just the neighbouring joints and palm.
N=len(vert)
dists=[]
bases=[]
for i,chain in enumerate(digits):
    levels=[]
    for j,b in enumerate(chain):
        signed,_=shaft(vert,b,*size[i][j:j+2],8,7)
        if i and j==0: signed+=25
        levels.append(signed)
    dists.append(np.min(levels,axis=0))
pick=np.argmin(np.array(dists),axis=0)
idx=np.zeros((N,4),dtype=np.uint8)
wt=np.zeros((N,4),dtype=np.float32)
pigment=np.empty((N,3),dtype=np.uint8)
base=1
for i,chain in enumerate(digits):
    mask=pick==i
    subset=vert[mask]
    lens=[np.linalg.norm(np.subtract(b['end'],b['start'])) for b in chain]
    # Estimate longitudinal coordinate along rest bones (the thumb is curved).
    positions=[]
    for j,b in enumerate(chain):
        a,e=np.array(b['start']),np.array(b['end'])
        u=(e-a)/lens[j]
        t=(subset-a)@u
        capped=np.clip(t,0,lens[j])
        positions.append((np.linalg.norm(subset-a-capped[:,None]*u,axis=1), np.clip(t,-12,lens[j]+12)+sum(lens[:j])))
    best=np.argmin(np.array([p[0] for p in positions]),axis=0)
    along=np.choose(best,[p[1] for p in positions])
    influence=np.zeros((len(subset),len(chain)+1),dtype=np.float32)
    prev=np.ones_like(along)
    # Bone 0 in each finger steers the thumb pad, but other metacarpals
    # stay embedded in the palm and do not deform the hand envelope.
    for j in range(len(chain)):
        center=sum(lens[:j])-(5 if i and j==1 else 0)
        wide=19 if j==0 else (9.5 if j==1 else 7.2)
        t=np.clip((along-center+wide)/(2*wide),0,1)
        if i and j==0: continue
        t=t*t*(3-2*t)
        influence[:,j]+=prev-t
        prev=t
    influence[:,-1]+=prev
    lut=np.arange(base-1,base+len(chain),dtype=np.uint8);lut[0]=0
    if i: lut[1]=0
    order=np.argsort(-influence,axis=1)[:,:4]
    vals=np.take_along_axis(influence,order,axis=1)
    idx[mask,:len(order[0])]=lut[order]
    wt[mask,:len(order[0])]=vals/vals.sum(axis=1)[:,None]
    base+=len(chain)
# Linear RGB, high-frequency texture is applied in the renderer.
xx,yy,zz=vert.T
volar=np.clip((zz+2)/14,0,1)
mottle=(np.sin(xx*.16+yy*.069)*np.sin(yy*.31+zz*.45)+.5*np.sin(xx*.28-yy*.28-zz*.3))
tip=np.clip((yy-119)/59,0,1)
# Low amplitude warmer distal volumes and ragged, faint dorsal pigment.
tip_mottle=tip*(.6+np.sin(xx*.43-yy*.12+zz*.3)*.24)
dorsal=np.clip((-zz-1)/9,0,1)
freckle=dorsal*np.maximum(0,np.sin(xx*.32-yy*.19)*np.sin(xx*.21+yy*.22)-.64)
skin=np.tile([.58,.327,.248],(N,1))+volar[:,None]*[.034,.035,.029]+mottle[:,None]*[.016,.012,.010]+tip_mottle[:,None]*[.034,-.018,-.007]-freckle[:,None]*[.018,.023,.021]
pigment[:]=np.clip(skin*255,0,255).astype('u1')
assert len(vert)<65535
def pack(a):return base64.b64encode(a.tobytes()).decode()
out = dict(positions=pack(np.round(vert*64).astype('<i2')),triangles=pack(faces.astype('<u2')),indices=pack(idx),weights=pack(np.round(wt*255).astype('u1')),colors=pack(pigment))
Path('app/hand-skin-asset.ts').write_text('// Original procedural geometry. See scripts/hand-skin/generate.py.\nexport default '+json.dumps(out,separators=(',',':'))+';\n')
print(N,len(faces),file=sys.stderr)
