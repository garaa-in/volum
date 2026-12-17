'use strict';
(()=>{
 const v=Vora,{fail,studio,memory,one,number,rule,register}=v
 const area=r=>r.area??r.w*r.d,center=r=>r.center||[r.x+r.w/2,r.z+r.d/2]
 const clean=s=>s.toLowerCase().trim().replace(/^the /,'').replace(/\s+room$/,'')
 const roomName=s=>typeof s==='string'&&/^[\p{L}\d -]{1,48}$/u.test(s)
 function room(q){
  if(!q||/^(this|here|it|room|current|selected)$/.test(clean(q))){
   const current=sel?.k==='room'?sel.i:sel?.k==='f'?roomOf(P.furniture.find(f=>f.id===sel.id)):memory().room
   if(current!=null&&P.rooms[current])return current
   if(P.rooms.length===1)return 0
   fail('Which room? '+P.rooms.slice(0,6).map(r=>r.n).join(', '))
  }
  const name=clean(q)
  if(/^room [0-9]+$/.test(name)&&P.rooms[+name.slice(5)-1])return +name.slice(5)-1
  if(name==='living'&&!P.rooms.some(r=>/^living\b/i.test(r.n))){
   const aliases=P.rooms.map((r,i)=>/^(lounge|family|livingroom|hall living)$/i.test(r.n)?i:-1).filter(i=>i>=0)
   if(aliases.length===1)return aliases[0]
   if(P.rooms.every(r=>/^Room \d+$/i.test(r.n)))fail('Which room is the living room? Say “Name room 1 living room” or choose another number.')
  }
  const matches=P.rooms.map((r,i)=>[clean(r.n),i]).filter(([n])=>n===name||n.startsWith(name+' '))
  if(matches.length!==1)fail(matches.length?'Which '+name+'? '+matches.map(([n])=>n).join(', '):'No '+name+' found. Choose '+P.rooms.map(r=>r.n).slice(0,6).join(', ')+'.')
  return matches[0][1]
 }
 function roomOf(f){return f?P.rooms.findIndex(r=>inRoom(r,f.x,f.z)):-1}
 const selected=f=>{sel={k:'f',id:f.id};memory().room=roomOf(f)}
 function focus(i){
  studio();if(walking)view('reset')
  memory().room=i;sel={k:'room',i};focusRoom(i);rp();return P.rooms[i].n+' in view.'
 }
 function openings(k){
  return P.walls.flatMap(w=>w.o.filter(o=>o.k===k).map(o=>{
   const dx=w.b[0]-w.a[0],dz=w.b[1]-w.a[1],l=Math.hypot(dx,dz)
   return {x:w.a[0]+dx*o.p/l,z:w.a[1]+dz*o.p/l}
  }))
 }
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 function nearest(f,points){
  if(!points.length)fail('No matching opening found.')
  return points.reduce((a,b)=>distance(f,a)<distance(f,b)?a:b)
 }
 const pieces=['chair','table','sofa','lamp','plant','bed','cabinet']
 const refs=/^(?:the )?(?:(?:previous |selected )?(?:chair|table|sofa|lamp|plant|bed|cabinet|object)|it|its|this|that|that object|object we just added)(?: near (?:the )?(?:door|window))?$/
 function find(ref){
  const type=pieces.find(t=>ref.split(' ').includes(t)),m=memory()
  const options=P.furniture.filter(f=>!type||f.t===type)
  const chosen=options.find(f=>f.id===sel?.id)
  if(ref.includes('near ')){
   const points=openings(ref.endsWith('door')?'d':'w')
   const rank=options.map(f=>[distance(f,nearest(f,points)),f]).sort((a,b)=>a[0]-b[0])
   if(!rank.length||rank[0][0]>2||rank[1]?.[0]-rank[0][0]<.05)fail('Select the exact item near the opening.')
   return rank[0][1]
  }
  const recent=m.recent.map(id=>options.find(f=>f.id===id)).filter(Boolean)
  if(ref.includes('previous'))return recent.find(f=>f!==chosen)||fail('No previous matching item.')
  if(ref.includes('just added'))return recent[0]||fail('No recent item here.')
  if(chosen)return chosen
  if(!type&&/^(it|this|that)/.test(ref)&&recent.length)return recent[0]
  if(type&&options.length===1)return options[0]
  fail('Select which '+(type||'object')+' to edit.')
 }
 // Safe path sampling follows the same wall and furniture checks as keyboard walking.
 async function move(target,signal){
  if(!walking)fail('Enter walkthrough first.')
  const id=P.id
  for(let i=0;i<80&&C.walk<.999;i++){
   if(signal.aborted||!walking||P.id!==id)fail('Walk cancelled.')
   await new Promise(r=>setTimeout(r,30))
  }
  if(C.walk<.999)fail('Camera still moving.')
  const from={x:G.x,z:G.z},length=distance(from,target)
  if(length<.03)return 'Already there.'
  const count=Math.ceil(length/.045)
  let last=0
  for(let n=1;n<=count;n++){
   let a=n/count
   if(!clearAt(P,mix(from.x,target.x,a),mix(from.z,target.z,a)))break
   last=a
  }
  if(!last)fail('The path is blocked.')
  G.th+=Math.atan2(Math.sin(Math.atan2(from.x-target.x,from.z-target.z)-G.th),Math.cos(Math.atan2(from.x-target.x,from.z-target.z)-G.th))
  keys.clear();inertia.x=inertia.z=0
  const start=performance.now(),ms=reduced?1:Math.max(260,length*last*570)
  let t=0
  while(t<1){
   if(signal.aborted||!walking||P.id!==id||keys.size)fail('Movement stopped.')
   t=Math.min(1,(performance.now()-start)/ms)
   const f=last*t*t*(3-2*t),x=mix(from.x,target.x,f),z=mix(from.z,target.z,f)
   if(!clearAt(P,x,z))fail('Path changed. Stopped.')
   G.x=C.x=x;G.z=C.z=z;workDirty=true
   if(t<1)await new Promise(r=>setTimeout(r,16))
  }
  return last<1?'Stopped at an obstacle.':'Moved '+r2(length)+' m.'
 }
 rule(/^(?:show|open|focus on|go to) (?:the )?(.+)$/,m=>/view|exterior|isometric|dimensions|roof|walls|labels|furniture|x.ray|wireframe|floor plan|lighting|largest|projects/.test(m[1])?null:['camera.focus',m[1]])
 register('camera.focus',roomName,q=>focus(room(q)))
 rule(/^(?:show |switch to |use |enable |return to )?(?:the )?(isometric|top|top down|top-down|exterior|perspective|x-ray|x ray|wireframe|solid|exploded|cutaway|blueprint|reset the camera|reset camera)(?: view| mode)?$/,m=>['camera.view',({'top down':'top','top-down':'top',isometric:'reset',exterior:'outside',perspective:'persp','x-ray':'xray','x ray':'xray',wireframe:'wire',exploded:'explode',blueprint:'plan','reset the camera':'reset','reset camera':'reset'})[m[1]]||m[1]])
 register('camera.view',one('reset','outside','top','persp','xray','wire','solid','explode','plan','cutaway'),k=>{
  studio();if(walking)view('reset')
  if(['reset','outside','top','persp','cutaway'].includes(k)){styleView('solid');view(k==='cutaway'?'reset':k)}
  else styleView(k)
  return k==='reset'?'Isometric view.':k+' view.'
 })
 rule(/^(show|hide|enable|disable) (?:the )?(roof|walls|furniture|dimensions|measurements|room labels|floor plan)$/,m=>['scene.layer',[({walls:'wall',dimensions:'measure',measurements:'measure','room labels':'labels',furniture:'f','floor plan':'room'})[m[2]]||m[2],/show|enable/.test(m[1])]])
 register('scene.layer',a=>Array.isArray(a)&&a.length===2&&one('roof','wall','measure','room','labels','f')(a[0])&&typeof a[1]==='boolean',([key,on])=>{
  studio();if(key==='roof'){V.roof=on;flags()}else if(layers[key]!==on)$('#layer'+key).click()
  return on?'Layer on.':'Layer hidden.'
 })
 rule(/^zoom (in|out)( slightly| a little)?$/,m=>['camera.zoom',(m[1]==='in'?-1:1)*(m[2] ? .08:.23)])
 register('camera.zoom',number(-.8,.8),n=>{studio();if(walking)fail('Exit walkthrough to zoom.');G.r=Math.max(4,Math.min(250,G.r*(1+n)));return 'Zoom adjusted.'})
 rule(/^(?:rotate|turn)(?: the house| the model)?(?: (\d+) degrees?)?(?: (clockwise|counterclockwise|left|right))?$/,m=>['camera.turn',+(m[1]||30)*(/left|counter/.test(m[2])?-1:1)])
 rule(/^look (?:to )?(?:the )?(left|right)$/,m=>['camera.turn',m[1]==='left'?-40:40])
 register('camera.turn',number(-360,360),angle=>{studio();G.th-=angle*Math.PI/180;return 'Turned '+Math.abs(angle)+' degrees.'})
 rule(/^(?:take me inside(?: the house)?|enter (?:walkthrough|the house)|start walkthrough|go inside)$/,()=>['walk.start','current'])
 rule(/^enter (?:the )?(.+)$/,m=>['walk.start',m[1]])
 register('walk.start',roomName,(name,signal)=>{
  studio()
  const i=name==='current'?(sel?.k==='room'?sel.i:memory().room??0):room(name)
  if(walking){if(name==='current')return 'Already walking.';return toward(i,signal)}
  sel={k:'room',i};walk();if(!walking)fail('No clear standing space.')
  // Enter facing an unobstructed aisle instead of the nearest furniture.
  const r=P.rooms[i]
  search:for(let j=0;j<100;j++){
   const x=j?r.x+r.w*(.05+.1*(j%10)):G.x,z=j?r.z+r.d*(.05+.1*Math.floor(j/10)):G.z
   if(!inRoom(r,x,z))continue
   for(let dir=0;dir<8;dir++){
    const th=.45+dir*Math.PI/4
    if(Array.from({length:24},(_,k)=>k*.05).every(t=>clearAt(P,x-t*Math.sin(th),z-t*Math.cos(th)))){
     Object.assign(G,{x,z,th});break search
    }
   }
  }
  memory().entry={x:G.x,z:G.z};memory().room=i;return 'Inside '+P.rooms[i].n+'.'
 })
 rule(/^(exit|leave) (the )?(walkthrough|house)$/,()=>['walk.exit',true])
 register('walk.exit',one(true),()=>{if(walkHome)resume();else if(walking)view('reset');else fail('No walkthrough active.');return 'Walkthrough ended.'})
 function toward(i,signal){const p=safePoint(P.rooms[i]);if(!p)fail('No clear path.');return move(p,signal)}
 rule(/^walk (?:towards?|to) (?:the )?(.+)$/,m=>['walk.room',m[1]])
 register('walk.room',roomName,(q,s)=>toward(room(q),s))
 rule(/^return to (?:the )?entrance$/,()=>['walk.return',true])
 register('walk.return',one(true),(_,signal)=>move(memory().entry||fail('No walk start recorded.'),signal))
 rule(/^(?:move|walk|go) (forward|backward)s?$/,m=>['walk.step',m[1]==='forward'?1:-1])
 register('walk.step',one(1,-1),(n,s)=>move({x:G.x-n*Math.sin(G.th),z:G.z-n*Math.cos(G.th)},s))

 function edges(r){const pts=r.polygon||[[r.x,r.z],[r.x+r.w,r.z],[r.x+r.w,r.z+r.d],[r.x,r.z+r.d]]
  return pts.map((a,i)=>{const b=pts[(i+1)%pts.length],x=b[0]-a[0],z=b[1]-a[1];return {a,b,x,z,L:Math.hypot(x,z)}})
 }
 function fits(f,r){
  if(!fitsPiece(f)||!inRoom(r,f.x,f.z))return false
  const [w,d]=FP[f.t].map(x=>x*(f.size||1)/2),co=Math.cos(f.r),si=Math.sin(f.r)
  for(const dx of [-w,w])for(const dz of [-d,d])if(!inRoom(r,f.x+dx*co+dz*si,f.z-dx*si+dz*co))return false
  for(const wall of P.walls){
   const dx=wall.b[0]-wall.a[0],dz=wall.b[1]-wall.a[1],l=Math.hypot(dx,dz)
   const t=clamp(((f.x-wall.a[0])*dx+(f.z-wall.a[1])*dz)/(l*l))
   const x=f.x-wall.a[0]-t*dx,z=f.z-wall.a[1]-t*dz
   if(Math.abs(x*co-z*si)<w+wall.t/2&&Math.abs(x*si+z*co)<d+wall.t/2)return false
  }
  return !walking||!hits(G.x,G.z,[f.x,f.z,w*2,d*2,f.r])
 }
 rule(/^name room (\d+) (.+)$/,m=>['scene.name',[+m[1],m[2]]])
 register('scene.name',a=>Array.isArray(a)&&Number.isInteger(a[0])&&roomName(a[1]),([n,label])=>{
  const r=P.rooms[n-1];if(!r)fail('Choose an existing room number.')
  r.n=label.replace(/\b\w/g,c=>c.toUpperCase());memory().room=n-1;sel={k:'room',i:n-1}
  return 'Room '+n+' named '+r.n+'.'
 },true)
 const paint={'light green':'#becfb3','dark grey':'#444748','dark gray':'#444748','dark wood':'#593624',beige:'#dfcfb7',...COL,gray:'#979897','light beige':'#e7dcca',walnut:'#815534','dark walnut':'#593624',wood:'#bc9169',wooden:'#bc9169',green:'#82d593',oak:'#c79d72',marble:'#e6e3dc',warm:'#ffd39b',blue:'#76acdf'}
 const pickColor=s=>Object.keys(paint).sort((a,b)=>b.length-a.length).find(k=>(' '+s+' ').includes(' '+k+' '))
 function placement(t,i,rel,ref,c){
  const r=P.rooms[i],f={t,id:crypto.randomUUID(),r:0,c:paint[c]||'#bca895',x:0,z:0,size:1}
  const check=(x,z,yaw=0)=>{Object.assign(f,{x:r2(x),z:r2(z),r:yaw});return fits(f,r)}
  if(rel==='beside'){
   const [w,d]=FP[ref.t].map(v=>v*(ref.size||1))
   for(const dir of [1,-1])for(const side of [1,-1])for(const off of [.28,.62,0]){
    if(check(ref.x+side*off,ref.z+dir*(d/2+FP[t][1]/2+.18),dir>0?Math.PI:0)||check(ref.x+dir*(w/2+FP[t][0]/2+.18),ref.z+side*off,dir*Math.PI/2))return f
   }
  }else if(rel==='wall'||rel==='window'){
   const lines=edges(r).sort((a,b)=>b.L-a.L)
   for(const {a,x,z,L} of (rel==='wall'?lines.filter(e=>e.L===lines[0].L):lines)){
    for(const u of [.5,.3,.7,.2,.8,.4,.6])for(const side of [-1,1]){
     const h=(FP[t][1]/2+.18)*side
     if(check(a[0]+x*u-z/L*h,a[1]+z*u+x/L*h,Math.atan2(-z,x)+(side<0?Math.PI:0))&&(rel==='wall'||distance(f,nearest(f,openings('w')))<1.65))return f
    }
   }
  }else{
   for(let j=0;j<=400;j++){
    const theta=j*2.4,rad=.49*Math.sqrt(j/400)
    const x=r.x+r.w*(.5+rad*Math.cos(theta)),z=r.z+r.d*(.5+rad*Math.sin(theta))
    if(check(x,z)||check(x,z,Math.PI/2))return f
   }
  }
 }
 function contextRoom(q){
  if(q)return room(q)
  if(sel?.k==='room')return sel.i
  if(sel?.k==='f')return roomOf(P.furniture.find(x=>x.id===sel.id))
  return memory().room??room('current')
 }
 rule(/^(?:add|place) (?:four|4) chairs around (?:it|the table|this table)$/,()=>['scene.seat',4])
 register('scene.seat',one(4),()=>{
  const f=find('table'),room=P.rooms[roomOf(f)]
  if(!room||P.furniture.length>196)fail('Choose a table with room for four chairs.')
  const [w,d]=FP.table.map(v=>v*(f.size||1)/2),c=Math.cos(f.r),s=Math.sin(f.r)
  for(const [x,z,r] of [[0,d+.36,Math.PI],[0,-d-.36,0],[w+.36,0,-Math.PI/2],[-w-.36,0,Math.PI/2]]){
   const chair={id:crypto.randomUUID(),t:'chair',x:r2(f.x+x*c+z*s),z:r2(f.z-x*s+z*c),r:f.r+r,size:1,c:paint.oak,finish:'oak'}
   if(!fits(chair,room))fail('Four seats need more clearance. Move the table away from walls or openings.')
   P.furniture.push(chair)
  }
  selected(f);return 'Four chairs placed around the table.'
 },true)
 rule(/^(?:make|paint|change|set) (?:the )?roof(?: colour| color)?(?: to)? (.+)$/,m=>['scene.roof',m[1]])
 register('scene.roof',k=>Object.hasOwn(paint,k),k=>{P.roofColor=paint[k];V.roof=true;flags();return 'Roof painted '+k+'.'},true)
 rule(/^add (?:a |an |one |two |2 )?(?:(wooden|walnut|oak) )?(chair|sofa|table|lamp|cabinet|bed|plant)s?(?: (?:in (?:the )?(.+)|(next to it|beside it|against the longest wall|near the window)))?$/,m=>['scene.add',[m[2],m[1]||'',m[3]||'',m[4]?.includes('wall')?'wall':m[4]?.includes('window')?'window':m[4]?'beside':'free',/^add (two|2) /.test(m[0])?2:1]])
 register('scene.add',a=>Array.isArray(a)&&a.length===5&&pieces.includes(a[0])&&one('','wooden','walnut','oak')(a[1])&&(a[2]===''||roomName(a[2]))&&one('free','beside','wall','window')(a[3])&&one(1,2)(a[4]),([t,c,q,rel,count])=>{
  const ref=rel==='beside'?find('it'):null
  const i=ref?roomOf(ref):q||sel?.k==='room'||sel?.k==='f'||memory().room!=null?contextRoom(q):0
  if(!P.rooms[i])fail('Choose a room first.')
  for(let j=0;j<count;j++){
   const f=placement(t,i,rel,ref,c)
   if(!f||P.furniture.length>=200)fail('No clear placement in '+P.rooms[i].n+'.')
   if(c)f.finish=c
   layers.f=true;V.roof=false;flags()
   P.furniture.push(f);selected(f);memory().recent.unshift(f.id);memory().recent.length=Math.min(12,memory().recent.length)
  }
  return count===1?t+' added.':'Two '+t+'s added.'
 },true)
 rule(/^move (.+?) (slightly |a little )?(?:to the )?(left|right|forward|backward)(?: (\d+(?:\.\d+)?) (cm|m|metres?|meters?))?$/,m=>['scene.move',[m[1],m[3],m[4]?+m[4]/(m[5]==='cm'?100:1):m[2] ? .2:.5]])
 rule(/^make (.+?) (?:a little |slightly )?(smaller|larger|bigger)$/,m=>['scene.scale',[m[1],m[2]==='smaller'?.9:1.1]])
 rule(/^rotate (.+?) (?:towards? the window|(\d+) degrees?)$/,m=>['scene.rotate',[m[1],m[2]?+m[2]:'window']])
 rule(/^(?:remove|delete) (.+)$/,m=>refs.test(m[1])?['scene.remove',[m[1]]]:null)
 function edit(name,len,valid,fn){
  register('scene.'+name,a=>Array.isArray(a)&&a.length===len&&typeof a[0]==='string'&&refs.test(a[0])&&valid(...a.slice(1)),([q,...args])=>{
   const f=find(q),r=P.rooms[roomOf(f)]
   if(name==='remove'){P.furniture.splice(P.furniture.indexOf(f),1);sel=null;return f.t+' removed.'}
   const result=fn(f,...args)
   if(name!=='finish'&&(!r||!fits(f,r)))fail('That position is blocked or outside the room.')
   selected(f);return result
  },true)
 }
 edit('remove',1,()=>true)
 edit('move',3,(dir,n)=>one('left','right','forward','backward')(dir)&&number(.01,10)(n),(f,dir,n)=>{
  const axis=/left|right/.test(dir)?'x':'z'
  f[axis]=r2(f[axis]+n*(/left|forward/.test(dir)?-1:1));return 'Moved '+n+' m '+dir+'.'
 })
 edit('scale',2,number(.55,1.6),(f,k)=>{f.size=r2((f.size||1)*k);if(f.size<.55||f.size>1.6)fail('Size limit reached.');return 'Resized to '+Math.round(f.size*100)+'%.'})
 edit('rotate',2,a=>a==='window'||number(1,360)(a),(f,n)=>{
  if(n==='window'){const w=nearest(f,openings('w'));f.r=Math.atan2(w.x-f.x,w.z-f.z)}
  else f.r+=n*Math.PI/180
  return 'Rotated '+f.t+'.'
 })
 edit('finish',2,k=>Object.hasOwn(paint,k),(f,k)=>{f.c=paint[k];f.finish=k;return k+' finish applied.'})
 const pair=(a,fn)=>Array.isArray(a)&&a.length===2&&fn(a[0])&&(a[1]===''||roomName(a[1]))
 rule(/^(?:make|change|use|set|paint|apply|add|turn off|increase|decrease|darken) .+$/,(_,s)=>{
  const k=pickColor(s)
  const q=s.match(/(?:in|of) (?:the )?(.+)$/)?.[1]||s.replace(' the ',' ').match(/^(?:make|change|turn off|paint) (.+?) (?:walls?|flooring|lights?|lighting)/)?.[1]||''
  if(/glass/.test(s)&&/dark/.test(s))return ['scene.glass',true]
  if(!s.includes('wall')&&/\b(?:lights?|lighting|warm|warmer|glow|led|brightness)\b/.test(s)&&!s.includes('light beige')){
   const effect=s.includes('brightness')?(s.startsWith('decrease')?'dim':'bright'):s.includes('off')?'off':s.includes('evening')?'evening':k||'warm'
   return ['scene.light',[effect,q]]
  }
  const floor=Object.keys(FLOORS).find(x=>s.split(' ').includes(x))||(/wood/.test(s)?'oak':null)
  if(floor&&(/floor/.test(s)||s.startsWith('use ')))return ['scene.floor',[floor,q]]
  if(!k)return
  const ref=s.replace(/^(?:make|change|paint|set) /,'').replace(/ (?:material |colour |color )?(?:to )?(?:dark )?[\w ]+$/,x=>x)
  const who=ref.slice(0,ref.lastIndexOf(k)).trim().replace(/ to$/,'').replace(/ (material|colour|color)$/,'')
  if(refs.test(who))return ['scene.finish',[who,k]]
  if(s.includes('wall'))return ['scene.wall',[k,/^walls?$/.test(q)?'':q]]
 })
 const indices=q=>q?[room(q)]:P.rooms.map((_,i)=>i)
 register('scene.floor',a=>pair(a,k=>Object.hasOwn(FLOORS,k)),([k,q])=>{
  const list=q?indices(q):memory().room!=null?[contextRoom('')]:indices('')
  for(const i of list)P.rooms[i].f=k
  return k+' floor applied.'
 },true)
 register('scene.wall',a=>pair(a,k=>Object.hasOwn(paint,k)),([k,q])=>{
  const r=q?P.rooms[room(q)]:null
  let count=0
  for(const w of P.walls){
   if(!r||edges(r).some(({a,b})=>{const x=w.b[0]-w.a[0],z=w.b[1]-w.a[1],l=Math.hypot(x,z)
    const t=[a,b].map(p=>((p[0]-w.a[0])*x+(p[1]-w.a[1])*z)/l)
    return [a,b].every(p=>Math.abs((p[0]-w.a[0])*z-(p[1]-w.a[1])*x)<.02*l)&&Math.min(...t)<l-.01&&Math.max(...t)>.01
   })){w.c=paint[k];count++}
  }
  if(!count)fail('No matching walls.')
  return count+' wall segments painted.'
 },true)
 register('scene.glass',one(true),()=>{if(!P.walls.some(w=>w.glass||w.o.some(o=>o.k==='w')))fail('No glass found.');P.glassTint=Math.min(.85,(P.glassTint||.35)+.12);return 'Glass darkened.'},true)
 register('scene.light',a=>pair(a,k=>one('bright','dim','evening','off')(k)||Object.hasOwn(paint,k)),([k,q])=>{
  if(['bright','dim'].includes(k)){P.light=Math.max(.3,Math.min(1.6,r2((P.light||1)+(k==='bright'?.15:-.15))));return 'Brightness '+Math.round(P.light*100)+'%.'}
  const list=q?indices(q):memory().room!=null?[contextRoom('')]:indices('')
  for(const i of list)P.rooms[i].accent=k==='off'?null:k==='evening'?'#edaa67':paint[k]
  if(k==='evening')P.light=.6
  return k==='off'?'Accent lighting off.':'Added '+k+' lighting.'
 },true)
 rule(/^(?:what is |what's )?(?:the )?area of (?:the )?(.+)$/,m=>['query.area',m[1]])
 register('query.area',roomName,q=>r2(area(P.rooms[room(q)]))+' square metres in the plan.')
 rule(/^(?:which room is (?:the )?largest|largest room|how many bedrooms(?: are there)?|how much flooring(?: is required)?|what is the height of this wall|can another sofa fit here)$/,m=>['query.info',/largest/.test(m[0])?'large':m[0].includes('bedroom')?'beds':m[0].includes('flooring')?'floor':m[0].includes('wall')?'height':'fits'])
 register('query.info',one('large','beds','floor','height','fits'),k=>{
  if(k==='floor')return r2(P.rooms.reduce((a,r)=>a+area(r),0))+' m² in the plan before waste.'
  if(k==='beds')return P.rooms.filter(r=>/bedroom|bed room|primary|guest/i.test(r.n)).length+' bedroom labels, including guest and primary.'
  if(k==='height')return sel?.k==='wall'?P.walls[sel.i].h+' metres.':fail('Select a wall first.')
  if(k==='fits')return placement('sofa',contextRoom(''),'free')?'I found space for a two-metre sofa.':'No clear spot found in my estimate.'
  const r=P.rooms.reduce((a,b)=>area(a)>area(b)?a:b);return r.n+', '+r2(area(r))+' square metres.'
 })
 // Keep light geometry and finishes attached to the editable project, never the homepage.
 const oldBuild=build
 function finishScene(){
  if(P.roofColor)roof.material.color.set(P.roofColor)
  let budget=3
  for(const obj of root.children){
   const {k,i,id}=obj.userData
   if(k==='room'){
    const r=P.rooms[i],accent=r.accent
    if(!/^#[a-f0-9]{6}$/i.test(accent||''))continue
    const group=new T.Group();group.rotation.x=Math.PI/2
    group.position.set(-obj.position.x,obj.position.z,-.01);obj.add(group)
    const y=(P.ceiling||P.walls[0].h)-.12
    const mat=new T.MeshStandardMaterial({color:accent,emissive:accent,emissiveIntensity:1.2})
    for(const {a,b,x,z,L} of edges(r)){
     const strip=new T.Mesh(new T.BoxGeometry(L,.045,.045),mat)
     const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2
     const side=inRoom(r,mx-z/L*.04,mz+x/L*.04)?1:-1
     const inset=side*(.06+(P.walls[0]?.t||.2)*.5)
     strip.position.set(mx-z/L*inset,y,mz+x/L*inset);strip.rotation.y=-Math.atan2(z,x)
     group.add(strip)
    }
    if(budget-->0){
     const lamp=new T.PointLight(accent,1.15,Math.min(9,Math.max(r.w,r.d)),1.3)
     lamp.position.set(center(r)[0],y-.4,center(r)[1]);group.add(lamp)
    }
   }
   if(k==='wall'&&P.glassTint)for(const child of obj.children)if(child.material.color.getHex()===0x8fa3b5){
    child.material.color.set('#425461');child.material.opacity=P.glassTint;child.material.userData.initial=P.glassTint
   }
   if(k==='f'){
    const f=P.furniture.find(x=>x.id===id)
    if(!f?.finish)continue
    const cache=new Set()
    obj.traverse(o=>{
     const mat=o.material
     if(!mat||cache.has(mat)||!mat.color?.equals(new T.Color(f.c)))return
     cache.add(mat);mat.roughness=f.finish==='marble'?.21:.64
     if(['dark wood','wood','wooden','walnut','oak','dark walnut'].includes(f.finish)){
      const grain=document.createElement('canvas');grain.width=256;grain.height=128
      const g=grain.getContext('2d');g.fillStyle='white';g.fillRect(0,0,256,128)
      for(let j=0;j<128;j++){g.fillStyle='rgba(75,42,17,'+(.1+.08*Math.sin(j*7.1))+')';g.fillRect(0,j,256,1)}
      mat.map=new T.CanvasTexture(grain);mat.map.userData={local:true}
     }
    })
   }
  }
 }
 build=function(){oldBuild();finishScene()}
 finishScene()
 v.render=old=>{
  const oldBrightness=amb.intensity
  build()
  for(const f of P.furniture){
   const obj=root.children.find(m=>m.userData.k==='f'&&m.userData.id===f.id)
   if(!obj||!obj.children.length||Math.hypot(obj.position.x-f.x,obj.position.z-f.z)>.001)fail('Furniture could not be verified in the model.')
  }
  if(P.roofColor&&roof.material.color.getHexString()!==P.roofColor.slice(1))fail('Roof finish unavailable.')
  if(!reduced){
   for(const m of root.children){
    if(m.userData.k==='room'&&P.rooms[m.userData.i]?.accent!==old.rooms[m.userData.i]?.accent){
     m.traverse(node=>{if(node.isPointLight)gsap.from(node,{intensity:0,duration:.45,onUpdate:()=>workDirty=true})})
    }
   }
   const to=amb.intensity
   gsap.fromTo(amb,{intensity:oldBrightness},{intensity:to,duration:.35,overwrite:true,onUpdate:()=>workDirty=true})
   if(sel?.k==='f'){
    const f=P.furniture.find(i=>i.id===sel.id),prev=old.furniture.find(i=>i.id===sel.id)
    if(f&&prev)tint(f.c,prev.c)
   }
  }
 }
})();

