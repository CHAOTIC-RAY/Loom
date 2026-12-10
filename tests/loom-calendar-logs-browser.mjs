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
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore',windowsHide:true});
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
 const dates=await evalJs('(async()=>{const [s,m]=await Promise.all([import("/storage.js"),import("/model.js")]);const now=m.dateKey(),previous=m.shift(now,-1);await s.dismissWelcomeTour();await s.transact(d=>{d.settings.profile={goals:[],pillTracking:null,context:[],checkinStyle:null,completed:true};d.settings.theme="dark";d.periods=[{id:"p-synthetic",start:previous,end:now,kind:"period",ongoing:false}];d.entries[now]={mood:"Tender",energy:"Low",symptoms:["Cramps"],notes:"A synthetic note."};d.entries[previous]={mood:"Happy"};d.pills[previous]="skipped";d.pills[now]="taken"});return {now,previous,nextWeek:m.shift(now,7),previousWeek:m.shift(now,-7)}})()');
 await send('Page.navigate',{url});await until(()=>evalJs('document.querySelector("#main")?.dataset.page==="Today"'),'Today did not load');
 const tap=s=>evalJs('(()=>{const b=document.querySelector('+JSON.stringify(s)+');if(!b)throw Error("Missing "+'+JSON.stringify(s)+');b.click();return true})()');
 const loaded=page=>until(()=>evalJs('document.querySelector("#main")?.dataset.page==='+JSON.stringify(page)),page+' did not load');
 const info=selector=>evalJs('(()=>{const b=document.querySelector('+JSON.stringify(selector)+');return {marks:[...b.querySelectorAll("[data-log-type]")].map(e=>e.dataset.logType),label:b.getAttribute("aria-label"),extra:b.querySelector(".calendar-log-overflow")?.textContent}})()');
 const selectToday=()=>evalJs('document.querySelector(".bloom-week .day[aria-pressed=true]").dataset.date');
 await mkdir('deliverables',{recursive:true});
 const shot=async(name)=>{const r=await send('Page.captureScreenshot',{format:'jpeg',quality:92});await writeFile(path.join('deliverables',name+'.jpg'),Buffer.from(r.data,'base64'))};
 const day=(sel,date)=>sel+' [data-date="'+date+'"]';
 const a=await info(day('.bloom-week',dates.now));
 assert.deepEqual(a.marks,['cycle','mood']);assert.equal(a.extra,'+4');assert.match(a.label,/Period logged, Mood logged, Pill taken, Energy logged, Symptoms logged, Note saved/);
 assert.deepEqual((await info(day('.bloom-week',dates.previous))).marks,['cycle','mood','skipped']);
 assert.equal(await evalJs('document.querySelector("#today-week-next").getBoundingClientRect().width'),44);
 await shot('calendar-today-mobile-preview');
 await tap('#today-week-previous');assert.equal(await selectToday(),dates.previousWeek);
 assert.equal(await evalJs('document.activeElement.id'),'today-week-previous');
 await tap('#today-week-next');assert.equal(await selectToday(),dates.now);
 const swipe=async(dx,dy)=>{
  const pos=await evalJs('(()=>{const r=document.querySelector(".bloom-week").getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
  const point=(p)=>({x:pos.x+dx*p,y:pos.y+dy*p,id:1,radiusX:5,radiusY:5});
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(0)]});
  for(let i=1;i<=5;i++){await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(i/5)]});await pause(30)}
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await pause(270);
 };
 await swipe(-110,5);assert.equal(await selectToday(),dates.nextWeek);
 await swipe(110,4);assert.equal(await selectToday(),dates.now);
 await swipe(-6,-115);assert.equal(await selectToday(),dates.now);
 assert.ok(await evalJs('scrollY')>15,'Vertical swipe should scroll the page');
 await evalJs('scrollTo(0,0)');
 await tap('#today-week-previous');await evalJs('[...document.querySelectorAll(".home-viewing button")].find(b=>b.textContent==="Back to today").click()');
 assert.equal(await selectToday(),dates.now);
 await tap('#tabs [data-tab=Insights]');await loaded('Insights');
 const b=await info(day('#insights-calendar',dates.now));assert.deepEqual(b,a);
 await tap('.calendar-jump');await pause(380);await shot('calendar-insights-mobile-preview');
 await tap(day('#insights-calendar',dates.now));assert.ok(await evalJs('document.querySelector(".calendar-detail").textContent.includes("Tender")'));
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:690,deviceScaleFactor:1,mobile:true});
 assert.ok(await evalJs('document.documentElement.scrollWidth<=320'));
 await tap('#tabs [data-tab=Today]');await loaded('Today');assert.ok(await evalJs('document.documentElement.scrollWidth<=320'));
 await send('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});
 assert.ok(await evalJs('document.querySelector("#today-week-previous").getBoundingClientRect().width>=44'));
 await evalJs('(async()=>{const s=await import("/storage.js");await s.transact(d=>{d.settings.discreet=true});return true})()');
 await send('Page.reload');await loaded('Today');
 const privateHome=await info(day('.bloom-week',dates.now));assert.deepEqual(privateHome.marks,[]);assert.doesNotMatch(privateHome.label,/logged|saved|Pill/);
 assert.deepEqual(errors,[]);
 console.log('Calendar Chrome passed: saved-type glyphs and overflow, screen reader labels, touch swipe both directions, vertical scroll, arrow focus, Today jump, month detail, 320px/desktop layout, and Discreet Home.');
}finally{cdp?.close();chrome.kill();server.kill()}
