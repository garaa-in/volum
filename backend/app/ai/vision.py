"""Residential plans. Pixel coordinates always refer to returned preview."""
import math,re
from pathlib import Path
import numpy as np
import cv2 as cv
from PIL import Image
cv.setNumThreads(1)
MODEL=Path(__file__).resolve().parents[3]/'weights/residential.onnx'

def segment(rgb):
    import onnxruntime as ort
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=2
    opts.inter_op_num_threads=1
    opts.enable_cpu_mem_arena=False
    opts.graph_optimization_level=ort.GraphOptimizationLevel.ORT_ENABLE_BASIC
    opts.add_session_config_entry('session.disable_prepacking','1')
    sess=ort.InferenceSession(str(MODEL),opts,providers=['CPUExecutionProvider'])
    h,w=rgb.shape[:2]
    s=512/max(w,h)
    a,b=round(w*s),round(h*s)
    x,y=(512-a)//2,(512-b)//2
    data=np.zeros((512,512,3),np.float32)
    data[y:y+b,x:x+a]=(cv.resize(rgb,(a,b),interpolation=cv.INTER_AREA)/255.-[.485,.456,.406])/[.229,.224,.225]
    pred=sess.run(None,{'rgb':data.transpose(2,0,1)[None]})[0][0,y:y+b,x:x+a]
    return cv.resize(pred,(w,h),interpolation=cv.INTER_NEAREST)

def deskew(im):
    rgb=np.array(im)
    gray=cv.cvtColor(rgb,cv.COLOR_RGB2GRAY)
    n=max(gray.shape)
    lines=cv.HoughLinesP(cv.Canny(gray,65,165),1,np.pi/720,40,minLineLength=n//5,maxLineGap=8)
    angle=0
    if lines is not None and lines.size:
        angles=[(math.degrees(math.atan2(y2-y,x2-x))+45)%90-45 for x,y,x2,y2 in lines.reshape(-1,4)]
        a=float(np.median(angles))
        if .35<abs(a)<8 and len(angles)>3:
            angle=a
            im=im.rotate(angle,Image.Resampling.BICUBIC,expand=True,fillcolor='white')
    return im,angle

def vectorize(mask,pred):
    n=max(mask.shape)
    width=max(2,round(n*.005))
    reach=max(5,round(n*.021))
    spans=[[],[]]
    warnings=[]
    for k in range(2):
        src=mask.T if k else mask
        m=cv.morphologyEx(src,cv.MORPH_OPEN,np.ones((width,max(10,int(.049*n))),np.uint8))
        stats=cv.connectedComponentsWithStats(m)[2][1:]
        if len(stats)>300:return [],['Too many marks. Crop to a clean floor plan and retry.']
        for x,y,w,h,area in sorted(stats.tolist(),key=lambda z:z[0]):
            if w<h*1.6 or h>n*.065:continue
            mid=y+(h-1)/2
            seg=next((s for s in spans[k] if abs(mid-s[0])<=max(3,min(s[3],h)*.65) and x-s[2]<.155*n),None)
            if seg:
                if x-seg[2]>max(6,width*2):seg[4].append((seg[2],x))
                seg[2]=max(seg[2],x+w-1)
            else:spans[k].append([mid,x,x+w-1,h,[]])
    # Snap T and L joints before computing offsets.
    for k,rows in enumerate(spans):
        for s in rows:
            y,a,b,h,gaps=s
            joints=[q[0] for q in spans[1-k] if q[1]-reach<=y<=q[2]+reach]
            for i in (1,2):
                near=min(joints,key=lambda t:abs(t-s[i]),default=s[i])
                if abs(near-s[i])<=max(reach,h):s[i]=near
    symbols=[]
    for c in (2,3):
        for x,y,w,h,_ in cv.connectedComponentsWithStats((pred==c).astype('uint8'))[2][1:301].tolist():
            if n*.02<max(w,h)<n*.38:
                symbols.append((x+w/2,y+h/2,w,h,'d' if c==2 else 'w'))
    walls=[]
    for k,rows in enumerate(spans):
        for y,a,b,h,gaps in rows:
            if b-a<.025*n:continue
            openings=[]
            for x,z,w,d,kind in symbols[:150]:
                if k:x,z,w,d=z,x,d,w
                if abs(z-y)<max(h,d*.52) and w>=d*.65 and a+w*.45<x<b-w*.45:
                    openings.append(dict(k=kind,p=x-a,w=min(w,2*(x-a),2*(b-x)),source='segmentation'))
            for start,end in gaps:
                cx=(start+end)/2-a
                if not any(abs(cx-o['p'])<(o['w']+end-start)/2 for o in openings):
                    openings.append(dict(k='d',p=cx,w=end-start,source='gap'))
            keep=[]
            for op in sorted(openings,key=lambda o:o['p']):
                if not keep or op['p']-op['w']/2>=keep[-1]['p']+keep[-1]['w']/2:keep.append(op)
            walls.append(dict(a=[y,a] if k else [a,y],b=[y,b] if k else [b,y],o=keep))
    if any(o['source']=='gap' for w in walls for o in w['o']):warnings.append('Breaks in lines are suggested doors. Check each opening.')
    if len(walls)<4:warnings.append('No reliable closed plan found. Trace missing walls or use a clearer crop.')
    if len(walls)>180:return [],['Too many lines. Crop to one floor or trace manually.']
    return walls,warnings

def read_text(rgb,technical=False):
    from rapidocr_onnxruntime import RapidOCR
    reader=RapidOCR(intra_op_num_threads=1,inter_op_num_threads=1,max_side_len=800,rec_batch_num=2)
    rows,_=reader(cv.cvtColor(rgb,cv.COLOR_RGB2BGR),use_cls=False)
    return [dict(text=str(t)[:60],at=np.mean(box,axis=0).round(1).tolist()) for box,t,_ in (rows or [])[:80]
            if technical or re.search(r'[0-9]|kitchen|bed|liv|room|hall|bath|dining|study|office',t,re.I)]

def analyze(im,emit,quick=False,labels=None):
    emit('normalizing')
    im,angle=deskew(im)
    rgb=np.array(im)
    gray=cv.medianBlur(cv.cvtColor(rgb,cv.COLOR_RGB2GRAY),3)
    gray=cv.normalize(gray,None,0,255,cv.NORM_MINMAX) if gray.std()>5 else gray
    raw=cv.threshold(gray,0,255,cv.THRESH_BINARY_INV+cv.THRESH_OTSU)[1]
    notes=['Review all measurements, partitions and openings. Automatic extraction targets straight, axis-aligned walls.']
    pred=np.zeros(gray.shape,np.uint8)
    engine='OpenCV'
    if quick:notes.append('Quick scan uses line extraction. Use Detailed scan if walls or openings are missing.')
    elif MODEL.is_file() and .001<(raw>0).mean()<.65:
        emit('segmenting')
        try:
            pred=segment(rgb)
            engine='ResNet34 U-Net + OpenCV'
        except Exception:notes.append('Neural inference unavailable. Using line extraction only.')
    else:notes.append('No segmentation performed. Check image contrast and the model installation.')
    emit('extracting')
    ink=cv.bitwise_or(raw,((pred==1)*255).astype(np.uint8))
    walls,extra=vectorize(ink,pred)
    text=labels or []
    if angle and labels:
        # A deskew changes label coordinates. Read the corrected image.
        labels=None
        text=[]
    if walls and labels is None:
        emit('reading labels')
        try:
            factor=min(1,960/max(rgb.shape[:2]))
            text=read_text(cv.resize(rgb,None,fx=factor,fy=factor,interpolation=cv.INTER_AREA)) if factor<1 else read_text(rgb)
            for t in text:t['at']=[x/factor for x in t['at']]
        except Exception:notes.append('Text recognition unavailable. Set names manually.')
    return im,dict(engine=engine,walls=walls,text=text,warnings=notes+extra,rotation=angle)


