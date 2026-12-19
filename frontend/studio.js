'use strict';
(()=>{
const val=id=>document.getElementById(id)
let token='',account='',revision=0,original,scan=null,selected=-1,tool='select',anchor=null,drag=null,preview=null,names=[],known=[]
const cm=()=>val('unit').value==='ft'?.3048:1
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
// Retry reads only. Reposting a blueprint or a project could create a duplicate.
async function request(path,options={},signal){
 const read=!options.method||options.method==='GET'
 const offline='Connection interrupted. Check your network and retry.'
 for(let attempt=0;attempt<2;attempt++){
  const controller=new AbortController()
  const abort=()=>controller.abort()
  if(signal?.aborted)throw Error('Scan cancelled.')
  signal?.addEventListener('abort',abort,{once:true})
  const timer=setTimeout(abort,read?18000:60000)
  try{
   const result=await fetch(path,{...options,signal:controller.signal})
   if(![502,503,504].includes(result.status))return result
   await result.body?.cancel()
   if(!read||attempt)throw Error('The service is temporarily unavailable. Wait a moment and retry.')
  }catch(e){
   if(signal?.aborted)throw Error('Scan cancelled.')
   if(controller.signal.aborted)throw Error('The service took too long to respond. Please retry.')
   if(!(e instanceof TypeError))throw e
   if(!read||attempt)throw Error(offline)
  }finally{
   clearTimeout(timer);signal?.removeEventListener('abort',abort)
  }
  await new Promise(r=>setTimeout(r,850))
 }
}
const api=async(url,data,method='POST',renew=true,signal,busyAttempt=0)=>{
 const file=data instanceof File
 const res=await request('/api/'+url,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data?{'Content-Type':file?data.type:'application/json'}:{})},body:data?(file?data:JSON.stringify(data)):undefined},signal)
 // A sleeping or restarted instance may lose guest sessions. Never replay a signed-in save.
 if(res.status===401&&renew&&!token&&method==='POST'&&(['projects/validate','projects/generate'].includes(url)||url.startsWith('blueprints/analyze?'))){
  const home=await request('/',{cache:'no-store'},signal)
  if(home.ok){await home.body?.cancel();return api(url,data,method,false,signal)}
 }
 if(res.status>=500)throw Error('Server interrupted. Try a smaller crop or a single page again.')
 const body=await res.json()
 // Only this explicit rejection guarantees the server did not create a job.
 if(res.status===429&&body.detail==='Another plan is processing. Retry shortly.'&&file&&signal&&busyAttempt<3){
  if(signal.aborted)throw Error('Scan cancelled.')
  status('Another drawing is processing. Retrying automatically…')
  await new Promise(r=>setTimeout(r,1500*(busyAttempt+1)))
  return api(url,data,method,renew,signal,busyAttempt+1)
 }
 if(!res.ok)throw Error(typeof body.detail==='string'?body.detail:'Could not complete this request.')
 return body
}
const status=s=>{val('analysisStatus').textContent=s}
val('drop').after(Object.assign(document.createElement('div'),{innerHTML:'<label>PDF page <input id="sheetPage" type="number" min="1" max="20" value="1"></label> · single plan <label>Scan <select id="scanMode"><option value="2">Fastest · I know the width</option><option value="1">Quick · clean plans</option><option value="0" selected>Detailed · scans and complex plans</option></select></label>'}))
val('file').accept='image/png,image/jpeg,image/webp,application/pdf,.json,.glb'
$('#drop small').textContent='PNG / JPEG / WebP / PDF · Paste an image'
$('#handoff p').textContent='Upload a residential floor plan, review the detected walls and explore your model.'
val('drop').parentNode.insertAdjacentHTML('afterbegin','<p role="status" id="analysisStatus" style="white-space:pre-line;margin:0"></p>')
bp.insertAdjacentHTML('afterend',`
<div id="review" hidden>
<button id="usePrinted" hidden></button><div class="row" id="reviewTools"><button data-tool="select">Select / move</button><button data-tool="wall">Add wall</button><button data-tool="d">Door</button><button data-tool="w">Window</button><button data-tool="scale">Calibrate</button><button id="removeWall">Remove wall</button></div>
<div class="row"><label>Building width <input id="distance" type="number" min=".01" step="any" placeholder="Length"></label><select id="unit" aria-label="Distance unit"><option>m</option><option>ft</option></select><button id="spanX">Set building width</button></div><details><summary>Other ways to set scale</summary><p>Enter a measurement above, then use it as the full depth or mark two points on the drawing.</p><button id="spanY">Use as full depth</button><button id="scaleTwoPoints" type="button">Mark two points</button></details><div></div>
<p id="calibration" role="status"></p>
<button id="checkPlan">Review rooms</button> <button id="compare">Save comparison PNG</button><div id="wallDetails"></div>
</div>`)
val('scaleTwoPoints').onclick=()=>val('reviewTools').querySelector('[data-tool=scale]').click()
val('reviewTools').querySelector('[data-tool=scale]').hidden=true
const scaleDetails=document.createElement('details')
scaleDetails.innerHTML='<summary>Advanced scale</summary>'
const pixels=val('ss').closest('.row')
pixels.before(scaleDetails)
scaleDetails.append(pixels)
const style=document.createElement('style')
style.textContent='#review .row{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:6px;margin:8px 0}#review button.on{background:#263227;color:white}#review input{width:96px}#review p,#analysisStatus,#morePlan{font-size:13px;line-height:1.55}#morePlan label,#rooms label{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:6px 0}#morePlan textarea{width:100%;padding:8px}#review[hidden],#morePlan[hidden]{display:none}#rooms input{width:145px}#reviewTools button{font-size:13px}#bp{touch-action:none}'
style.textContent+=`
#usePrinted:not([hidden]){display:block;background:#405438;color:white;margin:14px 0 8px}
#gen:disabled,#gen:disabled:hover{background:#deded6;color:#575a50;cursor:wait}
#gen:disabled:after{content:none}
#planStep,#calibration{line-height:1.45;overflow-wrap:anywhere;margin:8px 0;font-size:14px}
#planStep[data-error],#calibration[data-error]{color:#8b3419;font-weight:600}
#bp{scroll-margin-top:calc(var(--bar) + 16px)}
#review,#rooms,#confirmPlan,#distance,#planStep{scroll-margin-block:calc(var(--bar) + 22px) 145px}
#morePlan label:has(#confirmPlan){justify-content:flex-start;padding:9px 0}
#morePlan label[hidden],#planStep[hidden]{display:none}
#v-studio .stack{min-width:0}
#analysisStatus{overflow-wrap:anywhere}
#v-studio #samples{margin-bottom:130px}
body:has(#v-studio.on) #vora{bottom:12px}
`
document.head.append(style)
val('gen').insertAdjacentHTML('beforebegin',`<div id="morePlan" hidden><label>Project <input id="planName" maxlength="80" value="My home"></label>
<details open><summary>Materials and dimensions</summary>
<label>Ceiling height (m)<input type="number" id="ceil" step=".1" value="2.8"></label>
<label>Door height (m)<input type="number" id="dh" step=".1" value="2.1"></label>
<label>Window height (m)<input type="number" id="wh" step=".1" value="1.2"></label>
<label>Window sill (m)<input type="number" id="sill" step=".1" value=".9"></label>
<label>Flooring<select id="floorFinish">${Object.keys(FLOORS).map(k=>'<option>'+k+'</option>').join('')}</select></label>
<label>Suggest furniture by room<input type="checkbox" id="furnish"></label>
<textarea id="notes" maxlength="600" placeholder="Interior preferences and project notes (saved as text)"></textarea></details>
<label><input id="confirmPlan" disabled type="checkbox" style="width:auto">I checked the scale, walls, rooms and openings.</label></div>`)
val('gen').insertAdjacentHTML('beforebegin','<p id="planStep" role="status" hidden></p>')
const generate=val('gen'),confirmBox=val('confirmPlan'),step=val('planStep')
const sampleTitle=val('samples').previousElementSibling
const defaultTitle=generate.textContent
let busy='',reviewId=0
function jump(id){
 const el=val(id)
 el.scrollIntoView({block:'center',behavior:'instant'})
 el.focus({preventScroll:true})
}
function progress(message='',error=false){
 const active=!!scan
 step.hidden=!active
 confirmBox.disabled=!preview||!!busy
 confirmBox.parentElement.hidden=!preview
 val('checkPlan').disabled=!!busy
 generate.disabled=!!busy||S.src==='pending'||(active&&S.tr.length<3)
 const scaled=+val('ss').value>0
 generate.textContent=busy||(S.src==='pending'?'Waiting for analysis':!active?defaultTitle:
  S.tr.length<3?'Add missing walls':!scaled?'Check measurements':!preview?'Review rooms':window.Building?.current?'Confirm this floor →':'Open 3D ↗')
 if(!active)return
 step.toggleAttribute('data-error',error)
 step.textContent=message||busy||(S.tr.length<3?'Trace the missing walls on the plan first.':
  !scaled?'Set the scale below the drawing before reviewing rooms.':
  !preview?'Check the overlay, then review the rooms.':
  !confirmBox.checked?'Check the numbered rooms and openings, then tick the confirmation box.':
  preview.rooms.length+' rooms ready · '+r2(preview.width)+' × '+r2(preview.depth)+' m')
}
function issue(message){
 progress(message,true)
 val('calibration').textContent=message
 val('calibration').setAttribute('data-error','')
}
confirmBox.onchange=()=>progress()
function suggestWidth(){
 const b=val('usePrinted')
 const widths=new Set(scan.text.map(t=>t.text.match(/\bcal[i1l]?brate\s*width\s*[:=]?\s*(\d{1,3}(?:\.\d+)?)\s*m\b/i)?.[1]).filter(Boolean).map(Number))
 const [width]=widths
 b.hidden=widths.size!==1||width<1||width>120||S.tr.length<3
 if(!b.hidden){
  b.textContent='Use printed width of '+width+' m & review rooms'
  b.onclick=()=>{
   if(busy)return
   val('unit').value='m';val('distance').value=width
   val('spanX').click()
   if(+val('ss').value)val('checkPlan').click()
  }
 }
}
// Cloud sessions are kept in memory. Reloading ends the local session.
let config=null
async function service(path,method='GET',data,prefer='return=minimal'){
 const file=data instanceof File
 const res=await fetch(config.url+path,{method,headers:{apikey:config.key,Prefer:prefer,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':file?data.type:'application/json'},body:data?(file?data:JSON.stringify(data)):undefined})
 const body=await res.text()
 if(!res.ok)throw Error('Cloud request failed. Check your sign-in details or email confirmation.')
 return body?JSON.parse(body):null
}
async function listCloud(){
 const plans=await service('/rest/v1/projects?select=id,name&order=updated_at.desc&limit=50')
 const el=val('remoteList');el.replaceChildren()
 for(const item of plans){
  const button=document.createElement('button');button.textContent=item.name;button.style.width='100%'
  button.onclick=async()=>{
   try{
    const {geometry:p}=await api('projects/'+item.id,null,'GET')
    p.cost=clone(SAMPLE.cost);PM.put(p);loadProject(p,false);go('work')
   }catch(err){toast(err.message)}
  };el.append(button)
 }
}
async function connect(){
 config=await request('/settings').then(r=>r.json())
 if(config.mode!=='cloud')return
 val('cards').insertAdjacentHTML('beforebegin',`
 <div style="margin-bottom:24px">
 <details id="cloudAccess" style="max-width:340px">
 <summary style="cursor:pointer;padding:10px 0">Sign in to cloud projects</summary>
 <form id="accountBox" class="stack">
 <input id="accountEmail" aria-label="Email" autocomplete="email" type="email" placeholder="Email" required style="width:100%">
 <input id="accountPass" aria-label="Password" autocomplete="current-password" type="password" minlength="8" maxlength="128" placeholder="Password" required style="width:100%">
 <div><button type="submit" style="background:#252a23;color:white">Sign in</button> <button id="join">Create account</button></div></form>
 </details>
 <div id="connected" hidden><button id="logout">Sign out</button><button id="reloadPlans">My cloud projects</button><div id="remoteList"></div></div>
 <div id="cloudStatus" role="status"></div></div>`)
 val('drop').parentNode.insertAdjacentHTML('afterbegin','<label id="keepOption" hidden><input type="checkbox" style="width:auto" id="keepFile">Keep original in private storage</label>')
 const accountStatus=message=>{val('cloudStatus').textContent=message}
 val('accountBox').onsubmit=async e=>{
  e.preventDefault()
  const join=e.submitter===val('join')
  accountStatus('Connecting…')
  try{
   const data=await service('/auth/v1/'+(join?'signup':'token?grant_type=password'),'POST',{email:val('accountEmail').value,password:val('accountPass').value})
   val('accountPass').value=''
   if(!data.access_token)return accountStatus('Check your email for confirmation, then sign in here.')
   token=data.access_token;account=data.user.id;val('cloudAccess').hidden=true;val('keepOption').hidden=false;val('connected').hidden=false
   accountStatus('Signed in. Reviewed models save privately. Sign in again after reloading.')
   await service('/rest/v1/profiles','POST',{user_id:account},'resolution=ignore-duplicates')
   await listCloud()
  }catch(err){accountStatus(err.message)}
 }
 val('reloadPlans').onclick=()=>listCloud().catch(e=>accountStatus(e.message))
 val('logout').onclick=async()=>{try{await service('/auth/v1/logout','POST')}finally{location.reload()}}
 const save=val('bSave'),saveLocal=save.onclick
 save.dataset.tip='Save reviewed project to cloud'
 window.volumLatest=async signal=>{
  if(!token)throw Error('Sign in under Projects first.')
  const list=await service('/rest/v1/projects?select=id&order=updated_at.desc&limit=1')
  if(!list.length)throw Error('No cloud projects found.')
  const {geometry:p}=await api('projects/'+list[0].id,null,'GET')
  if(signal.aborted)return
  p.cost=clone(SAMPLE.cost);PM.put(p);loadProject(p,false)
 }
 window.volumCloudSave=async()=>{
  if(!token){persist();if(PM.failed||!PM.all().some(p=>p.id===P.id))throw Error('Save failed. Export JSON.');return 'Saved for this session. Export before reload.'}
  if(!P.footprint)throw Error('Generate a reviewed plan to save in the cloud.')
  const project=P,fields={
   names:P.rooms.map(r=>r.n),roofColor:P.roofColor,
   walls:P.walls.map(({h,c})=>({h,c})),floors:P.rooms.map(r=>r.f),light:P.light||1,
   accents:P.rooms.map(r=>r.accent||null),glassTint:P.glassTint||.35,
   furniture:P.furniture.map(({id,t,x,z,c,r,size,finish})=>({id,t,x,z,c,r,size,finish}))
  }
  const saved=await api('projects/'+project.id+'/versions',fields)
  if(saved.id!==project.id)throw Error('Save was not confirmed.')
  PM.put(project);return 'Private version saved.'
 }
 save.onclick=async()=>{
  if(!token||!P.footprint){saveLocal();return toast('Session only. Sign in and generate a reviewed plan for cloud storage.')}
  try{toast(await window.volumCloudSave())}catch(e){toast(e.message)}
 }
}
async function keepOriginal(p,file){
 if(!token||!val('keepFile').checked||!file)return
 const path=account+'/'+p.id+'/'+crypto.randomUUID()
 await service('/storage/v1/object/volum-plans/'+path,'POST',file)
 await service('/rest/v1/blueprints','POST',{project_id:p.id,path,content_type:file.type})
}
connect().catch(()=>status('Could not connect to the project service.'))
const oldSource=source,oldDraw=drawBP,oldGenerate=val('gen').onclick
function reset(){
 revision++;scan=preview=anchor=drag=null;known=[];names=[];selected=-1;original=null
 val('morePlan').hidden=val('review').hidden=false
 val('trace').hidden=val('undoTr').hidden=true
 val('distance').value='';val('unit').value='m';val('calibration').removeAttribute('data-error')
 val('confirmPlan').checked=false;val('wallDetails').replaceChildren()
 val('ss').min='1';val('ss').max='5000';val('ss').step='any';val('ss').value=''
 val('calibration').textContent='Enter the width from the leftmost wall to the rightmost wall, or use another known distance.'
 val('gen').disabled=true
}
source=(img,sample=false)=>{
 if(window.Building?.current)return status('Finish or cancel your building before switching drawing modes.')
 retry.hidden=restore.hidden=true
 stopScan();revision++;scan=preview=original=null;val('review').hidden=val('morePlan').hidden=true
 val('trace').hidden=val('undoTr').hidden=false;val('gen').disabled=false
 if(!+val('ss').value)val('ss').value=50
 busy='';reviewId++;status('');oldSource(img,sample);progress()
}
function invalidate(){
 reviewId++;preview=null;confirmBox.checked=false
 if(busy==='Reviewing rooms…')busy=''
 progress();drawBP()
}
function mode(t){
 tool=t;anchor=null;bp.dataset.mode=t
 for(const b of $$('#reviewTools [data-tool]'))b.classList.toggle('on',b.dataset.tool===tool)
 drawBP()
}
function guide(){
 val('bpHelp').textContent=({select:'Select a wall. Drag its endpoints to adjust connected lines. Drag empty space to pan.',wall:'Click two endpoints. Nearby corners snap together.',scale:'Enter the distance, then click both ends of the known length.',d:'Select the wall at the centre of the doorway. Adjust width below.',w:'Select the wall at the centre of the window. Adjust width below.'})[tool]+'   Olive walls · amber doors · blue windows.'
}
async function analyzeFile(file,query,current=()=>true,signal){
 const start=performance.now()
 const {job_id}=await api('blueprints/analyze?'+query,file,'POST',true,signal)
 const sent=performance.now()
 for(let n=0;n<160;n++){
  await new Promise(resolve=>setTimeout(resolve,n<3?350:config?.mode==='cloud'?1150:500))
  if(!current())return
  const job=await api('jobs/'+job_id,null,'GET',true,signal)
  if(!current())return
  if(job.stage==='failed')throw Error(job.detail)
  if(job.stage==='review'){
   window.planTimes={upload:Math.round(sent-start),...job.result.timingsMs,scan:Math.round(performance.now()-start)}
   return job.result
  }
  status('Plan · '+job.stage)
 }
 throw Error('Analysis timed out. Crop the plan or try again.')
}
const retry=document.createElement('button')
retry.textContent='Retry with detailed scan'
retry.hidden=true
val('analysisStatus').after(retry)
let previous,failed,activeScan
const cancelScan=document.createElement('button')
cancelScan.textContent='Stop waiting'
cancelScan.hidden=true
retry.before(cancelScan)
function stopScan(){
 activeScan?.abort();activeScan=null
 cancelScan.hidden=true
 val('analysisStatus').removeAttribute('aria-busy')
}
cancelScan.onclick=()=>{activeScan?.abort();status('Stopping…')}
function restoreReview(){
 if(!previous)return
 revision++
 const saved=previous
 previous=null
 reset();scan=saved.scan;original=saved.original;names=saved.names
 Object.assign(S,saved.state)
 val('ss').value=saved.scale
 val('planName').value=saved.title
 val('distance').value=saved.distance
 val('unit').value=saved.unit
 status('Restored your previous drawing. Check the scale and review the rooms again.')
 restore.hidden=retry.hidden=true
 busy='';mode('select');suggestWidth();progress()
}
const restore=document.createElement('button')
restore.hidden=true;restore.textContent='Return to previous drawing';restore.onclick=restoreReview
retry.after(restore)
retry.onclick=()=>{
 val('scanMode').value='0'
 if(window.Building?.current)return window.Building.retry()
 takeFile(failed||original)
}
window.planService={
 pages:file=>analyzeFile(file,'engine=pages'),
 validate:body=>api('projects/validate',body),
 cancel:()=>{
  stopScan()
  revision++;reviewId++;busy='';scan=preview=original=previous=failed=null
  Object.assign(S,{img:null,tr:[],src:'pending',pend:null})
  val('review').hidden=val('morePlan').hidden=retry.hidden=restore.hidden=true
  val('rooms').replaceChildren();status('');progress();drawBP()
  val('srcTag').textContent='Choose a drawing'
  generate.textContent='Choose a drawing'
  step.textContent='';confirmBox.checked=false
 }
}
takeFile=async (file,level=null)=>{
 if(!level&&window.Building?.current)return status('Finish or cancel the current building first.')
 if(!file)return
 stopScan()
 if(!level&&/\.(json|glb)$/i.test(file.name)){revision++;return window.Envelope.openFile(file)}
 if(scan&&original&&!level)previous={scan,original,names,scale:val('ss').value,title:val('planName').value,distance:val('distance').value,unit:val('unit').value,state:{img:S.img,tr:S.tr,src:S.src}}
 if(level)previous=null
 restore.hidden=retry.hidden=true;failed=null
 const id=++revision
 activeScan=new AbortController()
 const signal=activeScan.signal
 cancelScan.hidden=false
 val('analysisStatus').setAttribute('aria-busy','true')
 scan=preview=original=null
 val('review').hidden=val('morePlan').hidden=true
 Object.assign(S,{img:null,tr:[],pend:null,trace:false,src:'pending'})
 val('rooms').replaceChildren()
 drawBP()
 val('gen').disabled=true
 busy='';reviewId++;progress()
 val('srcTag').textContent='Awaiting analysis'
 status('Uploading…')
 try{
  if(file.size>10485760)throw Error('Maximum upload size is 10 MiB.')
  if(!/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(file.type))throw Error('Select PNG, JPEG, WebP or PDF.')
  const page=level?.page??(file.type==='application/pdf'?Number(val('sheetPage').value):1)
  const scanMode=val('scanMode').value
  const result=await analyzeFile(file,'page='+page+'&quick='+(scanMode==='1')+'&engine='+(!level&&scanMode==='3'?'envelope':scanMode==='2'?'lines':'architecture'),()=>id===revision,signal)
  if(signal.aborted)throw Error('Stopped waiting. Processing may finish on the server.')
  if(!result)return
  if(result.engine==='envelope'){
   if(level)throw Error('This is an exterior reference sheet. Use a single floor plan for this level.')
   planService.cancel();go('studio');window.Envelope.open(result)
   return true
  }
  const img=new Image();img.src=result.image;await img.decode()
  if(id!==revision)return
  reset();scan=result;original=file;previous=null;retry.hidden=scanMode==='0'
  Object.assign(S,{img,tr:[],pend:null,trace:false,src:'review'})
  offset=[0,0];zoom=1
  const k=scan.k=Math.min(bp.width/img.width,bp.height/img.height)
  S.tr=scan.walls.map(w=>({a:w.a.map(x=>x*k),b:w.b.map(x=>x*k),o:w.o.map(o=>({...o,p:o.p*k,w:o.w*k}))}))
  val('planName').value=level?.name||file.name.replace(/\.[^.]+$/,'').slice(0,80)||'My home'
  val('notes').value=''
  status([scan.engine+' · '+S.tr.length+' wall proposals',...scan.warnings,scan.textSource==='manual'?'Manual width · text recognition skipped.':scan.text.length?'Labels read from '+scan.textSource+'.':''].join('\n'))
  generate.after(sampleTitle,val('samples'))
  val('morePlan').querySelector('details').open=false
  suggestWidth();mode('select');progress()
  if(!reduced)bp.animate([{opacity:.48},{opacity:1}],{duration:320,easing:'ease-out'})
  if(val('v-studio').classList.contains('on'))jump('review')
  return true
 }catch(e){if(id===revision){failed=file;retry.hidden=false;restore.hidden=!previous;status(e.message+' File retained for retry.');val('gen').disabled=true}}
 finally{if(id===revision)stopScan()}
}
document.addEventListener('paste',e=>{
 if(!val('v-studio').classList.contains('on'))return
 const file=[...e.clipboardData.files].find(x=>x.type.startsWith('image/'))
 if(file){e.preventDefault();takeFile(file)}
})
function stroke(ctx,a,b,color,width){
 ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineWidth=width/zoom;ctx.strokeStyle=color;ctx.stroke()
}
function paint(c){
 if(preview)preview.rooms.forEach((r,i)=>{
  const m=+val('ss').value
  c.beginPath();r.polygon.forEach(([x,y])=>c.lineTo(x*m,y*m));c.closePath()
  c.fillStyle='rgba(163,173,145,.25)';c.fill();c.fillStyle='#171917';c.font='bold 15px Arial'
  c.fillText(String(i+1),r.center[0]*m,r.center[1]*m)
 })
 S.tr.forEach(({a,b,o},i)=>{
  stroke(c,a,b,i===selected?'#161914':'#738449',4)
  const length=dist(a,b)||1,at=t=>a.map((v,j)=>v+(b[j]-v)*t/length)
  for(const g of o)stroke(c,at(g.p-g.w/2),at(g.p+g.w/2),g.k==='d'?'#bc6c25':'#4271ac',7)
  if(i===selected)for(const pt of [a,b]){c.beginPath();c.arc(...pt,7/zoom,0,7);c.fillStyle='#171917';c.fill()}
 })
 if(!preview&&S.tr.length>=3&&tool==='select'){
  const pts=S.tr.flatMap(w=>[w.a,w.b]),xs=pts.map(p=>p[0])
  const left=Math.min(...xs),right=Math.max(...xs),y=Math.max(16,Math.min(...pts.map(p=>p[1]))-15)
  c.save();c.strokeStyle='#26392a';c.lineWidth=1.5/zoom;c.beginPath()
  c.moveTo(left,y);c.lineTo(right,y)
  for(const x of [left,right]){c.moveTo(x,y-5);c.lineTo(x,y+5)}
  c.stroke();c.textAlign='center';c.fillStyle='#26392a';c.font='bold 12px Arial'
  c.fillText(+val('ss').value?r2((right-left)/val('ss').value)+' m':'Building width',(left+right)/2,y-4);c.restore()
 }
 if(anchor){c.beginPath();c.arc(...anchor,6/zoom,0,7);c.fillStyle='#be772e';c.fill()}
}
drawBP=()=>{
 if(!scan)return oldDraw()
 const c=bp.getContext('2d'),k=scan.k
 c.fillStyle='#fff';c.fillRect(0,0,900,560)
 c.save();c.translate(...offset);c.scale(zoom,zoom);c.globalAlpha=.7;c.drawImage(S.img,0,0,S.img.width*k,S.img.height*k);c.globalAlpha=1;paint(c);c.restore()
 val('srcTag').textContent='Residential plan · review'
 val('trace').hidden=val('undoTr').hidden=true
 guide()
 if(!preview)val('rooms').textContent=+val('ss').value?'Scale set. Review the walls to identify rooms.':'Set the building scale under the drawing.'
}
function wallDetails(){
 let w=S.tr[selected];const out=val('wallDetails');out.replaceChildren()
 if(!w)return
 const m=+val('ss').value
 out.textContent='Wall '+(selected+1)+' · '+(m?r2(dist(w.a,w.b)/m)+' m':r2(dist(w.a,w.b))+' px')
 w.o.forEach((o,i)=>{
  const line=document.createElement('div');line.className='row'
  line.innerHTML='<select aria-label="Opening"><option value="d">Door</option><option value="w">Window</option></select><label>Width <input type="number" step="any"></label><label>Centre <input type="number" step="any"></label><button>Remove</button>'
  const sel=line.querySelector('select');sel.value=o.k;sel.onchange=()=>{o.k=sel.value;o.source='manual';invalidate()}
  line.querySelectorAll('input').forEach((el,j)=>{const key=j?'p':'w';el.value=(o[key]/(m||1)).toFixed(3);el.onchange=()=>{o[key]=+el.value*(m||1);o.source='manual';invalidate()}})
  line.querySelector('button').onclick=()=>{w.o.splice(i,1);wallDetails();invalidate()}
  line.append(document.createTextNode((m?'m':'px')+' · '+o.source))
  out.append(line)
 })
}
function scale(px){
 const length=+val('distance').value*cm()
 if(!length||length<0||!(px/length>=1&&px/length<=5000)){issue('Enter a positive distance in the selected unit and check the wall span.');jump('distance');return}
 val('ss').value=(px/length).toFixed(6);calibrated()
}
function calibrated(){
 val('calibration').removeAttribute('data-error');val('usePrinted').hidden=!!+val('ss').value
 val('calibration').textContent='Scale set. Review the rooms before generating.'
 wallDetails();invalidate()
}
val('ss').oninput=()=>scan?calibrated():drawBP()
for(const [i,id] of ['spanX','spanY'].entries())val(id).onclick=()=>{
 const coords=S.tr.flatMap(w=>[w.a[i],w.b[i]]);scale(Math.max(...coords)-Math.min(...coords))
}
for(const b of $$('#reviewTools [data-tool]'))b.onclick=()=>{
 mode(b.dataset.tool)
 if(tool!=='select')jump('bp')
}
val('removeWall').onclick=()=>{if(selected<0)return;S.tr.splice(selected,1);selected=-1;wallDetails();invalidate()}
const at=e=>pixel(e).map((x,i)=>(x-offset[i])/zoom)
const near=(p,w)=>{
 const l=dist(w.a,w.b)||1
 const f=Math.min(1,Math.max(0,w.a.reduce((s,x,i)=>s+(p[i]-x)*(w.b[i]-x),0)/(l*l)))
 return {q:w.a.map((x,i)=>x+(w.b[i]-x)*f),p:f*l}
}
function snapPoint(p){
 const ends=S.tr.flatMap(w=>[w.a,w.b]).find(q=>dist(q,p)<11/zoom)
 if(ends)return [...ends]
 const w=S.tr.find(w=>dist(p,near(p,w).q)<8/zoom)
 return w?near(p,w).q:p
}
bp.addEventListener('pointerdown',e=>{
 if(!scan||tool!=='select')return
 const p=at(e),q=S.tr.flatMap(w=>[w.a,w.b]).find(x=>dist(x,p)<11/zoom)
 if(q){drag={q,points:S.tr.flatMap(w=>[w.a,w.b]).filter(v=>dist(v,q)<.01),start:p};bp.setPointerCapture(e.pointerId)}
})
bp.addEventListener('pointermove',e=>{
 if(!scan||!drag)return
 e.stopImmediatePropagation()
 const q=at(e)
 if(!drag.moved&&dist(q,drag.start)<4/zoom)return
 drag.moved=true;panned=true
 const dest=S.tr.flatMap(w=>[w.a,w.b]).find(v=>!drag.points.includes(v)&&dist(q,v)<11/zoom)||q
 for(const p of drag.points)p.splice(0,2,...dest)
 invalidate()
},true)
for(const ev of ['pointerup','pointercancel'])bp.addEventListener(ev,()=>{drag=null})
bp.addEventListener('click',e=>{
 if(!scan||panned)return
 const p=at(e)
 if(tool==='wall'||tool==='scale'){
  const q=tool==='wall'?snapPoint(p):p
  if(!anchor){anchor=q;drawBP();return}
  if(tool==='scale'){scale(dist(q,anchor));mode('select')}
  else if(dist(anchor,q)>2){S.tr.push({a:anchor,b:q,o:[]});selected=S.tr.length-1;anchor=null;invalidate();wallDetails()}
  return
 }
 selected=S.tr.findIndex(w=>dist(near(p,w).q,p)<12/zoom)
 if(selected>=0&&['d','w'].includes(tool)){
  const w=S.tr[selected]
  w.o.push({k:tool,p:near(p,w).p,w:(+val('ss').value||40)*(tool==='d'?.9:1.2),source:'manual'})
  invalidate();mode('select')
 }
 wallDetails();drawBP()
})
const plan=()=>({name:val('planName').value,walls:S.tr,scale:+val('ss').value,height:+val('sh').value,thickness:+val('st').value,
 ceiling:+val('ceil').value,door:+val('dh').value,window:+val('wh').value,sill:+val('sill').value,floor:val('floorFinish').value,
 notes:val('notes').value,furnish:val('furnish').checked,units:val('unit').value,names,warnings:scan.warnings,confirmed:val('confirmPlan').checked})
for(const id of ['sh','st','ceil','dh','wh','sill'])val(id).addEventListener('input',()=>{if(scan)invalidate()})
val('checkPlan').onclick=async()=>{
 if(!scan||busy)return
 if(!+val('ss').value){issue('Enter a known length and select full width, full depth or Calibrate.');jump('distance');return}
 const id=revision,request=++reviewId
 busy='Reviewing rooms…';progress()
 val('calibration').removeAttribute('data-error');val('calibration').textContent=busy
 const payload=plan(),snapshot=JSON.stringify(payload)
 try{
  const started=performance.now()
  const result=await api('projects/validate',payload)
  window.planTimes.review=Math.round(performance.now()-started)
  if(id!==revision||request!==reviewId)return
  if(snapshot!==JSON.stringify(plan())){issue('Settings changed during review. Review rooms again.');return}
  preview=result;confirmBox.checked=false
  val('calibration').textContent=result.rooms.length+' rooms · '+r2(result.width)+' × '+r2(result.depth)+' m'
  val('rooms').textContent=r2(preview.width)+' × '+r2(preview.depth)+' m · centre lines'
  preview.rooms.forEach((r,i)=>{
   const label=document.createElement('label'),input=document.createElement('input')
   const text=scan.text.find(t=>/^[a-z ]+$/i.test(t.text)&&inRoom(r,...t.at.map(n=>n*scan.k/payload.scale)))
   input.value=names[i]||text?.text||r.n;input.maxLength=48;names[i]=input.value
   input.oninput=()=>{names[i]=input.value;confirmBox.checked=false;progress()}
   label.textContent=(i+1)+' · '+r.area.toFixed(2)+' m²';label.append(input);val('rooms').append(label)
  })
  busy='';progress();drawBP();jump('rooms')
 }catch(e){
  if(request!==reviewId)return
  const n=Number(e.message.match(/wall (\d+)/i)?.[1])-1
  if(S.tr[n]){selected=n;wallDetails();drawBP()}
  issue(e.message);jump('calibration')
 }finally{
  if(request===reviewId&&busy){busy='';progress(step.textContent,true)}
 }
}
val('gen').onclick=async()=>{
 if(val('gen').disabled)return
 if(!scan)return oldGenerate()
 if(!+val('ss').value){jump(val('usePrinted').hidden?'distance':'usePrinted');return}
 if(!preview)return val('checkPlan').onclick()
 if(!confirmBox.checked){progress();jump('confirmPlan');return}
 const id=revision,payload=plan(),snapshot=JSON.stringify(payload)
 busy='Generating 3D model…';progress()
 try{
  const started=performance.now()
  const p=await api('projects/generate',payload)
  window.planTimes.generate=Math.round(performance.now()-started)
  if(id!==revision)return
  if(snapshot!==JSON.stringify(plan()))throw Error('Plan changed during generation. Check the current layout and generate again.')
  p.cost=clone(SAMPLE.cost)
  if(window.Building?.current){
   busy=''
   return window.Building.accept(p,structuredClone(payload))
  }
  const startBuild=performance.now()
  PM.put(p);loadProject(p,false);go('work')
  window.planTimes.build=Math.round(performance.now()-startBuild)
  requestAnimationFrame(()=>requestAnimationFrame(()=>{window.planTimes.firstFrame=Math.round(performance.now()-startBuild)}))
  if(!reduced)window.replayBuild();toast(config?.mode==='cloud'&&!token?'Guest model ready. Export before reloading.':'Generated from your reviewed floor plan.');if(token){keepOriginal(p,original).catch(()=>toast('Model saved. Original file upload was not confirmed.'));listCloud().catch(()=>{})}
 }catch(e){
  if(id===revision){busy='';progress(e.message,true);jump('planStep')}
 }finally{if(id===revision&&busy){busy='';progress()}}
}
window.compactSamples=(list,preview,stride=1)=>{
 const items=Array.from(list.children)
 const extra=items.filter((_,i)=>!preview.includes(Math.floor(i/stride)))
 if(!extra.length)return
 const button=document.createElement('button')
 button.type='button'
 button.style.cssText='grid-column:1/-1;text-align:center;padding:12px;background:#e5e8dc;color:#35432f;font-size:13px'
 button.setAttribute('aria-controls',list.id)
 const update=open=>{
  extra.forEach(item=>item.hidden=!open)
  button.setAttribute('aria-expanded',String(open))
  button.textContent=open?'Show fewer ↑':'Show '+extra.length/stride+' more ↓'
 }
 button.onclick=()=>{
  const open=button.getAttribute('aria-expanded')!=='true'
  update(open)
  if(!open)button.scrollIntoView({block:'nearest'})
 }
 list.append(button)
 update(false)
}
const gallery=val('samples')
gallery.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(155px,100%),1fr));gap:12px'
gallery.textContent='Loading plans…'
let sheetRevision=0
window.openSheet=async key=>{
 const pick=gallery.querySelector('[data-plan="'+CSS.escape(key)+'"]')
 if(!pick)throw Error('Choose an available sheet.')
 const id=++sheetRevision,prior=revision
 val('sheetPage').value=1
 const res=await fetch('/sheets/'+key+'.pdf')
 if(!res.ok)throw Error('Sheet unavailable. Try the PNG.')
 const blob=await res.blob()
 if(id!==sheetRevision||prior!==revision)throw Error('Selection changed.')
 if(!await takeFile(new File([blob],key+'.pdf',{type:'application/pdf'})))throw Error(val('analysisStatus').textContent)
 val('unit').value='m';val('distance').value=pick.dataset.width
 val('planName').value=pick.dataset.title
 val('spanX').click()
 val('calibration').textContent+=' · based on printed width. Verify limits before confirming.'
 val('review').scrollIntoView({block:'center'})
 return 'Analysis ready. Check scale, review rooms and confirm the layout.'
}
fetch('/sheets/index.json').then(r=>r.json()).then(rows=>{
 gallery.replaceChildren()
 for(const {id,title,width,level} of rows){
  const box=document.createElement('div'),b=document.createElement('button')
  const label=title+' · L'+level
  Object.assign(b.dataset,{plan:id,width,title:label})
  b.style.cssText='width:100%;font-size:13px'
  const im=new Image();im.loading='lazy';im.src='/sheets/'+id+'.png';im.style.width='100%';im.alt=''
  b.append(im,label);b.onclick=()=>window.openSheet(id).catch(e=>status(e.message))
  box.append(b)
  for(const ext of ['pdf','png']){
   const a=document.createElement('a');a.href='/sheets/'+id+'.'+ext;a.download=id+'.'+ext;a.textContent=ext.toUpperCase();a.style.cssText='color:inherit;font-size:12px;margin-right:10px';box.append(a)
  }
  gallery.append(box)
 }
 window.compactSamples(gallery,[0,1])
}).catch(()=>{gallery.textContent='Samples unavailable. Upload a plan above.'})
val('compare').onclick=()=>{
 const c=document.createElement('canvas');c.width=1800;c.height=560
 const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,1800,560)
 const z=zoom;zoom=1
 for(let i=0;i<2;i++){g.drawImage(S.img,0,0,S.img.width*scan.k,S.img.height*scan.k);if(i)paint(g);g.translate(900,0)}
 zoom=z;c.toBlob(blob=>dl('review.png',blob,'image/png'))
}
})();

