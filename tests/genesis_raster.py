"""Exercise the actual upload action and text assistant with a synthetic PNG."""
import os
from io import BytesIO
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright

im=Image.new('RGB',(1024,760),'white')
d=ImageDraw.Draw(im)
d.ellipse((262,90,762,590),outline='black',width=5)
try:font=ImageFont.truetype('arial.ttf',42)
except OSError:font=ImageFont.truetype('DejaVuSans.ttf',42)
d.text((285,655),'Sphere diameter 60 mm',fill='black',font=font)
buf=BytesIO()
im.save(buf,'PNG')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:140]))
    p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'),timeout=110000)
    try:
        with p.expect_file_chooser(timeout=8000) as fc:
            p.locator('#copy button').first.click()
        fc.value.set_files(dict(name='labelled.png',mimeType='image/png',buffer=buf.getvalue()))
        p.wait_for_selector('#v-genesis.on',timeout=7000)
        p.wait_for_selector('#gBuild',timeout=112000)
        assert p.input_value('#gOp')=='sphere' and float(p.input_value('#gW'))==60
        p.click('#gBuild')
        p.wait_for_selector('#gCanvas')
        assert abs(p.evaluate('Genesis.state().bounds[1][0]')-.03)<.00001
        p.click('#voOrb')
        prompt=p.locator('#voPanel form input').first
        prompt.fill('Make this sphere 64 mm in diameter and then change the material to brass')
        prompt.press('Enter')
        p.locator('#gMat option:checked').filter(has_text='Brass').wait_for(state='attached',timeout=29000)
        assert abs(p.evaluate('Genesis.state().bounds[1][0]')-.032)<.00001
        print('PNG 60 mm -> 64 mm brass via typed command')
        assert not errors
    finally:
        print(errors,p.inner_text('#gStatus')[:120],p.inner_text('#voAnswer')[:150])
        b.close()
