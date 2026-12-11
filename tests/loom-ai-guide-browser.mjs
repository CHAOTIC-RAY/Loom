import {seedCompletedTour} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {composeGuideDraft,guideDraftEvidence} from '../server/guide-draft.mjs';

const port=39507, debug=39508;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-ai-guide-'));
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
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');await metrics(393,791,true);
 const topic='contraception-effects';
 const guide=composeGuideDraft(topic,guideDraftEvidence(topic,null,Date.parse('2026-12-10')),'["intro","basics","context"]');
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:
  'const original=window.fetch.bind(window);window.guideRequests=[];window.failDraft=false;const launched=Date.now();const epoch=Date.parse("2026-12-10");const wall=Date.now.bind(Date);Date.now=()=>epoch+wall()-launched;'+
  'window.fetch=(input,opts)=>{if(input==="/api/loom-followups"){'+
  'window.guideRequests.push({body:JSON.parse(opts.body),credentials:opts.credentials,headers:opts.headers});'+
  'return Promise.resolve(window.failDraft?Response.json({error:"quota_exhausted"},{status:429}):Response.json('+JSON.stringify(guide)+'));'+
  '}return original(input,opts)};' });
 await seedCompletedTour(cdp,js,base);
 await cdp('Page.navigate',{url:base+'?ask=1'});
 await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));
 const open=async()=>{await click('#guides-ask-loom');await wait(()=>js('!!document.querySelector("#loom-guide-chat-input")'))};
 const send=async q=>{await js('document.querySelector("#loom-guide-chat-input").value='+JSON.stringify(q));await button('Search guides')};
 const requestCount=()=>js('window.guideRequests.length');
 const post=()=>js('window.guideRequests.at(-1)');
 const output=()=>js('document.querySelector(".loom-guide-search-results").innerText');
 await open();
 await send('Birth control');assert.match(await output(),/The combined pill/);assert.equal(await requestCount(),0);
 await send('Birth control side effects');assert.match(await output(),/Source-backed guide/i);assert.match(await output(),/Try an AI-assembled guide/);
 assert.equal(await requestCount(),0);
 await click('.loom-guide-draft-result summary');await button('Allow AI guides');
 await wait(async()=>/AI-ASSEMBLED GUIDE/i.test(await output()));
 assert.match(await output(),/Hormonal methods.*Non-hormonal methods.*References/s);
 assert.equal(await js('Array.from(document.querySelectorAll(".loom-guide-draft a")).filter(a=>a.href.startsWith("https://www.nhs.uk/")).length'),3);
 assert.deepEqual(await post(),{body:{mode:'guide-draft',topic,consent:true},credentials:'omit',headers:{'Content-Type':'application/json'}});
 assert.equal(await js('localStorage.getItem("loom-ai-guide-drafts-v1")'),'1');
 await send('What side effects does the birth control pill have?');
 await wait(async()=>await requestCount()===2);
 await send('My side effects of birth control');await send('Does birth control make me faint?');await send('Fictional unsupported topic');
 assert.equal(await requestCount(),2);
 await js('window.failDraft=true');
 await send('Birth control side effects');await wait(async()=>await requestCount()===3);
 const last=()=>js('document.querySelector(".loom-guide-chat-exchange:last-child").innerText');
 assert.match(await last(),/Source-backed guide/i);assert.doesNotMatch(await last(),/AI-ASSEMBLED GUIDE|couldn.t assemble/i);
 await js('Object.defineProperty(navigator,"onLine",{configurable:true,value:false})');
 await send('Birth control side effects');
 assert.match(await last(),/Source-backed guide/i);assert.equal(await requestCount(),3);
 await js('delete navigator.onLine');
 await metrics(320,568,true);
 assert.equal(await js('document.documentElement.scrollWidth<=innerWidth'),true);
 await js('window.loomBack()');await button('Tools');await button('Settings');
 await button('Turn off AI guides');
 assert.equal(await js('localStorage.getItem("loom-ai-guide-drafts-v1")'),null);
 await button('Guides');await open();await send('Side effects of birth control');
 assert.match(await output(),/Source-backed guide/i);assert.match(await output(),/Try an AI-assembled guide/);assert.equal(await requestCount(),3);
 console.log('Mobile Ask Loom verified: local match first, exact no-match query, opt-in then automatic draft, no private fields or unsupported sends, source-linked answer even offline or with quota exhausted, 320px width and Settings opt-out.');
}finally{ws?.close();chrome.kill();server.kill()}
