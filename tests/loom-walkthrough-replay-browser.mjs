
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const app='http://127.0.0.1:4381/',debug='http://127.0.0.1:39481';
const profile=await mkdtemp(path.join(os.tmpdir(),'loom-walkthrough-replay-'));
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'4381'},stdio:'ignore',windowsHide:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-background-networking','--no-first-run','--disable-sync','--remote-debugging-port=39481','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
let cdp;
async function until(test,description){for(let i=0;i<150;i++){try{const value=await test();if(value)return value}catch{}await new Promise(r=>setTimeout(r,40));}throw Error(description);}
try{
 await until(async()=>(await fetch(app+'manifest.webmanifest')).ok,'Local server did not start');
 const tab=await until(async()=>(await (await fetch(debug+'/json/list')).json()).find(t=>t.type==='page'),'Chrome did not start');
 cdp=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{cdp.onopen=resolve;cdp.onerror=reject;});
 let sequence=0;const pending=new Map(),errors=[],recorded=[];
 cdp.onmessage=e=>{const msg=JSON.parse(e.data);
  if(msg.id){const pair=pending.get(msg.id);pending.delete(msg.id);if(msg.error)pair.reject(Error(msg.error.message));else pair.resolve(msg.result);}
  else if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);
  else if(msg.method==='Page.screencastFrame'){recorded.push(msg.params);void send('Page.screencastFrameAck',{sessionId:msg.params.sessionId});}
 };
 const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++sequence,{resolve,reject});cdp.send(JSON.stringify({id:sequence,method,params}));});
 const run=async expression=>{const x=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value;};
 const visible=sel=>until(()=>run('!!document.querySelector('+JSON.stringify(sel)+')'),'missing '+sel);
 const page=p=>until(()=>run('document.querySelector("#main")?.dataset.page==='+JSON.stringify(p)),p+' not open');
 const click=sel=>run('(()=>{const e=document.querySelector('+JSON.stringify(sel)+');if(!e)throw Error("Missing control");e.click();return true})()');
 const button=text=>run('(()=>{const e=[...document.querySelectorAll("#main button")].find(b=>b.textContent.trim()==='+JSON.stringify(text)+');if(!e)throw Error("Missing button");e.click();return true})()');
 const name='input[autocomplete="given-name"]';
 const input=value=>run('(()=>{const e=document.querySelector('+JSON.stringify(name)+');e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("input",{bubbles:true}));return true})()');
 const confirmName=()=>run('(()=>{const n=document.querySelector('+JSON.stringify(name)+');const b=n.form?.querySelector("[type=submit]")||document.querySelector(".loom-welcome-actions .primary");if(!b)throw Error("Missing name action");b.click();return true})()');
 const snapshot=()=>run('(async()=>{const s=await import("/storage.js");const d=await s.read();return {name:d.settings.memory.name,profile:d.settings.profile,entries:d.entries}})()');
 const settings=async()=>{await click('#tabs [data-tab=Tools]');await page('Tools');await click('[data-tool=settings]');await page('Settings');};
 const shot=async name=>{await mkdir('deliverables',{recursive:true});await new Promise(r=>setTimeout(r,260));const r=await send('Page.captureScreenshot',{format:'png'});await writeFile('deliverables/'+name+'.png',Buffer.from(r.data,'base64'));};
 const dockRow=()=>run('(()=>{const dock=document.querySelector(".loom-setup-dock");const bounds=dock.getBoundingClientRect();const buttons=[...dock.querySelectorAll(".loom-setup-nav button")];return {labels:buttons.map(b=>b.textContent.trim()),tops:buttons.map(b=>Math.round(b.getBoundingClientRect().top)),heights:buttons.map(b=>b.getBoundingClientRect().height),bottom:bounds.bottom,viewport:innerHeight,width:document.documentElement.scrollWidth};})()');
 const assertRow=async(labels)=>{const row=await dockRow();assert.deepEqual(row.labels,labels);assert.equal(new Set(row.tops).size,1);assert.ok(row.heights.every(x=>x>=44));assert.ok(row.viewport-row.bottom>=0&&row.viewport-row.bottom<35,JSON.stringify(row));assert.ok(row.width<=320);};
 await send('Page.enable');await send('Runtime.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});
 await send('Page.navigate',{url:app});await page('Welcome');
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:2,mobile:true});
 const headerMetrics=()=>run('(()=>{const t=document.querySelector(".loom-setup-header-title"),p=document.querySelector(".loom-setup-header progress"),x=document.querySelector(".loom-setup-header .loom-setup-close"),r=t.getBoundingClientRect(),q=p.getBoundingClientRect(),c=x.getBoundingClientRect();return [getComputedStyle(t).fontFamily,getComputedStyle(t).fontSize,Math.round(r.left),Math.round(r.top),Math.round(q.top),Math.round(c.left),Math.round(c.top),Math.round(c.width)]})()');
 await button('Next');await assertRow(['Back','Next']);
 const tourHeader=await headerMetrics();
 await shot('loom-matching-header-tour');
 assert.ok(await run('!!document.querySelector(".loom-welcome-top .loom-setup-close")'));
 const verifyArt=(selector,name)=>until(()=>run('(()=>{const i=document.querySelector('+JSON.stringify(selector)+');return Boolean(i?.complete&&i.naturalWidth===512&&i.src.endsWith('+JSON.stringify('/setup-actions/'+name+'.webp')+'));})()'),'Missing pose '+name);
 await verifyArt('.loom-welcome-visual img','insights-calendar');
 await shot('loom-tour-insights-art');
 const opened=()=>run('document.querySelector(".loom-welcome-detail").open');
 assert.equal(await opened(),false);
 await click('.loom-welcome-detail summary');assert.equal(await opened(),true);
 const cycleText=await run('document.querySelector(".loom-welcome-detail-body").textContent');
 assert.match(cycleText,/first day of your period is cycle day 1/);
 assert.match(cycleText,/last 3 completed cycles/);
 assert.match(cycleText,/14 days before/);
 assert.match(cycleText,/for birth control/);
 await assertRow(['Back','Next']);
 await shot('loom-tour-cycle-explainer');
 await button('Next');await button('Next');
 await click('.loom-welcome-detail summary');
 const privacy=await run('document.querySelector(".loom-welcome-detail-body").textContent');
 assert.match(privacy,/encrypts your backup on this device/);assert.match(privacy,/Partner sharing does not include your moods or journal/);
 await assertRow(['Back','Next']);
 await shot('loom-tour-tools-privacy');
 await button('Next');
 for(const id of ['backup','ai']){await visible('.loom-welcome-optional[data-optional='+id+']');await assertRow(['Back','Skip for now']);await button('Skip for now');}
 await visible('.loom-orbit-phase');
 assert.equal(await run("document.querySelectorAll('.loom-orbit-phase').length"),1);
 assert.ok(await run("!document.querySelector('.loom-welcome-phase-picker,.loom-welcome-mood-actions')"));;
 const checkBloom=async(form,phaseLabel)=>await until(()=>run(`(()=>{const a=document.querySelector('.loom-welcome-bloom-art'),i=a?.querySelector('img');return i?.complete&&i.naturalWidth>0&&a.dataset.form===${JSON.stringify(form)}&&a.closest('.loom-welcome-orbit').dataset.turning==='false'&&document.querySelector('.loom-orbit-phase').textContent===${JSON.stringify(phaseLabel)}&&i.src.endsWith(${JSON.stringify('/'+form.toLowerCase()+'.webp')});})()`),'Missing bloom '+form);

 const swipe=async direction=>{
  const rect=await run("(()=>{const r=document.querySelector('.loom-welcome-orbit-view').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height*.54}})()");
  const position=x=>({x,y:rect.y,id:1});
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[position(rect.x)]});
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[position(rect.x+direction*35)]});
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[position(rect.x+direction*82)]});
  await until(()=>run("document.querySelector('.loom-orbit-caption').style.transform!=='translateX(0px)'&&document.querySelector('.loom-welcome-orbit').dataset.turning==='true'"),'Caption should follow the live gesture');
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 };
 if(process.env.LOOM_ORBIT_CAPTURE==='1'){
  await send('Page.startScreencast',{format:'jpeg',quality:86,maxWidth:305,maxHeight:545,everyNthFrame:1});
  await new Promise(r=>setTimeout(r,450));
 }
 await swipe(-1);await checkBloom('Tulip','Follicular phase');
 if(process.env.LOOM_ORBIT_CAPTURE==='1')await new Promise(r=>setTimeout(r,1100));
 await swipe(1);await checkBloom('Peony','Estimated ovulation');
 if(process.env.LOOM_ORBIT_CAPTURE==='1'){
  await new Promise(r=>setTimeout(r,1100));
  await send('Page.stopScreencast');
  assert.ok(recorded.length>12,'must record animated frames');
  await writeFile('deliverables/loom-carousel-frames.json',JSON.stringify(recorded.map(({data,metadata})=>[metadata.timestamp,data])));
 }
 assert.equal(await run("document.querySelectorAll('.loom-orbit-arrow').length"),0);
 assert.deepEqual(await run("[...document.querySelectorAll('.loom-orbit-mood')].map(b=>b.textContent)"),['Happy','Tender','Low energy']);
 await button('Next');await checkBloom('Poppy','Menstruation');
 await assertRow(['Back','Next']);
 await until(()=>run("document.querySelector('.loom-welcome-bloom-art').dataset.expression==='Steady'"),'Initial expression');
 await new Promise(r=>setTimeout(r,1650));
 assert.equal(await run("document.querySelector('.loom-welcome-bloom-art').dataset.expression"),'Steady','No automatic mood switches');
 for(const mood of ['Happy','Tender','Low energy']){
  await button(mood);
  await until(()=>run("document.querySelector('.loom-welcome-bloom-art').dataset.expression==="+JSON.stringify(mood)),'Selected mood '+mood);
  assert.equal(await run("document.querySelector('.loom-orbit-mood[aria-pressed=true]').textContent"),mood);
  await checkBloom('Poppy','Menstruation');
 }
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'},{name:'prefers-reduced-motion',value:'reduce'}]});
 await until(()=>run("document.querySelector('.loom-welcome-bloom-art').dataset.motionState==='still'"),'Reduced motion stops art motion');
 await checkBloom('Poppy','Menstruation');
 await assertRow(['Back','Next']);
 await shot('loom-tour-manual-moods');
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});
 await button('Next');await checkBloom('Cosmos','Luteal phase');
 await button('Next');await visible(name);

 await assertRow(['Back','Continue to setup']);
 assert.ok(await run('document.querySelector(".loom-welcome-dock input").getBoundingClientRect().bottom<document.querySelector(".loom-welcome-actions").getBoundingClientRect().top'));

 await confirmName();assert.equal(await run('document.querySelector("#main").dataset.page'),'Welcome');
 await input('  Sam  ');await shot('loom-walkthrough-name');
 await confirmName();await page('Setup');
 assert.equal(await run('document.querySelector('+JSON.stringify(name)+')'),null);
 assert.equal((await snapshot()).name,'Sam');
 const verifySetupArt=async name=>until(()=>run(`(()=>{const img=document.querySelector('.loom-profile-peony');const box=img?.getBoundingClientRect();return img?.complete&&img.naturalWidth===512&&img.src.endsWith(${JSON.stringify('/questionnaire-art/'+name+'.svg')})&&box.width>=105&&box.right<=innerWidth&&box.left>=0})()`),'Missing or undersized setup artwork: '+name);
 await verifySetupArt('hello-garland');
 const setupHeader=await headerMetrics();
 assert.ok(Math.abs(setupHeader[2]-tourHeader[2])<=2,'The shared title stays within 2 CSS pixels of the same left edge');
 assert.deepEqual(setupHeader.filter((_,i)=>i!==2),tourHeader.filter((_,i)=>i!==2));
 await shot('loom-matching-header-setup');
 assert.ok(await run('!!document.querySelector(".loom-profile-header .loom-setup-close")'));
 await shot('loom-questionnaire-intro');
 await button('Get started');await verifySetupArt('focus-compass');await assertRow(['Back','Skip for now','Continue']);await shot('loom-questionnaire-focus');
 await click('[data-setup-disclosure="note"] summary');await visible('#loom-setup-memory-text');
 await run('document.getElementById("loom-setup-memory-text").scrollIntoView({block:"center"})');
 assert.ok(await run('document.getElementById("loom-setup-memory-text").getBoundingClientRect().bottom < document.querySelector(".loom-profile-actions").getBoundingClientRect().top'));
 await assertRow(['Back','Skip for now','Continue']);
 await shot('loom-questionnaire-writing');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
 await run('window.scrollTo(0,0)');
 await click('[data-setup-disclosure="note"] summary');
 await verifySetupArt('focus-compass');await shot('loom-questionnaire-art-goals');
 for(const art of ['pill-routine','guide-lens','checkin-cards','memory-book']){
  await button('Continue');await verifySetupArt(art);
  if(art==='pill-routine'||art==='memory-book')await shot('loom-questionnaire-art-'+art);
  if(art==='pill-routine'){
   await run('document.querySelector("input[name=loom-profile-pillTracking][value=true]").click()');
   await button('Continue');await visible('#loom-setup-pill-search');
   await run('(()=>{const e=document.querySelector("#loom-setup-pill-search");e.value="Yaz";e.dispatchEvent(new Event("input"));return true})()');
   await visible('.loom-pill-confirm');await shot('loom-questionnaire-pill-match');
   await button('Back');await verifySetupArt(art);
   await run('document.querySelector("input[name=loom-profile-pillTracking][value=false]").click()');
  }
 }
 for(let i=0;i<5;i++)await button('Back');
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:2,mobile:true});
 await assertRow(['Get started']);
 await run('window.loomBack()');await page('Today');
 const portrait='#loom-center-tab img';
 const checkTodayBloom=async(form,phase)=>until(()=>run(`(()=>{const i=document.querySelector(${JSON.stringify(portrait)}),g=document.querySelector('.bloom-garden');return i?.complete&&i.naturalWidth>0&&i.src.endsWith(${JSON.stringify('/'+form.toLowerCase()+'.webp')})&&g?.dataset.form===${JSON.stringify(form)}&&(g.dataset.phase||'')===${JSON.stringify(phase)};})()`),'Today should show '+form);
 await checkTodayBloom('Peony','');
 await click('.bloom-summary-actions .primary');await visible('#sheet input[name=start]');
 await run(`(()=>{const s=document.querySelector('#sheet input[name=start]'),e=document.querySelector('#sheet input[name=end]');if(!s.value||s.value!==e.value)throw Error('Expected single-day input');document.querySelector('#sheet form').requestSubmit();return true})()`);
 await checkTodayBloom('Poppy','period');
 await shot('loom-today-period-bloom');
 await send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
 await until(()=>run("document.querySelector('.bloom-stage')?.dataset.rendered==='poppy'"),'Desktop canvas should render the logged period bloom');
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:2,mobile:true});
 await run('(async()=>{const s=await import("/storage.js");await s.transact(d=>{d.settings.profile={goals:["cycle"],pillTracking:false,context:[],checkinStyle:"brief",completed:true};d.entries["2026-01-01"]={mood:"Steady",notes:"Synthetic replay regression note"};});return true})()');
 await send('Page.reload');await page('Today');await checkTodayBloom('Poppy','period');await settings();
 const before=await snapshot();
 assert.equal(before.profile.checkinStyle,'brief');
 assert.equal(before.entries['2026-01-01'].mood,'Steady');
 await click('#replay-app-walkthrough');await page('Welcome');
 await run('window.loomBack()');await page('Settings');
 assert.equal(await run('document.activeElement.id'),'replay-app-walkthrough');
 assert.deepEqual(await snapshot(),before);
 await click('#replay-app-walkthrough');await page('Welcome');
 for(let i=0;i<4;i++)await button('Next');
 for(const id of ['backup','ai']){await visible('.loom-welcome-optional[data-optional='+id+']');await button('Skip for now');}
 await checkBloom('Peony','Estimated ovulation');
 for(const [form,phase] of [['Tulip','Follicular phase'],['Poppy','Menstruation'],['Cosmos','Luteal phase']]){
  await button('Next');await checkBloom(form,phase);
 }
 await button('Next');
 await visible(name);
 assert.equal(await run('document.querySelector('+JSON.stringify(name)+').value'),'Sam');
 await input('Rae');await confirmName();await page('Settings');
 const after=await snapshot();
 assert.equal(after.name,'Rae');
 assert.deepEqual(after.profile,before.profile);
 assert.deepEqual(after.entries,before.entries);
 assert.deepEqual(errors,[]);
 console.log('Fresh mobile setup and Settings replay passed: name is only in the tour, required once, survives revisit, and replay leaves questionnaire answers and journal unchanged.');
}finally{cdp?.close();chrome.kill();server.kill();}
