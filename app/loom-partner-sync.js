// Foreground-only reads, with no credentials or shared records kept by the scheduler.
export function startPartnerForegroundSync(run,{
 canRun=()=>true,win=globalThis.window,doc=globalThis.document,now=Date.now,
 later=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id),random=Math.random,
 minMs=8000,jitterMs=2000,initialDelayMs=0
}={}){
 let timer,running=false,stopped=false,lastStart=-Infinity,next=now()+initialDelayMs,failures=0,limited=false;
 const ready=()=>!stopped&&!doc?.hidden&&win?.navigator?.onLine!==false&&canRun();
 const clear=()=>{if(timer!==undefined){cancel(timer);timer=undefined}};
 const postpone=(at)=>{
  clear();
  if(ready()&&!running)timer=later(tick,Math.max(0,at-now()));
 };
 function wake(){
  if(!ready()){clear();return}
  postpone(Math.max(next,lastStart+minMs));
 }
 function reconnect(){
  if(!limited){failures=0;next=0}
  wake();
 }
 async function tick(){
  timer=undefined;
  if(!ready()||running)return;
  lastStart=now();running=true;
  try{
   await run();
   failures=0;limited=false;
   next=lastStart+minMs+Math.floor(random()*jitterMs);
  }catch(error){
   failures++;
   limited=error?.code==='rate-limited';
   next=now()+(limited?60_000:Math.min(90_000,minMs*2**Math.min(failures,4)))+Math.floor(random()*jitterMs);
  }finally{running=false;wake()}
 }
 function stop(){
  stopped=true;clear();doc?.removeEventListener('visibilitychange',wake);
  win?.removeEventListener('focus',wake);win?.removeEventListener('online',reconnect);
  win?.removeEventListener('offline',wake);
 }
 doc?.addEventListener('visibilitychange',wake);win?.addEventListener('focus',wake);
 win?.addEventListener('online',reconnect);win?.addEventListener('offline',wake);wake();
 return {wake,stop};
}

