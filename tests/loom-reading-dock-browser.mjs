import {seedCompletedTour} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39661, debug=39662;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-reading-dock-'));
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
const openReflection=async()=>{await button('Ask Pia');await wait(()=>js('!!document.querySelector(".loom-guide-chat-fold summary")'));await js('[...document.querySelectorAll("#main summary")].find(e=>e.textContent.trim()==="More from Pia").parentElement.open=true');await button('Take a private moment')};
const leaveReflection=async()=>{await button('Back to Ask Pia');await button('Back to Guides')};
try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 const requests=[];
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(r.method==='Network.requestWillBeSent')requests.push(r.params.request);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');await cdp('Network.enable');await metrics(320,640,true);
 await seedCompletedTour(cdp,js,base);
 await cdp('Page.navigate',{url:base+'?ask=1'});
 await wait(()=>js('Boolean(document.querySelector(".guides-library .loom-reading-dock"))'));
 if(process.argv.includes('--capture')){
  await metrics(390,844,true);
  await delay(300);
  const png=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
  await writeFile('deliverables/loom-guides-expanded-shelves-390.png',Buffer.from(png.data,'base64'));
  await metrics(320,640,true);
 }
 if(process.argv.includes('--capture')){
  await metrics(390,844,true);await openReflection();
  await button("Name what you're feeling");
  await delay(350);
  const png=await cdp('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
  await writeFile('deliverables/loom-reflection-chat-390.png',Buffer.from(png.data,'base64'));
  await leaveReflection();
  await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));
  await metrics(320,640,true);
 }
 const getBounds=(desktop=false)=>js('(()=>{const d=document.querySelector(".loom-reading-dock");const n=document.querySelector("#tabs").getBoundingClientRect();const a=d.firstElementChild.getBoundingClientRect(),b=d.lastElementChild.getBoundingClientRect();return {layout:'+ (desktop?'a.left>n.right':'a.bottom<n.top') +',readingDock:a.left>=0&&a.right<b.left&&b.right<=innerWidth&&b.bottom<innerHeight,input:a.width,tappable:b.width>=44&&b.height>=44,sticky:getComputedStyle(d).position==="sticky"&&a.top>=0&&a.top<innerHeight/2}})()');
 assert.ok(await js('document.querySelector("section.guide-reading-paths h2")?.textContent==="Reading paths" && !document.querySelector(".guide-reading-paths summary,#guide-take-moment")'));
 assert.ok(await js('document.querySelector("#guide-reading-path-detail").getClientRects().length>0'));
 assert.equal(await js('document.querySelector("#guide-reading-path-detail h3").textContent'),'Period support');
 await button('Know your cycle');
 assert.equal(await js('document.querySelector(".guide-reading-path-picker [aria-pressed=true]").textContent'),'Know your cycle');
 assert.equal(await js('document.querySelector("#guide-reading-path-detail h3").textContent'),'Know your cycle');
 const mobile=await getBounds();
 assert.ok(mobile.layout&&mobile.readingDock&&mobile.tappable&&mobile.sticky&&mobile.input>185,JSON.stringify(mobile));
 assert.deepEqual(await js('Array.from(document.querySelectorAll(".guide-collections button"),b=>b.textContent)'),['Browse','Saved','Recent','Paths']);
 assert.equal(await js('document.querySelector(".guide-ask-caption").innerText'),'Ask Pia');
 await js('document.querySelector(".loom-reading-search-pill label").click();true');
 assert.equal(await js('document.activeElement.id'),'guide-search');
 const search=async text=>js('(()=>{const input=document.querySelector("#guide-search");input.value='+JSON.stringify(text)+';input.dispatchEvent(new InputEvent("input",{bubbles:true}));return true})()');
 await search('cramps');
 assert.match(await js('document.querySelector("#guide-library-results").innerText'),/When cramps show up/);
 await js('(()=>{const v=visualViewport;Object.defineProperty(v,"height",{configurable:true,value:innerHeight-200});v.dispatchEvent(new Event("resize"));return true})()');
 await wait(()=>js('document.querySelector(".loom-reading-dock").hasAttribute("data-keyboard")'));
 assert.ok(await js('document.querySelector(".loom-reading-dock").getBoundingClientRect().bottom<visualViewport.height'));
 await js('(()=>{const v=visualViewport;delete v.height;v.dispatchEvent(new Event("resize"));return true})()');
 await wait(()=>js('!document.querySelector(".loom-reading-dock").hasAttribute("data-keyboard")'));
 await button('Clear guide search');
 assert.match(await js('document.querySelector("#guide-library-results").innerText'),/Browse topics/);
 await button('Saved guides');
 assert.equal(await js('document.querySelector(".guide-library-saved").getAttribute("aria-pressed")'),'true');
 assert.match(await js('document.querySelector("#guide-library-results").innerText'),/No saved guides yet/);
 await button('Saved guides');
 const names=['Cycle basics','Period comfort','Your pill','Your journal','Sex & fertility','Hormones','Research','Book summaries'];
 assert.deepEqual(await js('Array.from(document.querySelectorAll(".guide-shelf h3"),h=>h.textContent)'),names);
 assert.equal(await js('document.documentElement.scrollWidth'),320);
 assert.equal(await js('document.querySelectorAll(".guide-shelf-reference").length'),0);
 assert.equal(await js('document.querySelectorAll(".guide-shelf-card .guide-shelf-cover .guide-topic-illustration").length'),await js('document.querySelectorAll(".guide-shelf-card").length'));
 assert.deepEqual(await js('["cycle-days","flow","products","cramps","comfort"].map(id=>document.querySelector("[data-guide-id="+id+"] .guide-shelf-cover").dataset.art)'),['cycle','hormones','products','cramps','comfort']);
 await click('[data-guide-topic="Cycle basics"]');
 assert.equal(await js('document.activeElement.textContent'),'Cycle basics');
 const pos=()=>js('document.querySelector("#guide-shelf-cycle-basics-track").scrollLeft');
 await js('(()=>{const t=document.querySelector("#guide-shelf-cycle-basics-track");t.focus();t.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));return true})()');
 await wait(async()=>await pos()>65);
 await button('Next Cycle basics cards');
 await wait(async()=>await pos()>140);
 await delay(350);
 const before=await js('({horizontal:document.querySelector("#guide-shelf-cycle-basics-track").scrollLeft,vertical:window.scrollY})');
 await click('[data-guide-id="products"]');
 await wait(()=>js('document.querySelector("#main").dataset.page==="GuideReader"'));
 await js('(()=>{const size=document.querySelector(".guide-size-select select");size.value="1.18";size.dispatchEvent(new Event("change"));return true})()');
 assert.equal(await js('document.querySelector(".loom-guide-reader").style.getPropertyValue("--guide-scale")'),'1.18');
 await button('Back from guide');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));
 assert.equal(await js('document.querySelectorAll(".guide-shelf").length'),8);
 assert.equal(await js('document.activeElement.dataset.guideId'),'products');
 assert.ok(Math.abs((await pos())-before.horizontal)<5);
 assert.ok(Math.abs((await js('window.scrollY'))-before.vertical)<5);
 assert.equal(await js('document.querySelector(".guide-library-feature .eyebrow").textContent'),'Continue reading');
 await button('Recent');
 assert.equal(await js('document.querySelector(".guide-library-row").dataset.guideId'),'products');
 await button('Browse');
 await openReflection();
 await wait(()=>js('document.querySelector("#main[data-page=Ask] .loom-chat[data-mode=reflection]")!==null'));
 assert.equal(await js('document.querySelector("#tabs").hidden&&!document.querySelector("#sheet").open'),true);
 await button('Find one small next step');
 assert.match(await js('document.querySelector(".loom-chat-reflection-thread").innerText'),/next hour a little easier/);
 await js('document.querySelector("input[name=reflection-intent]").value="how I feel";true');
 await button('Reply');
 assert.match(await js('document.querySelector(".loom-chat-reflection-thread").innerText'),/feeling is most present/);
 const replyText=()=>js('Array.from(document.querySelectorAll(".loom-chat-reflection-answer")).at(-1).textContent');
 const repliesSeen=new Set([await replyText()]);
 await button('A gentler prompt');repliesSeen.add(await replyText());
 await js('document.querySelector("input[name=reflection-intent]").value="can I get a gentler prompt";true');
 await button('Reply');repliesSeen.add(await replyText());
 assert.equal(repliesSeen.size,3);
 await button('A gentler prompt');
 assert.match(await js('document.querySelector(".loom-chat-reflection-status").innerText'),/all the gentler prompts/);
 await button('Something more practical');repliesSeen.add(await replyText());
 await button('Try another prompt');repliesSeen.add(await replyText());
 await button('Try another prompt');repliesSeen.add(await replyText());
 assert.equal(repliesSeen.size,6);
 const lastReply=await replyText();await button('Try another prompt');
 assert.notEqual(await replyText(),lastReply);
 await js('document.querySelector("input[name=reflection-intent]").value="I am really stressed and cannot focus today, privateCanaryFicus.";true');
 await button('Reply');
 assert.ok((await replyText()).length>0);
 assert.match(await js('document.querySelector(".loom-chat-reflection-thread .is-you:last-of-type")?.textContent||document.querySelector(".loom-chat-reflection-thread").textContent'),/privateCanaryFicus/);
 assert.equal(await js('document.querySelector("input[name=reflection-intent]").value'),'');
 assert.equal(await js('JSON.stringify(localStorage).includes("privateCanaryFicus")'),false);
 await js(`document.querySelector("input[name=reflection-intent]").value="I am overwhelmed and I can't keep myself safe tonight.";true`);
 await button('Reply');
 assert.match(await replyText(),/local emergency service/);
 await leaveReflection();
 await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));
 assert.equal(await js('document.activeElement.id'),'guides-ask-loom');
 await button('Ask Pia');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Ask"'));
 await js('document.querySelector(".loom-guide-search input").value="id:cycle-days";true');
 await button('Search guides');
 assert.match(await js('document.querySelector(".loom-chat-turn.is-you").innerText'),/id:cycle-days/);
 await button('Open guide: Counting cycle days');
 await wait(()=>js('document.querySelector("#main").dataset.page==="GuideReader"'));
 await button('Back from guide');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Ask"'));
 assert.equal(await js('document.querySelector(".loom-guide-search input").value'),'id:cycle-days');
 assert.match(await js('document.querySelector(".loom-guide-search-results").innerText'),/Counting cycle days/);
 await button('Back to Guides');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));
 await button('Ask Pia');
 await wait(()=>js('Boolean(document.querySelector("#main[data-page=Ask] .loom-guide-search input"))'));
 assert.ok(await js('Boolean(document.querySelector("#main[data-page=Ask] button.primary"))'));
 await button('Back to Guides');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));
 await metrics(1390,820,false);
 await wait(async()=>{const d=await getBounds(true);return d.layout&&d.readingDock&&d.tappable&&d.sticky&&d.input>250});
 await button('Insights');
 await wait(()=>js('Boolean(document.querySelector("#insights-ask-loom"))'));
 assert.equal(await js('Boolean(document.querySelector("#insights-search-guides,#main[data-page=Insights] .loom-reading-search-pill"))'),false);
 assert.ok(await js('(()=>{const d=document.querySelector("#insights-ask-loom").getBoundingClientRect(),n=document.querySelector("#tabs").getBoundingClientRect();return d.left>n.right&&d.right<=innerWidth&&Math.round(d.width)===Math.round(d.height)})()'));
 await button('Ask Pia about guides');
 assert.ok(await js('Boolean(document.querySelector("#main[data-page=Ask] .insight-reader-history"))'));
 assert.notEqual(await js('document.activeElement.name'),'loom-guide-search');
 assert.ok(!requests.some(r=>r.method==='POST'||r.url.includes('cramps')||r.url.includes('privateCanaryFicus')));
 console.log('Guide dock passed 320px and desktop layout, focus, overlay keyboard, local filtering, saved/topics, distinct guide art, restored shelf position, and the single Insights Ask action.');
}finally{ws?.close();chrome.kill();server.kill()}
