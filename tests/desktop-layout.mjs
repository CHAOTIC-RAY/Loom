import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39319, debug=39320;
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
 const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,userGesture:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const metrics=(width,height,mobile=false)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+').click()');
const rect=selector=>js('document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect().toJSON()');
const noHorizontal=()=>js('document.documentElement.scrollWidth <= document.documentElement.clientWidth+1');
async function snap(name){
 if(process.env.LOOM_DESKTOP_TEST_SHOTS){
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
 await metrics(1366,500);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'reduce'}]});
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('document.querySelector("#sheet").open'));
 const q=await rect('.loom-profile-question'), modal=await rect('#sheet'), choice=await rect('.loom-profile-option'), action=await rect('.loom-profile-actions .primary');
 assert.equal(await js('document.documentElement.dataset.theme'),'dark');
 assert.ok(modal.width>=600&&modal.height<=464&&modal.top>=0&&modal.bottom<=500);
 assert.ok(Math.abs(q.left-choice.left)<2&&action.bottom<=modal.bottom);
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-profile-question")).outlineStyle'),'none');
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-profile-choices")).borderTopWidth'),'0px');
 assert.ok(await noHorizontal());
 await snap('Loom desktop setup dark 1366x500');
 await button('Skip setup');
 await wait(()=>js('!document.querySelector("#sheet").open'));
 await metrics(1440,900);
 const desktopNav=await rect('#tabs'), desktopMain=await rect('#main');
 assert.ok(desktopNav.left<2&&desktopNav.width>=165&&desktopMain.left>=desktopNav.right&&desktopMain.width>=1000);
 assert.equal(await js('getComputedStyle(document.querySelector("#tabs")).position'),'sticky');
 const garden=await rect('.bloom-garden'),summary=await rect('.bloom-summary'),notebook=await rect('.home-notebook');
 assert.ok(garden.left>summary.right&&garden.bottom<=notebook.top);
 assert.ok(await noHorizontal());
 await snap('Loom desktop Today 1440');
 for(const route of ['Insights','Guides','Journal','Settings']){
  await click('#tabs [data-tab="'+route+'"]');
  assert.equal(await js('document.querySelector("#main").dataset.page'),route);
  assert.ok(await noHorizontal(),route+' has horizontal overflow');
  if(route==='Insights')assert.equal(await js('getComputedStyle(document.querySelector(".insight-bento")).gridTemplateColumns.split(" ").length'),4);
 }
 await button('Right-to-left layout preview');
 await wait(()=>js('document.documentElement.dir==="rtl"'));
 assert.ok((await rect('#tabs')).left>=(await rect('#main')).right);
 await button('Right-to-left layout preview');
 await wait(()=>js('document.documentElement.dir==="ltr"'));
 await metrics(900,640);
 assert.ok((await rect('#tabs')).width<200);
 assert.ok(await noHorizontal());
 await metrics(390,720,true);
 await click('#tabs [data-tab="Today"]');
 const mobileNav=await rect('#tabs');
 assert.equal(await js('getComputedStyle(document.querySelector("#tabs")).position'),'fixed');
 assert.ok(mobileNav.width>320&&mobileNav.top>630&&await noHorizontal());
 await click('#tabs [data-tab="Settings"]');
 await button('Edit setup preferences');
 await wait(()=>js('document.querySelector("#sheet").open'));
 assert.ok((await rect('#sheet')).width<=390&&await noHorizontal());
 await snap('Loom mobile setup 390');
 console.log('Loom layout passed: 1366×500 dark setup, 1440 desktop/all tabs, RTL, 900 breakpoint, 390 mobile/setup.');
}finally{
 ws?.close();
 chrome.kill();server.kill();
}
