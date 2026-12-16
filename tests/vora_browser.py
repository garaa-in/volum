from scene_checks import scene
import browser,time,subprocess,urllib.request,statistics
from playwright.sync_api import sync_playwright

def check():
 with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1366,'height':850})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:140]))
    p.set_default_timeout(6000)
    p.goto(browser.url)
    ev=p.evaluate
    p.click('#voOrb')
    p.fill('#voText','Scroll down.')
    p.press('#voText','Enter')
    p.wait_for_function('scrollY>0')
    assert ev('document.querySelector("#vora").dataset.state==="completed"')
    p.wait_for_timeout(500)
    p.click('#voMic')
    p.wait_for_timeout(1300)
    print('microphone',p.inner_text('#voAnswer'))
    p.click('#voStop')
    assert not errors,errors
    if 'scene' in __import__('sys').argv:scene(p)
    p.add_init_script("window.SpeechRecognition=window.webkitSpeechRecognition=undefined")
    p.reload()
    p.click('#voOrb')
    assert p.is_disabled('#voMic') or p.input_value('#voSource')=='local'
    p.set_viewport_size({'width':375,'height':780})
    assert ev('document.querySelector("#voPanel").getBoundingClientRect().left>=0')
    assert not errors,errors
    b.close()
    print('Assistant browser checks passed')

if __name__=='__main__':
 p=subprocess.Popen(['.venv/Scripts/python.exe','-m','uvicorn','backend.app.main:app','--port',browser.port,'--log-level','warning'])
 try:
    for _ in range(40):
        if p.poll() is not None:raise RuntimeError('Port unavailable')
        try:urllib.request.urlopen(browser.url+'/health',timeout=.5);break
        except OSError:time.sleep(.3)
    check()
 finally:p.terminate();p.wait()

