"""Reproducible orthographic profile baseline. Synthetic geometry only. Never loads pickles."""
import argparse,hashlib,json
from pathlib import Path
import cv2 as cv
import numpy as np

LABELS=['sphere','cylinder','box','flange','gear']
def geometry(kind,rng):
    w=int(rng.integers(30,145))*2
    d=w if kind=='sphere' else int(rng.integers(6,128))
    return dict(kind=kind,width=w,height=w if kind in ['sphere','box'] else d,
                depth=d if kind=='box' else w,teeth=int(rng.integers(8,27)) if kind=='gear' else 0,
                bore=w//4 if kind in ('flange','gear') else 0,units='mm')

def draw(spec,view,noise,rng):
    w=spec['width'];height=spec['height'] if view=='front' else spec['depth']
    canvas=np.full((256,320),255,np.uint8)
    cx,cy=160,123
    k=90/max(w,height)
    x,y=round(k*w),round(k*height)
    kind=spec['kind']
    if kind=='sphere' or view=='top' and kind!='box':
        teeth=spec['teeth']
        if teeth:
            t=np.arange(4*teeth)*np.pi/(2*teeth)
            r=x*np.where(np.arange(len(t))%4<2,1,.84)
            points=np.stack([cx+r*np.cos(t),cy+r*np.sin(t)],axis=1)
            cv.polylines(canvas,[points.astype(np.int32)],True,0,2)
        else:cv.circle(canvas,(cx,cy),x,0,2)
        if spec['bore']:cv.circle(canvas,(cx,cy),round(k*spec['bore']),0,2)
        if kind=='flange':
            for t in np.arange(6)*np.pi/3:
                cv.circle(canvas,(cx+round(.71*x*np.cos(t)),cy+round(.71*x*np.sin(t))),7,0,2)
    else:cv.rectangle(canvas,(cx-x,cy-y),(cx+x,cy+y),0,2)
    cv.putText(canvas,f'{view} width {w} mm height {height} mm',(14,245),cv.FONT_HERSHEY_SIMPLEX,.49,0,1)
    if noise:
        if noise==2:
            yy,xx=np.indices(canvas.shape,dtype=np.float32)
            canvas=cv.remap(canvas,xx+np.sin(yy/9)*1.6,yy+np.cos(xx/7)*1.6,cv.INTER_LINEAR,borderValue=255)
        transform=cv.getRotationMatrix2D((cx,cy),rng.uniform(-6,6),rng.uniform(.91,1.04))
        canvas=cv.warpAffine(canvas,transform,(320,256),borderValue=255)
        canvas=np.clip(canvas.astype(float)+rng.normal(0,15,canvas.shape),0,255).astype(np.uint8)
    return canvas

def main(n,root,seed):
    rng=np.random.default_rng(seed)
    rows={name:[] for name in ['train','validation','test']}
    seen=set()
    for name,size in zip(rows,[n,n//4,n//4]):
        folder=root/name;folder.mkdir(exist_ok=True,parents=True)
        for y,kind in enumerate(LABELS):
            for i in range(size):
                while True:
                    spec=geometry(kind,rng)
                    digest=hashlib.sha256(json.dumps(spec,sort_keys=True).encode()).hexdigest()[:16]
                    if digest not in seen:break
                seen.add(digest)
                radial=kind in ('gear','flange','cylinder','sphere')
                cad=dict(operation='sphere' if kind=='sphere' else 'extrude',width=spec['width'],
                         shape='gear' if kind=='gear' else 'circle' if radial else 'rectangle',
                         length=spec['height'],holes=6 if kind=='flange' else 0,
                         holeDiameter=spec['width']*7/90 if kind=='flange' else 0,
                         pitchDiameter=spec['width']*.71 if kind=='flange' else 0,
                         outerToRootRatio=.84 if kind=='gear' else None)
                (folder/(digest+'.json')).write_text(json.dumps(dict(spec=spec,construction=cad)))
                for variant in range(3):
                    vec=[]
                    for view in ['front','top']:
                        image=draw(spec,view,variant,rng)
                        assert cv.imwrite(str(folder/f'{digest}-{variant}-{view}.png'),image)
                        vec.append(cv.resize(255-image[:222,60:-60],(24,24),interpolation=cv.INTER_AREA).flatten()/255.)
                    rows[name].append((np.concatenate(vec),y))
    def dataset(name):
        X,y=zip(*rows[name]);return np.array(X),np.array(y)
    X,y=dataset('train')
    V,v=dataset('validation')
    T,t=dataset('test')
    best=-1
    for k in (1,3,5):
        def score(A,a):
            dist=(A*A).sum(1)[:,None]+(X*X).sum(1)-2*A@X.T
            nn=y[np.argsort(dist,axis=1)[:,:k]]
            return sum(np.bincount(row).argmax()==truth for row,truth in zip(nn,a))
        correct=score(V,v)
        if correct>best:best=correct;chosen=k
    k=chosen
    np.savez_compressed(root/'knn.npz',features=X,labels=y,k=k,classes=LABELS)
    print(f'{len(seen)} unique designs. train pairs {len(y)}, k {chosen}, validation {best}/{len(v)}, test {score(T,t)}/{len(t)}')
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--n',type=int,default=16,choices=range(4,65))
    ap.add_argument('--seed',type=int,default=42)
    ap.add_argument('--output',type=Path,default=Path('.cache/profile-lab'))
    args=ap.parse_args()
    main(args.n,args.output,args.seed)
