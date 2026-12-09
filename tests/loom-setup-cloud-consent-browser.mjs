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
const fillName=value=>run('(()=>{const input=document.querySelector("#loom-setup-first-name");input.value='+JSON.stringify(value)+';input.dispatchEvent(new Event("input",{bubbles:true}));})()');
const finalStep=async(name='Test name')=>{await fillName(name);for(let i=0;i<4;i++)await btn('Continue')};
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
      onComplete:async(profile,topics,note,consent)=>{window.setupCalls.push({completed:profile.completed,consent});return true},...options});
   };
  })()`);
 await run('mount({})');assert.equal(await checked(),null);
 await btn('Continue');
 assert.equal(await run('document.activeElement.id'),'loom-setup-first-name');
 assert.match(await run('document.querySelector("#loom-setup-name-error").textContent'),/first name to continue/);
 await fillName('   ');await btn('Skip question');
 assert.equal(await run('document.querySelector(".loom-profile-setup").dataset.step'),'goals');
 await finalStep('  Ana    María  ');assert.equal(await checked(),false);
 const copy=await run('document.querySelector("#loom-setup-cloud-details").textContent');
 assert.match(copy,/Private access code/);assert.match(copy,/general topic/);assert.match(copy,/not what you type, your journal or health logs/);
 assert.ok(await run('document.querySelector("#loom-setup-cloud-reflection").getAttribute("aria-describedby")==="loom-setup-cloud-details"'));
 await toggle();await btn('Back');await btn('Continue');
 assert.equal(await checked(),true);assert.deepEqual(await result(),[]);
 await btn('Finish setup');
 assert.deepEqual(await result(),[{completed:true,consent:{casualReflectionConsent:true,firstName:'Ana María'}}]);
 await run('mount({})');await finalStep();await btn('Finish setup');
 assert.deepEqual(await result(),[{completed:true,consent:{casualReflectionConsent:false,firstName:'Test name'}}]);
 await run('mount({})');await finalStep();await toggle();await btn('Skip setup');
 assert.deepEqual(await result(),[{completed:false}]);
 await run('mount({casualReflectionSupported:false})');await finalStep();
 assert.equal(await checked(),null);await btn('Finish setup');assert.deepEqual(await result(),[{completed:true,consent:{firstName:'Test name'}}]);
 await run('mount({editing:true, memory:{name:"Saved name"},casualReflectionConsent:true})');
 assert.equal(await run('document.querySelector("#loom-setup-first-name").value'),'Saved name');
 await finalStep('Unsaved edit');
 assert.equal(await checked(),true);await toggle();
 await run('document.querySelector("[aria-label="+CSS.escape("Cancel setup changes")+"]").click()');
 assert.deepEqual(await result(),[{exit:true}]);
 assert.ok(!requests.some(r=>r.method==='POST'||!r.url.startsWith(base)&&!r.url.startsWith('data:')));
 console.log('Cloud reflection setup: opt-in off by default, Back preserves draft, Skip/Cancel cannot opt in, unsupported platform hidden, no cloud requests.');
}finally{ws?.close();chrome.kill();server.kill();await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:150}).catch(()=>{})}
