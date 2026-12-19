'use strict';
(()=>{
 const copy=$('#copy'),stage=$('#stage'),model=$('#model')
 document.title='VØLUM — Any drawing. Any dimension.'
 $('#word small').textContent='Any drawing. Any dimension.'
 $('#eyebrow').textContent='Any drawing. Any dimension.'
 $('h1').innerHTML='<span>Everything</span> <span>begins with</span> <span><em>a line.</em></span>'
 $('#copy p').textContent='Transform technical drawings, engineering blueprints, architectural plans and sketches into intelligent, interactive 3D geometry.'
 const action=$('#copy button')
 action.dataset.v='genesis';action.innerHTML='Upload a Blueprint <i></i>'
 copy.insertAdjacentHTML('beforeend','<div id="heroLinks"><button data-v="genesis">Explore the Workspace</button><button id="heroDuplex">Try two floors</button><button id="heroAsk">Try VØRA</button></div>')
 $('#heroDuplex').onclick=()=>$('#tryDuplex').click()
 $('#heroAsk').onclick=()=>{if($('#voPanel').hidden)$('#voOrb').click()}
 action.onclick=()=>{if(!opening)$('#gFile').click()}
 const strip=document.createElement('div'),canvas=document.createElement('canvas')
 strip.id='gObjects';canvas.id='gHero';canvas.hidden=true
 stage.append(strip);model.after(canvas)
 let gl,active=0,group,drag,pose
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.02,50)
 const light=new T.DirectionalLight(0xffffff,1.45),rim=new T.DirectionalLight(0xf5f4ef,.95)
 light.position.set(3,5,6);rim.position.set(-3,2,-2)
 scene.add(new T.HemisphereLight(0xfffef6,0x999d90,.9),light,rim)
 function render(){
  if(!active||!gl||canvas.hidden)return
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  if(Math.abs(canvas.width-w*gl.getPixelRatio())>1||Math.abs(canvas.height-h*gl.getPixelRatio())>1)gl.setSize(w,h,false)
  camera.aspect=w/h;camera.position.z=4.6*Math.max(1,h/w);camera.updateProjectionMatrix()
  gl.render(scene,camera)
 }
 function choose(i){
  if(pose)pose.kill()
  active=i
  strip.querySelectorAll('button').forEach((b,n)=>b.classList.toggle('active',n===i))
  if(group){scene.remove(group);disp(group);group=null}
  canvas.hidden=!i;stage.classList.toggle('demoPart',!!i)
  if(!i)return
  if(!gl){gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true});gl.setPixelRatio(Math.min(2,devicePixelRatio));gl.outputEncoding=T.sRGBEncoding}
  group=new T.Group();scene.add(group)
  function add(geo,x=0,y=0,z=0,color=0xa3ad91){
   const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,metalness:.35,roughness:.46}))
   m.position.set(x,y,z)
   m.add(new T.LineSegments(new T.EdgesGeometry(geo,26),new T.LineBasicMaterial({color:0x404538,transparent:true,opacity:.55})))
   group.add(m);return m
  }
  const box=(x,y,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),x,y,0,c)
  if(i===1)add(new T.SphereGeometry(1,64,40))
  if(i===2||i===5){
   const shape=new T.Shape()
   for(let j=0;j<=96;j++){
    const t=j*Math.PI/48,r=i===5?1:([1,2].includes(j%4)?1.1:.94)
    shape[j?'lineTo':'moveTo'](r*Math.cos(t),r*Math.sin(t))
   }
   function hole(x,y,r){let path=new T.Path();path.absarc(x,y,r,0,Math.PI*2,true);shape.holes.push(path)}
   hole(0,0,.34)
   for(let j=0;j<8;j++)hole(.7*Math.cos(j*Math.PI/4),.7*Math.sin(j*Math.PI/4),i===5?.09:.13)
   add(new T.ExtrudeGeometry(shape,{depth:.27,bevelSize:.014,bevelThickness:.014,bevelSegments:2}),0,0,-.135)
   add(new T.TorusGeometry(.39,.047,16,64),0,0,.16,0x59604e)
  }
  if(i===3){
   for(let x of [-.54,.54])for(let z of [-.55,.55])add(new T.CylinderGeometry(.055,.035,1,16),x,-.55,z,0x393f35)
   box(0,0,1.36,.16,1.36);box(0,.52,1.36,1,.11).position.z=-.62
  }
  if(i===4){
   add(new T.CylinderGeometry(.38,.52,.23,48),-.48,-.91,0,0x48503e)
   box(-.69,-.24,.27,1.16,.34).rotation.z=.38
   box(-.1,.61,.25,1.7,.26).rotation.z=-1.17
   for(const [x,y] of [[-.49,-.74],[-.9,.29],[.7,.95]])add(new T.CylinderGeometry(.2,.2,.44,48),x,y,0,0x4b5044).rotation.x=Math.PI/2
   box(.92,.94,.34,.1,.18)
   for(const x of [.94,1.1])box(x,.77,.06,.35,.12,0x505448)
  }
  group.rotation.set(.42,-.42,-.16)
  if(!reduced){
   const obj={t:0}
   pose=gsap.to(obj,{t:1,duration:1.25,ease:'power2.out',onUpdate:()=>{
    group.rotation.y=-1.2+obj.t*.78;group.scale.z=Math.max(.015,obj.t)
    group.children.forEach(m=>m.material.wireframe=obj.t<.58);render()
   }})
  }
  render()
 }
 ;['Architecture','Sphere','Gear','Chair','Robot','Flange'].forEach((name,i)=>{
  const b=document.createElement('button');b.textContent=name;b.onclick=()=>choose(i);strip.append(b)
 })
 choose(0)
 canvas.onpointerdown=e=>{pose?.progress(1);drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{if(!drag||!group)return;group.rotation.y+=(e.clientX-drag[0])*.012;group.rotation.x+=(e.clientY-drag[1])*.012;drag=[e.clientX,e.clientY];nextPaint(render)}
 canvas.onpointercancel=canvas.onpointerup=()=>drag=null
 new ResizeObserver(render).observe(canvas)
 window.addEventListener('scroll',()=>{if(active&&scrollY>2)choose(0)},{passive:true})
 new MutationObserver(()=>{if(active&&copy.hidden)choose(0);strip.hidden=copy.hidden}).observe(copy,{attributes:true,attributeFilter:['hidden']})
})();
