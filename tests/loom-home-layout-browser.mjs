import {completeWelcomeName} from './setup-browser-fixture.mjs';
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
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'no-preference'}]});
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('["Welcome","Setup"].includes(document.querySelector("#main").dataset.page)'));
 if(await js('document.querySelector("#main").dataset.page==="Welcome"')){await button('Skip tour');await completeWelcomeName(js);}
 await wait(()=>js('document.querySelector("#main").dataset.page==="Setup"'));
 assert.ok(await js('!!document.querySelector("#loom-setup-memory-text")'));
 assert.equal(await js('!!document.querySelector(".loom-profile-reply,.loom-profile-sender")'),false);
 await button('Skip setup');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 assert.ok(await js('import("./mascot-pixels.js").then(m=>m.getSpriteKernel()).then(Boolean)'));
 await js('document.fonts.ready.then(()=>true)');
 const mascot=()=>js('(()=>{const s=document.querySelector(".loom-center-hit"),img=s?.querySelector("img");return img?.naturalWidth>0&&img.src.endsWith("/peony.webp")&&!s.querySelector("canvas")&&getComputedStyle(img).animationName==="loom-center-breathe"})()');
 const bodyAlpha=()=>js('(()=>{const image=document.querySelector(".loom-center-hit img");const paint=document.createElement("canvas");paint.width=paint.height=32;const ctx=paint.getContext("2d");ctx.drawImage(image,0,0,32,32);return ctx.getImageData(15,15,1,1).data[3]})()');
 await wait(mascot);
 assert.ok(await bodyAlpha()>240);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'reduce'}]});
 await wait(()=>js('getComputedStyle(document.querySelector(".loom-center-hit img")).animationName==="none"'));
 assert.ok(await bodyAlpha()>240);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'no-preference'}]});
 await wait(mascot);
 for(const [w,h] of [[320,480],[320,568],[360,640],[393,791],[430,892],[740,355],[768,950],[1024,768],[1440,900]]){
  const compact=w<900;
  await metrics(w,h,compact);
  await js('scrollTo(0,0)');
  await wait(()=>js('document.querySelector("#tabs").dataset.layout==='+JSON.stringify(compact?"center":"rail")));
  await delay(100);
  assert.ok(await noHorizontal());
  if(compact){
   await wait(()=>js('!!document.querySelector(".loom-center-art:not([hidden])")'));
   const badge=await rect('.loom-center-art:not([hidden])'),nav=await rect('#tabs');
   const faceY=badge.top+badge.height*.65,faceX=(badge.left+badge.right)/2;
   assert.ok(badge.width>=86&&Math.abs(faceX-w/2)<2,JSON.stringify({w,h,badge}));
   assert.ok(faceY<nav.top&&faceY>0,JSON.stringify({w,h,faceY,nav}));
   assert.ok(await js('document.elementFromPoint('+faceX+','+faceY+').closest(".loom-center-tab")!==null'));
   assert.deepEqual(await js('[...document.querySelectorAll("#tabs .tab")].map(x=>x.dataset.tab)'),['Insights','Guides','Today','Journal','Tools']);
   assert.equal(await js('getComputedStyle(document.querySelector(".bloom-garden")).display'),'none');
   await wait(()=>js('!document.querySelector(".loom-center-prompt").hidden'));
   assert.equal(await js('getComputedStyle(document.querySelector(".bloom-week-panel")).backgroundColor'),"rgba(0, 0, 0, 0)");
   assert.equal(await js('getComputedStyle(document.querySelector(".bloom-week-panel")).borderTopWidth'),"0px");
   assert.equal(await js('document.querySelectorAll(".bloom-week-panel .day").length'),7);
   const bubble=await rect('.loom-center-prompt');
   assert.ok(bubble.width>110&&bubble.bottom<=badge.top+30&&bubble.top>0,JSON.stringify({w,h,bubble,badge,nav,y:await js("scrollY")}));
   if(w===393)await snap('Loom - Clean Today');
   assert.equal(await js('!!document.querySelector(".bloom-week-head,.bloom-summary-detail,.loom-daily-for-you-foot,.loom-featured-home small")'),false);
   // Natural scroll reaches both guide buttons, then a test-only spacer
   // guarantees enough distance to exercise the full motion at tall sizes.
   await js('scrollTo({top:document.documentElement.scrollHeight,behavior:"instant"})');
   await wait(()=>js('document.querySelector(".loom-today-more").dataset.revealed==="true"'));
   await delay(240);
   assert.deepEqual(await js('[...document.querySelectorAll("[data-today-action]")].map(el=>el.dataset.todayAction)'),['write','meditate']);
   assert.ok(await js('Array.from(document.querySelectorAll("[data-today-action]"),el=>{const b=el.getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest("button")===el}).every(Boolean)'),w+'x'+h+' Today actions must clear the dock');
   await js('document.querySelector(".loom-featured-home").scrollIntoView({block:"center",behavior:"instant"})');
   await delay(110);
   assert.ok(await js('Array.from(document.querySelectorAll(".loom-featured-home button"),el=>{const b=el.getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest("button")===el}).every(Boolean)'),w+'x'+h+' featured buttons must clear the dock');
   await js('(()=>{const e=document.createElement("div");e.id="test-scroll-space";e.style.height="260px";e.setAttribute("aria-hidden","true");document.querySelector("#main").append(e);scrollTo(0,0)})()');
   await wait(()=>js('!document.querySelector(".loom-center-prompt").hidden'));
   await js('scrollTo(0,18)');
   await wait(()=>js('Number(document.querySelector("#tabs").style.getPropertyValue("--loom-center-prompt-alpha"))<.98'));
   assert.ok(!(await js('document.querySelector(".loom-center-prompt").hidden')));
   await js('scrollTo(0,70)');
   await wait(()=>js('document.querySelector(".loom-center-prompt").hidden'));
   const mid=await rect('.loom-center-art:not([hidden])');
   await js('scrollTo(0,160)');
   await wait(()=>js('document.querySelector("#tabs").style.getPropertyValue("--loom-center-scroll")==="1"'));
   const small=await rect('.loom-center-art:not([hidden])'),dock=await rect('#tabs');
   assert.ok(mid.width<badge.width&&mid.width>small.width);
   assert.ok(small.width<badge.width*.53&&Math.abs(nav.top-dock.top)<1);
   await js('scrollTo(0,0)');
   await wait(()=>js('!document.querySelector(".loom-center-prompt").hidden'));
   assert.ok(Math.abs((await rect('.loom-center-art:not([hidden])')).width-badge.width)<1);
   await js('document.querySelector("#test-scroll-space").remove()');
   console.log(w+'x'+h+': mascot shrinks and speech hides, then both return');
  }else{
   assert.equal(await js('!!document.querySelector(".loom-center-tab")'),false);
   const art=await rect('.bloom-stage :is(canvas,img):not([hidden])');
   assert.ok(art.top+art.height*.78<h);
  }
 }
 await metrics(393,791,true);
 await wait(()=>js('!!document.querySelector(".loom-center-tab")'));
 await click(".bloom-week .day:not([aria-current=date])");
 assert.equal(await js('!!document.querySelector(".bloom-week .day:not([aria-current=date])[aria-pressed=true]")'),true);
 await click(".bloom-week .day[aria-current=date]");
 await js('window.loomTestTabs=Array.from(document.querySelectorAll("#tabs .tab"))');
 await js('(()=>{const b=name=>document.querySelector("[data-tab="+name+"]").click();b("Guides");b("Journal");b("Tools");b("Today")})()');
 assert.ok(await js('loomTestTabs.every((b,i)=>b===document.querySelectorAll("#tabs .tab")[i])'));
 assert.equal(await js('document.querySelector("#main").dataset.page'),'Today');
 assert.equal(await js('document.querySelectorAll(".loom-page-weave").length<=1'),true);
 await click('#tabs [data-tab="Insights"]');
 assert.equal(await js('!!document.querySelector(".loom-center-art,.loom-center-prompt:not([hidden])")'),false);
 assert.equal(await js('!!document.querySelector("[data-tab=Today] svg")'),true);
 assert.equal(await js('!!document.querySelector(".loom-reading-dock-mascot")'),true);
 await delay(280);await snap('Loom 0.1.30 - Insights');
 await click('#tabs [data-tab="Today"]');
 assert.equal(await js('document.querySelector("#main").dataset.page'),'Today');
 await click('.loom-center-tab');
 assert.equal(await js('document.querySelector("#main").dataset.page'),'Checkin');
 await button('Meditate with Loom');
 assert.equal(await js('document.querySelector("#sheet h2").textContent'),'Petal breathing');
 await button('Start');await wait(()=>js('document.querySelector(".loom-meditation-cue").textContent.startsWith("Breathe in")'));
 await delay(950);await snap('Loom 0.1.30 - Petal meditation');
 await button('Pause');assert.match(await js('document.querySelector(".loom-meditation-cue").textContent'),/Paused/);
 await button('End session');assert.match(await js('document.querySelector(".loom-meditation-cue").textContent'),/Ready/);
 await js('window.loomBack()');await wait(()=>js('!document.querySelector("#sheet").open'));
 await js('history.back()');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 await wait(()=>js('document.activeElement.id==="loom-center-tab"'));
 await js('history.scrollRestoration="manual"');
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await delay(150);await js('(()=>{const e=document.createElement("div");e.style.height="260px";document.querySelector("#main").append(e);scrollTo(0,54)})()');
 await wait(()=>js('scrollY>18&&document.querySelector(".loom-center-prompt").hidden'));
 assert.equal(await js('document.querySelector("#tabs").style.getPropertyValue("--loom-center-scroll")'),'0');
 assert.equal(await js('document.querySelector(".loom-center-prompt").hidden'),true);
 await js('scrollTo(0,80)');
 await wait(()=>js('document.querySelector("#tabs").style.getPropertyValue("--loom-center-scroll")==="1"'));
 await js('Promise.all([import("./storage.js"),import("./model.js")]).then(([store,model])=>store.transact(d=>{d.entries[model.dateKey()]={mood:"Happy"}}))');
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('document.querySelector(".loom-center-prompt")?.textContent==="What made you smile?"'));
 await click('.loom-center-prompt');
 await wait(()=>js('!!document.querySelector("#journal-note")'));
 await js('window.loomBack()');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 await click('#tabs [data-tab="Tools"]');await click('[data-tool="settings"]');
 await button('Discreet Home');
 await wait(()=>js('document.querySelector("[data-setting=discreet]").getAttribute("aria-pressed")==="true"'));
 assert.equal(await js('!!document.querySelector("#settings-ask-loom")'),true);
 await click('#tabs [data-tab="Today"]');
 assert.equal(await js('document.querySelector(".loom-center-prompt").textContent'),'Ready to check in?');
 assert.equal(await js('!!document.querySelector("[data-petals-shortcut]")'),false);
 await click('#tabs [data-tab="Insights"]');
 assert.equal(await js('!!document.querySelector("[data-petals-shortcut]")'),false);
 await click('#tabs [data-tab="Tools"]');await click('[data-tool="settings"]');
 await button('Discreet Home');
 await wait(()=>js('document.querySelector("[data-setting=discreet]").getAttribute("aria-pressed")==="false"'));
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
