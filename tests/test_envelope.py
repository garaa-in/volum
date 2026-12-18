import cv2 as cv
import numpy as np
import pytest
from backend.app.envelope import locate, elevation, cores


def shape(gap=100):
    a=np.full((370,520),255,np.uint8)
    cv.rectangle(a,(45,60),(460,320),22,-1)
    cv.rectangle(a,(145,144),(145+gap,335),255,-1)
    return a


@pytest.mark.parametrize('turn',range(4))
def test_court_changes_with_source(turn):
    values=[]
    for gap in (100,165):
        result=locate(np.rot90(shape(gap),turn),True)
        assert (result['turn']+turn)%4==0
        l,r,d=result['court']
        assert abs(d-84)<3
        values.append(r-l)
    assert values[1]-values[0]==65


def test_outline():
    assert locate(np.zeros((250,350),np.uint8)) is None
    assert locate(np.full((250,350),255,np.uint8)) is None
    a=shape()
    cv.rectangle(a,(45,60),(460,320),0,-1)
    assert locate(a,True) is None
    assert locate(a)['kind']=='outline'
    cv.rectangle(a,(230,155),(501,350),255,-1)
    assert len(locate(a)['outline'])==6


def test_elevation():
    im=np.full((380,700),255,np.uint8)
    cv.rectangle(im,(50,50),(650,290),0,3)
    assert elevation(im) is None
    for j in range(6):
        for x in (72,104,570,600):
            cv.rectangle(im,(x,66+j*38),(x+24,84+j*38),40,-1)
    assert elevation(im)['rows']==6
    assert cores(im,100,560,120)==[]


def test_dimension_table():
    from backend.app.envelope import schedule
    text = '''MODEL DIMENSIONS
Building width 60 m
Building depth 40 m
Building height 16 m
Storeys 4
Centre drop 1'''
    assert schedule(text)['height'] == 16
    assert schedule(text+'\nBuilding width 25 m') is None
    assert schedule(text.replace('16 m','120 m')) is None
    assert schedule(text.replace('Building height','Site height')) is None
    assert schedule(text.replace('Storeys 4','Storeys 0')) is None
