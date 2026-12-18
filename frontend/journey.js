'use strict';
;(()=>{
 // Build a bounded graph from room stops and traversable door openings.
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 function visible(a,b){
  const n=Math.ceil(distance(a,b)/.08)
  if(n>1800)return false
  for(let i=0;i<=n;i++){
   if(!clearAt(P,mix(a.x,b.x,i/n),mix(a.z,b.z,i/n)))return false
  }
  return true
 }
 function route(from,to,stepFree){
  const stops=P.rooms.map(safePoint)
  if(!stops[from]||!stops[to])return {error:'No clear space in a selected room.'}
  const doors=[]
  for(const wall of P.walls){
   const dx=wall.b[0]-wall.a[0],dz=wall.b[1]-wall.a[1],len=Math.hypot(dx,dz)
   for(const o of wall.o){
    if(o.k!=='d'||o.w<=.46||!len)continue
    const center={x:wall.a[0]+dx*o.p/len,z:wall.a[1]+dz*o.p/len}
    const sides=[-1,1].map(sign=>{
     const offset=sign*(.26+wall.t/2)/len
     const pt={x:center.x-dz*offset,z:center.z+dx*offset}
     return {...pt,i:P.rooms.findIndex(r=>inRoom(r,pt.x,pt.z))}
    })
    if(sides[0].i===sides[1].i||sides.some(s=>s.i<0))continue
    if(doors.length>=90)return {error:'Use a smaller plan for route comparison.'}
    if(visible(...sides))doors.push(sides)
   }
  }
  const origin={...stops[from],i:from},end={...stops[to],i:to}
  const nodes=[origin,end,...doors.flat()]
  const allowed=p=>!stepFree||!/(stair|steps)/i.test(P.rooms[p.i].n)
  if(!allowed(origin)||!allowed(end))return {error:'The step-free profile excludes rooms marked as stairs.'}
  const paths=new Map([[origin,{cost:0,points:[origin]}]])
  const open=new Set([origin])
  while(open.size){
   const a=[...open].sort((x,y)=>paths.get(x).cost-paths.get(y).cost)[0]
   open.delete(a)
   if(!allowed(a))continue
   const path=paths.get(a)
   if(a===end)return path
   const index=nodes.indexOf(a)
   for(const [j,b] of nodes.entries()){
    if(a===b||!allowed(b))continue
    const across=index>=2&&j===(index^1)
    if(!across&&a.i!==b.i)continue
    const cost=path.cost+distance(a,b)
    if(cost>=(paths.get(b)?.cost??Infinity))continue
    if(!across&&!visible(a,b))continue
    paths.set(b,{cost,points:[...path.points,b]})
    open.add(b)
   }
  }
  return {error:'No clear route found. Check doors, obstacles and room labels. Bent paths can be missed.'}
 }
 window.createJourney=panel=>{
  const ui=document.createElement('details')
  ui.innerHTML=`<summary>Compare daily routes</summary>
  <label>From <select data-from></select></label>
  <label>Alternative room <select data-alt></select></label>
  <button data-compare>Compare routes</button>
  <p data-distance role="status"></p><div data-stops style="white-space:pre-line"></div>
  <label>Progress <input type="range" min="0" max="100" value="0" data-progress></label>
  <button data-play>Replay both</button>
  <p>Same floor only. Switch floors manually. Step-free mode excludes rooms labelled stairs. Routes are illustrative.</p>`
  panel.append(ui)
  const get=s=>ui.querySelector(s)
  const slider=get('[data-progress]'),message=get('[data-distance]')
  const from=get('[data-from]'),alt=get('[data-alt]')
  let overlay,timer,tracks=[],conditions=[]
  function describe(){
   get('[data-stops]').textContent=tracks.map(t=>t.color+' · '+t.rooms.map(i=>conditions[i]).join(' → ')).join('\n')
  }
  function clear(){
   clearInterval(timer)
   if(overlay){scene.remove(overlay);disp(overlay);overlay=null}
   tracks=[];message.textContent='';describe();workDirty=true
   slider.disabled=get('[data-play]').disabled=true
  }
  function reset(){
   clear()
   for(const el of [from,alt])el.replaceChildren(...P.rooms.map((r,i)=>new Option(r.n,i)))
   const gallery=P.rooms.findIndex(r=>/hall|entr|gallery/i.test(r.n))
   const room=panel.querySelector('[data-room]').selectedIndex
   from.selectedIndex=gallery>=0&&gallery!==room?gallery:P.rooms.findIndex((r,i)=>i!==room&&!/(stair|steps)/i.test(r.n))
   if(from.selectedIndex<0)from.selectedIndex=0
   const other=P.rooms.findIndex((r,i)=>i!==room&&i!==from.selectedIndex&&!/(stair|steps)/i.test(r.n))
   alt.selectedIndex=other>=0?other:0
  }
  function scrub(){
   for(const {marker,line,cost,points} of tracks){
    let left=cost*Number(slider.value)/100
    for(let i=1;i<points.length;i++){
     const a=points[i-1],b=points[i],d=distance(a,b)
     if(left<=d||i===points.length-1){
      marker.position.lerpVectors(a,b,d?Math.min(1,left/d):0)
      marker.position.y+=.12
      break
     }
     left-=d
    }
   }
   workDirty=true
  }
  function compare(){
   clear()
   if(!P.rooms.length)return
   window.volumFloors.isolate()
   view('top')
   const stepFree=panel.querySelector('[data-person]').value==='resident'
   const destinations=[+panel.querySelector('[data-room]').value,+alt.value]
   overlay=new T.Group()
   scene.add(overlay)
   const stats=destinations.map((dest,i)=>{
    const name=P.rooms[dest].n
    const result=route(+from.value,dest,stepFree)
    const prefix=(i?'Amber':'Blue')+' · '+name+' · '
    if(result.error)return prefix+result.error
    const color=i?0xb5671f:0x265dad
    const points=result.points.map(p=>new T.Vector3(p.x,.085+i*.02,p.z))
    const line=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,depthTest:false}))
    line.renderOrder=10
    const marker=new T.Mesh(new T.SphereGeometry(.15,16,10),new T.MeshBasicMaterial({color,depthTest:false}))
    marker.renderOrder=12
    overlay.add(line,marker)
    tracks.push({points,line,marker,cost:result.cost,color:i?'Amber':'Blue',rooms:result.points.map(p=>p.i).filter((v,j,a)=>!j||a[j-1]!==v)})
    return prefix+result.cost.toFixed(1)+' m'
   })
   describe()
   message.textContent=stats.join(' / ')
   slider.disabled=get('[data-play]').disabled=!tracks.length
   slider.value=0;scrub()
  }
  get('[data-compare]').onclick=compare
  slider.oninput=()=>{clearInterval(timer);scrub()}
  from.onchange=alt.onchange=clear
  get('[data-play]').onclick=()=>{
   clearInterval(timer);slider.value=0;scrub()
   timer=setInterval(()=>{
    slider.value=+slider.value+1;scrub()
    if(+slider.value===100)clearInterval(timer)
   },55)
  }
  ui.ontoggle=()=>{if(!ui.open)clear()}
  return {reset,clear,readings(data){conditions=data;describe()}}
 }
})()
