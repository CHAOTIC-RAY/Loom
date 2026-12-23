import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const url='http://127.0.0.1:4308/';
const port=39438;
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-dock-qa-'));
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'4308'},stdio:'ignore',windowsHide:true});
const chrome=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new',...(process.env.LOOM_CI_HEADLESS?['--no-sandbox']:[]),'--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore',windowsHide:true});
async function until(fn,label){for(let i=0;i<100;i++){try{const v=await fn();if(v)return v}catch{}await pause(45)}throw Error(label)}
let cdp;
try{
 const t=await until(async()=>{const l=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return l.find(x=>x.type==='page')},'No browser target');
 cdp=new WebSocket(t.webSocketDebuggerUrl);await new Promise((r,x)=>{cdp.onopen=r;cdp.onerror=x});
 let id=0;const pending=new Map(), errors=[];
 cdp.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){const h=pending.get(d.id);pending.delete(d.id);if(d.error)h.reject(Error(d.error.message));else h.resolve(d.result)}else if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.text)};
 const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});cdp.send(JSON.stringify({id,method,params}))});
 const evalJs=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};




 await send('Page.enable');await send('Runtime.enable');
 await until(async()=> (await fetch(url+'manifest.webmanifest')).ok,'Local server not ready');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 await send('Page.navigate',{url:url+'manifest.webmanifest'});
 await until(()=>evalJs('location.href.startsWith("http://127.0.0.1:4308/")'),'Local origin not loaded');
 const dates=await evalJs('(async()=>{const [s,m]=await Promise.all([import("/storage.js"),import("/model.js")]);const now=m.dateKey(),previous=m.shift(now,-1);await s.dismissWelcomeTour();await s.transact(d=>{d.settings.profile={goals:[],pillTracking:null,context:[],checkinStyle:null,completed:true};d.settings.theme="dark";d.periods=[{id:"p-synthetic",start:m.shift(previous,-1),end:now,kind:"period",ongoing:false},{id:"b-synthetic",start:m.shift(previous,-3),end:m.shift(previous,-3),kind:"bleeding"}];d.entries[now]={mood:"Tender",energy:"Low",symptoms:["Cramps"],notes:"A synthetic note."};d.entries[previous]={mood:"Happy"};d.pills[previous]="skipped";d.pills[now]="taken"});await s.saveCalendarMarks(now,{sex:true,ovulationEstimate:true});await s.saveCalendarMarks(previous,{sex:false,ovulationEstimate:true});await s.saveCalendarMarks(m.shift(previous,-2),{sex:true,ovulationEstimate:false});return {now,previous,nextWeek:m.shift(now,7),previousWeek:m.shift(now,-7)}})()');
 await send('Page.navigate',{url});await until(()=>evalJs('document.querySelector("#main")?.dataset.page==="Today"'),'Today did not load');
 const tap=s=>evalJs('(()=>{const b=document.querySelector('+JSON.stringify(s)+');if(!b)throw Error("Missing "+'+JSON.stringify(s)+');b.click();return true})()');
 const loaded=page=>until(()=>evalJs('document.querySelector("#main")?.dataset.page==='+JSON.stringify(page)),page+' did not load');
 const info=selector=>evalJs('(()=>{const b=document.querySelector('+JSON.stringify(selector)+');return {marks:[...b.querySelectorAll(".calendar-date-art")].map(e=>[...e.classList][1]),label:b.getAttribute("aria-label"),number:b.querySelector(".calendar-date-number").textContent}})()');
 const paint=selector=>evalJs('(()=>{const b=document.querySelector('+JSON.stringify(selector)+');const h=b.querySelector("svg.calendar-sex-shape");const v=b.querySelector(".calendar-ovulationEstimate-shape");return {period:getComputedStyle(b.querySelector(".calendar-period-shape")).backgroundColor,ovulation:getComputedStyle(v).backgroundColor,width:v.offsetWidth,fill:getComputedStyle(h).fill,stroke:getComputedStyle(h).stroke,filter:getComputedStyle(h).filter,numberColor:getComputedStyle(b.querySelector(\".calendar-date-number\")).color,offset:b.querySelector(\".calendar-date-badge\").getBoundingClientRect().right-v.getBoundingClientRect().right,path:h.querySelector("path").getAttribute("d")}})()');
 const selectToday=()=>evalJs('document.querySelector(".bloom-week .day[aria-pressed=true]").dataset.date');
 await mkdir('deliverables',{recursive:true});
 const shot=async(name)=>{const r=await send('Page.captureScreenshot',{format:'jpeg',quality:92});await writeFile(path.join('deliverables',name+'.jpg'),Buffer.from(r.data,'base64'))};
 const day=(sel,date)=>sel+' [data-date="'+date+'"]';
 const a=await info(day('.bloom-week',dates.now));
 assert.deepEqual(a.marks,['calendar-period-shape','calendar-ovulationEstimate-shape','calendar-sex-shape']);assert.equal(a.number,String(Number(dates.now.slice(-2))));assert.match(a.label,/Menstruation logged, Estimated ovulation, Sex logged, Mood logged, Pill taken, Energy logged, Symptoms logged, Note saved/);
 assert.deepEqual((await info(day('.bloom-week',dates.previous))).marks,['calendar-period-shape','calendar-ovulationEstimate-shape']);
 assert.equal(await evalJs('document.querySelector("#today-week-next").getBoundingClientRect().width'),44);
 const dark=await paint(day('.bloom-week',dates.now));
 assert.deepEqual([dark.period,dark.ovulation,dark.width,dark.fill,dark.stroke,dark.filter,dark.numberColor,dark.offset],['rgb(101, 57, 83)','rgb(222, 141, 178)',12,'rgb(222, 141, 178)','none','none','rgb(48, 23, 37)',0]);
 assert.match(dark.path,/^M20 33C/);
 const cleanToday=()=>evalJs('(()=>{const w=document.querySelector(".bloom-week-panel"),c=document.querySelector(".bloom-summary"),t=document.querySelector("#tabs"),r=t.getBoundingClientRect();return {calendarBorder:getComputedStyle(w).borderTopWidth,calendarBg:getComputedStyle(w).backgroundColor,calendarShadow:getComputedStyle(w).boxShadow,calendarBlur:getComputedStyle(w).backdropFilter,cycleBorder:getComputedStyle(c).borderTopWidth,cycleBg:getComputedStyle(c).backgroundImage.startsWith("radial-gradient"),cyclePanel:c.classList.contains("panel"),actions:c.querySelectorAll("button").length,tabBorder:getComputedStyle(t).borderTopWidth,safeTabGap:innerHeight-r.bottom,overflows:document.documentElement.scrollWidth>innerWidth}})()');
 for(const [width,height] of [[320,568],[390,844],[412,915]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
  await pause(120);
  assert.deepEqual(await cleanToday(),{calendarBorder:'0px',calendarBg:'rgba(0, 0, 0, 0)',calendarShadow:'none',calendarBlur:'none',cycleBorder:'1px',cycleBg:true,cyclePanel:true,actions:2,tabBorder:'0px',safeTabGap:4,overflows:false});
 }
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await pause(220);await shot('calendar-today-mobile-preview');
 assert.equal(await evalJs('document.querySelector(".bloom-summary").dataset.cycleArt'),'period');
 assert.equal(await evalJs('document.querySelector(".bloom-cycle-glyph").getAttribute("aria-hidden")'),'true');

 await tap('#today-week-previous');await until(async()=>await selectToday()===dates.previousWeek,'Previous arrow did not settle');
 assert.equal(await evalJs('document.activeElement.id'),'today-week-previous');
 await tap('#today-week-next');await until(async()=>await selectToday()===dates.now,'Next arrow did not settle');
 const swipe=async(dx,dy,{expectDrag=false}={})=>{
  const pos=await evalJs('(()=>{const r=document.querySelector(".bloom-week").getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
  const point=(p)=>({x:pos.x+dx*p,y:pos.y+dy*p,id:1,radiusX:5,radiusY:5});
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(0)]});
  for(let i=1;i<=5;i++){await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(i/5)]});await pause(30)}
  if(expectDrag){
   const drag=await evalJs('(()=>{const t=document.querySelector(".bloom-week-track"),s=t.querySelector(".bloom-week:not([data-week-preview])"),p=[...t.querySelectorAll("[data-week-preview]")];return {x:new DOMMatrix(getComputedStyle(t).transform).m41,previews:p.length,inert:p.every(n=>n.inert&&n.getAttribute("aria-hidden")==="true"),days:s.children.length}})()');
   assert.ok(Math.abs(drag.x-dx)<3,'Dates must follow the finger before release: '+JSON.stringify(drag));
   assert.deepEqual([drag.previews,drag.inert,drag.days],[2,true,7]);
  }
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await pause(270);
 };
 await swipe(-25,0,{expectDrag:true});assert.equal(await selectToday(),dates.now);
 assert.equal(await evalJs('getComputedStyle(document.querySelector(".bloom-week-track")).transform'),"none");
 await swipe(-110,5,{expectDrag:true});assert.equal(await selectToday(),dates.nextWeek);
 await swipe(110,4);assert.equal(await selectToday(),dates.now);
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await swipe(-105,0);assert.equal(await selectToday(),dates.nextWeek);
 assert.equal(await evalJs('document.querySelectorAll("[data-week-preview]").length'),0);
 await swipe(105,0);assert.equal(await selectToday(),dates.now);
 await send('Emulation.setEmulatedMedia',{features:[]});

 await swipe(-6,-115);assert.equal(await selectToday(),dates.now);
 assert.ok(await evalJs('scrollY')>15,'Vertical swipe should scroll the page');
 await evalJs('scrollTo(0,0)');
 await tap('#today-week-previous');await until(async()=>await selectToday()===dates.previousWeek,'Previous arrow did not settle');await evalJs('[...document.querySelectorAll(".home-viewing button")].find(b=>b.textContent==="Back to today").click()');
 assert.equal(await selectToday(),dates.now);
 await tap('#tabs [data-tab=Insights]');await loaded('Insights');
 const b=await info(day('#insights-calendar',dates.now));assert.deepEqual(b,a);
 assert.deepEqual(await paint(day('#insights-calendar',dates.now)),dark);
 await tap('.calendar-jump');await pause(380);await shot('calendar-insights-mobile-preview');
 await tap(day('#insights-calendar',dates.now));assert.ok(await evalJs('document.querySelector(".calendar-detail").textContent.includes("Tender")'));
 const press=text=>evalJs('(()=>{const b=[...document.querySelectorAll("#main button")].find(e=>e.textContent.trim()==='+JSON.stringify(text)+');if(!b)throw new Error("Button missing");b.click();return true})()');
 const privacy=await evalJs('(async()=>{const s=await import("/storage.js");const d=await s.read();return {overlay:d.calendarMarks,exported:JSON.stringify(d)}})()');
 assert.equal(privacy.overlay[dates.now].sex,true);assert.doesNotMatch(privacy.exported,/calendarMarks|ovulationEstimate/);
 await press('Edit date markers');await loaded('Checkin');
 assert.equal(await evalJs('document.querySelector("input[name=ovulationEstimate],input[name=sex]")'),null);
 await tap('input[name=marker]');await press('Back');await press('Sex');
 assert.equal(await evalJs('document.querySelector("input[name=sex]").checked'),true);
 assert.equal(await evalJs('document.querySelector(".checkin-reply-dock").hidden'),true,'Private markers must not use the chat composer');
 await tap('input[name=sex]');await press('Save sex log');await until(()=>evalJs('document.querySelector("#talk-question").textContent==="Sex saved."'),'Private mark did not save');
 await press('Done');await loaded('Insights');
 assert.deepEqual((await info(day('#insights-calendar',dates.now))).marks,['calendar-period-shape','calendar-ovulationEstimate-shape']);
 await press('Log sex');await loaded('Checkin');
 await tap('input[name=sex]');await press('Save sex log');await until(()=>evalJs('document.querySelector("#talk-question").textContent==="Sex saved."'),'Private mark did not save');
 await press('Done');await loaded('Insights');
 assert.deepEqual((await info(day('#insights-calendar',dates.now))).marks,a.marks);
 await evalJs('document.documentElement.dataset.theme="light"');await tap('.calendar-jump');await pause(250);await shot('calendar-insights-light-preview');
 const light=await paint(day('#insights-calendar',dates.now));
 assert.deepEqual([light.period,light.ovulation,light.width,light.fill,light.stroke,light.filter,light.numberColor,light.offset],['rgb(243, 212, 227)','rgb(135, 54, 86)',12,'rgb(135, 54, 86)','none','none','rgb(255, 248, 250)',0]);
 assert.equal(light.path,dark.path);
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:690,deviceScaleFactor:1,mobile:true});
 assert.ok(await evalJs('document.documentElement.scrollWidth<=320'));
 await tap('#tabs [data-tab=Today]');await loaded('Today');assert.ok(await evalJs('document.documentElement.scrollWidth<=320'));
 await send('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});
 assert.ok(await evalJs('document.querySelector("#today-week-previous").getBoundingClientRect().width>=44'));
 for(const theme of ['light','dark']){
  await evalJs('document.documentElement.dataset.theme='+JSON.stringify(theme));
  const desktop=await cleanToday();
  assert.equal(desktop.calendarBg,'rgba(0, 0, 0, 0)');
  assert.equal(desktop.calendarBorder,'0px');
  assert.equal(desktop.calendarShadow,'none');
  assert.equal(desktop.calendarBlur,'none');
  assert.equal(desktop.cyclePanel,true);
 }
 await evalJs('(async()=>{const s=await import("/storage.js");await s.transact(d=>{d.settings.discreet=true});return true})()');
 await send('Page.reload');await loaded('Today');
 const privateHome=await info(day('.bloom-week',dates.now));assert.deepEqual(privateHome.marks,[]);assert.doesNotMatch(privateHome.label,/logged|saved|Pill|Ovulation/);
 assert.equal(await evalJs('(async()=>{const s=await import("/storage.js");const d=await s.read();return Boolean(Object.values(d.calendarMarks).some(x=>x.sex))})()'),true,'Private UI state must persist on the device');
 await evalJs('(async()=>{const s=await import("/storage.js");const journal=await s.read();await s.restore(journal);return true})()');
 assert.equal(await evalJs('(async()=>{const s=await import("/storage.js");return Boolean(Object.values((await s.read()).calendarMarks).some(x=>x.sex))})()'),true,'Journal restore must not erase separate device-local markers');
 await evalJs('(async()=>{const s=await import("/storage.js");await s.erase();return true})()');
 assert.equal(await evalJs('(async()=>{const s=await import("/storage.js");return Object.keys((await s.read()).calendarMarks).length})()'),0,'Delete all local data must clear date markers');

 // Fresh synthetic history, with no manual marker, drives both calendar surfaces.
 await evalJs('(async()=>{const [s,m]=await Promise.all([import("/storage.js"),import("/model.js")]);const now=m.dateKey();await s.dismissWelcomeTour();await s.transact(d=>{d.settings.profile={goals:[],pillTracking:null,context:[],checkinStyle:null,completed:true};d.settings.discreet=false;d.periods=[98,70,42,14].map(n=>({id:"ov-"+n,kind:"period",start:m.shift(now,-n),end:m.shift(now,-n+4),ongoing:false}))});return true})()');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await send('Page.reload');await loaded('Today');
 const auto=await info(day('.bloom-week',dates.now));
 assert.deepEqual(auto.marks,['calendar-ovulationEstimate-shape']);
 assert.match(auto.label,/Estimated ovulation from cycle history/);
 assert.equal(await evalJs('document.querySelector(".bloom-summary").dataset.cycleArt'),'ovulation');

 await tap('#tabs [data-tab=Insights]');await loaded('Insights');
 assert.deepEqual(await info(day('#insights-calendar',dates.now)),auto);
 await tap(day('#insights-calendar',dates.now));
 assert.ok(await evalJs('document.querySelector(".calendar-detail").textContent.includes("Estimated from your last 3 complete cycles")'));
 assert.match(await evalJs('document.querySelector(".calendar-marker-hint").textContent'),/should not be used for birth control/);
 for(const [age,art] of [[9,'follicular'],[18,'luteal']]){
  await evalJs('(async()=>{const [s,m]=await Promise.all([import("/storage.js"),import("/model.js")]);const now=m.dateKey(),age='+age+';await s.transact(d=>d.periods=[84,56,28,0].map(i=>({id:"synthetic-"+i,kind:"period",start:m.shift(now,-i-age),end:m.shift(now,-i-age+4),ongoing:false})));return true})()');
  await send('Page.reload');await loaded('Today');
  assert.equal(await evalJs('document.querySelector(".bloom-summary").dataset.cycleArt'),art);
 }

 await evalJs('(async()=>{const s=await import("/storage.js");await s.erase();return true})()');
 assert.deepEqual(errors,[]);

 console.log('Calendar Chrome passed: visible date shapes incl. overlap, device-only editor and storage isolation, screen reader labels, swipe + keyboard navigation, month detail, 320px/desktop layout, and Discreet Home.');
}finally{cdp?.close();chrome.kill();server.kill()}
