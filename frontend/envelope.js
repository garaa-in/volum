'use strict';
;(()=>{
 const panel=document.createElement('section')
 panel.id='env';panel.hidden=true;panel.setAttribute('aria-label','Building reconstruction')
 panel.innerHTML=`
 <div class="ebar"><b>VØLUM</b><span> / Building envelope</span>
 <button id="eFull">Full screen</button><button id="eClose">Close ×</button></div>
 <div class="eview">
 <div id="eScene"></div>
 <div id="eOriginal"><div id="ePaper"><svg id="eSheet" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
 <image id="eImage"/><polygon id="eBoundary" fill="#73cfa852" stroke="#14634c" stroke-width="3"/>
 <rect id="eElevation" fill="none" stroke="#b46322" stroke-width="3" stroke-dasharray="8 6"/></svg></div>
 <div class="eRefs"><select id="ePage" aria-label="Reference view"></select><button id="ePlus">+ Photo</button><input id="ePhoto" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden></div></div>
 <div id="eCam"><select id="eView" aria-label="View"></select><button data-view="in" aria-label="Zoom in">＋</button><button data-view="out" aria-label="Zoom out">−</button>
 <button id="eFurnish">Furnish</button><button id="eCompare">Compare</button><button id="eEdit">Edit</button></div>
 <div id="eWalk" hidden><button data-dir="a">←</button><button data-dir="w">↑</button><button data-dir="s">↓</button><button data-dir="d">→</button><button data-view="iso">Exit walk</button></div>
 <div id="eInfo" role="status"></div>
 <div id="eTime"><button id="eStart" title="Restart construction">↺</button><button id="ePlay">Play</button>
 <input type="range" aria-label="Construction progress" min="0" max="1000" value="1000" id="eScrub">
 <select id="eRate" aria-label="Playback speed"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
 <small id="eStage"></small></div>
 </div>
 <aside id="eSide">
 <small id="eKicker"></small><h2 id="eTitle"></h2>
 <p id="eDetected"></p><p id="eConflict"></p>
 <div id="eInputs"></div>
 <details id="eFine"><summary>Structure & finishes</summary><div id="eDetails"></div></details>
 <details id="eSource"><summary>Evidence & limits</summary><p id="eNotes"></p>
 <p>Inferred · floor spacing, bays, rails, columns, finishes, door and canopy. Construction is illustrative. Photos are for visual checks only.</p>
 <p>Missing · surveyed measurements, room layouts, stair paths, foundations and site boundaries. No confidence scores are implied.</p></details>
 <label id="eConfirm"><input type="checkbox" id="eChecked"> I checked the outline, heights and scale.</label>
 <p id="eError" role="alert"></p>
 <button id="eBuild">Generate exterior ↗</button>
 <div id="eTools">
 <div class="erow"><button id="eUndo">Undo</button><button id="eRedo">Redo</button><button id="eReset">Reset</button></div>
 <div class="erow"><button data-view="night">Day / night</button><button data-view="wire">Wireframe</button><button data-view="section">Section</button><button data-view="measure">Measure</button></div>
 <p>Drag to orbit · Shift-drag to pan · Wheel to zoom. Pick a part to inspect. Scroll the timeline to build.</p>
 <div class="erow"><select id="eFormat" aria-label="Export format"><option value="json">Editable JSON</option><option value="glb">GLB</option><option value="gltf">glTF</option><option value="obj">OBJ</option><option value="stl">STL</option><option value="png">PNG</option><option value="large">PNG · 3840 px</option><option value="report">Print / PDF report</option></select>
 <button id="eExport">Export ↓</button></div>
 <p>Model exports include the complete approved exterior. Files omit the original images. STL and OBJ use metre coordinates.</p>
 </div>
 </aside>`
 document.body.append(panel)
 const $e=id=>panel.querySelector('#e'+id)
 const report=document.createElement('section')
 report.id='envPrint'
 report.innerHTML='<b>VØLUM　 /　 RECONSTRUCTION REPORT</b><h1>Building envelope</h1><img alt="Current reconstruction"><h3>Reviewed parameters</h3><p></p><h3>Drawing evidence</h3><p></p><h3>Interpretation</h3><p></p>'
 document.body.append(report)
 function prepareReport(){
  if(panel.hidden||!approved)return
  const p=active,model=viewer.state.model
  const rows=report.querySelectorAll('p')
  report.querySelector('img').src=viewer.snapshot()
  rows[0].textContent='Building '+p.width+' × '+p.depth+' m · height '+p.height+' m · '+p.levels+' levels · '+model.top.toFixed(2)+' m per floor. '+model.zones.map(([name,,count])=>name+' · '+count+' levels').join(' / ')+'. '+(source.court?'Base court '+p.courtWidth+' × '+p.courtDepth+' m. Wing reach '+p.left+'% and '+p.right+'%.':'')
  rows[1].textContent='Page '+source.page+' · '+source.kind+' · '+source.outline.length+' perimeter vertices. '+(source.elevation?source.elevation.rows+' window rows detected. ':'')+(source.levels.length?'OCR storey candidates · '+source.levels.join(', ')+'. ':'')+'Extracted features · '+(source.features.join(', ')||'no labels')+'.'
  rows[2].textContent=(p.towers?source.cores.length+' circular cores at '+(p.inward?'inferred courtyard junctions. ':'drawing positions. '):'')+'Editable scale and heights. Facades, openings, structure and roof details are illustrative. Photographs are visual checks. No survey or structural certification. Interior routes and site boundaries are unverified.'
 }
 window.addEventListener('beforeprint',prepareReport)
 const starter=document.createElement('div')
 starter.id='envEntry'
 starter.innerHTML='<button id="envChoose">Reconstruct building exterior ↗</button> <button id="envSaved">Open 3D project</button><input type="file" hidden accept=".json,.glb" id="envFile"><small>Roof plan or architectural sheet · set PDF page below</small>'
 $('#drop').before(starter)
 const mode=new Option('Exterior · roof / reference sheet','3')
 $('#scanMode').add(mode)
 $('#envChoose').onclick=()=>{$('#scanMode').value='3';$('#file').click()}
 $('#envSaved').onclick=()=>$('#envFile').click()
 const fieldDefs={
  width:['Building width · m',5,240],depth:['Drawing depth · m',5,240],levels:['Storeys incl. ground',1,16,1],
  height:['Height to top slab · m',2.4,90],drop:['Centre · floors removed',0,15,1],
  leftDrop:['Left · floors removed',0,15,1],rightDrop:['Right · floors removed',0,15,1],
  courtWidth:['Court width · m',1,230],courtDepth:['Court depth · m',1,230],
  left:['Left wing reach · %',45,160],right:['Right wing reach · %',45,160],
  towers:['Round cores'],inward:['Move cores to courtyard corners'],radius:['Core radius · %',55,135],
  pitch:['Bay spacing · m',2.5,9],wall:['Wall thickness · m',.1,.8],window:['Window width · % of bay',0,86],
  door:['Entrance width · m',1,5],solar:['Illustrative solar rows'],canopy:['Entrance canopy'],columns:['Perimeter columns'],roof:['Roof slabs'],
  color:['Exterior','color'],accent:['Floor bands','color']
 }
 const fields={}
 for(const [k,[name,lo,hi,step]] of Object.entries(fieldDefs)){
  const label=document.createElement('label'),input=document.createElement('input')
  input.id='ef-'+k
  input.type=lo==='color'?'color':lo===undefined?'checkbox':'number'
  if(input.type==='number'){input.min=lo;input.max=hi;input.step=step||'any'}
  label.append(name,input);fields[k]=input
  $e(['width','depth','levels','height','drop','inward'].includes(k)?'Inputs':'Details').append(label)
 }
 let provisional=false,source,viewer,approved=false,history=[],index=-1,active,refs=[],full=false,comparing=false
 const say=m=>{$e('Info').textContent=m}
 const err=m=>{$e('Error').textContent=m}
 const guard=fn=>(...a)=>{try{return fn(...a)}catch(e){err(e.message);say(e.message)}}
 const mobile=()=>innerWidth<820
 const theme=(id,on)=>panel.classList.toggle(id,on)
 // Furniture belongs to the current building, in the same coordinates as its slabs.
 const tray=document.createElement('div')
 tray.id='eTray'
 tray.innerHTML=`
 <div class="efRow"><select id="eLevel" aria-label="Furniture floor"></select>
 <select id="eKind" aria-label="Furniture type"></select>
 <button id="eAdd">+ Add cabinet</button><button id="eFit">Show floor</button></div>
 <div class="efRow"><select id="eObjects" aria-label="Placed furniture"></select>
 <input id="eFinish" type="color" value="#ad7747" title="Furniture finish" aria-label="Furniture finish">
 <button id="eTurn">Rotate 90°</button><button id="eRelocate">Move</button>
 <button id="eLocate">Focus</button><button id="eRemove">Remove</button></div>
 <div class="efRow"><button id="eUndoItem">Undo</button><button id="eRedoItem">Redo</button>
 <button id="eSaveItems">Save 3D project</button><button id="eDone">Done</button></div>`
 panel.querySelector('.eview').append(tray)
 for(const key of Object.keys(FloorFurniture.items))$e('Kind').add(new Option(key,key))
 let furnishing=false,selected=-1,relocate=false,itemLog=[],cursor=0,priorPanel=true
 const objects=()=>active?.furniture||[]
 const floor=()=>Number($e('Level').value)
 const editor={
  on:()=>furnishing,moving:()=>relocate,
  select(index){selected=index;relocate=false;refreshItems()},
  valid:pt=>!!pt&&!!objects()[selected]&&FloorFurniture.fits(viewer.state.model,{...objects()[selected],x:pt.x,z:pt.z},objects(),selected),
  place:guard(pt=>{
   if(!editor.valid(pt))throw Error('Pick a clear spot inside this floor, away from walls and other items.')
   replace({x:pt.x,z:pt.z})
  })
 }
 function refreshItems(){
  const picker=$e('Objects')
  picker.replaceChildren(new Option('Select item','-1'))
  objects().forEach((f,i)=>{if(f.level===floor())picker.add(new Option(f.type+' '+(i+1),i))})
  picker.value=selected
  const f=objects()[selected]
  if(f)$e('Finish').value=f.finish
  for(const k of ['Turn','Remove','Relocate','Locate'])$e(k).disabled=!f
  $e('UndoItem').disabled=cursor<=0;$e('RedoItem').disabled=cursor>=itemLog.length-1
  $e('Relocate').textContent=relocate?'Cancel move':'Move'
 }
 function editLevel(n,focus=false){
  $e('Level').value=String(n)
  viewer.editFloor(n)
  const i=objects().findIndex(f=>f.level===n)
  editor.select(i)
  if(i>=0)viewer.highlight(i,focus&&objects()[i])
  else say('1 m grid · open floor without verified classroom walls.')
 }
 function startFurniture(){
  if(!approved)throw Error('Generate the building before furnishing.')
  if(furnishing)return
  if(provisional){
   if(!confirm('Use these estimated measurements for furnishing? Check the dimensions in Edit if you want to change them first.'))return
   provisional=false;$e('Build').textContent='Apply changes ↗'
   $e('Conflict').textContent='Estimated dimensions confirmed for this model.'
  }
  priorPanel=panel.classList.contains('editing')
  furnishing=true;compare(false);theme('editing',false);theme('furnishing',true)
  itemLog=[objects()];cursor=0
  $e('Level').replaceChildren()
  for(let i=0;i<active.levels;i++)$e('Level').add(new Option(i?'Floor '+i:'Ground',i))
  editLevel(viewer.state.solo>=0?viewer.state.solo:objects()[0]?.level??0,true)
 }
 function endFurniture(){
  if(!furnishing)return
  furnishing=false;relocate=false;selected=-1
  if(cursor>0){
   history.splice(index+1);history.push(active)
   if(history.length>40)history.splice(1,1)
   index=history.length-1;buttons()
  }
  itemLog=[]
  theme('furnishing',false);theme('editing',priorPanel)
  selectView('iso')
 }
 function install(list,i,focus=false){
  viewer.changeFurniture(list,i,focus)
  active={...active,furniture:list}
  itemLog.splice(cursor+1);itemLog.push(list)
  if(itemLog.length>60)itemLog.shift()
  cursor=itemLog.length-1;editor.select(i)
  if(i>=0)say(list[i].type+' · drag to move or choose Move and tap the floor.')
  else say('Item removed.')
 }
 function stepItem(delta){
  const list=itemLog[cursor+delta]
  if(!list)throw Error('No more furniture changes.')
  const changed=delta<0?objects():list
  const before=delta<0?list:objects()
  const n=(changed.find(f=>!before.includes(f))||before.find(f=>!changed.includes(f)))?.level??floor()
  if(floor()!==n)editLevel(n)
  const i=list.findIndex(f=>f.level===n&&!objects().includes(f))
  viewer.changeFurniture(list,i,i>=0)
  active={...active,furniture:list};cursor+=delta;editor.select(i)
  say(delta<0?'Furniture change undone.':'Furniture change restored.')
 }
 function replace(props){
  if(selected<0)throw Error('Select an item first.')
  const list=objects().slice()
  list[selected]={...list[selected],...props}
  install(list,selected)
 }
 function addItem(type){
  const piece={type,level:floor(),turn:0,finish:$e('Finish').value}
  const item=FloorFurniture.suggest(viewer.state.model,piece,objects(),viewer.target())
  install([...objects(),item],objects().length,true)
 }
 $e('Furnish').onclick=guard(startFurniture)
 $e('Done').onclick=endFurniture
 $e('Fit').onclick=()=>{
  viewer.editFloor(floor());viewer.highlight(selected)
  say('1 m grid · choose Move and tap the new position.')
 }
 $e('Level').onchange=()=>editLevel(floor(),true)
 $e('Kind').onchange=()=>{$e('Add').textContent='+ Add '+$e('Kind').value.toLowerCase()}
 $e('Add').onclick=guard(()=>addItem($e('Kind').value))
 $e('Turn').onclick=guard(()=>replace({turn:(objects()[selected].turn+1)%4}))
 $e('Remove').onclick=guard(()=>install(objects().filter((_,i)=>i!==selected),-1))
 $e('UndoItem').onclick=guard(()=>stepItem(-1))
 $e('RedoItem').onclick=guard(()=>stepItem(1))
 $e('Objects').onchange=e=>{editor.select(+e.target.value);viewer.highlight(selected,objects()[selected])}
 $e('Finish').onchange=guard(e=>{if(selected>=0)replace({finish:e.target.value})})
 $e('Locate').onclick=()=>viewer.highlight(selected,objects()[selected])
 $e('Relocate').onclick=()=>{
  relocate=!relocate
  if(relocate){viewer.editFloor(floor());viewer.highlight(selected);say('Tap the new position on this floor.')}
  else say('')
  refreshItems()
 }
 $e('SaveItems').onclick=guard(()=>{download('json');say('Open the saved JSON with Open 3D project to keep editing.')})

 function preset(s){
  const u=!!s.court
  return {width:'',depth:'',levels:s.elevation?.rows||s.levels[0]||'',height:'',courtWidth:1,courtDepth:1,left:100,right:100,
   drop:s.elevation?.drop||0,leftDrop:0,rightDrop:0,towers:!!s.cores?.length,inward:false,radius:100,
   pitch:4.2,wall:.25,window:60,door:2.4,solar:u&&s.features.includes('solar'),canopy:u,columns:true,roof:true,color:'#e3e5e3',accent:'#8293a4'}
 }
 function fill(p){
  for(const [key,input] of Object.entries(fields)){
   if(input.type==='checkbox')input.checked=p[key]
   else input.value=p[key]
   input.parentElement.hidden=['left','right','leftDrop','rightDrop','drop','courtWidth','courtDepth','solar'].includes(key)?!source.court:
     ['radius','inward','towers'].includes(key)&&!source.cores?.length
  }
 }
 function read(){
  const p={furniture:objects()}
  for(const [key,input] of Object.entries(fields)){
   p[key]=input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:input.value
  }
  validate(p,source);return p
 }
 function validate(p,s){
  if(p.furniture!==undefined)FloorFurniture.validate(p.furniture)
  if(s?.court&&(p.courtWidth>p.width*.87||p.courtDepth>p.depth*.88||p.courtWidth<p.width*.15||p.courtDepth<p.depth*.15))throw Error('Check courtyard dimensions under Structure & finishes. Leave room for the wings.')
  for(const [key,[name,lo,hi,step]] of Object.entries(fieldDefs)){
   const v=p[key]
   if(lo==='color'?typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v):lo===undefined?typeof v!=='boolean':
      !Number.isFinite(v)||v<lo||v>hi||step&&!Number.isInteger(v))throw Error('Check '+name+(hi?' ('+lo+'–'+hi+').':'.'))
  }
  if(Math.max(p.drop,p.leftDrop,p.rightDrop)>=p.levels)throw Error('Leave at least one floor in each section.')
  if(p.height/p.levels<2.4||p.height/p.levels>8)throw Error('Use 2.4–8 metres per storey. Check height and floor count.')
 }
 function dimensions(){
  const p=Number(fields.width.value)
  const [,,w,h]=source.rect
  fields.depth.value=p?(p*(source.turn%2?w/h:h/w)).toFixed(2):''
 }
 function courtSize(){
  if(!source.court)return
  const [l,r,y]=source.court,[,,w,h]=source.rect
  fields.courtWidth.value=(fields.width.value*(r-l)/(source.turn%2?h:w)).toFixed(2)
  fields.courtDepth.value=(fields.depth.value*(1-y/(source.turn%2?w:h))).toFixed(2)
 }
 fields.width.oninput=()=>{dimensions();courtSize()}
 fields.depth.oninput=courtSize
 function reference(){
  const i=$e('Page').selectedIndex,r=refs[i]
  if(!r)return
  const [w,h]=source.shape
  const svg=$e('Sheet'),img=$e('Image')
  const crop=r.box||[0,0,w,h]
  svg.setAttribute('viewBox',crop.join(' '))
  img.setAttribute('href',r.image)
  img.setAttribute('width',w);img.setAttribute('height',h)
  $e('Boundary').style.display=r.sheet?'':'none'
  $e('Elevation').style.display=r.sheet&&source.elevation?'':'none'
 }
 function addRef(r){
  refs.push(r)
  $e('Page').add(new Option(r.name,String(refs.length-1)))
 }
 $e('Page').onchange=reference
 $e('Plus').onclick=()=>$e('Photo').click()
 $e('Photo').onchange=async e=>{
  const open=source
  for(const f of [...e.target.files].slice(0,5)){
   if(refs.length>=28||f.size>10485760||!/^image\/(png|jpeg|webp)$/.test(f.type)){err('Choose up to five photos, under 10 MiB each.');break}
   try{
    const bitmap=await createImageBitmap(f,{resizeWidth:800,resizeQuality:'high'})
    if(open!==source){bitmap.close();return}
    if(bitmap.height>3400){bitmap.close();throw Error()}
    const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height
    c.getContext('2d').drawImage(bitmap,0,0);bitmap.close()
    addRef({image:c.toDataURL('image/jpeg',.85),name:'Photo '+(refs.length+1)})
    $e('Page').selectedIndex=refs.length-1;reference()
   }catch{err('Unreadable photo. Choose a smaller JPEG or PNG.')}
  }
  e.target.value=''
 }
 function selectView(k){
  if(!approved)throw Error('Confirm the drawing first.')
  const n=Number(k)
  viewer.view(Number.isInteger(n)?n:k)
  if([...$e('View').options].some(o=>o.value===String(k)))$e('View').value=k
  if(k==='walk')say('Courtyard · drag to look · WASD to move')
 }
 function compare(on){
  if(on&&!refs.length){$e('Photo').click();return}
  comparing=on;theme('compare',on);$e('Compare').textContent=on?'Model':'Compare'
  if(mobile()&&on)theme('editing',false)
 }
 function progress(t,name,play,walk){
  $e('Scrub').value=t*1000;$e('Play').textContent=play?'Pause':'Play'
  $e('Stage').textContent='Illustrative build · '+name
  $e('Walk').hidden=!walk
  theme('sheetOnly',t<.07&&refs.length>0)
 }
 function render(p,reset=false){
  validate(p,source)
  if(!viewer)viewer=EnvelopeView($e('Scene'),say,say,progress,editor)
  theme('built',true);theme('editing',!mobile())
  try{viewer.build(source,p,reset)}catch(e){theme('built',approved);if(e.message.startsWith('Furniture'))throw e;throw Error('Cannot build this geometry. Check bay spacing, dimensions and WebGL support.')}
  approved=true;active=p
  $e('View').replaceChildren()
  for(const [value,name] of Object.entries({iso:'All · courtyard',front:'Front',rear:'Rear',left:'Left',right:'Right',top:'Top',entrance:'Entrance',...(source.court?{walk:'Walk courtyard',cut:'Setback'}:{}),explode:'Exploded'}))$e('View').add(new Option(name,value))
  for(let i=0;i<p.levels;i++)$e('View').add(new Option(i?'Floor '+i:'Ground',i))
  $e('Kicker').textContent='EXTERIOR / '+p.levels+' LEVELS'
  $e('Title').textContent='Building editor'
  $e('Build').textContent='Apply changes ↗'
  const {inner,L,R}=viewer.state.model
  $e('Detected').textContent=p.width+' × '+p.depth+' m · '+(p.height/p.levels).toFixed(2)+' m per level'+(source.court?' · Approx. court span '+(R-L).toFixed(1)+' × '+((inner+p.depth/2)*Math.min(p.left,p.right)/100).toFixed(1)+' m':'')
  $e('Conflict').textContent='Illustrative exterior · select any visible part to inspect.'
  err('');say('');compare(false);fill(p)
 }
 function apply(p,reset=false){
  render(p,reset)
  history.splice(index+1);history.push(p)
  if(history.length>40)history.splice(1,1)
  index=history.length-1;buttons()
 }
 function buttons(){
  $e('Undo').disabled=index<=0;$e('Redo').disabled=index>=history.length-1
 }
 function move(delta){
  const i=index+delta
  if(!history[i])throw Error('No more edits in this direction.')
  render(history[i]);index=i;buttons()
 }
 function open(s,p){
  provisional=false;source=s;approved=false;history=[];index=-1;refs=[];active=null;err('');say('')
  panel.className='editing';panel.hidden=false;comparing=false
  document.body.classList.add('envOpen')
  $e('Checked').checked=false;$e('Fine').open=false;$e('Source').open=false
  $e('Kicker').textContent='PAGE '+s.page+' / REVIEW'
  $e('Title').textContent='Check the outline'
  $e('Build').textContent='Generate exterior ↗'
  const u=!!s.court,rows=s.elevation?.rows
  $e('Detected').textContent=(u?'Open court · '+s.cores.length+' circular proposals':'Closed footprint')+
    (rows?' · '+rows+' window rows':'')+(s.levels.length?' · OCR suggests '+s.levels.join(' or ')+' storeys':'')
  $e('Conflict').textContent='Green shows the roof outline.'+(rows?' Amber marks a possible elevation. Confirm the centre height drop.':'')+' Verify the street side, scale and levels. Depth follows the drawing ratio unless edited.'
  $e('Notes').textContent='Page '+s.page+' · '+(s.features.join(', ')||'No feature labels read')+
   '. '+(s.dimensions.length?'Unverified OCR snippets · '+s.dimensions.join(' / ')+'. ':'')+'Site and building dimensions may differ. Conflicting labels require manual confirmation.'
  $e('Page').replaceChildren()
  if(s.image){
   const [a,b,w,h]=s.rect
   addRef({image:s.image,sheet:true,name:'Sheet '+s.page+' · outline'})
   addRef({image:s.image,sheet:true,name:'Footprint detail',box:[a-w*.065,b-h*.13,w*1.13,h*1.26]})
   if(s.elevation)addRef({image:s.image,sheet:true,name:'Elevation detail',box:s.elevation.rect})
   for(const r of s.references||[])addRef({image:r.image,name:'Page '+r.page+' · reference'})
   $e('Boundary').setAttribute('points',s.outline.map(pt=>pt.join(',')).join(' '))
   if(rows)['x','y','width','height'].forEach((key,i)=>$e('Elevation').setAttribute(key,s.elevation.rect[i]))
   reference()
   if(s.cores?.length)$e('Conflict').textContent+=' Compare core positions with your photos. Moving them is an interpretation.'
  }else{$e('Image').removeAttribute('href');$e('Boundary').style.display=$e('Elevation').style.display='none'}
  fill(p||preset(s))
  $('#voText').placeholder='Try “show the front”'
  if(p)apply(p,true)
  else if(s.schedule){
   fields.width.value=s.schedule.width;dimensions()
   fields.depth.value=s.schedule.depth;courtSize()
   fill({...preset(s),courtWidth:+fields.courtWidth.value,courtDepth:+fields.courtDepth.value,...s.schedule})
   provisional=true
   apply(read(),true)
   $e('Kicker').textContent='PREVIEW / PAGE '+s.page
   $e('Title').textContent='Check dimensions'
   $e('Conflict').textContent='Values from the PDF measurement table. Check estimated dimensions and core placement before exporting.'
   $e('Build').textContent='Confirm measurements ↗'
   say('PDF dimensions applied · review before export')
  }
  else fields.width.focus({preventScroll:true})
 }
 function close(){
  if(furnishing)endFurniture()
  viewer?.stop();panel.hidden=true;document.body.classList.remove('envOpen')
  $('#voText').placeholder='Type a command'
  if(document.fullscreenElement===panel)document.exitFullscreen()
  $('#envReturn').hidden=false
 }
 const back=document.createElement('button')
 back.id='envReturn';back.hidden=true;back.textContent='Resume exterior'
 starter.append(back)
 back.onclick=()=>{panel.hidden=false;document.body.classList.add('envOpen');if(approved)render(active)}
 $e('Close').onclick=close
 $e('Build').onclick=guard(()=>{
  if(!approved&&!$e('Checked').checked)throw Error('Review the outline and tick the confirmation box.')
  apply(read(),!approved);provisional=false
 })
 $e('View').onchange=guard(e=>selectView(e.target.value))
 $e('Compare').onclick=guard(()=>compare(!comparing))
 $e('Edit').onclick=()=>{panel.classList.toggle('editing');if(mobile())compare(false)}
 $e('Undo').onclick=guard(()=>move(-1))
 $e('Redo').onclick=guard(()=>move(1))
 $e('Reset').onclick=guard(()=>{if(confirm('Reset the exterior to your first confirmed settings?'))apply(history[0],true)})
 $e('Full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await panel.requestFullscreen()}catch{say('Full screen is unavailable on this device.')}}
 panel.querySelectorAll('[data-view]').forEach(el=>el.onclick=guard(()=>selectView(el.dataset.view)))
 panel.querySelectorAll('[data-dir]').forEach(el=>el.onclick=()=>viewer.step(el.dataset.dir))
 $e('Play').onclick=()=>viewer.play(!viewer.state.playing)
 $e('Start').onclick=()=>{if(refs.length){$e('Page').selectedIndex=0;reference()}viewer.seek(0);viewer.play(true)}
 $e('Scrub').oninput=e=>viewer.seek(+e.target.value/1000)
 $e('Time').onwheel=e=>{e.preventDefault();viewer.seek(viewer.state.t+e.deltaY*.00048)}
 $e('Rate').onchange=e=>viewer.rate(+e.target.value)
 panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&viewer?.state.walk)selectView('iso')})
 function pack(){
  const {image,references,...evidence}=source
  return {format:'volum-envelope-1',units:'m',evidence,parameters:active}
 }
 function download(type){
  if(provisional){theme('editing',true);$e('Build').scrollIntoView({block:'center'});throw Error('Confirm the PDF measurements before export.')}
  if(type==='json')return dl('VOLUM-exterior.json',JSON.stringify(pack()),'application/json')
  if(type==='report'){
   prepareReport();report.querySelector('img').decode().then(()=>window.print()).catch(()=>say('Report unavailable. Try again.'));return
  }
  viewer.download(type,type==='glb'?pack():undefined)
 }
 $e('Export').onclick=guard(()=>download($e('Format').value))
 $('#envFile').onchange=e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  openFile(file)
 }
 async function openFile(file){
  try{await loadSave(file)}catch(e){
   const detail=e.message.startsWith('This GLB')?e.message:'Invalid project. Choose a VØLUM exterior JSON or editable GLB.'
   toast(detail)
   if(!panel.hidden){err(detail);say(detail)}
  }
 }
 async function loadSave(file){
  let project
  if(/\.glb$/i.test(file.name)){
   if(file.size>96*1024*1024||file.size<20)throw Error()
   const head=new DataView(await file.slice(0,20).arrayBuffer())
   const length=head.getUint32(12,true)
   if(head.getUint32(0,true)!==0x46546c67||head.getUint32(4,true)!==2||head.getUint32(8,true)!==file.size||
      head.getUint32(16,true)!==0x4e4f534a||length>3000000||length+20>file.size)throw Error()
   // Read only the reviewed VOLUM data. Never load external GLB resources.
   const data=JSON.parse(await file.slice(20,20+length).text())
   project=data.nodes?.find(n=>n.extras?.volumProject)?.extras.volumProject
   if(!project)throw Error('This GLB is view-only. Open the matching exterior JSON or dimensioned PDF to furnish it.')
   if(JSON.stringify(project).length>64000)throw Error()
  }else{
   if(file.size>64000)throw Error()
   project=JSON.parse(await file.text())
  }
  const {format,units,evidence:s,parameters:p}=project
  if(format!=='volum-envelope-1'||units!=='m'||!s||s.image||s.references)throw Error()
  validate(p)
  const vec=(v,n,max=2800)=>Array.isArray(v)&&v.length===n&&v.every(a=>Number.isFinite(a)&&a>=0&&a<=max)
  if(!vec(s.shape,2)||!vec(s.rect,4)||Math.min(...s.rect.slice(2))<45||!Number.isInteger(s.turn)||s.turn<0||s.turn>3||
   !Number.isInteger(s.page)||s.page<1||s.page>20||!Array.isArray(s.outline)||s.outline.length<3||s.outline.length>60||
   !s.outline.every(([x,y])=>vec([x-s.rect[0],y-s.rect[1]],2)&&x-s.rect[0]<=s.rect[2]&&y-s.rect[1]<=s.rect[3]))throw Error()
  if(s.kind==='open court'){
   const w=s.rect[s.turn%2?3:2],h=s.rect[s.turn%2?2:3]
   if(!vec(s.court,3)||s.court[0]<=0||s.court[0]>=s.court[1]||s.court[1]>=w||s.court[2]<=0||s.court[2]>=h||!Array.isArray(s.cores)||s.cores.length>2||s.cores.some(c=>!vec(c,3)||c[0]>w||c[1]>h||c[2]>w*.4))throw Error()
  }else if(s.kind!=='outline'||s.court||s.cores)throw Error()
  if(s.elevation&&(!vec(s.elevation.rect,4)||!Number.isInteger(s.elevation.rows)))throw Error()
  if(![s.features,s.dimensions,s.levels].every(a=>Array.isArray(a)&&a.length<=20&&a.every(x=>typeof x==='string'||Number.isInteger(x))))throw Error()
  validate(p,s);open(s,p)
 }
 function command(text){
  if(/^(close|open (the )?upload panel)$/.test(text)){close();go('studio');return 'Blueprint Studio open.'}
  if(/^scroll (up|down)$/.test(text)){
   if(!panel.classList.contains('editing'))throw Error('Open Edit first.')
   $e('Side').scrollBy(0,text.endsWith('up')?-280:280);return 'Scrolled settings.'
  }
  if(!approved)throw Error('Check the measurements and generate the exterior first.')
  const key=text.replace(/^(show me |show |take me |go to |switch to )/,'').replace(/^(the )?(college|building) from (the )?/,'').replace(/^(the |inside the )/,'')
  const add=text.match(/^(?:add|place) (?:a |an )?(cabinet|desk|chair|table|bench|bookcase)$/)
  if(add||text==='furnish'){
   startFurniture()
   if(!furnishing)throw Error('Confirm your dimensions first.')
   if(!add)return 'Furniture tools open.'
   addItem(add[1][0].toUpperCase()+add[1].slice(1))
   return 'Added '+add[1]+' on level '+floor()+'.'
  }
  if(furnishing){
   if(key==='undo'||key==='redo'){stepItem(key==='undo'?-1:1);return 'Furniture updated.'}
   if(key==='done'){endFurniture();return 'Building view restored.'}
   if(!key.endsWith(' floor'))throw Error('Choose Done before using other building controls.')
  }
  const views={front:'front',rear:'rear',side:'right',right:'right',left:'left',top:'top',isometric:'iso',courtyard:'walk','cut-down section':'cut', 'exit walkthrough':'iso','zoom into the main entrance':'entrance','zoom in':'in','zoom out':'out','rotate the building by 90 degrees':'rotate','rotate 90 degrees':'rotate'}
  if(Object.hasOwn(views,key)){selectView(views[key]);return 'View · '+views[key]}
  const floor=key.match(/^(ground|first|second|third|fourth|fifth|sixth|\d+) floor$/)
  if(floor){
   const n=Number.isNaN(+floor[1])?['ground','first','second','third','fourth','fifth','sixth'].indexOf(floor[1]):+floor[1]
   if(n<0||n>=active.levels)throw Error('Floor is outside this building.')
   if(furnishing)editLevel(n,true);else selectView(n);return 'Viewing floor '+n
  }
  if(['night','nighttime','day','daytime'].includes(key)){if(viewer.state.night!==key.startsWith('night'))selectView('night');return 'Lighting · '+key}
  if(['roof','hide the roof','hide roof'].includes(key)){
   apply({...active,roof:key==='roof'});return active.roof?'Roof shown.':'Roof hidden.'
  }
  if(key==='start the construction animation'){$e('Start').click();return 'Construction replay started.'}
  if(key==='original blueprint'){if(!source.image)throw Error('Original image is unavailable.');$e('Page').selectedIndex=0;reference();compare(true);return 'Sheet and model open.'}
  if(key==='export the 3d model'){download('glb');return 'Started GLB export.'}
  if(key==='undo'||key==='redo'){move(key==='undo'?-1:1);return 'Exterior updated.'}
  if(key==='highlight the left wing'||key==='select the fourth object')return viewer.focus(key.includes('fourth')?3:'Left wing')+' selected.'
  if(/^change (the )?exterior colou?r to white$/.test(key)){apply({...active,color:'#ffffff'});return 'White exterior applied.'}
  throw Error('Unsupported exterior command. Try “show the third floor” or “show the front”.')
 }
 window.Envelope={open,openFile,command,get on(){return !panel.hidden},get state(){return viewer?.state},pack}
})()
