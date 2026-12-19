"""Local UI recovery with synthetic responses and an actual PNG export."""
from io import BytesIO
from pathlib import Path
import os
from PIL import Image
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1440,'height':850},reduced_motion='reduce')
    p.set_default_timeout(9500)
    # Poll via the test runner. Production CSP prohibits in-page eval.
    def until(expression,arg=None):
        import time
        end=time.monotonic()+10
        while not p.evaluate(expression,arg):
            if time.monotonic()>end:raise AssertionError(expression)
            p.wait_for_timeout(50)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:120]))
    p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8918'),timeout=100000)
    p.click('nav [data-v=studio]')
    attempts=[]
    def reject(route):
        attempts.append(len(route.request.post_data_buffer))
        route.fulfill(status=503,body='Service unavailable')
    p.route('**/api/blueprints/analyze**',reject)
    p.set_input_files('#file','frontend/sheets/bungalow-1.png')
    until("document.querySelector('#analysisStatus').innerText.includes('retained')")
    p.get_by_text('Retry with detailed scan',exact=True).click()
    until("document.querySelector('#analysisStatus').innerText.includes('retained')")
    assert len(attempts)==2 and attempts[0]==attempts[1]>0
    p.click('nav [data-v=work]')
    p.go_back()
    p.wait_for_selector('#v-studio.on')
    p.go_forward()
    p.wait_for_selector('#v-work.on')
    p.select_option('#workspaceQuality','high')
    assert p.input_value('#renderQuality')=='high'
    p.get_by_text('Save view',exact=True).click()
    p.evaluate("view('top')")
    p.get_by_text('Recall',exact=True).click()
    assert p.evaluate('G.ph>.05')
    with p.expect_download() as png:p.click('#savePreview8k')
    im=Image.open(BytesIO(Path(png.value.path()).read_bytes()))
    assert im.size==(1920,1080)
    im.verify()
    assert not errors,errors
    print('503 retry, navigation history, quality, bookmark and 1080p capture passed')
    b.close()
