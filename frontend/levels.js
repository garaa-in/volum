'use strict';
(()=>{
 // Explicit, session-only assembly. Each floor remains an independent reviewed project.
 const floors=new Map(),panel=document.createElement('details')
 panel.innerHTML=`<summary>Floors · session</summary>
 <p>Assign each reviewed drawing separately. Align the upper-left bounds to a common origin using offsets in metres. Verify dimensions first. Exports include the active floor only.</p>
 <select id="levelSlot" aria-label="Assign floor"><option>Ground</option><option>First</option><option>Second</option></select>
 <div class="row">X <input type="number" id="levelX" step=".1" value="0" style="width:60px"> Z <input type="number" id="levelZ" step=".1" value="0" style="width:60px"></div>
 <button id="assignFloor">Confirm alignment</button><div id="floorList"></div>
 <button id="showStack">Stack</button><button id="pullApart">Explode</button><button id="isolateFloor">Isolate</button>
 <button id="clearStack">Clear assembly</button><p id="levelMsg" role="status"></p>`
 $('#sideR').prepend(panel)
 let stack
 function clear(){
  if(stack){scene.remove(stack);disp(stack);stack=null;workDirty=true}
 }
 const active=()=>[...floors.keys()].find(i=>floors.get(i).plan.id===P.id)
 const sync=()=>{const i=active();if(i!=null)floors.get(i).plan=clone(P)}
 function list(){
  $('#floorList').replaceChildren()
  for(const [i,{plan}] of floors){
   const b=document.createElement('button');b.textContent='L'+i+' · '+plan.name;b.onclick=()=>select(i)
   $('#floorList').append(b)
  }
 }
 function select(i){
  if(!floors.has(i))Vora.fail('Assign a reviewed drawing to that floor first.')
  sync();clear();Vora.studio()
  const target=floors.get(i)
  if(active()!==i)loadProject(clone(target.plan),false)
  if(P.id!==target.plan.id)Vora.fail('Floor did not open.')
  $('#levelSlot').selectedIndex=i;$('#levelX').value=target.x;$('#levelZ').value=target.z
  return 'Level '+i+' active.'
 }
 $('#assignFloor').onclick=()=>{
  const i=$('#levelSlot').selectedIndex,x=$('#levelX').valueAsNumber,z=$('#levelZ').valueAsNumber
  const msg=s=>$('#levelMsg').textContent=s
  if(!P.footprint)return msg('Generate a reviewed drawing first.')
  if(![x,z].every(n=>Number.isFinite(n)&&Math.abs(n)<=100))return msg('Offsets must be within 100 m.')
  if(active()!=null&&active()!==i)return msg('Upload the other drawing separately.')
  if(floors.has(i)&&active()!==i&&!confirm('Replace this floor in the assembly?'))return
  clear();floors.set(i,{plan:clone(P),x,z,b:bounds()});list();msg('Level '+i+' assigned.')
 }
 function display(gap){
  clear();sync()
  const index=active()
  if(index==null||floors.size<2||![...Array(floors.size).keys()].every(i=>floors.has(i)))return $('#levelMsg').textContent='Assign consecutive floors starting at ground and open one.'
  window.endBuild();view('reset');V.cut=false;flags()
  stack=new T.Group()
  const base=floors.get(index),elev=[0]
  for(let i=0;i<floors.size;i++)elev.push(elev[i]+Math.max(...floors.get(i).plan.walls.map(w=>w.h))+.12+gap)
  for(const [i,{plan,x,z,b}] of floors){
   if(i===index)continue
   const group=new T.Group()
   plan.rooms.forEach(r=>{
    const m=new T.Mesh(polygonMesh(r.polygon,0,0,.12),new T.MeshStandardMaterial({color:FLOORS[r.f]||'#bc9169'}))
    m.rotation.x=-Math.PI/2;m.position.y=-.12;group.add(m)
   })
   plan.walls.forEach((w,j)=>group.add(wallG(w,j)))
   plan.furniture.forEach(f=>group.add(furG(f)))
   group.position.set(base.b.x-b.x+x-base.x,elev[i]-elev[index],base.b.z-b.z+z-base.z)
   stack.add(group)
  }
  scene.add(stack);G.r+=elev.at(-1)*1.6;workDirty=true
  $('#levelMsg').textContent='Concept stack · edits and walkthrough isolate the active floor.'
 }
 $('#showStack').onclick=()=>display(0);$('#pullApart').onclick=()=>display(2)
 $('#isolateFloor').onclick=()=>{clear();view('reset')}
 $('#clearStack').onclick=()=>{clear();floors.clear();list();$('#levelMsg').textContent='Assembly cleared.'}
 const load=loadProject,rebuild=build,enter=walk
 loadProject=(...args)=>{clear();sync();load(...args)}
 build=()=>{clear();rebuild()}
 walk=()=>{clear();enter()}
 Vora.rule(/^(?:go to|select|open|show) (?:the )?(ground|first|second) floor$/,m=>['level.select',['ground','first','second'].indexOf(m[1])])
 Vora.register('level.select',Vora.one(0,1,2),select)
 Vora.level=active
})();