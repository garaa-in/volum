import os,subprocess,sys
def test_cloud_bundle():
    code="""
from backend.app.main import app,SITE
from fastapi.testclient import TestClient
c=TestClient(app,base_url='https://volum.invalid')
assert 'microphone=(self)' in c.get('/').headers['permissions-policy']
assert 'data:audio/mpeg;base64,' not in SITE
assert 'volumSession=' in SITE and 'volumSession.getItem' in SITE
assert c.get('/api/projects/00000000-0000-0000-0000-000000000000').status_code==401
assert c.post('/api/blueprints/analyze',content=b'abc').status_code==415
from tests.test_geometry import drawing
from backend.app.projects import local
body=dict(walls=drawing([(0,0),(600,0),(600,400),(0,400)]),scale=100,confirmed=True)
assert c.post('/api/projects/validate',json=body).status_code==200
assert c.post('/api/projects/generate',json=body).json()['width']==6
assert not local
assert c.get('/health').json()['mode']=='cloud'
"""
    subprocess.run([sys.executable,'-c',code],env={**os.environ,'VOLUM_MODE':'cloud','PUBLIC_ORIGIN':'https://volum.invalid',
        'SUPABASE_URL':'https://test.invalid','SUPABASE_PUBLISHABLE_KEY':'sb_publishable_placeholder'},check=True)
