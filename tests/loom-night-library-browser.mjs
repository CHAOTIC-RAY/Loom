import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39597, debug=39598;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-night-library-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[]),'--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync',
 '--remote-debugging-port='+debug,'--user-data-dir='+profile,'about:blank'
],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn){
 let problem;
 for(let i=0;i<100;i++){
  try{const result=await fn();if(result)return result}catch(e){problem=e}
  await delay(80);
 }
 throw Error('Timed out: '+fn.toString(),{cause:problem});
}
let ws,seq=0;
const replies=new Map();
async function cdp(method,params={}){
 const id=++seq;
 return new Promise((resolve,reject)=>{replies.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
}
async function js(expression){
 const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,userGesture:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const metrics=(width,height,mobile=false)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+'||b.getAttribute("aria-label")==='+JSON.stringify(text)+').click()');
const exists=selector=>js('!!document.querySelector('+JSON.stringify(selector)+')');
const layer=id=>'[data-sound='+id+']';
const status=()=>js('document.querySelector(".night-sounds-status")?.textContent');
async function photo(){
 const dir=process.env.SCREENSHOTS;if(!dir)return;
 await mkdir(dir,{recursive:true});
 await js('document.fonts.ready.then(()=>true)');
 const snap=await cdp('Page.captureScreenshot',{format:'png'});
 await writeFile(join(dir,'Loom - Night Sounds.png'),Buffer.from(snap.data,'base64'));
}

try{
 await wait(async()=> (await fetch(base)).ok);
 const target=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');await metrics(393,791,true);
 await cdp('Page.navigate',{url:base});
 await wait(()=>exists('#main[data-page=Setup]'));await button('Skip setup');await wait(()=>exists('#main[data-page=Today]'));
 await click('[data-tab=Tools]');await click('[data-tool=night]');await wait(()=>exists('#sheet .loom-night-sounds'));
 assert.deepEqual(await js('Array.from(document.querySelectorAll("[data-sound-group]"),e=>e.dataset.soundGroup)'),['rain','outside','steady','music']);
 assert.equal(await js('document.querySelectorAll(".night-sounds-layer").length'),11);
 assert.equal(await js('document.querySelectorAll(".night-sounds-layer[data-selected=true]").length'),2);
 await js('document.querySelector("[data-sound-group=outside]").scrollIntoView({block:"start"})');
 await photo();
 await js('document.querySelector("[data-sound-group=music]").scrollIntoView({block:"end"})');
 assert.equal(await js('(()=>{const p=document.querySelector(".night-sounds-mixer-bar").getBoundingClientRect(),s=document.querySelector("#sheet").getBoundingClientRect();return p.top>=s.top-1&&p.bottom<=s.bottom+1})()'),true);
 await cdp('Network.enable');
 await cdp('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 await button('Play mix');
 await wait(async()=>await status()==='Playing 2 layers');
 await click(layer('fan')+' button');
 await wait(async()=>await status()==='Playing 3 layers');
 const vol=await js('(()=>{const bar=document.querySelector("[data-sound=fan] input");bar.value="20";bar.dispatchEvent(new Event("input",{bubbles:true}));return document.querySelector("[data-sound=fan] .night-sounds-percent").textContent})()');
 assert.equal(vol,'20%');
 await js('(()=>{const select=document.querySelector(".night-sounds-timer-label select");select.value="15";select.dispatchEvent(new Event("change",{bubbles:true}))})()');
 assert.match(await js('document.querySelector(".night-sounds-countdown").textContent'),/^(15:00|14:59)$/);
 await js('window.loomBack()');await wait(()=>js('!document.querySelector("#sheet").open'));
 assert.equal(await js('document.querySelector(".loom-tools").dataset.soundPlaying'),'true');
 await click('[data-tool=night]');await wait(async()=>await status()==='Playing 3 layers');await button('Stop mix');
 assert.equal(await js('document.querySelector(".night-sounds-countdown").hidden'),true);
 await metrics(320,568,true);
 assert.equal(await js('document.querySelector("#sheet").scrollWidth<=innerWidth'),true);
 console.log('Mobile library: all four groups and 11 layers, offline playback with a new mixed layer, independent volume, timer, continued playback after closing, and sticky controls verified.');
}finally{
 ws?.close();
 const closed=new Promise(resolve=>chrome.once('exit',resolve));
 chrome.kill();server.kill();
 await Promise.race([closed,delay(1000)]);await rm(profile,{recursive:true,force:true,maxRetries:2}).catch(()=>{});
}
