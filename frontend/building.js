'use strict';
(()=>{
 const box=document.createElement('section')
 box.id='building'
 box.innerHTML=`
 <button id="tryDuplex">Try a two-floor home ↗</button>
 <details id="buildingSetup">
  <summary>Multiple floors or saved plans</summary>
  <p>Choose a PDF or two to three images. Assign each level once. Leave cover pages out.</p>
  <button id="addLevels">Choose drawings</button>
  <input type="file" multiple hidden id="floorFiles" accept="application/pdf,image/png,image/jpeg,image/webp">
  <button id="openLevels">Open saved plans</button>
  <input type="file" hidden id="savedLevels" accept=".json">
  <div id="levelPages"></div>
  <button hidden id="startLevels">Review selected floors →</button>
 </details>
 <p id="levelStatus" role="status"></p>
 <div id="levelActions" hidden><button id="retryLevel">Retry floor</button><button id="cancelLevels">Cancel building</button></div>
 <dialog id="alignment">
  <h2>Align floors</h2>
  <p>Ground is graphite. The upper floor is olive. Check their overlap and position in metres.</p>
  <select aria-label="Floor to align" id="alignLevel"></select>
  <canvas id="footprints" width="660" height="330"></canvas>
  <div class="row"><label>Right (m) <input type="number" step=".1" id="moveX"></label>
  <label>Down (m) <input type="number" step=".1" id="moveZ"></label>
  <label>Angle (°) <input type="number" step=".1" id="alignAngle"></label></div>
  <button id="matchCorners">Match two points</button>
  <button id="resetAlign">Reset</button>
  <p id="alignNote" role="status"></p>
  <button id="openBuilding">Confirm and open building ↗</button>
  <button id="backLevels">Close</button>
 </dialog>`
 $('#drop').before(box)
 const css=document.createElement('style')
 css.textContent=`
 #building{border-bottom:1px solid #17191735;margin:8px 0 18px;padding-bottom:10px}
 #building p{font-size:13px;line-height:1.45;margin:8px 0}
 #building summary{cursor:pointer;padding:12px 0}
 #building button{font-size:13px;padding:10px;margin:3px 0}
 #building [hidden],#tb #buildingControls[hidden],#buildingControls [hidden]{display:none!important}
 #building #tryDuplex,#building #openBuilding,#building #startLevels{background:#35432f;color:white;width:100%}
 #levelPages>div{display:grid;grid-template-columns:62px 1fr;gap:6px;margin:10px 0;border-bottom:1px solid #17191724;padding:6px 0}
 #levelPages img{grid-row:span 2;width:62px;max-height:80px;object-fit:contain}
 #levelPages input,#levelPages select{width:100%;min-width:0}
 #building #alignment{position:fixed;background:#f5f4ef;color:#171917;padding:22px;border:1px solid #bbb;margin:auto;max-height:90dvh;overflow:auto;width:min(92vw,580px)}
 #alignment::backdrop{background:#17191760}
 #building #alignment input{width:76px}
 #building #alignment .row{display:flex;flex-wrap:wrap;gap:6px;font-size:13px}
 #footprints{display:block;width:100%;margin:12px 0;background:white;cursor:crosshair;touch-action:manipulation}
 #buildingControls{display:flex;align-items:center;gap:3px}
 #buildingControls select{max-width:148px;color:inherit;background:inherit}
 #buildingControls option{color:#171917;background:#fff}
 #v-work #tb{overflow-x:auto}
 #v-work #tb>*{flex-shrink:0}
 #v-work #tb button:not(:has(svg)){padding-inline:9px;font-size:12px}
 #v-work #tb #buildingControls{order:-2;margin-right:6px}
 #v-work #tb #buildingControls button:nth-of-type(-n+2){display:none}
 #v-work #tb #buildingControls select{font-size:13px;padding:5px;border:1px solid #17191738}
 @media(max-width:940px){
  #v-work #tb #buildingControls{display:contents} #v-work #tb #buildingControls select{order:-2}
  #v-work #tb #liveButton{order:-1}
  #stage #heroLinks{flex-wrap:wrap;gap:6px 12px}
 }
 #v-work #tb #liveButton{background:#35432f;color:#fff;padding:4px 10px;border-radius:4px}
 #v-studio #scanMode{max-width:100%}
 `
 document.head.append(css)

 const msg=s=>$('#levelStatus').textContent=s
 const start=$('#startLevels'),setup=$('#buildingSetup'),actions=$('#levelActions')
 let sources=[],queue=[],current=null,version=0,loading=false,accepted=[]
 const slots=['Ground','First','Second']
 function lock(on){
  loading=on
  for(const id of ['addLevels','openLevels','tryDuplex','heroDuplex','startLevels','retryLevel'])$('#'+id).disabled=on
 }
 function reset(){
  version++;current=null;queue=[];accepted=[];sources=[]
  $('#levelPages').replaceChildren()
  setup.hidden=false;setup.open=false;start.hidden=actions.hidden=true
  $('#tryDuplex').hidden=false
  if($('#resumeAlign'))$('#resumeAlign').hidden=true
  $('#retryLevel').hidden=false
  $('#alignment').close()
  lock(false)
 }
 function cancel(){
  planService.cancel()
  reset();msg('Building cancelled. Choose a new plan.')
 }
 $('#cancelLevels').onclick=cancel
 const preview=async file=>{
  const url=URL.createObjectURL(file)
  try{
   const im=new Image();im.src=url;await im.decode()
   if(im.naturalWidth*im.naturalHeight>16000000)throw Error('Choose images under 16 megapixels.')
   const c=document.createElement('canvas')
   c.width=180;c.height=Math.min(240,Math.round(180*im.naturalHeight/im.naturalWidth))
   c.getContext('2d').drawImage(im,0,0,c.width,c.height)
   return c.toDataURL()
  }finally{URL.revokeObjectURL(url)}
 }
 function showPages(items){
  sources=items
  const parent=$('#levelPages')
  parent.replaceChildren()
  items.forEach((item,i)=>{
   const row=document.createElement('div'),im=new Image(),choice=document.createElement('select'),name=document.createElement('input')
   im.src=item.thumb;im.alt='Sheet '+(i+1)
   choice.add(new Option('Sheet '+(i+1)+' · exclude',''))
   slots.forEach((s,j)=>choice.add(new Option('Sheet '+(i+1)+' · '+s,String(j))))
   choice.setAttribute('aria-label','Sheet '+(i+1)+' assignment')
   name.maxLength=50;name.placeholder='Custom floor name';name.setAttribute('aria-label','Sheet '+(i+1)+' name')
   item.choice=choice;item.field=name
   if(!item.page)choice.value=String(i)
   row.append(im,choice,name);parent.append(row)
  })
  start.hidden=false
  msg('Assign Ground and First. Add Second if needed.')
 }
 async function prepare(files){
  if(!files.length||loading||current)return
  const id=++version
  lock(true);start.hidden=true;$('#levelPages').replaceChildren()
  try{
   if(files.some(f=>f.size>10485760))throw Error('Limit each file to 10 MiB.')
   if(files.length===1&&files[0].type==='application/pdf'){
    msg('Reading PDF pages…')
    const {pages}=await planService.pages(files[0])
    if(pages.length<2)throw Error('Use the single-plan upload for a one-page PDF.')
    if(id===version)showPages(pages.map((thumb,i)=>({file:files[0],thumb,page:i+1})))
   }else{
    if(files.length<2||files.length>3||files.some(f=>!/^image\/(jpeg|png|webp)$/.test(f.type)))throw Error('Choose one PDF or two to three images together.')
    const items=[]
    for(const file of files)items.push({file,thumb:await preview(file)})
    if(id===version)showPages(items)
   }
  }catch(e){if(id===version)msg(e.message)}
  finally{if(id===version)lock(false)}
 }
 $('#floorFiles').onchange=e=>{prepare([...e.target.files]);e.target.value=''}
 $('#addLevels').onclick=()=>$('#floorFiles').click()
 $('#openLevels').onclick=()=>$('#savedLevels').click()
 const begin=items=>{
  queue=items;accepted=[]
  setup.hidden=$('#tryDuplex').hidden=true
  actions.hidden=false;$('#retryLevel').hidden=false
  read()
 }
 start.onclick=()=>{
  const chosen=sources.filter(s=>s.choice.value!=='').sort((a,b)=>a.choice.value-b.choice.value)
  if(chosen.length<2||chosen.some((s,i)=>Number(s.choice.value)!==i))return msg('Assign each floor once, starting with Ground and First.')
  begin(chosen.map((s,i)=>({file:s.file,page:s.page||1,name:s.field.value.trim()||slots[i]})))
 }
 async function read(){
  const id=++version
  current=queue[accepted.length]
  lock(true)
  msg('Floor '+(accepted.length+1)+' of '+queue.length+' · '+current.name+' · reading drawing…')
  const ok=await takeFile(current.file,current)
  if(id!==version)return
  lock(false)
  msg(current.name+(ok?' · Check width, walls and openings, then confirm below.':' · Review the error below. Retry this floor or cancel.'))
 }
 $('#retryLevel').onclick=read
 async function sample(){
  go('studio')
  if(loading||current||accepted.length)return box.scrollIntoView({block:'center'})
  const id=++version
  lock(true);msg('Opening the two duplex drawings…')
  try{
   const files=await Promise.all([0,1].map(async i=>{
    const r=await fetch('/sheets/duplex-'+i+'.pdf')
    if(!r.ok)throw Error('Sample unavailable. Try again.')
    return {file:new File([await r.blob()],slots[i]+'.pdf',{type:'application/pdf'}),page:1,name:slots[i]}
   }))
   if(id===version){$('#scanMode').value='1';begin(files)}
  }catch(e){if(id===version){msg(e.message);lock(false)}}
 }
 $('#tryDuplex').onclick=sample
 function row(plan,review,page){
  const xs=plan.footprint.map(p=>p[0]),zs=plan.footprint.map(p=>p[1])
  const b={x:Math.min(...xs),z:Math.min(...zs),w:plan.width,d:plan.depth}
  plan.cost=clone(SAMPLE.cost)
  return {b,plan,review,page,x:0,z:0,angle:0}
 }
 function accept(plan,review){
  const entry=row(plan,review,current.page)
  entry.plan.level=accepted.length
  accepted.push(entry)
  if(accepted.length<queue.length)return read()
  current=null;queue=[];planService.cancel()
  finish()
 }
 function finish(){
  setup.hidden=$('#tryDuplex').hidden=true
  actions.hidden=false
  $('#retryLevel').hidden=true
  msg('Floors reviewed · confirm alignment to open your building.')
  $('#alignLevel').replaceChildren(...accepted.slice(1).map((f,i)=>new Option(f.plan.name,i+1)))
  if(!$('#resumeAlign')){
   const button=document.createElement('button')
   button.id='resumeAlign';button.textContent='Align floors'
   button.onclick=()=>$('#alignment').showModal()
   actions.append(button)
  }
  $('#resumeAlign').hidden=false
  loadTransform()
  $('#alignment').showModal()
 }
 function save(){
  window.volumFloors.sync()
  const rows=[...window.volumFloors.floors.values()].map(({review,x,z,angle,page,plan})=>({review,x,z,angle:angle||0,page,readings:roomClimate.save(plan)}))
  dl('VOLUM-reviewed-plans.json',JSON.stringify({version:1,rows}),'application/json')
  toast('Saved reviewed plans and alignment. Later workspace edits are separate.')
 }
 $('#savedLevels').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file||loading)return
  const id=++version
  lock(true)
  try{
   if(file.size>1500000)throw Error()
   const data=JSON.parse(await file.text())
   if(data.version!==1||!Array.isArray(data.rows)||![2,3].includes(data.rows.length))throw Error()
   const rows=[]
   for(const {review,x,z,angle,page,readings} of data.rows){
    if(!review?.confirmed||![x,z,angle].every(Number.isFinite)||Math.max(Math.abs(x),Math.abs(z))>100||Math.abs(angle)>Math.PI*2||!Number.isInteger(page)||page<1||page>20)throw Error()
    const plan=await planService.validate(review)
    plan.level=rows.length
    roomClimate.load(plan,readings)
    rows.push({...row(plan,review,page),x,z,angle})
   }
   if(id===version){accepted=rows;finish()}
  }catch{msg('Could not verify this file. Choose a valid VØLUM reviewed plans JSON.')}
  finally{lock(false)}
 }
 // Overlay in metres, relative to the upper-left wall bounds.
 let picks=[],matching=false,toWorld
 const canvas=$('#footprints'),pen=canvas.getContext('2d')
 const target=()=>accepted[+$('#alignLevel').value]
 function rotated([x,z],a){
  return [Math.cos(a)*x-Math.sin(a)*z,Math.sin(a)*x+Math.cos(a)*z]
 }
 function local(f,[x,z]){return [x-f.b.x,z-f.b.z]}
 function transform(f,pt){
  const [x,z]=rotated(local(f,pt),f.angle)
  return [x+f.x,z+f.z]
 }
 function loadTransform(){
  picks=[];matching=false
  const f=target()
  $('#moveX').value=f.x;$('#moveZ').value=f.z;$('#alignAngle').value=f.angle*180/Math.PI
  paint()
 }
 function paint(){
  const f=target(),rows=[accepted[0],f]
  const points=rows.flatMap(r=>r.plan.footprint.map(pt=>transform(r,pt)))
  const limits=i=>[Math.min(...points.map(p=>p[i])),Math.max(...points.map(p=>p[i]))]
  const [x,X]=limits(0),[z,Z]=limits(1),k=Math.min(610/(X-x),284/(Z-z))
  const dx=330-k*(X+x)/2,dy=165-k*(Z+z)/2
  toWorld=(a,b)=>[(a-dx)/k,(b-dy)/k]
  pen.clearRect(0,0,660,330)
  rows.forEach((r,i)=>{
   pen.strokeStyle=i?'#66804d':'#171917';pen.lineWidth=i?3:2
   pen.setLineDash(i?[6,3]:[])
   for(const wall of r.plan.walls){
    pen.beginPath()
    for(const p of [wall.a,wall.b]){
     const [u,v]=transform(r,p)
     pen.lineTo(dx+k*u,dy+k*v)
    }
    pen.stroke()
   }
  })
  for(const [a,b] of picks){
   pen.beginPath();pen.arc(dx+a*k,dy+b*k,6,0,2*Math.PI);pen.fillStyle='#ae5425';pen.fill()
  }
  $('#alignNote').textContent=matching?['Tap point A on ground.','Tap point B on ground.','Tap A on the upper floor.','Tap B on the upper floor.'][picks.length]:'Check that shared walls or stair cores line up. Floor heights follow the reviewed walls plus a 12 cm illustrative slab.'
  $('#openBuilding').disabled=matching
 }
 canvas.onclick=e=>{
  if(!matching)return
  const rect=canvas.getBoundingClientRect(),f=target()
  picks.push(toWorld((e.clientX-rect.left)*660/rect.width,(e.clientY-rect.top)*330/rect.height))
  if(picks.length<4)return paint()
  const [a,b,c,d]=picks
  const length=(u,v)=>Math.hypot(v[0]-u[0],v[1]-u[1])
  if(length(a,b)<.4||Math.abs(length(a,b)-length(c,d))>length(a,b)*.1){
   loadTransform();$('#alignNote').textContent='Spans disagree. Check scale and pick two widely spaced points.';return
  }
  const angle=(u,v)=>Math.atan2(v[1]-u[1],v[0]-u[0])
  const delta=angle(a,b)-angle(c,d)
  const [x,z]=rotated([c[0]-f.x,c[1]-f.z],delta)
  if(Math.max(Math.abs(a[0]-x),Math.abs(a[1]-z))>100)return loadTransform()
  f.x=a[0]-x;f.z=a[1]-z;f.angle=(f.angle+delta)%(Math.PI*2)
  loadTransform()
 }
 $('#alignLevel').onchange=loadTransform
 $('#matchCorners').onclick=()=>{picks=[];matching=true;paint()}
 $('#resetAlign').onclick=()=>{Object.assign(target(),{x:0,z:0,angle:0});loadTransform()}
 for(const id of ['moveX','moveZ','alignAngle'])$('#'+id).oninput=()=>{
  const [x,z,degrees]=['moveX','moveZ','alignAngle'].map(k=>$('#'+k).valueAsNumber)
  if(![x,z,degrees].every(Number.isFinite)||Math.abs(degrees)>360||Math.max(Math.abs(x),Math.abs(z))>100){
   $('#alignNote').textContent='Use offsets within 100 m and angles within 360°.'
   $('#openBuilding').disabled=true;return
  }
  matching=false;picks=[]
  Object.assign(target(),{x,z,angle:degrees*Math.PI/180});paint()
 }
 $('#backLevels').onclick=()=>$('#alignment').close()
 $('#openBuilding').onclick=()=>{
  const rows=accepted
  if(window.volumFloors.floors.size&&!confirm('Replace the current session assembly?'))return
  reset()
  rows.forEach(f=>PM.put(f.plan))
  window.volumFloors.open(rows)
  msg('')
 }
 window.Building={get current(){return current},retry:read,accept,save}
})()
