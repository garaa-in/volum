import io,time
from PIL import Image
from fastapi.testclient import TestClient
from backend.app.main import app

def client():
    c=TestClient(app,base_url='http://localhost',client=('127.0.0.1',5000))
    return c

def test_upload():
    a,b=client(),client()
    path='/api/blueprints/analyze'
    assert a.get('/health').json()['status']=='ok'
    assert a.post(path,content=b'').status_code==401
    for c in (a,b):assert c.get('/').status_code==200
    assert a.post(path,content=b'xxx').status_code==415
    assert a.post(path,content=b'',headers={'origin':'https://unrelated.invalid'}).status_code==403
    assert a.post(path,content=b'x'*10485761).status_code==413
    with a:
        im=io.BytesIO()
        Image.new('RGB',(400,300),'white').save(im,'PNG')
        r=a.post(path,content=im.getvalue(),headers={'content-type':'image/png'})
        key='/api/jobs/'+r.json()['job_id']
        assert b.get(key).status_code==404
        for _ in range(300):
            status=a.get(key).json()
            if status['stage'] in ('review','failed'):break
            time.sleep(.15)
        assert status['stage']=='review',status.get('detail')
        assert status['result']['width']==400

def test_decode():
    from backend.app.worker import decode
    for k in ('PNG','JPEG','PDF'):
        f=io.BytesIO()
        Image.new('RGB',(300,250),'white').save(f,k)
        assert decode(f.getvalue()).width>=300
def test_page_selection():
    from backend.app.worker import decode
    import pytest
    data=io.BytesIO()
    Image.new('RGB',(300,250),'white').save(data,'PDF',save_all=True,append_images=[Image.new('RGB',(300,250),'black')])
    assert decode(data.getvalue(),2).getpixel((25,25))[0]<8
    with pytest.raises(ValueError):decode(data.getvalue(),3)
