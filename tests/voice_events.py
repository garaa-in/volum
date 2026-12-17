"""Stub browser SpeechRecognition events, not actual microphone recognition."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
 p=b.new_page(reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:120]))
 p.add_init_script("""window.SpeechRecognition=class{
  start(){window.inputSpeech=this} stop(){} abort(){}
  send(text,final){const row=[{transcript:text}];row.isFinal=final;this.onresult({results:[row]})}
 }""")
 p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'),timeout=90000)
 p.click('#voOrb')
 def say(s):
  p.click('#voMic')
  p.evaluate("s=>{inputSpeech.send(s,false);inputSpeech.send(s,true);inputSpeech.send(s,true);inputSpeech.onend()}",s)
  p.wait_for_selector('#vora[data-state="completed"]')
  print(p.inner_text('#voAnswer'))
 say('Open my project')
 n=p.evaluate('P.furniture.length')
 say('Add a wooden table in the living room')
 assert p.evaluate('P.furniture.length')==n+1
 p.click('#voUndo')
 assert p.evaluate('P.furniture.length')==n
 say('Open the sample plans')
 p.click('#voClose')
 p.set_input_files('#file',dict(name='invalid.pdf',mimeType='application/pdf',buffer=b'bad signature'))
 p.locator('#analysisStatus').filter(has_text='matching file format').wait_for()
 assert p.is_disabled('#gen')
 for width in (390,768):
  p.set_viewport_size({'width':width,'height':844})
  p.wait_for_timeout(250)
  print(width,p.evaluate('[innerWidth,document.documentElement.scrollWidth]'))
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors
 b.close()
