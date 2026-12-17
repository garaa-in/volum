import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
 p=b.new_page(reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:100]))
 p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'),timeout=95000)
 def cmd(s):
  result=p.evaluate('cmd=>Vora.execute(cmd)',s)
  print(s,result[:100],flush=True)
  return result
 try:
  cmd('Scroll to the sample plans')
  p.wait_for_selector('#samples button[data-plan]')
  for i,row in enumerate(json.loads(Path('frontend/sheets/index.json').read_text())):
   if os.getenv('LEVEL_TEST') and not row['id'].startswith('townhouse'):continue
   if os.getenv('VOLUM_TEST_URL') and i>0:break
   cmd('Open the sample plans')
   if not i:assert 'ready' in cmd('Choose the first item')
   else:p.locator('[data-plan="'+row['id']+'"]').click()
   p.locator('#analysisStatus').filter(has_text='wall proposals').wait_for(timeout=110000)
   p.click('#checkPlan')
   p.wait_for_selector('#rooms input',timeout=12000)
   p.check('#confirmPlan');cmd('Generate the house')
   actual=p.evaluate('[P.name,P.rooms.length,P.width,P.src]')
   print(actual,flush=True)
   assert actual[1]==row['rooms'] and abs(actual[2]-row['width'])<.02 and actual[3]=='review'
   if row['id'].startswith('townhouse'):
    p.evaluate("n=>{$('#levelSlot').selectedIndex=n;$('#assignFloor').click()}",row['level'])
  if not os.getenv('VOLUM_TEST_URL'):
   cmd("Select the ground floor")
   p.evaluate("$('#pullApart').click()")
   print(p.text_content('#levelMsg'),p.text_content('#floorList'))
   assert 'stack' in p.text_content('#levelMsg')
   cmd('Select the ground floor')
   assert p.evaluate('Vora.level()===0')
   cmd('Select the second floor')
   assert p.evaluate('Vora.level()===2')
   cmd('Add a bed in room 1')
   assert p.evaluate("P.furniture.length===1")
  assert not errors,errors
 finally:
  print(errors,p.inner_text('#analysisStatus')[:90],p.inner_text('#calibration')[:90])
  b.close()
