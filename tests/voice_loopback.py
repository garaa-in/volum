"""Windows-only optional integration test. Synthetic input only. No physical mic."""
from pathlib import Path
import subprocess, tempfile, time, urllib.request, wave
from playwright.sync_api import sync_playwright
import browser
import os
with tempfile.TemporaryDirectory() as tmp:
    raw=Path(tmp)/'spoken.pcm'
    wav=Path(tmp)/'input.wav'
    subprocess.run(['pwsh','-NoProfile','-Command',"""
Add-Type -AssemblyName System.Speech
$voice=New-Object System.Speech.Synthesis.SpeechSynthesizer
$stream=New-Object IO.MemoryStream
$format=[System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,16,1)
$voice.SetOutputToAudioStream($stream,$format)
$voice.Speak('Add a table in the living room.')
$voice.Dispose()
[IO.File]::WriteAllBytes($env:VOLUM_TEST_PCM,$stream.ToArray())
"""],env={**os.environ,'VOLUM_TEST_PCM':str(raw)},check=True)
    with wave.open(str(wav),'wb') as f:
        f.setparams((1,2,16000,0,'NONE','NONE'))
        f.writeframes(bytes(18000)+raw.read_bytes()+bytes(80000))
    server=subprocess.Popen(['.venv/Scripts/python.exe','-m','uvicorn','backend.app.main:app','--port',browser.port,'--log-level','warning'])
    try:
        for _ in range(40):
            if server.poll() is not None:raise RuntimeError('Port unavailable')
            try:urllib.request.urlopen(browser.url+'/health',timeout=.5);break
            except OSError:time.sleep(.3)
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+str(wav)])
            p=b.new_page()
            p.on('pageerror',lambda e:print(str(e)[:120]))
            p.goto(browser.url)
            import io
            f=io.BytesIO()
            browser.plan('rooms').save(f,'PNG')
            p.click('nav [data-v="studio"]')
            p.set_input_files('#file',dict(name='rooms.png',mimeType='image/png',buffer=f.getvalue()))
            p.locator('#analysisStatus').filter(has_text='wall proposals').wait_for(timeout=60000)
            p.fill('#distance','10');p.click('#spanX');p.click('#checkPlan')
            p.locator('#rooms input').first.fill('Living Room')
            p.check('#confirmPlan');p.click('#gen');p.wait_for_selector('#v-work.on')
            p.click('#voOrb')
            p.click('#voOptions summary')
            p.select_option('#voSource','local',timeout=3000)
            p.click('#voMic')
            p.wait_for_function("['error','completed'].includes(document.querySelector('#vora').dataset.state)",timeout=60000)
            print(p.inner_text('#voHeard'),p.inner_text('#voAnswer'),p.evaluate('[Vora.speechMs,Vora.metrics]'))
            assert p.evaluate("P.src==='review'&&P.furniture.length===1&&P.furniture[0].t==='table'&&!!selObj()&&Vora.page()==='work'")
            b.close()
    finally:
        server.terminate()
        server.wait()
