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
 await send('Page.navigate',{url:base});await page('Setup');
 await button('Skip setup');await page('Today');
 const record=()=>js('import("./storage.js").then(m=>m.read())');
 const date=await js('import("./model.js").then(m=>m.dateKey())');
 await click('.bloom-stage');await page('Checkin');
 assert.equal(await js('document.querySelector("#sheet").open||!document.querySelector("#tabs").hidden'),false);
 assert.equal(await js('document.activeElement.id'),'talk-question');
 assert.equal(await js('document.documentElement.scrollWidth'),390);
 await button('Mood');await button('Save mood');
 assert.match(await js('document.querySelector(".checkin-page .error").textContent'),/Pick an answer/);
 assert.equal((await record()).entries[date],undefined);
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
 await button('Start writing');await value('.guided-journal-field','Synthetic draft survives minimize');
 await click('.loom-chat-veil');
 assert.ok(await js('document.querySelector(".loom-checkin-window").hidden && document.activeElement.id==="journal-dock"'));
 await button('Check in today');
 assert.equal(await js('document.querySelector(".guided-journal-field").value'),'Synthetic draft survives minimize');
 await button('Expand check-in');assert.equal(await js('document.querySelector("#main").dataset.checkinLayout'),'expanded');
 await button('Restore check-in window');assert.equal(await js('document.querySelector("#main").dataset.checkinLayout'),'panel');
 await button('Close check-in');await page('Journal');assert.equal((await record()).entries[date].notes,note);
 await button('Today');await page('Today');await click('.bloom-stage');await page('Checkin');await button('Energy');
 await click('[name=energy][value=Medium]');await button('Save energy');
 await wait(async()=> (await record()).entries[date]?.energy==='Medium');
 assert.ok(await js('document.documentElement.scrollWidth<=document.documentElement.clientWidth'));
 await js('window.history.back()');await page('Today');
 assert.ok(!requests.some(r=>r.method==='POST'||r.url.includes('not for the transcript')));
 console.log('Full check-in chat passed on phone and desktop: mood, private note, period dates, secondary pill setup, dose, energy, no network writes, and three Back paths.');
}finally{ws?.close();chrome.kill();server.kill()}
