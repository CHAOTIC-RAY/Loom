import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39473, debug=39474;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-desktop-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync',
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
const rect=selector=>js('document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect().toJSON()');
const noHorizontal=()=>js('document.documentElement.scrollWidth <= document.documentElement.clientWidth+1');
async function snap(name){
 if(process.env.LOOM_DESKTOP_TEST_SHOTS){
  if(name.startsWith('Loom Guides grid'))await wait(()=>js('!document.querySelector("#live")?.classList.contains("shown")'));
  const r=await cdp('Page.captureScreenshot',{format:'png'});
  await writeFile(join(process.env.LOOM_DESKTOP_TEST_SHOTS,name+'.png'),Buffer.from(r.data,'base64'));
 }
}

try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');
 await metrics(393,791,true); await cdp('Emulation.setCPUThrottlingRate',{rate:4});
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'no-preference'}]});
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('["Welcome","Setup"].includes(document.querySelector("#main").dataset.page)'));
 if(await js('document.querySelector("#main").dataset.page==="Welcome"')){await button('Skip tour');await completeWelcomeName(js);}
 await wait(()=>js('document.querySelector("#main").dataset.page==="Setup"'));
 assert.ok(await js('!!document.querySelector("#loom-setup-memory-text")'));
 assert.equal(await js('!!document.querySelector(".loom-profile-reply,.loom-profile-sender")'),false);
 await button('Skip setup');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 await js('document.fonts.ready.then(()=>true)');

 await cdp('Performance.enable');await js('document.fonts.ready.then(()=>true)');
 const read=async()=>Object.fromEntries((await cdp('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
 const measure=async(label,expression)=>{
  const a=await read(),extra=await js(expression),b=await read();
  console.log(JSON.stringify({label,layouts:b.LayoutCount-a.LayoutCount,layoutMs:Math.round((b.LayoutDuration-a.LayoutDuration)*1000),styleMs:Math.round((b.RecalcStyleDuration-a.RecalcStyleDuration)*1000),taskMs:Math.round((b.TaskDuration-a.TaskDuration)*1000),extra}));
 };
 await measure('Scroll', 'new Promise(resolve=>{let last=performance.now(),count=0,gaps=[];function next(t){gaps.push(t-last);last=t;scrollTo(0,count<40?count*4:(80-count)*4);if(++count<80)requestAnimationFrame(next);else{gaps.sort((a,b)=>a-b);resolve({p95FrameMs:gaps[Math.floor(gaps.length*.95)]})}}requestAnimationFrame(next)})');
 await measure('Tab switches','(async()=>{for(const name of ["Insights","Guides","Journal","Tools","Today","Guides","Today"]){document.querySelector("[data-tab="+name+"]").click();await new Promise(r=>setTimeout(r,260))}return true})()');
}finally{ws?.close();chrome.kill();server.kill()}
