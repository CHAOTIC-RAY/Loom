import assert from 'node:assert/strict';
import {reachWelcomeName} from './setup-browser-fixture.mjs';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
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
const step=key=>wait(()=>js('document.querySelector(".loom-profile-setup")?.dataset.step==='+JSON.stringify(key)));
const openExtra=async(key,selector)=>{await click('[data-setup-disclosure='+key+'] summary');await wait(()=>js('!!document.querySelector('+JSON.stringify(selector)+')'));};
const finish=()=>button('Finish setup');
const memoryStep=async()=>{for(let i=0;i<4;i++)await button('Continue');await step('memoryTopics')};
const shot=async(name)=>{await mkdir('deliverables',{recursive:true});const png=await send('Page.captureScreenshot',{format:'png'});await writeFile(join('deliverables',name+'.png'),Buffer.from(png.data,'base64'))};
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
 await send('Page.navigate',{url:base});await page('Welcome');await reachWelcomeName(js);await page('Welcome');
 await value('#loom-welcome-first-name','Adia');await button('Continue to setup');await page('Setup');await step('intro');
 assert.match(await js('document.querySelector(".loom-profile-intro-copy").textContent'),/tailor your check-ins and guides/);
 assert.equal(await js('document.querySelectorAll("#main input,#main fieldset").length'),0);
 await js('document.documentElement.dataset.theme="light"');
 await shot('Loom Questionnaire - Mobile Welcome');
 await button('Skip setup');await page('Today');
 await button('Tools');await button('Settings');await page('Settings');
 await button('View or edit Loom memory');
 await value('[name=memory-name]','Original name');await value('[name=memory-note]','Original note.');
 await button('Save Loom memory');await wait(()=>js('!document.querySelector("#sheet").open'));
 await button('Complete questionnaire');await page('Setup');
 assert.equal(await js('document.querySelectorAll(".loom-profile-reply,.loom-profile-sender").length'),0);
 await button('Get started');await step('goals');
 assert.equal(await js('document.querySelectorAll(".loom-profile-question").length'),1);
 assert.equal(await js('document.querySelector("#loom-setup-memory-text")'),null);
 await js('document.documentElement.dataset.theme="light"');
 assert.ok(await js('document.querySelector(".loom-profile-actions .primary").getBoundingClientRect().bottom <= innerHeight'));
 await shot('Loom Questionnaire - Mobile Goals');
 await openExtra('note','#loom-setup-memory-text');
 await value('#loom-setup-memory-text','Should not survive cancellation.');

 await button('Continue');await button('Continue');
 assert.equal(await js('document.querySelector(".loom-profile-choices").dataset.question'),'context');
 assert.equal(await js('!!document.querySelector("#loom-setup-material-query")'),false);
 await openExtra('guides','#loom-setup-material-query');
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
 assert.equal((await saved()).memory.notes,'Original note.');
 await button('Cancel setup changes');await page('Settings');
 assert.deepEqual((await saved()).memory,{name:'Original name',notes:'Original note.',topics:[]});
 await send('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});
 await button('Complete questionnaire');await page('Setup');await button('Get started');await step('goals');
 await openExtra('note','#loom-setup-memory-text');
 await value('#loom-setup-memory-text','Added by choice.');
 await button('Continue');await button('Back');await openExtra('note','#loom-setup-memory-text');
 assert.equal(await js('document.querySelector("#loom-setup-memory-text").value'),'Added by choice.');
 await click('[data-setup-disclosure=note] summary');
 await js('document.documentElement.dataset.theme="dark"');
 await button('Continue');await button('Continue');await step('context');
 assert.ok(await js('document.querySelector(".loom-profile-actions .primary").getBoundingClientRect().bottom <= innerHeight'));
 await shot('Loom Questionnaire - Desktop Context');
 await button('Back');await button('Back');
 await memoryStep();
 if(await js('!![...document.querySelectorAll("#main button")].find(b=>b.textContent==="Continue")'))await button('Continue');
 await finish();await page('Settings');
 assert.deepEqual((await saved()).memory,{name:'Original name',notes:'Original note.\n\nAdded by choice.',topics:[]});
 assert.deepEqual((await saved()).profile.context,[]);
 await button('Redo questionnaire');await button('Get started');await memoryStep();
 await button('Skip for now');
 if(await js('document.querySelector(".loom-profile-setup")?.dataset.step==="cloud"'))await button('Skip for now');
 await page('Settings');
 assert.equal((await saved()).memory.notes,'Original note.\n\nAdded by choice.');
 assert.ok(!requests.some(r=>r.method==='POST'||r.url.includes('PrivateTestName')||r.postData?.includes('PrivateTestName')));
 assert.doesNotMatch(JSON.stringify(await saved()),/PrivateTestName|rocket engine|Should not survive|Do not add/);
 console.log('Setup materials passed in Chromium at 320px: private topic retrieval, real source links, no matching state, no network payload, and explicit private note persistence and cancellation.');
}finally{ws?.close();chrome.kill();server.kill()}
