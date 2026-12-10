import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39493, debug=39494;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-bloom-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
const chrome=spawn(process.env.CHROME||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'chromium'),[
 '--headless=new',...(process.platform==='linux'?['--no-sandbox']:[]),'--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync',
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
const button=text=>js('(()=>{const b=Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+'||b.getAttribute("aria-label")==='+JSON.stringify(text)+');b.focus();b.click()})()');
const rect=selector=>js('document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect().toJSON()');
const noHorizontal=()=>js('document.documentElement.scrollWidth <= document.documentElement.clientWidth+1');
async function snap(name){
 if(process.env.LOOM_MEDITATION_SHOTS){
  const r=await cdp('Page.captureScreenshot',{format:'png'});
  await writeFile(join(process.env.LOOM_MEDITATION_SHOTS,name+'.png'),Buffer.from(r.data,'base64'));
 }
}

try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');
 const media=(color,motion='no-preference')=>cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:color},{name:'prefers-reduced-motion',value:motion}]});
 if(process.env.LOOM_MEDITATION_SHOTS)await mkdir(process.env.LOOM_MEDITATION_SHOTS,{recursive:true});
 await metrics(393,791,true);await media('dark');
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('document.querySelector("#main").dataset.page==="Setup"'));
 await button('Skip setup');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 await wait(()=>js('document.querySelector(".loom-center-art")?.naturalWidth>0'));
 assert.equal(await js('document.querySelector(".loom-mascot-weave")'),null);
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-center-hit")).insetBlockEnd'),'18px');
 const atTop=await rect('.loom-center-art');
 assert.ok(atTop.bottom<791);
 await snap('Loom - Today');
 await js('scrollTo(0,120)');await wait(()=>js('Number(document.querySelector("#tabs").style.getPropertyValue("--loom-center-scroll"))>.85'));
 assert.ok((await rect('.loom-center-art')).height<atTop.height);
 await js('scrollTo(0,0)');
 await click('#loom-center-tab'); await button('Meditate with Loom');
 await wait(()=>js('document.querySelector("#sheet").open'));
 async function fits(w,h){
  const box=await rect('#sheet');
  assert.equal(Math.round(box.width),w);assert.equal(Math.round(box.height),h);
  assert.equal(box.y,0);
  assert.equal(await js('getComputedStyle(document.querySelector("#sheet")).overflowX'),"hidden");
  assert.ok((await rect('.loom-meditation-controls')).bottom<=h);
 }
 await fits(393,791);await snap('Loom - Fullscreen meditation');
 await js('document.querySelector("#loom-meditation-duration").value="1";document.querySelector("#loom-meditation-duration").dispatchEvent(new Event("change"))');
 assert.equal(await js('document.querySelector(".loom-meditation-time").textContent'),'1:00');
 await button('Start');

 await wait(()=>js('document.querySelector(".loom-meditation-cue").textContent==="Breathe in gently"'));
 const initial=await js('getComputedStyle(document.querySelector(".loom-flower-layer")).transform');
 await delay(400);
 assert.notEqual(await js('getComputedStyle(document.querySelector(".loom-flower-layer")).transform'),initial);
 await button('Pause');
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-flower-layer")).animationPlayState'),'paused');
 await button('Resume');
 await wait(()=>js('document.querySelector(".loom-meditation-cue").textContent==="Breathe out gently"'));
 await snap('Loom - Flower opened');
 if(process.env.LOOM_MEDITATION_FRAMES){
  const dir=process.env.LOOM_MEDITATION_FRAMES;
  await mkdir(dir,{recursive:true});
  for(let i=0;i<160;i++){
   const t=i*50;
   await js('(()=>{for(const a of document.querySelector(".loom-meditation-bloom").getAnimations({subtree:true})){a.pause();a.currentTime='+t+'}document.querySelector(".loom-meditation-cue").textContent="'+(t<4000?'Breathe in gently':'Breathe out gently')+'";return true})()');
   const img=await cdp('Page.captureScreenshot',{format:'jpeg',quality:90});
   await writeFile(join(dir,'frame-'+String(i).padStart(3,'0')+'.jpg'),Buffer.from(img.data,'base64'));
  }
 }
 await js('Object.defineProperty(document,"hidden",{configurable:true,value:true});document.dispatchEvent(new Event("visibilitychange"));delete document.hidden');
 assert.equal(await js('document.querySelector(".loom-meditation").dataset.running'),'false');
 await button('End session');
 assert.equal(await js('document.querySelector(".loom-meditation-time").textContent'),'1:00');
 await metrics(320,560,true);await fits(320,560);
 await metrics(740,390,true);await fits(740,390);
 await metrics(1280,800,false);await fits(1280,800);
 await metrics(393,791,true);await media('light','reduce');
 await button('Start');
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-flower-layer")).animationName'),'none');
 await button('Close');
 await wait(()=>js('!document.querySelector("#sheet").open'));
 await wait(()=>js('document.activeElement.textContent.trim()==="Meditate with Loom"'));

 await click('[data-tab=Tools]');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Tools"'));
 assert.equal(await js('document.querySelectorAll("[data-tab=Settings]").length'),0);
 assert.equal(await js('document.querySelectorAll(".loom-tool-card").length'),4);
 await snap('Loom - Tools');
 await button('Meditation');await wait(()=>js('!!document.querySelector("#sheet[open] .loom-meditation")'));
 await button('Close');await wait(()=>js('!document.querySelector("#sheet").open'));
 await button('Settings');await wait(()=>js('document.querySelector("#main").dataset.page==="Settings"'));
 assert.equal(await js('document.querySelector("[data-tab=Tools]").getAttribute("aria-current")'),'page');
 await button('Back to Tools');
 await button('Night Sounds');
 await wait(()=>js('!!document.querySelector("#sheet[open] .loom-night-sounds")'));
 await js('Array.from(document.querySelectorAll(".night-sounds-layer-toggle")).forEach(button=>{if((button.getAttribute("aria-pressed")==="true")!==["Window Rain","Moonlit Keys"].includes(button.getAttribute("aria-label")))button.click()})');
 await js('(()=>{const s=document.querySelector(".night-sounds-timer-label select");s.value="15";s.dispatchEvent(new Event("change"));})()');
 await button('Play mix');
 await wait(()=>js('document.querySelector(".night-sounds-status").textContent==="Playing 2 layers"'));
 assert.ok(await js('document.querySelector(".night-sounds-countdown").textContent.startsWith("14:")||document.querySelector(".night-sounds-countdown").textContent==="15:00"'));
 await snap('Loom - Night Sounds');
 await button('Close');await wait(()=>js('!document.querySelector("#sheet").open'));
 assert.equal(await js('document.querySelector(".loom-tools").dataset.soundPlaying'),'true');
 await click('[data-tab=Guides]'); await click('[data-tab=Tools]');
 assert.equal(await js('document.querySelector(".loom-tools").dataset.soundPlaying'),'true');
 await button('Night Sounds');
 await wait(()=>js('!!document.querySelector("#sheet[open] .loom-night-sounds")'));
 await button('Stop mix');await button('Close');
 await wait(()=>js('!document.querySelector("#sheet").open'));
 assert.equal(await js('document.querySelector(".loom-tools").dataset.soundPlaying'),'false');
 await button('Quiet Games');await wait(()=>js('!!document.querySelector("#sheet[open] .loom-quiet-games")'));
 await snap('Loom - Quiet Games');

 assert.equal(await js('document.querySelectorAll(".quiet-games-choice").length'),6);
 for(const name of ["Shade Garden","Petal Loops","Dream Grove"]){
  await js('Array.from(document.querySelectorAll(".quiet-games-choice")).find(b=>b.getAttribute("aria-label").startsWith('+JSON.stringify(name)+')).click()');
  await wait(()=>js('document.querySelector(".quiet-games-heading h3")?.textContent==='+JSON.stringify(name)));
  assert.ok(await js('document.querySelector(".quiet-games-view").querySelectorAll("button").length>4'));
  await snap('Loom - '+name);
  await button('‹ All games');
 }

 await click('.quiet-games-choice');
 await wait(()=>js('!!document.querySelector(".quiet-games-color-paper")'));
 const edited=await js('(()=>{const cells=[...document.querySelectorAll(".quiet-games-color-paper [role=button]")];const swatches=[...document.querySelectorAll(".quiet-games-swab")];const next=i=>cells[i].dispatchEvent(new MouseEvent("click",{bubbles:true}));for(let i=0;i<6;i++){swatches[i%4].click();next(i)}return cells.slice(0,6).map(x=>x.getAttribute("fill"))})()');
 assert.ok(new Set(edited).size>1);
 await snap('Loom - Flower coloring');
 await button('Replay coloring');await wait(()=>js('document.querySelector(".quiet-games-color [role=status]").textContent==="Replay complete."'));
 assert.deepEqual(await js('Array.from(document.querySelectorAll(".quiet-games-color-paper [role=button]")).slice(0,6).map(x=>x.getAttribute("fill"))'),edited);
 if(process.env.LOOM_MEDITATION_SHOTS){
  await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:process.env.LOOM_MEDITATION_SHOTS});
  const output=join(process.env.LOOM_MEDITATION_SHOTS,'loom-coloring-replay.webm');
  await rm(output,{force:true});
  await button('Save replay video');
  const decoded=await wait(async()=>{const a=await readFile(output);return a.length>256&&a});
  assert.deepEqual([...decoded.subarray(0,4)],[0x1a,0x45,0xdf,0xa3]);
 }
 await button('Close');
 await wait(()=>js('!document.querySelector("#sheet").open'));
 console.log('Tools passed: settings navigation, fullscreen meditation, two audio layers and timer, mix persists across tabs, Games, ordered coloring replay and browser video export.');
 console.log('Meditation passed: app entry, mascot placement and shrink, four viewport sizes, animated breathing phase, pause, background pause, restart, reduced motion, close and focus return.');
}finally{
 ws?.close();
 const closed=new Promise(resolve=>chrome.once('exit',resolve));
 chrome.kill();server.kill();
 await Promise.race([closed,delay(1200)]);
 await rm(profile,{recursive:true,force:true,maxRetries:2}).catch(()=>{});
}
