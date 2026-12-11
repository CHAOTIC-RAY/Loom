import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
import {handlePartnerPhotos} from '../server/partner-photos.mjs';
const objects=new Map();
const env={LOOM_PARTNER_RATE:{limit:async()=>({success:true})},LOOM_PARTNER_SHARE:{
 idFromName:x=>x,get:key=>{
  if(!objects.has(key)){
   const db=new Map(),storage={get:k=>structuredClone(db.get(k)),put:(k,v)=>db.set(k,structuredClone(v)),
    delete:k=>db.delete(k),setAlarm:()=>{},deleteAll:()=>db.clear()};
   let queue=Promise.resolve();
   objects.set(key,new PartnerShare({storage,blockConcurrencyWhile:f=>{
    const result=queue.then(f);queue=result.catch(()=>{});return result;
   }}));
  }
  return objects.get(key);
 },
}};
const smoke=async()=>{
 const {newShare,getCode,parseCode,encryptUpdate}=await import('/partner-crypto.js');
 const {createPartnerMemoriesClient}=await import('/loom-partner-memories-client.js');
 const p=newShare(), c=parseCode(getCode(p));
 const envelope=await encryptUpdate(p,{v:2,day:'2026-12-12',cycleDay:null,stage:null,energy:null});
 const remote=await fetch('/api/partner-share',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'publish',slot:p.slot,owner:p.owner,protocol:2,...envelope})});
 const a=createPartnerMemoriesClient({getPair:()=>p}), b=createPartnerMemoriesClient({getPair:()=>c});
 await a.enable();await b.enable();const ready=(await a.status()).ready;
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=780;
 const ctx=canvas.getContext('2d'),fill=ctx.createLinearGradient(0,0,1200,780);
 fill.addColorStop(0,'#aa2740');fill.addColorStop(1,'#ea99bf');ctx.fillStyle=fill;ctx.fillRect(0,0,1200,780);
 const photo=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.82)), id=crypto.randomUUID();
 try{await a.send({id,blob:photo});}catch(e){
  const bytes=new Uint8Array(await photo.arrayBuffer()), list=[];
  for(let i=2;i<bytes.length-4;){
   const n=bytes[i+2]*256+bytes[i+3],marker=bytes[i+1];
   list.push({marker,n,head:Array.from(bytes.slice(i+4,i+4+Math.min(n-2,16)))});
   if(marker===218||marker===217||n<2)break;i+=2+n;
  }
  return {error:e.message,list,end:Array.from(bytes.slice(-8)),size:photo.size};
 }
 const [item]=await b.receive();const image=await createImageBitmap(item.blob);
 await b.ack(item.id);
 return {ready,http:remote.status,same:item.id===id&&item.blob.size>0&&photo.size>=item.blob.size,
  resolution:[image.width,image.height],pending:(await b.receive()).length};
};
let finish,fail;
const result=new Promise((r,j)=>{finish=r;fail=j;});
const server=http.createServer(async(q,s)=>{
 try{
  const url=new URL(q.url,'http://127.0.0.1:'+q.socket.localPort);
  if(url.pathname==='/'){s.writeHead(200,{'Content-Type':'text/html'});s.end('<meta charset="utf-8"><script type="module">import "/smoke.js"</script>');return;}
  if(url.pathname==='/smoke.js'){s.writeHead(200,{'Content-Type':'text/javascript'});s.end('const r=await ('+smoke.toString()+')().catch(e=>({error:e.message}));await fetch("/done",{method:"POST",body:JSON.stringify(r)});');return;}
  if(/^\/[a-z-]+\.js$/.test(url.pathname)){
   const f=new URL('../app'+url.pathname,import.meta.url);
   s.writeHead(200,{'Content-Type':'application/javascript'});s.end(await readFile(f));return;
  }
  if(!['/api/partner-photos','/api/partner-share','/done'].includes(url.pathname)){s.writeHead(404);s.end();return;}
  const data=[];for await(const chunk of q)data.push(chunk);
  if(url.pathname==='/done'){finish(JSON.parse(Buffer.concat(data)));s.end('ok');return;}
  const req=new Request(url,{method:q.method,headers:q.headers,body:Buffer.concat(data)});
  const r=await (url.pathname.endsWith('photos')?handlePartnerPhotos:handlePartnerShare)(req,env);
  s.writeHead(r.status,Object.fromEntries(r.headers.entries()));s.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){s.destroy();fail(e);}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const profile=await mkdtemp(join(tmpdir(),'loom-photo-relay-'));
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port],{stdio:'ignore',windowsHide:true});
const timer=setTimeout(()=>fail(Error('Chrome relay smoke timed out')),18000);
chrome.on('error',fail);
try{
 assert.deepEqual(await result,{ready:true,http:200,same:true,resolution:[1200,780],pending:0});
 console.log('Chrome Canvas JPEG → authenticated pair relay → other-side decryption and rendering → explicit acknowledgement verified.');
}finally{
 clearTimeout(timer);server.close();chrome.kill();
}
