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
