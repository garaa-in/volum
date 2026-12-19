'use strict';
(()=>{
const q=id=>document.getElementById('g'+id),on=(key,fn)=>q(key).onclick=fn
const check=(v,s)=>{if(!v)throw Error(s)}
const mm=v=>Math.round(v*1e6)/1000
const say=(s,error=false)=>{q('Status').textContent=s;q('Status').classList.toggle('error',error);return s}
const guard=fn=>async(...args)=>{try{return await fn(...args)}catch(e){say(e.message,true)}}
const choices=(el,rows)=>el.replaceChildren(...rows.map(([k,v])=>new Option(v,k)))
const ops={ask:'Choose the solid…',extrude:'Extrude profile',sphere:'Sphere',cylinder:'Cylinder / disc',cone:'Cone',pyramid:'Pyramid',torus:'Torus',revolve:'Revolve left edge',loft:'Loft to scaled profile',sweep:'Straight sweep + twist'}
choices(q('Op'),Object.entries(ops))
const palette={Aluminium:0xb9bab5,Graphite:0x41443e,Porcelain:0xf5f4ef,Brass:0xd6a268,Oak:0xbf926a,Lavender:0xbdb4d5}
const context=()=>document.getElementById('v-genesis').classList.contains('on')
let inputs=[],drawings=[],job,solid,result,index=0,picked=new Set(),history=[],cursor=-1,loading=false,building=false,worker=null
const part=()=>job?.parts[index]
const drawColor='#536546'
const role=i=>q('Role'+i).value
const addOption=(id,s,fn)=>{let b=document.createElement('button');b.textContent=s;b.onclick=guard(fn);q(id).append(b);return b}
const dimMsg='Set the width or diameter and any missing depth in millimetres.'
function showDraft(){
 const svg=q('Draft'),paths=job.parts.map((p,i)=>{
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  path.setAttribute('d',p.profile.contours.map(c=>'M'+c.map(([a,b])=>a+' '+(-b)).join('L')+'Z').join(' '))
  path.setAttribute('stroke',i===index?drawColor:'#252a23');path.setAttribute('stroke-width',1.7)
  path.setAttribute('fill-rule','evenodd');path.setAttribute('vector-effect','non-scaling-stroke')
  path.setAttribute('fill',i===index?'#a3ad916b':'#e5e8dc')
  path.onclick=()=>{select(i);showDraft()}
  return path
 })
 svg.replaceChildren(...paths)
 const bounds=job.parts.map(p=>p.profile.bounds)
 const [x,y,X,Y]=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...bounds.map(b=>b[i])))
 const pad=Math.max(X-x,Y-y)*.15
 svg.setAttribute('viewBox',[x-pad,-Y-pad,X-x+2*pad,Y-y+2*pad].join(' '))
 svg.removeAttribute('hidden');q('Empty').hidden=q('Canvas').hidden=q('Tools').hidden=true
 q('Scale').textContent='XY   /   Extracted outline'
}
function input(parent,id,label,key,unit=.001){
 const l=document.createElement('label'),f=document.createElement('input')
 f.type='number';f.step='any';f.id='g'+id
 const read=()=>key.startsWith('pos')?part().position[+key.at(-1)]:part()[key]
 f.value=read()==null?'':Math.round(read()/unit*1e5)/1e5
 f.placeholder='Required'
 l.textContent=label;l.append(f);q(parent).append(l)
 f.oninput=()=>{
  if(building||loading)return
  const val=f.value===''?null:Number(f.value)*unit,p=part()
  if(key.startsWith('pos')){
   const step=Number(q('Snap').value)/1000
   p.position[+key.at(-1)]=val!=null&&step>0?Math.round(val/step)*step:val
  }
  else p[key]=val
  if(key==='w'&&p.lock&&val){p.h=val*p.ratio;if(q('H'))q('H').value=mm(p.h)}
  if(key==='h')p.lock=false
  changed()
 }
 if(key.startsWith('pos'))f.onchange=()=>{if(read()!=null)f.value=mm(read())}
 return f
}
function changed(){
 q('Build').textContent='Apply & rebuild ↗';q('Results').hidden=true
 say('Pending changes · apply to verify the new solid.')
}
function select(i,more=false){
 index=i;if(!more)picked.clear()
 picked.add(i)
 const p=part();if(!p)return
 q('Tree').replaceChildren()
 job.parts.forEach((x,j)=>{
  const b=addOption('Tree',String(j+1).padStart(2,'0')+'   '+x.profile.kind+'  /  '+(x.profile.contours.length-1)+' holes',e=>{select(j,e.shiftKey);if(!q('Draft').hasAttribute('hidden'))showDraft()})
  b.classList.toggle('active',picked.has(j))
 })
 q('Op').value=p.op;q('Bool').value=job.boolean;q('Mat').value=p.material;q('Alpha').value=p.alpha;q('Round').value=p.round?'round':'bevel'
 q('Fields').replaceChildren();q('Transforms').replaceChildren()
 const radial=['sphere','cone','cylinder','torus'].includes(p.op)
 input('Fields','W',radial?'Diameter, mm':'Width, mm','w')
 if(!radial)input('Fields','H','Height, mm','h')
 if(!['sphere','revolve'].includes(p.op))input('Fields','D',p.op==='torus'?'Tube Ø, mm':radial?'Height, mm':'Depth, mm','d')
 if(['loft','sweep'].includes(p.op))input('Fields','Taper','End scale','taper',1)
 if(p.op==='sweep')input('Fields','Twist','Twist, °','twist',1)
 for(const [id,label,key,unit] of [['X','X, mm','pos0'],['Y','Y, mm','pos1'],['Z','Z, mm','pos2'],['Rot','Rotation Z, °','angle',1],['Edge','Corner, mm','edge'],['Count','Through holes','count',1],['Drill','Drill Ø, mm','drill'],['Pitch','Pitch Ø, mm','pitch']])input('Transforms',id,label,key,unit)
 q('Remove').disabled=job.parts.length===1
 if(p.profile.contours.length>1){
  const line=document.createElement('details')
  const summary=document.createElement('summary');summary.textContent='Review internal cutouts';line.append(summary)
  p.profile.contours.slice(1).forEach((loop,j)=>{
   const b=document.createElement('button')
   const xs=loop.map(a=>a[0]);b.textContent='Remove '+(j+1)+' · '+(p.w?mm((Math.max(...xs)-Math.min(...xs))*p.w/(p.profile.bounds[2]-p.profile.bounds[0]))+' mm':'cutout')
   b.onclick=()=>{p.profile.contours.splice(j+1,1);select(index);showDraft();changed()};line.append(b)
  })
  q('Fields').append(line)
 }
 highlight()
}
function profileInfo(d,p){
 const [x,y,X,Y]=p.bounds,ratio=(Y-y)/(X-x),m=d.dimensions
 const w=m.diameter||m.width||(d.metresPerUnit?(X-x)*d.metresPerUnit:null)
 const h=m.height||w&&w*ratio
 return {w,h,ratio}
}
function controls(){
 const blocked=loading||building||!q('Previous').hidden
 q('Edit').inert=q('Views').inert=q('Engine').disabled=blocked
 q('Build').disabled=blocked||!job
 q('Undo').disabled=blocked||cursor<1
 q('Redo').disabled=blocked||cursor+1>=history.length
 q('Reset').disabled=blocked||cursor<0
 q('Fit').disabled=blocked||!result
}
on('Previous',()=>{q('Previous').hidden=true;controls();say('Restored previous drawing.')})
controls()
function interpret(){
 history=[];cursor=-1;solid=result=job=null;clearMeshes()
 q('Edit').hidden=q('Canvas').hidden=q('Tools').hidden=true
 q('Empty').hidden=false;q('Scale').textContent='';q('Info').textContent='Check the source views and scales.'
 q('Draft').setAttribute('hidden','');q('Draft').replaceChildren()
 controls()
 const rows=drawings.map((d,i)=>{
  const width=Number(q('Width'+i)?.value)
  if(width>0){
   const b=d.parts[0].bounds
   d={...d,dimensions:{...d.dimensions,width:width/1000,diameter:null,height:null},metresPerUnit:width/1000/(b[2]-b[0])}
  }
  return {d,role:role(i)}
 }).filter(x=>x.role!=='ignore')
 const front=rows.find(r=>r.role==='front'||r.role==='section')
 check(front&&rows.filter(r=>['front','section'].includes(r.role)).length===1,'Assign one front or section view.')
 const d=front.d,m=d.dimensions
 const scene=d.parts.length>1
 const box=d.parts.map(p=>p.bounds)
 const min=Math.min(...box.map(v=>v[0])),max=Math.max(...box.map(v=>v[2]))
 const baseY=(Math.min(...box.map(v=>v[1]))+Math.max(...box.map(v=>v[3])))/2
 const scale=(m.width||(!scene&&m.diameter))/(max-min)||d.metresPerUnit||0
 const other=rows.filter(r=>r!==front)
 check(!other.length||!scene&&other.every(r=>r.d.parts.length===1),'Fusion needs one external outline per view. Crop the object or ignore extra sheets.')
 const views=other.map(r=>({role:r.role,profile:r.d.parts[0],...profileInfo(r.d,r.d.parts[0])}))
 const top=views.find(r=>r.role==='top')
 const parts=d.parts.map(profile=>{
  const [x,y,X,Y]=profile.bounds
  const info=profileInfo(d,profile)
  let w=scene?scale*(X-x)||null:info.w,h=scene?scale*(Y-y)||null:info.h
  const circle=profile.kind==='circle'
  const holes=profile.contours.length>1
  const op=views.length||holes||scene?'extrude':d.operation||(circle?'ask':'extrude')
  let depth=m.depth||top?.h||views[0]?.w||(d.operation==='cylinder'||d.operation==='cone'?m.height:null)
  if(views.length){
   check(views.every(v=>v.w&&v.h)&&w&&h,'Enter the outline width in mm under each unscaled view. Height follows the outline ratio.')
   if(m.depth&&top)check(Math.abs(m.depth-top.h)<.01*m.depth,'Top view contradicts depth.')
  }
  return {profile,views,w,h,op,d:depth,lock:!m.height,ratio:info.ratio,angle:0,edge:0,round:true,twist:45,taper:.65,drill:0,count:0,pitch:0,
   position:[((x+X-min-max)/2)*scale,((y+Y)/2-baseY)*scale,0],material:'Aluminium',alpha:1}
 })
 job={version:1,units:'m',parts,boolean:'assembly',category:d.category,approx:q('Engine').value==='sketch'||q('Engine').value==='auto'&&d.category==='sketch'}
 index=0;picked.clear();q('Edit').hidden=false;q('Results').hidden=true;q('Build').textContent='Generate 3D ↗'
 q('Info').textContent=[d.category+' · '+parts.length+' profiles',scale?'Scale '+mm(scale)+' mm per source unit':'Check the scale manually',...d.labels.slice(0,5)].join(' · ').slice(0,310)
 select(0);showDraft();controls()
 say(parts.some(p=>p.op==='ask')?'VØRA · Is this circle a sphere, disc, cone or through-hole? Choose a construction. For a hole include the outer contour.':job.approx?'Approximate sketch extrusion. '+dimMsg:views.length?'Views aligned by their centres. Confirm the dimensions before intersecting.':'Check the contours and dimensions, then generate.')
}
function architecture(file){
 go('studio');if(file)takeFile(file)
}
q('Engine').onchange=guard(()=>{if(q('Engine').value==='architecture')architecture(inputs[0]);else if(drawings.length)interpret()})
async function inspect(file){
 const ext=file.name.split('.').pop().toLowerCase()
 const mime=({svg:'image/svg+xml',dxf:'application/dxf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',pdf:'application/pdf'})[ext]||file.type
 check(file.size<=('svg dxf'.split(' ').includes(ext)?512000:10485760),'Maximum size 10 MiB, or 500 KB for vectors.')
 const request=async(path,opts)=>{
  const r=await fetch('/api/'+path,opts)
  check(r.status<500,'Drawing service interrupted. Retry with a smaller drawing.')
  const data=await r.json()
  check(r.ok,data.detail||'Drawing rejected.');return data
 }
 const {job_id}=await request('blueprints/analyze?engine=genesis&page='+Number(q('Page').value),{method:'POST',body:file,headers:{'Content-Type':mime}})
 for(let n=0;n<160;n++){
  await new Promise(r=>setTimeout(r,document.querySelector('meta[name=cloud]')?1200:470))
  const row=await request('jobs/'+job_id)
  if(row.stage==='review')return row.result
  if(row.stage==='failed')throw Error(row.detail)
  say(file.name.slice(0,60)+' · '+row.stage)
 }
 throw Error('Analysis timed out. Crop the drawing and retry.')
}
async function loadFiles(files){
 check(!loading&&!building,'Finish the active operation first.')
 check(files.length>0&&files.length<=4,'Select one to four views.')
 if(files.length===1&&/\.(json|glb)$/i.test(files[0].name))return window.Envelope.openFile(files[0])
 if(q('Engine').value==='architecture')return architecture(files[0])
 loading=true;q('Previous').hidden=true;controls()
 try{
  const out=[]
  for(const f of files){
   say('Reading '+f.name.slice(0,70))
   const sheet=await inspect(f)
   if(sheet.engine==='envelope'){
    say('Exterior sheet opened in Blueprint Studio.')
    go('studio');window.Envelope.open(sheet);return
   }
   out.push(sheet)
  }
  inputs=files;drawings=out;q('Views').replaceChildren()
  files.forEach((f,i)=>{
   const el=document.createElement('select');el.id='gRole'+i
   choices(el,['front','top','right','left','section','ignore'].map(v=>[v,v]))
   el.value=files.length===1?'front':({rear:'ignore',side:'right'})[out[i].view]||out[i].view||['front','top','right','ignore'][i]
   const label=document.createElement('label');label.textContent=f.name.slice(0,19);label.append(el);q('Views').append(label)
   el.onchange=guard(interpret)
   if(files.length>1&&out[i].parts.length===1){
    const width=document.createElement('input'),hint=document.createElement('label')
    const detected=profileInfo(out[i],out[i].parts[0]).w
    hint.textContent='Width, mm';width.type='number';width.min='0.01';width.step='any'
    width.id='gWidth'+i;width.placeholder=detected?String(mm(detected)):'Required'
    width.onchange=guard(interpret);hint.append(width);q('Views').append(hint)
   }
  })
  if(out[0].category==='architecture'&&q('Engine').value==='auto'&&!/\.(svg|dxf)$/i.test(files[0].name)&&context()){
   try{interpret()}catch{ /* Architecture has a separate wall review. */ }
   return architecture(files[0])
  }
  interpret()
 }catch(e){
  if(job){q('Previous').hidden=false;throw Error(e.message+' Previous drawing retained. Return to it or upload another file.')}
  throw e
 }finally{loading=false;controls()}
}
for(const id of ['File','Camera'])q(id).onchange=guard(e=>{const files=[...e.target.files];e.target.value='';return loadFiles(files)})
on('Pick',()=>q('File').click());on('Capture',()=>q('Camera').click())
on('House',()=>architecture(inputs.find(f=>!/\.(svg|dxf)$/i.test(f.name))))
q('x').ondragover=e=>e.preventDefault()
q('x').ondrop=guard(e=>{e.preventDefault();return loadFiles([...e.dataTransfer.files])})
document.addEventListener('paste',guard(e=>{if(context()&&e.clipboardData.files.length){e.preventDefault();return loadFiles([...e.clipboardData.files])}}))
q('Op').onchange=()=>{part().op=q('Op').value;select(index);changed()}
q('Mat').onchange=()=>{picked.forEach(i=>job.parts[i].material=q('Mat').value);changed()}
q('Alpha').oninput=()=>{picked.forEach(i=>job.parts[i].alpha=+q('Alpha').value);changed()}
q('Round').onchange=()=>{part().round=q('Round').value==='round';changed()}
q('Bool').onchange=()=>{job.boolean=q('Bool').value;changed()}
on('Remove',()=>{job.parts.splice(index,1);select(0);showDraft();changed()})
on('Original',()=>{if(q('Draft').hasAttribute('hidden')||!result)showDraft();else showModel()})

// Independent model and camera. No edits to the architecture scene.
const canvas=q('Canvas'),space=new T.Scene(),group=new T.Group(),axes=new T.AxesHelper(1)
const light=new T.DirectionalLight(0xfffaf0,1.25);light.position.set(4,8,6)
const rim=new T.DirectionalLight(0xf4f4ec,.75);rim.position.set(-3,1,-5)
space.add(group,axes,new T.HemisphereLight(0xffffff,0xb6b5a8,.94),light,rim)
let gl,cam,ortho=true,radius=1,theta=.72,phi=.48,span=1,drag,wire=false,clip=false,split=false,solo=false,measure=false,firstPoint
const center=new T.Vector3(),target=new T.Vector3(),plane=new T.Plane(new T.Vector3(0,0,-1),0)
function clearMeshes(){
 for(const m of [...group.children]){
  group.remove(m);m.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 }
}
function render(){
 if(!gl||!context()||canvas.hidden)return
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const aspect=w/h,half=radius/2
 if(Math.abs(canvas.width-w*gl.getPixelRatio())>1||Math.abs(canvas.height-h*gl.getPixelRatio())>1)gl.setSize(w,h,false)
 if(ortho){
  if(!cam?.isOrthographicCamera)cam=new T.OrthographicCamera()
  Object.assign(cam,{left:-half*aspect,right:half*aspect,top:half,bottom:-half})
 }else{
  if(!cam?.isPerspectiveCamera)cam=new T.PerspectiveCamera(42)
  cam.aspect=aspect
 }
 cam.near=span*.0001;cam.far=span*150;cam.updateProjectionMatrix()
 cam.position.set(Math.sin(theta)*Math.cos(phi),Math.sin(phi),Math.cos(theta)*Math.cos(phi)).multiplyScalar(ortho?span*40:radius*1.3).add(target)
 cam.lookAt(target);cam.updateMatrixWorld()
 gl.clippingPlanes=clip?[plane]:[]
 plane.constant=center.z+(q('Cut').value/100-.5)*span
 gl.render(space,cam)
}
new ResizeObserver(render).observe(q('Viewport'))
function highlight(){
 group.children.forEach((m,i)=>{
  m.material.emissive.setHex(picked.has(i)&&group.children.length>1?0x1d2416:0)
  m.visible=group.children.length===1||!solo||picked.has(i)
  m.material.wireframe=wire
  m.position.x=split?(i-(group.children.length-1)/2)*span*.38:0
  m.children[0].visible=!wire
 })
 render()
}
function fit(){
 const box=new T.Box3().setFromObject(group),size=box.getSize(new T.Vector3())
 span=size.length()||1;box.getCenter(center);target.copy(center)
 axes.scale.setScalar(span*.16);axes.position.copy(box.min)
 radius=span*1.13*Math.max(1,canvas.clientHeight/Math.max(1,canvas.clientWidth));render()
}
function showModel(){
 q('Draft').setAttribute('hidden','');q('Empty').hidden=true;canvas.hidden=q('Tools').hidden=false
 q('Scale').textContent=result.bounds[0].map((x,i)=>mm(result.bounds[1][i]-x)).join(' × ')+' mm'
 render()
}
function display(data,model,reset){
 if(!gl){
  gl=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  gl.setPixelRatio(Math.min(2,devicePixelRatio))
  gl.outputEncoding=T.sRGBEncoding
 }
 clearMeshes()
 data.meshes.forEach(({points,faces},i)=>{
  const p=model.parts[i],g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(points,3));g.setIndex(new T.BufferAttribute(faces,1))
  const geo=g.toNonIndexed();g.dispose();geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:palette[p.material],metalness:.22,roughness:.51,transparent:p.alpha<1,opacity:p.alpha,side:T.DoubleSide}))
  mesh.name='Component '+(i+1)
  mesh.add(new T.LineSegments(new T.EdgesGeometry(geo,19),new T.LineBasicMaterial({color:0x45483f,transparent:true,opacity:.52*p.alpha})))
  group.add(mesh)
 })
 check(group.children.length===data.meshes.length,'Scene update failed.')
 result=data;solid=structuredClone(model);job=structuredClone(model)
 picked.clear();index=Math.min(index,job.parts.length-1)
 if(data.meshes.length===1)split=solo=false
 if(reset){split=solo=wire=clip=measure=false;firstPoint=null;q('Cut').hidden=true;theta=.72;phi=.48;q('View').selectedIndex=0}
 q('Explode').disabled=q('Solo').disabled=data.meshes.length===1
 select(index);showModel();highlight();fit()
 q('Build').textContent='Apply & rebuild ↗';q('Results').hidden=false
 const report=[model.approx?'Approximate outline mesh':'Parametric mesh · review dimensions',data.triangles+' triangles · closed solid checks passed',
 'Overall size '+q('Scale').textContent,
 ...model.parts.map((p,i)=>'Part '+(i+1)+' · '+ops[p.op]+' · '+(p.profile.contours.length-1)+' cutouts · '+p.count+' drills'+(p.views.length?' · centred '+p.views.map(v=>v.role).join(' + '):'')),
 'Front silhouette overlap before rotation and Boolean operations '+data.scores.map(x=>(100*x).toFixed(1)+'%').join(', '),
 data.clashes.length?'Overlaps '+data.clashes.map(p=>p.join(' / ')).join(', '):'No inter-part overlap detected',
 'Check hidden features and depth. Projections alone cannot prove accuracy.']
 q('Report').textContent=report.join('\n')
 for(const [id,v] of Object.entries({Wire:wire,Section:clip,Explode:split,Solo:solo,Measure:measure}))q(id).classList.toggle('active',v)
 return say('Solid verified · '+q('Scale').textContent+' · '+data.meshes.length+' component(s)')
}
function compute(model){
 return new Promise((resolve,reject)=>{
  worker=new Worker('/genesis/kernel.js',{type:'module'})
  const finish=(v,error)=>{clearTimeout(timeout);worker.terminate();worker=null;error?reject(Error(error)):resolve(v)}
  const timeout=setTimeout(()=>finish(null,'Too complex. Reduce features and retry.'),14000)
  worker.onerror=()=>finish(null,'Geometry worker unavailable. Check WebAssembly support.')
  worker.onmessage=e=>finish(e.data,e.data.error)
  worker.cancel=()=>finish(null,'Cancelled.')
  worker.postMessage(model)
 })
}
async function buildSolid(model=job,restore=null){
 check(!building&&!loading&&q('Previous').hidden,'Wait for analysis or return to the previous drawing.')
 check(model?.parts.length,'Upload a drawing first.')
 const copy=structuredClone(model)
 for(const [i,p] of copy.parts.entries()){
  check(p.op!=='ask','Is component '+(i+1)+' a sphere, cylinder, cone or disc? Choose a construction.')
  if(['sphere','cone','torus','cylinder'].includes(p.op))p.h=p.w
  if(p.op==='sphere'||p.op==='revolve')p.d=p.w
  check(p.w>0&&p.h>0&&p.d>0,'Component '+(i+1)+' · '+dimMsg)
  check(p.profile.contours.length===1||!['sphere','cone','cylinder','torus'].includes(p.op),'Use extrusion to keep internal holes, or remove the cutouts explicitly.')
 }
 building=true;controls();say('Computing solid and comparing projections…')
 try{
  const data=await compute(copy)
  const msg=display(data,copy,!result)
  if(restore==null){history=history.slice(0,cursor+1);history.push(copy);if(history.length>30)history.shift();cursor=history.length-1}
  else cursor=restore
  return msg
 }finally{building=false;controls()}
}
function restore(i){check(history[i],'No history in that direction.');return buildSolid(history[i],i)}
on('Build',guard(()=>buildSolid()))
on('Undo',guard(()=>restore(cursor-1)));on('Redo',guard(()=>restore(cursor+1)));on('Reset',guard(()=>restore(0)))
on('Fit',()=>{if(result){showModel();fit()}})
on('Full',guard(async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await document.getElementById('v-genesis').requestFullscreen()}))
function view(name){
 const angles={Isometric:[.72,.48],Top:[0,Math.PI/2-.00001],Bottom:[0,.00001-Math.PI/2],Left:[-Math.PI/2,0],Right:[Math.PI/2,0],Front:[0,0],Rear:[Math.PI,0]}
 check(result&&angles[name],'Build a model and choose an available view.')
 ;[theta,phi]=angles[name];q('View').value=name;showModel();fit();return name+' view.'
}
q('View').onchange=e=>view(e.target.value)
on('CameraMode',()=>{ortho=!ortho;q('CameraMode').textContent=ortho?'Ortho':'Perspective';render()})
function toggle(key,force){
 check(result&&!q(key).disabled,'This view needs more components or a generated solid.')
 let next=force??!q(key).classList.contains('active')
 if(key==='Wire')wire=next
 if(key==='Section'){clip=next;q('Cut').hidden=!clip}
 if(key==='Explode')split=next
 if(key==='Solo')solo=next
 if(key==='Measure'){measure=next;firstPoint=null;if(next)say('Pick two points on visible surfaces.')}
 q(key).classList.toggle('active',next);showModel();highlight();if(key==='Explode')fit()
 return key+(next?' on.':' off.')
}
for(const key of ['Wire','Section','Explode','Solo','Measure'])on(key,guard(()=>toggle(key)))
q('Cut').oninput=render
canvas.oncontextmenu=e=>e.preventDefault()
const pointers=new Map()
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])
 drag={x:e.clientX,y:e.clientY,pan:e.shiftKey||e.button!==0,moved:pointers.size>1}
}
const zoom=k=>{radius=Math.min(span*20,Math.max(span*.012,radius*k));nextPaint(render)}
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(Math.min(.55,Math.max(-.55,e.deltaY*(e.deltaMode===1?.025:.0011)))))}
canvas.onpointermove=e=>{
 if(!drag||!pointers.has(e.pointerId))return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 const old=pointers.get(e.pointerId),other=[...pointers].find(([id])=>id!==e.pointerId)?.[1]
 pointers.set(e.pointerId,[e.clientX,e.clientY])
 if(other){zoom(Math.hypot(old[0]-other[0],old[1]-other[1])/Math.max(1,Math.hypot(e.clientX-other[0],e.clientY-other[1])));return}
 if(Math.abs(dx)+Math.abs(dy)<3&&!drag.moved)return
 drag.moved=true;drag.x=e.clientX;drag.y=e.clientY
 if(drag.pan)target.add(new T.Vector3(-dx,dy,0).applyQuaternion(cam.quaternion).multiplyScalar(radius/canvas.clientHeight))
 else{theta-=dx*.01;phi=Math.min(1.57,Math.max(-1.57,phi+dy*.01))}
 nextPaint(render)
}
canvas.onpointerup=e=>{
 pointers.delete(e.pointerId);const click=drag&&!drag.moved;drag=null
 if(!click||!cam)return
 const b=canvas.getBoundingClientRect(),ray=new T.Raycaster()
 ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam)
 const hit=ray.intersectObjects(group.children.filter(m=>m.visible),false).find(h=>!clip||plane.distanceToPoint(h.point)>=0)
 if(hit&&measure){
  if(!firstPoint){firstPoint=hit.point;say('Pick the second point.')}
  else{say('Straight-line distance · '+mm(firstPoint.distanceTo(hit.point))+' mm');firstPoint=null}
 }else if(hit)select(group.children.indexOf(hit.object),e.shiftKey)
}
canvas.onpointercancel=e=>{pointers.delete(e.pointerId);drag=null}

const exports=window.genesisExports
choices(q('Format'),Object.entries(exports.formats))
function save(format){
 check(result&&JSON.stringify(job)===JSON.stringify(solid),'Apply edits before export.')
 return exports.output(format,result,solid,group)
}
on('Export',guard(()=>save(q('Format').value)))
function technical(){
 check(result,'Generate the solid first.')
 q('Sheet').querySelector('div').innerHTML=exports.drawing(result)
 q('Sheet').showModal();return 'Technical drawing open.'
}
on('Drawing',guard(technical));on('Close',()=>q('Sheet').close())
const samples=fetch('/genesis/samples.json').then(r=>r.json())
samples.then(rows=>rows.forEach((row,i)=>{
 addOption('Library',String(i+1).padStart(2,'0')+'   '+row.name,()=>{
  q('Engine').value='auto'
  return loadFiles([new File([row.svg],row.name+'.svg',{type:'image/svg+xml'})])
 })
 addOption('Library','↓',()=>dl(row.name+'.svg',row.svg,'image/svg+xml')).title='Download '+row.name+' SVG'
})).then(()=>window.compactSamples(q('Library'),[0,1,5,6,7,8],2)).catch(()=>say('Example drawings unavailable.',true))
for(const [id,label] of [['bungalow-1','Residential house'],['villa-0','Courtyard villa'],['townhouse-0','Townhouse L0'],['townhouse-1','Townhouse L1'],['townhouse-2','Townhouse L2']]){
 addOption('Library',label,async()=>{go('studio');await window.openSheet(id)})
 addOption('Library','↓',()=>{const a=document.createElement('a');a.href='/sheets/'+id+'.pdf';a.download=id+'.pdf';a.click()}).title='Download '+label
}
// Geometry commands never target the architectural project.
const numbers={first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,one:1,two:2,three:3,four:4,six:6,eight:8}
const count=v=>numbers[v]||Number(v)
const length=m=>Number(m[1])*(m[2]?.startsWith('cm')||m[2]?.startsWith('cent') ? .01 : m[2]==='m'||m[2]?.startsWith('met')?1:.001)
const commandRules=[
 [/^(?:convert|generate|build|reconstruct)(?!.*technical drawing).*/,()=>['generate',true]],
 [/^(undo|redo)(?: the last operation| the last change)?$/,m=>['history',m[1]]],
 [/^(?:show|give|switch to|open)(?: me)? (?:the |a )?(front|rear|top|bottom|left|right|isometric|side)(?: view)?$/,m=>['view',m[1]==='side'?'Right':m[1][0].toUpperCase()+m[1].slice(1)]],
 [/^(?:select|choose) (?:the )?(\w+) (?:part|component)$/,m=>['select',count(m[1])-1]],
 [/^(?:separate|explode|assemble|isolate|show|hide|enable|disable).*(cross.section|section|components|wireframe|isolate|exploded view)$/,m=>['display',[m[1]==='wireframe'?'Wire':m[1].includes('section')?'Section':'Explode',!/^(?:hide|disable|assemble)/.test(m[0])]]],
 [/^(?:generate|create|show).*technical drawing/,()=>['drawing',true]],
 [/^(?:export|download).*\b(stl|obj|glb|gltf|json|png|pdf|svg|dxf)$/,m=>['export',m[1]]],
 [/^(?:compare|find incorrect|validate|check).*/,()=>['report',true]],
 [/^(?:make|set|change).*\b(sphere|cylinder|cone|disc|torus)$/,m=>['shape',m[1]==='disc'?'cylinder':m[1]]],
 [/^(?:make|set|change).*\b(transparent|opaque|aluminium|aluminum|brass|oak|graphite|porcelain|lavender)$/,m=>['material',m[1]]],
 [/^rotate .*?(-?\d+(?:\.\d+)?)\s*(?:°|degrees?)$/,m=>['rotate',+m[1]]],
 [/^(?:create|add|drill) (?:a |one |(\w+) )?(?:equally spaced )?holes?.*$/,m=>['drill',count(m[1]||1)]],
 [/^(?:increase|make|set|change|resize) .*?(\d+(?:\.\d+)?)\s*(mm|cm|m|millimet(?:res?|ers?)|centimet(?:res?|ers?)|met(?:res?|ers?))\b.*$/,m=>['dimension',[/height|depth|thickness/.test(m[0])?'axis':'w',length(m),m[0].startsWith('increase'),m[0].match(/\b(sphere|cylinder|cone)\b/)?.[1]]]]
]
Vora.geometryIntent=s=>{
 for(const [re,parse] of commandRules){const m=s.match(re);if(m)return ['genesis.action',parse(m)]}
 if(/^(open (?:the )?(?:homepage|home|projects|workspace|blueprint studio|sample plans|settings)|go back|scroll |close |mute|unmute)/.test(s))return
 return ['genesis.action',['clarify',s]]
}
Vora.register('genesis.action',v=>Array.isArray(v)&&v.length===2,async([action,arg],signal)=>{
 check(q('Previous').hidden,'Return to the previous drawing or load a new one.')
 check(context()&&!loading&&!building,'Wait for GENESIS to finish.')
 if(action==='clarify')throw Error(/increase|height|diameter/.test(arg)?'Specify the dimension, for example “Increase height by 5 mm”.':'Which part and operation? Try “show the top view” or “set diameter to 50 mm”.')
 check(job,'Open a drawing first.')
 if(action==='view')return view(arg)
 if(action==='select'){check(job.parts[arg],'Choose a component number from the list.');select(arg);return 'Component '+(arg+1)+' selected.'}
 if(action==='drawing')return technical()
 if(action==='export')return save(arg)
 if(action==='report'){check(result,'Generate the solid first.');q('Report').parentElement.open=true;return q('Report').textContent}
 if(action==='display')return toggle(...arg)
 if(action==='history')return restore(cursor+(arg==='undo'?-1:1))
 const next=structuredClone(job),p=next.parts[index]
 if(action==='shape')p.op=arg
 if(action==='dimension'){
  const [axis,n,increase,op]=arg
  if(op)p.op=op
  const key=axis==='w'?'w':['cylinder','cone','extrude','loft','sweep'].includes(p.op)?'d':'h'
  check(Number.isFinite(n)&&n>0,'Specify a positive length.')
  check(axis==='w'||p.op!=='sphere','A sphere has one diameter. Specify its diameter.')
  check(!increase||p[key]>0,'Set a starting dimension before increasing it.')
  p[key]=(increase?p[key]:0)+n
  if(key==='w'&&p.lock)p.h=p.w*p.ratio
 }
 if(action==='rotate'){check(Math.abs(arg)<=3600,'Check rotation.');p.angle+=arg}
 if(action==='material'){
  const k=arg==='aluminum'?'aluminium':arg
  if(k==='transparent'||k==='opaque')p.alpha=k==='opaque'?1:.36
  else p.material=Object.keys(palette).find(t=>t.toLowerCase()===k)
 }
 if(action==='drill'){
  check(Number.isInteger(arg)&&arg>0&&arg<=24,'Choose 1–24 holes.')
  q('More').open=true
  check(p.drill>0&&(arg===1||p.pitch>0),'Enter Drill Ø'+(arg>1?' and Pitch Ø':'')+' in Placement & machining, then repeat the command.')
  p.count=arg
 }
 if(action!=='generate')check(JSON.stringify(job)!==JSON.stringify(next),'Already set.')
 signal.addEventListener('abort',()=>worker?.cancel(),{once:true})
 return buildSolid(next)
})
window.Genesis={state:()=>({canUndo:cursor>0,selected:index,parts:job?.parts.length,category:job?.category,bounds:result?.bounds,rotation:part()?.angle,material:part()?.material,opacity:part()?.alpha,triangles:result?.triangles,projection:ortho?'ortho':'perspective',camera:cam?.position.toArray(),exploded:split})}
})();
