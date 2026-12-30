import {newShare,getCode} from '../app/partner-crypto.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';

import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const url='http://127.0.0.1:4319/';
const port=39449;
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-date-qa-'));
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'4319'},stdio:'ignore',windowsHide:true});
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

  const pair=newShare(), relayData=new Map();
  const worker=new PartnerShare({blockConcurrencyWhile:fn=>fn(),storage:{get:k=>relayData.get(k),put:(k,v)=>relayData.set(k,v),setAlarm:()=>{},deleteAll:()=>relayData.clear()}});
  let failClear=false,mapRequests=0,partnerRequests=0;
  cdp.addEventListener('message',async event=>{
   const d=JSON.parse(event.data);if(d.method!=='Fetch.requestPaused')return;
   const {requestId,request}=d.params;
   try{
    if(new URL(request.url).pathname==='/api/invite-map'){
     mapRequests++;
     assert.equal(new URL(request.url).search,'?lat=4.17550&lon=73.50930');
     const fixture={lines:[{kind:'road',points:[[0,.16],[.4,.3],[.6,.8],[1,.9]]},{kind:'water',points:[[.78,0],[.8,.2],[.93,.5],[1,.65]]}],attribution:'\u00a9 OpenStreetMap contributors'};
     await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify(fixture)).toString('base64')});
     return;
    }
    partnerRequests++;
    if(failClear&&JSON.parse(request.postData).action==='revoke'){
     await send('Fetch.failRequest',{requestId,errorReason:'InternetDisconnected'});
     return;
    }
    const answer=await handlePartnerShare(new Request(request.url,{method:'POST',headers:{Origin:new URL(url).origin,'Content-Type':'application/json'},body:request.postData}),{
      LOOM_PARTNER_RATE:{limit:()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:s=>s,get:()=>worker}
    });
    await send('Fetch.fulfillRequest',{requestId,responseCode:answer.status,responseHeaders:[...answer.headers].map(([name,value])=>({name,value})),body:Buffer.from(await answer.text()).toString('base64')});
   }catch{await send('Fetch.failRequest',{requestId,errorReason:'Failed'})}
  });
  await send('Page.enable');await send('Runtime.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*/api/partner-share'},{urlPattern:'*/api/invite-map*'}]});
  await until(async()=> (await fetch(url+'manifest.webmanifest')).ok,'Server not ready');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url:url+'manifest.webmanifest'});
  await until(()=>evalJs('location.href.startsWith('+JSON.stringify(url)+')'),'Origin not loaded');
  const consentId=crypto.randomUUID();
  const day=await evalJs('(async()=>{const s=await import("/storage.js");const m=await import("/model.js");await s.dismissWelcomeTour();await s.transact(d=>d.settings.profile={completed:true,goals:[],context:[],pillTracking:null,checkinStyle:null});const day=m.dateKey();await s.saveCalendarMarks(day,{sex:true,ovulationEstimate:false});return day})()');
  await send('Page.navigate',{url});
  const loaded=page=>until(()=>evalJs('document.querySelector("#main")?.dataset.page==='+JSON.stringify(page)),page+' did not open');
  const tap=sel=>evalJs('document.querySelector('+JSON.stringify(sel)+').click()');
  const labelled=async(text,parent='.loom-partner-dates')=>evalJs('Array.from(document.querySelectorAll('+JSON.stringify(parent+' button')+')).find(b=>b.textContent.trim()==='+JSON.stringify(text)+').click()');
  await loaded('Today');await tap('[data-tab=Tools]');await loaded('Tools');
  await tap('[data-tool=dates]');await loaded('PartnerDates');
  await until(()=>evalJs('document.querySelector(".partner-date-empty")&&document.querySelector("#partner-dates-title").textContent==="Date planner"'),'Unlinked date planner did not open');
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true});
  assert.ok(await evalJs('(()=>{const dock=document.querySelector(".partner-date-dock"),r=dock.getBoundingClientRect(),tab=document.querySelector("#tabs").getBoundingClientRect();return dock.parentElement.lastElementChild===dock&&r.bottom<=tab.top&&r.left>=0&&r.right<=innerWidth&&[...dock.children].every(b=>b.getBoundingClientRect().height>=44)})()'));
  assert.equal(await evalJs('document.querySelector(".partner-date-dock").textContent.includes("Plan with Loom")'),false);
  const todayChat=async()=>{await tap('[data-tab=Today]');await loaded('Today');await tap('.bloom-stage');await loaded('Checkin');};
  const reply=text=>evalJs('(()=>{const i=document.querySelector(".checkin-reply-input");i.value='+JSON.stringify(text)+';i.form.requestSubmit()})()');
  await todayChat();await reply('Help me plan a date');
  await until(()=>evalJs('document.querySelector("#talk-question").textContent.includes("What kind of date")'),'Date conversation did not start');
  await reply('Private sunset');await until(()=>evalJs('document.querySelector("#talk-question").textContent.includes("Where would you like")'),'Did not ask for the venue');
  await reply('Harbor steps');await until(()=>evalJs('document.querySelector("#talk-question").textContent.includes("What day")'),'Did not ask for the day');
  await reply('Tomorrow');await until(()=>evalJs('document.querySelector("#talk-question").textContent.includes("What time")'),'Did not ask for the time');
  await reply('7:30 pm');
  await until(()=>evalJs('document.querySelector(".loom-date-plan-review")?.textContent.includes("19:30")'),'Did not show the date review');
  assert.equal(await evalJs('localStorage.getItem("loom-private-dates-v1")'),null,'Reviewing the draft must not save it');
  await labelled('Save date','.checkin-page');
  await until(()=>evalJs('document.querySelector("#talk-question").textContent.includes("Date saved")'),'The date was not saved from the chat');
  await labelled('Done','.checkin-page');await loaded('Today');
  await tap('[data-tab=Tools]');await tap('[data-tool=dates]');await loaded('PartnerDates');
  await until(()=>evalJs('document.querySelector(".partner-date-card h3")?.textContent==="Private sunset"'),'Private date did not save');
  assert.match(await evalJs('document.querySelector(".partner-date-card").textContent'),/Only on this device.*19:30.*Harbor steps/s);
  assert.equal(partnerRequests,0,'Unlinked planning must not call the partner relay');
  await tap('[data-invite-date]');
  assert.match(await evalJs('document.querySelector(".loom-invite-card h3").textContent'),/Private sunset/);
  assert.match(await evalJs('document.querySelector(".loom-invite-card").textContent'),/Harbor steps/);
  await evalJs('window.loomBack()');
  await send('Page.navigate',{url});await loaded('Today');await tap('[data-tab=Tools]');await tap('[data-tool=dates]');await loaded('PartnerDates');
  await until(()=>evalJs('document.querySelector(".partner-date-card h3")?.textContent==="Private sunset"'),'Private date did not survive reload');
  await evalJs('localStorage.setItem("loom-partner-publisher-v1",'+JSON.stringify(JSON.stringify({...pair,consentId,startedAt:Date.now()}))+');localStorage.setItem("loom-partner-auto-consent-v2",'+JSON.stringify(JSON.stringify({slot:pair.slot,id:consentId,energy:false}))+')');
  await send('Page.navigate',{url});
  await loaded('Today');await until(()=>relayData.get('share'),'Owner did not establish pairing');
  await tap('[data-tab=Tools]');await loaded('Tools');
  await tap('[data-tool=dates]');await loaded('PartnerDates');
  await until(()=>evalJs('document.querySelector(".partner-date-card h3")?.textContent==="Private sunset"'),'Linked owner did not retain private plans');
  await labelled('Add a date');
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true});
  await until(()=>evalJs('document.querySelector(".loom-date-card-editor img")?.naturalWidth>0'),'Date card artwork is not visible');
  assert.ok(await evalJs('document.querySelectorAll(".loom-date-card-editor .loom-invite-paper input").length===4&&document.documentElement.scrollWidth===innerWidth'));
  await tap('.loom-date-card-customize summary');
  await tap('.loom-date-card-customize [data-theme-option=cherry]');
  await tap('.loom-date-card-customize [data-art=two-cocoa-cups]');
  assert.equal(await evalJs('document.querySelector(".loom-date-card-editor").dataset.inviteTheme'),'cherry');
  await tap('.loom-date-card-customize summary');
  await evalJs('document.querySelector("[name=title]").value="Dinner together"');
  await evalJs('document.querySelector("[name=time]").value="19:30";document.querySelector("[name=place]").value="Harbor table"');
  assert.ok(await evalJs('(()=>{const r=document.querySelector(".loom-date-card-save").getBoundingClientRect(),t=document.querySelector("#tabs").getBoundingClientRect();return r.bottom<=t.top&&r.width>200})()'));
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const snap=await send('Page.captureScreenshot',{format:'png'});
  await writeFile('deliverables/loom-editable-date-card-preview.png',Buffer.from(snap.data,'base64'));
  await evalJs('document.querySelector("[name=repeat]").value="weekly";document.querySelector(".partner-date-editor").requestSubmit()');
  await until(()=>evalJs('document.querySelector(".partner-date-card h3")?.textContent==="Dinner together"'),'Date did not save');

  const inviteRevision=relayData.get('share').calendar.revision;
  await tap('[data-invite-date]');
  assert.match(await evalJs('document.querySelector(".loom-invite-card h3").textContent'),/Dinner together/);
  assert.ok(await evalJs('document.querySelector(".loom-invite-art-options [data-art=two-cocoa-cups]").getAttribute("aria-pressed")==="true"'));
  assert.ok(await evalJs('[...document.querySelectorAll(".loom-invite-options select")].some(s=>s.value==="cherry")'));
  assert.match(await evalJs('document.querySelector(".loom-invite-card").textContent'),/Harbor table/);
  assert.equal(await evalJs('document.querySelectorAll(".loom-invite-thumb").length'),9);
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true});
  assert.equal(await evalJs('document.documentElement.scrollWidth'),320);
  await tap('[data-art=lagoon-swim]');
  await until(()=>evalJs('document.querySelector(".loom-invite-hero")?.naturalWidth>0&&document.querySelector(".loom-invite-hero").src.includes("lagoon-swim")'),'Animated swim art did not load');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await until(()=>evalJs('document.querySelector(".loom-invite-hero")?.src.endsWith("-still.webp")'),'Reduced motion did not stop the art');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await evalJs(`(()=>{const values=[...document.querySelectorAll(".loom-invite-values input,.loom-invite-values textarea")];
   for(const [i,v] of [[0,"Dinner with Sam"],[2,"19:45"],[3,"Min"],[4,"Harbor Café"],[5,"See you by the window."]]){
    values[i].value=v;values[i].dispatchEvent(new Event("input",{bubbles:true}));
   }
   const old=URL.createObjectURL;URL.createObjectURL=b=>{window.testInviteBlob=b;return old.call(URL,b)};
   const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download?.startsWith("loom-invite-"))return;return click.call(this)}
  })()`);
  assert.match(await evalJs('document.querySelector(".loom-invite-card").textContent'),/Dinner with Sam.*Harbor Café/s);
  await labelled('Download invite GIF');
  await until(()=>evalJs('window.testInviteBlob?.type==="image/gif"'),'Personalized GIF export did not finish');
  assert.deepEqual(await evalJs(`(async()=>{const g=LoomGif.decodeGif(await window.testInviteBlob.arrayBuffer());return [g.width,g.height,g.frames.length,g.frames.reduce((s,f)=>s+f.delayMs,0),g.loop]})()`),[360,470,24,3000,0]);


  await evalJs(`(()=>{const options=document.querySelectorAll(".loom-invite-location");
   const extra=options[0];extra.open=true;
   for(const [i,v] of [[0,"Wear blue"],[1,"A towel and sunscreen"]]){
    const input=extra.querySelectorAll("input")[i];input.value=v;input.dispatchEvent(new Event("input",{bubbles:true}));
   }
   options[1].open=true;const loc=options[1].querySelector("input");loc.value="4.17550, 73.50930";loc.dispatchEvent(new Event("input",{bubbles:true}));
  })()`);
  assert.equal(mapRequests,0,'Map data must not be requested while typing the location');
  await labelled('Generate map');
  await until(()=>evalJs('Boolean(document.querySelector(".loom-invite-map canvas"))'),'Real map geometry was not rendered');
  assert.equal(mapRequests,1);
  assert.match(await evalJs('document.querySelector(".loom-invite-card").textContent'),/Dress code: Wear blue.*What to bring: A towel and sunscreen/s);
  await evalJs('window.testInviteBlob=null');
  await labelled('Download invite GIF');
  await until(()=>evalJs('window.testInviteBlob?.type==="image/gif"'),'GIF with OpenStreetMap did not export');
  const mapGif=await evalJs(`(async()=>{const g=LoomGif.decodeGif(await window.testInviteBlob.arrayBuffer());const rgba=g.frames[0].rgba;return [g.width,g.height,g.frames.length,...rgba.slice((630*g.width+180)*4,(630*g.width+180)*4+3)]})()`);
  assert.deepEqual(mapGif.slice(0,3),[360,767,24]);
  assert.ok(mapGif[3]>120,'The map panel should occupy its export region.');

  await evalJs(`(()=>{window.LoomAndroid={saveInvitationFile:(data,name,mime)=>{window.nativeInvite={magic:atob(data.slice(0,8)),name,mime};return "ok"}}})()`);
  await labelled('Download invite GIF');
  await until(()=>evalJs('Boolean(window.nativeInvite)'),'Android invite save bridge was not called');
  assert.match(await evalJs('window.nativeInvite.magic'),/^GIF89a/);
  assert.equal(await evalJs('window.nativeInvite.mime'),'image/gif');
  await evalJs('delete window.LoomAndroid');
  assert.equal(relayData.get('share').calendar.revision,inviteRevision,'Invite editing and export must not sync to the relay');
  assert.equal(await evalJs('window.loomBack()'),true);await loaded('PartnerDates');
  assert.equal(await evalJs('document.querySelector(".loom-invite-studio")'),null);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const marker='.bloom-week [data-date="'+day+'"] .calendar-date-glow';
  await tap('[data-tab=Today]');await loaded('Today');
  await until(()=>evalJs('!!document.querySelector('+JSON.stringify(marker)+')'),'Today did not show the local glow');
  await tap('[data-tab=Insights]');await loaded('Insights');
  await until(()=>evalJs('!!document.querySelector(".insight-day .calendar-date-glow")'),'Insights did not show the local glow');
  assert.equal(JSON.stringify(relayData.get('share')).includes('Dinner together'),false);
  await evalJs('localStorage.setItem("loom-partner-reader-v1",'+JSON.stringify(getCode(pair))+')');
  await send('Page.navigate',{url});
  await loaded('PartnerToday');
  await tap('#tabs [data-tab=Today]');await until(()=>evalJs('document.querySelector(".partner-ember-chat")?.open'),'Ask Ember did not open from Today');
  const ember=text=>evalJs('(()=>{const i=document.querySelector(".partner-ember-chat form input");i.value='+JSON.stringify(text)+';i.form.requestSubmit()})()');
  await ember('Help me plan a date');await ember('Coffee date');await ember('A quiet cafe');await ember('Tomorrow');await ember('Noon');
  assert.match(await evalJs('document.querySelector(".partner-ember-chat .loom-date-plan-review").textContent'),/Coffee date.*A quiet cafe.*12:00/s);
  await labelled('Cancel plan','.partner-ember-chat');await evalJs('window.loomBack()');
  assert.equal(relayData.get('share').calendar.revision,inviteRevision,'Canceling from Ask Ember must not save a plan');
  await tap('[data-tab=Insights]');await loaded('PartnerInsights');
  await until(()=>evalJs('!!document.querySelector(".partner-shared-calendar .calendar-partnerDate-shape")'),'Partner calendar did not show its shared date');
  assert.equal(await evalJs('!!document.querySelector(".partner-shared-calendar .calendar-date-glow")'),false,'Dates must not reveal sex when calendar sharing is off');
  await tap('[data-tab=Tools]');await loaded('PartnerTools');
  await labelled('Open partner dates','.loom-partner-view');await loaded('PartnerPartnerDates');
  await until(()=>evalJs('document.querySelector(".partner-date-card h3")?.textContent==="Dinner together"'),'Linked partner did not receive the saved date');
  assert.match(await evalJs('document.querySelector(".partner-date-card").textContent'),/Every week/);
  assert.equal(await evalJs('document.querySelector(".loom-partner-dates").textContent.includes("Private sunset")'),false,'Private plans must not appear for the linked partner');
  await tap('[data-invite-date]');
  assert.equal(await evalJs('document.querySelector(".loom-invite-card h3").textContent'),'Dinner together');
  assert.equal(await evalJs('window.loomBack()'),true);await loaded('PartnerPartnerDates');
  await tap('[data-edit-date]');await evalJs('document.querySelector("[name=title]").value="Dinner and a walk";document.querySelector(".partner-date-editor").requestSubmit()');
  await until(()=>evalJs('document.querySelector(".partner-date-card h3")?.textContent==="Dinner and a walk"'),'Partner edit did not save');
  assert.equal(await evalJs('!!document.querySelector(".calendar-date-glow")'),false);
  assert.equal(await evalJs('window.loomBack()'),true);await loaded('PartnerTools');
  await evalJs('localStorage.removeItem("loom-partner-reader-v1")');
  await send('Page.navigate',{url});await loaded('Today');
  await tap('[data-tab=Tools]');
  assert.equal(await evalJs('!!document.querySelector("#tools-ask-loom")'),false);await tap('[data-tab=Guides]');await tap('#guides-ask-loom');await loaded('Ask');
  await evalJs('const field=document.querySelector("#loom-guide-chat-input");field.value="Log date night: Picnic today";field.form.requestSubmit()');
  await loaded('PartnerDates');
  await until(()=>evalJs('document.querySelector("[name=title]")?.value==="Picnic"'),'Ask Loom did not draft a log');
  assert.equal(relayData.get('share').calendar.revision,2,'Draft must not be shared before saving');
  await labelled('Cancel');
  await until(()=>evalJs('document.querySelector(".partner-date-card h3")?.textContent==="Dinner and a walk"'),'Owner did not get partner edit');
  const calendarSettings=async()=>{
   await tap('[data-tab=Tools]');
   await tap('[data-tool=settings]');await loaded('Settings');
   await labelled('Partner sharing','#main');await loaded('Partner');
  };
  cdp.addEventListener('message',event=>{
   const message=JSON.parse(event.data);
   if(message.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true});
  });
  await calendarSettings();
  await labelled('Update partner link','#main');
  await until(()=>relayData.get('share')?.markers,'Calendar opt-in did not sync');
  await evalJs('localStorage.setItem("loom-partner-reader-v1",'+JSON.stringify(getCode(pair))+')');
  await send('Page.navigate',{url});await loaded('PartnerToday');
  await tap('[data-tab=Insights]');await loaded('PartnerInsights');
  await until(()=>evalJs('!!document.querySelector(".partner-shared-calendar [data-date] .calendar-date-glow")'),'Opted-in partner did not get the date and sex glow');
  const name=await evalJs('document.querySelector(".partner-shared-calendar .calendar-date-glow").closest("button").getAttribute("aria-label")');
  assert.match(name,/Sex logged, Partner date/);
  await evalJs('localStorage.removeItem("loom-partner-reader-v1")');
  await send('Page.navigate',{url});await loaded('Today');
  await calendarSettings();
  failClear=true;
  await labelled('Disconnect partner link','#main');
  await until(()=>evalJs('document.querySelector("#main").textContent.includes("The code will be turned off when Loom reconnects.")'),'Offline turn-off did not show pending');
  assert.ok(relayData.get('share')?.markers,'Offline turn-off cannot pretend to remove data from the relay');
  failClear=false;
  await evalJs('window.dispatchEvent(new Event("online"))');
  await until(()=>!relayData.get('share')?.markers,'Calendar turned off locally but remained on the relay');
  assert.equal(relayData.get('share')?.revoked,true,'Disconnecting must revoke the partner code');
  await evalJs('localStorage.setItem("loom-partner-reader-v1",'+JSON.stringify(getCode(pair))+')');
  await send('Page.navigate',{url});await loaded('PartnerToday');
  await tap('[data-tab=Insights]');await loaded('PartnerInsights');
  const shared='.partner-shared-calendar [data-date="'+day+'"]';
  await until(()=>evalJs('!!document.querySelector(".partner-shared-calendar")'),'Partner calendar did not reopen');
  await until(()=>evalJs('document.querySelector(".partner-shared-calendar h2")?.textContent==="Saved calendar"'),'Disconnected view did not identify the local calendar');
  await until(()=>evalJs('!!document.querySelector('+JSON.stringify(shared+' .calendar-partnerDate-shape')+')'),'Previously synced date missing from the saved calendar');
  assert.equal(await evalJs('!!document.querySelector('+JSON.stringify(shared+' .calendar-sex-shape')+')'),false,'Partner retained a sex marker after revocation');
  assert.equal(await evalJs('!!document.querySelector('+JSON.stringify(shared+' .calendar-date-glow')+')'),false,'Partner retained a revealing glow after revocation');
  await evalJs('localStorage.removeItem("loom-partner-reader-v1")');
  await until(()=>evalJs('!localStorage.getItem("loom-partner-publisher-v1")'),'Disconnected publisher credentials not cleared');
  relayData.clear(); // A separate new pairing in this one-object relay fixture.
  await send('Page.navigate',{url});await loaded('Today');
  await calendarSettings();
  await labelled('Link and share calendar','#main');
  await until(()=>relayData.get('share')?.markers,'A new link must enable calendar sharing without a separate toggle');
  assert.deepEqual(errors,[]);
  console.log('Partner Dates Chrome passed: animated invitation picker, local personalized GIF, Android bridge handoff, 320px layout, partner entry, two-way dates, consent and revoke.');
 } finally{cdp?.close();chrome.kill();server.kill();}
