"""Find exterior outlines in architectural sheets. No project- or filename-specific cases."""
import io
import re
import base64
from collections import Counter

import cv2 as cv
import numpy as np
from PIL import Image
from shapely.geometry import Polygon

cv.setNumThreads(1)


def preview(im, limit=1900, quality=87):
    im=im.copy()
    im.thumbnail((limit,limit))
    buf=io.BytesIO()
    im.save(buf,'JPEG',quality=quality)
    return 'data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode('ascii')


def breaks(row):
    return np.flatnonzero(np.diff(np.r_[False,row>0,False])).reshape(-1,2)


def court(mask):
    """An open court is a persistent gap between two wings backed by a continuous bar."""
    h,w=mask.shape
    if not .32 < w/h < 4:
        return
    runs=[]
    for y in np.linspace(.28*h,.94*h,28).astype(int):
        spans=breaks(mask[y])
        if len(spans)!=2:
            continue
        (a,b),(c,d)=spans
        if b-a>.075*w and d-c>.075*w and c-b>.18*w and d-a>.74*w:
            runs.append((y,b,c))
    if len(runs)<9:
        return
    _,l,r=np.median(runs,axis=0).astype(int)
    if np.max(np.median(np.abs(np.array(runs)[:,1:]-[l,r]),axis=0))>.055*w:
        return
    ys=[]
    for x in np.linspace(l+.12*(r-l),r-.12*(r-l),18).astype(int):
        col=breaks(mask[:,x])
        if len(col)==1 and col[0,1]-col[0,0]>.08*h:
            ys.append(col[0,1])
    if len(ys)<15:
        return
    y=int(np.median(ys))
    if not .1*h<y<.77*h or np.max(ys)-np.min(ys)>.15*h:
        return
    if np.mean(mask[y+1:,l+int(w*.04):r-int(w*.04)]>0)>.055:
        return
    if min((mask[:y+1,x]>0).mean() for x in np.linspace(l,r,8).astype(int))<.35:
        return
    return l,r,y,len(runs)


def cores(gray,l,r,y):
    h,w=gray.shape
    scale=min(1,600/max(w,h))
    src=cv.resize(gray,None,fx=scale,fy=scale,interpolation=cv.INTER_AREA)
    radius=min(y*.48,(r-l)*.22,h*.18)*scale
    if radius<9:
        return []
    circles=cv.HoughCircles(cv.GaussianBlur(src,(5,5),1),cv.HOUGH_GRADIENT,1.2,
            max(10,radius),param1=100,param2=24,minRadius=max(6,int(radius*.4)),maxRadius=int(radius))
    if circles is None:
        return []
    edges=cv.distanceTransform(255-cv.Canny(gray,60,140),cv.DIST_L2,3)
    angles=np.linspace(0,2*np.pi,96,endpoint=False)
    found=[]
    for junction in (l,r):
        for cx,cy,rad in circles[0,:50]/scale:
            if abs(cx-junction)<rad*.9 and cy<y*.85 and cy>rad*.45:
                xs=np.clip(np.rint(cx+rad*np.cos(angles)).astype(int),0,w-1)
                ys=np.clip(np.rint(cy+rad*np.sin(angles)).astype(int),0,h-1)
                if np.mean(edges[ys,xs]<rad*.115)<.76:continue
                found.append([round(float(cx),1),round(float(cy),1),round(float(rad),1)])
                break
    return found


def locate(gray,strict=False):
    """Return pixels in the original frame and a reversible rotation for the model."""
    h,w=gray.shape
    if min(w,h)<90 or np.mean(gray<185)>.96 or np.mean(gray>225)<.04:
        return
    candidates=[]
    for limit in (205,155):
        ink=cv.morphologyEx((gray<limit).astype('uint8'),cv.MORPH_CLOSE,np.ones((3,3),np.uint8))
        contours=cv.findContours(ink,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE)[0]
        if len(contours)>32000:
            return
        for c in sorted(contours,key=cv.contourArea,reverse=True)[:35]:
            x,z,a,b=cv.boundingRect(c)
            if min(a,b)<65 or a*b<.02*w*h or (a*b>.975*w*h and (strict or len(c)<6)) or cv.contourArea(c)<.23*a*b:
                continue
            tmp=np.zeros((b,a),np.uint8)
            cv.drawContours(tmp,[c],0,255,-1,offset=(-x,-z))
            k=max(5,2*int(min(a,b)*.022)+1)
            tmp=cv.morphologyEx(tmp,cv.MORPH_OPEN,np.ones((k,k),np.uint8))
            shapes=cv.findContours(tmp,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)[0]
            if not shapes:continue
            outline=max(shapes,key=cv.contourArea)
            u,v,dx,dy=cv.boundingRect(outline)
            if min(dx,dy)<55 or cv.contourArea(outline)<.29*dx*dy:continue
            pts=cv.approxPolyDP(outline,max(1.5,min(dx,dy)*.009),True).reshape(-1,2)
            if not 4<=len(pts)<=58 or not Polygon(pts).is_valid:continue
            rect=[x+u,z+v,dx,dy]
            boundary=(pts+[x,z]).tolist()
            crop=tmp[v:v+dy,u:u+dx]
            for turn in range(4):
                fit=court(np.rot90(crop,turn))
                if not fit:continue
                l,r,d,n=fit
                rank=dx*dy*(n/28)**2/(1+len(pts)*.008)
                candidates.append((rank,dict(rect=rect,outline=boundary,turn=turn,
                    court=[int(l),int(r),int(d)],kind='open court')))
            if not strict and dx*dy>.16*w*h and len(pts)<=32:
                candidates.append((dx*dy*.012,dict(rect=rect,outline=boundary,turn=0,kind='outline')))
    if not candidates:return
    return max(candidates,key=lambda item:item[0])[1]


def elevation(gray):
    # Test for periodic dark window rows on both sides of an elevation.
    ink=cv.morphologyEx((gray<180).astype('uint8'),cv.MORPH_CLOSE,np.ones((4,4),np.uint8))
    contours=cv.findContours(ink,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE)[0]
    for c in sorted(contours,key=cv.contourArea,reverse=True)[:36]:
        x,y,w,h=cv.boundingRect(c)
        if not (1.65<w/h<7 and h>=75 and cv.contourArea(c)>.62*w*h):continue
        img=gray[y:y+h,x:x+w]
        def bands(slice_):
            rows=breaks((slice_<148).mean(1)>.30)
            mids=[(a+b)/2 for a,b in rows if b-a>h*.025]
            if not 3<=len(mids)<=16:return 0
            gaps=np.diff(mids)
            return len(mids) if gaps.std()<.22*gaps.mean() and mids[-1]-mids[0]>h*.55 else 0
        count=bands(img[:,int(.03*w):int(.15*w)])
        if not count or count!=bands(img[:,int(.86*w):int(.97*w)]):continue
        silhouette=np.zeros_like(img)
        cv.drawContours(silhouette,[c],0,255,-1,offset=(-x,-y))
        profile=np.median(silhouette.argmax(0)[:w-w%32].reshape(32,-1),1)
        delta=float(np.median(profile[12:20])-max(min(profile[:12]),min(profile[-12:])))
        result=dict(rect=[x,y,w,h],rows=count)
        if delta>.45*h/count:
            result['drop']=min(count-1,max(1,round(delta*count/h)))
        return result


def schedule(text):
    """Accept only unambiguous, labelled metric values. Never interpret site spans as heights."""
    lines=[re.sub(r'\s+',' ',s.strip().lower()) for s in text.splitlines()]
    if 'model dimensions' not in lines:return
    out={}
    fields={'width':'building width','depth':'building depth','height':'building height',
            'levels':'storeys','drop':'centre drop','courtWidth':'courtyard width','courtDepth':'courtyard depth'}
    for key,label in fields.items():
        matches=[s[len(label):].strip(': ') for s in lines if s.startswith(label)]
        if not matches and key in ('drop','courtWidth','courtDepth'):continue
        if len(matches)!=1:return
        if key in ('levels','drop'):
            if not re.fullmatch(r'\d{1,2}',matches[0]):return
            out[key]=int(matches[0])
        else:
            if not re.fullmatch(r'\d{1,3}(?:\.\d{1,3})?\s*m',matches[0]):return
            out[key]=float(matches[0][:-1])
    if not (1<=out['levels']<=16 and out.get('drop',0)<out['levels'] and
            5<=out['width']<=240 and 5<=out['depth']<=240 and out['height']<=90 and
            2.4<=out['height']/out['levels']<=8):return
    for key,span in [('courtWidth','width'),('courtDepth','depth')]:
        if key in out and not .15<=out[key]/out[span]<=.87:return
    out.update(inward='core alignment courtyard' in lines,solar='solar panels yes' in lines)
    return out


def extract(im,number,emit,auto=False,dimensions=None):
    rgb=np.array(im)
    gray=cv.cvtColor(rgb,cv.COLOR_RGB2GRAY)
    x,y,w,h=cv.boundingRect((gray<170).astype('uint8'))
    if min(w,h)<90:return
    # Retain a white margin for isolated silhouette inputs.
    if not auto and w*h<gray.size*.95 and (np.mean(gray[y:y+h,x:x+w]<185)>.38 or np.mean(gray[y:y+h,x:x+w]<185)<.1):
        x,y,w,h=0,0,gray.shape[1],gray.shape[0]
    gray=gray[y:y+h,x:x+w]
    # Reject photographs without a light drawing background.
    if (gray>225).mean()<.24 and np.std(gray[gray<185])>35:return
    item=locate(gray,auto)
    if not item:return
    a,b,dx,dy=item['rect']
    if 'court' in item:
        crop=np.rot90(gray[b:b+dy,a:a+dx],item['turn'])
        item['cores']=cores(crop,*item['court'])
    if dimensions:
        W,H=(dy,dx) if item['turn']%2 else (dx,dy)
        if abs(W/H*dimensions['depth']/dimensions['width']-1)>.10:return
        if any(dimensions.get(k) for k in ('drop','courtWidth','courtDepth','inward')) and 'court' not in item:return
        if dimensions['inward'] and not item.get('cores'):return
        if 'court' in item:
            l,r,d=item['court']
            for k,ratio,span in [('courtWidth',(r-l)/W,'width'),('courtDepth',1-d/H,'depth')]:
                if k in dimensions and abs(dimensions[k]/dimensions[span]-ratio)>.08:return
        item.update(engine='envelope',page=number,shape=[w,h],levels=[dimensions['levels']],
                    features=['Printed model dimensions'],dimensions=[],schedule=dimensions,
                    image=preview(im.crop((x,y,x+w,y+h))))
        return item
    if auto and (dx*dy>w*h*.45 or len(item.get('cores',[]))!=2):
        return
    emit('reading architectural notes')
    from .ai.vision import read_text
    notes=read_text(rgb[y:y+h,x:x+w],True)
    text=' '.join(row['text'] for row in notes)
    level_votes=Counter(int(n)+1 for n in re.findall(r'\bG\s*\+\s*(\d{1,2})',text,re.I) if int(n)<16)
    tags=[k for k in ('tower','stair','lift','roof','cut-down','stepped','corridor','courtyard','terrace','solar','canopy','entrance')
          if re.search(k.replace('-',r'[-\s]?'),text,re.I)]
    if auto and not (level_votes and ('tower' in tags or 'courtyard' in tags)):
        return
    if 'court' in item:
        item['elevation']=elevation(gray)
    item.update(engine='envelope',page=number,shape=[w,h],levels=[i for i,_ in level_votes.most_common()],
                features=tags,dimensions=[t['text'] for t in notes if re.search(r'\d\s*m\b',t['text'],re.I)][:10],
                image=preview(im.crop((x,y,x+w,y+h))))
    return item
