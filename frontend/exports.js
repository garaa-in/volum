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
