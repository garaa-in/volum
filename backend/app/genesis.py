"""Untrusted drawing -> bounded, inert XY contours. +Y up. Scale is metres/source unit."""
import math
import re
from collections import defaultdict
import numpy as np
import cv2 as cv
from shapely.geometry import Polygon, LineString
from shapely.ops import polygonize
from defusedxml import ElementTree
from svg.path import parse_path, Move, Line, Close

UNITS={'mm':.001,'cm':.01,'m':1.,'in':.0254,'inch':.0254,'ft':.3048}
NUM=r'[-+]?(?:\d+\.?\d*|\.\d+)(?:[Ee][-+]?\d+)?'
def check(test,msg='Use a clean drawing with closed outlines and fewer annotations.'):
    if not test:raise ValueError(msg)

def circle(x,y,r,h=None,start=0,end=360):
    check(r>0)
    return [(x+r*math.cos(t),y+(h or r)*math.sin(t)) for t in np.linspace(math.radians(start),math.radians(end),81)]

def svg(data):
    root=ElementTree.fromstring(data,forbid_dtd=True)
    check(root.tag.split('}')[-1]=='svg','Invalid SVG root.')
    loops=[];labels=[];segments=[];features=[]
    view=list(map(float,re.findall(NUM,root.get('viewBox',''))))
    def length(v):
        match=re.fullmatch('('+NUM+r')\s*(mm|cm|m|in)',v.strip())
        return float(match[1])*UNITS[match[2]] if match else None
    w,h=map(lambda k:length(root.get(k,'')),('width','height'))
    unit=None
    if w and len(view)==4 and view[2]>0:
        unit=w/view[2]
        if h:check(abs(h/unit-view[3])<.01*view[3],'SVG aspect and physical dimensions disagree.')
    def num(k,default=0):
        raw=el.get(k,str(default))
        check(re.fullmatch(NUM,raw),'Use unitless SVG coordinates inside the viewBox.')
        return float(raw)
    for i,el in enumerate(root.iter()):
        tag=el.tag.split('}')[-1]
        check(i<500 and tag in ('svg','g','title','desc','text','tspan','path','circle','ellipse','polygon','polyline','line','rect'),
              'Unsupported SVG content. Flatten to paths without scripts, references, embedded images or styles.')
        check(not any(k.startswith('on') or k.endswith('href') or k in ('transform','style','display') or 'url(' in v.lower() for k,v in el.attrib.items()),
              'Flatten SVG transforms and remove active content before uploading.')
        if tag in ('text','title','desc'):labels.append(''.join(el.itertext())[:160])
        elif tag in ('circle','ellipse'):
            loops.append(circle(num('cx'),num('cy'),num('r') if tag=='circle' else num('rx'),num('ry')))
            features.append(tag)
        elif tag=='rect':
            x,y,a,b=map(num,['x','y','width','height'])
            check(a>0 and b>0 and not num('rx') and not num('ry'),'Convert rounded rectangles into paths.')
            loops.append([(x,y),(x+a,y),(x+a,y+b),(x,y+b)])
        elif tag=='line':
            segments.append(LineString([(num('x1'),num('y1')),(num('x2'),num('y2'))]))
            if 'stroke-dasharray' in el.attrib:features.append('dashed line')
        elif tag in ('polygon','polyline'):
            vals=list(map(float,re.findall(NUM,el.get('points',''))))
            check(6<=len(vals)<=4096 and len(vals)%2==0)
            poly=list(zip(vals[::2],vals[1::2]))
            if tag=='polygon' or poly[0]==poly[-1]:loops.append(poly)
            else:segments.append(LineString(poly))
        elif tag=='path':
            d=el.get('d','')
            check(len(d)<32000)
            pts=[]
            for s in parse_path(d):
                if isinstance(s,Move):
                    if len(pts)>1:segments.append(LineString(pts))
                    pts=[(s.end.real,s.end.imag)]
                else:
                    if isinstance(s,(Line,Close)):pts.append((s.end.real,s.end.imag))
                    else:
                        features.append(type(s).__name__)
                        pts.extend((z.real,z.imag) for z in (s.point(t/20) for t in range(1,21)))
                    if isinstance(s,Close) or len(pts)>3 and pts[-1]==pts[0]:
                        loops.append(pts);pts=[]
                check(len(pts)<=4096)
            if len(pts)>1:segments.append(LineString(pts))
        check(len(loops)<=128)
    loops.extend(list(p.exterior.coords) for p in polygonize(segments))
    return [[(x,-y) for x,y in pts] for pts in loops],labels,unit,features

def dxf(data):
    """ASCII entities only. No blocks, file paths, external references or macros."""
    lines=data.decode('utf-8-sig').strip().splitlines()
    check(len(lines)%2==0 and len(lines)<50000)
    groups=[(int(a.strip()),b.strip()) for a,b in zip(lines[::2],lines[1::2])]
    check(groups[-1]==(0,'EOF') and (2,'ENTITIES') in groups,'Incomplete ASCII DXF.')
    unit=None;loops=[];labels=[];segs=[];features=[]
    for i,g in enumerate(groups[:-1]):
        if g==(9,'$INSUNITS'):unit={'4':.001,'5':.01,'6':1,'1':.0254,'2':.3048}.get(groups[i+1][1])
    i=groups.index((2,'ENTITIES'))+1
    while i<len(groups):
        code,kind=groups[i];i+=1
        if kind=='ENDSEC':break
        check(code==0,'Malformed DXF entity.')
        v=defaultdict(list)
        while i<len(groups) and groups[i][0]!=0:
            k,value=groups[i];v[k].append(value);i+=1
        def n(k):return float(v[k][0])
        check(len(loops)+len(segs)<256)
        if kind in ('CIRCLE','ARC'):
            if kind=='CIRCLE':loops.append(circle(n(10),n(20),n(40)))
            else:
                a,b=n(50),n(51);segs.append(LineString([(round(x,6),round(y,6)) for x,y in circle(n(10),n(20),n(40),None,a,b+360 if b<a else b)]))
            features.append(kind.lower())
        elif kind=='LWPOLYLINE':
            check(not any(float(t) for t in v[42]),'Flatten curved DXF polylines first.')
            pts=list(zip(map(float,v[10]),map(float,v[20]),strict=True))
            if v[70] and int(n(70))&1:loops.append(pts)
            else:segs.append(LineString(pts))
        elif kind=='LINE':
            if v[6] and re.search('CENTER|HIDDEN',v[6][0]):features.append(v[6][0][:20])
            else:segs.append(LineString([(n(10),n(20)),(n(11),n(21))]))
        elif kind in ('TEXT','MTEXT'):labels.append(v[1][0][:160])
        else:raise ValueError('Use ASCII DXF with LINE, ARC, CIRCLE, TEXT and LWPOLYLINE only.')
    loops.extend(list(p.exterior.coords) for p in polygonize(segs))
    return loops,labels,unit,features

def raster(im,emit):
    from .ai.vision import deskew,read_text
    im,_=deskew(im);rgb=np.array(im)
    gray=cv.GaussianBlur(cv.cvtColor(rgb,cv.COLOR_RGB2GRAY),(3,3),0)
    mask=cv.threshold(gray,0,255,cv.THRESH_BINARY_INV+cv.THRESH_OTSU)[1]
    if np.mean(mask)>145:mask=255-mask
    cnt,_=cv.findContours(mask,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE)
    check(len(cnt)<12000,'Too many lines. Crop around the object.')
    loops=[];prev=[];features=[]
    for c in sorted(cnt,key=cv.contourArea,reverse=True)[:160]:
        area=cv.contourArea(c)
        if area<gray.size*.00045:break
        x,y,w,h=cv.boundingRect(c)
        if w*h>gray.size*.94 or area<w*h*.08:continue
        if any(abs(x-a)+abs(y-b)+abs(w-u)+abs(h-v)<max(14,.13*(w+h)) for a,b,u,v in prev):continue
        prev.append((x,y,w,h))
        if 4*math.pi*area/cv.arcLength(c,True)**2>.84 and abs(w-h)<w*.04:
            pts=circle(x+(w-1)/2,y+(h-1)/2,(w+h-2)/4);features.append('circle')
        else:pts=cv.approxPolyDP(c,max(1,.0015*cv.arcLength(c,True)),True).reshape(-1,2)
        loops.append([(float(a),-float(b)) for a,b in pts])
    emit('reading dimensions')
    try:labels=[row['text'] for row in read_text(rgb,technical=True)]
    except Exception:labels=[]
    return loops,labels,None,features

def interpret(loops,labels,scale,features):
    check(sum(len(p) for p in loops)<=10000,'Simplify the contour before importing.')
    labels=labels[:80];text=' '.join(labels).lower()
    measure=r'\s*[:=]?\s*('+NUM+r')\s*(mm|cm|inch|in|ft|m)\b'
    def dim(prefix,s=text):
        m=re.search(prefix+measure,s)
        return float(m[1])*UNITS[m[2]] if m else None
    dims={k:v for k,pattern in [('diameter',r'(?:diameter|dia|[ø⌀])'),('width',r'width'),('height',r'height'),('depth',r'(?:depth|thickness|length)')] if (v:=dim(pattern)) and 0<v<=100}
    view=next((s for s in ['front','top','side','left','right','rear','section'] if re.search(r'\b'+s+r'\b',text)),None)
    polys=[]
    for p in loops:
        if len(p)<3:continue
        check(all(math.isfinite(v) and abs(v)<=1e7 for pt in p for v in pt))
        poly=Polygon(p)
        if poly.is_valid and poly.area>1e-10 and not any(poly.equals(q) for q in polys):polys.append(poly)
    check(polys,'No closed outline found. Use a higher contrast crop or close the drawing paths.')
    check(len(polys)<=100,'Too many contours. Crop a single part or view.')
    polys.sort(key=lambda p:-p.area)
    parents=[next((j for j in reversed(range(i)) if polys[j].contains(p)),None) for i,p in enumerate(polys)]
    levels=[];parts=[]
    for i,p in enumerate(polys):
        levels.append(0 if parents[i] is None else 1+levels[parents[i]])
        if levels[i]%2:continue
        if p.area<polys[0].area*.003:continue
        x,y,X,Y=p.bounds
        if scale is None and (X-x)*(Y-y)<(polys[0].area*.018):continue
        holes=[q for j,q in enumerate(polys) if parents[j]==i]
        ratio=4*math.pi*p.area/p.length**2
        kind='circle' if ratio>.975 and abs(X-x-Y+y)<.035*(X-x) else 'rectangle' if p.area>.985*(X-x)*(Y-y) else 'profile'
        def points(q):return [[round(a,7),round(b,7)] for a,b in list(q.exterior.coords)[:-1]]
        parts.append(dict(contours=[points(q) for q in [p,*holes]],bounds=[x,y,X,Y],kind=kind))
    check(0<len(parts)<=32,'Use one view with at most 32 parts.')
    cat='sketch'
    if re.search('bedroom|kitchen|apartment|living room|floor plan|calibratewidth',text):cat='architecture'
    elif re.search('chair|table|stool|product|furniture|container',text):cat='product'
    elif re.search('gear|shaft|flange|bearing|assembly|bolt|bracket|robot',text) or any(len(p['contours'])>1 for p in parts):cat='mechanical'
    elif re.search('sphere|cylinder|cone|pyramid|torus',text) or parts[0]['kind']!='profile':cat='geometric'
    elif scale or dims:cat='mechanical'
    hint=next((s for s in ['sphere','cylinder','cone','pyramid','revolve','torus'] if re.search(r'\b'+s+r'\b',text)),None)
    if scale:check(0<scale<=1)
    return dict(version=1,category=cat,parts=parts,labels=labels,metresPerUnit=scale,dimensions=dims,
                features=features[:100],view=view,operation=hint,ambiguities=[
                'A circular view alone does not determine the solid.' if parts[0]['kind']=='circle' and not hint else
                'Check depth, holes, units and the view direction before building.'])
