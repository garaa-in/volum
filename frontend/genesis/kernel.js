// One worker per reconstruction bounds native memory and lets the UI cancel expensive CSG.
import load from './manifold.js'
let Section,M
const ready=load().then(api=>{api.setup();Section=api.CrossSection;M=api.Manifold})
function check(test,message){if(!test)throw Error(message)}
const mm=x=>x*1000
const mul=(p,k)=>p.map(v=>v*k)
const loops=(part,w,h)=>{
 const [x,y,X,Y]=part.bounds
 return part.contours.map(path=>path.map(([a,b])=>[w*((a-x)/(X-x)-.5),h*((b-y)/(Y-y)-.5)]))
}
function section(paths){
 for(const p of paths)if(p.reduce((a,[x,y],i)=>{const q=p[(i+1)%p.length];return a+x*q[1]-y*q[0]},0)<0)p.reverse()
 let s=new Section([paths[0]])
 for(const hole of paths.slice(1))s=s.subtract(new Section([hole]))
 check(s.area()>1e-7,'No area remains. Check holes and contours.')
 return s
}
function valid(s){
 check(s.status()==='NoError'&&!s.isEmpty()&&s.volume()>1e-9,'No valid volume. Check your profiles, dimensions and Boolean operation.')
 check(s.numTri()<=80000,'Mesh too detailed. Simplify the drawing.')
 return s
}
function build(part){
 const {op,profile}=part
 const [w,h,d]=[part.w,part.h,part.d].map(mm)
 check([w,h,d].every(x=>Number.isFinite(x)&&x>=.01&&x<=100000),'Confirm all dimensions between 0.01 mm and 100 m.')
 check([...part.position,part.angle,part.taper,part.edge,part.drill,part.pitch,part.twist].every(Number.isFinite),'Invalid component values.')
 check(part.position.every(x=>Math.abs(x)<=100)&&Math.abs(part.angle)<=36000,'Check the component position and rotation.')
 check([part.drill,part.pitch,part.edge].every(x=>x>=0&&x<=100)&&Number.isInteger(part.count),'Check machining values.')
 check(!part.edge||!['sphere','cylinder','cone','torus'].includes(op),'Corner treatment needs a profile-based operation.')
 const paths=loops(profile,w,h)
 let s=section(paths),body
 if(part.edge>0){
  const r=mm(part.edge)
  check(r<Math.min(w,h)/2,'Corner size exceeds profile.')
  s=s.offset(-r,'Miter').offset(r,part.round?'Round':'Bevel',2,32)
 }
 switch(op){
 case 'sphere':body=M.sphere(w/2,64);break
 case 'cone':case 'cylinder':body=M.cylinder(d,w/2,op==='cone'?0:w/2,96,true);break
 case 'torus':{
  const r=d/2
  check(d<w/2,'Tube diameter must be below half the outer diameter.')
  body=Section.circle(r,48).translate([w/2-r,0]).revolve(80);break
 }
 case 'revolve':body=s.translate([w/2,0]).revolve(80).rotate([-90,0,0]);break
 case 'pyramid':body=s.extrude(d,0,0,0,true);break
 case 'loft':case 'sweep':{
  check(part.taper>=.04&&part.taper<=6&&Math.abs(part.twist)<=360,'Check taper or twist.')
  body=s.extrude(d,op==='sweep'?20:1,op==='sweep'?part.twist:0,part.taper,true);break
 }
 default:body=s.extrude(d,0,0,1,true)
 }
 if(part.count){
  const r=mm(part.drill)/2,ring=part.count===1?0:mm(part.pitch)/2
  check(r>0&&Number.isInteger(part.count)&&part.count<=24&&part.count>0&&ring+r<Math.min(w,h)/2,'Check hole diameter and pitch circle.')
  check(part.count===1||ring*Math.sin(Math.PI/part.count)>r,'Drilled holes would overlap.')
  const drill=M.cylinder(Math.max(w,h,d)*4,r,r,48,true)
  for(let i=0;i<part.count;i++){
   const t=i*Math.PI*2/part.count
   const cut=drill.translate([ring*Math.cos(t),ring*Math.sin(t),0])
   check(body.intersect(cut).volume()>1e-8,'Hole misses the solid or is already present.')
   body=body.subtract(cut)
  }
 }
 if(part.views?.length){
  for(const view of part.views){
   const a=mm(view.w),b=mm(view.h),top=view.role==='top'||view.role==='bottom'
   const expected=top?[w,d]:[d,h]
   check(Math.abs(a-expected[0])<Math.max(.001,.01*expected[0])&&Math.abs(b-expected[1])<Math.max(.001,.01*expected[1]),'Contradictory dimensions between front and '+view.role+' views. Check the scales.')
   const v=section(loops(view.profile,...expected)).extrude((top?h:w)*1.01,0,0,1,true)
   body=body.intersect(v.rotate(top?[-90,0,0]:[0,view.role==='left'?90:-90,0]))
  }
 }
 valid(body)
 const flat=body.project().simplify(.001)
 const shared=s.intersect(flat).area()
 const score=shared/(s.area()+flat.area()-shared)
 return {body:body.rotate([0,0,part.angle]).translate(part.position.map(mm)),score}
}
function reconstruct(job){
 check(job.parts.length>0&&job.parts.length<=32,'Select 1–32 components.')
 const built=job.parts.map(build),all=built.map(p=>p.body)
 let bodies=all
 if(job.boolean!=='assembly'){
  const combined=all.slice(1).reduce((a,b)=>job.boolean==='union'?a.add(b):job.boolean==='subtract'?a.subtract(b):a.intersect(b),all[0])
  bodies=[valid(combined)]
 }
 let triangles=0,clashes=[]
 const meshes=bodies.map((s,i)=>{
  valid(s)
  const box=s.boundingBox()
  for(let j=0;j<i;j++){
   const other=bodies[j].boundingBox()
   if(box.min.every((n,k)=>n<other.max[k]&&box.max[k]>other.min[k])&&s.intersect(bodies[j]).volume()>1e-6)clashes.push([j+1,i+1])
  }
  const mesh=s.getMesh(),points=mesh.vertProperties,faces=mesh.triVerts
  triangles+=faces.length/3
  check(triangles<=120000&&points.every(Number.isFinite),'Too many triangles or invalid position.')
  return {points:Float32Array.from(points,x=>x/1000),faces:Uint32Array.from(faces),volume:s.volume()/1e9}
 })
 const total=M.union(bodies),box=total.boundingBox()
 const projections=[[0,0,0],[-90,0,0],[0,-90,0],[0,-45,0]].map((rot,i)=>{
  const m=total.rotate(rot)
  return (i===3?m.rotate([35.264,0,0]):m).project().simplify(.001).toPolygons()
 })
 return {meshes,clashes,triangles,projections,scores:built.map(x=>x.score),bounds:[box.min,box.max].map(v=>mul(v,.001))}
}
self.onmessage=async({data})=>{
 try{
  await ready
  const result=reconstruct(data)
  self.postMessage(result,result.meshes.flatMap(m=>[m.points.buffer,m.faces.buffer]))
 }catch(e){self.postMessage({error:e.message||'Solid operation failed. Simplify or correct the profile.'})}
}