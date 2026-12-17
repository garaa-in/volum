"""Local test against a running server, using only generated and repository-owned drawings."""
from io import BytesIO
from pathlib import Path
import time
import httpx
from PIL import Image,ImageDraw,ImageFont

url='http://127.0.0.1:8916'
a,b=(httpx.Client(base_url=url,timeout=15) for _ in range(2))
for client in (a,b):
    client.get('/').raise_for_status()
def analyze(data,content_type):
    response=a.post('/api/blueprints/analyze?engine=genesis',content=data,headers={'Content-Type':content_type})
    response.raise_for_status()
    path='/api/jobs/'+response.json()['job_id']
    assert b.get(path).status_code==404
    for _ in range(120):
        result=a.get(path).raise_for_status().json()
        if result['stage']=='failed':raise AssertionError(result['detail'])
        if result['stage']=='review':return result['result']
        time.sleep(.55)
    raise TimeoutError()
image=Image.new('RGB',(1024,760),'white')
d=ImageDraw.Draw(image)
d.ellipse((262,90,762,590),outline='black',width=5)
try:font=ImageFont.truetype('arial.ttf',42)
except OSError:font=ImageFont.truetype('DejaVuSans.ttf',42)
d.text((285,655),'Sphere diameter 60 mm',fill='black',font=font)
for format,mime in [('PNG','image/png'),('PDF','application/pdf')]:
    f=BytesIO()
    image.save(f,format)
    r=analyze(f.getvalue(),mime)
    print(format,r['dimensions'],r['category'],len(r['parts']),r['operation'],flush=True)
    assert r['parts'][0]['kind']=='circle'
    assert r['operation']=='sphere' and r['dimensions'].get('diameter')==.06
r=analyze(Path('frontend/sheets/bungalow-1.png').read_bytes(),'image/png')
print('Bungalow',r['category'],flush=True)
assert r['category']=='architecture'
print('All jobs owner-isolated')
