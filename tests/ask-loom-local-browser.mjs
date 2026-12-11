import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39321, debug=39322;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-ask-local-'));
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
 const posts=[];
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(r.method==='Network.requestWillBeSent'&&r.params.request.method==='POST')posts.push(r.params.request);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');await cdp('Network.enable');await metrics(390,740,true);
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('["Welcome","Setup"].includes(document.querySelector("#main").dataset.page)'));
 if(await js('document.querySelector("#main").dataset.page==="Welcome"')){await button('Skip tour');await completeWelcomeName(js);}
 await wait(()=>js('document.querySelector("#main").dataset.page==="Setup"'));
 await button('Skip setup');await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 await button('Guides');await button('Ask Loom');await button('Find a guide');
 await js('document.querySelector("[name=loom-guide-search]").value="NCAH"');await button('Search guides');
 assert.match(await js('document.querySelector(".loom-guide-search-results").innerText'),/Book reference/iu);
 assert.match(await js('document.querySelector(".loom-guide-search-results a").href'),/ncbi\.nlm\.nih\.gov\/books/);
 await js('document.querySelector("[name=loom-guide-search]").value="id:cycle-days"');await button('Search guides');
 assert.match(await js('document.querySelector(".loom-guide-search-results").innerText'),/Counting cycle days/);
 await button('Ask or log from my records');
 const ask=async text=>{await wait(()=>js('!!document.querySelector(".loom-local-ask textarea")'));
  await js('(()=>{const e=document.querySelector(".loom-local-ask textarea");e.value='+JSON.stringify(text)+';e.dispatchEvent(new InputEvent("input"));return true})()');
  await button('Check on this device');};
 const result=()=>js('document.querySelector(".loom-local-result")?.innerText');
 await ask('Log mood today: Happy');assert.match(await result(),/REVIEW BEFORE SAVING/);
 await ask('What was my mood today?');assert.match(await result(),/No mood logged/);
 await ask('Log mood today: Happy');await button('Save to my journal');
 await wait(async()=>/Mood saved/.test(await result()));
 await ask('What was my mood today?');assert.match(await result(),/Happy/);assert.match(await result(),/Saved check-in/);
 await ask('Log journal today: Exact private note.');await button('Save to my journal');
 await wait(async()=>/Journal note saved/.test(await result()));
 await ask('What did I write in my journal today?');assert.match(await result(),/Exact private note/);
 await button('Close');await button('Tools');await button('Settings');await button('Discreet Home');
 await wait(()=>js('document.querySelector("[data-setting=discreet]").getAttribute("aria-pressed")==="true"'));
 await button('Guides');await button('Ask Loom');await button('Ask or log from my records');
 assert.equal(await js('!!document.querySelector(".loom-local-ask textarea")'),false);
 await button('Show records for this session');await ask('What was my mood today?');assert.match(await result(),/Happy/);
 assert.deepEqual(posts,[]);console.log('Private Ask browser: preview, saved lookup, journal note, Discreet reveal and zero POST requests passed.');
}finally{ws?.close();chrome.kill();server.kill()}
