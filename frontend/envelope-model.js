'use strict';
;(()=>{
 // Page pixels become X and Z in metres. The opening of a detected U faces -Z.
 function layout(s,p){
  const [a,b,w,h]=s.rect,k=s.turn%2,W=k?h:w,H=k?w:h
  const u=s.kind==='open court'
  const [l,r,y]=s.court||[0,W,H]
  const ratio=p.courtWidth/(r-l),left=u?(p.width-p.courtWidth)*l/(l+W-r):0,right=u?left+p.courtWidth:p.width
  const front=p.depth/2,inner=u?p.courtDepth-front:-front
  function transform(x,z){
   const X=(u?x<l?x*left/l:x>r?right+(x-r)*(p.width-right)/(W-r):left+(x-l)*ratio:x/W*p.width)-p.width/2
   const length=x<(l+r)/2?p.left:p.right
   return [X,z<=y?front-z/y*(front-inner):inner-(z-y)/(H-y)*p.courtDepth*length/100]
  }
  const points=s.outline.map(([x,z])=>{
   x-=a;z-=b
   return transform(...[[x,z],[z,w-x],[w-x,h-z],[h-z,x]][s.turn])
  })
  const L=left-p.width/2,R=right-p.width/2
  const cutLeft=L+(R-L)*.08,cutRight=R-(R-L)*.08
  const towers=(s.cores||[]).map(([x,z,rad])=>{
   const [cx,cz]=transform(x,z)
   const radius=rad*Math.min(p.width/W,p.depth/H)*p.radius/100
   return [cx,p.inward?inner:cz,radius]
  })
  const top=p.height/p.levels
  return {u,points,towers,cutLeft,cutRight,L,R,inner,front,top}
 }
 // Clip a continuous slab to a vertical strip, keeping the space above a setback empty.
 function clip(loop,x,side){
  const out=[]
  for(let i=0;i<loop.length;i++){
   const a=loop[i],b=loop[(i+1)%loop.length]
   const A=(a[0]-x)*side>=0,B=(b[0]-x)*side>=0
   if(A)out.push(a)
   if(A!==B)out.push([x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])])
  }
  return out
 }
 const area=pts=>pts.reduce((v,[x,z],i)=>{const b=pts[(i+1)%pts.length];return v+x*b[1]-z*b[0]},0)/2
 function assemble(s,p){
  const {u,points,towers,cutLeft,cutRight,L,R,inner,front,top}=layout(s,p)
  const building=new T.Group(),stages=new Map(),parts=[],zones=[]
  building.name='Reviewed envelope'
  const solid=(color,extra={})=>new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),roughness:.78,...extra})
  const paint=solid(p.color),band=solid(p.accent),floor=solid('#c9c9c3'),stone=solid('#959691')
  const metal=solid('#434e59',{metalness:.42,roughness:.37})
  const glass=solid('#30475c',{roughness:.24,metalness:.19,transparent:true,opacity:.82})
  const copper=solid('#b7875d'),charcoal=solid('#323e43')
  const unit=new T.BoxGeometry(1,1,1),round=new T.CylinderGeometry(1,1,1,40)
  // Batched buffers share one draw call per finish, level, component and stage.
  const batch=new Map(),matrix=new T.Matrix4()
  function group(name,level,phase,illustrative=false){
   const g=new T.Group()
   g.name=name;g.userData={level,phase,illustrative}
   g.position.y=Math.max(0,level)*top
   building.add(g);parts.push(g)
   stages.set(g,{base:g.position.y,phase,level})
   return g
  }
  function box(g,m,x,y,z,w,h,d,ang=0,geo=unit){
   if(Math.min(w,h,d)<=.001)return
   const key=g.id+':'+m.id
   if(!batch.has(key))batch.set(key,{g,m,pos:[],idx:[]})
   const {pos,idx}=batch.get(key)
   const q=pos.length/3,src=geo.attributes.position.array
   matrix.makeRotationY(-ang);matrix.scale(new T.Vector3(w,h,d));matrix.setPosition(x,y,z)
   const a=matrix.elements
   for(let i=0;i<src.length;i+=3)pos.push(a[0]*src[i]+a[8]*src[i+2]+x,h*src[i+1]+y,a[2]*src[i]+a[10]*src[i+2]+z)
   for(const n of geo.index.array)idx.push(q+n)
  }
  function slab(g,pts,base,h,m){
   const shape=new T.Shape(pts.map(([x,z])=>new T.Vector2(x,-z)))
   const geo=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false})
   geo.rotateX(-Math.PI/2)
   const mesh=new T.Mesh(geo,m)
   mesh.position.y=base
   g.add(mesh)
  }
  if(u){
   zones.push(['Left wing',clip(points,cutLeft,-1),p.levels-p.leftDrop])
   zones.push(['Right wing',clip(points,cutRight,1),p.levels-p.rightDrop])
   zones.push(['Main block',clip(clip(points,cutLeft,1),cutRight,-1),p.levels-p.drop])
  }else zones.push(['Building',points,p.levels])
  const foundation=group('Illustrative footing',-1,2,true)
  slab(foundation,points,-.68,.52,stone)
  const spans=[]
  for(const [name,loop,count] of zones){
   const sign=Math.sign(area(loop))
   for(let j=0;j<loop.length;j++){
    const [x,z]=loop[j],[x2,z2]=loop[(j+1)%loop.length]
    const len=Math.hypot(x2-x,z2-z)
    if(len<.03)continue
    const angle=Math.atan2(z2-z,x2-x)
    const mid=(x+x2)/2,cz=(z+z2)/2
    let adjacent=0
    if(u&&Math.abs(x-x2)<.001){
     if(Math.abs(mid-cutLeft)<.001)adjacent=name==='Main block'?zones[0][2]:zones[2][2]
     if(Math.abs(mid-cutRight)<.001)adjacent=name==='Main block'?zones[1][2]:zones[2][2]
    }
    spans.push({name,count,x,z,len,angle,sign,adjacent,mid,cz})
   }
   for(let i=0;i<count;i++){
    const slabGroup=group(name+' · slab '+(i+1),i,4)
    slab(slabGroup,loop,-.17,.18,floor)
   }
   if(p.roof){
    const g=group(name+' · terrace',count,6)
    slab(g,loop,-.12,.2,stone)
   }
  }
  const outside=spans.filter(s=>!s.adjacent)
  const doorEdge=outside.reduce((a,b)=>b.cz+b.len*.07-Math.abs(b.mid)*.5>a.cz+a.len*.07-Math.abs(a.mid)*.5?b:a)
  let bays=0
  for(const [name,,count] of zones){
   for(let i=0;i<count;i++){
    const g=group(name+' · structure '+(i+1),i,4)
    const face=group(name+' · glazing '+(i+1),i,5)
    const frame=group(name+' · columns '+(i+1),i,3)
    const rods=group(name+' · illustrative bars '+(i+1),i,3,true)
    for(const e of spans){
     if(e.name!==name||i<e.adjacent)continue
     const {x,z,len,angle,sign,mid,cz}=e,c=Math.cos(angle),sn=Math.sin(angle)
     const run=(g,m,at,y,inset,w,h,d)=>box(g,m,x+c*at-sn*sign*inset,y,z+sn*at+c*sign*inset,w,h,d,angle)
     const wall=p.wall
     const gallery=u&&!e.adjacent&&cz<=inner+.8&&mid>L-1.5&&mid<R+1.5&&len>3
     const street=u&&!e.adjacent&&cz>front-.7&&len>3&&name==='Main block'
     const inset=street?.84:gallery?Math.min(1.8,Math.min(L+p.width/2,p.width/2-R,front-inner)*.24):wall/2
     const n=Math.max(1,Math.round(len/p.pitch)),pitch=len/n
     if((bays+=n)>5200)throw Error('Reduce the number of floors or increase bay spacing.')
     run(g,band,len*.5,.12,-.06,len+.06,.24,.32)
     if(!e.adjacent){
      run(g,paint,len*.5,top-.13,0,len+.06,.26,street?.94:.48)
      run(g,metal,len*.5,top-.30,0,len,.065,street?.9:.41)
     }
     run(g,paint,len*.5,top-.26,inset,len,.53,wall)
     if(i===count-1&&p.roof)run(g,paint,len*.5,top+.13,0,len,.39,.17)
     for(let j=0;j<n;j++){
      const loc=(j+.5)*pitch,entry=e===doorEdge&&!i&&j===Math.floor(n/2)
      const opening=Math.min(pitch*.89,entry?p.door:pitch*p.window/100*(street?1.27:1))
      if(p.columns){
       run(frame,street?band:paint,j*pitch,top/2,.12,street?.69:.36,top,street?1.04:.36)
       if(street&&i<count-1)run(frame,metal,j*pitch,top/2,-.43,.18,top,.09)
       run(rods,copper,j*pitch,top*.5,0,.08,top,.08)
      }
      if(pitch<1.45||e.adjacent||!p.window&&!entry){
       run(g,paint,loc,top*.5,inset,pitch,top,wall);continue
      }
      const sill=entry?0:top*(street?.095:.27),head=top*.82,side=(pitch-opening)/2
      for(const dir of [-1,1])run(g,paint,loc+dir*(pitch-side)/2,top*.5,inset,side,top,wall)
      run(g,paint,loc,sill/2,inset,opening,sill,wall)
      run(g,paint,loc,(head+top)/2,inset,opening,top-head,wall)
      run(face,glass,loc,(sill+head)/2,inset,opening,head-sill,.045)
      for(const offset of [-opening/2,0,opening/2])run(face,metal,loc+offset,(sill+head)/2,inset-.03,.065,head-sill,.088)
      run(face,metal,loc,head-.26,inset-.03,opening,.048,.076)
      if(!gallery&&!street)run(face,band,loc,head+.02,-.19,opening+.25,.13,.52)
      if(gallery&&i){
       for(const y of [.32,.62,1.02])run(face,metal,loc,y,.04,pitch,.052,.055)
       for(const offset of [-.25,.25])run(face,metal,loc+pitch*offset,.52,.04,.052,1,.052)
      }
     }
    }
   }
  }
  if(p.towers)for(const [j,[x,z,rad]] of towers.entries()){
   for(let i=0;i<p.levels;i++){
    const g=group('Rounded core '+(j+1),i,4)
    const ring=(m,y,r,h)=>box(g,m,x,y,z,r,h,r,0,round)
    ring(paint,top*.5,rad*.985,top)
    ring(band,top*.53,rad,top*.47)
    for(let sector=0;sector<10;sector++){
     const angle=sector*Math.PI/5
     const cx=x+Math.cos(angle)*rad,cz=z+Math.sin(angle)*rad
     box(g,paint,cx,top*.5,cz,.24,top,rad*.30,angle)
     if(sector%2===0)box(g,glass,x+Math.cos(angle+.314)*rad,top*.53,z+Math.sin(angle+.314)*rad,.07,top*.35,rad*.32,angle+.314)
    }
    if(p.roof&&i===p.levels-1){
     ring(paint,top+.46,rad*1.025,.94)
     ring(stone,top+.98,rad*.93,.12)
     ring(metal,top+.99,rad*.36,.18)
    }
   }
  }
  let entrance=[doorEdge.mid,doorEdge.cz]
  if(p.canopy){
   const e=doorEdge,ang=e.angle
   const w=Math.min(20,e.len*.9),depth=Math.min(5,p.depth*.14)
   const g=group('Entrance canopy',0,6)
   const nx=e.sign*Math.sin(ang),nz=-e.sign*Math.cos(ang)
   const height=top*.9
   for(const dir of [-1,1])box(g,metal,e.mid+dir*w*.41*Math.cos(ang)+nx*depth*.72,height/2,e.cz+dir*w*.41*Math.sin(ang)+nz*depth*.72,.24,height,.24,0,round)
   for(let i=0;i<12;i++){
    const u=(i/11-.5)*w*.98
    box(g,metal,e.mid+nx*depth*.5+Math.cos(ang)*u,height-.23,e.cz+nz*depth*.5+Math.sin(ang)*u,.16,.25,depth,ang)
   }
   box(g,paint,e.mid+nx*depth*.5,height,e.cz+nz*depth*.5,w,.32,depth,ang)
   box(g,band,e.mid+nx*depth*.5,height+.17,e.cz+nz*depth*.5,w+.15,.15,depth+.15,ang)
  }
  // Terrace equipment is an editable illustration. Only add rows wholly inside a wing.
  if(p.roof&&p.solar&&u){
   for(const [name,loop,count] of zones.slice(0,2)){
    const g=group(name+' · solar array',count,6)
    const [lo,hi]=name==='Left wing'?[-p.width/2,L]:[R,p.width/2]
    const xmin=lo+(hi-lo)*.24,xmax=hi-(hi-lo)*.24
    const inside=(x,z)=>{
     let hit=false
     for(let i=0,j=loop.length-1;i<loop.length;j=i++){
      const [a,b]=loop[i],[c,d]=loop[j]
      if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
     }
     return hit
    }
    for(let z=Math.min(...loop.map(v=>v[1]))+4;z<front-4;z+=4.4){
     if(![xmin,xmax].every(x=>[z-1.6,z+1.6].every(y=>inside(x,y))))continue
     if(towers.some(([a,b,r])=>Math.abs(z-b)<r+2&&a>xmin-r&&a<xmax+r))continue
     const n=Math.max(1,Math.round((xmax-xmin)/2)),pitch=(xmax-xmin)/n
     box(g,metal,(xmin+xmax)/2,.16,z,xmax-xmin,.14,3.18)
     for(let j=0;j<n;j++)box(g,glass,xmin+pitch*(j+.5),.29,z,pitch-.09,.16,3)
    }
   }
  }
  for(const {g,m,pos,idx} of batch.values()){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   geo.setIndex(idx);geo.computeVertexNormals()
   g.add(new T.Mesh(geo,m))
  }
  unit.dispose();round.dispose()
  for(const g of parts)for(const m of g.children){m.castShadow=!m.material.transparent;m.receiveShadow=true}
  building.userData={units:'metres',sourcePage:s.page,scope:'Exterior interpretation. Illustrative facade, materials and structure.'}
  return {building,parts,stages,points,top,entrance,zones,inner,L,R,
   cores:p.towers?towers:[],clearance:u?1.85+p.wall/2:p.wall+.24}
 }
 window.EnvelopeModel={layout,assemble}
})()
