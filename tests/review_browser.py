"""Exercise the two-point scale, paste, edits and drag/drop on a local server."""
import base64,io
import browser
from playwright.sync_api import sync_playwright
from tests.plans import plan

def review():
 with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1200,'height':850})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:90]))
    p.set_default_timeout(20000)
    p.goto(browser.url)
    p.click('nav [data-v="studio"]')
    def load(kind,event):
        f=io.BytesIO();plan(kind).save(f,'JPEG',quality=92)
        p.evaluate("""([data,action])=>{
         const transfer=new DataTransfer()
         transfer.items.add(new File([Uint8Array.from(atob(data),s=>s.charCodeAt(0))],'house.jpg',{type:'image/jpeg'}))
         const ev=action==='paste'?new ClipboardEvent(action,{clipboardData:transfer}):new DragEvent(action,{dataTransfer:transfer})
         ;(action==='paste'?document:document.querySelector('#drop')).dispatchEvent(ev)
        }""",[base64.b64encode(f.getvalue()).decode(),event])
        p.wait_for_function("document.querySelector('#analysisStatus').textContent.includes('wall proposals')")
    load('dimension','paste')
    assert 'KITCHEN' in p.inner_text('#analysisStatus')
    p.fill('#distance','6')
    p.click('[data-tool=scale]')
    p.locator('#bp').scroll_into_view_if_needed()
    box=p.locator('#bp').bounding_box()
    def click(x,z):p.mouse.click(box['x']+box['width']*x/900,box['y']+box['height']*z/560)
    click(93,94);click(653,94)
    assert abs(float(p.input_value('#ss'))-93.33)<1
    p.click('#checkPlan')
    assert p.locator('#rooms input').first.input_value()=='KITCHEN'
    p.fill('#rooms input','Dining room')
    p.check('#confirmPlan')
    p.click('#gen')
    p.wait_for_selector('#v-work.on')
    assert p.evaluate("P.rooms[0].n==='Dining room'&&Math.abs(P.width-6)<.05")
    p.click('nav [data-v="studio"]')
    load('blank','drop')
    assert p.is_disabled('#gen')
    assert p.evaluate("S.tr.length===0")
    print('JPEG paste, OCR, calibration, room rename, blank drop and confirmation passed.',errors)
    assert not errors
    b.close()
if __name__=='__main__':
    import subprocess,sys,time,urllib.request
    p=subprocess.Popen(['.venv/Scripts/python.exe','-m','uvicorn','backend.app.main:app','--port',browser.port,'--log-level','warning'])
    try:
        for _ in range(40):
            if p.poll() is not None:raise RuntimeError('Port unavailable')
            try:urllib.request.urlopen(browser.url+'/health',timeout=.5);break
            except OSError:time.sleep(.3)
        review()
    finally:p.terminate();p.wait()
