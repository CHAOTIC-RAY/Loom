import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const port=39815,debug=39816,base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-checkin-chat-'));
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new','--no-first-run','--disable-background-networking','--disable-sync',
 '--remote-debugging-port='+debug,'--user-data-dir='+profile,'about:blank'
],{stdio:'ignore',windowsHide:true});
async function wait(fn){
 let cause;
 for(let i=0;i<100;i++){
  try{const value=await fn();if(value)return value}catch(error){cause=error}
  await new Promise(resolve=>setTimeout(resolve,80));
 }
 throw Error('Timed out: '+fn,{cause});
}
let ws,seq=0;
const replies=new Map();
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
try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no});
 ws.onmessage=e=>{
  const msg=JSON.parse(e.data);
  const pending=replies.get(msg.id);if(!pending)return;replies.delete(msg.id);
  if(msg.error)pending.reject(Error(msg.error.message));else pending.resolve(msg.result);
 };
 await send('Page.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:740,deviceScaleFactor:1,mobile:true});
 await send('Page.navigate',{url:base});await page('Welcome');await button('Skip tour');await completeWelcomeName(js);await page('Setup');
 await button('Skip setup');await page('Today');

 const date= new Date(), first=Date.UTC(date.getFullYear(),date.getMonth()-1,1,12);
 const day=offset=>new Date(first+offset*86_400_000).toISOString().slice(0,10);
 const records=()=>js("import('./storage.js').then(m=>m.read()).then(d=>d.periods)");
 const field=async(name,date)=>{
  const selector='input[name='+name+']';
  assert.equal(await value(selector,date),date);
  await js('document.querySelector('+JSON.stringify(selector)+').dispatchEvent(new Event("change",{bubbles:true}))');
 };
 const ranges=async()=> (await records()).map(p=>[p.start,p.end]);
 const assertOriginal=async original=>assert.deepEqual((await records()).find(p=>p.id===original.id),original);
 await button('Log period');
 await field('start',day(-2));await field('end',day(2));await button('Save dates');
 await wait(async()=> (await records()).length===1);
 const original=(await records())[0];
 assert.deepEqual(await ranges(),[[day(-2),day(2)]]);

 await button('Cycle history');await click('#sheet .row-button');
 await button('Log a separate period');
 assert.equal(await js('document.querySelector("#sheet input[name=start]").value'),'');
 await field('start',day(7));await field('end',day(10));await button('Save dates');
 await wait(async()=> (await records()).length===2);
 await assertOriginal(original);

 await click('#tabs [data-tab=Insights]');await page('Insights');
 await button('Open calendar');
 const cell=day=>'.insight-day[data-date="'+day+'"]';
 for(let i=0;i<120&&!await js('Boolean(document.querySelector('+JSON.stringify(cell(day(7)))+'))');i++)await button('Previous month');
 assert.match(await js('document.querySelector('+JSON.stringify(cell(day(0)))+').getAttribute("aria-label")'),/period/i);
 assert.match(await js('document.querySelector('+JSON.stringify(cell(day(7)))+').getAttribute("aria-label")'),/period/i);
 await click(cell(day(0)));
 await click('#calendar-log-selected');await page('Checkin');
 await button('Period dates');
 assert.equal(await js('document.querySelector("input[name=start]").value'),day(-2));
 await button('Log a separate period');
 assert.equal(await js('document.querySelector("input[name=start]").value'),'');
 await field('start',day(2));await button('Continue');
 await field('end',day(6));await button('Save dates');
 await wait(()=>js('document.querySelector(".checkin-page .error").textContent.includes("overlap")'));
 assert.equal((await records()).length,2);await assertOriginal(original);
 await wait(()=>js('document.querySelector(".checkin-page").getAttribute("aria-busy")==="false"'));
 await click('.talk-footer button');
 await field('start',day(22));await button('Continue');
 await field('end',day(25));await button('Save dates');
 await wait(async()=> (await records()).length===3);
 await assertOriginal(original);
 assert.deepEqual(await ranges(),[[day(22),day(25)],[day(7),day(10)],[day(-2),day(2)]]);
 await send('Page.reload');await page('Today');
 assert.deepEqual(await ranges(),[[day(22),day(25)],[day(7),day(10)],[day(-2),day(2)]]);
 console.log('Mobile Today editor and Insights guided calendar preserve separate period ranges across and within calendar months.');
}finally{ws?.close();chrome.kill();server.kill();}
