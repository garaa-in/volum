"""Repeatable construction scrub in Chrome. Frame timings include browser scheduling."""
import os, json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1360,'height':800})
    p.on('pageerror',lambda e:print(str(e)[:160]))
    p.add_init_script("sessionStorage.setItem('volum.light','1')")
    p.goto(os.getenv('VOLUM_TEST_URL','http://127.0.0.1:8916'),timeout=100000)
    p.wait_for_timeout(1100)
    print(p.evaluate("""async()=>{
      const next=()=>new Promise(r=>requestAnimationFrame(r))
      const stats={gpu:vr.getContext().getParameter(vr.getContext().RENDERER)}
      exploring=true
      for(const end of [.4,.66,.83]){
        const samples=[]
        let t=await next()
        for(let i=0;i<22;i++){
          update(end-.035+i*.002)
          const now=await next()
          if(i>4)samples.push(now-t)
          t=now
        }
        stats[end]=[Math.round(samples.sort((a,b)=>a-b)[8]),vr.info.render.calls,vr.domElement.width,vr.info.memory.geometries]
      }
      return stats
    }"""),flush=True)
    b.close()
