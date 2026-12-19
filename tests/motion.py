"""Scrub the real pinned timeline forward and backward, then navigate with the keyboard."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
url=os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8917')
Path('.cache').mkdir(exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1360,'height':800})
    # Poll via the test runner. Production CSP prohibits in-page eval.
    def until(expression,arg=None):
        import time
        end=time.monotonic()+10
        while not p.evaluate(expression,arg):
            if time.monotonic()>end:raise AssertionError(expression)
            p.wait_for_timeout(50)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:140]))
    p.set_default_timeout(9500)
    p.goto(url,timeout=120000)
    ev=p.evaluate
    assert not errors,errors
    until("!opening")
    assert ev("!!story && !!vr")
    p.reload()
    assert not ev('opening')
    def scrub(i):
        ev('i=>scrollToPose(chapters[i][3])',i)
        until("i=>current===i && Math.abs(progress-chapters[i][3])<.0015",arg=i)
    for n in [1,2,3,4,5,6,7,8,9]:
        scrub(n)
        if n==5: assert ev('utilities.visible')
        if n in [5,7,8,9]:p.screenshot(path=f'.cache/stage{n}.jpg')
        print(n,ev('[progress.toFixed(3), vr.info.render.calls]'),flush=True)
    p.click('#enterHome')
    until('walkHome')
    p.keyboard.down('w');p.wait_for_timeout(300);p.keyboard.up('w')
    assert ev('person.z<.02')
    p.click('#exitHome')
    scrub(4)
    assert ev('!walkHome && !utilities.visible')
    p.click('#explore')
    p.mouse.move(900,410);p.mouse.down();p.mouse.move(1000,459,steps=5);p.mouse.up()
    p.mouse.wheel(0,-120)
    p.wait_for_timeout(400)
    assert ev("exploring&&free.zoom<1&&Math.abs(free.a)>.1")
    p.click('#explore')
    until('!exploring&&Math.abs(free.a)<.01')
    ev("window.scrollTo(0,0)")
    until('progress<.001')
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_timeout(800)
    p.screenshot(path='.cache/stagePhone.jpg')
    assert ev('innerWidth>=document.documentElement.scrollWidth')
    scrub(9)
    p.screenshot(path='.cache/stagePhone9.jpg')
    ev('sessionStorage.clear()')
    p.reload()
    p.click('#skip')
    assert not ev('opening')
    assert not errors,errors
    print('Journey, reverse, walk, manual, resume, mobile and skip passed')
    b.close()
