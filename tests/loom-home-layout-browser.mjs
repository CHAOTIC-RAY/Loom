import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39429, debug=39430;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-desktop-'));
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
 const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,userGesture:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const metrics=(width,height,mobile=false)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+'||b.getAttribute("aria-label")==='+JSON.stringify(text)+').click()');
const rect=selector=>js('document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect().toJSON()');
const noHorizontal=()=>js('document.documentElement.scrollWidth <= document.documentElement.clientWidth+1');
async function snap(name){
 if(process.env.LOOM_DESKTOP_TEST_SHOTS){
  if(name.startsWith('Loom Guides grid'))await wait(()=>js('!document.querySelector("#live")?.classList.contains("shown")'));
  const r=await cdp('Page.captureScreenshot',{format:'png'});
  await writeFile(join(process.env.LOOM_DESKTOP_TEST_SHOTS,name+'.png'),Buffer.from(r.data,'base64'));
 }
}

try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');
 await metrics(393,791,true);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'reduce'}]});
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('document.querySelector("#main").dataset.page==="Setup"'));
 assert.ok(await js('!!document.querySelector("#loom-setup-memory-text")'));
 assert.equal(await js('!!document.querySelector(".loom-profile-reply,.loom-profile-sender")'),false);
 await button('Skip setup');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 await js('document.fonts.ready.then(()=>true)');
 for(const [w,h] of [[320,480],[320,568],[360,640],[393,791],[430,892],[740,355],[768,950],[1024,768],[1440,900]]){
  const compact=w<900;
  await metrics(w,h,compact);
  await js('scrollTo(0,0)');
  await wait(()=>js('document.querySelector(".bloom-stage").dataset.docked==="false"'));
  await delay(100);
  const art=await rect('.bloom-stage :is(canvas,img):not([hidden])'),nav=await rect('#tabs');
  const face=art.top+art.height*.78, boundary=compact?nav.top:h;
  assert.ok(await noHorizontal());
  assert.ok(face+7<=boundary,JSON.stringify({w,h,face,boundary}));
  console.log(w+'x'+h+': face clearance '+Math.round(boundary-face)+'px');
  if(compact){
   await js('scrollTo(0,240)');
   await wait(()=>js('document.querySelector(".loom-home-dock").dataset.visible==="true"'));
  }
 }
 await metrics(320,568,true);
 await click('#tabs [data-tab="Guides"]');
 await wait(()=>js('!!document.querySelector("#guides-ask-loom")'));
 await click('#guides-ask-loom');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Ask"'));
 await button('Conversation history');
 const drawer=await rect('#loom-mobile-history');
 assert.ok(drawer.right<=320&&drawer.left>=0&&drawer.width>235);
 assert.equal(await js('document.querySelector("#loom-mobile-history").open'),true);
 assert.match(await js('document.querySelector("#loom-mobile-history").textContent'),/Messages and replies are not saved/);
 await button('Close history');
 assert.equal(await js('document.querySelector("#loom-mobile-history").open'),false);
 assert.equal(await js('document.querySelector("#main").dataset.page'),'Ask');
 await button('Conversation history');
 await button('New conversation');
 assert.equal(await js('document.querySelector("#loom-mobile-history").open'),false);
 await button('Conversation history');
 assert.equal(await js('document.querySelectorAll("#loom-mobile-history [data-conversation-id]").length'),2);
 console.log('Mobile Ask Loom History drawer opens, closes and starts a new chat without storing messages.');
}finally{ws?.close();chrome.kill();server.kill()}
