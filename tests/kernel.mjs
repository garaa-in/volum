import assert from 'node:assert/strict'
globalThis.self=globalThis
let result
globalThis.postMessage=x=>result=x
await import('../frontend/genesis/kernel.js')
const sample={op:'extrude',w:.1,h:.1,d:.01,angle:0,count:0,twist:45,edge:0,taper:.7,pitch:.065,drill:.008,position:[0,0,0],profile:{bounds:[0,0,1,1],contours:[[[0,0],[0,1],[1,1],[1,0]]]}}
async function run(parts,boolean='assembly'){
 await self.onmessage({data:{parts,boolean}})
 assert.ok(!result.error,result.error)
 return result
}
for(const op of ['extrude','sphere','cone','pyramid','cylinder','loft','sweep','torus','revolve']){
 const r=await run([{...sample,op}])
 console.log(op,r.triangles,r.meshes[0].volume)
}
assert(Math.abs((await run([{...sample,count:4}])).meshes[0].volume-.00009799)<1e-8)
for(const mode of ['union','subtract','intersect','assembly']){
 const r=await run([sample,{...sample,position:[.05,0,0]}],mode)
 if(mode==='assembly')assert.equal(r.clashes.length,1)
}
await run([{...sample,edge:.002,round:true}])
await run([{...sample,edge:.002,round:false}])
await run([{...sample,views:[{role:'top',profile:sample.profile,w:.1,h:.01}]}])
console.log('Kernel OK')