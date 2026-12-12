import {newShare,getCode} from '../app/partner-crypto.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
import {handlePartnerPhotos} from '../server/partner-photos.mjs';

import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const httpPort=process.env.LOOM_MOMENTS_QA_PORT||'4527';
const port=Number(process.env.LOOM_MOMENTS_CDP_PORT||39671);
const url='http://127.0.0.1:'+httpPort+'/';
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-date-qa-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:httpPort},stdio:'ignore',windowsHide:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore',windowsHide:true});
async function until(fn,label){for(let i=0;i<100;i++){try{const v=await fn();if(v)return v}catch{}await pause(45)}throw Error(label)}
let cdp;
try{
 const t=await until(async()=>{const l=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return l.find(x=>x.type==='page')},'No browser target');
 cdp=new WebSocket(t.webSocketDebuggerUrl);await new Promise((r,x)=>{cdp.onopen=r;cdp.onerror=x});
 let id=0;const pending=new Map(), errors=[];
 cdp.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){const h=pending.get(d.id);pending.delete(d.id);if(d.error)h.reject(Error(d.error.message));else h.resolve(d.result)}else if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.text)};
 const send=(method,params={})=>new Promise((resolve,reject)=>{const current=++id;const timer=setTimeout(()=>{pending.delete(current);reject(Error('CDP timed out: '+method))},10000);pending.set(current,{resolve:x=>{clearTimeout(timer);resolve(x)},reject:x=>{clearTimeout(timer);reject(x)}});cdp.send(JSON.stringify({id:current,method,params}))});
 const evalJs=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};

  const pair=newShare(), relayData=new Map();
  const worker=new PartnerShare({blockConcurrencyWhile:fn=>fn(),storage:{get:k=>relayData.get(k),put:(k,v)=>relayData.set(k,v),setAlarm:()=>{},getAlarm:()=>null,delete:k=>relayData.delete(k),deleteAll:()=>relayData.clear()}});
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
    const action=JSON.parse(request.postData).action;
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
  const mem=label=>evalJs('Array.from(document.querySelectorAll(".loom-memory button,.loom-memory-editor[open] button")).find(b=>b.getClientRects().length&&b.textContent.trim()==='+JSON.stringify(label)+').click()');
  const tile=name=>evalJs('Array.from(document.querySelectorAll(".loom-memory-tile span")).some(e=>e.textContent==='+JSON.stringify(name)+')');
  const has=text=>evalJs('document.querySelector(".loom-memory")?.textContent.includes('+JSON.stringify(text)+')');
  await until(()=>has('Turn on Memories'),'Owner consent not visible');assert.equal(await has('Take a photo'),false);
  await mem('Turn on Memories');await until(()=>has('Waiting for your partner'),'Owner could not opt in');
  await evalJs('localStorage.setItem("loom-partner-reader-v1",'+JSON.stringify(getCode(pair))+')');
  await send('Page.navigate',{url});await loaded('PartnerToday');
  console.log('On owner and partner views.');await tap('[data-tab=Tools]');await loaded('PartnerTools');await tap('[data-tool=memories]');await loaded('PartnerMemories');
  await until(()=>has('Turn on Memories'),'Partner consent not visible');
  await mem('Turn on Memories');await until(()=>has('Take a photo'),'Partner could not opt in');
  await mem('Take a photo');console.log('Opening partner camera.');await until(()=>evalJs('!!document.querySelector(".loom-memory-camera input[type=file]")'),'Editor did not load');
  await evalJs('(async()=>{const c=document.createElement("canvas");c.width=480;c.height=640;const ctx=c.getContext("2d");ctx.fillStyle="#c9799b";ctx.fillRect(0,0,480,640);ctx.fillStyle="#21305a";ctx.fillRect(16,36,170,200);const b=await new Promise(resolve=>c.toBlob(resolve,"image/jpeg",.87));const file=new File([b],"synthetic.jpg",{type:"image/jpeg"});const dt=new DataTransfer();dt.items.add(file);const input=document.querySelector(".loom-memory-camera input[type=file]");input.files=dt.files;input.dispatchEvent(new Event("change"));})()');
  await until(()=>evalJs('!![...document.querySelectorAll(".loom-memory-editor button")].find(b=>b.textContent==="Done & send"&&b.getClientRects().length>0&&!b.disabled)'),'Send control did not appear');
  if(process.env.LOOM_TEST_STICKER_FIXTURE!=='1'){
   await mem('Stickers');
   for(const group of ['Pia','Ember','Together']){
    await mem(group);
    await evalJs('document.querySelectorAll(".loom-memory-sticker-list img").forEach(i=>i.loading="eager")');
    await until(()=>evalJs('(()=>{const images=[...document.querySelectorAll(".loom-memory-sticker-list img")];return images.length===9&&images.every(i=>i.naturalWidth>0)})()'),'Sticker group not loaded: '+group);
   }
   await tap('.loom-memory-sticker-list button');
  }
  await tap('.loom-memory-send');try{await until(()=>has('Photo sent.'),'Partner could not send a synthetic photo')}catch(e){console.log(await evalJs('document.querySelector(".loom-memory").innerText'));throw e}
  assert.equal(await tile('From you'),true);assert.equal(await tile('From your partner'),false);
  await mem('Write an Open When note');
  await evalJs('(()=>{const t=document.querySelector(".loom-connected-envelope textarea");t.value="A small synthetic note.";})()');
  await mem('Seal and send');
  await until(()=>has('Sent: Open after your shift'),'Sent note did not show');
  const nudgeOnRelay=()=>relayData.get('connected-moments-v1')?.rows.filter(x=>x.kind==='nudge').length||0;
  const openNudge=()=>tap('.loom-connected-moments > button:nth-of-type(2)');
  const nudgeOpen=()=>evalJs('Boolean(document.querySelector(".loom-nudge-sheet[open]"))');
  const confirmNudge=async()=>{
   const {x,y}=await evalJs('(()=>{const b=document.querySelector(".loom-nudge-sheet .primary");b.scrollIntoView({block:"center"});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
   await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
   await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  };
  await openNudge();assert.equal(await nudgeOpen(),true);
  assert.equal(await evalJs('document.activeElement.textContent'),'Cancel');
  assert.equal(nudgeOnRelay(),0);
  await tap('.loom-nudge-sheet .primary');
  assert.equal(nudgeOnRelay(),0,'Synthetic click cannot authorize send');
  assert.equal(await evalJs('window.loomBack()'),true);
  await until(()=>evalJs('!document.querySelector(".loom-nudge-sheet")'),'Back did not dismiss the nudge');
  assert.equal(nudgeOnRelay(),0,'Back dismisses without sending');
  await openNudge();
  await until(nudgeOpen,'Nudge did not reopen after Back');
  await evalJs('Object.defineProperty(navigator,"onLine",{configurable:true,value:false})');
  await confirmNudge();
  try{await until(()=>has('offline. Nothing was sent.'),'Offline reason not shown');}catch(error){console.log(await evalJs('(()=>{const n=document.querySelector(".loom-nudge-sheet");const b=n?.querySelector(".primary");const r=b?.getBoundingClientRect();return {online:navigator.onLine,txt:n?.innerText,active:document.activeElement?.textContent,rect:r?.toJSON(),target:r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.className}})()'));throw error;}
  assert.equal(nudgeOnRelay(),0);
  await evalJs('delete navigator.onLine;window.dispatchEvent(new Event("online"));');
  await pause(180);
  assert.equal(nudgeOnRelay(),0,'Reconnect must not send a pending nudge');
  await confirmNudge();
  await until(()=>nudgeOnRelay()===1,'Nudge did not reach relay after explicit trusted confirmation');
  await until(()=>evalJs('!document.querySelector(".loom-nudge-sheet[open]")'),'Nudge confirmation did not finish');
  assert.equal(JSON.stringify(relayData.get('connected-moments-v1')).includes('A small synthetic note.'),false);
 if(process.env.LOOM_TEST_SEALED_MEDIA==='1'){
   async function createEnclosure(theme,kind,text){
    await until(async()=>{if(await evalJs('!!document.querySelector(".loom-connected-envelope[open] textarea")'))return true;await mem('Write an Open When note');return false},'Compose did not open');
    await evalJs('(()=>{const d=document.querySelector(".loom-connected-envelope");d.querySelector("select").value='+JSON.stringify(theme)+';d.querySelector("textarea").value='+JSON.stringify(text)+';})()');
    await mem(kind==='photo'?'Attach a photo':'Draw a doodle');
    await until(()=>evalJs('!!document.querySelector(".loom-connected-envelope .loom-memory-editor[open]")'),'Enclosure editor did not show');
    if(kind==='photo'){
     await evalJs('(async()=>{const c=document.createElement("canvas");c.width=480;c.height=640;const ctx=c.getContext("2d");ctx.fillStyle="#b34d8b";ctx.fillRect(0,0,480,640);ctx.fillStyle="#21305a";ctx.fillRect(16,36,170,200);const b=await new Promise(ok=>c.toBlob(ok,"image/jpeg",.87));const dt=new DataTransfer();dt.items.add(new File([b],"sealed-sample.jpg",{type:"image/jpeg"}));const input=document.querySelector(".loom-connected-envelope input[type=file]");input.files=dt.files;input.dispatchEvent(new Event("change"));})()');
    }else{
     const spot=await evalJs('(()=>{const c=document.querySelector(".loom-connected-envelope canvas");c.scrollIntoView({block:"center"});const r=c.getBoundingClientRect();return {x:Math.round(r.left+r.width*.42),y:Math.round(r.top+r.height*.43)};})()');
     await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...spot});
     await send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:spot.x+22,y:spot.y+18});
     await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:spot.x+22,y:spot.y+18});
    }
    await until(()=>evalJs('Array.from(document.querySelectorAll(".loom-connected-envelope .loom-memory-editor button")).some(b=>b.textContent==="Add to note"&&b.getClientRects().length>0&&!b.disabled)'),'Could not finish draft attachment');
    const before=[...relayData.keys()].filter(x=>x.startsWith('open-when-sealed:')).length;
    await mem('Add to note');
    await until(()=>evalJs('!!document.querySelector(".loom-connected-attachment-preview img")'),'No attachment preview');
    assert.equal([...relayData.keys()].filter(x=>x.startsWith('open-when-sealed:')).length,before);
    await mem('Seal and send');
    await until(()=>[...relayData.keys()].filter(x=>x.startsWith('open-when-sealed:')).length===before+1,'Explicit Seal and send did not reach relay');
    await until(()=>evalJs('!document.querySelector(".loom-connected-envelope")'),'Compose did not close');
    assert.equal(JSON.stringify([...relayData]).includes(text),false);
    assert.equal(await evalJs('document.querySelectorAll(".loom-memory-tile").length'),1);
   }
   await createEnclosure('miss-me','photo','Synthetic sealed photo note');
   await createEnclosure('small-win','doodle','Synthetic sealed doodle note');
 }
  await evalJs('localStorage.removeItem("loom-partner-reader-v1")');await send('Page.navigate',{url});await loaded('Today');
  await tap('[data-tab=Tools]');await tap('[data-tool=memories]');await loaded('PartnerMemories');
  await until(()=>tile('From your partner'),'Owner did not save the received photo');
  assert.equal(await tile('From you'),false);
  await until(()=>has('Your partner is thinking of you.'),'Receiver did not see nudge');
  assert.equal(await evalJs('document.querySelector(".loom-nudge-wave").getAttribute("aria-hidden")'),'true');
  assert.equal(await evalJs('document.querySelector(".loom-nudge-avatar img").alt'),'');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  assert.equal(await evalJs('getComputedStyle(document.querySelector(".loom-nudge-wave")).animationName'),'none');
  assert.equal(await has('A small synthetic note.'),false);
 if(process.env.LOOM_TEST_SEALED_MEDIA==='1'){
  assert.equal(await has('Synthetic sealed photo note'),false);
  assert.equal(await has('Synthetic sealed doodle note'),false);
  assert.equal(await evalJs('!!document.querySelector(".loom-sealed-enclosure-photo")'),false);
  const rows=await evalJs('(async()=>{const m=await import("/loom-connected-moments.js");return m.createConnectedMomentsStore().list('+JSON.stringify('owner:'+pair.slot)+').then(rs=>rs.filter(x=>x.theme).map(x=>({theme:x.theme,encrypted:!!x.envelope,plaintext:!!x.data,opened:!!x.opened})));})()');
  assert.equal(rows.length,2);assert.ok(rows.every(x=>x.encrypted&&!x.plaintext&&!x.opened));
  for(const [theme,text,alt] of [['Open when you miss me','Synthetic sealed photo note','A photo sealed with this note'],['Open when you have a small win','Synthetic sealed doodle note','A doodle sealed with this note']]){
   await until(()=>has('Sealed: '+theme),'Sealed preview did not render');
   await mem('Sealed: '+theme);
   await until(()=>has(text),'Body did not render after opening: '+text);
   assert.equal(await evalJs('document.querySelector(".loom-sealed-enclosure-photo")?.alt'),alt);
   await until(()=>evalJs('document.querySelector(".loom-sealed-enclosure-photo")?.naturalWidth>0'),'Sealed image could not decode');
   await mem('Close');
   await until(()=>evalJs('!document.querySelector(".loom-sealed-enclosure-photo")'),'Opened artwork persisted outside viewer');
  }
  assert.equal(await evalJs('document.querySelectorAll(".loom-memory-tile").length'),1);
  assert.equal([...relayData.keys()].filter(x=>x.startsWith('open-when-sealed:')).length,0);
 }

  await evalJs('Array.from(document.querySelectorAll(".loom-connected-note-preview")).find(b=>b.textContent.endsWith("Open after your shift")).click()');
  assert.equal(await has('A small synthetic note.'),true);
  await evalJs('document.querySelector(".loom-connected-envelope").close()');
  await until(()=>evalJs('!document.querySelector(".loom-connected-envelope")'),'Envelope did not close');
  await tap('.loom-memory-tile');assert.equal(await evalJs('document.querySelector(".loom-memory-photo").open'),true);
  await evalJs('window.loomBack()');await until(()=>evalJs('!document.querySelector(".loom-memory-photo")'),'Viewer did not close');
  await tap('.loom-memory-tile');await mem('Reply with photo');
  await evalJs('(async()=>{const c=document.createElement("canvas");c.width=480;c.height=640;const ctx=c.getContext("2d");ctx.fillStyle="#c9799b";ctx.fillRect(0,0,480,640);ctx.fillStyle="#21305a";ctx.fillRect(16,36,170,200);const b=await new Promise(resolve=>c.toBlob(resolve,"image/jpeg",.87));const file=new File([b],"synthetic.jpg",{type:"image/jpeg"});const dt=new DataTransfer();dt.items.add(file);const input=document.querySelector(".loom-memory-camera input[type=file]");input.files=dt.files;input.dispatchEvent(new Event("change"));})()');
  await until(()=>evalJs('!![...document.querySelectorAll(" .loom-memory-editor button")].find(b=>b.textContent==="Done & send"&&b.getClientRects().length>0&&!b.disabled)'),'Reply Send did not appear');
  await tap('.loom-memory-send');await until(()=>has('Two sides of the same moment'),'Photo reply did not pair on this device');
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true});
  assert.equal(await evalJs('document.documentElement.scrollWidth'),320);
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:850,deviceScaleFactor:1,mobile:false});
  assert.equal(await evalJs('document.documentElement.scrollWidth<=innerWidth'),true);
  assert.deepEqual(errors,[]);
  console.log('Verified both opt-ins, encrypted notes and nudges, sealed reveal, photo transfer, isolated IndexedDB copies, and mobile/desktop fit.');
} finally{cdp?.close();chrome.kill();server.kill();}
