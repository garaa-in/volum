from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1360,'height':800},reduced_motion='reduce')
    p.set_default_timeout(7000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:140]))
    p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'))
    p.click('header .logo')
    Path('.cache').mkdir(exist_ok=True)
    assert p.locator('#stage').evaluate('e=>getComputedStyle(e).backgroundColor===getComputedStyle(document.body).backgroundColor')
    for i in [1,2,3,4,5,0]:
        p.locator('#gObjects button').nth(i).click()
        if i==2:p.screenshot(path='.cache/gear.png')
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_timeout(400);p.screenshot(path='.cache/mobile.png')
    p.locator('#gObjects button').last.click()
    p.click('#heroLinks [data-v=genesis]')
    p.click('#gSource details:has(#gLibrary) summary')
    p.click('#gLibrary button:has-text("Flange")')
    p.wait_for_selector('#gBuild')
    p.click('#gBuild')
    p.wait_for_selector('#gCanvas')
    p.locator('#gViewport').scroll_into_view_if_needed()
    p.screenshot(path='.cache/mobile-model.png')
    assert p.evaluate('innerWidth>=document.documentElement.scrollWidth')
    p.set_viewport_size({'width':1340,'height':800})
    p.wait_for_timeout(440);p.screenshot(path='.cache/model.png')
    print(errors)
    assert not errors
    b.close()