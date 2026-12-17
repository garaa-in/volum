from typing import Literal,Annotated
from pydantic import Field
from .geometry import Strict,check,Coord
Hex=Annotated[str,Field(pattern=r'^#[a-fA-F0-9]{6}$')]
class Finish(Strict):
    h:float=Field(ge=2,le=6)
    c:Hex
class Piece(Strict):
    id:str=Field(pattern=r'^[a-zA-Z0-9_-]{1,80}$')
    finish:str=Field(default="",pattern=r"^[a-z ]{0,24}$")
    size:float=Field(default=1,ge=.55,le=1.6)
    x:Coord
    z:Coord
    t:Literal['bed','sofa','chair','table','lamp','plant','cabinet']
    c:Hex
    r:float=Field(ge=-10000,le=10000)
class Edits(Strict):
    roofColor:Hex|None=None
    names:list[Annotated[str,Field(min_length=1,max_length=48)]]=Field(default_factory=list,max_length=80)
    accents:list[Hex | None]=Field(default_factory=list,max_length=80)
    glassTint:float=Field(default=.35,ge=.1,le=.9)
    walls:list[Finish]=Field(max_length=180)
    furniture:list[Piece]=Field(max_length=200)
    floors:list[Literal['oak','walnut','tile','marble','concrete','tatami']]=Field(max_length=80)
    light:float=Field(ge=.3,le=1.6)
def apply_edits(model,edits):
    check(len(model['walls'])==len(edits.walls) and len(model['rooms'])==len(edits.floors),'Reopen the current layout before editing.')
    for wall,change in zip(model['walls'],edits.walls):
        check(all(o['top']<=change.h for o in wall['o']),'Opening above wall height.')
        wall.update(change.model_dump())
    for room,finish in zip(model['rooms'],edits.floors):room['f']=finish
    if edits.roofColor:model['roofColor']=edits.roofColor
    if edits.names:
        check(len(edits.names)==len(model['rooms']),'Check room names.')
        for room,name in zip(model['rooms'],edits.names):room['n']=name
    if edits.accents:
        check(len(edits.accents)==len(model['rooms']),'Check room lighting.')
        for room,color in zip(model['rooms'],edits.accents):room['accent']=color
    model['glassTint']=edits.glassTint
    model.update(light=edits.light,furniture=[f.model_dump() for f in edits.furniture],edits=edits.model_dump())
    return model
