import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const url='http://127.0.0.1:4321/';
const port=39453;
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-store-qa-'));
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'4321'},stdio:'ignore',windowsHide:true});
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
 await until(()=>evalJs('location.href.startsWith("http://127.0.0.1:4321/")'),'Local origin not loaded');
 await evalJs(`(async()=>{const s=await import('/storage.js');await s.dismissWelcomeTour();await s.transact(d=>{d.settings.profile={goals:[],pillTracking:null,context:[],checkinStyle:null,completed:true};d.settings.theme="dark";})})()`);
 await send('Page.navigate',{url});
 await until(()=>evalJs('document.querySelector("#main")?.dataset.page==="Today"'),'Today did not load');
 const tap=s=>evalJs(`(()=>{const n=document.querySelector(${JSON.stringify(s)});if(!n)throw Error("Missing "+${JSON.stringify(s)});n.click();return true})()`);
 const shot=async(name)=>{const r=await send('Page.captureScreenshot',{format:'jpeg',quality:89});await writeFile(path.join('deliverables',name+'.jpg'),Buffer.from(r.data,'base64'))};
 const openStore=async()=>{await tap('[data-tab=Tools]');await tap('[data-tool=store]')};
 await openStore();
 await until(()=>evalJs('document.querySelectorAll(".petal-store-card").length===4'),'Missing cards');
 assert.deepEqual(await evalJs('[...document.querySelectorAll(".petal-store-card")].map(x=>x.dataset.unlocked)'),['false','false','false','false']);
 await evalJs(`(async()=>{const m=await import('/model.js');const days=Array.from({length:21},(_,i)=>m.shift(m.dateKey(),i-21));await new Promise((ok,no)=>{const req=indexedDB.open("loom-journal",1);req.onerror=no;req.onsuccess=()=>{const db=req.result,tx=db.transaction("state","readwrite");tx.objectStore("state").put(days,"petals-v1");tx.oncomplete=()=>{db.close();ok()};tx.onerror=no}})})()`);
 await tap('[aria-label="Back to Tools"]');await until(()=>evalJs('Boolean(document.querySelector("[data-tool=store]"))'),'Back arrow did not return to Tools');await openStore();
 await until(()=>evalJs('document.querySelectorAll(`[data-unlocked="true"]`).length===4'),'Missing earned cards');
 for(const [width,height,mobile] of [[320,568,true],[390,844,true],[412,920,true],[1280,810,false]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
  await pause(140);
  assert.equal(await evalJs('document.querySelectorAll("#tabs .tab").length'),5);
  assert.equal(await evalJs('document.querySelector("#tabs [aria-current=page]").dataset.tab'),'Tools');
  assert.equal(await evalJs('Boolean(document.querySelector("#tabs [data-tab=Store]"))'),false);
  assert.equal(await evalJs('document.documentElement.scrollWidth>innerWidth'),false);
  assert.equal(await evalJs('document.querySelectorAll(".petal-store-card h2").length'),4);
  if(mobile)assert.ok(await evalJs('[...document.querySelectorAll("#tabs .tab")].every(x=>x.getBoundingClientRect().width>=44)'));
  if(width===390)await shot('loom-store-mobile-preview');
 }
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await pause(140);
 await tap('[aria-label="Equip Silk bow"]');await tap('[data-tab=Today]');
 const portrait=()=>evalJs(`(()=>{const b=document.querySelector('.loom-center-art').getBoundingClientRect();return [b.x+b.width/2,innerWidth/2,getComputedStyle(document.querySelector('.loom-center-hit'),'::after').backgroundImage]})()`);
 const [center,wanted,asset]=await portrait();assert.ok(Math.abs(center-wanted)<2);assert.match(asset,/petal-silk-bow/);
 await openStore();await until(()=>evalJs('Boolean(document.querySelector("[data-reward=silk-bow] button"))'),'Cannot reopen Store');
 await tap('[aria-label="Open Moonlit Bloom in coloring"]');
 await until(()=>evalJs('Boolean(document.querySelector(`svg[aria-label="Moonlit Bloom coloring page"]`))'),'Direct reward link did not load the editor');
 const count=await evalJs('document.querySelectorAll(".quiet-games-coloring-art [data-region]").length');
 assert.ok(count>=20);
 await evalJs('document.querySelector(\x60.quiet-games-coloring-art [data-region="0"]\x60).dispatchEvent(new MouseEvent("click",{bubbles:true}))');
 await evalJs('window.loomBack()');
 await until(()=>evalJs('Boolean(document.querySelector("[data-color-page=reward-moonlit-bloom]"))'),'Back did not return to rewards');
 await evalJs('document.querySelector("dialog[open]").close()');
 await evalJs('window.loomBack()');
 await until(()=>evalJs('Boolean(document.querySelector("[data-tool=store]"))'),'Android back did not return to Tools');
 assert.deepEqual(errors,[]);
 console.log('Store verified in mobile and desktop Chrome: locks, unlocks, cosmetic artwork, no overflow and direct coloring link.');
}finally{cdp?.close();chrome.kill();server.kill()}
