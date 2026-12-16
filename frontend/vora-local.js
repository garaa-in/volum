// Up to ten seconds of PCM. No file storage. Used only with an explicit local selection.
Vora.capture=async(lang,final,error,waiting)=>{
 const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
 let ctx,node,ended=false,timer
 const release=()=>{stream.getTracks().forEach(t=>t.stop());node?.disconnect();ctx?.close();clearTimeout(timer)}
 try{
  ctx=new AudioContext({sampleRate:16000})
  const mic=ctx.createMediaStreamSource(stream),data=new Int16Array(160000),ctl=new AbortController()
  let n=0,last=0
  function abort(){ended=true;ctl.abort();release()}
  async function stop(){
   if(ended)return
   ended=true;release()
   if(!last||n<4800)return error()
   waiting()
   try{
    const res=await fetch('/api/voice/'+(lang==='hi-IN'?'hi':'en'),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:data.subarray(0,n),signal:ctl.signal})
    if(!res.ok)throw Error()
    final((await res.json()).text)
   }catch(e){if(!ctl.signal.aborted)error()}
  }
  node=ctx.createScriptProcessor(2048,1,1)
  node.onaudioprocess=e=>{
   if(ended)return
   let sum=0
   for(const x of e.inputBuffer.getChannelData(0)){
    if(n===data.length)break
    sum+=x*x;data[n++]=Math.min(1,Math.max(-1,x))*32767
   }
   if(sum/2048>.00015)last=n
   if(n===data.length||last&&n-last>16000)stop()
  }
  mic.connect(node);node.connect(ctx.destination);await ctx.resume()
  timer=setTimeout(stop,10500);return {stop,abort}
 }catch(e){release();throw e}
}
