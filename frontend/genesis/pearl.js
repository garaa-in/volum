/* Pearl presentation layer. Reuse the two existing scenes and renderers. */
'use strict';
(()=>{
 const el=(tag,cls,html='')=>{const n=document.createElement(tag);n.className=cls;n.innerHTML=html;return n}
 const home=$('#v-home'),gen=$('#v-genesis'),gx=$('#gx'),empty=$('#gEmpty'),work=$('#v-work'),intelView=$('#v-intel')
 const active=n=>n.classList.contains('on')
 const heading=(label,title)=>el('div','pearlTitle','<small>'+label+'</small><h2>'+title+'</h2>')

 Object.assign(paths,{info:'M12 22A10 10 0 1 0 12 2A10 10 0 1 0 12 22 M12 11V17M12 7V8',expand:'M3 10V3H10M14 3H21V10M3 14V21H10M14 21H21V14',sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 1V4M12 20V23M1 12H4M20 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4',thermo:'M10 13V5A2 2 0 1 1 14 5V13A5 5 0 1 1 10 13ZM12 17V9M17 6H21M17 10H20'})
 const header=$('.headerActions')
 const help=el('button','roundAction',icon('info')),full=el('button','roundAction',icon('expand'))
 help.title='How to use VØLUM';full.title='Toggle fullscreen'
 for(let b of [help,full]){b.setAttribute('aria-label',b.title);header.insertBefore(b,$('#create'))}
 const guide=el('dialog','pearlGuide','<form method="dialog"><button aria-label="Close">×</button></form><small>VØLUM / QUICK GUIDE</small><h2>From drawing to 3D</h2><p><b>Genesis</b> · Upload a technical drawing or try an example. Check the dimensions before generating a solid.</p><p><b>Blueprint Studio</b> · Upload a floor plan, confirm a known distance and review the walls and openings.</p><p><b>Workspace</b> · Drag to orbit, scroll to zoom and double-click a room to focus. Choose Walk to explore.</p><p><b>Intelligence</b> · Inspect example temperatures or enter measured readings for your rooms.</p>')
 document.body.append(guide);help.onclick=()=>guide.showModal()
 full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Fullscreen unavailable in this browser')}}
 if(!document.fullscreenEnabled)full.hidden=true
 $('#copy p').textContent='Turn a floor plan, sketch or technical drawing into an interactive 3D model.'
 $('#heroLinks button').textContent='Open Genesis'
 $('#gPick').innerHTML=icon('plus')+'Upload drawing'
 const source=$('#gSource'),opts=$('#gOptions'),lib=$('#gLibrary').parentElement
 const settings=el('details','fileSettings','<summary>Import settings</summary>')
 settings.append(source.querySelector('p:not(.gsub)'),source.querySelector('.grow'),$('#gEngine').parentElement)
 source.insertBefore(settings,$('#gHouse'))
 const title=heading('GENESIS &nbsp; / &nbsp; EXAMPLE 01','Courtyard House')
 gx.prepend(title)
 const shots=el('div','elevations'),spec=el('div','spec','<h3>'+icon('cube')+'Dimensions</h3><p>Width <b>14.0 m</b></p><p>Depth <b>11.0 m</b></p><p>Floors <b>02</b></p><h3>'+icon('layers')+'Materials</h3><div class="finishes"></div><button class="charcoal" data-v="studio">Open Blueprint Studio ↗</button>')
 $('#gPick').after(shots);opts.prepend(spec)
 const dock=el('div','pearlDock'),preview=el('div','facade'),line=el('div','facadeLines')
 const heroLines=el('div','facadeLines')
 preview.append(line);model.append(heroLines);empty.append(preview);$('#gMain').append(dock)
 const initial=()=>!gx.classList.contains('importing')&&!empty.hidden&&!!vr
 const inDemo=()=>active(gen)&&initial()
 const poses=[[.62,.20],[0,1.5707],[0,.035],[1.5708,.035]]
 const state={build:.84,yaw:.62,pitch:.20,zoom:1,cut:0,blend:1},cam=new T.PerspectiveCamera(22,1,.03,600)
  // Fine facade details belong only to the demonstration. Scene materials are cloned per construction stage.
 function enrichVilla(){
  let seed=3097
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const detail=(group,color,...args)=>{
   const m=block(group,color,...args)
   let mat=group.userData.finishes.find(t=>t.color.equals(m.material.color))
   if(!mat){
    mat=m.material.clone();mat.userData.initial=mat.opacity;mat.userData.write=mat.depthWrite
    group.userData.finishes.push(mat)
   }
   m.material=mat
   return m
  }
  const strip=new T.MeshBasicMaterial({color:'#ffe4b4'})
  detail(cap,white,4.34,6.31,-.84,4.08,.34,7.42)
  detail(cap,'#cecac0',4.24,6.65,-.84,3.84,.035,7.02)
  detail(cap,white,6.17,3.43,-3.16,.34,2.9,2.6)
  for(let i=0;i<23;i++)detail(cap,i%2?wood:'#ba8a5c',5.52-i*.155,3.43,-.41,.069,2.88,.19)
  for(let i=0;i<16;i++)detail(cap,i%2?wood:'#ba8a5c',5.65,3.43,-.51-i*.17,.18,2.88,.069)
  for(const [g,y] of [[upper,2.94],[cap,6.16]]){
   detail(g,strip,-1.8,y,1.26,7.18,.028,.04)
   detail(g,strip,3.9,y,1.34,3.8,.029,.045)
   for(let i=0;i<10;i++)detail(g,strip,-5.3+i*1.17,y,2.62,.085,.024,.085)
  }
  for(let i=0;i<4;i++)detail(base,strip,3.3,-.137-i*.14,5.84+i*.35,3.12,.022,.015)
  for(let i=0;i<2;i++){
   const x=3.09+i*1.32
   detail(upper,wood,x,3.49,1.1,1.08,.095,1.83)
   detail(upper,white,x,3.59,1.32,1.03,.14,1.39)
   const back=detail(upper,white,x,3.75,.42,1.03,.145,.81)
   back.rotation.x=.81
  }
  const pool=base.children.find(m=>m.material.color.equals(finish('#759c99').color))
  if(pool){
   const c=document.createElement('canvas');c.width=768;c.height=256
   const ctx=c.getContext('2d')
   for(let j=0;j<256;j++)for(let i=0;i<768;i+=2){
    const t=i+.26*j+5*Math.sin(j*.51+i*.02)+6*random()
    const glint=Math.pow(Math.max(0,Math.cos(.11*t)),6)*random()
    const a=26*Math.sin(t*.032)+55*glint+random()*17+27*j/256
    ctx.fillStyle='rgb('+(46+a)+','+(118+a)+','+(120+a)+')';ctx.fillRect(i,j,2,1)
   }
   const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;map.anisotropy=4
   Object.assign(pool.material,{map,roughness:.19,envMap:env,envMapIntensity:1.6});pool.material.color.set('#fafefa');pool.material.needsUpdate=true
  }
  // A single instanced canopy per original tree. Smaller clusters keep the glazing visible.
  for(let original of [...garden.children]){
   if(!original.isInstancedMesh)continue
   const count=original.count*5,leaves=new T.InstancedMesh(new T.OctahedronGeometry(1,0),original.material,count)
   const obj=new T.Object3D(),matrix=new T.Matrix4(),color=new T.Color()
   for(let i=0;i<count;i++){
    original.getMatrixAt(Math.floor(i/5),matrix)
    matrix.decompose(obj.position,obj.quaternion,obj.scale)
    const r=obj.scale.x
    obj.position.x+=r*(random()-.5)*1.55;obj.position.y+=r*(random()-.5)*1.55;obj.position.z+=r*(random()-.5)*1.55
    obj.rotation.set(random()*3,random()*3,random()*3);obj.scale.multiplyScalar(.19+random()*.32)
    obj.updateMatrix();leaves.setMatrixAt(i,obj.matrix)
    leaves.setColorAt(i,color.setHSL(.19+.054*random(),.18+random()*.22,.19+random()*.37))
   }
   leaves.receiveShadow=leaves.castShadow=true
   garden.remove(original);garden.add(leaves)
  }
  for(let m of glass.userData.finishes)if(m.envMap){
   m.userData.initial=m.opacity=.34;m.envMapIntensity=1.28;m.roughness=.09
  }
 }
 if(vr)enrichVilla()

 let dirty=false,wire=false,drag,lighting=true,facet=null
 const refresh=()=>{if(!window.gsap){if(!dirty)requestAnimationFrame(()=>{dirty=false;display()})}dirty=true}
 function motion(props){
  if(window.gsap&&!reduced&&!motionOff)gsap.to(state,{...props,duration:.82,ease:'power3.inOut',overwrite:'auto',onUpdate:refresh})
  else{Object.assign(state,props);refresh()}
 }
 function presetPreview(i){
  const [yaw,pitch]=poses[i]
  motion({yaw:state.yaw+Math.atan2(Math.sin(yaw-state.yaw),Math.cos(yaw-state.yaw)),pitch,zoom:1,blend:i?0:1,cut:i===1?1:0})
  wire=false;mark(i)
 }
 function mark(i){
  shots.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',j+1===i))
  dock.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',j===0?i===0:j===1?wire:j===2?i===1||i===4:false))
 }
 const drawings=[
  'M26 6H118V64H26Z M26 28H55V6M55 28H66M77 28H118M92 28V6M68 28V46M68 55V64M26 41H40M50 41H68M94 28V64M35 11H50V21H35ZM99 34H113V54H99ZM31 47H49V57H31Z M77 28A11 11 0 0 0 66 17V28',
  'M4 60H140M14 60V34H125V60M20 34V10H102V34M16 10V7H108V10ZM9 34V31H133V34ZM27 10V31M36 10V31M45 10V31M54 10V31M70 10V31M85 10V31M20 34V60M35 34V60M50 34V60M65 34V60M79 34V60M95 34V60M104 34V60M117 34V60M101 19H125V31',
  'M4 60H140M16 60V34H123V60M47 31V9H123V31M43 9V6H126V9ZM12 34V31H128V34ZM52 9V31M70 9V31M86 9V31M106 9V31M16 31V19H47M23 34V60M37 34V60M52 34V60M66 34V60M86 34V60M108 34V60']
 ;['Floor plan','Front','Side'].forEach((name,i)=>{
  const b=el('button','','<svg viewBox="0 0 144 70" fill="none" stroke="currentColor"><path opacity=".22" stroke-width=".6" d="M3 4H141M3 65H141M11 0V69M132 0V69M1 31H143M72 0V69"/><path d="'+drawings[i]+'"/></svg>'+name)
  b.onclick=()=>presetPreview(i+1);shots.append(b)
 })
 function command(parent,k,label,fn,show=true){
  const b=el('button','',icon(k)+(show?'<span>'+label+'</span>':''))
  b.title=label;b.setAttribute('aria-label',label);b.onclick=fn;parent.append(b);return b
 }
 command(dock,'cube','Isometric',()=>presetPreview(0))
 command(dock,'wire','Wireframe',()=>{wire=!wire;mark(-1);motion({blend:wire?2:0})})
 command(dock,'cut','Section',()=>{wire=false;let open=state.cut<.5;mark(open?4:0);motion({cut:+open,pitch:open?.81:.36,blend:0})})
 mark(0)
 const finishGroups=[[white,stone,ash],[wood,light,'#be936a','#b88a61'],[pane]]
 ;['Concrete','Oak','Glass'].forEach((name,i)=>{
  const b=el('button','finish','<i></i>'+name)
  b.title='Highlight '+name.toLowerCase()+' in example'
  b.onclick=()=>{facet=facet===i?null:i;spec.querySelectorAll('.finish').forEach((item,j)=>item.setAttribute('aria-pressed',facet===j));refresh()}
  spec.querySelector('.finishes').append(b)
 })
 // Project structural edges from the displayed meshes. The line overlay and rendered surfaces share a camera.
 const corners=Array.from({length:8},(_,i)=>new T.Vector3((i&1)-.5,((i>>1)&1)-.5,((i>>2)&1)-.5))
 function outlinePath(camera,w,h){
  const xy=v=>[(v.x+1)*w/2,(1-v.y)*h/2].map(n=>+n.toFixed(1))
  const matrix=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),mvp=new T.Matrix4(),pt=new T.Vector3()
  let d=''
  for(let g of [base,walls,cap,upper,glass,stairs,door,joinery]){
   if(!g.visible)continue
   for(let m of g.children){
    if(!m.visible||m.geometry!==cube||Math.max(m.scale.x,m.scale.z,m.scale.y)<.43)continue
    mvp.multiplyMatrices(matrix,m.matrixWorld)
    const p=corners.map(v=>xy(pt.copy(v).applyMatrix4(mvp)))
    for(let j=0;j<8;j++)for(let bit of [1,2,4])if(!(j&bit))d+='M'+p[j]+'L'+p[j+bit]
   }
  }
  return d
 }
 function ink(node,camera,w,h,blend){
  const canvas=vr.domElement
  if(blend<.002){node.hidden=true;canvas.style.maskImage='';return}
  const edge=blend<=1?blend*34-9:25+98*(blend-1)
  canvas.style.maskImage='linear-gradient(102deg,transparent '+edge+'%, black '+(edge+20)+'%)'
  node.style.maskImage='linear-gradient(102deg,black '+edge+'%, transparent '+(edge+23)+'%)'
  node.hidden=false
  node.innerHTML='<svg viewBox="0 0 '+w+' '+h+'"><path fill="none" stroke="#233330" stroke-opacity=".52" stroke-width=".68" d="'+outlinePath(camera,w,h)+'"/></svg>'
 }
 const surface=vr?.domElement
 function display(){
  if(!inDemo())return
  const w=preview.clientWidth,h=preview.clientHeight
  if(!w||!h)return
  const {pitch,yaw,cut,zoom,blend}=state
  const aspect=w/h,span=Math.max(19.1,aspect*(9.48+6.1*Math.sin(pitch)))*zoom
  const radius=span/(aspect*2*Math.tan(cam.fov*Math.PI/360)),y=2.66-1.37*cut
  cam.aspect=aspect;cam.setViewOffset(w,h,0,Math.round(h*.061*(1-cut)*Math.cos(pitch)),w,h);cam.position.set(radius*Math.cos(pitch)*Math.sin(yaw),y+radius*Math.sin(pitch),radius*Math.cos(pitch)*Math.cos(yaw))
  cam.lookAt(0,y,0);cam.updateProjectionMatrix()
  assemble(state.build,cut,0);villa.overrideMaterial=null;ground.visible=blend<1.96
  const dpi=Math.min(2,Math.max(1.5,devicePixelRatio),Math.sqrt((drag?1100000:3600000)/(w*h)))
  if(vrW!==w||vrH!==h||vr.getPixelRatio()!==dpi){vr.setPixelRatio(dpi);vr.setSize(w,h,false);vrW=w;vrH=h}
  if(lighting||cam.userData.cut!==cut||cam.userData.stage!==state.build){vr.shadowMap.needsUpdate=true;lighting=false;cam.userData.stage=state.build;cam.userData.cut=cut}
  vr.shadowMap.autoUpdate=false
  const palette=(finishGroups[facet]||[]).map(item=>finish(item).color)
  const marked=facet===null?[]:[base,walls,cap,glass,upper,deck,joinery].flatMap(g=>g.userData.finishes).filter(m=>m.emissive&&palette.some(c=>c.equals(m.color)))
  const stored=marked.map(m=>m.emissive.clone())
  marked.forEach(m=>m.emissive.setHex(0x306b54))
  try{vr.render(villa,cam)}finally{marked.forEach((m,i)=>m.emissive.copy(stored[i]))}
  ink(line,cam,w,h,blend)
  const point=(x,z)=>{let p=new T.Vector3(x,-.58,z).project(cam);return [(p.x+1)*w/2,(1-p.y)*h/2]}
  let dims=''
  for(let [a,b,label] of [[point(-7,6.15),point(7,6.15),'14.0 m'],[point(7.64,5.5),point(7.64,-5.5),'11.0 m']]){
   let dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
   if(len<80)continue
   dims+='<g transform="translate('+a.join(' ')+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')"><path stroke="#525b6377" fill="none" d="M-8 0H'+(len+8)+'M-3 5L3 -5M'+(len-3)+' 5l6 -10"/><text x="'+len/2+'" y="14" text-anchor="middle">'+label+'</text></g>'
  }
  if(yaw>.3&&yaw<1.1&&pitch<.55&&cut<.1&&w>530&&state.build>.81){
   const [x0,y0]=point(-7,5.5),v=new T.Vector3(-7,6.65,5.5).project(cam)
   const x1=(v.x+1)*w/2,y1=(1-v.y)*h/2,X=Math.max(26,Math.min(x0,x1)-23)
   dims+='<path fill="none" stroke="#39465680" d="M'+x0+' '+y0+'H'+(X-6)+'M'+x1+' '+y1+'H'+(X-6)+'M'+X+' '+(y0+5)+'V'+(y1-5)+'"/><text x="'+(X-6)+'" y="'+((y0+y1)/2)+'" transform="rotate(-90 '+(X-6)+' '+((y0+y1)/2)+')" text-anchor="middle">7.26 m</text>'
  }
  preview.querySelector('.dimLines').innerHTML=dims
 }
 preview.insertAdjacentHTML('beforeend','<svg class="dimLines"></svg>')
 preview.onpointerdown=e=>{window.gsap?.killTweensOf(state);preview.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]}
 preview.onpointermove=e=>{
  if(!drag)return
  state.yaw-=(e.clientX-drag[0])*.009
  state.pitch=Math.min(1.5707,Math.max(.03,state.pitch+(e.clientY-drag[1])*.007))
  if(!wire)state.blend=Math.max(0,state.blend-.08)
  drag=[e.clientX,e.clientY];mark(-1);refresh()
 }
 preview.onlostpointercapture=()=>{drag=null;refresh()}
 preview.onwheel=e=>{if(innerWidth<=940&&!e.ctrlKey)return;e.preventDefault();motion({zoom:Math.max(.42,Math.min(1.75,state.zoom*Math.exp(e.deltaY*.0017)))})}
 new ResizeObserver(refresh).observe(preview)
 if(window.gsap)gsap.ticker.add(()=>{if(dirty&&!document.hidden){dirty=false;display()}})
 function syncDemo(){
  const demo=initial()
  gx.classList.toggle('showcase',demo)
  if(!surface)return
  if(!inDemo())window.gsap?.killTweensOf(state)
  if(inDemo()){
   if(surface.parentNode!==preview)preview.prepend(surface)
   surface.style.opacity=1;surface.style.visibility='visible';lighting=true;refresh()
  }else if(surface.parentNode===preview){
   model.insertBefore(surface,$('#detailView'));surface.style.maskImage='';vr.shadowMap.needsUpdate=true;homeDirty=true
  }
 }
 new MutationObserver(syncDemo).observe(gx,{attributes:true,attributeFilter:['class']})
 syncDemo()
 // Keep the scroll timeline intact. Crossfade the finished preview into its plan at the first scroll.
 const drawJourney=renderHouse
 let planOnly=false
 renderHouse=function(moving){
  const start=vr&&progress<.051&&!planOnly&&!exploring&&mode===0&&!opening
  heroLines.hidden=true
  if(surface)surface.style.maskImage=''
  draft.style.removeProperty('opacity')
  detailCanvas.style.maskImage=''
  if(!start){drawJourney(moving);return}
  const a=1-ramp(progress,.003,.051),w=model.clientWidth,h=model.clientHeight
  if(!w||!h)return
  drawJourney(moving,.836)
  ink(heroLines,eye,w,h,.88)
  detailCanvas.style.maskImage=surface.style.maskImage
  if(progress>0){drawJourney(moving);draft.style.opacity=1-a}
  surface.style.opacity=a;heroLines.style.opacity=a
  $('#caption').textContent='Fig. 01  /  Courtyard House'
  $$('#modes button').forEach((b,i)=>b.classList.toggle('active',i===0))
 }
 const originalExplore=explore
 explore=function(open){if(open&&progress<.003&&!planOnly&&vr&&!opening)update(.836);originalExplore(open)}
 const buttons=$$('#modes button')
 buttons.forEach((b,i)=>{const click=b.onclick;b.onclick=()=>{
  planOnly=i===2
  if(i===0&&progress<.003){resume();planOnly=false;return}
  click();if(planOnly)$('#caption').textContent='Fig. 01  /  Ground floor plan'
 }})
 // Workspace inspector. Use the editor's existing fit checks, history and colour transitions.
 const props=rp
 rp=function(){
  props()
  side.classList.toggle('picked',!!sel)
  if(sel?.k!=='f')return
  const f=P.furniture.find(q=>q.id===sel.id)
  if(!f)return
  const finish=el('div','finishes'),rotation=el('label','row','Rotation <input type="range" min="0" max="360" step="15">')
  const slider=rotation.lastElementChild
  slider.value=((f.r||0)*180/Math.PI%360+360)%360
  slider.onchange=()=>changePiece({r:+slider.value*Math.PI/180})
  for(let [name,color] of [['Linen','#e7dfd0'],['Oak','#b07a52'],['Sage','#8ea799'],['Carbon','#34373b']]){
   const b=el('button','finish','<i></i>')
   b.title=name;b.setAttribute('aria-label',name);b.firstElementChild.style.setProperty('--swatch',color)
   b.onclick=()=>{setFC(color);rp()};finish.append(b)
  }
  $('#props h4')?.after(finish,rotation)
 }
 const climate=$('#climatePanel'),room=climate.querySelector('[data-room]')
 const climateStage=el('div','climateStage'),roomTitle=heading('INTELLIGENCE &nbsp; / &nbsp; 03','Room climate')
 const info=intelView.querySelector('.wrap'),anchors=el('div','anchors')
 if(renderer)intelView.prepend(climateStage)
 climateStage.append(roomTitle)
 const climateDock=el('div','pearlDock')
 climateStage.append(climateDock)
 command(climateDock,'cube','Isometric',()=>view('reset'))
 command(climateDock,'top','Top view',()=>view('top'))
 command(climateDock,'minus','Zoom out',()=>$('#zOut').click(),false)
 command(climateDock,'plus','Zoom in',()=>$('#zIn').click(),false)
 command(climateDock,'layers','Metrics',()=>info.scrollIntoView({behavior:reduced?'instant':'smooth'}))
 const gauge=el('div','thermometer','<div class="dial"><strong></strong><small></small></div><svg viewBox="0 0 230 62"><path class="plot"/><circle r="4"/><text x="0" y="60">00:00</text><text x="99" y="60">12:00</text><text x="195" y="60">23:00</text></svg>')
 room.parentElement.after(gauge)
 const pins=[],colors=new Map()
 window.roomOverlay={
  clear(){
   anchors.replaceChildren();pins.length=0;gauge.hidden=true
   for(let [mat,original] of colors)mat.color.copy(original)
   colors.clear()
  },
  add({mesh,i,r,x,z,temp,measured,time,shade,selected}){
   const tone=temp==null?'#98a0ae':temp<22?'#80c8fb':temp<27?'#61e2b0':'#fcab6f'
   const val=temp==null?'—':temp.toFixed(1)+'°C'
   const mat=mesh.material
   if(mat?.color&&temp!=null){
    if(!colors.has(mat))colors.set(mat,mat.color.clone())
    mat.color.lerp(new T.Color(tone),.61)
   }
   const node=el('button','pin',icon('thermo')+'<span></span><b></b>')
   node.querySelector('span').textContent=r.n||'Room';node.lastChild.textContent=val
   node.style.setProperty('--tone',tone);node.classList.toggle('selected',selected)
   node.onclick=()=>{room.value=i;room.dispatchEvent(new Event('input',{bubbles:true}))}
   anchors.append(node);pins.push({node,pos:new T.Vector3(x,.72,z),selected})
   if(!selected)return
   gauge.hidden=false;gauge.style.setProperty('--tone',tone)
   gauge.style.setProperty('--angle',Math.max(0,Math.min(270,((temp??10)-10)*9))+'deg')
   gauge.querySelector('strong').textContent=val
   gauge.querySelector('small').textContent=measured?'Manual reading':'Example · '+String(time).padStart(2,'0')+':00'
   const plot=gauge.querySelector('svg');plot.style.display=measured?'none':'block'
   const curve=Array.from({length:24},(_,hour)=>[5+hour*9.5,42-7*Math.max(0,Math.sin((hour-7)*Math.PI/14))*(2+i%4-(shade?1.5:0))])
   plot.querySelector('path').setAttribute('d','M'+curve.join('L'))
   const marker=plot.querySelector('circle')
   marker.setAttribute('cx',curve[time][0]);marker.setAttribute('cy',curve[time][1])
  }
 }
 window.projectRoomPins=()=>{
  if(!active(intelView))return
  const w=vp.clientWidth,h=vp.clientHeight,occupied=[]
  for(let {node,pos} of pins.slice().sort((a,b)=>b.selected-a.selected)){
   const p=pos.clone().project(camera),x=(1+p.x)*w/2,y=(1-p.y)*h/2
   const hide=Math.abs(p.z)>1||occupied.some(([a,b])=>Math.abs(x-a)<(w<550?72:136)&&Math.abs(y-b)<(w<550?36:52))
   node.hidden=hide
   if(!hide){node.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-100%)';occupied.push([x,y])}
  }
 }
 const vpSlot=document.createComment('workspace viewport')
 vp.before(vpSlot)
 const navigate=go
 let previousMode
 go=function(v){
  if(opening)return
  if(active(work))window.closeClimate()
  if(active(intelView)){
   window.closeClimate();work.append(climate);vpSlot.after(vp);anchors.remove()
   choose(previousMode||'select')
  }
  if(v==='home'){planOnly=false;if(!motionOff&&!reduced)reveal()}
  navigate(v)
  syncDemo()
  if(v==='intel'&&renderer){
   previousMode=navMode;choose('orbit')
   climateStage.append(vp,climate);vp.append(anchors);host(vp)
   $('#liveButton').click();workDirty=true
  }
 }
 // The shell follows the active view. Export only from a real scene or reviewed result.
 $('.logo').title='Overview · Scroll through construction'
 Object.assign(paths,{
  bell:'M4 17H20L18 14V10A6 6 0 0 0 6 10V14ZM10 20Q12 23 14 20M12 4V2',
  export:'M3 12V20H21V12M12 15V2M6 8L12 2L18 8',
  gear:'M9 3L10 1H14L15 4L18 5L21 5L23 9L20 12L22 15L21 19L17 19L14 21L13 23H10L9 20L6 19L3 19L1 15L4 12L2 9L3 5L7 5ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12',
  spark:'M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3ZM19 1V8M15.5 4.5H22.5',
  width:'M2 12H22M6 8L2 12L6 16M18 8L22 12L18 16',
  depth:'M4 20L20 4M4 13V20H11M13 4H20V11',
  tune:'M3 6H9M13 6H21M3 12H14M18 12H21M3 18H6M10 18H21M9 4V8H13V4ZM14 10V14H18V10ZM6 16V20H10V16Z'
 })
 const bell=el('button','roundAction',icon('bell')),prefs=el('button','roundAction',icon('gear')),exporter=el('button','headExport',icon('export')+'Export')
 help.innerHTML='?';help.classList.add('guideIcon')
 header.insertBefore(bell,help);header.insertBefore(prefs,full);header.append(exporter)
 const menu=el('dialog','pearlGuide viewMenu')
 document.body.append(menu)
 const openMenu=(name)=>{
  menu.innerHTML='<form method="dialog"><button aria-label="Close">×</button></form><small>VØLUM</small><h2>'+name+'</h2>'
  menu.showModal()
 }
 const action=(label,click)=>{
  const b=el('button','option',label);b.onclick=()=>{menu.close();click()};menu.append(b)
 }
 for(const [button,name] of [[bell,'Activity'],[prefs,'View settings'],[exporter,'Export']]){button.title=name;button.setAttribute('aria-label',name)}
 const activity=[]
 const note=msg=>{if(msg&&activity[0]!==msg){activity.unshift(msg);activity.length=Math.min(activity.length,6)}}
 const events=new MutationObserver(rows=>rows.forEach(r=>note(r.target.textContent.trim())))
 for(const n of [$('#toast'),$('#gStatus')])events.observe(n,{childList:true,characterData:true,subtree:true})
 bell.onclick=()=>{
  openMenu('Activity')
  for(const msg of activity.length?activity:['Updates from this session will appear here.']){
   let p=el('p','');p.textContent=msg;menu.append(p)
  }
 }
 let motionOff=false
 prefs.onclick=()=>{
  openMenu('View settings')
  if(document.fullscreenEnabled)action(document.fullscreenElement?'Exit fullscreen':'Enter fullscreen',()=>full.click())
  action(motionOff?'Restore interface motion':'Reduce interface motion',()=>document.body.classList.toggle('still',motionOff=!motionOff))
  if(inDemo()){
   action('Reset example camera',()=>presetPreview(0))
   action(state.blend?'Hide drawing overlay':'Show drawing overlay',()=>{wire=false;motion({blend:state.blend?0:1})})
   action('Drawing import settings',()=>{settings.open=true;settings.scrollIntoView({block:'nearest'})})
  }
  action('Quick guide',()=>guide.showModal())
  action('Overview and construction journey',()=>go('home'))
 }
 exporter.onclick=()=>{
  openMenu('Export')
  if(inDemo()){
   action('Courtyard House · solid PNG',()=>{
    display()
    surface.toBlob(blob=>blob?dl('Courtyard House.png',blob,'image/png'):toast('Preview unavailable.'))
   })
   return
  }
  if(active(gen)){
   if($('#gResults').hidden){menu.append(el('p','','Generate a model before exporting.'));return}
   action('Selected format · '+$('#gFormat').value,()=>$('#gExport').click())
   action('Technical drawing',()=>$('#gDrawing').click())
   return
  }
  const name=el('p','');name.textContent=P.name;menu.append(name)
  if(!renderer){action('Project · JSON',()=>$('#bJson').click());return}
  for(let [id,label] of [['savePreview','Viewport · PNG'],['savePreview8k','High resolution · PNG 8K'],['saveGlb','3D scene · GLB'],['bObj','Geometry · OBJ'],['bJson','Project · JSON'],['saveReport','Report']])
   action(label,()=>{if(!active(work))go('work');$('#'+id).click()})
 }
 spec.querySelectorAll('p').forEach((p,i)=>p.insertAdjacentHTML('afterbegin',icon(['width','depth','layers'][i])))
 const generate=spec.querySelector('.charcoal')
 generate.removeAttribute('data-v')
 const resetAction=()=>{generate.innerHTML=icon('spark')+'Generate 3D';generate.disabled=false}
 resetAction()
 generate.title='Replay this example from structure to finished house'
 generate.onclick=()=>{
  if(!window.gsap||reduced||motionOff){presetPreview(0);motion({blend:0});return}
  generate.disabled=true;generate.textContent='Building example…'
  wire=false;mark(0)
  motion({yaw:.62,pitch:.2,cut:0,blend:0,zoom:1})
  gsap.fromTo(state,{build:.146},{build:.84,ease:'power1.inOut',duration:4.3,onUpdate:refresh,onComplete:resetAction,onInterrupt:()=>{state.build=.84;refresh();resetAction()}})
 }
 command(dock,'full','Fullscreen',()=>$('#gFull').click(),false)
 command(dock,'focus','Fit house',()=>motion({zoom:1}),false)
 command(dock,'tune','View settings',()=>prefs.click(),false)
 const zoom=el('div','previewZoom')
 command(zoom,'minus','Zoom out',()=>motion({zoom:Math.min(1.75,state.zoom*1.2)}),false)
 command(zoom,'plus','Zoom in',()=>motion({zoom:Math.max(.42,state.zoom/1.2)}),false)
 preview.after(zoom)
 // The overview remains reachable through the wordmark and menu.
 go('genesis')
 if(!reduced&&window.gsap&&inDemo())gsap.fromTo(state,{yaw:.78,blend:1.97},{yaw:.62,blend:1,duration:1.48,delay:.05,ease:'power3.out',onUpdate:refresh})

})();
