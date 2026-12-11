import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39753, debug=39754, base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-cloud-consent-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new','--no-first-run','--disable-background-networking','--disable-sync',
 '--remote-debugging-port='+debug,'--user-data-dir='+profile,'about:blank'
],{stdio:'ignore'});
async function wait(fn){
 let cause;
 for(let i=0;i<100;i++){
  try{const value=await fn();if(value)return value}catch(error){cause=error}
  await new Promise(resolve=>setTimeout(resolve,80));
 }
 throw Error('Browser test timed out',{cause});
}
let ws,id=0;
const pending=new Map(),requests=[];
function send(method,params={}){
 return new Promise((resolve,reject)=>{
  const seq=++id;pending.set(seq,{resolve,reject});ws.send(JSON.stringify({id:seq,method,params}));
 });
}
async function run(expression){
 const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
 return result.result.value;
}
const btn=label=>run('Array.from(document.querySelectorAll("button")).find(b=>b.textContent=== '+JSON.stringify(label)+').click()');
const checkbox='#loom-setup-cloud-reflection';
const checked=()=>run('document.querySelector("'+checkbox+'")?.checked ?? null');
const toggle=()=>run('document.querySelector("'+checkbox+'").click()');
const result=()=>run('window.setupCalls');
const begin=()=>btn('Get started');
const finalStep=async()=>{await begin();for(let i=0;i<4;i++)await btn('Continue');if(await run('[...document.querySelectorAll("button")].some(b=>b.textContent==="Continue")'))await btn('Continue')};
try{
 await wait(async()=>(await fetch(base+'onboarding.js')).ok);
 const tab=await wait(async()=>(await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=e=>{
  const message=JSON.parse(e.data);
  if(message.method==='Network.requestWillBeSent')requests.push(message.params.request);
  const slot=pending.get(message.id);if(!slot)return;pending.delete(message.id);
  if(message.error)slot.reject(Error(message.error.message));else slot.resolve(message.result);
 };
 await send('Page.enable');await send('Network.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:640,deviceScaleFactor:1,mobile:true});
 await send('Page.navigate',{url:base+'onboarding.js'});
 await wait(()=>run('location.href === '+JSON.stringify(base+'onboarding.js')));
 await run(`(async()=>{
   const {launchOnboarding}=await import('./onboarding.js');
   const node=(tag,text=null,cls)=>{const e=document.createElement(tag);if(text!==null)e.textContent=text;if(cls)e.className=cls;return e};
   const add=(e,...kids)=>{e.append(...kids.filter(Boolean));return e};
   const button=(text,cb,cls)=>{const e=node('button',text,cls);e.onclick=cb;return e};
   document.head.append(Object.assign(node('meta'),{name:'viewport',content:'width=device-width, initial-scale=1'}),
    Object.assign(node('link'),{rel:'stylesheet',href:'./loom-onboarding.css'}));
   window.mount=options=>{
    window.setupCalls=[];
    const main=node('main');main.id='main';main.dataset.page='Setup';
    document.body.replaceChildren(add(Object.assign(node('div'),{id:'app'}),main));
    launchOnboarding({main,node,add,button,primary:button,sourceLink:(text,href)=>Object.assign(node('a',text),{href}),
      profile:null,memory:null,onExit:()=>window.setupCalls.push({exit:true}),
      onComplete:async(profile,topics,note,consent)=>{window.setupCalls.push({completed:profile.completed,consent,...(profile.pillProduct?{pillProduct:profile.pillProduct}:{})});return true},...options});
   };
  })()`);
 await run('mount({})');assert.equal(await checked(),null);
 assert.match(await run('document.querySelector(".loom-profile-question").textContent'),/make Loom yours/);
 await finalStep();assert.equal(await checked(),false);
 assert.equal(await run('document.querySelectorAll("#loom-setup-first-name,#loom-welcome-first-name").length'),0);
 const copy=await run('document.querySelector("#loom-setup-cloud-details").textContent');
 assert.match(copy,/Private access code/);assert.match(copy,/general topic/);assert.match(copy,/not what you type, your journal or health logs/);
 assert.ok(await run('document.querySelector("#loom-setup-cloud-reflection").getAttribute("aria-describedby")==="loom-setup-cloud-details"'));
 await toggle();await btn('Back');await btn('Continue');
 assert.equal(await checked(),true);assert.deepEqual(await result(),[]);
 await btn('Finish setup');
 assert.deepEqual(await result(),[{completed:true,consent:{casualReflectionConsent:true}}]);
 await run('mount({})');await finalStep();await btn('Finish setup');
 assert.deepEqual(await result(),[{completed:true,consent:{casualReflectionConsent:false}}]);
 await run('mount({})');await finalStep();await toggle();
 for(let i=0;i<6;i++)await btn('Back');await btn('Skip setup');
 assert.deepEqual(await result(),[{completed:false}]);
 await run('mount({casualReflectionSupported:false})');await finalStep();
 assert.equal(await checked(),null);await btn('Finish setup');assert.deepEqual(await result(),[{completed:true}]);
 await run('mount({editing:true, memory:{name:"Saved name"},casualReflectionConsent:true})');
 await finalStep();
 assert.equal(await checked(),true);await toggle();
 await run('document.querySelector("[aria-label="+CSS.escape("Cancel setup changes")+"]").click()');
 assert.deepEqual(await result(),[{exit:true}]);
 await run('mount({casualReflectionConsent:true})');await finalStep();await btn('Skip for now');
 assert.deepEqual(await result(),[{completed:true,consent:{casualReflectionConsent:false}}]);
 await run('mount({casualReflectionSupported:false})');
 await begin();await btn('Continue');
 assert.equal(await run('document.querySelector("#loom-setup-pill-search")'),null);
 await run('document.querySelector("input[name=loom-profile-pillTracking][value=true]").click()');await btn('Continue');
 await wait(()=>run('!!document.querySelector("#loom-setup-pill-search")'));
 assert.equal(await run('document.querySelector(".loom-profile-question").textContent'),'Which pill do you take?');
 const typePill=value=>run('(()=>{const i=document.querySelector("#loom-setup-pill-search");i.value='+JSON.stringify(value)+';i.dispatchEvent(new Event("input"));return true})()');
 await typePill('Yaz Plus');
 assert.match(await run('document.querySelector(".loom-pill-lookup [role=status]").textContent'),/No verified match/);
 assert.equal(await run('document.querySelectorAll(".loom-pill-confirm").length'),0);
 await typePill('Yaz');
 assert.match(await run('document.querySelector(".loom-pill-ingredients").textContent'),/Drospirenone 3 mg/);
 await run('document.querySelector(".loom-pill-confirm").click()');
 assert.equal(await run('document.querySelector(".loom-pill-remove").textContent'),'Remove match');
 await btn('Continue');await btn('Continue');await btn('Continue');await btn('Finish setup');
 assert.deepEqual(await result(),[{completed:true,pillProduct:'yaz-us'}]);

 assert.ok(!requests.some(r=>r.method==='POST'||!r.url.startsWith(base)&&!r.url.startsWith('data:')));
 console.log('Cloud reflection setup: opt-in off by default, Back preserves draft, Skip/Cancel cannot opt in, unsupported platform hidden, no cloud requests.');
}finally{ws?.close();chrome.kill();server.kill();await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:150}).catch(()=>{})}
