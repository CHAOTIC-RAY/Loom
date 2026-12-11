import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39535, debug=39536;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-guide-search-'));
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
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');await metrics(390,740,true);
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('document.querySelector("#main").dataset.page==="Welcome"'));await button('Skip tour');await completeWelcomeName(js);
 await wait(()=>js('Array.from(document.querySelectorAll("button")).some(b=>b.textContent.trim()==="Skip setup" || b.textContent.trim()==="Guides")'));
 await js('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==="Skip setup")?.click()');
 await wait(()=>js('Array.from(document.querySelectorAll("#tabs button")).some(b=>b.textContent.trim()==="Guides"||b.getAttribute("aria-label")==="Guides")'));
 await button('Guides');
 await wait(()=>js('!!document.querySelector(".guide-shelf-card[data-guide-id=ncah-book]")'));
 assert.equal(await js('document.querySelectorAll(".guide-shelf-reference").length'),0);
 assert.equal(await js('document.querySelectorAll(".guide-shelf-track > a").length'),0);
 assert.match(await js('document.querySelector(".guide-shelf-card[data-guide-id=ncah-book]").textContent'),/Questions to ask about NCAH/);
 await click('.guide-shelf-card[data-guide-id=ncah-book]');
 await wait(()=>js('!!document.querySelector("article[data-reading-guide=ncah-book]")'));
 assert.equal(await js('document.querySelector("details.loom-guide-reader-sources").open'),false);
 assert.match(await js('document.querySelector(".loom-guide-reader-main").innerText'),/What your log can show/);
 assert.doesNotMatch(await js('document.querySelector(".loom-guide-reader-intro").innerText'),/Endotext|Source:/);
 await click('.loom-guide-reader-sources-title');
 assert.equal(await js('document.querySelector("details.loom-guide-reader-sources").open'),true);
 assert.ok(await js('Array.from(document.querySelectorAll(".loom-guide-reader-source-links a")).some(a=>a.hostname.includes("endotext.org"))'));
 assert.match(await js('document.querySelector(".loom-guide-reader-sources").innerText'),/not clinically reviewed/);
 assert.equal(await js('document.documentElement.scrollWidth'),390);
 await metrics(1200,790);assert.ok(await js('document.documentElement.scrollWidth===document.documentElement.clientWidth && innerWidth===1200'));
 console.log('Guide shelves, original guide reader, expandable source attribution, mobile and desktop passed.');
}finally{ws?.close();chrome.kill();server.kill()}
