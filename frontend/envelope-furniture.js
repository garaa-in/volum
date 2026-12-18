'use strict';
;(()=>{
 // Furniture footprints in metres. Positions use the exterior model's world X/Z axes.
 const items={Cabinet:[1.2,.55,1.9],Desk:[1.5,.75,.76],Chair:[.54,.55,.93],Bookcase:[1.2,.38,2],Bench:[1.8,.55,.49],Table:[2.2,1,.76]}
 function extent(f){
  const [w,d]=items[f.type]
  return f.turn%2?[d,w]:[w,d]
 }
 function validate(list){
  if(!Array.isArray(list)||list.length>100)throw Error('Limit this project to 100 furniture items.')
  for(const f of list){
   if(!f||typeof f.type!=='string'||!Object.hasOwn(items,f.type)||
      !Number.isInteger(f.turn)||f.turn<0||f.turn>3||!Number.isInteger(f.level)||f.level<0||f.level>15||
      ![f.x,f.z].every(n=>Number.isFinite(n)&&Math.abs(n)<400)||
      typeof f.finish!=='string'||!/^#[0-9a-f]{6}$/i.test(f.finish))throw Error('Invalid furniture record.')
  }
 }
 function point(x,z,loop,margin){
  let inside=false
  for(let i=0,j=loop.length-1;i<loop.length;j=i++){
   const [a,b]=loop[i],[c,d]=loop[j],dx=c-a,dz=d-b
   if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
   const u=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
   if(Math.hypot(x-a-u*dx,z-b-u*dz)<margin)return false
  }
  return inside
 }
 function fits(model,f,list,except=-1){
  const {x,z,level}=f,[w,d]=extent(f)
  const radius=Math.hypot(w,d)/2
  if(!model.zones.some(([,poly,n])=>level<n&&point(x,z,poly,radius+.02)))return false
  if(!point(x,z,model.points,radius+model.clearance))return false
  if(model.cores.some(([cx,cz,r])=>Math.hypot(cx-x,cz-z)<r+radius+.25))return false
  return !list.some((q,i)=>{
   if(i===except||q.level!==level)return false
   const [W,D]=extent(q)
   return Math.abs(q.x-x)<(w+W)/2+.02&&Math.abs(q.z-z)<(d+D)/2+.02
  })
 }
 function suggest(model,f,list,target){
  const [w,d]=extent(f)
  const test=(x,z)=>{
   const next={...f,x:Math.round(x*100)/100,z:Math.round(z*100)/100}
   return fits(model,next,list)?next:null
  }
  for(let i=0;i<=5;i++)for(let a=-i;a<=i;a++)for(let b=-i;b<=i;b++){
   if(Math.max(Math.abs(a),Math.abs(b))!==i)continue
   const next=test(target.x+a*(w+.3),target.z+b*(d+.35))
   if(next)return next
  }
  for(const [,poly,count] of model.zones){
   if(f.level>=count)continue
   const xs=poly.map(q=>q[0]),zs=poly.map(q=>q[1])
   const lo=Math.min(...xs),hi=Math.max(...xs),near=Math.min(...zs),far=Math.max(...zs)
   for(let i=0;i<19;i++)for(let j=0;j<19;j++){
    const next=test(lo+(hi-lo)*((i+9)%19+.5)/19,near+(far-near)*((j+9)%19+.5)/19)
    if(next)return next
   }
  }
  throw Error('No clear space found. Try another level.')
 }
 function make(f,i,top){
  const g=new T.Group()
  g.name=f.type+' '+(i+1)+' · L'+f.level
  g.position.set(f.x,f.level*top,f.z);g.rotation.y=f.turn*Math.PI/2
  g.userData={furniture:i,level:f.level,phase:7}
  const [w,d,h]=items[f.type]
  const mat=(color,metalness=0)=>new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),roughness:.57,metalness})
  const wood=mat(f.finish),trim=mat('#353b39',.34),edge=mat('#594737')
  const box=(m,x,y,z,a,b,c)=>{
   const o=new T.Mesh(new T.BoxGeometry(a,b,c),m)
   o.position.set(x,y+.014,z)
   o.castShadow=o.receiveShadow=true
   g.add(o)
  }
  if(f.type==='Cabinet'||f.type==='Bookcase'){
   box(trim,0,.05,0,w-.08,.1,d-.045)
   box(edge,0,h/2+.05,-d/2+.018,w,h-.1,.036)
   for(const s of [-1,1])box(wood,s*(w/2-.021),h/2+.05,0,.042,h-.1,d)
   for(const y of [.125,h-.025])box(wood,0,y,0,w,.05,d)
   if(f.type==='Cabinet'){
    box(trim,0,h/2+.05,d/2-.05,w-.08,h-.15,.035)
    for(const s of [-1,1]){
     box(wood,s*(w/4-.008),h/2+.05,d/2-.017,w/2-.058,h-.23,.034)
     box(trim,s*.052,h*.51,d/2+.023,.022,.27,.046)
    }
   }else for(let j=1;j<5;j++)box(wood,0,.12+j*.37,0,w-.08,.035,d)
  }else{
   const seat=f.type==='Chair',height=seat?.47:h
   for(const sx of [-1,1])for(const sz of [-1,1])
    box(trim,sx*(w/2-.06),height/2-.02,sz*(d/2-.06),.048,height-.04,.048)
   box(wood,0,height-.034,0,w,.068,d)
   if(seat)box(wood,0,.69,-d/2+.028,w,.45,.056)
   if(f.type==='Desk'){
    box(wood,w*.29,.55,0,w*.32,.3,d-.08)
    for(const y of [.49,.63])box(trim,w*.29,y,d/2-.032,.16,.02,.025)
   }
  }
  return g
 }
 function sync(model,list){
  validate(list)
  if(list.some((f,i)=>!fits(model,f,list,i)))throw Error('Furniture conflicts with a wall, another item or a missing floor. Move it before applying changes.')
  for(const g of model.parts.slice()){
   if(g.userData.furniture==null)continue
   model.stages.delete(g);model.building.remove(g);model.parts.splice(model.parts.indexOf(g),1);disp(g)
  }
  list.forEach((f,i)=>{
   const g=make(f,i,model.top)
   model.building.add(g);model.parts.push(g)
   model.stages.set(g,{base:g.position.y,phase:7,level:f.level})
  })
 }
 window.FloorFurniture={items,validate,make,fits,suggest,sync}
})()
