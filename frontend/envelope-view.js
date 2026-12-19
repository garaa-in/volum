'use strict';
;(()=>{
 const V=T.Vector3,cap=(x,a,b)=>Math.max(a,Math.min(x,b))
 function create(host,notice,inspect,progress,editor){
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.08,1800),el=renderer.domElement
  host.append(el);el.tabIndex=0;el.setAttribute('aria-label','Exterior viewport. Drag to orbit, shift-drag to pan, wheel to zoom.')
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.5:2))
  renderer.outputEncoding=T.sRGBEncoding
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const sun=new T.DirectionalLight(0xffefd9,1.15),sky=new T.HemisphereLight(0xfffaff,0xd5d1c9,.74)
  sun.castShadow=true;sun.shadow.mapSize.setScalar(innerWidth<700?1024:2048)
  sun.shadow.bias=-.00035;sun.shadow.normalBias=.07
  scene.add(sun,sky)
  const site=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({color:new T.Color('#d1cdc3').convertSRGBToLinear(),roughness:1}))
  site.receiveShadow=true;site.rotation.x=-Math.PI/2;site.position.y=-.18;scene.add(site)
  const plane=new T.Plane(new V(0,0,1),0),ray=new T.Raycaster()
  let model,p,s,live=false,night=false,wire=false,section=false,solo=-1,explode=false,walk=false
  let center=new V(),yaw=.62,pitch=.52,d=100,t=1,playing=false,speed=1,frame,last=0,hilite
  let pointer,keys=new Set(),fingers=new Map(),pinch=0,measuring=false,start,measureLine
  const stages=['Original sheet','Footprint','Footing','Reinforcement & columns','Slabs & walls','Windows & rails','Terraces & entrance','Complete']
  const direction=new V(),look=new V(),velocity=new V()
  let travelTween,lightTween,spreadAmount=0
  function light(v,fade=false){
   night=v
   lightTween?.kill()
   const daylight=new T.Color('#eeede9'),evening=new T.Color('#1a2436'),warm=new T.Color('#ffefd9'),cool=new T.Color('#9cbbff')
   const glow=new Set()
   model?.building.traverse(o=>{if(o.material?.transparent&&o.material.emissive)glow.add(o.material.emissive)})
   const lamp=new T.Color('#ecae60')
   scene.background??=daylight.clone()
   const state={a:cap((.67-sun.intensity)/.23,0,1)}
   function paint(){
    const a=state.a
    scene.background.copy(daylight).lerp(evening,a)
    sun.color.copy(warm).lerp(cool,a);sun.intensity=.67-.23*a;sky.intensity=.61-.39*a
    for(const color of glow)color.copy(lamp).multiplyScalar(a)
    invalidate()
   }
   if(fade&&!reduced&&window.gsap)lightTween=gsap.to(state,{a:+v,duration:.85,ease:'sine.inOut',onUpdate:paint})
   else{state.a=+v;paint()}
  }
  function invalidate(shadow=false){
   if(shadow)renderer.shadowMap.needsUpdate=true
   if(live&&!frame){frame=true;nextPaint(draw)}
  }
  function resize(){
   const w=host.clientWidth,h=host.clientHeight
   if(!w||!h)return
   renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
   if(!walk&&live&&!editor.on())fit()
   invalidate()
  }
  new ResizeObserver(resize).observe(host)
  function fit(){
   const h=p.height+(explode?Math.max(0,p.levels-1)*model.top*.75:0)
   d=Math.hypot(p.width,p.depth*1.15,h)*.49/Math.sin(Math.atan(Math.tan(17*Math.PI/180)*Math.min(1,cam.aspect)))
   center.set(0,solo>=0?(solo+.5)*model.top:h*.44,0)
   cam.far=Math.max(d*4,1500);cam.updateProjectionMatrix()
  }
  function camera(){
   cam.fov=walk?68:34;cam.updateProjectionMatrix()
   const dir=direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
   if(walk){
    cam.position.copy(center)
    cam.lookAt(look.copy(center).sub(dir))
   }else{
    cam.position.copy(center).addScaledVector(dir,d)
    cam.lookAt(center)
   }
  }
  function move(dt){
   const forward=+keys.has('w')-keys.has('s'),right=+keys.has('d')-keys.has('a')
   const speed=3/Math.max(1,Math.hypot(forward,right)),a=1-Math.exp(-dt*14)
   velocity.x+=(speed*right-velocity.x)*a
   velocity.z+=(speed*forward-velocity.z)*a
   const f=velocity.z*dt,r=velocity.x*dt
   const x=center.x-f*Math.sin(yaw)+r*Math.cos(yaw),z=center.z-f*Math.cos(yaw)-r*Math.sin(yaw)
   const inCourt=(X,Z)=>{
    if(X<model.L+1||X>model.R-1||Z< -p.depth*.62||Z>model.inner-1)return false
    if(p.towers&&EnvelopeModel.layout(s,p).towers.some(([a,b,r])=>Math.hypot(X-a,Z-b)<r+.4))return false
    let inside=false
    const pts=model.points
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){
     const [a,b]=pts[i],[c,e]=pts[j]
     if((b>Z)!==(e>Z)&&X<(c-a)*(Z-b)/(e-b)+a)inside=!inside
    }
    return !inside
   }
   if(inCourt(x,center.z))center.x=x
   if(inCourt(center.x,z))center.z=z
  }
  function draw(time){
   frame=null
   if(!live)return
   const dt=Math.min(.08,(time-last)/1000);last=time
   if(playing){
    t=Math.min(1,t+dt*speed/18)
    if(t===1)playing=false
    present()
   }
   const stepping=walk&&(keys.size||velocity.lengthSq()>.0001)
   if(stepping)move(dt)
   camera();renderer.render(scene,cam)
   if(playing||stepping)invalidate()
  }
  function selection(g){
   if(hilite){scene.remove(hilite);disp(hilite);hilite=null}
   if(g){
    hilite=new T.BoxHelper(g,0xaf7127);scene.add(hilite)
    const b=new T.Box3().setFromObject(g).getSize(new V())
    inspect(g.name+' · '+[b.x,b.y,b.z].map(v=>v.toFixed(1)).join(' × ')+' m')
   }else inspect('')
   invalidate()
  }
  const tile=document.createElement('canvas')
  tile.width=tile.height=128
  const ctx=tile.getContext('2d')
  ctx.fillStyle='#ede9e1';ctx.fillRect(0,0,128,128)
  ctx.strokeStyle='#bcb6ab';ctx.strokeRect(0,0,128,128)
  const texture=new T.CanvasTexture(tile)
  texture.encoding=T.sRGBEncoding;texture.wrapS=texture.wrapT=T.RepeatWrapping
  const grid=new T.MeshStandardMaterial({map:texture,roughness:.85})
  const originalFloor=new WeakMap()
  function present(){
   if(!model)return
   const stage=t*7
   for(const [g,{base,phase,level}] of model.stages){
    if(g.name.includes(' · slab ')){
     const face=g.children[0]
     if(!originalFloor.has(face))originalFloor.set(face,face.material)
     face.material=editor.on()?grid:originalFloor.get(face)
    }
    const amount=cap((stage-phase+1)*1.25-Math.max(0,level)/p.levels*.25,0,1)
    g.visible=amount>.001&&(solo<0||level===solo)&&(!g.userData.illustrative||stage<4.8&&phase!==2||phase===2&&stage<6.95)
    g.position.y=base+spreadAmount*Math.max(0,level)*model.top*.75
    g.scale.y=Math.max(.002,amount)
   }
   outline.visible=stage>=.5&&stage<3
   site.visible=t>.07;site.position.y=t<.995?-.7:-.18
   progress(t,stages[Math.round(stage)],playing,walk)
   invalidate(!playing||Math.floor(stage*18)%4===0)
  }
  let outline
  function build(source,params,reset=false){
   travelTween?.kill();spreadAmount=0
   const next=EnvelopeModel.assemble(source,params)
   try{FloorFurniture.sync(next,params.furniture||[])}catch(e){disp(next.building);throw e}
   selection(null);measure(false)
   if(model){scene.remove(model.building,outline);disp(model.building);disp(outline)}
   s=source;p=params;model=next
   outline=new T.LineLoop(new T.BufferGeometry().setFromPoints(model.points.map(([x,z])=>new V(x,.04,z))),new T.LineBasicMaterial({color:0x353f31}))
   scene.add(model.building,outline)
   const size=Math.max(p.width,p.depth,p.height)
   site.scale.set(size*16,size*16,1)
   sun.position.set(size*.7,size*1.6,-size*.45)
   Object.assign(sun.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:.1,far:size*4})
   sun.shadow.camera.updateProjectionMatrix()
   live=true;solo=-1;explode=false;playing=false;walk=false;t=1
   if(reset){yaw=2.99;pitch=.43;night=false;wire=false;section=false}
   resize()
   if(reset&&s.court&&cam.aspect>1.05)d*=.91
   light(night);style();present()
  }
  function style(){
   model.building.traverse(o=>{if(o.material)o.material.wireframe=wire})
   renderer.clippingPlanes=section?[plane]:[]
   invalidate(true)
  }
  function view(action){
   if(action==='night'){light(!night,true);return}
   if(['wire','section','measure'].includes(action))return changeView(action)
   travelTween?.kill()
   const from={yaw,pitch,d,center:center.clone(),spreadAmount}
   const animate=!walk&&action!=='walk'&&!editor.on()&&!reduced&&window.gsap
   changeView(action)
   spreadAmount=+explode
   if(!animate){present();return}
   const to={yaw,pitch,d,center:center.clone(),spreadAmount},state={a:0}
   const angle=Math.atan2(Math.sin(yaw-from.yaw),Math.cos(yaw-from.yaw))
   const apply=()=>{
    const a=state.a
    yaw=from.yaw+a*angle;pitch=from.pitch+(to.pitch-from.pitch)*a;d=from.d+(to.d-from.d)*a
    center.lerpVectors(from.center,to.center,a)
    if(from.spreadAmount!==to.spreadAmount){
     spreadAmount=from.spreadAmount+(to.spreadAmount-from.spreadAmount)*a;present()
    }else invalidate()
   }
   apply()
   travelTween=gsap.to(state,{a:1,duration:.68,ease:'power2.inOut',onUpdate:apply})
  }
  function changeView(action){
   if(action==='wire'){wire=!wire;style();return}
   if(action==='section'){section=!section;style();return}
   if(action==='measure'){measure(!measuring);return}
   if(action==='in'||action==='out'){d=cap(d*(action==='in'?.8:1.25),3,cam.far*.8);invalidate();return}
   if(action==='rotate'){yaw+=Math.PI/2;invalidate();return}
   if(action==='cut'&&!s.court)throw Error('This footprint has no separate centre setback.')
   if(action==='walk'&&!s.court)throw Error('An open court is required for this view.')
   playing=false;walk=false;t=1;keys.clear();measure(false);selection(null)
   solo=typeof action==='number'?action:-1;explode=action==='explode'
   fit();yaw=2.99;pitch=.43
   if(['front','right','rear','left'].includes(action)){
    yaw=['front','right','rear','left'].indexOf(action)*Math.PI/2;pitch=.015
   }
   if(action==='top'){yaw=0;pitch=Math.PI*.5-.0001}
   if(action==='iso'&&s.court&&cam.aspect>1.05)d*=.91
   if(action==='walk'){
    velocity.set(0,0,0);walk=true;center.set((model.L+model.R)/2,1.65,model.inner-(model.inner+p.depth/2)*.78)
    yaw=Math.PI;pitch=-.12;el.focus()
   }
   if(action==='entrance'){center.set(model.entrance[0],model.top*.65,model.entrance[1]);yaw=.28;pitch=.12;d=Math.max(24,p.width*.44)}
   if(action==='cut'){center.set(0,p.height*.8,model.inner);d*=.67;yaw=.35;pitch=.42}
   present()
  }
  function measure(on){
   measuring=on;start=null
   if(measureLine){scene.remove(measureLine);disp(measureLine);measureLine=null}
   if(on)notice('Pick two surfaces to measure their straight-line distance.')
   invalidate()
  }
  function furnishingCamera(f){
   center.set(f.x,model.top*f.level+FloorFurniture.items[f.type][2]*.43,f.z)
   yaw=.48+f.turn*Math.PI/2;pitch=.53;d=Math.max(7.5,5/cam.aspect)
   invalidate()
  }
  function changeFurniture(list,index,focus){
   FloorFurniture.sync(model,list)
   selection(null);style();present()
   if(index>=0){
    if(focus)furnishingCamera(list[index])
    selection(model.parts.find(g=>g.userData.furniture===index))
   }
  }
  function aim(e){
   const rect=el.getBoundingClientRect()
   camera();cam.updateMatrixWorld()
   ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),cam)
  }
  function ground(e){
   aim(e)
   return ray.ray.intersectPlane(new T.Plane(new V(0,1,0),-(solo*model.top+.015)),new V())
  }
  function pick(e){
   aim(e)
   if(editor.on()){
    const obj=ray.intersectObjects(model.parts.filter(g=>g.visible&&g.userData.furniture!=null),true)[0]
    if(obj){editor.select(obj.object.parent.userData.furniture);selection(obj.object.parent)}
    else if(editor.moving())editor.place(ground(e))
    return
   }
   const hit=ray.intersectObjects(model.parts.filter(g=>g.visible),true).find(h=>!section||h.point.z>0)
   if(!hit){selection(null);return}
   if(!measuring)return selection(hit.object.parent)
   if(!start){start=hit.point;notice('Pick the second surface.');return}
   measureLine=new T.Line(new T.BufferGeometry().setFromPoints([start,hit.point]),new T.LineBasicMaterial({color:0xe77b35,depthTest:false}))
   measureLine.renderOrder=10;scene.add(measureLine)
   notice(start.distanceTo(hit.point).toFixed(2)+' m · scene distance')
   measuring=false;invalidate()
  }
  el.oncontextmenu=e=>e.preventDefault()
  el.onpointerdown=e=>{
   travelTween?.kill()
   if(pointer?.item)el.onpointercancel()
   el.focus();el.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)
   pointer={x:e.clientX,y:e.clientY,dist:0,pan:e.button!==0||e.shiftKey}
   if(fingers.size>1){pinch=spread();pointer.dist=10}
   else if(editor.on()&&!pointer.pan){
    aim(e)
    const hit=ray.intersectObjects(model.parts.filter(g=>g.visible&&g.userData.furniture!=null),true)[0]
    if(hit){
     const group=hit.object.parent
     editor.select(group.userData.furniture);selection(group)
     const origin=ground(e)
     if(origin)pointer.item={group,delta:group.position.clone().sub(origin),start:group.position.clone()}
    }
   }
  }
  function spread(){const [a,b]=[...fingers.values()];return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
  el.onpointermove=e=>{
   if(!pointer||!fingers.has(e.pointerId))return
   fingers.set(e.pointerId,e)
   const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
   pointer.x=e.clientX;pointer.y=e.clientY;pointer.dist+=Math.hypot(dx,dy)
   if(fingers.size>1){const n=spread();d=cap(d*pinch/n,3,cam.far*.8);pinch=n}
   else if(pointer.item&&pointer.dist>=5){
    const at=ground(e)
    if(!at)return
    const {group,delta}=pointer.item
    at.add(delta)
    if(editor.valid(at)){group.position.copy(at);hilite?.update();invalidate(true)}
    else notice('Choose a clear space on this floor.')
   }
   else if(pointer.pan&&!walk){
    center.addScaledVector(new V().setFromMatrixColumn(cam.matrixWorld,0),-dx*d*.001)
    center.addScaledVector(new V().setFromMatrixColumn(cam.matrixWorld,1),dy*d*.001)
   }else{yaw+=dx*(walk?.005:-.006);pitch=cap(pitch+dy*.005,walk?-1.3:.005,1.57069)}
   invalidate()
  }
  el.onpointerup=e=>{
   if(pointer?.item&&pointer.dist>=5)editor.place(pointer.item.group.position)
   else if(pointer&&pointer.dist<5&&!walk)pick(e)
   fingers.delete(e.pointerId);pointer=null
  }
  el.onpointercancel=()=>{
   if(pointer?.item){pointer.item.group.position.copy(pointer.item.start);hilite?.update();invalidate(true)}
   pointer=null;fingers.clear()
  }
  el.onwheel=e=>{
   travelTween?.kill()
   e.preventDefault()
   if(walk)return
   d=cap(d*Math.exp(cap(e.deltaY*(e.deltaMode===1?.025:.001),-.65,.65)),3,cam.far*.8);invalidate()
  }
  el.onkeydown=e=>{
   if(e.key==='Escape'&&walk)view('iso')
   if(walk&&'wasd'.includes(e.key.toLowerCase())){keys.add(e.key.toLowerCase());invalidate()}
  }
  el.onkeyup=e=>keys.delete(e.key.toLowerCase())
  el.onblur=()=>keys.clear()
  el.onwebglcontextlost=e=>{e.preventDefault();notice('Graphics interrupted. Reopen the reviewed model if recovery fails.')}
  el.onwebglcontextrestored=()=>invalidate(true)
  function download(type,project){
   if(type==='png'||type==='large'){
    const size=renderer.getSize(new T.Vector2()),ratio=renderer.getPixelRatio()
    const scale=3840/Math.max(1,size.x,size.y)
    try{
     if(type==='large'){
      renderer.setSize(1,1,false);renderer.setPixelRatio(1)
      renderer.setSize(Math.round(size.x*scale),Math.round(size.y*scale),false)
      const gl=renderer.getContext()
      if(Math.max(gl.drawingBufferWidth,gl.drawingBufferHeight)!==3840)throw Error('Use standard PNG on this device.')
     }
     camera();renderer.render(scene,cam)
     el.toBlob(b=>b?dl('Envelope.png',b,'image/png'):notice('PNG unavailable.'))
    }finally{
     if(type==='large'){
      renderer.setSize(1,1,false);renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);invalidate()
     }
    }
    return
   }
   const group=new T.Group()
   group.name=model.building.name;group.userData={...model.building.userData,volumProject:project}
   for(const part of model.parts){
    if(part.userData.illustrative)continue
    const obj=part.clone()
    obj.scale.y=1;obj.position.y=model.stages.get(part).base
    group.add(obj)
   }
   group.updateMatrixWorld(true)
   if(type==='obj'||type==='stl'){
    const rows=[],v=new V(),a=new V(),b=new V(),c=new V(),normal=new V()
    let offset=1
    group.traverse(o=>{if(o.geometry)offset+=o.geometry.attributes.position.count})
    if(offset>480000)throw Error('Use GLB for large buildings.')
    const bin=type==='stl'
    const file=bin?new DataView(new ArrayBuffer(84+offset*100)):null
    let n=0;offset=1
    group.traverse(o=>{
     if(!o.geometry)return
     const {index,attributes:{position}}=o.geometry
     const point=(target,i)=>target.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld)
     if(!bin)for(let i=0;i<position.count;i++)rows.push('v '+point(v,i).toArray().map(x=>x.toFixed(5)).join(' '))
     for(let i=0;i<(index?index.count:position.count);i+=3){
      const indices=index?[index.getX(i),index.getX(i+1),index.getX(i+2)]:[i,i+1,i+2]
      if(!bin){rows.push('f '+indices.map(x=>x+offset).join(' '));continue}
      point(a,indices[0]);point(b,indices[1]);point(c,indices[2]);T.Triangle.getNormal(a,b,c,normal)
      const ptr=84+50*n++
      ;[normal,a,b,c].forEach((q,j)=>q.toArray().forEach((x,k)=>file.setFloat32(ptr+j*12+k*4,x,true)))
     }
     offset+=position.count
    })
    if(bin){file.setUint32(80,n,true);dl('Envelope.stl',file.buffer.slice(0,84+n*50),'model/stl')}
    else dl('Envelope.obj',rows.join('\n'),'text/plain')
    return
   }
   const binary=type==='glb'
   new T.GLTFExporter().parse(group,result=>{
    if(!result)return notice('Export failed.')
    dl('Envelope.'+type,binary?result:JSON.stringify(result),binary?'model/gltf-binary':'model/gltf+json')
   },{binary,onlyVisible:true})
  }
  return {build,view,download,resize,changeFurniture,
   target:()=>center.clone(),
   editFloor(level){
    section=false;wire=false;style();view(level);pitch=1.22;yaw=.001
    invalidate(true)
   },
   highlight(index,focus){
    const g=model.parts.find(o=>o.userData.furniture===index)
    selection(g)
    if(focus)furnishingCamera(focus)
   },
   snapshot(){camera();renderer.render(scene,cam);return el.toDataURL('image/jpeg',.95)},get state(){return {model,t,walk,playing,night,solo,wire,section}},
   focus(n){const g=typeof n==='number'?model.parts.filter(g=>g.visible)[n]:model.parts.find(g=>g.visible&&g.name.startsWith(n))
    if(!g)throw Error('Component is unavailable in this view.')
    selection(g);return g.name},
   play(on){if(walk||explode||solo>=0)view('iso');if(on&&t===1)t=0;playing=on;present()},
   seek(v){if(walk||explode||solo>=0)view('iso');playing=false;t=cap(v,0,1);present()},
   rate(v){speed=v},step(k){keys.add(k);move(.19);keys.delete(k);invalidate()},
   stop(){travelTween?.kill();lightTween?.kill();playing=false;live=false;keys.clear();fingers.clear();pointer=null}}
 }
 window.EnvelopeView=create
})()
