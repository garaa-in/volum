/* VØRA: local plans. Planner adapters produce data only, never JS or selectors. */
'use strict';
(()=>{
 const actions=new Map(),rules=[],listeners=new Set(),memories=new Map()
 let running=null,previous='home',focused=null,provider=null
 const page=()=>$('.view.on').id.slice(2)
 const fail=message=>{throw new Error(message)}
 const one=(...items)=>v=>items.includes(v)
 const number=(a,b)=>v=>Number.isFinite(v)&&v>=a&&v<=b
 const register=(name,check,run,edit=false)=>actions.set(name,{check,run,edit})
 const rule=(pattern,convert)=>rules.push([pattern,convert])
 const emit=(state,message)=>listeners.forEach(fn=>fn(state,message))
 const normalize=s=>s.toLowerCase().trim().replace(/[?!.]+$/,'').replace(/^(?:please |vora |vøra |can you |could you )+/,'')
 .replace(/^at (?:a )?(table|chair|sofa|bed|cabinet|lamp|plant) (in|inside|near) /,'add a $1 $2 ')
 .replace(/^(?:place|insert|put|bring in|create) (?!a new project)/,'add ').replace(/^add (a |the )?dining table/,'add a table').replace(/^add (a |an )?(.+?) (?:inside|into|to) (?:the )?/,'add $2 in the ')
 .replace(/^go back to (?:the )?previous page$/,'go back').replace(/^enter walkthrough$/,'take me inside the house').replace(/^change it to /,'change its material to ')
 .replace(/^(?:living room mein ek table add karo|लिविंग रूम में एक टेबल ऐड करो)$/,'add a table in the living room')
 .replace(/^(?:isko thoda left mein move karo|इसको थोड़ा लेफ्ट में मूव करो)$/,'move it slightly left')
 .replace(/^(?:bedroom ki lighting green kar do|बेडरूम की लाइटिंग ग्रीन कर दो)$/,'make bedroom lighting green')
 .replace(/^(?:house ke andar le chalo|हाउस के अंदर ले चलो)$/,'take me inside the house')
 .replace(/^(?:thoda zoom in karo|थोड़ा ज़ूम इन करो)$/,'zoom in slightly').replace(/\s+/g,' ')
 const memory=()=>{
  if(!memories.has(P.id))memories.set(P.id,{recent:[],room:null,log:[]})
  return memories.get(P.id)
 }
 const compact=()=>({floor:Vora.level?.(),controls:(typeof document.querySelectorAll==='function'?Vora.controls():[]).filter(c=>c.visible&&c.enabled).slice(0,22),selected:P.furniture?.find(f=>f.id===sel?.id)?.t,tools:[...actions.keys()].filter(k=>/^(scene|camera|query)\./.test(k)),commands:memory().log.slice(0,2).map(r=>r[0]),page:page(),project:P.id,selection:sel,view:walking?'walk':styleMode,rooms:P.rooms.map(r=>r.n),recent:memory().recent.slice(0,3)})
 function nav(target){
  if(page()!==target){previous=page();go(target)}
  if(page()!==target)fail('Wait for the page transition.')
 }
 const studio=()=>nav('work')
 const stop=()=>{running?.abort();keys.clear();inertia.x=inertia.z=0;window.endBuild?.();window.scrollTo({top:scrollY,behavior:'instant'})}
 function parse(s){
  if(page()==='genesis'&&Vora.geometryIntent){
   const tool=Vora.geometryIntent(s)
   if(tool)return tool
  }
  for(const [re,fn] of rules){
   const m=s.match(re)
   if(m){const result=fn(m,s);if(result)return result}
  }
 }
 function validate(plan){
  if(!Array.isArray(plan)||!plan.length||plan.length>10)fail('Use up to ten short commands.')
  for(const item of plan){
   if(!Array.isArray(item)||item.length!==2||!actions.get(item[0])?.check(item[1]))fail('Unsupported action or value.')
  }
  if(plan.length>1&&plan.some(([k])=>['ui.sheet','ui.ordinal','project.save','project.history','project.latest','model.generate','ui.activate','ui.fullscreen','blueprint.pick','project.new'].includes(k)))fail('Run that project or browser action separately.')
 }
 async function execute(raw){
  const start=performance.now(),s=normalize(String(raw)),timing={planning:0,provider:0,execution:0}
  if(/^(stop scrolling|stop|cancel( that)?|stop listening)$/.test(s)){stop();emit('stop','Stopped.');return 'Stopped.'}
  if(running)return 'Finish the current action or say stop.'
  const ctl=running=new AbortController(),signal=ctl.signal
  const abort=()=>{if(signal.aborted)fail('Stopped.')}
  let before,oldMem,oldSel,dirty=false,done=[],result
  try{
   emit('understanding',s)
   if(!s||s.length>450)fail('Give me a shorter command.')
   if(window.Envelope?.on){
    const result=window.Envelope.command(s)
    emit('completed',result);return result
   }
   let plan=s.split(/\s*(?:[,;]\s*(?:and\s+)?|\s+and\s+then\s+|\s+then\s+|\s+and\s+)\s*/).map(part=>parse(normalize(part)))
   if(plan.includes(undefined)){
    if(!provider)fail('Which action or object do you mean?')
    const t=performance.now(),owner=P.id,state=snap(),selection=JSON.stringify(sel)
    try{plan=await (async()=>{
      const timeout=AbortSignal.any([signal,AbortSignal.timeout(3500)])
      return Promise.race([provider.plan(s,compact(),timeout),new Promise((_,reject)=>timeout.addEventListener('abort',reject,{once:true}))])
     })()}
    catch{fail('Planner unavailable. Try a shorter command.')}
    timing.provider=performance.now()-t
    if(P.id!==owner||state!==snap()||selection!==JSON.stringify(sel)||!Array.isArray(plan)||plan.some(a=>!Array.isArray(a)||!a[0]?.match?.(/^(camera|scene|query)\./)||a[0]==='scene.remove'))fail('I need a more specific instruction.')
   }
   abort();validate(plan)
   timing.planning=performance.now()-start-timing.provider
   const exec=performance.now()
   emit('executing','Applying…')
   if(plan.length>1&&plan[0][0]==='level.select'&&plan.slice(1).every(([k])=>/^(scene|camera|query)\./.test(k))){
    const [key,arg]=plan.shift()
    done.push(actions.get(key).run(arg,signal))
   }
   if(plan.some(([key])=>actions.get(key).edit)){
    if(plan.length>1&&plan.some(([k])=>!k.match(/^(scene|camera|query)\./)))fail('Please separate editing from navigation or walking.')
    before=snap();oldMem=clone(memory());oldSel=sel
   }
   for(const [name,value] of plan){
    abort()
    const a=actions.get(name)
    if(a.edit){studio();window.endBuild?.();dirty=true}
    let msg=a.run(value,signal)
    if(msg?.then)msg=await msg
    if(msg)done.push(msg)
   }
   if(dirty&&before===snap())fail('Already set.');if(dirty&&before!==snap()){
    Vora.render?.(JSON.parse(before));commit()
   }
   timing.execution=performance.now()-exec
   result=done.join(' ')||'No changes.'
   if(Vora.history){let log=memory().log;log.unshift([s,result]);log.length=Math.min(log.length,5)}
   emit('completed',result)
  }catch(e){
   if(before){P=JSON.parse(before);memories.set(P.id,oldMem);sel=oldSel;if(dirty){build();rp()}}
   result=(dirty?'Edits rolled back. ':done.length?done.join(' ')+' ':'')+(signal.aborted?'Stopped.':e.message)
   emit('error',result)
  }finally{running=null;Vora.metrics={...timing,total:performance.now()-start}}
  return result
 }
 const Vora=window.Vora={get busy(){return !!running},execute,stop,register,rule,number,one,fail,studio,nav,page,memory,compact,emit,history:false,
  clearHistory:()=>memories.forEach(m=>m.log=[]),listen:fn=>listeners.add(fn),setPlanner:p=>{provider=p},metrics:{}}
 const pages={genesis:'genesis',home:'home',homepage:'home','blueprint studio':'studio','blueprint upload section':'studio','blueprint upload':'studio',studio:'work',workspace:'work',projects:'proj','my saved projects':'proj',intelligence:'intel','my project':'work'}
 rule(/^(?:open|show|return to|go to|take me to) (?:the )?(.+)$/,m=>Object.hasOwn(pages,m[1])?['navigate.page',pages[m[1]]]:null)
 rule(/^go back$/,()=>['navigate.page','back'])
 register('navigate.page',one(...Object.values(pages),'back'),v=>{nav(v==='back'?previous:v);return page()==='work'?P.name+' open.':'Opened '+({genesis:'GENESIS',home:'overview',studio:'Blueprint Studio',proj:'projects',intel:'intelligence'})[page()]+'.'})
 rule(/^(?:scroll|go) (?:to (?:the )?)?(up|down|top|bottom)( a little| slightly)?$/,m=>['ui.scroll',m[1]+(m[2]?' small':'')])
 register('ui.scroll',one('up','down','up small','down small','top','bottom','keep'),async(v,signal)=>{
  const dialog=document.querySelector?.('dialog[open], [aria-modal=true]:not([hidden]),.side.open')
  let el=dialog|| (page()==='home'?document.scrollingElement:$('.view.on'))
  if(!dialog&&el!==document.scrollingElement&&el.scrollHeight<=el.clientHeight)el=document.scrollingElement
  if(v==='keep'){
   const y=el.scrollTop
   for(let i=0;i<1500&&!signal.aborted&&el.scrollTop+el.clientHeight<el.scrollHeight-1;i++){
    el.scrollTop+=6;await new Promise(r=>setTimeout(r,25))
    if(!el.isConnected||el.scrollTop===y)break
   }
   if(signal.aborted)fail('Stopped.')
   if(y===el.scrollTop)fail('Already at the edge.')
   return 'Scroll finished.'
  }
  const y=el.scrollTop,max=el.scrollHeight-el.clientHeight
  const end=v==='top'?0:v==='bottom'?max:Math.max(0,Math.min(max,y+(v.startsWith('up')?-1:1)*el.clientHeight*(v.includes('small')?.22:.87)))
  if(Math.abs(end-y)<1)fail('Already at the edge.')
  el.scrollTo({top:end,behavior:reduced?'instant':'smooth'})
  for(let i=0;i<40&&Math.abs(el.scrollTop-end)>2&&!signal.aborted;i++)await new Promise(r=>setTimeout(r,25))
  if(signal.aborted){el.scrollTo({top:el.scrollTop,behavior:'instant'});fail('Stopped.')}
  if(el.scrollTop===y)fail('Could not scroll this panel.')
  return 'Scrolling.'
 })
 rule(/^(?:choose|open|load|show) (?:the )?(apartment|duplex|villa|ell|bungalow|urban|townhouse|penthouse)(?: sample)?(?: level ([012]))?$/,m=>['ui.sheet',m[1]+'-'+(m[2]||0)])
 register('ui.sheet',s=>typeof s==='string',key=>{nav('studio');return window.openSheet(key)})
 rule(/^keep scrolling$/,()=>['ui.scroll','keep'])
 rule(/^(?:scroll (?:to|until you reach)|open|show) (?:the )?(sample plans|samples|blueprint section)$/,m=>['ui.section',m[1].startsWith('sample')?'samples':'drop'])
 register('ui.section',one('samples','drop'),async id=>{
  nav('studio');const el=$('#'+id);el.scrollIntoView({block:'center',behavior:'instant'})
  await new Promise(r=>requestAnimationFrame(r))
  if(!el.getClientRects().length||el.getBoundingClientRect().top>=innerHeight)fail('Section unavailable.')
  return id==='samples'?'Sample plans.':'Choose a blueprint.'
 })
 rule(/^(?:click|press|open) (?:the )?add(?: button)?$/,()=>['ui.library',true])
 register('ui.library',one(true),()=>{
  studio();if(!$('#sideL').classList.contains('open'))$('#add').click()
  if(!$('#sideL').classList.contains('open'))fail('Cannot open the furniture library.')
  return 'Furniture library open.'
 })
 const groups={furniture:'#lib [data-f]',sample:'#samples button[data-plan]',project:'#cards button[data-o]',material:'#props select option,#floorFinish option'}
 function controls(){
  return Object.entries(groups).flatMap(([group,selector])=>[...document.querySelectorAll(selector)].map((el,i)=>{
   const node=el.closest('select')||el
   const visible=!!node.getClientRects().length&&getComputedStyle(node).visibility!=='hidden'&&(!node.closest('#sideL')||$('#sideL').classList.contains('open'))
   return {id:group+'-'+(el.dataset.f||el.dataset.plan||el.dataset.o||el.value||i),page:page(),group,role:el.tagName,name:el.textContent.trim().slice(0,60),visible,enabled:!node.disabled&&!el.disabled,index:i+1,el}
  }))
 }
 Vora.controls=()=>controls().map(({el,...rest})=>rest)
 rule(/^(?:select|choose|open|click) (?:the )?(first|second|third|fourth|fifth|sixth|seventh|eighth|last|\d+)(?: visible)?(?: (item|furniture|sample|project|material))?(?: option| plan)?$/,m=>['ui.ordinal',[m[1],m[2]||'item']])
 register('ui.ordinal',Array.isArray,async([n,group])=>{
  if(group==='item')group=page()==='studio'?'sample':page()==='proj'?'project':'furniture'
  const choices=controls().filter(c=>c.group===group&&c.visible&&c.enabled)
  const i=n==='last'?choices.length-1:/^\d+$/.test(n)?+n-1:'first second third fourth fifth sixth seventh eighth'.split(' ').indexOf(n)
  const entry=choices[i];if(!entry)fail('Open the '+group+' list and choose a visible item.')
  const {el,name}=entry
  if(group==='furniture'){
   const ids=new Set(P.furniture.map(f=>f.id));el.click()
   if(!P.furniture.some(f=>!ids.has(f.id)&&f.t===el.dataset.f&&root.children.some(o=>o.userData.id===f.id)))fail('No clear placement. Select another room.')
  }else if(group==='project'){el.click();if(P.id!==el.dataset.o||page()!=='work')fail('Project did not open.')}
  else if(group==='sample')return window.openSheet(el.dataset.plan)
  else{const select=el.closest('select');select.value=el.value;select.dispatchEvent(new Event('change',{bubbles:true}));if(select.value!==el.value)fail('Material unavailable.')}
  return name+' selected.'
 })
 rule(/^(undo|redo)( everything i just asked| the last (action|change)| that)?$/,m=>['project.history',m[1]])
 register('project.history',one('undo','redo'),v=>{studio();let d=v==='undo'?-1:1;if(!H[hi+d])fail('Nothing to '+v+'.');hist(d);memory().room=null;return d<0?'Undone.':'Redone.'})
 rule(/^save( my| the)? project$|^save$/,()=>['project.save',true])
 register('project.save',one(true),async()=>{
  if(window.volumCloudSave)return window.volumCloudSave()
  if(document.querySelector('meta[name=cloud]'))fail('Wait for cloud sign-in.')
  persist();if(PM.failed||!PM.all().some(p=>p.id===P.id))fail('Storage unavailable. Export JSON.')
  return 'Saved in this browser.'
 })
 rule(/^open (my |the )?(latest|last) project$/,()=>['project.latest',true])
 register('project.latest',one(true),async(_,signal)=>{
  if(window.volumLatest)await window.volumLatest(signal)
  else {const list=PM.all(),p=list.find(x=>x.id===PM.cur())||list.at(-1);if(!p)fail('No saved projects.');loadProject(p,false)}
  studio();return P.name+' open.'
 })
 rule(/^(create|start) (a )?new project$/,()=>['project.new',true])
 register('project.new',one(true),()=>{nav('studio');return 'Choose a plan or blank grid to start.'})
 rule(/^(upload|analy[sz]e|choose) (a |my |the )?(plan|blueprint)$/,()=>['blueprint.pick',true])
 register('blueprint.pick',one(true),()=>{nav('studio');if(!navigator.userActivation.isActive)fail('Select Browse files to choose your plan.');$('#file').click();return 'Choose a file.'})
 rule(/^generate (this |the |my |a )?(3d |three d )?(?:model|house)$/,()=>['model.generate',true])
 register('model.generate',one(true),async()=>{
  nav('studio')
  if(S.src==='pending')fail('Wait for analysis or upload again.')
  if($('#gen').disabled||S.src==='review'&&!$('#confirmPlan').checked)fail($('#planStep')?.textContent||'Review and confirm your layout first.')
  const id=P.id;await $('#gen').onclick()
  if(page()!=='work'||P.id===id)fail($('#planStep[data-error]')?.textContent||'Model was not generated. Check plan settings.')
  return 'Model generated.'
 })
 rule(/^(mute|unmute|enable|disable)( the)? (website|sound|audio)$|^mute$/,m=>['ui.audio',!!m[1]&&/^(enable|unmute)$/.test(m[1])])
 register('ui.audio',one(true,false),on=>{if(enabled!==on)toggleAudio();song.muted=!on;return on?'Sound enabled.':'Muted.'})
 rule(/^(?:switch to |enter |exit )?full ?screen$/,(_,s)=>['ui.fullscreen',!s.startsWith('exit')])
 register('ui.fullscreen',one(true,false),async on=>{
  if(on&&!document.fullscreenElement)await document.documentElement.requestFullscreen()
  if(!on&&document.fullscreenElement)await document.exitFullscreen()
  if(!!document.fullscreenElement!==on)fail('Use the fullscreen button.')
  return on?'Fullscreen.':'Exited fullscreen.'
 })
 document.addEventListener('focusin',e=>{if(!e.target.closest('#vora'))focused=e.target})
 rule(/^click (the selected button|here|this|that button)$/,()=>['ui.activate',true])
 register('ui.activate',one(true),()=>{
  if(!focused?.matches('#bUndo,#bRedo,#vRoof,#vWire,#cut,#explore,#trace,#checkPlan,nav button[data-v]')||!focused.getClientRects().length||focused.disabled)fail('Focus a supported button first.')
  focused.click();return 'Button activated.'
 })
})();

