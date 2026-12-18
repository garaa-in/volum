"""Run with local service on 8916 or VOLUM_TEST_URL."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,struct,json,time

with sync_playwright() as driver:
    browser=driver.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(reduced_motion='reduce',viewport=dict(width=1440,height=850))
    p.set_default_timeout(45000 if os.getenv('VOLUM_TEST_URL') else 10000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:160]))
    def click(s):p.click('#'+s)
    def show(s):p.wait_for_selector('#'+s)
    def info(s):return p.locator('#'+s).inner_text()[:150]
    def review():
        for i in [0,1]:
            p.wait_for_selector('#usePrinted',timeout=95000)
            click('usePrinted')
            show('rooms input')
            print(i,p.locator('#rooms input').count(),p.evaluate('window.planTimes'),flush=True)
            p.check('#confirmPlan')
            click('gen')
        show('alignment')
        p.fill('#moveX','1.5')
        click('openBuilding')
        show('buildingControls')
    def check():
        assert p.evaluate("window.volumFloors.floors.size===2 && window.volumFloors.floors.get(1).x===1.5")
        print(p.evaluate("[...window.volumFloors.floors.values()].map(f=>[f.plan.name,f.plan.walls.length,f.plan.rooms.length])"))
        p.select_option('#buildingControls select','1')
        assert p.evaluate('P.level===1')
        p.evaluate("walk()")
        assert p.evaluate("walking")
        p.evaluate("view('reset')")
        click('liveButton')
        show('climatePanel')
        p.get_by_text('Compare daily routes',exact=True).click()
        p.select_option('[data-from]','0')
        p.select_option('[data-room]','1')
        p.select_option('[data-alt]','2')
        p.click('[data-compare]')
        print(p.inner_text('[data-distance]'),flush=True)
        assert p.is_enabled('[data-play]')
        assert 'unshaded' in p.text_content('[data-stops]') and '→' in p.text_content('[data-stops]')
        p.click('[data-play]')
        p.select_option('[data-person]','resident')
        p.click('[data-compare]')
        assert 'excludes rooms marked as stairs' in p.text_content('[data-distance]')
        p.select_option('[data-person]','student')
        p.click('[data-compare]')
        p.select_option('[data-source]','Measured')
        assert 'No reading' in p.text_content('[data-stops]')
        p.fill('[data-reading] input','-2.5')
        assert '-2.5' in p.text_content('[data-stops]')
        assert '-2.5' in p.text_content('[data-list]')
        click('liveButton')
        with p.expect_download(timeout=18000) as download:
            p.get_by_role('button',name='Building GLB',exact=True).click()
        data=Path(download.value.path()).read_bytes()
        assert data[:4]==b'glTF'
        metadata=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
        groups=[n for n in metadata['nodes'] if 'elevation' in n.get('extras',{})]
        assert len(groups)==2 and groups[1]['extras']['elevation']>2
        print('GLB levels verified',flush=True)
    try:
        p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'),timeout=100000)
        click('heroDuplex')
        review()
        check()
        with p.expect_download() as downloaded:
            p.get_by_role('button',name='Save plans',exact=True).click()
        path=Path(downloaded.value.path())
        p.reload()
        p.click('nav [data-v=studio]')
        p.click('#buildingSetup summary')
        p.set_input_files('#savedLevels',dict(name='test.json',mimeType='application/json',buffer=path.read_bytes()))
        show('alignment')
        click('openBuilding')
        show('buildingControls')
        assert p.evaluate("window.volumFloors.floors.size===2 && window.volumFloors.floors.get(1).x===1.5")
        p.select_option('#buildingControls select','1')
        click('liveButton')
        p.select_option('[data-source]','Measured')
        assert '-2.5' in p.text_content('[data-list]')
        p.select_option('#buildingControls select','0')
        p.wait_for_timeout(180)
        assert '-2.5' not in p.text_content('[data-list]')
        assert not errors,errors
        print('Reopened')
    finally:
        print(errors,info('levelStatus'),info('analysisStatus'),info('planStep'))
        browser.close()