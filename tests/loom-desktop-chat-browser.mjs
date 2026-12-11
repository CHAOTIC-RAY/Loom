import {seedCompletedTour} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39671, debug=39672;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-desktop-chat-'));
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
 const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,userGesture:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const metrics=(width,height,mobile=false)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+'||b.getAttribute("aria-label")==='+JSON.stringify(text)+').click()');
try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 const requests=[];
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(r.method==='Network.requestWillBeSent')requests.push(r.params.request);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 const pageIs=route=>js('document.querySelector("#main").dataset.page==='+JSON.stringify(route));
 const panel=()=>js('document.querySelector("#main").dataset.loomChatLayout==="panel"');
 const input=name=>js('document.querySelector("input[name="+ '+JSON.stringify(name)+' + "]").value');
 const type=async(name,value)=>js('(()=>{const e=document.querySelector("input[name="+ '+JSON.stringify(name)+' + "]");e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("input",{bubbles:true}));return true})()');
 const raw=()=>js('localStorage.getItem("loom-conversation-index-v1")');
 const parsed=async()=>JSON.parse(await raw())?.items??[];
 await cdp('Page.enable');await cdp('Network.enable');await metrics(1440,900,false);
 await seedCompletedTour(cdp,js,base);
 await cdp('Page.navigate',{url:base+'?ask=1'});
 await wait(()=>pageIs('Guides'));
 await button('Insights');await wait(()=>pageIs('Insights'));
 await click('#insights-ask-loom');await wait(panel);
 assert.equal(await js('document.querySelector(".loom-desktop-chat-background").dataset.source'),'Insights');
 assert.equal(await js('document.querySelector("#tabs").hidden'),false);
 assert.equal(await js('document.querySelector("#tabs").inert'),true);
 await delay(360);
 const box=await js('(()=>{const r=document.querySelector(".loom-desktop-chat-window").getBoundingClientRect();return {width:r.width,height:r.height,left:r.left,right:r.right}})()');
 assert.equal(await js('document.querySelectorAll(".loom-desktop-chat-toolbar .loom-chat-icon svg").length'),3);
 assert.ok(await js('(()=>{const stage=document.querySelector(".loom-chat-mascot"),a=stage.getBoundingClientRect(),b=stage.parentElement.getBoundingClientRect();return a.height>=128&&Math.abs((a.left+a.right)-(b.left+b.right))<3})()'));
 assert.ok(await js('getComputedStyle(document.querySelector(".loom-chat-veil")).backdropFilter.includes("blur")'));
 assert.ok(box.width>550&&box.height>650&&box.left>600&&box.right<=1440,JSON.stringify(box));
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-desktop-chat-window>.loom-chat")).scrollbarWidth'),'none');
 if(process.argv.includes('--capture')){
  const image=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
  await writeFile('deliverables/loom-desktop-ask-panel-1440.png',Buffer.from(image.data,'base64'));
 }
 await type('loom-guide-search','ExampleUnsentGuideDraftTea');
 await click('.loom-chat-veil');await wait(()=>pageIs('Insights'));
 assert.ok(await js('document.activeElement.id==="insights-ask-loom"&&!document.querySelector(".loom-chat")'));
 await click('#insights-ask-loom');await wait(panel);
 assert.equal(await input('loom-guide-search'),'ExampleUnsentGuideDraftTea');
 assert.equal((await parsed()).length,1);
 assert.doesNotMatch(await raw(),/ExampleUnsentGuideDraftTea|query|reply/);
 await button('Expand Loom chat');
 assert.equal(await js('document.querySelector("#main").dataset.loomChatLayout'),'page');
 assert.ok(await js('!document.querySelector("#loom-desktop-conversation-history").hidden&&!document.querySelector(".loom-desktop-chat-background")'));
 assert.equal(await input('loom-guide-search'),'ExampleUnsentGuideDraftTea');
 await button('Restore Loom window');await wait(panel);
 await type('loom-guide-search','id:cycle-days');await button('Search guides');
 await button('Open guide: Counting cycle days');await wait(()=>pageIs('GuideReader'));
 await button('Back from guide');await wait(panel);
 assert.equal(await input('loom-guide-search'),'id:cycle-days');
 assert.match(await js('document.querySelector(".loom-guide-search-results").innerText'),/Counting cycle days/);
 await js('window.loomBack()');await wait(()=>pageIs('Insights'));
 await button('Guides');await wait(()=>pageIs('Guides'));
 await button('Take a moment');await wait(panel);
 await type('reflection-intent','PrivateUnsentReflectionSage');
 await click('.loom-chat-veil');await wait(()=>pageIs('Guides'));
 await click('#guides-ask-loom');await wait(panel);
 assert.equal(await js('document.querySelector(".loom-chat").dataset.mode'),'reflection');
 assert.equal(await input('reflection-intent'),'PrivateUnsentReflectionSage');
 assert.deepEqual((await parsed()).map(x=>x.kind),['reflection','guide']);
 assert.doesNotMatch(await raw(),/PrivateUnsentReflectionSage|ExampleUnsentGuideDraftTea/);
 await button('Expand Loom chat');await wait(()=>js('Boolean(document.querySelector(".loom-desktop-chat-expanded"))'));
 const previousGuide=(await parsed()).find(x=>x.kind==='guide');
 await click('[data-conversation-id="'+previousGuide.id+'"]');
 assert.equal(await input('loom-guide-search'),'');
 assert.equal(await js('document.querySelector(".loom-chat").dataset.mode'),'guide');
 assert.equal(await js('document.querySelector(".loom-guide-search-results").childElementCount'),0);
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-desktop-conversations")).scrollbarWidth'),'none');
 await js('localStorage.setItem("sample-keep","unchanged")');
 await button('Clear conversation list');await button('Clear on this device');
 assert.equal(await raw(),null);
 assert.equal(await js('localStorage.getItem("sample-keep")'),'unchanged');
 await button('Back to Guides');await wait(()=>pageIs('Guides'));
 await button('Tools');await button('Settings');await wait(()=>pageIs('Settings'));
 await button('Discreet Home');
 await wait(()=>js('document.querySelector("[data-setting=discreet]").getAttribute("aria-pressed")==="true"'));
 await button('Guides');await wait(()=>pageIs('Guides'));
 await click('#guides-ask-loom');await wait(panel);
 await button('Expand Loom chat');
 assert.match(await js('document.querySelector("#loom-desktop-conversation-history").innerText'),/Discreet Home is on/);
 assert.equal(await raw(),null);
 await button('Back to Guides');await wait(()=>pageIs('Guides'));
 await metrics(390,844,true);await click('#guides-ask-loom');
 assert.equal(await js('document.querySelector("#main").dataset.loomChatLayout'),'page');
 assert.equal(await js('Boolean(document.querySelector(".loom-desktop-chat-toolbar"))'),false);
 await js('window.loomBack()');await wait(()=>pageIs('Guides'));
 assert.ok(!requests.some(r=>r.method==='POST'||new URL(r.url).pathname==='/api/ask'));
 // Synthetic developer check: no real provider or user data. Inspect the UI's exact envelope.
 await metrics(1440,900,false);await button('Tools');await button('Settings');await wait(()=>pageIs('Settings'));
 await button('Discreet Home');await wait(()=>js('document.querySelector("[data-setting=discreet]").getAttribute("aria-pressed")==="false"'));
 await js(`window.syntheticReflection=[];const original=window.fetch;window.fetch=async(url,options)=>{
  if(url!=='/api/loom-followups')return original(url,options);
  if(options.method==='GET')return Response.json({available:true});
  window.syntheticReflection.push(JSON.parse(options.body));
  return Response.json({kind:'reply',reply:'What feels manageable for the next few minutes?'});
 }`);
 await button('Guides');await wait(()=>pageIs('Guides'));await button('Take a moment');await wait(panel);
 await click('.loom-casual-preview summary');await button('Turn on AI follow-ups');
 await wait(()=>js('localStorage.getItem("loom-ai-followups-consent-v1")==="1"'));
 await type('reflection-intent','I am overwhelmed by the synthetic PineDesk 91');await button('Reply');
 await wait(()=>js('document.querySelector(".loom-chat-reflection-thread").textContent.includes("manageable")'));
 assert.deepEqual(await js('window.syntheticReflection'),[{mode:'reflection',topic:'pressure',consent:true}]);
 assert.equal(await js('document.querySelector(".loom-chat-reflection-thread").textContent.includes("PineDesk")'),true);
 assert.doesNotMatch(await raw(),/PineDesk/);
 await type('reflection-intent','Which medication should I take?');await button('Reply');
 assert.equal((await js('window.syntheticReflection')).length,1);
 await click('.loom-chat-veil');await wait(()=>pageIs('Guides'));
 await button('Tools');await button('Settings');await wait(()=>pageIs('Settings'));await button('Turn off AI follow-ups');
 await button('Guides');await wait(()=>pageIs('Guides'));await button('Take a moment');await wait(panel);
 await type('reflection-intent','I feel lonely');await button('Reply');
 assert.equal((await js('window.syntheticReflection')).length,1);
 console.log('Desktop chat passed: anchored panel, minimize/drafts, expand/restore, guide/browser/native Back, private metadata history and clear, mobile full page, and only preset IDs on the mocked follow-up path.');
}finally{ws?.close();chrome.kill();server.kill()}
