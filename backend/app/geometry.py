"""Reviewed plan v1. Inputs in preview pixels, output in metres (+X right, +Z down)."""
import math
from typing import Literal, Annotated
from uuid import uuid4
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from shapely.geometry import LineString, Point, box
from shapely.ops import polygonize, unary_union


class Strict(BaseModel):
    model_config=ConfigDict(extra='forbid',allow_inf_nan=False,str_strip_whitespace=True)

Coord=Annotated[float,Field(ge=-5000,le=5000)]
Point2=tuple[Coord,Coord]
class Gap(Strict):
    k:Literal['d','w']
    p:float=Field(gt=0,lt=10000)
    w:float=Field(gt=0,lt=10000)
    source:Literal['gap','segmentation','manual']='manual'

class Stroke(Strict):
    a:Point2
    b:Point2
    o:list[Gap]=Field(default_factory=list,max_length=16)

class Plan(Strict):
    version:Literal[1]=1
    name:str=Field(min_length=1,max_length=80,default='Residential plan')
    walls:list[Stroke]=Field(min_length=3,max_length=180)
    scale:float=Field(ge=1,le=5000)
    units:Literal['m','ft']='m'
    height:float=Field(ge=2,le=6,default=2.8)
    thickness:float=Field(ge=.06,le=.6,default=.2)
    ceiling:float=Field(ge=2,le=6,default=2.8)
    door:float=Field(ge=1.9,le=4,default=2.1)
    window:float=Field(ge=.2,le=4,default=1.2)
    sill:float=Field(ge=0,le=3,default=.9)
    floor:Literal['oak','walnut','concrete','tile','marble','tatami']='oak'
    names:list[Annotated[str,Field(max_length=48)]]=Field(default_factory=list,max_length=80)
    warnings:list[Annotated[str,Field(max_length=260)]]=Field(default_factory=list,max_length=12)
    notes:str=Field(max_length=600,default='')
    furnish:bool=False
    confirmed:bool=False
    floors:Literal[1]=1

def check(ok,message):
    if not ok:raise HTTPException(422,message)

def generate(plan:Plan,identifier=None):
    check(plan.ceiling<=plan.height,'Ceiling exceeds wall height.')
    scale=plan.scale
    walls,lines=[],[]
    for i,s in enumerate(plan.walls):
        a,b=([round(v/scale,5) for v in p] for p in (s.a,s.b))
        line=LineString([a,b])
        check(.07<line.length<=120,f'Check scale or length at wall {i+1}.')
        check(all(line.intersection(t).length<.001 for t in lines),f'Overlapping wall {i+1}. Remove duplicates.')
        lines.append(line)
        o=[]
        end=0
        for gap in sorted(s.o,key=lambda g:g.p):
            p,w=gap.p/scale,gap.w/scale
            door=gap.k=='d'
            low,high=(0,plan.door) if door else (plan.sill,plan.window+plan.sill)
            check(.2<=w<=12 and p-w/2>=end-.0001 and p+w/2<=line.length+.0001 and high<=plan.ceiling,
                f'Check opening size, position or height on wall {i+1}.')
            end=p+w/2
            o.append(dict(k=gap.k,p=p,w=w,sill=low,top=high,source=gap.source))
        walls.append(dict(a=a,b=b,o=o,t=plan.thickness,h=plan.height,c='#F5F4EF'))
    network=unary_union(lines)
    check(len(getattr(network,'geoms',[network]))<700,'Too many intersections. Simplify the plan.')
    polygons=sorted(polygonize(network),key=lambda p:(p.bounds[1],p.bounds[0],p.area))
    check(0<len(polygons)<=80,'Close the perimeter by joining wall ends before generating.')
    check(all(p.is_valid and p.area>=.15 and not p.interiors for p in polygons),'Check small, nested or invalid rooms.')
    floor=unary_union(polygons)
    check(floor.geom_type=='Polygon' and not floor.interiors and floor.area<=6000,'Use one connected floor without holes and check the scale.')
    check(all(floor.buffer(.015).covers(l) for l in lines),'Join disconnected wall ends to the building.')
    for line,wall in zip(lines,walls):
        wall['role']='exterior' if floor.boundary.intersection(line).length>.001 else 'interior'
        for o in wall['o']:
            for other in lines:
                if line is other:continue
                pt=line.intersection(other)
                if pt.geom_type=='Point' and not pt.is_empty:
                    check(abs(line.project(pt)-o['p'])>=o['w']/2-.001,'An opening crosses a wall junction.')
    rooms=[]
    for i,p in enumerate(polygons):
        x,z,u,v=p.bounds
        name=(plan.names[i] if i<len(plan.names) else '') or f'Room {i+1}'
        rooms.append(dict(n=name,x=x,z=z,w=u-x,d=v-z,polygon=list(p.exterior.coords)[:-1],
                          center=list(p.representative_point().coords)[0],area=round(p.area,4),f=plan.floor))
    x,z,u,v=floor.bounds
    furniture=place(rooms,polygons,lines,walls) if plan.furnish else []
    return dict(id=identifier or str(uuid4()),name=plan.name,src='review',schemaVersion=1,units='m',
                axes='x-right z-down y-up',pixelsPerMetre=scale,inputUnits=plan.units,
                width=u-x,depth=v-z,level=0,ceiling=plan.ceiling,footprint=list(floor.exterior.coords)[:-1],
                walls=walls,rooms=rooms,furniture=furniture,light=1,warnings=plan.warnings,notes=plan.notes)

def place(rooms,polygons,lines,walls):
    items=[]
    occupied=[l.buffer(w['t']/2+.08) for l,w in zip(lines,walls)]
    for l,w in zip(lines,walls):
        occupied.extend(l.interpolate(o['p']).buffer(o['w']/2+.62) for o in w['o'] if o['k']=='d')
    for r,p in zip(rooms,polygons):
        name=r['n'].lower()
        spec=next((v for k,v in [('bed',('bed',2,1.6)),('living',('sofa',2,.9)),('lounge',('sofa',2,.9)),
            ('dining',('table',1.4,.8)),('kitchen',('cabinet',1,.45)),('study',('table',1.4,.8))] if k in name),None)
        if not spec:continue
        t,w,d=spec
        for a,b in [(x,y) for y in (.16,.84,.24,.76,.5) for x in (.5,.41,.59,.25,.75)]:
            x,z=r['x']+a*r['w'],r['z']+b*r['d']
            rect=box(x-w/2,z-d/2,x+w/2,z+d/2)
            if p.contains(rect) and not any(o.intersects(rect) for o in occupied):
                items.append(dict(id=str(uuid4()),x=x,z=z,t=t,r=0,c='#b59f87'))
                occupied.append(rect)
                break
    return items


