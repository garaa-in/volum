'use strict';
(()=>{
 const replay=document.createElement('button')
 replay.textContent='Replay build'
 $('#tb').append(replay)
 const strip=document.createElement('div')
 strip.style.cssText='position:absolute;bottom:64px;left:50%;transform:translateX(-50%);width:min(88%,380px);background:#f5f4ef;color:#171917;padding:10px 16px;z-index:11;font-size:12px'
 strip.innerHTML='<button style="float:right;color:inherit" aria-label="End replay">End</button>Illustrative construction · <span></span><input type="range" min="0" max="1000" value="0" aria-label="Construction stage" style="width:100%;accent-color:#51614c">'
 $('#vp').append(strip);strip.hidden=true
 const slider=strip.querySelector('input')
 let dispose=()=>{}
 strip.querySelector('button').onclick=()=>dispose()
 window.endBuild=()=>dispose()
 window.replayBuild=()=>{
  window.closeClimate?.()
  dispose()
  if(walking)view('reset')
  styleView('solid')
  const target=root,tmp=new T.Group(),state={t:0},items=[],frames=[],floors=[],furniture=[],walls=[]
  const lamps=[amb.intensity,dir.intensity]
  let tween,closed=false
  const gx=new T.BufferGeometry().setFromPoints(P.walls.flatMap(w=>[w.a,w.b].map(([x,z])=>new T.Vector3(x,.04,z))))
  const lines=new T.LineSegments(gx,new T.LineBasicMaterial({color:0xa3ad91}))
  tmp.add(lines)
  const solid=new T.MeshStandardMaterial({color:0x9b9891}),steel=new T.MeshStandardMaterial({color:0x6b5e50})
  const add=(w,h,d,x,y,z,mat,kind,rot=0)=>{
   const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
   mesh.position.set(x,y,z);mesh.rotation.y=rot;tmp.add(mesh);items.push({mesh,kind,y})
  }
  for(const w of P.walls){
   const [x,z]=w.a,dx=w.b[0]-x,dz=w.b[1]-z
   add(Math.hypot(dx,dz),.16,w.t*1.7,x+dx/2,-.08,z+dz/2,solid,0,-Math.atan2(dz,dx))
   for(const d of [-.03,.03])add(.018,w.h,.018,x+d,w.h/2,z,steel,1)
   add(w.t,w.h,w.t,x,w.h/2,z,solid,2)
  }
  scene.add(tmp)
  for(const m of root.children){
   if(m.userData.k==='wall'){
    walls.push(m)
    for(const f of m.children)if(f.geometry.parameters.depth<P.walls[m.userData.i].t-.005||f.geometry.parameters.width<.06)frames.push(f)
   }else if(m.userData.k==='room')floors.push(m)
   else if(m.userData.k==='f')furniture.push(m)
  }
  const step=(x,a,b)=>Math.min(1,Math.max(0,(x-a)/(b-a)))
  function show(t){
   if(closed)return
   if(target!==root||walking||!$('#v-work').classList.contains('on'))return dispose()
   slider.value=Math.round(t*1000)
   strip.querySelector('span').textContent=['Plan','Foundation','Steel','Concrete','Walls','Openings','Finishes','Furniture','Lighting'][Math.min(8,Math.floor(t*9))]
   gx.setDrawRange(0,2*Math.ceil(P.walls.length*step(t,0,.14)));lines.visible=t<.5
   for(const {mesh,kind,y} of items){
    const h=step(t,.105+kind*.11,.24+kind*.11)
    mesh.scale.y=Math.max(.0001,h);mesh.position.y=y*h;mesh.visible=h>0&&t<(kind===0?.73:kind===1?.41:.56)
   }
   for(const m of walls)m.scale.y=Math.max(.0001,step(t,.42,.66))
   for(const m of frames)m.scale.y=Math.max(.0001,step(t,.57,.71))
   for(const m of floors)m.position.y=-.2+.21*step(t,.67,.78)
   for(const m of furniture)m.scale.y=m.scale.x*Math.max(.0001,step(t,.76,.91))
   amb.intensity=lamps[0]*(.5+.5*step(t,.86,1));dir.intensity=lamps[1]*(.38+.62*step(t,.86,1))
   workDirty=true
  }
  dispose=()=>{
   if(closed)return
   closed=true;tween?.kill();strip.hidden=true;scene.remove(tmp);disp(tmp)
   for(const m of [...walls,...frames,...furniture])m.scale.y=m.scale.x
   for(const m of floors)m.position.y=.01
   amb.intensity=lamps[0];dir.intensity=lamps[1];workDirty=true
  }
  strip.hidden=false
  slider.oninput=()=>{tween?.pause();show(+slider.value/1000)}
  strip.onwheel=e=>{e.preventDefault();e.stopPropagation();slider.value=+slider.value+e.deltaY*.5;slider.oninput()}
  if(reduced){show(1);return}
  show(0)
  tween=gsap.to(state,{t:1,duration:8,ease:'none',onUpdate:()=>show(state.t),onComplete:dispose})
 }
 replay.onclick=window.replayBuild
 document.addEventListener('pointerdown',e=>{if(!strip.hidden&&!strip.contains(e.target))dispose()},true)
 const previous=CM.run.bind(CM)
 CM.run=s=>{
  const q=s.toLowerCase().replace(/[.?!]+$/,'').trim()
  const match=q.match(/^(?:change|set|make) (?:the )?(?:(.+?) )?(?:floor|flooring|material)(?: to)? (oak|walnut|concrete|tile|marble|tatami)(?: wood)?$/)
  if(match){
   const rooms=P.rooms.filter(r=>!match[1]||r.n.toLowerCase()===match[1])
   if(!rooms.length)return 'Choose an existing room.'
   rooms.forEach(r=>r.f=match[2]);build();commit();return 'Updated '+rooms.length+' floor finishes.'
  }
  const drop=q.match(/^(?:delete|remove) (?:the )?(?:dining )?(table|sofa|chair|bed|cabinet|lamp|plant)$/)
  if(drop){
   const matches=P.furniture.filter(f=>f.t===drop[1])
   if(matches.length!==1)return 'Select one item and use Remove selected.'
   sel={k:'f',id:matches[0].id};delSel();return 'Removed '+drop[1]+'.'
  }
  const win=q.match(/^add (?:a )?(sofa|lamp|plant|chair|table|cabinet|bed) near (?:the |a )?window$/)
  if(win)return FM.add(win[1],null,true)?'Placed beside a window.':'No clear window position.'
  if(q.includes('near the window'))return 'Specify one item to add beside a window.'
  return previous(q.replace(/\bthree metres\b/,'3 metres'))
 }
})();
;(()=>{
 const trigger=document.createElement('button')
 trigger.id='liveButton'
 trigger.textContent='Live in It'
 trigger.setAttribute('aria-expanded','false')
 $('#tb').append(trigger)
 const panel=document.createElement('div')
 panel.style.cssText='position:absolute;top:52px;right:12px;max-width:min(320px,90%);max-height:75%;overflow:auto;background:#f5f4ef;color:#171917;padding:14px;z-index:12;box-shadow:0 8px 26px #17191733'
 panel.id='climatePanel'
 const css=document.createElement('style')
 css.textContent=`
 #v-work #climatePanel{top:128px!important;max-height:calc(100% - 204px)!important;border-radius:6px}
 body:has(#climatePanel:not([hidden])) #vora{bottom:10px}
 #climatePanel{font:13px/1.5 var(--font,Arial);border:1px solid #17191726}
 #climatePanel p{margin:8px 0;font-size:12px;color:#494e43}
 #climatePanel label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:7px 0}
 #climatePanel select,#climatePanel input,#climatePanel button{color:#171917;background:white;border:1px solid #17191730;padding:6px;max-width:65%;font-size:13px}
 #climatePanel button{background:#35432f;color:white}
 #climatePanel button:disabled{opacity:.45}
 #climatePanel summary{cursor:pointer;padding:9px 0;border-top:1px solid #17191720}
 #climatePanel [hidden]{display:none}
 #climatePanel [data-list]{white-space:pre-line}
 @media(min-width:941px){
  #v-work:has(#climatePanel:not([hidden])) #vp{right:338px}
  #v-work:has(#climatePanel:not([hidden])) #sideR{visibility:hidden}
 }
 @media(max-width:940px){
  #v-work #climatePanel{top:auto!important;bottom:61px;max-height:32dvh!important;left:10px;max-width:calc(100% - 20px)!important}
  #v-work:has(#climatePanel:not([hidden])) #vp{bottom:34dvh}
 }
 `
 document.head.append(css)
 panel.hidden=true
 panel.innerHTML=`
 <button data-close aria-label="Close room conditions" style="float:right">×</button><strong>Room temperature</strong>
 <p>Example values are fictional. Choose Measured to enter room readings.</p>
 <label>Data <select data-source><option>Example</option><option>Measured</option></select></label>
 <label>Room <select data-room></select></label>
 <label data-reading hidden>Measured °C <input type="number" step="0.1" min="-30" max="65" style="width:65px"></label>
 <div data-example>
 <label>Hour <input type="range" min="0" max="23" value="15"><output>15:00</output></label>
 <label><input type="checkbox"> Compare with window shade</label>
 <button type="button" data-replay>Replay day</button>
 </div>
 <label>Occupant <select data-person><option value="student">Student · seated</option><option value="resident">Resident · step-free</option><option>Active</option></select></label>
 <p data-summary role="status"></p>
 <details><summary>About these values</summary><p data-assume></p></details><details><summary>All room readings</summary><p>Blue below 22 °C · green 22 to under 27 °C · amber from 27 °C</p><div data-list></div></details>`
 $('#v-work').append(panel)
 const get=s=>panel.querySelector(s),room=get('[data-room]'),source=get('[data-source]')
 const journey=createJourney(panel)
 const readings=new Map()
 const roomKey=r=>JSON.stringify(r.polygon||[r.x,r.z,r.w,r.d])
 const reading=i=>P.rooms[i]?readings.get(P.id)?.get(roomKey(P.rooms[i])):null
 window.roomClimate={
  save(plan){return plan.rooms.map(r=>readings.get(plan.id)?.get(roomKey(r))||null)},
  load(plan,values){
   if(!Array.isArray(values))return
   const rows=new Map()
   plan.rooms.forEach((r,i)=>{
    const item=values[i]
    if(item&&Number.isFinite(item.value)&&item.value>=-30&&item.value<=65&&Number.isFinite(item.at)&&Math.abs(item.at)<8e15)
     rows.set(roomKey(r),{value:item.value,at:item.at})
   })
   readings.set(plan.id,rows)
  }
 }
 // Use a conservative rectangle inside the floor boundary, even for L-shaped rooms.
 const placements=new WeakMap()
 function placement(r){
  if(placements.has(r))return placements.get(r)
  let best={width:0}
  const poly=r.polygon||[[r.x,r.z],[r.x+r.w,r.z],[r.x+r.w,r.z+r.d],[r.x,r.z+r.d]]
  const points=[r.center||[r.x+r.w/2,r.z+r.d/2]]
  for(const u of [.5,.25,.75,.1,.9])for(const v of [.5,.25,.75,.1,.9])points.push([r.x+u*r.w,r.z+v*r.d])
  for(const [x,z] of points){
   if(!inRoom(r,x,z))continue
   let width=2.35
   for(let i=0;i<poly.length;i++){
    const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length]
    const dx=c-a,dz=d-b
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    width=Math.min(width,1.7*Math.hypot(x-a-dx*t,z-b-dz*t))
   }
   if(width>best.width)best={x,z,width}
  }
  placements.set(r,best)
  return best
 }
 let tracked,meshes=[],layers=[],frame,replayTimer
 function clear(){
  for(const {mesh,label,texture} of layers){
   mesh.remove(label)
   label.geometry.dispose()
   label.material.dispose()
   texture.dispose()
  }
  layers=[];window.roomOverlay?.clear();workDirty=true
 }
 function update(){
  clear()
  if(panel.hidden)return
  const measured=source.value==='Measured',time=+get('[type=range]').value,shade=get('[type=checkbox]').checked
  get('[data-example]').hidden=measured
  get('[data-reading]').hidden=!measured
  get('output').value=String(time).padStart(2,'0')+':00'
  const lines=[],stops=[]
  for(const mesh of meshes){
   const i=mesh.userData.i,r=P.rooms[i]
   if(!r)continue
   const solar=Math.max(0,Math.sin((time-7)*Math.PI/14))
   const base=23+solar*(2+i%4),shaded=base-solar*1.5
   const record=reading(i)
   const temp=measured?record?.value:shade?shaded:base
   const stamp=measured&&record?' · '+new Date(record.at).toLocaleString():''
   lines.push(r.n+' · '+(temp==null?'No reading':temp.toFixed(1)+' °C')+stamp)
   stops[i]=measured?lines.at(-1):r.n+' (example at '+get('output').value+' · unshaded '+base.toFixed(1)+' / shaded '+shaded.toFixed(1)+' °C)'
   const {x,z,width}=placement(r)
   if(!width)continue
   if($('#v-intel').classList.contains('on')&&window.roomOverlay){
    window.roomOverlay.add({mesh,i,r,x,z,temp,measured,time,shade,selected:i===+room.value})
   }else{
   const c=document.createElement('canvas');c.width=512;c.height=192
   const ctx=c.getContext('2d')
   ctx.fillStyle=temp==null?'#43483e':temp<22?'#235c79':temp<27?'#425a37':'#993a20'
   ctx.fillRect(0,0,512,192)
   ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='40px Arial'
   ctx.fillText(String(r.n||'Room').slice(0,25),256,57,472)
   ctx.font='bold 70px Arial'
   ctx.fillText(temp==null?'No reading':temp.toFixed(1)+' °C',256,140,472)
   const texture=new T.CanvasTexture(c);texture.encoding=T.sRGBEncoding
   const label=new T.Mesh(new T.PlaneGeometry(width,width*192/512),new T.MeshBasicMaterial({map:texture,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-16}))
   label.userData.presentationOnly=true
   label.position.set(x-mesh.position.x,mesh.position.z-z,.018)
   label.raycast=()=>{}
   mesh.add(label);layers.push({mesh,label,texture})
   }
   if(i===+room.value){
    const person=get('[data-person]').value,active=person==='Active'
    const comfort=temp==null?'Enter a reading to preview comfort.':temp<(active?18:21)?'Cool':temp>(active?24:person==='resident'?25:26)?'Warm':'Comfortable'
    const comparison=measured?'':' · unshaded '+base.toFixed(1)+' °C / shaded '+shaded.toFixed(1)+' °C'
    get('[data-summary]').textContent='Illustrative comfort · '+comfort+comparison
    get('[data-assume]').textContent='Example comfort band for this profile is '+(active?'18–24':person==='resident'?'21–25':'21–26')+' °C. This is a demonstration, not a health or comfort prediction.'+(measured?'':' Both example curves start at 23 °C. The shaded example assumes a smaller daytime rise, up to 1.5 °C less. No weather or building physics model is used.')
   }
  }
  journey.readings(stops)
  get('[data-list]').textContent=lines.join('\n')
 }
 function sync(){
  if(panel.hidden)return
  if(walking){toggle(false);return}
  if(!$('#v-work').classList.contains('on')&&!$('#v-intel').classList.contains('on')){toggle(false);return}
  const current=root.children.filter(m=>m.userData.k==='room')
  if(tracked!==P||current.length!==meshes.length||current.some((m,i)=>m!==meshes[i])){
   clearInterval(replayTimer)
   if(tracked!==P&&!walking)view($('#v-intel').classList.contains('on')?'reset':'top')
   tracked=P;meshes=current
   room.replaceChildren(...meshes.map(m=>new Option(P.rooms[m.userData.i].n,m.userData.i)))
   const study=P.rooms.findIndex(r=>/study|office/i.test(r.n))
   if(study>=0)room.value=study
   journey.reset()
   get('[type=number]').value=reading(+room.value)?.value??''
   get('[data-summary]').textContent=meshes.length?'':'Generate rooms to attach temperature labels.'
   update()
  }
  frame=requestAnimationFrame(sync)
 }
 function toggle(show){
  panel.hidden=!show
  trigger.setAttribute('aria-expanded',String(show))
  cancelAnimationFrame(frame)
  clearInterval(replayTimer)
  journey.clear()
  if(show){tracked=null;if(walking)view('top');window.endBuild?.();window.volumFloors.isolate();sync()}else{clear();if(!walking&&$('#v-work').classList.contains('on'))fitCam()}
 }
 window.closeClimate=()=>{if(!panel.hidden)toggle(false)}
 trigger.onclick=()=>toggle(panel.hidden)
 get('[data-close]').onclick=()=>$('#v-intel').classList.contains('on')?go('work'):toggle(false)
 get('[data-replay]').onclick=()=>{
  clearInterval(replayTimer)
  const hour=get('[type=range]')
  hour.value=0
  update()
  replayTimer=setInterval(()=>{
   if(+hour.value>=23){clearInterval(replayTimer);return}
   hour.value=+hour.value+1
   update()
  },450)
 }
 panel.oninput=e=>{
  clearInterval(replayTimer)
  const input=get('[type=number]')
  if(e.target.matches('[data-progress],[data-alt],[data-from]'))return
  if(e.target===room||e.target===get('[data-person]'))journey.clear()
  if(e.target===room)input.value=reading(+room.value)?.value??''
  if(e.target===input){
   if(!P.rooms[+room.value])return
   if(!readings.has(P.id))readings.set(P.id,new Map())
   const vals=readings.get(P.id),key=roomKey(P.rooms[+room.value])
   if(input.value==='')vals.delete(key)
   else if(input.validity.valid)vals.set(key,{value:input.valueAsNumber,at:Date.now()})
   else{get('[data-summary]').textContent='Enter a temperature from −30 to 65 °C.';return}
  }
  update()
 }
})()
