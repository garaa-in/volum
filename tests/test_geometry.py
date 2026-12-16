import pytest
from fastapi import HTTPException
from backend.app.geometry import Plan,generate

def drawing(corners,extra=()):
    return [dict(a=a,b=b) for a,b in zip(corners,corners[1:]+corners[:1])]+list(extra)
def test_scale_topology():
    rect=drawing([(0,0),(600,0),(600,400),(0,400)])
    l=drawing([(0,0),(600,0),(600,200),(340,200),(340,400),(0,400)])
    assert generate(Plan(walls=rect,scale=100))['rooms'][0]['area']==24
    assert generate(Plan(walls=l,scale=100))['rooms'][0]['area']==18.8
    assert generate(Plan(walls=l,scale=50))['rooms'][0]['area']==75.2
    for bad in [rect[:-1],rect+[rect[0]],rect+[dict(a=[0,600],b=[200,600])]]:
        with pytest.raises(HTTPException):generate(Plan(walls=bad,scale=100))
    r=generate(Plan(walls=rect+[dict(a=[300,0],b=[300,400],o=[dict(k='d',p=200,w=90)])],scale=100,names=['Living','Bedroom'],furnish=True))
    assert len(r['rooms'])==2 and r['walls'][-1]['role']=='interior'
    assert r['walls'][-1]['o'][0]['w']==.9 and r['furniture']
    with pytest.raises(HTTPException):generate(Plan(walls=rect+[dict(a=[300,0],b=[300,400],o=[dict(k='d',p=20,w=90)])],scale=100))
