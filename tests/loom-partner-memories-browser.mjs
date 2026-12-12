import {newShare,getCode} from '../app/partner-crypto.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
import {handlePartnerPhotos} from '../server/partner-photos.mjs';

import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const url='http://127.0.0.1:4431/';
const port=39612;
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-date-qa-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:'4431'},stdio:'ignore',windowsHide:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore',windowsHide:true});
async function until(fn,label){for(let i=0;i<100;i++){try{const v=await fn();if(v)return v}catch{}await pause(45)}throw Error(label)}
let cdp;
try{
 const t=await until(async()=>{const l=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return l.find(x=>x.type==='page')},'No browser target');
 cdp=new WebSocket(t.webSocketDebuggerUrl);await new Promise((r,x)=>{cdp.onopen=r;cdp.onerror=x});
 let id=0;const pending=new Map(), errors=[];
 cdp.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){const h=pending.get(d.id);pending.delete(d.id);if(d.error)h.reject(Error(d.error.message));else h.resolve(d.result)}else if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.text)};
 const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});cdp.send(JSON.stringify({id,method,params}))});
 const evalJs=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};

  const pair=newShare(), relayData=new Map();
  const worker=new PartnerShare({blockConcurrencyWhile:fn=>fn(),storage:{get:k=>relayData.get(k),put:(k,v)=>relayData.set(k,v),setAlarm:()=>{},delete:k=>relayData.delete(k),deleteAll:()=>relayData.clear()}});
  let failClear=false,mapRequests=0,photoSends=0;
  cdp.addEventListener('message',async event=>{
   const d=JSON.parse(event.data);if(d.method!=='Fetch.requestPaused')return;
   const {requestId,request}=d.params;
   try{
    if(request.url.endsWith('/loom-partner-memory-stickers.js')&&process.env.LOOM_TEST_STICKER_FIXTURE==='1'){
     await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'text/javascript'}],body:Buffer.from('export const partnerMemoryStickerGroups=[];').toString('base64')});
     return;
    }
    if(request.url.endsWith('/loom-partner-memory-stickers.js')){await send('Fetch.continueRequest',{requestId});return;}
    if(new URL(request.url).pathname==='/api/invite-map'){
     mapRequests++;
     assert.equal(new URL(request.url).search,'?lat=4.17550&lon=73.50930');
     const fixture={lines:[{kind:'road',points:[[0,.16],[.4,.3],[.6,.8],[1,.9]]},{kind:'water',points:[[.78,0],[.8,.2],[.93,.5],[1,.65]]}],attribution:'\u00a9 OpenStreetMap contributors'};
     await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify(fixture)).toString('base64')});
     return;
    }
    if(failClear&&JSON.parse(request.postData).action==='revoke'){
     await send('Fetch.failRequest',{requestId,errorReason:'InternetDisconnected'});
     return;
    }
    const action=JSON.parse(request.postData).action;
    if(request.url.endsWith('/api/partner-photos')&&action==='photos-send')photoSends++;
    const answer=await (request.url.endsWith('/api/partner-photos')?handlePartnerPhotos:handlePartnerShare)(new Request(request.url,{method:'POST',headers:{Origin:new URL(url).origin,'Content-Type':'application/json'},body:request.postData}),{
      LOOM_PARTNER_RATE:{limit:()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:s=>s,get:()=>worker}
    });
    if(process.env.LOOM_MEMORY_DEBUG==='1')console.log(action,answer.status);
    await send('Fetch.fulfillRequest',{requestId,responseCode:answer.status,responseHeaders:[...answer.headers].map(([name,value])=>({name,value})),body:Buffer.from(await answer.text()).toString('base64')});
   }catch{await send('Fetch.failRequest',{requestId,errorReason:'Failed'})}
  });
  await send('Page.enable');await send('Runtime.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*/api/partner-share'},{urlPattern:'*/api/invite-map*'},{urlPattern:'*/api/partner-photos'},{urlPattern:'*/loom-partner-memory-stickers.js'}]});
  await until(async()=> (await fetch(url+'manifest.webmanifest')).ok,'Server not ready');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url:url+'manifest.webmanifest'});
  await until(()=>evalJs('location.href.startsWith('+JSON.stringify(url)+')'),'Origin not loaded');
  const consentId=crypto.randomUUID();
  const day=await evalJs('(async()=>{const s=await import("/storage.js");const m=await import("/model.js");await s.dismissWelcomeTour();await s.transact(d=>d.settings.profile={completed:true,goals:[],context:[],pillTracking:null,checkinStyle:null});const day=m.dateKey();await s.saveCalendarMarks(day,{sex:true,ovulationEstimate:false});localStorage.setItem("loom-partner-publisher-v1",'+JSON.stringify(JSON.stringify({...pair,consentId,startedAt:Date.now()}))+');localStorage.setItem("loom-partner-auto-consent-v2",'+JSON.stringify(JSON.stringify({slot:pair.slot,id:consentId,energy:false}))+');return day})()');
  await send('Page.navigate',{url});
  const loaded=page=>until(()=>evalJs('document.querySelector("#main")?.dataset.page==='+JSON.stringify(page)),page+' did not open');
  const tap=sel=>evalJs('document.querySelector('+JSON.stringify(sel)+').click()');
  const labelled=async(text,parent='.loom-partner-dates')=>evalJs('Array.from(document.querySelectorAll('+JSON.stringify(parent+' button')+')).find(b=>b.textContent.trim()==='+JSON.stringify(text)+').click()');
  await loaded('Today'); await until(()=>relayData.get('share'),'Owner did not establish pairing'); await pause(180);
  await tap('[data-tab=Tools]');await loaded('Tools');await tap('[data-tool=memories]');await loaded('PartnerMemories');
  const mem=label=>evalJs('Array.from(document.querySelectorAll(".loom-memory button, .loom-memory-editor button")).find(b=>b.textContent.trim()==='+JSON.stringify(label)+'||b.getAttribute("aria-label")==='+JSON.stringify(label)+').click()');
  const tile=name=>evalJs('Array.from(document.querySelectorAll(".loom-memory-tile span")).some(e=>e.textContent==='+JSON.stringify(name)+')');
  const has=text=>evalJs('document.querySelector(".loom-memory")?.textContent.includes('+JSON.stringify(text)+')');
  await until(()=>has('Turn on Memories'),'Owner consent not visible');assert.equal(await has('Take a photo'),false);
  await mem('Turn on Memories');await until(()=>has('Waiting for your partner'),'Owner could not opt in');
  await evalJs('localStorage.setItem("loom-partner-reader-v1",'+JSON.stringify(getCode(pair))+')');
  await send('Page.navigate',{url});await loaded('PartnerToday');
  await tap('[data-tab=Tools]');await loaded('PartnerTools');await tap('[data-tool=memories]');await loaded('PartnerMemories');
  await until(()=>has('Turn on Memories'),'Partner consent not visible');
  await mem('Turn on Memories');await until(()=>has('Take a photo'),'Partner could not opt in');
  const shot=async name=>{
   await mkdir('deliverables',{recursive:true});
   const result=await send('Page.captureScreenshot',{format:'png'});
   await writeFile(path.join('deliverables',name+'.png'),Buffer.from(result.data,'base64'));
  };
  await mem('Take a photo');
  await until(()=>evalJs('document.querySelector(".loom-memory-camera")?.dataset.state==="live"&&!document.querySelector(".loom-memory-shutter")?.disabled'),'Live camera did not load');
  const box=await evalJs('(()=>{const r=document.querySelector(".loom-memory-view").getBoundingClientRect(),s=document.querySelector(".loom-memory-editor").getBoundingClientRect();return {w:r.width,h:r.height,full:s.width===innerWidth&&s.height===innerHeight}})()');
  assert.ok(box.full&&Math.abs(box.w-box.h)<1,'Camera must be a full-screen square preview');
  await shot('loom-memories-camera');
  await mem('Take photo');
  assert.equal(photoSends,0,'Shutter must not send');
  await until(()=>evalJs('document.querySelector(".loom-memory-editor")?.dataset.phase==="edit"'),'Captured photo did not open in editor');
  const square=await evalJs('(()=>{const c=document.querySelector(".loom-memory-canvas");return c.width===c.height&&c.width>32})()');
  assert.ok(square,'Square camera frame must match the captured image');
  assert.equal(await evalJs('document.querySelector(".loom-memory-pen-tools").hidden'),true);
  assert.equal(await evalJs('document.querySelector(".loom-memory-sticker-tools").hidden'),true);
  await until(()=>evalJs('!![...document.querySelectorAll(".loom-memory-editor button")].find(b=>b.textContent==="Done & send"&&!b.hidden&&!b.disabled)'),'Send control did not appear');
  await mem('Charcoal');
  const rect=await evalJs('document.querySelector(".loom-memory-canvas").getBoundingClientRect().toJSON()');
  for(const [type,x,y,buttons] of [['mousePressed',.18,.2,1],['mouseMoved',.42,.44,1],['mouseReleased',.65,.56,0]])
   await send('Input.dispatchMouseEvent',{type,x:rect.left+rect.width*x,y:rect.top+rect.height*y,button:'left',buttons,clickCount:1});
  assert.equal(await evalJs('[...document.querySelectorAll(".loom-memory-editor button")].find(b=>b.textContent==="Undo").disabled'),false);
  assert.equal(photoSends,0,'Drawing must never auto-send');
  if(process.env.LOOM_TEST_STICKER_FIXTURE!=='1'){
   await mem('Stickers');
   for(const group of ['Pia','Ember','Together']){
    await mem(group);
    await evalJs('document.querySelectorAll(".loom-memory-sticker-list img").forEach(i=>i.loading="eager")');
    await until(()=>evalJs('(()=>{const images=[...document.querySelectorAll(".loom-memory-sticker-list img")];return images.length===9&&images.every(i=>i.naturalWidth>0)})()'),'Sticker group not loaded: '+group);
   }
   await tap('.loom-memory-sticker-list button');
   await until(()=>evalJs('!document.querySelector(".loom-memory-active-sticker").hidden'),'Sticker not placed');
  }
  await shot('loom-memories-edited-draft');
  await mem('Done & send');try{await until(()=>has('Photo sent.'),'Partner could not send a synthetic photo')}catch(e){console.log(await evalJs('document.querySelector(".loom-memory").innerText'));throw e}
  assert.equal(await tile('From you'),true);assert.equal(await tile('From your partner'),false);
  await evalJs('localStorage.removeItem("loom-partner-reader-v1")');await send('Page.navigate',{url});await loaded('Today');
  await tap('[data-tab=Tools]');await tap('[data-tool=memories]');await loaded('PartnerMemories');
  await until(()=>tile('From your partner'),'Owner did not save the received photo');
  assert.equal(await tile('From you'),false);
  await evalJs('window.loomOpenPartnerMemories("latest")');
  assert.equal(await evalJs('document.querySelector(".loom-memory-photo").open'),true);
  await mem('Reply with photo');
  await until(()=>evalJs('document.querySelector(".loom-memory-editor[open] .loom-memory-editor-kicker")?.textContent.includes("REPLY")'),'Reply camera did not open');
  assert.equal(photoSends,1,'Open and optional edit did not send again');
  await until(()=>evalJs('!document.querySelector(".loom-memory-photo")'),'Viewer did not close');
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true});
  assert.equal(await evalJs('document.documentElement.scrollWidth'),320);
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:850,deviceScaleFactor:1,mobile:false});
  assert.equal(await evalJs('document.documentElement.scrollWidth<=innerWidth'),true);
  assert.deepEqual(errors,[]);
  console.log('Verified both opt-ins, edited photo transfer, isolated IndexedDB copies, image viewer, and mobile/desktop fit.');
} finally{cdp?.close();chrome.kill();server.kill();}
