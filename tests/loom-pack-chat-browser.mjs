import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const port=39761,debug=39762,base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-pack-chat-'));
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
const reply=async(name,text)=>{await value('#sheet [name='+name+']',text);await button('Reply')};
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
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:640,deviceScaleFactor:1,mobile:true});
 await send('Page.navigate',{url:base});await page('Welcome');await button('Skip tour');await completeWelcomeName(js);await page('Setup');
 await button('Skip setup');await page('Today');await button('Insights');await page('Insights');
 await click('.bento-tile.pills');await page('Pills');
 const record=()=>js('import("./storage.js").then(m=>m.read())');
 const dates=await js('import("./model.js").then(m=>[m.dateKey(),m.shift(m.dateKey(),1)])');
 await button('Set up a pack');
 assert.equal(await js('Array.from(document.querySelectorAll(".loom-pack-chat input")).length'),1);
 assert.ok(await js('document.querySelector("#sheet").getBoundingClientRect().width===320'));
 await reply('name','Synthetic Pack');
 await reply('start','06/07/26');assert.match(await js('document.querySelector(".loom-pack-active .error").textContent'),/valid date/);
 await reply('start','today');await reply('count',"I donâ€™t know");
 assert.match(await js('document.querySelector(".loom-pack-active").innerText'),/Nothing has been saved/);
 assert.equal((await record()).packs.length,0);
 await button('Close setup');await wait(()=>js('!document.querySelector("#sheet").open'));
 await button('Set up a pack');
 assert.equal(await js('document.querySelector("[name=name]").value'),'');
 await reply('name','Synthetic Pack');await reply('start','today');
 await reply('count','21-28');assert.match(await js('document.querySelector(".loom-pack-active .error").textContent'),/whole number/);
 await reply('count','21 days');await reply('breakDays','no break');await button('Skip link');
 assert.match(await js('document.querySelector(".loom-pack-review").innerText'),/21/);
 assert.equal((await record()).packs.length,0);
 await button('Save confirmed pack');await wait(async()=> (await record()).packs.length===1);
 await wait(()=>js('!document.querySelector("#sheet").open'));
 const before=(await record()).packs[0];assert.equal(before.breakDays,0);assert.equal(before.start,dates[0]);
 await button('Log with Loom');await page('Checkin');await button('Taken');
 await wait(async()=> (await record()).pills[dates[0]]==='taken');
 await button('Done');await page('Pills');
 await send('Emulation.setDeviceMetricsOverride',{width:1366,height:760,deviceScaleFactor:1,mobile:false});
 await button('Edit Synthetic Pack');
 assert.ok(await js('document.querySelector("#sheet").getBoundingClientRect().width>1300'));
 assert.equal(await js('document.querySelector("[name=name]").value'),'Synthetic Pack');
 await reply('name','Test cancel');await button('Back a step');
 assert.equal(await js('document.querySelector("[name=name]").value'),'Test cancel');
 await js('window.loomBack()');await wait(()=>js('!document.querySelector("#sheet").open'));
 assert.deepEqual((await record()).packs[0],before);
 await button('Edit Synthetic Pack');await reply('name','Synthetic Pack');
 await reply('start',dates[1]);await reply('count','21');await reply('breakDays','0');await button('Skip link');
 await button('Save confirmed pack');
 await wait(()=>js('document.querySelector(".loom-pack-active .error").textContent.includes("Clear any entries")'));
 assert.deepEqual((await record()).packs[0],before);assert.equal((await record()).pills[dates[0]],'taken');
 await button('Close');await wait(()=>js('!document.querySelector("#sheet").open'));
 await button('Edit Synthetic Pack');await reply('name','Renamed Pack');await reply('start',dates[0]);
 await reply('count','21');await reply('breakDays','0');await button('Skip link');await button('Save confirmed pack');
 await wait(async()=> (await record()).packs[0].name==='Renamed Pack');
 assert.equal((await record()).pills[dates[0]],'taken');
 assert.ok(!requests.some(r=>r.method==='POST'||r.url.includes('Synthetic Pack')));
 console.log('Full-screen conversational pack setup passed on phone and desktop: typed validation, check-the-leaflet pause, explicit confirmation, Back/cancel, dose-protected edit and successful rename.');
}finally{ws?.close();chrome.kill();server.kill()}
