"""Metric editor document exchanged by the API, schemaVersion 1."""
from typing import Literal
from uuid import UUID
from pydantic import Field
from .geometry import Strict, Point2
from .edits import Hex,Piece,Finish,Edits

class Opening(Strict):
    k:Literal['w','d']
    p:float=Field(gt=0)
    w:float=Field(ge=.2,le=12)
    sill:float=Field(ge=0,le=3)
    top:float=Field(gt=0,le=6)
    source:Literal['gap','segmentation','manual']

class Wall(Finish):
    a:Point2
    b:Point2
    role:Literal['exterior','interior']
    t:float=Field(ge=.06,le=.6)
    o:list[Opening]=Field(max_length=16)

class Room(Strict):
    accent:Hex|None=None
    n:str=Field(max_length=48)
    f:Literal['oak','walnut','concrete','tile','marble','tatami']
    polygon:list[Point2]=Field(min_length=3,max_length=700)
    center:Point2
    x:float
    z:float
    w:float=Field(gt=0)
    d:float=Field(gt=0)
    area:float=Field(gt=0)

class Model(Strict):
    roofColor:Hex|None=None
    schemaVersion:Literal[1]
    id:UUID
    name:str=Field(min_length=1,max_length=80)
    units:Literal['m']
    axes:Literal['x-right z-down y-up']
    inputUnits:Literal['m','ft']
    pixelsPerMetre:float=Field(ge=1,le=5000)
    width:float=Field(gt=0)
    depth:float=Field(gt=0)
    ceiling:float=Field(ge=2,le=6)
    level:Literal[0]
    src:Literal['review']
    footprint:list[Point2]=Field(min_length=3,max_length=700)
    walls:list[Wall]=Field(min_length=3,max_length=180)
    rooms:list[Room]=Field(min_length=1,max_length=80)
    furniture:list[Piece]=Field(max_length=200)
    light:float=Field(ge=.3,le=1.6)
    warnings:list[str]=Field(max_length=12)
    notes:str=Field(max_length=600)
    glassTint:float=Field(default=.35,ge=.1,le=.9)
    edits:Edits|None=None
