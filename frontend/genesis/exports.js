'use strict';
window.genesisExports=(()=>{
 const formats={stl:'STL · mm',obj:'OBJ · mm',glb:'GLB · m',gltf:'glTF · m',json:'Parameters · m',svg:'Drawing · SVG',pdf:'Drawing · PDF',png:'Drawing · PNG',dxf:'Front profile · DXF'}
 function drawing(result,pdf=false){
  const out=[],n=x=>Number(x.toFixed(3)),safe=s=>s.replace(/[^\w .+/-]/g,' ')
  function label(x,y,s,size=13){
   out.push(pdf?'BT /F1 '+size+' Tf '+x+' '+(800-y)+' Td ('+safe(s)+') Tj ET':'<text x="'+x+'" y="'+y+'" font-size="'+size+'">'+safe(s)+'</text>')
  }
  function path(points,closed=false){
   if(!points.length)return
   if(pdf)out.push(points.map(([x,y],i)=>n(x)+' '+n(800-y)+(i?' l':' m')).join(' ')+(closed?' h':'')+' S')
   else out.push('<path fill="none" stroke="#333143" d="M'+points.map(a=>a.map(n).join(' ')).join('L')+(closed?'Z':'')+'"/>')
  }
  label(35,43,'VOLUM   /   GENESIS      '+result.triangles+' triangles',19)
  label(720,42,'PROJECTED OUTLINES    /    mm    /    NOT TO SCALE')
  path([[35,65],[1165,65]])
  result.projections.forEach((contours,i)=>{
   const x=50+590*(i%2),y=103+340*Math.floor(i/2)
   label(x,y,['01  FRONT','02  TOP','03  RIGHT','04  ISOMETRIC'][i])
   const bounds=contours.flat().reduce(([a,b,c,d],[u,v])=>[Math.min(a,u),Math.min(b,v),Math.max(c,u),Math.max(d,v)],[Infinity,Infinity,-Infinity,-Infinity])
   const [a,b,c,d]=bounds,w=c-a,h=d-b,k=Math.min(418/w,210/h)
   const u=x+245-w*k/2,v=y+135+h*k/2
   for(const loop of contours)path(loop.map(([px,py])=>[u+(px-a)*k,v-(py-b)*k]),true)
   if(i===3)return
   path([[u,v+12],[u,v+22],[u+k*w,v+22],[u+k*w,v+12]])
   label(x+221,y+291,n(w)+' mm')
   path([[u+k*w+9,v],[u+k*w+18,v],[u+k*w+18,v-k*h],[u+k*w+9,v-k*h]])
   label(Math.round(u+k*w+22),y+135,n(h)+' mm')
  })
  if(!pdf)return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800" font-family="Arial" fill="#191919"><rect width="1200" height="800" fill="white"/>'+out.join('')+'</svg>'
  const stream=out.join('\n')+'\n',objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1200 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream']
  let file='%PDF-1.4\n',offsets=''
  objects.forEach((o,i)=>{offsets+=String(file.length).padStart(10,'0')+' 00000 n \n';file+=(i+1)+' 0 obj\n'+o+'\nendobj\n'})
  return file+'xref\n0 6\n0000000000 65535 f \n'+offsets+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+file.length+'\n%%EOF\n'
 }
 async function output(fmt,result,model,group){
  if(!result||!Object.hasOwn(formats,fmt))throw Error('Build a model and select a supported file format.')
  let data,type='application/octet-stream'
  if(fmt==='json'){data=JSON.stringify(model);type='application/json'}
  if(fmt==='svg'||fmt==='pdf'){data=drawing(result,fmt==='pdf');type=fmt==='pdf'?'application/pdf':'image/svg+xml'}
  if(fmt==='png'){
   const img=new Image(),c=document.createElement('canvas'),url=URL.createObjectURL(new Blob([drawing(result)],{type:'image/svg+xml'}))
   try{img.src=url;await img.decode();c.width=2400;c.height=1600;c.getContext('2d').drawImage(img,0,0,2400,1600);data=await new Promise(r=>c.toBlob(r));type='image/png'}finally{URL.revokeObjectURL(url)}
  }
  if(fmt==='dxf'){
   const lines=['0','SECTION','2','HEADER','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES']
   for(const path of result.projections[0]){
    lines.push(0,'LWPOLYLINE',100,'AcDbEntity',8,0,100,'AcDbPolyline',90,path.length,70,1)
    for(const [x,y] of path)lines.push(10,x,20,y)
   }
   data=lines.concat(0,'ENDSEC',0,'EOF','').join('\r\n')
  }
  if(fmt==='glb'||fmt==='gltf'){
   const copy=group.clone(true)
   copy.children.forEach(m=>{m.visible=true;m.position.set(0,0,0);m.remove(...m.children);m.material=m.material.clone();m.material.emissive.setHex(0);m.material.wireframe=false})
   copy.updateMatrixWorld(true)
   const raw=await new Promise((ok,fail)=>{try{new T.GLTFExporter().parse(copy,ok,{binary:fmt==='glb'})}catch(e){fail(e)}})
   if(fmt==='glb'&&(!(raw instanceof ArrayBuffer)||new DataView(raw).getUint32(0,true)!==0x46546c67))throw Error('Invalid binary GLTF.')
   data=fmt==='glb'?raw:JSON.stringify(raw)
  }
  if(fmt==='stl'||fmt==='obj'){
   const obj=[],buffer=new ArrayBuffer(84+50*result.triangles),dv=new DataView(buffer)
   dv.setUint32(80,result.triangles,true)
   let base=1,offset=84
   for(const {points,faces} of result.meshes){
    const xyz=i=>[points[i*3]*1000,points[i*3+1]*1000,points[i*3+2]*1000]
    if(fmt==='obj')for(let i=0;i<points.length/3;i++)obj.push('v '+xyz(i).join(' '))
    for(let i=0;i<faces.length;i+=3){
     const ids=Array.from(faces.slice(i,i+3))
     if(fmt==='obj'){obj.push('f '+ids.map(k=>base+k).join(' '));continue}
     const [a,b,c]=ids.map(k=>new T.Vector3(...xyz(k)))
     const normal=new T.Triangle(a,b,c).getNormal(new T.Vector3())
     for(const v of [normal,a,b,c])for(const n of v.toArray()){dv.setFloat32(offset,n,true);offset+=4}
     offset+=2
    }
    base+=points.length/3
   }
   data=fmt==='obj'?obj.join('\n'):buffer
  }
  if(!data)throw Error('No model data available.')
  dl('volum-genesis.'+fmt,data,type)
  return fmt.toUpperCase()+' download requested.'
 }
 return {formats,output,drawing}
})()