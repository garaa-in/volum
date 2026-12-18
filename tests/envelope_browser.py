"""Synthetic guest envelope smoke. Set VOLUM_TEST_URL for the approved site."""
from io import BytesIO
import json
import os
import struct
import time
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright, expect


def drawing(gap):
    sheet = Image.new('RGB', (720, 540), 'white')
    if gap:
        ink = ImageDraw.Draw(sheet)
        ink.rectangle((65, 82, 650, 459), fill='#25445b')
        ink.rectangle((230, 205, 230+gap, 468), fill='white')
    buf = BytesIO()
    sheet.save(buf, 'PNG')
    return dict(name='same-name.png', mimeType='image/png', buffer=buf.getvalue())


def export(fmt):
    page.select_option('#eFormat',fmt)
    with page.expect_download(timeout=24000) as record:
        page.click('#eExport')
    return record.value.path().read_bytes()


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(reduced_motion='reduce', viewport=dict(width=1440,height=860))
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)[:70]))
    page.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'),timeout=110000)
    page.click('nav [data-v=studio]')
    widths = []
    for gap in [140,260]:
        start = time.monotonic()
        page.select_option('#scanMode','3')
        page.set_input_files('#file',drawing(gap))
        page.wait_for_selector('#eChecked',timeout=96000)
        print('Scan',gap,round(time.monotonic()-start,2),flush=True)
        assert page.input_value('#ef-width')==''
        page.click('#eBuild')
        expect(page.locator('#eError')).to_contain_text('tick')
        page.fill('#ef-width','60')
        page.fill('#ef-levels','5')
        page.fill('#ef-height','18')
        page.fill('#ef-drop','1')
        page.check('#eChecked')
        page.click('#eBuild')
        page.wait_for_selector('#eView')
        widths.append(page.evaluate('Envelope.state.model.R-Envelope.state.model.L'))
        assert page.evaluate("""()=>{
         const m=Envelope.state.model
         const ray=new T.Raycaster(new T.Vector3((m.L+m.R)/2,100,-8),new T.Vector3(0,-1,0))
         m.building.updateMatrixWorld(true)
         return !ray.intersectObjects(m.parts,true).length &&
          m.zones[2][2]===4 && m.zones[0][2]===5 &&
          !m.parts.some(g=>g.name==='Main block · slab 5')
        }""")
        assert 'Viewing floor' in page.evaluate("Vora.execute('show the third floor')")
        page.select_option('#eView','iso')
        if gap==140:
            page.click('[data-view=wire]')
            assert page.evaluate('Envelope.state.wire')
            page.click('[data-view=wire]')
            page.click('[data-view=section]')
            assert page.evaluate('Envelope.state.section')
            page.click('[data-view=section]')
            page.select_option('#eView','explode')
            assert page.evaluate('Envelope.state.model.parts.some(g=>g.position.y>20)')
            page.select_option('#eView','iso')
            page.click('#eStart')
            page.wait_for_timeout(620)
            page.click('#ePlay')
            assert page.evaluate('Envelope.state.t>0&&!Envelope.state.playing')
            page.locator('#eScrub').fill('1000')
            page.fill('#ef-height','20')
            page.click('#eBuild')
            assert page.evaluate('Envelope.state.model.top===4')
            page.click('#eUndo')
            assert page.evaluate('Envelope.state.model.top===3.6')
            assert json.loads(export('json'))['parameters']['height']==18
            assert json.loads(export('gltf'))['meshes']
            assert b'\nf ' in export('obj')
            stl=export('stl')
            assert len(stl)==84+50*struct.unpack_from('<I',stl,80)[0]
            assert max(Image.open(BytesIO(export('large'))).size)==3840
            print('Motion, views, history and JSON, glTF, OBJ, STL, PNG validated', flush=True)
        data=export('glb')
        assert data[:4]==b'glTF' and len(data)==int.from_bytes(data[8:12],'little')
        meta=json.loads(data[20:20+int.from_bytes(data[12:16],'little')])
        assert len(meta['meshes'])>12
        page.click('#eClose')
    print('Court widths in metres',widths,flush=True)
    assert widths[1]-widths[0]>10
    page.set_input_files('#file',drawing(0))
    expect(page.locator('#analysisStatus')).to_contain_text('No clear closed outline',timeout=40000)
    assert page.is_disabled('#gen') and page.is_hidden('#env')
    assert not errors,errors
    print('Blank rejected, no viewport substituted')
    browser.close()