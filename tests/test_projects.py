from tests.test_upload import client
from tests.test_geometry import drawing

def test_project_routes():
    a,b=client(),client()
    a.get('/');b.get('/')
    body=dict(walls=drawing([(0,0),(600,0),(600,400),(0,400)]),scale=100)
    path='/api/projects/'
    assert a.post(path+'validate',json=body).json()['width']==6
    assert a.post(path+'generate',json=body).status_code==422
    body['confirmed']=True
    item=a.post(path+'generate',json=body).json()
    from backend.app.model import Model
    Model.model_validate(item)
    url=path+item['id']
    assert b.get(url).status_code==404
    assert a.get(url).json()['geometry']==item
    body['name']='Edited'
    assert a.patch(url,json=body).json()['name']=='Edited'
    assert a.post(url+'/export').json()['name']=='Edited'
    update=dict(walls=[dict(h=2.9,c='#abcdef')]*4,floors=['walnut'],light=.9,furniture=[])
    assert a.post(url+'/versions',json=update).json()['rooms'][0]['f']=='walnut'

    update.update(roofColor='#444748',names=['Living Room'],accents=['#82d593'],glassTint=.55,furniture=[dict(id='piece1',x=3,z=2,c='#815534',t='table',r=0,finish='walnut')])
    saved=a.post(url+'/versions',json=update).json()
    assert saved['roofColor']=='#444748' and saved['rooms'][0]['n']=='Living Room'
    assert saved['rooms'][0]['accent']=='#82d593'
    assert saved['furniture'][0]['finish']=='walnut'
    assert b.get(url).status_code==404
    assert a.get(url).json()['geometry']['glassTint']==.55
