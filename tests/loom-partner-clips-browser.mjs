import {newShare,getCode} from '../app/partner-crypto.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
import {handlePartnerClips} from '../server/partner-clips.mjs';
import {handlePartnerPhotos} from '../server/partner-photos.mjs';

import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const url='http://127.0.0.1:4488/';
const port=39688;
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-date-qa-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:'4488'},stdio:'ignore',windowsHide:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore',windowsHide:true});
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
  let failClear=false,mapRequests=0;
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
    const clipRoute=request.url.endsWith('/api/partner-clips');
    const action=clipRoute?request.headers['X-Loom-Clip-Action']:JSON.parse(request.postData).action;
    const answer=await (clipRoute?handlePartnerClips:request.url.endsWith('/api/partner-photos')?handlePartnerPhotos:handlePartnerShare)(new Request(request.url,{method:'POST',
      headers:{...request.headers,Origin:new URL(url).origin,'Content-Type':'application/json'},body:request.postData}),{
      LOOM_PARTNER_RATE:{limit:()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:s=>s,get:()=>worker}
    });
    if(process.env.LOOM_MEMORY_DEBUG==='1')console.log(action,answer.status);
    await send('Fetch.fulfillRequest',{requestId,responseCode:answer.status,responseHeaders:[...answer.headers].map(([name,value])=>({name,value})),body:Buffer.from(await answer.text()).toString('base64')});
   }catch{await send('Fetch.failRequest',{requestId,errorReason:'Failed'})}
  });
  await send('Page.enable');await send('Runtime.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*/api/partner-share'},{urlPattern:'*/api/invite-map*'},{urlPattern:'*/api/partner-photos'},{urlPattern:'*/api/partner-clips'},{urlPattern:'*/loom-partner-memory-stickers.js'}]});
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
  const mem=label=>labelled(label,'.loom-memory');
  const tile=name=>evalJs('Array.from(document.querySelectorAll(".loom-memory-tile span")).some(e=>e.textContent==='+JSON.stringify(name)+')');
  const has=text=>evalJs('document.querySelector(".loom-memory")?.textContent.includes('+JSON.stringify(text)+')');
  await until(()=>has('Turn on Memories'),'Owner consent not visible');assert.equal(await has('Take a photo'),false);
  await mem('Turn on Memories');await until(()=>has('Waiting for your partner'),'Owner could not opt in');
  await evalJs('localStorage.setItem("loom-partner-reader-v1",'+JSON.stringify(getCode(pair))+')');
  await send('Page.navigate',{url});await loaded('PartnerToday');
  await tap('[data-tab=Tools]');await loaded('PartnerTools');await tap('[data-tool=memories]');await loaded('PartnerMemories');
  await until(()=>has('Turn on Memories'),'Partner consent not visible');
  await mem('Turn on Memories');await until(()=>has('Take a photo'),'Partner could not opt in');
  await mem('Take a photo');await until(()=>evalJs('!!document.querySelector(".loom-memory-editor")'),'Clip composer did not load');
  await until(()=>evalJs('document.querySelector(".loom-memory-viewfinder")?.videoWidth>0'),'Synthetic camera did not start');
  const coords=await evalJs('(()=>{const b=document.querySelector(".loom-memory-shutter");b.scrollIntoView({block:"center"});const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
  await send('Input.dispatchMouseEvent',{...coords,type:'mousePressed',button:'left',buttons:1,clickCount:1});
  await pause(1300);
  await send('Input.dispatchMouseEvent',{...coords,type:'mouseReleased',button:'left',buttons:0,clickCount:1});
  try{await until(()=>evalJs('!!document.querySelector(".loom-memory-clip-preview")'),'Clip did not open a local preview')}
  catch(e){console.log(await evalJs('document.querySelector(".loom-memory").innerText'));throw e}
  assert.equal([...relayData.keys()].some(k=>k.startsWith('photo:')),false);
  assert.equal(await evalJs('document.querySelector(".loom-memory-clip-preview video").paused'),true);
  await until(()=>evalJs('document.querySelector(".loom-memory-clip-preview video").videoWidth>0'),'Local playback did not decode its poster/first frame');
  await evalJs('document.querySelector(".loom-memory-clip-preview video").play().then(()=>true)');
  await tap('.loom-memory-clip-preview .loom-memory-send');
  try{await until(()=>has('Clip sent.'),'Clip did not send')}
  catch(e){console.log(await evalJs('document.querySelector(".loom-memory").innerText'));throw e}
  await until(()=>evalJs('!!document.querySelector(".loom-memory-tile[data-clip=true]")'),'Sender could not see clip');

  await evalJs('localStorage.removeItem("loom-partner-reader-v1")');await send('Page.navigate',{url});await loaded('Today');
  await tap('[data-tab=Tools]');await tap('[data-tool=memories]');await loaded('PartnerMemories');
  await until(()=>tile('From your partner'),'Owner did not save the received photo');
  assert.equal(await tile('From you'),false);
  await tap('.loom-memory-tile[data-clip=true]');await until(()=>evalJs('document.querySelector(".loom-memory-photo video").videoWidth>0'),'Received clip did not decode');
  assert.equal(await evalJs('document.querySelector(".loom-memory-photo video").paused'),true);
  assert.equal(await evalJs('document.querySelector(".loom-memory-photo").open'),true);
  await evalJs('window.loomBack()');await until(()=>evalJs('!document.querySelector(".loom-memory-photo")'),'Viewer did not close');
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true});
  assert.equal(await evalJs('document.documentElement.scrollWidth'),320);
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:850,deviceScaleFactor:1,mobile:false});
  assert.equal(await evalJs('document.documentElement.scrollWidth<=innerWidth'),true);
  assert.deepEqual(errors,[]);
  console.log('Verified held shutter, local silent clip playback, deliberate Send after preview, private recipient clip, no autoplay, and mobile/desktop fit.');
} finally{cdp?.close();chrome.kill();server.kill();}
