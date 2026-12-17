const assert=require('node:assert/strict')
global.window=global;global.document={addEventListener(){},scrollingElement:{scrollTop:0,scrollHeight:2000,clientHeight:500,scrollTo({top}){this.scrollTop=top}}}
global.reduced=true;global.innerHeight=500;global.P={id:'one',name:'Home'};global.$=()=>({id:'v-home'})
require('../frontend/vora.js')
;(async()=>{
 assert.equal(await Vora.execute('Scroll down.'),'Scrolling.')
 assert.equal(document.scrollingElement.scrollTop,435)
 assert.match(await Vora.execute('change this'),/Which/)
 assert.match(await Vora.execute('delete project'),/Which/)
 Vora.setPlanner({plan:async()=>{throw Error()}})
 assert.match(await Vora.execute('help me'),/unavailable/)
 Vora.setPlanner({plan:async()=>[['ui.activate',true]]})
 assert.match(await Vora.execute('help me'),/specific/)
 console.log('Registry checks passed')
})()
global.snap=()=>"state";global.sel=null;global.styleMode="solid";global.walking=false;P.rooms=[]
