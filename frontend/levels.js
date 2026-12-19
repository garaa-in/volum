'use strict';
(()=>{
 // Explicit, session-only assembly. Each floor remains an independent reviewed project.
 const floors=new Map(),panel=document.createElement('details')
 panel.innerHTML=`<summary>Floors · session</summary>
 <p>Assign each reviewed drawing separately. Align the upper-left bounds to a common origin using offsets in metres. Verify dimensions first. Use Building GLB to export all levels. Walkthrough starts on the selected floor.</p>
 <select id="levelSlot" aria-label="Assign floor"><option>Ground</option><option>First</option><option>Second</option></select>
 <div class="row">X <input type="number" id="levelX" step=".1" value="0" style="width:60px"> Z <input type="number" id="levelZ" step=".1" value="0" style="width:60px"></div>
 <button id="assignFloor">Confirm alignment</button><div id="floorList"></div>
 <button id="showStack">Stack</button><button id="pullApart">Explode</button><button id="isolateFloor">Isolate</button>
 <button id="clearStack">Clear assembly</button><p id="levelMsg" role="status"></p>`
 $('#sideR').prepend(panel)
 let stack,separate
 function clear(){
  separate?.kill()
  if(stack){scene.remove(stack);disp(stack);stack=null;workDirty=true;picker.value=active()??''}
 }
 const switcher=document.createElement('div')
 switcher.id='buildingControls'
 switcher.hidden=true
 switcher.innerHTML='<select aria-label="Active floor"></select><button>All floors</button><button>Explode</button><button>Building GLB</button><button>Save plans</button>'
 $('#tb').append(switcher)
 const picker=switcher.querySelector('select')
 picker.onchange=()=>{if(['all','split'].includes(picker.value))display(picker.value==='split'?2:0);else select(+picker.value)}
 const [all,apart,save,archive]=switcher.querySelectorAll('button')
 all.onclick=()=>display(0)
 apart.onclick=()=>display(2)
 save.onclick=()=>exportBuilding()
 archive.onclick=()=>window.Building.save()
 const active=()=>[...floors.keys()].find(i=>floors.get(i).plan.id===P.id)
 const sync=()=>{const i=active();if(i!=null)floors.get(i).plan=clone(P)}
 function list(){
  $('#floorList').replaceChildren()
  picker.replaceChildren(new Option('All floors','all'),new Option('Exploded','split'))
  switcher.hidden=active()==null||floors.size<2
  archive.hidden=![...floors.values()].every(f=>f.review)
  for(const [i,{plan}] of floors){
   const b=document.createElement('button');b.textContent='L'+i+' · '+plan.name;b.onclick=()=>select(i)
   $('#floorList').append(b)
   picker.append(new Option(b.textContent,String(i),false,i===active()))
  }
 }
 function select(i){
  if(!floors.has(i))Vora.fail('Assign a reviewed drawing to that floor first.')
  const prev=active()
  sync();clear();Vora.studio()
  const target=floors.get(i)
  if(active()!==i)loadProject(clone(target.plan),false)
  if(P.id!==target.plan.id)Vora.fail('Floor did not open.')
  $('#levelSlot').selectedIndex=i;$('#levelX').value=target.x;$('#levelZ').value=target.z
  view('reset')
  if(!reduced&&prev!==i)vp.animate([{opacity:.28,translate:'0 '+(i>prev?10:-10)+'px'},{opacity:1,translate:'0 0'}],{duration:360,easing:'ease-out'})
  picker.value=i
  return 'Level '+i+' active.'
 }
 $('#assignFloor').onclick=()=>{
  const i=$('#levelSlot').selectedIndex,x=$('#levelX').valueAsNumber,z=$('#levelZ').valueAsNumber
  const msg=s=>$('#levelMsg').textContent=s
  if(!P.footprint)return msg('Generate a reviewed drawing first.')
  if(![x,z].every(n=>Number.isFinite(n)&&Math.abs(n)<=100))return msg('Offsets must be within 100 m.')
  if(active()!=null&&active()!==i)return msg('Upload the other drawing separately.')
  if(floors.has(i)&&active()!==i&&!confirm('Replace this floor in the assembly?'))return
  clear();floors.set(i,{...(active()===i?floors.get(i):{}),plan:clone(P),x,z,b:bounds()});list();msg('Level '+i+' assigned.')
 }
 function display(gap){
  const startGap=stack&&picker.value==='split'?2:0
  window.closeClimate?.()
  clear();sync()
  const index=active()
  if(index==null||floors.size<2||![...Array(floors.size).keys()].every(i=>floors.has(i)))return $('#levelMsg').textContent='Assign consecutive floors starting at ground and open one.'
  window.endBuild();view('reset');V.cut=false;flags()
  stack=new T.Group()
  stack.add(assembled(index,gap,true))
  scene.add(stack)
  const box=new T.Box3().setFromObject(stack).union(new T.Box3().setFromObject(root))
  const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
  if(!reduced&&startGap!==gap){
   const items=stack.children[0].children.map(f=>({pos:f.position,y:f.position.y,i:f.userData.level-index}))
   const step={v:startGap-gap}
   const move=()=>{for(const part of items)part.pos.y=part.y+part.i*step.v;workDirty=true;renderer.shadowMap.needsUpdate=true}
   move()
   separate=gsap.to(step,{v:0,duration:.82,ease:'power2.inOut',onUpdate:move})
  }
  G.x=center.x;G.z=center.z
  G.r=Math.max(G.r,(Math.hypot(size.x,size.z)+size.y*1.75)*Math.max(1,vp.clientHeight/Math.max(1,vp.clientWidth))/.73)
  workDirty=true
  picker.value=gap?'split':'all'
  $('#levelMsg').textContent='Choose a floor to edit or walk. Switch levels manually at the stairs.'
 }
 function assembled(index,gap,omitActive){
  const result=new T.Group()
  const base=floors.get(index),elev=[0]
  for(let i=0;i<floors.size;i++)elev.push(elev[i]+Math.max(...floors.get(i).plan.walls.map(w=>w.h))+.12+gap)
  for(const [i,{plan,x,z,b,angle=0}] of floors){
   if(omitActive&&i===index)continue
   const group=new T.Group()
   group.name='L'+i+' '+plan.name
   group.userData={level:i,elevation:elev[i]}
   plan.rooms.forEach(r=>{
    const m=new T.Mesh(polygonMesh(r.polygon,0,0,.12),new T.MeshStandardMaterial({color:r.f==='oak'?'#bc9169':FLOORS[r.f]||'#bc9169',map:roomSurface(r)}))
    m.rotation.x=-Math.PI/2;m.position.y=-.12;group.add(m)
   })
   plan.walls.forEach((w,j)=>group.add(wallG(w,j)))
   plan.furniture.forEach(f=>group.add(furG(f)))
   const rotation=omitActive?base.angle||0:0
   const relative=angle-rotation
   const shift=new T.Vector3(x-(omitActive?base.x:0),elev[i]-elev[index],z-(omitActive?base.z:0))
   const axis=new T.Vector3(0,1,0)
   shift.applyAxisAngle(axis,rotation)
   if(omitActive)shift.add(new T.Vector3(base.b.x,0,base.b.z))
   group.rotation.y=-relative
   group.position.copy(shift.sub(new T.Vector3(b.x,0,b.z).applyAxisAngle(axis,-relative)))
   result.add(group)
  }
  result.updateMatrixWorld(true)
  return result
 }
 function exportBuilding(){
  sync()
  const model=assembled(0,0,false)
  try{
   new T.GLTFExporter().parse(model,bytes=>{
    try{
     if(!(bytes instanceof ArrayBuffer))return toast('Building export failed.')
     dl('VOLUM-building.glb',bytes,'model/gltf-binary')
    }finally{disp(model)}
   },{binary:true,onlyVisible:true,maxTextureSize:1024})
  }catch(e){disp(model);toast('Building export failed.')}
 }
 window.volumFloors={
  active,select,sync,floors,isolate:()=>{if(stack){clear();view('reset')}},
  open(rows){
   window.endBuild()
   clear();floors.clear()
   rows.forEach((row,i)=>floors.set(i,row))
   loadProject(clone(rows[0].plan),false)
   go('work');list();display(0)
  }
 }
 $('#showStack').onclick=()=>display(0);$('#pullApart').onclick=()=>display(2)
 $('#isolateFloor').onclick=()=>{clear();view('reset')}
 $('#clearStack').onclick=()=>{clear();floors.clear();list();$('#levelMsg').textContent='Assembly cleared.'}
 const load=loadProject,rebuild=build,enter=walk
 loadProject=(...args)=>{clear();sync();load(...args);list()}
 build=()=>{clear();rebuild()}
 walk=()=>{clear();enter()}
 Vora.rule(/^(?:go to|select|open|show) (?:the )?(ground|first|second) floor$/,m=>['level.select',['ground','first','second'].indexOf(m[1])])
 Vora.register('level.select',Vora.one(0,1,2),select)
 Vora.level=active
})();
