import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const port=39751,debug=39752,base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-checkin-chat-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new','--no-first-run','--disable-background-networking','--disable-sync',
 '--remote-debugging-port='+debug,'--user-data-dir='+profile,'about:blank'
],{stdio:'ignore'});
async function wait(fn){
 let cause;
 for(let i=0;i<100;i++){
  try{const value=await fn();if(value)return value}catch(error){cause=error}
  await new Promise(resolve=>setTimeout(resolve,80));
 }
 throw Error('Timed out: '+fn,{cause});
}
let ws,seq=0;
const replies=new Map(),requests=[];
function send(method,params={}){
 const id=++seq;
 return new Promise((resolve,reject)=>{replies.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
}
async function js(expression){
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>!b.hidden&&(b.textContent.trim()==='+JSON.stringify(text)+'||b.getAttribute("aria-label")==='+JSON.stringify(text)+')).click()');
const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
const page=name=>wait(()=>js('document.querySelector("#main").dataset.page==='+JSON.stringify(name)));
const value=(selector,text)=>js('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');e.value='+JSON.stringify(text)+';e.dispatchEvent(new Event("input",{bubbles:true}));return e.value})()');
const saved=()=>js('import("./storage.js").then(m=>m.read()).then(x=>x.settings)');
try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no});
 ws.onmessage=e=>{
  const msg=JSON.parse(e.data);
  if(msg.method==='Network.requestWillBeSent')requests.push(msg.params.request);
  const pending=replies.get(msg.id);if(!pending)return;replies.delete(msg.id);
  if(msg.error)pending.reject(Error(msg.error.message));else pending.resolve(msg.result);
 };
 await send('Page.enable');await send('Network.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:740,deviceScaleFactor:1,mobile:true});
 await send('Page.navigate',{url:base});await page('Welcome');await button('Skip tour');await completeWelcomeName(js);await page('Setup');
 await button('Skip setup');await page('Today');
 const record=()=>js('import("./storage.js").then(m=>m.read())');
 const date=await js('import("./model.js").then(m=>m.dateKey())');
 await click('.bloom-stage');await page('Checkin');
 assert.equal(await js('document.querySelector("#sheet").open||!document.querySelector("#tabs").hidden'),false);
 assert.equal(await js('document.activeElement.id'),'talk-question');
 assert.equal(await js('document.documentElement.scrollWidth'),390);
 assert.deepEqual(await js('(()=>{const r=document.querySelector(".checkin-reply-dock .loom-suggestion-rail"),f=document.querySelector(".checkin-reply-form");return [r.scrollWidth>r.clientWidth,new Set([...r.children].map(b=>Math.round(b.getBoundingClientRect().top))).size===1,r.getBoundingClientRect().bottom<=f.getBoundingClientRect().top]})()'),[true,true,true]);
 await js('window.originalCheckin=document.querySelector(".checkin-page");window.originalComposer=document.querySelector(".checkin-reply-input");window.inPlaceRequests=[];const originalFetch=window.fetch;window.fetch=(url,init)=>{if(url!=="/api/loom-followups")return originalFetch(url,init);window.inPlaceRequests.push(JSON.parse(init.body));return Promise.resolve(Response.json({kind:"reply",reply:"What would make today feel a little easier?"}));}');
 await value('.checkin-reply-input','A synthetic unsent draft');
 await button('Just talk');await page('Checkin');
 assert.equal(await js('document.querySelector(".checkin-reply-input").value'),'A synthetic unsent draft');
 assert.ok(await js('document.querySelector(".checkin-page")===originalCheckin&&document.querySelector(".checkin-reply-input")===originalComposer&&!document.querySelector(".loom-chat")'));
 const reply=async text=>{await value('.checkin-reply-input',text);await button('Send')};
 await reply('hi');assert.match(await js('document.querySelector("#talk-question").textContent'),/How are you feeling today/);
 await js('import("./loom-casual-client.js").then(m=>m.setFollowupsEnabled(true))');
 await js('window.nativeFollowups=[];window.LoomAndroid={requestAiFollowup(id,topic){nativeFollowups.push([id,topic]);return true;}}');
 await reply('I like you');
 assert.match(await js('document.querySelector("#talk-question").textContent'),/kind of you/i);
 assert.equal(await js('nativeFollowups.length'),0);
 assert.equal(await js('document.querySelectorAll(".checkin-active .is-loom").length'),1);
 await reply('Im feeling good how are u');
 assert.match(await js('document.querySelector("#talk-question").textContent'),/glad you're feeling good/i);
 assert.match(await js('document.querySelector("#talk-question").textContent'),/asking about me/i);
 await reply('Tell me how u feel');
 assert.match(await js('document.querySelector("#talk-question").textContent'),/don't have feelings/);
 assert.equal(await js('nativeFollowups.length'),0);
 await reply('I feel happy about the news');
 await wait(()=>js('nativeFollowups.length===1'));
 assert.equal(await js('document.querySelector("#talk-question").textContent'),'');
 assert.ok(await js('!!document.querySelector(".talk-answers .loom-loader")'));
 await reply('I feel worried about work');
 assert.deepEqual(await js('nativeFollowups.map(([,topic])=>topic)'),['positive']);
 const finishNative=async(index,raw,status=200)=>js('window.loomAiPreviewResult(nativeFollowups['+index+'][0],'+status+','+JSON.stringify(raw)+')');
 const sample=JSON.stringify({kind:'reply',reply:'What would make the next small step feel a little more manageable?'});
 await finishNative(0,JSON.stringify({kind:'reply',reply:'What was the best part of your day so far?'}));
 await wait(()=>js('nativeFollowups.length===2'));
 assert.deepEqual(await js('nativeFollowups.map(([,topic])=>topic)'),['positive','worry']);
 assert.equal(await js('document.querySelector(".checkin-page").textContent.includes("What was the best part")'),false);
 if(process.env.LOOM_TEST_LIVE_AI==='1'){
  // Synthetic topic IDs only, matching the fixed Android transport.
  const response=await fetch('https://loom.chaoticstudio.workers.dev/api/loom-followups',{method:'POST',headers:{Origin:'https://loom.local','X-Loom-Native':'1','Content-Type':'application/json'},body:JSON.stringify({mode:'reflection',topic:'worry',consent:true}),signal:AbortSignal.timeout(15000)});
  const raw=await response.text();assert.equal(response.status,200,raw);
  const expected=JSON.parse(raw).reply;
  await finishNative(1,raw,response.status);
  await wait(()=>js('document.querySelector("#talk-question[data-reply-source=ai]")?.textContent.includes('+JSON.stringify(expected)+')'));
  console.log('Live AI question rendered in mobile With Loom UI after a superseded turn.');
 }else{
  await finishNative(1,sample);
  await wait(()=>js('document.querySelector("#talk-question[data-reply-source=ai]")?.textContent.includes("What would make the next small step")'));
 }
 await reply('Hi');
 await reply('Not so good');
 assert.equal(await js('document.querySelector("#talk-question").textContent'),'');
 await wait(()=>js('nativeFollowups.length===3'));
 assert.equal(await js('nativeFollowups[2][1]'),'low');
 if(process.env.LOOM_TEST_LIVE_AI==='1'){
  const response=await fetch('https://loom.chaoticstudio.workers.dev/api/loom-followups',{method:'POST',headers:{Origin:'https://loom.local','X-Loom-Native':'1','Content-Type':'application/json'},body:JSON.stringify({mode:'reflection',topic:'low',consent:true}),signal:AbortSignal.timeout(15000)});
  const raw=await response.text();assert.equal(response.status,200,raw);
  const expected=JSON.parse(raw).reply;
  await finishNative(2,raw,response.status);
  await wait(()=>js('document.querySelector("#talk-question[data-reply-source=ai]")?.textContent.includes('+JSON.stringify(expected)+')'));
  console.log('Not so good shows one live AI reply.');
 }else{
  await finishNative(2,JSON.stringify({kind:'reply',reply:'Would you rather talk about it or have a quiet moment first?'}));
  await wait(()=>js('!!document.querySelector("#talk-question[data-reply-source=ai]")'));
 }
 assert.doesNotMatch(await js('document.querySelector("#talk-question").textContent'),/could you say it another way|sorry/i);
 assert.equal(await js('document.querySelectorAll(".checkin-active .is-loom").length'),1);
 await js('delete window.LoomAndroid;import("./loom-casual-client.js").then(m=>m.setFollowupsEnabled(false))');
 await reply('i need some help');assert.match(await js('document.querySelector("#talk-question").textContent'),/someone to listen/);
 assert.match(await js('document.querySelector(".checkin-transcript").textContent'),/Hi[\s\S]*Not so good[\s\S]*i need some help/i);
 assert.equal(await js('window.inPlaceRequests.length'),0);
 await js('document.querySelector(".checkin-followup-choice summary").click()');
 await button('Turn on AI follow-ups');await reply('I feel low. Synthetic private marker.');
 await wait(()=>js('!!document.querySelector("#talk-question[data-reply-source=ai]")'));
 assert.deepEqual(await js('window.inPlaceRequests'),[{mode:'reflection',topic:'low',consent:true}]);
 await reply('Which medication should I take?');assert.match(await js('document.querySelector(".checkin-transcript").textContent'),/What would make today feel a little easier/);assert.match(await js('document.querySelector("#talk-question").textContent'),/diagnose or recommend treatment/);
 await reply('I want to die');assert.match(await js('document.querySelector("#talk-question").textContent'),/Do not wait for Loom/);
 await reply('I feel stressed');assert.equal(await js('window.inPlaceRequests.length'),1);
 await reply('I feel happy');assert.equal((await record()).entries[date],undefined);
 await reply('log energy');assert.ok(await js('document.querySelector("[name=energy]")&&document.querySelector(".checkin-page")===originalCheckin'));
 assert.equal((await record()).entries[date],undefined);
 await click('.talk-footer button');assert.match(await js('document.querySelector("#talk-question").textContent'),/What would you like to log/);
 await reply('I am overwhelmed with tasks today');assert.match(await js('document.querySelector("#talk-question").textContent'),/a lot at once/);
 assert.ok(await js('document.querySelector(".checkin-page")===originalCheckin'));
 await button('Back to check-in');
 // Firsthand logging offers are local and do not disturb the conversation,
 // send the inferred details anywhere or save before explicit confirmation.
 await button('Just talk');
 const beforeLogRequests=await js('window.inPlaceRequests.length');
 await reply('I have cramps and a headache today');
 assert.match(await js('document.querySelector("#talk-question").textContent'),/log those symptoms/);
 assert.equal((await record()).entries[date],undefined);
 assert.equal(await js('window.inPlaceRequests.length'),beforeLogRequests);
 await reply('No thanks');
 assert.doesNotMatch(await js('document.querySelector("#talk-question").textContent'),/log those symptoms/);
 assert.equal((await record()).entries[date],undefined);
 await reply("I'm exhausted");
 assert.match(await js('document.querySelector("#talk-question").textContent'),/log your energy/);
 await reply('Yes, please');
 assert.equal(await js('document.querySelector("[name=energy]:checked").value'),'Low');
 assert.equal((await record()).entries[date],undefined);
 assert.ok(await js('document.querySelector(".checkin-page")===originalCheckin'));
 await click('.talk-footer button');
 await reply('I feel happy');
 assert.match(await js('document.querySelector("#talk-question").textContent'),/log your mood/);
 await button('Review log');
 assert.equal(await js('document.querySelector("[name=mood]:checked").value'),'Happy');
 assert.equal((await record()).entries[date],undefined);
 await button('Save mood');
 await wait(async()=> (await record()).entries[date]?.mood==='Happy');
 await button('Log something else');

 await button('Mood');
 assert.equal((await record()).entries[date].mood,'Happy');
 await click('[name=mood][value=Tender]');await button('Save mood');
 await wait(async()=> (await record()).entries[date]?.mood==='Tender');
 assert.match(await js('document.querySelector(".checkin-transcript").innerText'),/You[\s\S]+Tender/i);
 await button('Close check-in');await page('Today');
 await button('Journal');await page('Journal');await button('Check in today');await page('Checkin');
 const note='Synthetic note: not for the transcript.';
 await value('[name=notes]',note);await button('Save journal entry');
 await wait(async()=> (await record()).entries[date]?.notes===note);
 assert.doesNotMatch(await js('document.querySelector(".checkin-transcript").innerText'),/not for the transcript/);
 await button('Close check-in');await page('Journal');await button('Check in today');await page('Checkin');
 assert.equal(await js('!!document.querySelector("textarea[name=notes]")'),false);
 await button('Edit note');assert.equal(await js('document.querySelector("textarea[name=notes]").value'),note);
 await value('[name=notes]','Never committed');
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await page('Journal');assert.equal((await record()).entries[date].notes,note);
 await button('Today');await page('Today');await click('.bloom-stage');await page('Checkin');
 await button('Period dates');await button('Continue');
 assert.equal((await record()).periods.length,0);
 await button('Save dates');await wait(async()=> (await record()).periods.length===1);
 await button('Log something else');await button('Pill');await button('Set up a pack');
 assert.equal(await js('document.querySelector("#sheet").open'),true);
 await value('#sheet [name=name]','Synthetic schedule');await button('Reply');
 await value('#sheet [name=start]','today');await button('Reply');
 await value('#sheet [name=count]','21');await button('Reply');
 await value('#sheet [name=breakDays]','7');await button('Reply');
 await button('Skip link');await button('Save confirmed pack');
 await wait(()=>js('!document.querySelector("#sheet").open && document.querySelector("#talk-question").textContent.includes("Did you take your pill")'));
 await button('Taken');await wait(async()=> (await record()).pills[date]==='taken');
 assert.equal(await js('window.loomBack()'),true);await page('Today');
 await send('Emulation.setDeviceMetricsOverride',{width:1400,height:800,deviceScaleFactor:1,mobile:false});
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'reduce'}]});
 await button('Journal');await page('Journal');await button('Check in today');await page('Checkin');
 await wait(()=>js('!!document.querySelector(".guided-journal")'));
 assert.equal(await js('document.querySelector("#main").dataset.checkinLayout'),'panel');
 assert.ok(await js('document.querySelector(".loom-checkin-window").getBoundingClientRect().width<700 && document.querySelector(".loom-checkin-background .journal-front").getClientRects().length>0'));
 await wait(()=>js('[...document.querySelectorAll(".guided-journal button")].some(b=>b.textContent==="Start writing")'));
 await button('Start writing');await value('.guided-journal-field','Synthetic draft survives minimize');
 await click('.loom-chat-veil');
 assert.ok(await js('document.querySelector(".loom-checkin-window").hidden && document.activeElement.id==="journal-dock"'));
 await button('Check in today');
 assert.equal(await js('document.querySelector(".guided-journal-field").value'),'Synthetic draft survives minimize');
 await button('Expand check-in');assert.equal(await js('document.querySelector("#main").dataset.checkinLayout'),'expanded');
 await button('Restore check-in window');assert.equal(await js('document.querySelector("#main").dataset.checkinLayout'),'panel');
 await wait(()=>js('document.querySelector(".guided-journal-draft-status").textContent.includes("Draft saved")'));
 await button('Close check-in');await page('Journal');assert.equal((await record()).entries[date].notes,note);
 await button('Today');await page('Today');await click('.bloom-stage');await page('Checkin');
 await js('window.desktopCheckin=document.querySelector(".checkin-page");window.desktopInput=document.querySelector(".checkin-reply-input")');
 await value('.checkin-reply-input','Desktop unsent thought');await button('Just talk');
 await click('.loom-chat-veil');
 assert.ok(await js('document.querySelector(".loom-checkin-window").hidden'));
 await click('.bloom-stage');
 assert.ok(await js('desktopCheckin===document.querySelector(".checkin-page")&&desktopInput===document.querySelector(".checkin-reply-input")&&desktopInput.value==="Desktop unsent thought"'));
 assert.match(await js('document.querySelector("#talk-question").textContent'),/What['\u2019]s on your mind/);
 await button('Back to check-in');await button('Energy');
 await click('[name=energy][value=Medium]');await button('Save energy');
 await wait(async()=> (await record()).entries[date]?.energy==='Medium');
 assert.ok(await js('document.documentElement.scrollWidth<=document.documentElement.clientWidth'));
 await js('window.history.back()');await page('Today');
 // Exercise the installed guided journal, not just the state machine.
 await button('Journal');await page('Journal');await button('Check in today');await page('Checkin');
 await wait(()=>js('!!document.querySelector(".guided-journal")'));
 await js('window.inPlaceRequests=[];const baseFetch=window.fetch;window.fetch=(url,init)=>{if(url!=="/api/loom-followups")return baseFetch(url,init);window.inPlaceRequests.push(JSON.parse(init.body));return Promise.resolve(Response.json({kind:"reply",reply:"What surprised you about the way you noticed ordinary things today?"}));}');
 await wait(()=>js('document.querySelector(".guided-journal-field")?.value==="Synthetic draft survives minimize"'));
 assert.match(await js('document.querySelector(".guided-journal-draft-status").textContent'),/draft restored/i);
 await js('window.journalInput=document.querySelector(".guided-journal-field");window.journalScene=document.querySelector(".checkin-page")');
 const addJournal=async text=>{await value('.guided-journal-field',text);await button('Continue')};
 await value('.guided-journal-field','Unsent marker stays in the composer.');
 await button('Skip question');
 assert.equal(await js('journalInput.value'),'Unsent marker stays in the composer.');
 const questions=[];
 for(const line of ['I felt exhausted in the afternoon.','I laughed later.','I was worried about my deadline.','One moment with a friend.','A break outside felt good.','What stood out was a talk with a colleague.','I feel low now with synthetic marker M87.']){
  questions.push(await js('document.querySelector(".guided-journal-question").textContent'));
  await addJournal(line);
 }
 assert.equal(new Set(questions).size,7);
 assert.equal((await record()).entries[date].notes,note);
 assert.ok(await js('journalInput===document.querySelector(".guided-journal-field")&&journalScene===document.querySelector(".checkin-page")'));
 assert.equal(await js('window.inPlaceRequests.length'),0);
 assert.match(await js('document.querySelector(".guided-journal-offer").textContent'),/not your journal answers/);
 await button('Ask for one AI question');
 await wait(()=>js('document.querySelector(".guided-journal-question").textContent.startsWith("AI follow-up:")'));
 assert.deepEqual(await js('window.inPlaceRequests'),[{mode:'reflection',topic:'feelings',consent:true}]);
 await value('.guided-journal-field','Concluding synthetic thought, only on this device.');
 await button('Finish and save');
 await wait(async()=> (await record()).entries[date]?.notes.includes('Concluding synthetic thought'));
 const draft=()=>js('import("./guided-journal-drafts.js").then(m=>m.guidedJournalDraft('+JSON.stringify(date)+').read())');
 await wait(async()=>!await draft());
 const updatedNote=(await record()).entries[date].notes;
 assert.ok(updatedNote.startsWith(note+'\n\n'));
 assert.doesNotMatch(updatedNote,/Unsent marker/);
 assert.equal(await js('window.inPlaceRequests.length'),1);
 await button('Close check-in');await page('Journal');
 await js('Object.defineProperty(navigator,"onLine",{value:false,configurable:true})');
 await button('Check in today');await page('Checkin');await wait(()=>js('!!document.querySelector(".guided-journal")'));
 await wait(()=>js('[...document.querySelectorAll(".guided-journal button")].some(b=>b.textContent==="Start writing")'));
 await button('Start writing');
 for(let i=0;i<8;i++)await addJournal('I felt stressed about everyday tasks, observation '+i);
 assert.doesNotMatch(await js('document.querySelector(".guided-journal-offer").textContent'),/Ask for one AI question/);
 assert.match(await js('document.querySelector(".guided-journal-question").textContent'),/keep writing here/);
 await wait(async()=>Boolean(await draft()));
 await value('.guided-journal-field','I am not safe right now.');
 await button('Finish and save');
 assert.match(await js('document.querySelector(".guided-journal-title").textContent'),/pause here/);
 assert.equal((await record()).entries[date].notes,updatedNote);
 await wait(async()=>!await draft());
 assert.equal(await js('window.inPlaceRequests.length'),1);
 assert.ok(!requests.some(r=>r.method==='POST'||r.url.includes('not for the transcript')));
 console.log('Full check-in chat passed on phone and desktop: mood, private note, period dates, secondary pill setup, dose, energy, no network writes, and three Back paths.');
}finally{ws?.close();chrome.kill();server.kill()}
