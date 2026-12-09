import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const port=39741,debug=39742,base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-setup-materials-'));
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
 throw Error('Timed out: '+fn,{cause});
}
let ws,seq=0;
const replies=new Map(),requests=[];
function send(method,params={}){
 const id=++seq;
 return new Promise((resolve,reject)=>{replies.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
}
async function js(expression){
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>!b.hidden&&(b.textContent.trim()==='+JSON.stringify(text)+'||b.getAttribute("aria-label")==='+JSON.stringify(text)+')).click()');
const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
const page=name=>wait(()=>js('document.querySelector("#main").dataset.page==='+JSON.stringify(name)));
const value=(selector,text)=>js('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.value='+JSON.stringify(text)+';e.dispatchEvent(new Event("input",{bubbles:true}));return e.value})()');
const saved=()=>js('import("./storage.js").then(m=>m.read()).then(x=>x.settings)');
const memoryStep=async()=>{for(let i=0;i<4;i++)await button('Continue')};
try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no});
 ws.onmessage=e=>{
  const msg=JSON.parse(e.data);
  if(msg.method==='Network.requestWillBeSent')requests.push(msg.params.request);
  const pending=replies.get(msg.id);if(!pending)return;replies.delete(msg.id);
  if(msg.error)pending.reject(Error(msg.error.message));else pending.resolve(msg.result);
 };
 await send('Page.enable');await send('Network.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:640,deviceScaleFactor:1,mobile:true});
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Page.navigate',{url:base});await page('Setup');
 await button('Skip setup');await page('Today');
 await button('Settings');await page('Settings');
 await button('View or edit Loom memory');
 await value('[name=memory-name]','Original name');await value('[name=memory-note]','Original note.');
 await button('Save Loom memory');await wait(()=>js('!document.querySelector("#sheet").open'));
 await button('Complete questionnaire');await page('Setup');
 await button('Continue');await button('Continue');
 assert.equal(await js('document.querySelector(".loom-profile-choices").dataset.question'),'context');
 const privateQuery='I have cramps after a trip with PrivateTestName.';
 await value('#loom-setup-material-query',privateQuery);
 await js('document.querySelector(".loom-setup-material-search").requestSubmit()');
 assert.match(await js('document.querySelector(".loom-setup-material-results").innerText'),/When cramps show up[\s\S]+NHS/);
 assert.doesNotMatch(await js('document.querySelector(".loom-setup-material-results").innerText'),/PrivateTestName/);
 assert.ok(await js('!!document.querySelector(".loom-setup-material a[href^=https]")'));
 assert.ok(await js('document.querySelector(".loom-setup-material-topics").scrollWidth>document.querySelector(".loom-setup-material-topics").clientWidth'));
 assert.equal(await js('document.querySelectorAll("[name=loom-profile-context]:checked").length'),0);
 await value('#loom-setup-material-query','rocket engine F355');
 await js('document.querySelector(".loom-setup-material-search").requestSubmit()');
 assert.match(await js('document.querySelector(".loom-setup-material-status").textContent'),/No matching material/);
 assert.equal(await js('document.documentElement.scrollWidth'),320);
 await button('Continue');await button('Continue');
 assert.match(await js('document.querySelector(".loom-profile-reply-label").textContent'),/Type topics/);
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-profile-choices")).display'),'grid');
 await value('#loom-setup-memory-text','Should not survive cancellation.');
 await button('Add note to memory');
 assert.match(await js('document.querySelector(".loom-setup-memory-status").textContent'),/when you finish setup/);
 assert.equal((await saved()).memory.notes,'Original note.');
 await button('Cancel setup changes');await page('Settings');
 assert.deepEqual((await saved()).memory,{name:'Original name',notes:'Original note.',topics:[]});
 await button('Complete questionnaire');await memoryStep();
 await value('#loom-setup-memory-text','Added by choice.');
 await button('Add note to memory');await button('Back');await button('Continue');
 assert.equal(await js('document.querySelector("#loom-setup-memory-text").value'),'Added by choice.');
 await button('Finish setup');await page('Settings');
 assert.deepEqual((await saved()).memory,{name:'Original name',notes:'Original note.\n\nAdded by choice.',topics:[]});
 assert.deepEqual((await saved()).profile.context,[]);
 await button('Redo questionnaire');await memoryStep();
 await value('#loom-setup-memory-text','Do not add when keeping memory.');
 await button('Add note to memory');await button('Keep memory as is');await page('Settings');
 assert.equal((await saved()).memory.notes,'Original note.\n\nAdded by choice.');
 assert.ok(!requests.some(r=>r.method==='POST'||r.url.includes('PrivateTestName')||r.postData?.includes('PrivateTestName')));
 assert.doesNotMatch(JSON.stringify(await saved()),/PrivateTestName|rocket engine|Should not survive|Do not add/);
 console.log('Setup materials passed in Chromium at 320px: private topic retrieval, real source links, no matching state, no network payload, and explicit private note persistence and cancellation.');
}finally{ws?.close();chrome.kill();server.kill()}
