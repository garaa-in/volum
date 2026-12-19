'use strict';
(()=>{
 const button=(id,label,fn)=>{
  const b=document.createElement('button');b.id=id;b.textContent=label
  b.onclick=()=>{window.endBuild?.();try{fn()}catch(e){toast('Could not export this model.')}}
  $('#tb').append(b)
 }
 $('#bObj').title='Export OBJ'
 button('savePreview','PNG',()=>{
  renderer.render(scene,camera)
  renderer.domElement.toBlob(blob=>blob?dl(P.name+'.png',blob,'image/png'):toast('Preview unavailable.'))
 })
 button('savePreview8k','PNG 8K',()=>{
  const width=7680,height=4320
  const gl=renderer.getContext(),limits=gl.getParameter(gl.MAX_VIEWPORT_DIMS)
  if(limits[0]<width||limits[1]<height||gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)<width){
   return toast('8K capture is unavailable on this device. Try PNG.')
  }
  if(gl.isContextLost())return toast('Graphics interrupted. Wait for recovery and retry.')
  const name=P.name
  const size=renderer.getSize(new T.Vector2()),ratio=renderer.getPixelRatio(),aspect=camera.aspect
  try{
   renderer.setSize(1,1,false)
   renderer.setPixelRatio(1)
   renderer.setSize(width,height,false)
   if(gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)return toast('8K buffer unavailable. Try PNG.')
   if(camera.isPerspectiveCamera){
    camera.aspect=width/height
    camera.updateProjectionMatrix()
   }
   renderer.render(scene,camera)
   renderer.domElement.toBlob(blob=>blob?dl(name+'-8K.png',blob,'image/png'):toast('8K capture failed. Try PNG.'))
  }finally{
   renderer.setSize(1,1,false)
   renderer.setPixelRatio(ratio)
   renderer.setSize(size.x,size.y,false)
   if(camera.isPerspectiveCamera){
    camera.aspect=aspect
    camera.updateProjectionMatrix()
   }
   renderer.render(scene,camera)
  }
 })
 button('saveReport','Report',()=>{
  const m=AE.calc()
  const report=['VØLUM · '+P.name,'Concept model · measurements require confirmation.','',
    'Source · '+P.src,'Floor area · '+r2(m.floor)+' m²','Wall length · '+r2(m.len)+' m',
    'Scale · '+(P.pixelsPerMetre?P.pixelsPerMetre+' preview px/m':'legacy or sample geometry'),'',
    ...P.rooms.map(r=>r.n+' · '+r2(r.area??r.w*r.d)+' m² · '+r.f),'',
    ...P.walls.map((w,i)=>'Wall '+(i+1)+' · '+r2(Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]))+' m × '+w.h+' m · '+w.o.length+' openings'),
    '',...(P.warnings||[]),P.notes||'','Illustrative construction only. Not an engineering plan.']
  dl(P.name+'.txt',report.join('\n'),'text/plain;charset=utf-8')
 })
 button('saveGlb','GLB',()=>{
  const model=root.clone(true)
  const overlays=[]
  model.traverse(node=>{if(node.userData.presentationOnly)overlays.push(node)})
  for(const node of overlays)node.parent.remove(node)
  model.scale.setScalar(1)
  model.children.forEach((m,i)=>{
   m.visible=true
   if(m.userData.k==='room')m.position.y=.01
   else if(root.children[i]===roof)m.position.y=roof.userData.home
   else m.position.y=0
   if(m.userData.k==='wall')m.scale.y=1
  })
  model.traverse(m=>{
   if(!m.isMesh)return
   m.visible=!m.userData.contact
   const mat=m.material=m.material.clone()
   mat.opacity=mat.userData.initial??mat.opacity;mat.transparent=mat.opacity<1
   mat.wireframe=false;mat.emissive?.setHex(0)
  })
  model.updateMatrixWorld(true)
  new T.GLTFExporter().parse(model,bytes=>{
   if(!(bytes instanceof ArrayBuffer)||new DataView(bytes).getUint32(0,true)!==0x46546c67)return toast('GLB could not be produced.')
   dl(P.name+'.glb',bytes,'model/gltf-binary')
  },{binary:true,onlyVisible:true,maxTextureSize:1024})
 })
})();
