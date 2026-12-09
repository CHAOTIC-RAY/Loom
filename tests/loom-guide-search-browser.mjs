import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39531, debug=39532;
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
 const requests=[];
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(r.method==='Network.requestWillBeSent')requests.push(r.params.request);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');await cdp('Network.enable');await metrics(390,740,true);
 await cdp('Page.navigate',{url:base+'?ask=1'});
 await wait(()=>js('Array.from(document.querySelectorAll("button")).some(b=>b.textContent.trim()==="Ask Loom")'));
 await button('Ask Loom');await button('Find a guide');
 const input='.loom-guide-search input';
 const find=async text=>{
  await js('(()=>{const input=document.querySelector('+JSON.stringify(input)+');input.value='+JSON.stringify(text)+';input.dispatchEvent(new InputEvent("input"));return true})()');
  await button('Search guides');
 };
 const results=()=>js('document.querySelector(".loom-guide-search-results").innerText');
 await find('period pain');
 assert.match(await results(),/When cramps show up/);
 assert.match(await results(),/Source: NHS/);
 assert.match(await results(),/Not clinically reviewed/);
 await find('NCAH');
 assert.match(await results(),/Congenital adrenal hyperplasia/);
 assert.match(await results(),/Book reference; link only/);
 assert.equal(await js('document.querySelector(".loom-guide-search-results article a").hostname'),'www.ncbi.nlm.nih.gov');
 await find('married life');
 assert.match(await results(),/The Seven Principles for Making Marriage Work/);
 await find('my private synthetic test note today');
 assert.match(await results(),/not your records/);
 await find('id:cycle-days');
 assert.match(await results(),/1 matching guide/);
 await button('Open guide: Counting cycle days');
 await wait(()=>js('document.querySelector("#sheet").innerText.includes("Count the first day")'));
 assert.ok(!requests.some(r=>r.method==='POST'||r.url.includes('synthetic')||r.url.includes('NCAH')));
 console.log('Guide search browser: keyword, metadata, source links, exact ID, article and zero query network requests passed.');
}finally{ws?.close();chrome.kill();server.kill()}
