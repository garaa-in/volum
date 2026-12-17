"""Fresh drawings, no sample ids. VOLUM_TEST_URL for deployed smoke."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,re,sys
def drawing(title,marks,w=100,h=80):
    return dict(name='unseen.svg',mimeType='image/svg+xml',buffer=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}mm" height="{h}mm" viewBox="0 0 {w} {h}"><text>{title}</text>{marks}</svg>'.encode())
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 errors=[]
 p.on('response',lambda r:print('HTTP',r.status,r.url.split('/')[-1],flush=True) if r.status>=400 else None)
 p.on('pageerror',lambda e:errors.append(str(e)[:170]))
 p.on('console',lambda m:print('console',m.text[:160]) if m.type=='error' else None)
 p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'),timeout=100000)
 p.set_default_timeout(15000)
 p.click('nav [data-v=genesis]')
 ev=p.evaluate
 state=lambda:ev('Genesis.state()')
 def cmd(s):
    out=p.evaluate("s=>Vora.execute(s)",s)
    print(s,out[:100],flush=True)
    return out
 def upload(files):
    with p.expect_response(lambda r:'analyze?' in r.url) as response:p.set_input_files('#gFile',files)
    assert response.value.status==202,response.value.status
    p.locator('#gStatus').filter(has_text=re.compile('Check the contours|VØRA|Approximate|Views aligned|^(?!.*Reading).*rejected')).wait_for(timeout=85000)
 def build():
    p.click('#gBuild')
    p.locator('#gStatus').filter(has_text=re.compile('Solid verified')).wait_for()
    assert state()['triangles']>0
    print(state()['triangles'],state()['bounds'],flush=True)
 try:
    upload(drawing('Sphere diameter 46 mm','<circle cx="45" cy="40" r="23"/>'))
    build()
    assert abs(state()['bounds'][1][0]-.023)<1e-5
    cmd('Make this sphere 50 millimetres in diameter')
    assert abs(state()['bounds'][1][0]-.025)<1e-5
    cmd('Show me the top view')
    cmd('Make the object transparent')
    assert state()['opacity']<1
    cmd('Undo the last operation')
    assert state()['opacity']==1
    directory=Path('.cache/exports');directory.mkdir(exist_ok=True,parents=True)
    for ext in ['stl','obj','glb','gltf','json','svg','png','pdf','dxf']:
        with p.expect_download() as dl:
            p.select_option('#gFormat',ext);p.click('#gExport')
        dl.value.save_as(directory/('test.'+ext))
    upload([drawing('Front','<rect width="42" height="73"/>'),drawing('Top','<circle cx="35" cy="35" r="21"/>')])
    build()
    assert all(abs(x-y)<.00001 for x,y in zip(state()['bounds'][1],[.021,.0365,.021]))
    upload(drawing('Bracket depth 7 mm','<path d="M0 0H30V48H96V78H0Z"/><circle cx="12" cy="22" r="6"/><circle cx="75" cy="61" r="8"/>'))
    build()
    assert '2 holes' in p.inner_text('#gTree')
    assert state()['triangles']>300
    if 'samples' in sys.argv:
        p.locator('#gLibrary [aria-expanded=false]').click()
        for i in range(12):
            with p.expect_response(lambda r:'analyze?' in r.url):p.locator('#gLibrary button').nth(10+i*2).click()
            p.locator('#gStatus').filter(has_text=re.compile('Check the contours|Approximate|VØRA')).wait_for()
            print(i,p.inner_text('#gInfo')[:65],flush=True)
            build()
    if not os.getenv('VOLUM_TEST_URL'):
        upload([drawing('Front','<rect width="40" height="50"/>'),drawing('Top','<rect width="45" height="50"/>')])
        p.click('#gBuild')
        p.locator('#gStatus.error').filter(has_text='Contradictory').wait_for()
        assert state().get('triangles') is None
        p.fill('#gWidth1','40');p.press('#gWidth1','Tab')
        build()
        assert 'Drill' in cmd('Create four equally spaced holes')
        p.fill('#gDrill','4');p.fill('#gPitch','26')
        cmd('Create four equally spaced holes')
        assert '4 drills' in p.inner_text('#gReport')
        p.fill('#gSnap','5');p.fill('#gX','7');p.press('#gX','Tab')
        build()
        assert abs(state()['bounds'][1][0]-.025)<.00001
        from math import sin,cos,pi
        pts=' '.join(f'{50+(46 if i%4<2 else 37)*cos(i*pi/34)},{50+(46 if i%4<2 else 37)*sin(i*pi/34)}' for i in range(68))
        upload(drawing('Gear depth 9 mm',f'<polygon points="{pts}"/><circle cx="50" cy="50" r="11"/>',100,100))
        build()
        assert '1 holes' in p.inner_text('#gTree')
        cmd('Rotate the model by 90 degrees')
        assert state()['rotation']==90
        upload(drawing('','<circle cx="25" cy="25" r="19"/>'))
        assert 'sphere' in cmd('Generate the model')
        cmd('Make it a sphere')
        assert state()['triangles']>0
        upload(drawing('Furniture depth 35 mm','<rect width="200" height="8"/><rect x="6" y="10" width="9" height="100"/><rect x="170" y="10" width="9" height="100"/>',202,115))
        build();cmd('Separate the components')
        assert state()['exploded'] and state()['parts']==3
        p.set_input_files('#gFile',drawing('','<script>throw Error(5)</script>'))
        p.wait_for_selector('#gStatus.error')
        assert p.is_disabled('#gBuild')
        assert 'previous drawing' in cmd('Generate the model').lower()
        p.click('#gPrevious')
        assert state()['parts']==3
    p.set_viewport_size({'width':390,'height':844})
    assert ev('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    print('Passed')
 finally:
    print(errors,p.inner_text('#gStatus')[:170])
    b.close()