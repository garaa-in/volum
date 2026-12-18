import os, time
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
 p=b.new_page(reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'),timeout=100000)
 p.click('nav [data-v=studio]')
 p.select_option('#scanMode',os.getenv('VOLUM_QUICK','1'))
 start=time.perf_counter()
 p.set_input_files('#file','frontend/sheets/bungalow-1.png')
 p.wait_for_selector('#usePrinted',timeout=50000)
 print('Scan seconds',round(time.perf_counter()-start,2),flush=True)
 p.click('#usePrinted')
 p.wait_for_selector('#rooms input',timeout=20000)
 p.check('#confirmPlan')
 p.click('#gen')
 p.wait_for_selector('#v-work.on',timeout=20000)
 p.get_by_role('button',name='Live in It',exact=True).click()
 p.wait_for_selector('[data-summary]')
 assert p.evaluate("root.children.filter(m=>m.userData.k==='room'&&m.children.length).length")>=1
 p.get_by_role('button',name='Replay day').click()
 p.locator('[data-example] output').filter(has_text='01:00').wait_for(timeout=5000)
 p.check('[data-example] input[type=checkbox]')
 assert 'unshaded' in p.inner_text('[data-summary]')
 p.select_option('[data-source]','Measured')
 p.fill('[data-reading] input','28.5')
 assert p.evaluate("root.children.filter(m=>m.userData.k==='room').some(m=>m.children.some(c=>c.material.map.image.width===512))")
 assert 'Warm' in p.inner_text('[data-summary]')
 p.get_by_role('button',name='Live in It',exact=True).click()
 assert p.evaluate("!root.children.filter(m=>m.userData.k==='room').some(m=>m.children.length)")
 assert not errors,errors
 print('Quick scan, room review, floor labels, measured reading and cleanup passed')
