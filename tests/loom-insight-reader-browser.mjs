import {seedCompletedTour} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39641, debug=39642;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-insight-reader-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync',
 '--remote-debugging-port='+debug,'--user-data-dir='+profile,'about:blank'
],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn){
 let problem;
 for(let i=0;i<100;i++){
  try{const result=await fn();if(result)return result}catch(e){problem=e}
  await delay(80);
 }
 throw Error('Timed out: '+fn.toString(),{cause:problem});
}
let ws,seq=0;
const replies=new Map();
async function cdp(method,params={}){
 const id=++seq;
 return new Promise((resolve,reject)=>{replies.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
}
async function js(expression){
 const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,userGesture:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const metrics=(width,height,mobile=false)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+'||b.getAttribute("aria-label")==='+JSON.stringify(text)+').click()');
try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 const requests=[];
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(r.method==='Network.requestWillBeSent')requests.push(r.params.request);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');await cdp('Network.enable');await metrics(390,740,true);
 await seedCompletedTour(cdp,js,base);
 await cdp('Page.navigate',{url:base+'?ask=1'});
 await wait(()=>js('Boolean(document.querySelector(".guides-library"))'));
 await button('Ask Pia');await button('Ask or log from my records');
 await wait(()=>js('Boolean(document.querySelector(".loom-local-ask textarea"))'));
 await js('(()=>{const input=document.querySelector(".loom-local-ask textarea");input.value="Log mood today: Steady";input.dispatchEvent(new InputEvent("input"));return true})()');
 await button('Check on this device');await button('Save to my journal');
 await wait(()=>js('document.querySelector(".loom-local-result").textContent.includes("saved")'));
 await button('Back to Guides');await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));await button('Today');
 const homeAvatar=await js('document.querySelector(".bloom-garden img").getAttribute("src")');
 assert.match(homeAvatar,/tulip\.webp$/);
 await button('Insights');await wait(()=>js('Boolean(document.querySelector("#insights-ask-loom"))'));
 await delay(260);
 assert.equal(await js('document.querySelector("#insights-ask-loom img").getAttribute("src")'),homeAvatar);
 assert.equal(await js('(()=>{const d=document.querySelector("#insights-ask-loom").getBoundingClientRect(),n=document.querySelector("#tabs").getBoundingClientRect();return d.bottom<n.top&&d.right<=innerWidth&&d.width>=44})()'),true);
 const askStart=requests.length;
 await button('Ask Pia about guides');
 assert.equal(await js('document.querySelector(".loom-insight-reading .loom-presence").dataset.tone'),'steady');
 assert.equal(await js('document.querySelector(".loom-insight-reading .loom-presence img").getAttribute("src")'),homeAvatar);
 assert.match(await js('document.querySelector(".insight-reader-history").innerText'),/Your reading shelf/);
 await js('document.querySelector(".loom-guide-search input").value="id:cycle-days";true');
 await click('.loom-guide-search button[type=submit]');
 await button('Open guide: Counting cycle days');
 await button('Bookmark guide');
 await wait(()=>js('Array.from(document.querySelectorAll("#main button")).some(b=>b.textContent.trim()==="Remove bookmark")'));
 await js('(()=>{const s=document.createElement("style");s.id="progress-fixture";s.textContent=".loom-guide-core-paragraph{min-height:640px}";document.head.append(s);scrollTo(0,document.querySelector(".loom-guide-core-paragraph").getBoundingClientRect().top+scrollY+150);return true})()');
 await wait(()=>js('JSON.parse(localStorage.getItem("loom-reading-progress-v1")).entries[0].offset>0'));
 await button('Back from guide');await wait(()=>js('document.querySelector("#main").dataset.page==="Ask"'));
 await button('Continue reading: Counting cycle days');
 await wait(()=>js('window.scrollY>250'));
 await button('Mark as finished');
 await wait(()=>js('document.querySelector("#main").innerText.includes("Finished")'));
 await button('Back from guide');await wait(()=>js('document.querySelector("#main").dataset.page==="Ask"'));
 await cdp('Page.navigate',{url:base+'?ask=1'});await wait(()=>js('Boolean(document.querySelector(".guides-library"))'));
 await metrics(1366,790,false);await button('Insights');await delay(260);
 assert.equal(await js('(()=>{const d=document.querySelector("#insights-ask-loom").getBoundingClientRect(),n=document.querySelector("#tabs").getBoundingClientRect();return d.left>n.right&&d.right<=innerWidth&&d.bottom<innerHeight&&d.width>=44})()'),true);
 await button('Ask Pia about guides');
 await js('document.querySelector(".insight-reader-recent:not(.insight-reader-saved) summary").click()');
 assert.match(await js('document.querySelector(".insight-reader-history").innerText'),/Counting cycle days.*Finished/s);
 await button('Back to Insights');await wait(()=>js('document.querySelector("#main").dataset.page==="Insights"'));await button('Tools');await button('Settings');await button('Discreet Home');
 await wait(()=>js('document.querySelector("[data-setting=discreet]").getAttribute("aria-pressed")==="true"'));
 await click('#tabs [data-tab=Insights]');await wait(()=>js('Boolean(document.querySelector("#insights-ask-loom"))'));await button('Ask Pia about guides');
 assert.match(await js('document.querySelector(".loom-insight-reading img").getAttribute("src")'),/peony\.webp$/);
 assert.equal(await js('document.querySelector(".loom-insight-reading .loom-presence").dataset.tone')==='steady',false);
 assert.doesNotMatch(await js('document.querySelector(".insight-reader-history").innerText'),/Counting cycle days/);
 await button('Show reading history for this visit');await js('document.querySelector(".insight-reader-recent:not(.insight-reader-saved) summary").click()');
 assert.match(await js('document.querySelector(".insight-reader-history").innerText'),/Counting cycle days/);
 await button('Clear reading history');await button('Clear on this device');
 assert.match(await js('document.querySelector(".insight-reader-history").innerText'),/bookmarks are unchanged/);
 await js('document.querySelector(".insight-reader-saved summary").click()');
 assert.match(await js('document.querySelector(".insight-reader-saved").innerText'),/Counting cycle days/);
 await js('document.querySelector(".loom-guide-search input").value="id:cycle-days";true');await click('.loom-guide-search button[type=submit]');
 await button('Open guide: Counting cycle days');
 assert.match(await js('document.querySelector("#main").innerText'),/Remove bookmark/);
 assert.doesNotMatch(await js('document.querySelector("#main").innerText'),/Mark as finished/);
 assert.equal(await js('localStorage.getItem("loom-reading-progress-v1")'),null);
 assert.ok(!requests.slice(askStart).some(r=>r.method==='POST'||new URL(r.url).pathname==='/api/ask'));
 console.log('Insights reader passed on mobile and desktop: same active mood avatar/personality, local search, bookmark preservation, actual scroll resume, saved finish history, discreet mode, and no Ask API calls.');
}finally{ws?.close();chrome.kill();server.kill()}
