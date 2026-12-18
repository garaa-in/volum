"""Playwright. Defaults to generated drawing and local service. Never send a real project to the hosted test."""
from pathlib import Path
from io import BytesIO
import os, json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

host=os.getenv("VOLUM_TEST_URL","http://127.0.0.1:8916")
def fixture():
    image=Image.new('RGB',(610,400),'white')
    ink=ImageDraw.Draw(image)
    ink.rectangle((40,40,580,370),fill='#123441')
    ink.rectangle((190,166,428,390),fill='white')
    buf=BytesIO()
    image.save(buf,'PNG')
    return dict(name='court.png',mimeType='image/png',buffer=buf.getvalue())

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1430,'height':870},reduced_motion='reduce')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:160]))
    p.set_default_timeout(9000)
    p.on("dialog",lambda d:d.accept())
    def click(k):p.click('#e'+k)
    def count():return p.evaluate('Envelope.pack().parameters.furniture?.length||0')
    def first():return p.evaluate('Envelope.pack().parameters.furniture[0]')
    def download(k):
        with p.expect_download(timeout=18000) as result:click(k)
        return Path(result.value.path()).read_bytes()
    try:
        p.goto(host,timeout=120000)
        p.click('nav [data-v=studio]')
        if os.getenv('VOLUM_LOCAL_INPUT'):
            assert host=='http://127.0.0.1:8916'
            p.set_input_files('#file',os.environ['VOLUM_LOCAL_INPUT'])
        else:
            p.select_option('#scanMode','3')
            p.set_input_files('#file',fixture())
            p.wait_for_selector('#eChecked',timeout=90000)
            p.fill('#ef-width','60')
            p.fill('#ef-height','20')
            p.fill('#ef-levels','5')
            p.fill('#ef-drop','1')
            p.check('#eChecked')
            click('Build')
        p.wait_for_selector('#eFurnish',timeout=16000)
        click('Furnish')
        p.select_option('#eLevel','2')
        click('Add')
        assert count()==1 and first()['type']=='Cabinet' and first()['level']==2
        p.wait_for_timeout(450)
        p.screenshot(path='.cache/furnish.png')
        orig=first()
        box=p.locator('#eScene canvas').bounding_box()
        x=box['x']+box['width']/2
        y=box['y']+box['height']/2
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x+50,y,steps=6)
        p.mouse.up()
        assert first()!=orig
        click('Turn')
        assert first()['turn']==1
        click('Fit')
        click('Relocate')
        p.wait_for_timeout(170)
        old=first()
        p.mouse.click(x,y+20)
        assert first()==old, "Opening of the court should reject placement"
        p.mouse.click(x-190,y)
        assert first()!=old, "Expected a move to the other wing"
        click('Locate')
        p.select_option('#eKind','Chair')
        click('Add')
        assert count()==2
        click('Remove')
        assert count()==1
        click('UndoItem')
        assert count()==2
        data=download('SaveItems')
        assert len(json.loads(data)['parameters']['furniture'])==2
        print("Cabinet drag, rotate, chair, delete, undo and save passed",flush=True)
        click('Done')
        p.select_option('#eFormat','glb')
        glb=download('Export')
        meta=json.loads(glb[20:20+int.from_bytes(glb[12:16],'little')])
        assert any(n.get('name','').startswith('Cabinet ') for n in meta['nodes'])
        for name,content in [('save.json',data),('model.glb',glb)]:
            click('Close')
            p.set_input_files('#file',dict(name=name,mimeType='application/octet-stream',buffer=content))
            p.wait_for_selector('#eFurnish')
            assert count()==2 and first()['turn']==1
        p.set_viewport_size(dict(width=390,height=844))
        click('Furnish')
        p.wait_for_timeout(350)
        p.screenshot(path='.cache/furnish-phone.png')
        assert p.input_value('#eLevel')=='2'
        click('Turn')
        assert first()['turn']==2
        print("GLB mesh, GLB and JSON round trips and mobile edit passed")
    finally:
        print(errors, p.locator('#eInfo').text_content()[:110],p.locator('#eError').text_content()[:110])
        b.close()
    assert not errors
