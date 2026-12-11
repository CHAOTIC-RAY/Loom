import {completeWelcomeName} from './setup-browser-fixture.mjs';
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
 await wait(()=>js('["Welcome","Setup"].includes(document.querySelector("#main").dataset.page)'));
 if(await js('document.querySelector("#main").dataset.page==="Welcome"')){await button('Skip tour');await completeWelcomeName(js);}
 await wait(()=>js('document.querySelector("#main").dataset.page==="Setup"'));
 await button('Skip setup');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 await wait(()=>js('document.querySelector(".loom-center-art")?.naturalWidth>0'));
 assert.equal(await js('document.querySelector(".loom-mascot-weave")'),null);
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-center-hit")).insetBlockEnd'),'18px');
 const atTop=await rect('.loom-center-art');
 assert.ok(atTop.bottom<791);
 await snap('Loom - Today');
 await js('(()=>{const e=document.createElement("div");e.id="test-scroll-space";e.style.height="260px";document.querySelector("#main").append(e);scrollTo(0,120)})()');await wait(()=>js('Number(document.querySelector("#tabs").style.getPropertyValue("--loom-center-scroll"))>.85'));
 assert.ok((await rect('.loom-center-art')).height<atTop.height);
 await js('document.querySelector("#test-scroll-space").remove();scrollTo(0,0)');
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
 const initialOutline=await js('document.querySelector(".loom-flower-outline").getAttribute("d")');
 await wait(async()=>await js('getComputedStyle(document.querySelector(".loom-flower-layer")).transform')!==initial);
 await wait(async()=>await js('document.querySelector(".loom-flower-outline").getAttribute("d")')!==initialOutline);
 await button('Pause');
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-flower-layer")).animationPlayState'),'paused');
 await button('Resume');
 await wait(()=>js('document.querySelector(".loom-meditation-cue").textContent==="Breathe out gently"'));
 await snap('Loom - Flower opened');
 if(process.env.LOOM_MEDITATION_FRAMES){
  const dir=process.env.LOOM_MEDITATION_FRAMES;
  await mkdir(dir,{recursive:true});await button('Pause');
  for(let i=0;i<360;i++){
   const t=i*1000/15;
   await js(`import('./loom-meditation.js').then(m=>{const t=${t},bloom=document.querySelector('.loom-meditation-bloom'),art=m.flowerFrame(t);
    bloom.querySelector('.loom-flower-outline').setAttribute('d',art.d);
    bloom.querySelectorAll('stop').forEach((s,j)=>s.setAttribute('stop-color',art.colors[j]));
    bloom.style.setProperty('--loom-shift-glow',art.glow);
    for(const a of bloom.getAnimations({subtree:true})){a.pause();a.currentTime=t}
    document.querySelector('.loom-meditation-cue').textContent=m.breathingCue(t);
    document.querySelector('.loom-meditation-time').textContent=t<1000?'1:00':'0:'+String(60-Math.floor(t/1000)).padStart(2,'0');
    document.querySelector('.loom-meditation-controls .primary').textContent='Pause';
    return true})`);
   if(i%120===0)await snap(['Loom - Rose','Loom - Lotus','Loom - Daisy'][i/120]);
   const img=await cdp('Page.captureScreenshot',{format:'jpeg',quality:90});
   await writeFile(join(dir,'frame-'+String(i).padStart(3,'0')+'.jpg'),Buffer.from(img.data,'base64'));
  }
  await js(`(()=>{document.querySelector('.loom-meditation-controls .primary').textContent='Resume';
   for(const a of document.querySelector('.loom-meditation-bloom').getAnimations({subtree:true})){a.currentTime=0;a.play()}
   return true})()`);
  await button('Resume');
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
 assert.equal(await js('!!document.querySelector("[data-tool=petals],[data-petals-shortcut]")'),false);
 await snap('Loom - Tools');
 await click('[data-tab=Today]');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 await wait(()=>js('document.querySelector(".loom-petals-shortcut-count")?.textContent==="0 days"'));
 const streakLink=await rect('[data-petals-shortcut]');
 assert.ok(await js('!!document.elementFromPoint('+((streakLink.left+streakLink.right)/2)+','+((streakLink.top+streakLink.bottom)/2)+')?.closest("[data-petals-shortcut]")'));
 // Enter a historical period using the ordinary Today editor. The log stays on
 // the selected date and earns only today's petal without a second button.
 await button('Log period');
 await js('import("./model.js").then(m=>{const day=m.shift(m.dateKey(),-2);for(const name of ["start","end"])document.querySelector("#sheet [name="+name+"]").value=day;})');
 await button('Save dates');
 await wait(()=>js('!document.querySelector("#sheet").open&&document.querySelector(".loom-petals-shortcut-count")?.textContent==="1 day"'));
 assert.ok(await js('Promise.all([import("./storage.js"),import("./model.js")]).then(async ([s,m])=>(await s.read()).periods[0].start===m.shift(m.dateKey(),-2)&&(await s.readPetals()).join()===m.dateKey())'));
 await click('[data-petals-shortcut]');
 await wait(()=>js('document.querySelector("#sheet[open] .loom-petals .loom-petals-count")?.textContent==="1 day"'));
 assert.deepEqual(await js('[...document.querySelectorAll(".loom-petals .loom-petals-count")].map(x=>x.textContent)'),['1 day','1 day']);
 assert.equal(await js('document.querySelector(".loom-petals .primary").disabled'),true);
 assert.equal(await js('document.querySelectorAll(".loom-petals-week [data-stamped=true]").length'),1);
 await snap('Loom - Petals Streak');
 await button('Close');await wait(()=>js('!document.querySelector("#sheet").open'));
 assert.equal(await js('document.querySelector(".loom-petals-shortcut-count").textContent'),'1 day');
 await click('[data-tab=Insights]');
 await wait(()=>js('document.querySelector(".loom-petals-shortcut-count")?.textContent==="1 day"'));
 await click('[data-petals-shortcut]');
 await wait(()=>js('document.querySelector(".loom-petals .primary")?.textContent==="Checked in today"'));
 await button('Close');await wait(()=>js('!document.querySelector("#sheet").open'));

 await click('[data-tab=Tools]');
 await button('Meditation');await wait(()=>js('!!document.querySelector("#sheet[open] .loom-meditation")'));
 await button('Close');await wait(()=>js('!document.querySelector("#sheet").open'));
 await button('Settings');await wait(()=>js('document.querySelector("#main").dataset.page==="Settings"'));
 assert.equal(await js('document.querySelector("[data-tab=Tools]").getAttribute("aria-current")'),'page');
 await button('Back to Tools');
 await button('Night Sounds');
 await wait(()=>js('!!document.querySelector("#main[data-page=NightSounds] .loom-night-sounds")'));
 await js('Array.from(document.querySelectorAll(".night-sounds-layer-toggle")).forEach(button=>{if((button.getAttribute("aria-pressed")==="true")!==["Window Rain","Moonlit Keys"].includes(button.getAttribute("aria-label")))button.click()})');
 await js('(()=>{const s=document.querySelector(".night-sounds-timer-label select");s.value="15";s.dispatchEvent(new Event("change"));})()');
 await button('Play Night Sounds');
 await wait(()=>js('document.querySelector(".night-sounds-status").textContent==="Playing 2 layers"'));
 assert.ok(await js('document.querySelector(".night-sounds-countdown").textContent.startsWith("14:")||document.querySelector(".night-sounds-countdown").textContent==="15:00"'));
 await snap('Loom - Night Sounds');
 await button('Back to Tools');await wait(()=>js('document.querySelector("#main").dataset.page==="Tools"'));
 assert.equal(await js('document.querySelector(".loom-tools").dataset.soundPlaying'),'true');
 await click('[data-tab=Guides]'); await click('[data-tab=Tools]');
 assert.equal(await js('document.querySelector(".loom-tools").dataset.soundPlaying'),'true');
 await button('Night Sounds');
 await wait(()=>js('!!document.querySelector("#main[data-page=NightSounds] .loom-night-sounds")'));
 await button('Stop mix');await button('Back to Tools');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Tools"'));
 assert.equal(await js('document.querySelector(".loom-tools").dataset.soundPlaying'),'false');
 await button('Quiet Games');await wait(()=>js('!!document.querySelector("#sheet[open] .loom-quiet-games")'));
 await snap('Loom - Quiet Games');
 const gameFitProblems=[];
 const colorPage=async id=>{await click('#sheet [data-color-page='+id+']');await wait(()=>js('!!document.querySelector(".quiet-games-color-paper")'));};
 const colorLibrary=async()=>{assert.equal(await js('window.loomBack()'),true);await wait(()=>js('!!document.querySelector("#sheet [data-color-page]")'));};
 const gamesFit=async(name)=>{
  await js('Array.from(document.querySelectorAll(".quiet-games-choice")).find(b=>b.getAttribute("aria-label").startsWith('+JSON.stringify(name)+')).click()');
  if(name==='Flower Coloring'){await wait(()=>js('!!document.querySelector("#sheet [data-color-page]")'));await colorPage('quick-flower');}
  else await wait(()=>js('document.querySelector(".quiet-games-heading h3")?.textContent==='+JSON.stringify(name)));
  for(const [w,h] of [[320,480],[360,640],[740,355]]){
   await metrics(w,h,true);
   const layout=await js(`(()=>{const sheet=document.querySelector("#sheet"),view=sheet.querySelector(".quiet-games-view");
    const max=Math.max(...[...view.querySelectorAll("button")].filter(b=>!b.hidden&&b.getClientRects().length).map(b=>b.getBoundingClientRect().bottom));
    return {viewport:innerHeight,max,scroll:sheet.scrollHeight,client:sheet.clientHeight};})()`);
   if(layout.max>layout.viewport+2||layout.scroll>layout.client+3)gameFitProblems.push({name,w,h,layout});
  }
  await metrics(393,791,true);if(name==='Flower Coloring')await colorLibrary();await click('.quiet-games-back');
 };
 for(const name of ["Flower Coloring","Shade Garden","Petal Loops","Dream Grove","Garden Path","Petal Pairs"])await gamesFit(name);
 assert.deepEqual(gameFitProblems,[]);


 assert.equal(await js('document.querySelectorAll(".quiet-games-choice").length'),6);
 for(const name of ["Shade Garden","Petal Loops","Dream Grove"]){
  await js('Array.from(document.querySelectorAll(".quiet-games-choice")).find(b=>b.getAttribute("aria-label").startsWith('+JSON.stringify(name)+')).click()');
  await wait(()=>js('document.querySelector(".quiet-games-heading h3")?.textContent==='+JSON.stringify(name)));
  assert.ok(await js('document.querySelector(".quiet-games-view").querySelectorAll("button").length>4'));
  const screen=await rect('#sheet');assert.equal(screen.y,0);assert.equal(screen.height,791);assert.equal(screen.width,393);
  await snap('Loom - '+name);
  if(name==='Petal Loops'){
   assert.equal(await js('window.loomBack()'),true);
   await wait(()=>js('!!document.querySelector("#sheet[open] .loom-quiet-games[data-screen=menu]")'));
   assert.ok(await js('document.activeElement.getAttribute("aria-label").startsWith("Petal Loops")'));
  }else await click('.quiet-games-back');
 }

 await click('.quiet-games-choice');
 await wait(()=>js('!!document.querySelector("#sheet [data-color-page]")'));
 assert.ok(await js('new Set([...document.querySelectorAll("#sheet [data-color-page]")].map(x=>x.dataset.colorPage)).size>=20'));
 await snap('Loom - Coloring library');
 await colorPage('quick-flower');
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
 await colorLibrary(); await colorPage('peony-mandala');
 assert.ok(await js('document.querySelectorAll(".quiet-games-color-paper [data-region]").length>115'));
 const point=await js(`(()=>{for(const piece of document.querySelectorAll(".quiet-games-color-paper [data-region]")){
  const b=piece.getBBox(),matrix=piece.getScreenCTM();
  if(b.width<12||b.height<12)continue;
  for(const x of [.5,.35,.65])for(const y of [.5,.35,.65]){
   const local=new DOMPoint(b.x+b.width*x,b.y+b.height*y);
   if(!piece.isPointInFill(local))continue;
   const p=local.matrixTransform(matrix);
   if(document.elementFromPoint(p.x,p.y)===piece)return {x:p.x,y:p.y,index:piece.dataset.region};
  }
 }return null})()`);
 assert.ok(point);
 for(const type of ['mousePressed','mouseReleased'])await cdp('Input.dispatchMouseEvent',{type,x:point.x,y:point.y,button:'left',clickCount:1});
 assert.notEqual(await js('document.querySelectorAll(".quiet-games-color-paper [data-region]")['+point.index+'].getAttribute("fill")'),'#fff7ee');
 await button('Zoom in');
 assert.equal(await js('document.querySelector(".quiet-games-color-paper").dataset.zoomed'),'true');
 assert.ok(await js('document.querySelector(".quiet-games-color-paper").scrollWidth>document.querySelector(".quiet-games-color-paper").clientWidth'));
 await button('Zoom out');
 const tint=()=>js(`(()=>{const parts=[...document.querySelectorAll(".quiet-games-color-paper [data-region]")],colors=[...document.querySelectorAll(".quiet-games-swab")];for(let i=4;i<parts.length;i+=6){colors[Math.floor(i/6)%6].click();parts[i].dispatchEvent(new MouseEvent("click",{bubbles:true}));}return new Set(parts.map(p=>p.getAttribute("fill"))).size})()`);
 assert.ok(await tint()>=3);
 await snap('Loom - Peony Mandala');
 await colorLibrary(); await colorPage('moon-garden');
 assert.ok(await js('[...document.querySelectorAll(".quiet-games-color-paper [data-region]")].every(p=>p.getAttribute("fill")==="#fff7ee")'));
 assert.ok(await tint()>=3);
 await snap('Loom - Moon Garden');
 await button('Replay coloring');
 await wait(()=>js('document.querySelector(".quiet-games-color [role=status]").textContent==="Replay complete."'));
 if(process.env.LOOM_MEDITATION_SHOTS){
  const output=join(process.env.LOOM_MEDITATION_SHOTS,'loom-coloring-replay.webm');
  await rm(output,{force:true});await button('Save replay video');
  const video=await wait(async()=>{const a=await readFile(output);return a.length>256&&a});
  assert.deepEqual([...video.subarray(0,4)],[0x1a,0x45,0xdf,0xa3]);
  await writeFile(join(process.env.LOOM_MEDITATION_SHOTS,'Loom - Moon Garden replay.webm'),video);
 }
 await colorLibrary(); await colorPage('peony-mandala');
 assert.ok(await js('[...document.querySelectorAll(".quiet-games-color-paper [data-region]")].some(p=>p.getAttribute("fill")!=="#fff7ee")'));
 await colorLibrary();
 console.log('Illustrated coloring passed: actual pointer targeting, zoom, independent pages, replay and video encoding.');
 assert.equal(await js('window.loomBack()'),true);
 await wait(()=>js('!!document.querySelector("#sheet[open] .loom-quiet-games[data-screen=menu]")'));
 assert.equal(await js('window.loomBack()'),true);
 await wait(()=>js('!document.querySelector("#sheet").open'));
 await click('[data-tab=Insights]');
 await wait(()=>js('document.querySelector(".loom-game-history")?.textContent.includes("Flower Coloring")'));
 console.log('Tools passed: settings navigation, fullscreen meditation, two audio layers and timer, mix persists across tabs, Games, ordered coloring replay and browser video export.');
 await js(`(()=>{const u=window.updateTest={version:'',stage:'idle',previews:false,auto:false,calls:[]};
  window.LoomAndroid={installedVersion:()=>'0.1.32',updatesSupported:()=>true,availableVersion:()=>u.version,availableUpdateBytes:()=>830000,
   availableIsPreview:()=>u.previews,updateDownloadState:()=>u.stage,setAutomaticUpdateChecks:enabled=>u.calls.push(['auto',enabled]),
   checkForUpdates:manual=>{u.calls.push(['check',manual]);setTimeout(()=>{u.version='0.1.33';loomUpdateResult('available',u.version)},15);return 'started'},
   automaticUpdateDownloads:()=>u.auto,setAutomaticUpdateDownloads:v=>{u.auto=v},updatePreviews:()=>u.previews,setUpdatePreviews:v=>{u.previews=v;return true},
   downloadAvailableUpdate:allow=>{u.calls.push(['download',allow]);if(!allow)return 'metered';u.stage='downloading';setTimeout(()=>{u.stage='ready';loomUpdateResult('ready',u.version)},25);return 'started'},
   installAvailableUpdate:()=>{u.calls.push(['install']);return 'permission'}};
 })()`);
 await click('[data-tab=Tools]');await button('Settings');
 await wait(()=>js('!!document.querySelector("#loom-update-check")'));
 assert.equal(await js('document.querySelector("button[data-setting=autoCheck]").getAttribute("aria-pressed")'),'true');
 await button('Include test releases');
 await wait(()=>js('document.querySelector("#loom-update-state").textContent.includes("0.1.33")'));
 assert.equal(await js('updateTest.previews'),true);
 assert.equal(await js('updateTest.calls.filter(x=>x[0]==="download").length'),0);
 await button('Download in Loom');
 await wait(()=>js('document.querySelector("#sheet[open] #sheet-title")?.textContent==="Use a metered connection?"'));
 await button('Download update');
 await wait(()=>js('!document.querySelector("#loom-update-install").hidden'));
 assert.deepEqual(await js('updateTest.calls.filter(x=>x[0]==="download")'),[['download',false],['download',true]]);
 assert.equal(await js('updateTest.calls.filter(x=>x[0]==="install").length'),0);
 await button('Install update');
 await wait(()=>js('document.querySelector("#loom-update-state").textContent.includes("Android Settings")'));
 assert.equal(await js('updateTest.calls.filter(x=>x[0]==="install").length'),1);
 await snap('Loom - Android updates');
 console.log('Android update Settings passed: default release checks, preview selection, metered approval, downloaded status, and explicit OS install handoff.');
 console.log('Meditation passed: app entry, mascot placement and shrink, four viewport sizes, animated breathing phase, pause, background pause, restart, reduced motion, close and focus return.');
}finally{
 ws?.close();
 const closed=new Promise(resolve=>chrome.once('exit',resolve));
 chrome.kill();server.kill();
 await Promise.race([closed,delay(1200)]);
 await rm(profile,{recursive:true,force:true,maxRetries:2}).catch(()=>{});
}
