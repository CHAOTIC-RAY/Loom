import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
const chrome=process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const saveDir='deliverables';await mkdir(saveDir,{recursive:true});
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-ui-')), port=39276, base=process.env.LOOM_TEST_URL||'http://127.0.0.1:4173/';
const launch=()=>spawn(chrome,['--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--mute-audio','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore'});
let bin=launch();
const delay=n=>new Promise(r=>setTimeout(r,n));
async function wait(fn){let err;for(let i=0;i<90;i++){try{const r=await fn();if(r)return r}catch(e){err=e}await delay(90)}throw Error('Timed out '+fn.toString()+' '+(err?.message||''))}
let ws;const events=[],pending=new Map();let j=0;
async function send(method,params={}){return new Promise((resolve,reject)=>{const id=++j;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})}
async function ev(expression){const x=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value}
const str=JSON.stringify;
const has=t=>ev('document.body.innerText.includes('+str(t)+')');
const waitText=t=>wait(()=>has(t));
const click=(t,root='body')=>ev('(()=>{const b=[...document.querySelector('+str(root)+').querySelectorAll("button")].find(e=>e.textContent.trim()==='+str(t)+'||e.getAttribute("aria-label")==='+str(t)+');if(!b)throw Error("No such button: "+' + str(t) + ');b.click();return 1})()');
const set=(name,val)=>ev('(()=>{const e=document.querySelector("[name=\\\"' + name + '\\\"]");if(!e)throw Error("No field");e.value='+str(val)+';e.dispatchEvent(new Event("change",{bubbles:true}));e.dispatchEvent(new Event("input",{bubbles:true}));return e.value})()');
const check=(name,val)=>ev('(()=>{const e=[...document.querySelectorAll("input")].find(a=>a.name==='+str(name)+'&&a.value==='+str(val)+');e.click();return e.checked})()');
const sheet=t=>click(t,'#sheet');
const chat=t=>click(t,'#main[data-page=Checkin]');const endChat=async(t='Close check-in')=>{await wait(()=>ev('Array.from(document.querySelectorAll("#main[data-page=Checkin] button")).some(b=>!b.disabled&&(b.textContent.trim()==='+str(t)+'||b.getAttribute("aria-label")==='+str(t)+'))'));await chat(t);await wait(()=>ev('document.querySelector("#main").dataset.page!=="Checkin"'));};
const css=async(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
const snap=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});await writeFile(path.join(saveDir,name+'.png'),Buffer.from(r.data,'base64'))};
async function go(url){await send('Page.navigate',{url});await delay(1200)}
const date=await (async()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')})();
function shift(n){return new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10)}
async function connect(){
const t=await wait(async()=>{const a=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return a.find(x=>x.type==='page')});
ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no});ws.onmessage=e=>{const x=JSON.parse(e.data);if(x.id){const p=pending.get(x.id);pending.delete(x.id);if(x.error)p?.reject(Error(x.error.message));else p?.resolve(x.result)}else events.push(x)};
for(const method of ['Page.enable','Runtime.enable','Network.enable','Accessibility.enable'])await send(method);
}
try{
await connect();await css(390,844);
await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.loomSyntheticRequests=[];const prior=window.fetch;window.fetch=(url,init)=>{if(String(url)==='/api/loom-followups'){if(init?.method==='POST'){window.loomSyntheticRequests.push(JSON.parse(init.body));if(window.loomFakeRateLimit)return Promise.resolve(Response.json({error:window.loomFakeRateLimit},{status:429,headers:{'Retry-After':'120'}}));if(window.loomHoldRequest)return new Promise(resolve=>{window.loomReleaseRequest=()=>resolve(Response.json({kind:'reply',reply:'What would make today feel a little easier?'}));});}return Promise.resolve(Response.json(init?.method==='POST'?{kind:'reply',reply:'What would make today feel a little easier?'}:{available:true}));}return prior(url,init);}`});
await go(base);await waitText('Welcome to Loom');await click('Skip tour','#main');await completeWelcomeName(ev);await waitText("Let's make Loom yours");await click('Skip setup','#main');
await wait(()=>ev('!!document.querySelector("#tabs [aria-label=Guides]")'));await click('Guides','#tabs');await click('Ask Loom');
await wait(()=>ev('!![...document.querySelectorAll("#main summary")].find(x=>x.textContent.trim()==="More from Loom")'));
await ev('Array.from(document.querySelectorAll("#main summary")).find(x=>x.textContent.trim()==="More from Loom").parentElement.open=true');
await click('Take a private moment','#main');await waitText('Take a moment');
assert.equal(await ev('document.querySelector(".loom-casual-preview summary").textContent'),'AI follow-ups');
assert.equal(await has('Private access code'),false);
await css(360,540);
assert.equal(await ev('(()=>{const stage=document.querySelector(".loom-chat-mascot"),body=stage.parentElement,a=stage.getBoundingClientRect(),b=body.getBoundingClientRect();return Math.abs((a.left+a.right)-(b.left+b.right))<3&&a.height>=70&&a.height<=116&&stage.querySelector("img").naturalWidth>0})()'),true);
assert.equal(await ev('!!document.querySelector(".loom-reflection-options")'),false);
assert.deepEqual(await ev('(()=>{const dock=document.querySelector(".loom-reflection-dock"),rail=dock.querySelector(".loom-suggestion-rail"),compose=dock.querySelector("form"),notice=dock.querySelector(".loom-chat-caution");const tops=[...rail.children].map(b=>Math.round(b.getBoundingClientRect().top));return [rail.getBoundingClientRect().bottom<=compose.getBoundingClientRect().top,compose.getBoundingClientRect().bottom<=notice.getBoundingClientRect().top,parseFloat(getComputedStyle(dock).paddingBottom)>=16,rail.scrollWidth>rail.clientWidth,new Set(tops).size===1]})()'),[true,true,true,true,true]);
assert.equal(await ev('(()=>{const r=document.querySelector(".loom-suggestion-rail");r.lastElementChild.focus();return document.activeElement===r.lastElementChild&&r.scrollLeft>0})()'),true);
await css(390,844);
const speak=async m=>{await set('reflection-intent',m);await click('Reply','#main')};
await speak('hi');await waitText('How are you feeling today?');
await speak('im not feeling well');await waitText('physical, emotional');
await speak('im geeling low');await waitText('Has something been weighing on you');
assert.equal(await ev('Array.from(document.querySelectorAll(".loom-chat-reflection-thread .is-you")).at(-1).textContent.replace(/^You/,"")'),'im geeling low');
assert.equal(await has('A gentler prompt'),true);
assert.equal(await has('Pick a different topic'),true);
await speak('another question');
assert.equal(await ev('Array.from(document.querySelectorAll(".loom-chat-reflection-thread .is-you")).at(-1).textContent'),'another question');
await speak('not sure why');await waitText('not to know why');
await speak('having toruble in my marriage');await waitText('difficult between you');
assert.equal(await has('A gentler prompt'),true);
assert.equal(await ev('window.loomSyntheticRequests.length'),0);
await ev('document.querySelector(".loom-casual-preview").open=true');
await waitText('Your words, journal, cycle and health information stay on this device.');
await click('Turn on AI follow-ups','#main');
await wait(()=>ev('localStorage.getItem("loom-ai-followups-consent-v1")==="1"'));
await ev('window.loomHoldRequest=true');
const aiBefore=await ev('document.querySelectorAll(".loom-chat-reflection-thread .is-loom").length');
await speak('I feel low. Private synthetic marker.');
await wait(()=>ev('!!document.querySelector(".loom-reflection-typing:not([hidden]) .loom-loader")'));
assert.ok(await ev('!document.querySelector(".loom-chat-reflection-thread").textContent.includes("Has something been weighing")'));
assert.equal(await ev('document.querySelector(".loom-chat-reflection-thread").lastElementChild.classList.contains("is-you")'),true);
await ev('window.loomHoldRequest=false;window.loomReleaseRequest()');
await wait(()=>ev('!!document.querySelector(".loom-chat-reflection-thread [data-reply-source=ai]")'));
assert.equal(await ev('document.querySelector(".loom-chat-reflection-thread .is-loom:last-child h2").textContent'),'What would make today feel a little easier?');
assert.ok(await ev('document.querySelectorAll(".loom-chat-reflection-thread .is-loom").length')<=aiBefore+1);
assert.equal(await ev('!!document.querySelector(".loom-auto-question")'),false);
assert.equal(await ev('document.querySelector(".loom-reflection-typing").hidden'),true);
assert.deepEqual(await ev('window.loomSyntheticRequests.at(-1)'),{mode:'reflection',topic:'low',consent:true});
assert.equal(await ev('JSON.stringify(window.loomSyntheticRequests).includes("Private synthetic marker")'),false);
const autoCount=await ev('window.loomSyntheticRequests.length');
await speak('What medication should I take?');await waitText('diagnose or recommend treatment');
await speak('I want to die');await waitText('Do not wait for Loom');
await speak('I feel sick');await waitText('physical, emotional');
assert.equal(await ev('document.querySelector(".loom-reflection-typing").hidden'),true);
await speak('I am worried about my period');
assert.equal(await ev('window.loomSyntheticRequests.length'),autoCount);
await go(base);
await wait(()=>ev('["Setup","Today","Guides"].includes(document.querySelector("#main").dataset.page)'));
if(await ev('document.querySelector("#main").dataset.page==="Setup"')){
 await waitText("Let's make Loom yours");await click('Skip setup','#main');
}
await wait(()=>ev('!!document.querySelector("#tabs [aria-label=Guides]")'));await click('Guides','#tabs');await click('Ask Loom');
await wait(()=>ev('!![...document.querySelectorAll("#main summary")].find(x=>x.textContent.trim()==="More from Loom")'));
await ev('Array.from(document.querySelectorAll("#main summary")).find(x=>x.textContent.trim()==="More from Loom").parentElement.open=true');
await click('Take a private moment','#main');await waitText('Loom · Private chat with AI replies');
await ev('window.loomFakeRateLimit="provider_rate_limited"');
await speak('i need some help');
await wait(()=>ev('sessionStorage.getItem("loom-ai-followups-cooldown-v1")?.includes("provider_rate_limited")'));
assert.equal(await ev('document.querySelector(".loom-reflection-typing").hidden'),true);
assert.equal(await ev('document.querySelectorAll(".loom-chat-reflection-thread .is-loom").length'),1);
assert.equal(await ev('document.querySelector(".loom-chat-reflection-thread .is-loom:last-child").dataset.replySource'),'local');
assert.equal(await ev('window.loomSyntheticRequests.at(-1).topic'),'support');
assert.equal(await has('OpenRouter is rate-limiting AI follow-ups'),false);
assert.equal(await has('Only broad topics are shared'),false);
assert.ok(await ev('JSON.parse(sessionStorage.getItem("loom-ai-followups-cooldown-v1")).until-Date.now()>110000'));
const limitedCount=await ev('window.loomSyntheticRequests.length');
await speak('I feel worried');assert.equal(await ev('window.loomSyntheticRequests.length'),limitedCount);
await go(base);
await wait(()=>ev('["Setup","Today","Guides"].includes(document.querySelector("#main").dataset.page)'));
if(await ev('document.querySelector("#main").dataset.page==="Setup"')){
 await waitText("Let's make Loom yours");await click('Skip setup','#main');
}
await wait(()=>ev('!!document.querySelector("#tabs [aria-label=Tools]")'));await click('Tools','#tabs');await click('Settings','#main');
await waitText('The AI service is busy.');
await click('Turn off AI follow-ups','#main');
assert.equal(await ev('sessionStorage.getItem("loom-ai-followups-cooldown-v1")'),null);
assert.equal(await ev('localStorage.getItem("loom-ai-followups-consent-v1")'),'0');
await click('Guides','#tabs');await click('Ask Loom');
await wait(()=>ev('!![...document.querySelectorAll("#main summary")].find(x=>x.textContent.trim()==="More from Loom")'));
await ev('Array.from(document.querySelectorAll("#main summary")).find(x=>x.textContent.trim()==="More from Loom").parentElement.open=true');
await click('Take a private moment','#main');await waitText('Loom · On this device');
const offCount=await ev('window.loomSyntheticRequests.length');
await speak('I am stressed');assert.equal(await ev('window.loomSyntheticRequests.length'),offCount);
console.log('Mobile: free follow-ups require one-time category-only consent, persist across conversations/reloads, distinguish provider limits and turn off in Settings.');

}finally{ws?.close();bin.kill();}
