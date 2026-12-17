"""Run against a local server or VOLUM_TEST_URL with a fresh guest context."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1260,'height':690})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:140]))
    p.on('response',lambda r:print(r.url.split('/')[-1],r.status,flush=True) if '/api/projects/' in r.url else None)
    p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'),timeout=110000)
    p.click('nav [data-v=studio]')
    p.set_input_files('#file','frontend/sheets/bungalow-1.png')
    try:
        p.locator('#analysisStatus').filter(has_text='wall proposals').wait_for(timeout=112000)
        assert p.is_disabled('#confirmPlan') and p.is_hidden('#confirmPlan')
        assert '15 m' in p.inner_text('#usePrinted')
        p.click('#gen')
        assert p.evaluate("document.activeElement.id==='usePrinted'")
        p.click('#usePrinted')
        p.wait_for_selector('#rooms input',timeout=15000)
        assert p.locator('#rooms input').count()==7
        assert not p.is_checked('#confirmPlan')
        p.click('#gen')
        assert p.evaluate("document.activeElement.id==='confirmPlan'")
        p.check('#confirmPlan')
        p.context.clear_cookies()
        p.click('#gen')
        p.wait_for_selector('#v-work.on',timeout=18000)
        assert p.evaluate("P.src==='review'&&P.rooms.length===7&&Math.abs(P.width-15)<.02&&root.children.length>=P.walls.length+7")
        print('Bungalow generated from printed width',flush=True)
        p.click('nav [data-v=studio]')
        p.fill('#distance','15')
        p.click('#spanX')
        assert p.is_disabled('#confirmPlan')
        p.fill('#sh','2.4')
        p.click('#gen')
        p.wait_for_selector('#planStep[data-error]',timeout=12000)
        assert 'Ceiling' in p.inner_text('#planStep')
        p.fill('#sh','2.8')
        p.click('#gen')
        p.wait_for_selector('#rooms input',timeout=12000)
        p.check('#confirmPlan')
        p.click('#gen')
        p.wait_for_selector('#v-work.on',timeout=12000)
        print('Manual calibration, correction and generation passed.',flush=True)
        assert not errors,errors
    finally:
        print(errors,p.inner_text('#planStep'),p.inner_text('#analysisStatus')[-90:])
        b.close()
