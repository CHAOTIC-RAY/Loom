import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39683, debug=39684;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-boot-stitch-'));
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
 const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,userGesture:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const metrics=(width,height,mobile=false)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
const shown=selector=>js('!!document.querySelector('+JSON.stringify(selector)+')');

try{
 await wait(async()=> (await fetch(base)).ok);
 const target=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 let paused=null,hold=true;
 ws.onmessage=e=>{
  const r=JSON.parse(e.data),p=replies.get(r.id);
  if(r.method==='Fetch.requestPaused'){
   if(hold)paused=r.params.requestId;
   else void cdp('Fetch.continueRequest',{requestId:r.params.requestId});
  }
  if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result);
 };
 await cdp('Page.enable');
 await cdp('Fetch.enable',{patterns:[{urlPattern:base+'main.js*'}]});
 for(const [width,height,scheme,motion,background] of [[320,568,'light','no-preference','rgb(249, 244, 234)'],[393,852,'dark','reduce','rgb(26, 16, 27)']]){
  paused=null;hold=true;await metrics(width,height,true);
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:scheme},{name:'prefers-reduced-motion',value:motion}]});
  await cdp('Page.navigate',{url:base+'?boot='+scheme});
  await wait(()=>paused);
  await wait(()=>js('!!document.querySelector(".loom-boot svg rect") && getComputedStyle(document.querySelector(".loom-boot")).position==="fixed"'));
  const info=await js('(()=>{const b=document.querySelector(".loom-boot"),r=b.getBoundingClientRect(),stitches=[...b.querySelectorAll("rect")];return {bounds:[r.x,r.y,r.width,r.height],stitches:stitches.length,label:b.textContent.trim(),logo:!!b.querySelector("img"),background:getComputedStyle(b).backgroundColor,paper:getComputedStyle(b).getPropertyValue("--paper").trim(),thread:getComputedStyle(b).getPropertyValue("--boot-thread").trim(),labelColor:getComputedStyle(b.querySelector("p")).color,animation:getComputedStyle(stitches[0]).animationName,lag:getComputedStyle(stitches[5]).animationDelay};})()');
  assert.deepEqual(info.bounds,[0,0,width,height]);
  assert.equal(info.stitches,6);assert.equal(info.label,'Loading…');assert.equal(info.logo,false);assert.equal(info.background,background);
  assert.equal(info.paper,scheme==='dark'?'#1a101b':'#f9f4ea');
  assert.equal(info.thread,scheme==='dark'?'#ffafd3':'#913e62');
  assert.equal(info.labelColor,scheme==='dark'?'rgb(226, 188, 211)':'rgb(105, 88, 97)');
  assert.equal(info.animation,motion==='reduce'?'none':'loom-double-stitch');
  if(motion!=='reduce')assert.equal(info.lag,'0.73s');
  hold=false;await cdp('Fetch.continueRequest',{requestId:paused});
  await wait(()=>shown('#main[data-page=Welcome]'));
  assert.equal(await shown('.loom-boot'),false);
 }
 console.log('Double Stitch passed: light and dark, full viewport, Loading label, no mascot, reduced motion, and readiness handoff.');
}finally{ws?.close();chrome.kill();server.kill()}
