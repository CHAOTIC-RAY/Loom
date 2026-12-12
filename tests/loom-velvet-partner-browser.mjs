import assert from 'node:assert/strict';
import {newShare,encryptUpdate} from '../app/partner-crypto.js';
import {datesAccess} from '../app/loom-partner-dates-client.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const url='http://127.0.0.1:4427/';
const port=39772;
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-partner-bud-qa-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:'4427'},stdio:'ignore',windowsHide:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore',windowsHide:true});
async function until(fn,label,attempts=100){for(let i=0;i<attempts;i++){try{const v=await fn();if(v)return v}catch{}await pause(45)}throw Error(label)}
let cdp;
try{
 const t=await until(async()=>{const l=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return l.find(x=>x.type==='page')},'No browser target');
 cdp=new WebSocket(t.webSocketDebuggerUrl);await new Promise((r,x)=>{cdp.onopen=r;cdp.onerror=x});
 let id=0;const pending=new Map(), errors=[];
 cdp.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){const h=pending.get(d.id);pending.delete(d.id);if(d.error)h.reject(Error(d.error.message));else h.resolve(d.result)}else if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.text);
 else if(d.method==='Fetch.requestPaused'){
  const {requestId,request}=d.params;
  void api(JSON.parse(request.postData)).then(async res=>send('Fetch.fulfillRequest',{requestId,responseCode:res.status,
    responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(await res.text()).toString('base64')})).catch(error=>errors.push(error.message));
 }};
 const records=new Map(),storage={get:k=>records.get(k),put:(k,v)=>records.set(k,v),setAlarm:()=>{},deleteAll:()=>records.clear()};
 const relay=new PartnerShare({storage,blockConcurrencyWhile:fn=>fn()});
 const serverEnv={LOOM_PARTNER_RATE:{limit:async()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:x=>x,get:()=>relay}};
 async function api(payload){return handlePartnerShare(new Request(url+'api/partner-share',{method:'POST',headers:{Origin:new URL(url).origin,'Content-Type':'application/json'},body:JSON.stringify(payload)}),serverEnv)}
 const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});cdp.send(JSON.stringify({id,method,params}))});
 const evalJs=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};


 await send('Page.enable');await send('Runtime.enable');
 await until(async()=> (await fetch(url+'manifest.webmanifest')).ok,'Local server not ready');
 const metrics=(width,height,mobile)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
 const ready=page=>until(()=>evalJs('document.querySelector("#main")?.dataset.page==='+JSON.stringify(page)),page+' did not load');
 const click=selector=>evalJs('document.querySelector('+JSON.stringify(selector)+').click()');
 const textButton=(label)=>evalJs('Array.from(document.querySelectorAll("#main button,dialog[open] button")).find(b=>(b.getAttribute("aria-label")||b.textContent.trim())==='+JSON.stringify(label)+').click()');
 const rootCss=prop=>evalJs('getComputedStyle(document.documentElement).getPropertyValue('+JSON.stringify(prop)+').trim()');
 const change=(selector,value)=>evalJs('(()=>{const input=document.querySelector('+JSON.stringify(selector)+');input.value='+JSON.stringify(value)+';input.dispatchEvent(new Event("change",{bubbles:true}))})()');
 const dock='#tabs .loom-center-hit';
 await metrics(390,844,true);
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});
 await send('Page.navigate',{url:url+'manifest.webmanifest'});
 await until(()=>evalJs('location.href.startsWith('+JSON.stringify(url)+')'),'Local origin not loaded');
 await evalJs('(async()=>{const s=await import("/storage.js");await s.dismissWelcomeTour();await s.transact(d=>{d.settings.profile={goals:[],pillTracking:null,context:[],checkinStyle:null,completed:true};d.settings.theme="light"})})()');
 await send('Page.navigate',{url});await ready('Today');
 assert.equal(await rootCss('--accent'),'#913e62');
 assert.match(await evalJs('document.querySelector("#tabs img.loom-center-art").src'),/peony\.webp/);
 await click('[data-tab=Tools]');await ready('Tools');await click('[data-tool=settings]');await ready('Settings');
 await textButton('Partner sharing');await ready('Partner');await textButton('Preview partner mode');await ready('PartnerToday');
 const visibleVelvet=async(sel)=>until(()=>evalJs('document.querySelector('+JSON.stringify(sel)+')?.dataset.rendered==="velvet" && !document.querySelector('+JSON.stringify(sel+' canvas')+').hidden'),'Velvet Bud did not render: '+sel);
 await visibleVelvet(dock);
 for(const width of [320,390]){
  await metrics(width,760,true);
  assert.ok(await evalJs('(()=>{const boxes=[...document.querySelectorAll(".partner-today-view > :is(.partner-energy-card,.loom-daily-insight,.loom-couples-quiz-card)")].map(x=>x.getBoundingClientRect());return boxes.length===3&&boxes.every(x=>Math.abs(x.left-boxes[0].left)<1&&Math.abs(x.right-boxes[0].right)<1)&&boxes.slice(1).every((x,i)=>x.top-boxes[i].bottom>=11)&&document.documentElement.scrollWidth<=innerWidth})()'));
 }
 assert.equal(await evalJs('document.querySelector("#tabs [data-tab=Today]").getAttribute("aria-label")'),'Today, ask Ember');
 await click('#tabs [data-tab=Today]');
 assert.equal(await evalJs('document.querySelector(".partner-ember-chat[open] h1").textContent'),'Ask Ember');
 await evalJs('(()=>{const f=document.querySelector(".partner-ember-chat form");f.querySelector("input").value="What about my partner’s period today?";f.requestSubmit()})()');
 assert.match(await evalJs('document.querySelector(".partner-ember-thread").textContent'),/Your partner logged a period for today/);
 await evalJs('window.loomBack()');
 assert.equal(await evalJs('document.querySelector(".partner-ember-chat").open'),false);
 assert.equal(await rootCss('--accent'),'#922936');
 assert.match(await evalJs('document.querySelector("#tabs img.loom-center-art").src'),/velvet-bud-forward\.png/);
 assert.equal(await evalJs('document.querySelector("#tabs .loom-center-hit").dataset.expression'),'Tender');
 const frame=()=>evalJs('document.querySelector("#tabs canvas").toDataURL()');
 const moving=await frame();await pause(180);assert.notEqual(await frame(),moving);
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'},{name:'prefers-reduced-motion',value:'reduce'}]});
 await until(()=>evalJs('document.querySelector("#tabs canvas").dataset.still==="1"'),'Reduced motion did not pause the bud');
 const still=await frame();await pause(225);assert.equal(await frame(),still);
 await click('[data-tab=Tools]');await ready('PartnerTools');
 assert.deepEqual(await evalJs('[...document.querySelectorAll("[name=velvet-expression] option")].map(o=>o.value)'),['Joyful','Calm','Tender','Sleepy','Worried','Low energy']);
 await change('[name=velvet-expression]','Joyful');
 await change('.loom-partner-view select:not([name=velvet-expression])','dark');
 assert.equal(await rootCss('--accent'),'#ffa69a');
 await click('[data-tab=Today]');await visibleVelvet(dock);
 assert.equal(await evalJs('document.querySelector("#tabs .loom-center-hit").dataset.expression'),'Joyful');
 await metrics(1280,820,false);await visibleVelvet('.partner-bud-stage');
 assert.equal(await rootCss('--accent'),'#ffa69a');
 await click('[data-tab=Insights]');await ready('PartnerInsights');
 assert.deepEqual(await evalJs('[...document.querySelectorAll(".partner-energy-value strong")].map(x=>x.textContent)'),['Not logged','Low']);
 await textButton('Log my energy');await click('[name=partner-energy][value=High]');await textButton('Cancel');
 assert.equal(await evalJs('document.querySelector("#partner-energy-mine").textContent'),'Not logged');
 await textButton('Log my energy');await click('[name=partner-energy][value=High]');await textButton('Save sample');
 assert.equal(await evalJs('document.querySelector("#partner-energy-mine").textContent'),'High');
 await textButton('Log my energy');await textButton('Remove today’s energy');
 assert.equal(await evalJs('document.querySelector("#partner-energy-mine").textContent'),'Not logged');
 await click('[data-tab=Guides]');await ready('PartnerGuides');
 assert.ok(await evalJs('document.querySelector(".guide-shelf-track")&&document.querySelector("#partner-guides-ask-ember")'));
 await click('.guide-library-feature');await ready('PartnerGuideReader');
 assert.ok(await evalJs('document.querySelector(".loom-guide-reader")&&document.querySelector("#tabs").hidden'));
 await textButton('Bookmark guide');await textButton('Back from guide');await ready('PartnerGuides');
 await textButton('Saved guides');assert.ok(await evalJs('document.querySelector(".guide-library-row")'));
 await click('[data-tab=Journal]');await ready('PartnerJournal');
 assert.match(await evalJs('document.querySelector(".companion-journal-mascot").src'),/velvet-bud-forward\.png/);
 await textButton('Exit preview');await ready('Partner');assert.equal(await rootCss('--accent'),'#913e62');
 await metrics(390,844,true);await click('[data-tab=Today]');await ready('Today');
 assert.match(await evalJs('document.querySelector("#tabs img.loom-center-art").src'),/peony\.webp/);
 assert.equal(await evalJs('document.documentElement.hasAttribute("data-loom-partner")'),false);
 const pair=newShare(),access=await datesAccess(pair),day=await evalJs('import("/model.js").then(m=>m.dateKey())'),{owner,slot,key}=pair;
 await api({action:'publish',slot,owner,protocol:2,...await encryptUpdate(pair,{v:2,day,cycleDay:2,stage:'period-recorded',energy:'Low'})});
 await api({action:'dates-init',slot,owner,ciphertext:access});
 await send('Fetch.enable',{patterns:[{urlPattern:url+'api/partner-share'}]});
 await evalJs(`(async()=>{const {mountDailyCouplesQuiz}=await import('/loom-daily-couples-quiz.js');
  const add=(p,...els)=>{p.append(...els);return p};
  const node=(t,s,c)=>{const n=document.createElement(t);if(s)n.textContent=s;if(c)n.className=c;return n};
  const button=(s,fn,c)=>Object.assign(node('button',s,c),{type:'button',onclick:fn});
  const pair=${JSON.stringify({slot,key})},root=node('div');
  root.id='quiz-qa-fixture';document.body.append(root);
  for(const [role,auth] of Object.entries(${JSON.stringify({owner,partner:access})})){
   const req=async (action,extra={})=>{
    const r=await fetch('/api/partner-share',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,slot:pair.slot,owner:auth,...extra})});
    if(!r.ok)throw Error('Relay '+r.status);return r.json();
   };
   const app=mountDailyCouplesQuiz({node,add,button,pair,role,read:()=>req('quiz-read'),
    submit:(day,packet)=>req('quiz-submit',{iv:packet.iv,ciphertext:day+'.'+packet.ciphertext})});
   app.id='quiz-'+role;root.append(app);
  }
 })()`);
 const quizOpen=async role=>{
  await click('#quiz-'+role+' > button');
  return until(()=>evalJs('document.querySelector("#quiz-'+role+' dialog[open] form")&&document.querySelector("#quiz-'+role+' dialog h2").textContent'),'Daily quiz did not load');
 };
 async function answer(role,i,reason){
  await evalJs(`(()=>{const f=document.querySelector('#quiz-${role} form');f.querySelectorAll('input')[${i}].click();f.querySelector('textarea').value=${JSON.stringify(reason)};f.requestSubmit()})()`);
 }
 async function quizClose(role){await click('#quiz-'+role+' .loom-quiz-close');}
 const question=await quizOpen('owner');
 await answer('owner',0,'I would like a quiet moment.');
 await until(()=>evalJs('document.querySelector("#quiz-owner dialog").textContent.includes("Your answer is in")'),'Waiting screen not shown');
 assert.equal(await evalJs('document.querySelectorAll("#quiz-owner .loom-quiz-result").length'),0);
 assert.equal(await quizOpen('partner'),question);
 assert.equal(await evalJs('document.querySelector("#quiz-partner dialog").textContent.includes("I would like a quiet moment")'),false);
 await answer('partner',1,'That sounds like us.');
 await until(()=>evalJs('document.querySelector("#quiz-partner dialog").textContent.includes("I would like a quiet moment")'),'Partner reveal not shown');
 await quizClose('partner');
 const revealStart=Date.now();
 try{
  await until(()=>evalJs('document.querySelector("#quiz-owner dialog").textContent.includes("That sounds like us")'),'The already-open quiz did not automatically reveal the partner response',260);
  console.log('Automatic two-role quiz reveal: '+(Date.now()-revealStart)+' ms after partner reveal');
 }catch(error){
  console.error(await evalJs('JSON.stringify([...document.querySelectorAll("#quiz-qa-fixture dialog")].map(d=>({open:d.open,txt:d.textContent})))'));
  throw error;
 }
 await quizClose('owner');
 // Boot a real linked reader and exercise the full Tools lineup.
 const readerCode='loom1.'+slot+'.'+key;
 await evalJs('(async()=>{const s=await import("/storage.js");await s.setNutritionEnabled(true);await s.saveNutritionEntry({name:"OWNER FOOD FIXTURE",kcal:60,basis:"serving",meal:"Lunch",qty:1,day:'+JSON.stringify(day)+'});localStorage.setItem("loom-partner-reader-v1",'+JSON.stringify(readerCode)+')})()');
 await send('Page.navigate',{url});await ready('PartnerToday');
 await metrics(390,844,true);
 const heroHas=text=>evalJs('document.querySelector(".partner-hero")?.textContent.includes('+JSON.stringify(text)+')');
 await until(()=>heroHas('Cycle day 2'),'Initial partner data not shown');
 assert.equal((await api({action:'publish',slot,owner,protocol:2,...await encryptUpdate(pair,{v:2,day,cycleDay:5,stage:'cycle-day',energy:'High'})})).status,200);
 const syncStart=Date.now();
 await until(()=>heroHas('Cycle day 5'),'Partner Today did not refresh while left open',260);
 console.log('Automatic owner-to-partner cycle refresh: '+(Date.now()-syncStart)+' ms');
 await click('[data-tab=Tools]');await ready('PartnerTools');
 assert.deepEqual(await evalJs('[...document.querySelectorAll(".loom-tool-card")].map(x=>x.dataset.tool)'),
  ['meditate','night','play','nutrition','dates','memories','store','petals','settings']);
 await click('[data-tool=meditate]');
 assert.ok(await evalJs('document.querySelector("#sheet[open] .loom-meditation")'));
 await evalJs('window.loomBack()');
 assert.equal(await evalJs('document.querySelector("#sheet").open'),false);
 await click('[data-tool=night]');await ready('PartnerNightSounds');
 assert.ok(await evalJs('document.querySelector(".night-player-artwork")&&document.querySelector("#tabs").hidden'));
 await evalJs('window.loomBack()');await ready('PartnerTools');
 await click('[data-tool=play]');
 await until(()=>evalJs('document.querySelectorAll("#sheet[open] .quiet-games-choice").length===7'),'All partner games did not mount');
 await evalJs('[...document.querySelectorAll(".quiet-games-choice")].find(x=>x.getAttribute("aria-label").startsWith("Ball Sort")).click()');
 assert.ok(await evalJs('document.querySelector("[data-game=balls]")'));
 await evalJs('window.loomBack()');
 assert.equal(await evalJs('document.querySelector(".loom-quiet-games").dataset.screen'),'menu');
 await evalJs('window.loomBack()');
 await click('[data-tool=nutrition]');await ready('PartnerNutrition');
 await until(()=>evalJs('document.querySelector(".loom-food-intro")'),'Partner food did not load');
 await textButton('Enable calorie tracker');
 await until(()=>evalJs('document.querySelector(".loom-food-summary")'),'Partner food did not enable');
 assert.doesNotMatch(await evalJs('document.querySelector("#main").textContent'),/OWNER FOOD FIXTURE/);
 await textButton('Log food');await textButton('Enter manually');
 await evalJs('(()=>{for(const [key,value] of Object.entries({name:"PARTNER FOOD FIXTURE",kcal:"100",qty:"1"})){const input=document.querySelector("#sheet [name="+key+"]");input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));}document.querySelector("#sheet form").requestSubmit()})()');
 await until(()=>evalJs('document.querySelector(".loom-food-entry")?.textContent.includes("PARTNER FOOD FIXTURE")'),'Partner food did not save');
 assert.deepEqual(await evalJs('import("/storage.js").then(async s=>[(await s.readNutrition()).entries.map(x=>x.name),(await s.partnerNutrition.read()).entries.map(x=>x.name),(await s.readPartnerPetals()).length,(await s.readPetals()).length])'),[['OWNER FOOD FIXTURE'],['PARTNER FOOD FIXTURE'],1,0]);
 await evalJs('window.loomBack()');await ready('PartnerTools');
 await click('[data-tool=store]');await ready('PartnerStore');
 await until(()=>evalJs('document.querySelectorAll(".petal-store-card").length===4'),'Partner rewards did not load');
 assert.match(await evalJs('document.querySelector(".petal-store-streak").textContent'),/1 day/);
 await evalJs('window.loomBack()');await ready('PartnerTools');
 await click('[data-tool=petals]');
 assert.ok(await evalJs('document.querySelector("#sheet[open]").textContent.includes("Petals Streak")'));
 await evalJs('window.loomBack()');
 await click('[data-tool=dates]');await ready('PartnerPartnerDates');
 await evalJs('window.loomBack()');await ready('PartnerTools');
 await click('[data-tool=memories]');await ready('PartnerMemories');
 await evalJs('window.loomBack()');await ready('PartnerTools');
 await click('[data-tool=settings]');await ready('PartnerSettings');
 assert.ok(await evalJs('document.querySelector(".loom-update-controls")'));
 assert.match(await evalJs('document.querySelector("#main").textContent'),/About Loom/);
 await textButton('Reduce motion');
 assert.equal(await evalJs('document.documentElement.dataset.reduced'),'true');
 await textButton('Right-to-left layout preview');
 assert.equal(await evalJs('document.documentElement.dir'),'rtl');
 await textButton('Right-to-left layout preview');
 await textButton('Discreet Home');
 await click('[data-tab=Today]');await ready('PartnerToday');
 assert.match(await evalJs('document.querySelector(".partner-hero").textContent'),/Shared details are hidden/);
 assert.equal(await evalJs('!!document.querySelector("[data-nutrition-shortcut]")'),false);
 assert.equal(await evalJs('localStorage.getItem("loom-partner-reader-v1")'),readerCode);
 await send('Fetch.disable');
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`
   window.updateCalls=[];
   let status='idle',auto=true,preview=false,download=false;
   window.LoomAndroid={
     requestPartnerShare:()=>false,
     installedVersion:()=>'0.1.70', updatesSupported:()=>true,
     automaticUpdateChecks:()=>auto,setAutomaticUpdateChecks:value=>{auto=value},
     automaticUpdateDownloads:()=>download,setAutomaticUpdateDownloads:value=>{download=value},
     availableVersion:()=>status==='idle'?'':'0.1.72',availableIsPreview:()=>true,
     updatePreviews:()=>preview,setUpdatePreviews:value=>{preview=value;return true},
     updateDownloadState:()=>status,
     checkForUpdates:manual=>{updateCalls.push(manual?'manual':'automatic');setTimeout(()=>{status='available';window.loomUpdateResult('available','0.1.72')},1);return 'started'},
     downloadAvailableUpdate:()=>{updateCalls.push('download');setTimeout(()=>{status='ready';window.loomUpdateResult('ready','0.1.72')},1);return 'started'},
     installAvailableUpdate:()=>{updateCalls.push('installer');return 'started'}
   };
 `});
 await send('Page.navigate',{url});await ready('PartnerToday');
 assert.deepEqual(await evalJs('updateCalls'),['automatic']);
 await click('[data-tab=Tools]');await ready('PartnerTools');await click('[data-tool=settings]');await ready('PartnerSettings');
 assert.ok(await evalJs('document.querySelector(".loom-update-controls").textContent.includes("Loom 0.1.70")'));
 await textButton('Check for updates');
 await until(()=>evalJs('!document.querySelector("#loom-update-download").hidden'),'Download not offered');
 await click('#loom-update-download');
 await until(()=>evalJs('!document.querySelector("#loom-update-install").hidden'),'Install not offered');
 await click('#loom-update-install');
 await textButton('Check automatically');
 await evalJs('document.dispatchEvent(new Event("visibilitychange"))');
 assert.deepEqual(await evalJs('updateCalls'),['automatic','manual','download','installer']);
 assert.equal(await evalJs('localStorage.getItem("loom-partner-reader-v1")'),readerCode);
 assert.deepEqual(errors,[]);
 console.log('Chrome verified the Ember UI, spaced Partner cards, energy log/cancel, shared guide layouts, and both daily quiz reveals through the actual relay.');
}finally{cdp?.close();chrome.kill();server.kill();}
