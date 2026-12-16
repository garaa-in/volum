"""Smoke test launched from repo root with system Python, Playwright and Chrome."""
from pathlib import Path
import json,struct
from PIL import Image
import io,time,subprocess,sys,urllib.request
sys.path.insert(0,str(Path.cwd()))
from playwright.sync_api import sync_playwright
from tests.plans import plan
port='8916'
url='http://127.0.0.1:'+port
def run():
 with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1440,'height':900})
    p.set_default_timeout(7000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:140]))
    p.goto(url)
    ev=p.evaluate
    try:
        for kind,fmt,mime in [('L','PNG','image/png'),('rooms','PDF','application/pdf')]:
            p.click('nav [data-v="studio"]')
            f=io.BytesIO()
            plan(kind).save(f,fmt)
            p.set_input_files('#file',dict(name='test.'+fmt.lower(),mimeType=mime,buffer=f.getvalue()))
            p.wait_for_function("!document.querySelector('#review').hidden && document.getElementById('analysisStatus').innerText.includes('wall proposals')",timeout=55000)
            print(p.inner_text('#analysisStatus')[:170],flush=True)
            p.fill('#distance','6')
            p.click('#spanX')
            p.click('#checkPlan')
            p.wait_for_selector('#rooms input')
            p.check('#confirmPlan')
            p.click('#gen')
            p.wait_for_selector('#v-work.on')
            p.wait_for_timeout(900)
            print(kind,ev("[P.width,P.depth,P.rooms.length,P.walls.length,root.children[0].geometry.type,P.rooms.map(r=>r.area),P.walls.flatMap(w=>w.o.map(o=>o.k))]"),flush=True)
            assert ev("P.src==='review'&&Math.abs(P.width-6)<.01&&PM.all().some(q=>q.id===P.id)")
            if kind=='L':assert ev("P.rooms[0].area<22 && !clearAt(P,P.rooms[0].x+5,P.rooms[0].z+3)")
            else:assert ev("P.rooms.length===2")
            assert ev("!document.querySelector('#vp input').parentNode.hidden")
            p.click('#bSave')
        assert ev("async()=>{await Vora.execute('Add a subtle green glow around the ceiling');return P.rooms.every(r=>r.accent)}")
        assert ev("async()=>{await Vora.execute('Undo the last change');return P.rooms.every(r=>!r.accent)}")
        assert ev("P.walls.some(w=>w.o.some(o=>o.k==='d'&&clearAt(P,w.a[0],w.a[1]+o.p)&&!clearAt(P,w.a[0],w.a[1]+.25)))")
        ev("view('top');view('outside');walk()");p.wait_for_timeout(650)
        assert ev("walking && G.ph===1.68")
        p.keyboard.down('w');p.wait_for_timeout(350);p.keyboard.up('w')
        ev("view('reset');CM.run('Change the flooring to walnut wood.')")
        assert ev("!walking && P.rooms.every(r=>r.f==='walnut')")
        assert ev("CM.run('Add a sofa near the window.')==='Placed beside a window.'")
        assert ev("changePiece({size:.8});changePiece({t:'chair'});P.furniture.some(f=>f.size===.8&&f.t==='chair')")
        for selector in ['#bJson','#saveGlb','#savePreview','#saveReport','#bObj']:
            with p.expect_download(timeout=12000) as download:p.click(selector)
            data=Path(download.value.path()).read_bytes()
            if selector=='#bJson':assert json.loads(data)['schemaVersion']==1
            if selector=='#saveGlb':
                magic,version,length,n,typ=struct.unpack('<5I',data[:20])
                assert magic==0x46546c67 and version==2 and len(data)==length
                gltf=json.loads(data[20:20+n])
                assert gltf['meshes'] and gltf['accessors'] and gltf['buffers']
            if selector=='#savePreview':Image.open(io.BytesIO(data)).verify()
            if selector=='#saveReport':assert 'Floor area' in data.decode()
            if selector=='#bObj':assert b'v ' in data and b'f ' in data
            print(selector,len(data))
        ev("go('studio')")
        with p.expect_download() as download:p.click('#compare')
        Image.open(download.value.path()).verify()
        p.set_viewport_size({'width':390,'height':844})
        ev("go('studio')")
        p.wait_for_timeout(400)
        print('mobile width',ev('[innerWidth,document.documentElement.scrollWidth]'))
        assert not errors,errors
    finally:
        print('errors',errors[:4],p.locator('#calibration').inner_text(timeout=1500) if p.locator('#calibration').count() else 'no form',p.locator('#toast').inner_text()[:140],flush=True)
        b.close()
if __name__=='__main__':
 server=subprocess.Popen([str(Path('.venv/Scripts/python.exe').resolve()),'-m','uvicorn','backend.app.main:app','--port',port,'--log-level','warning'])
 try:
    for _ in range(40):
        if server.poll() is not None:raise RuntimeError('Port unavailable')
        try:urllib.request.urlopen(url+'/health',timeout=.5);break
        except OSError:time.sleep(.3)
    run()
 finally:server.terminate();server.wait()
