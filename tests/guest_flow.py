import sys,io,os
sys.path.insert(0,'tests')
from plans import plan
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
 p=b.new_page()
 p.on('pageerror',lambda e:print(str(e)[:130]))
 p.on('response',lambda r:print(r.status,r.url.split('/api/')[-1][:22],flush=True) if '/api/' in r.url and ('jobs' not in r.url or r.status!=200) else None)
 p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'),timeout=100000)
 print('On-device planner',p.evaluate("async()=>window.LanguageModel?LanguageModel.availability():'unsupported'"))
 def command(s):
  answer=p.evaluate("cmd=>Vora.execute(cmd)",s)
  print(s,answer,flush=True)
  return answer
 for fmt in ['PNG','JPEG','PDF','paste']:
  p.click('nav [data-v="studio"]')
  f=io.BytesIO();plan('rooms').convert('RGB').save(f,fmt if fmt!='paste' else 'PNG')
  if fmt=='paste' or fmt=='JPEG':
   p.evaluate("""([bytes,paste])=>{let d=new DataTransfer();d.items.add(new File([new Uint8Array(bytes)],paste?'plan.png':'plan.jpg',{type:paste?'image/png':'image/jpeg'}));document.querySelector('#drop').dispatchEvent(paste?new ClipboardEvent('paste',{clipboardData:d,bubbles:true}):new DragEvent('drop',{dataTransfer:d,bubbles:true}))}""",[list(f.getvalue()),fmt=='paste'])
  else:p.set_input_files('#file',dict(name='test.'+fmt.lower(),mimeType='image/png' if fmt=='PNG' else 'application/pdf',buffer=f.getvalue()))
  try:p.locator('#analysisStatus').filter(has_text="wall proposals").wait_for(timeout=112000)
  finally:print(fmt,p.inner_text('#analysisStatus')[:195],flush=True)
  p.fill('#distance','12');p.click('#spanX');p.click('#checkPlan')
  p.wait_for_selector('#rooms input',timeout=9000);p.check('#confirmPlan');assert 'generated' in command('Generate this house')
  p.wait_for_selector('#v-work.on',timeout=12000)
  print(p.evaluate('[P.src,P.rooms.length,P.walls.length,P.width]'),flush=True)
  assert p.evaluate("P.src==='review'&&P.rooms.length===2")
  if fmt=='PNG':
   command('Name room 1 living room')
   command('Add a table in the living room')
   assert p.evaluate("P.furniture.length===1 && selObj().children.length>0")
   command('Move it slightly left')
   command('Change it to dark wood')
   assert p.evaluate("P.furniture[0].finish==='dark wood'")
   command('Add four chairs around it')
   assert p.evaluate("P.furniture.length===5")
   command('Make the walls light green')
   command('Make the roof dark grey')
   assert p.evaluate("P.walls.every(w=>w.c==='#becfb3')&&roof.material.color.getHexString()==='444748'")
   command('Undo')
   command('Click the Add button')
   command('Select the fourth item')
   assert p.evaluate("P.furniture.length===6&&P.furniture.at(-1).t===document.querySelectorAll('#lib button')[3].dataset.f")
   command('Enter walkthrough')
   assert p.evaluate('walking')
   command('Exit walkthrough')
  p.reload()
 b.close()