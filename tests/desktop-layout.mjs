import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39319, debug=39320;
const base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-desktop-'));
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
 const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,userGesture:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const metrics=(width,height,mobile=false)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+'||b.getAttribute("aria-label")==='+JSON.stringify(text)+').click()');
const rect=selector=>js('document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect().toJSON()');
const noHorizontal=()=>js('document.documentElement.scrollWidth <= document.documentElement.clientWidth+1');
async function snap(name){
 if(process.env.LOOM_DESKTOP_TEST_SHOTS){
  if(name.startsWith('Loom Guides grid'))await wait(()=>js('!document.querySelector("#live")?.classList.contains("shown")'));
  const r=await cdp('Page.captureScreenshot',{format:'png'});
  await writeFile(join(process.env.LOOM_DESKTOP_TEST_SHOTS,name+'.png'),Buffer.from(r.data,'base64'));
 }
}
try{
 await wait(async()=> (await fetch(base)).ok);
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'));
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result)};
 await cdp('Page.enable');
 await metrics(1366,500);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'reduce'}]});
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('["Welcome","Setup"].includes(document.querySelector("#main").dataset.page)'));
 if(await js('document.querySelector("#main").dataset.page==="Welcome"')){await button('Skip tour');await completeWelcomeName(js);}
 await wait(()=>js('document.querySelector("#main").dataset.page==="Setup"'));
 await button('Get started');
 await js('document.fonts.ready.then(()=>true)');
 const q=await rect('.loom-profile-question'),screen=await rect('#main'),art=await rect('.loom-profile-peony'),choice=await rect('.loom-profile-option'),action=await rect('.loom-profile-actions .primary');
 assert.equal(await js('document.documentElement.dataset.theme'),'dark');
 assert.ok(screen.width>=1350&&screen.height>=500&&screen.top===0);
 assert.ok(art.width>230&&art.right<q.left&&Math.abs(q.left-choice.left)<2&&action.bottom<=500,JSON.stringify({art,q,choice,action}));
 assert.equal(await js('document.querySelector("#sheet").open||!document.querySelector("#tabs").hidden'),false);
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-profile-peony")).animationName'),'none');
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-profile-question")).outlineStyle'),'none');
 assert.equal(await js('getComputedStyle(document.querySelector(".loom-profile-choices")).borderTopWidth'),'0px');
 assert.ok(await noHorizontal());
 await snap('Loom desktop setup dark 1366x500');
 await button('Skip setup');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 await metrics(1440,900);
 assert.match(await js('getComputedStyle(document.querySelector("#app"),"::before").backgroundImage'),/radial-gradient/);
 assert.equal(await js('getComputedStyle(document.querySelector("#app"),"::before").animationName'),'none');
 const desktopNav=await rect('#tabs'), desktopMain=await rect('#main');
 assert.ok(desktopNav.left<2&&desktopNav.width>=165&&desktopMain.left>=desktopNav.right&&desktopMain.width>=1000);
 assert.equal(await js('getComputedStyle(document.querySelector("#tabs")).position'),'sticky');
 const garden=await rect('.bloom-garden'),summary=await rect('.bloom-summary'),daily=await rect('.loom-daily-for-you'),featured=await rect('.loom-featured-for-you');
 assert.ok(garden.left>summary.right&&daily.top>summary.bottom&&featured.top>daily.bottom);
 assert.ok(await noHorizontal());
 const todayMessage=await js('document.querySelector(".loom-daily-for-you-copy").textContent');
 assert.ok(todayMessage.length>=18&&todayMessage.length<135);
 assert.equal(await js('document.querySelector(".loom-daily-for-you h2").textContent'),'Today’s For You');
 assert.equal(await js('!!document.querySelector(".loom-daily-for-you-foot,.loom-featured-for-you-card small,.home-notebook,.bloom-week-head,.bloom-summary-detail")'),false);
 const featuredIds=await js('Array.from(document.querySelectorAll("[data-featured-guide]"),e=>e.dataset.featuredGuide)');
 assert.equal(new Set(featuredIds).size,2);
 assert.ok(!featuredIds.includes(await js('document.querySelector("[data-daily-guide]").dataset.dailyGuide')));
 assert.equal(await js('document.querySelector("#sheet").open'),false);
 await snap('Loom desktop Today 1440');
 for(const route of ['Insights','Guides','Journal','Tools']){
  await click('#tabs [data-tab="'+route+'"]');
  assert.equal(await js('document.querySelector("#main").dataset.page'),route);
  assert.ok(await noHorizontal(),route+' has horizontal overflow');
  if(route==='Insights'){
   assert.equal(await js('getComputedStyle(document.querySelector(".insight-bento")).gridTemplateColumns.split(" ").length'),3);
   assert.equal(await js('document.querySelector(".loom-daily-for-you-copy").textContent'),todayMessage);
   assert.match(await js('document.querySelector(".loom-daily-for-you-foot").textContent'),/Source: NHS/);
   assert.match(await js('document.querySelector(".loom-daily-for-you-foot").textContent'),/not clinically reviewed/);
   assert.equal(await js('document.querySelector("#sheet").open'),false);
   assert.deepEqual(await js('Array.from(document.querySelectorAll("[data-featured-guide]"),e=>e.dataset.featuredGuide)'),featuredIds);
   const firstFeatured=await js('document.querySelector(".loom-featured-for-you-card strong").textContent');
   await click('.loom-featured-for-you-card');
   assert.equal(await js('document.querySelector("#loom-guide-title").textContent'),firstFeatured);
   assert.equal(await js('document.querySelector("#sheet").open'),false);
   await button('Back from guide');await wait(()=>js('document.querySelector("#main").dataset.page==="Insights"'));
   await click('.loom-daily-for-you-link');
   assert.ok(await js('document.querySelector("#main").dataset.page==="GuideReader"'));
   await js('window.loomBack()');await wait(()=>js('document.querySelector("#main").dataset.page==="Insights"'));
  }
  if(route==='Guides'){
   const names=['Cycle basics','Period comfort','Your pill','Your journal','Sex & fertility','Hormones','Research','Book summaries'];
   assert.deepEqual(await js('Array.from(document.querySelectorAll(".guide-shelf h3"),x=>x.textContent)'),names);
   assert.equal(await js('getComputedStyle(document.querySelector(".guide-shelf-track")).overflowX'), 'auto');
   assert.equal(await js('document.querySelectorAll(".guide-shelf-head .guide-topic-illustration").length'),0);
   await snap('Loom Guides shelves - desktop dark');
   await click('[data-guide-topic="Your pill"]');
   assert.equal(await js('document.activeElement.textContent'),'Your pill');
   assert.ok(await js('document.querySelectorAll("#guide-shelf-your-pill .guide-shelf-card").length>0'));
   assert.equal(await js('document.querySelectorAll(".guide-shelf").length'),8);
   await click('[data-guide-topic="Hormones"]');
   assert.ok(await js('document.querySelector("#guide-shelf-hormones a.guide-shelf-reference[href^=https]")!==null'));
   await click('[data-guide-topic="Research"]');
   assert.ok(await js('document.querySelectorAll("#guide-shelf-research [data-guide-id]").length===5'));
   await click('[data-guide-id="research-endometriosis"]');
   assert.equal(await js('document.querySelector(".loom-guide-reader-intro .eyebrow").textContent'),'Research explainer');
   assert.ok(await js('document.querySelectorAll(".loom-guide-reader-source-links a[href^=https]").length>=2'));
   await click('.loom-guide-reader-contents button');
   assert.equal(await js('document.activeElement.id'),'guide-chapter-1');
   await button('Back from guide');await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));
   await click('[data-guide-topic="Book summaries"]');
   assert.ok(await js('document.querySelectorAll("#guide-shelf-book-summaries [data-guide-id]").length===4'));
   await click('[data-guide-id="come-as-you-are-book"]');
   assert.equal(await js('document.querySelector(".loom-guide-reader-intro .eyebrow").textContent'),'Book summary');
   assert.match(await js('document.querySelector(".loom-guide-reader-author").textContent'),/Emily Nagoski/);
   assert.match(await js('document.querySelector(".loom-guide-reader-depth").textContent'),/not a complete reading/);
   await button('Back from guide');await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));
   await click('[data-guide-topic="Cycle basics"]');
   await js('document.querySelector("[data-guide-id=flow]").focus()');
   await click('[data-guide-id="flow"]');
   assert.equal(await js('document.querySelector("#main").dataset.page'),'GuideReader');
   assert.equal(await js('document.activeElement.id'),'loom-guide-title');
   assert.equal(await js('document.querySelector("#loom-guide-title").textContent'),'Reading your flow');
   assert.equal(await js('document.querySelector("#sheet").open||!document.querySelector("#tabs").hidden'),false);
   assert.match(await js('document.querySelector(".loom-guide-reader-depth").innerText'),/Make one useful entry[\s\S]+What a note can look like/);
   assert.ok(await js('!!document.querySelector(".loom-guide-diagram")'));
   assert.match(await js('document.querySelector(".loom-guide-reader-sources").innerText'),/Not clinically reviewed/i);
   assert.ok(await noHorizontal());
   await snap('Loom full guide - desktop dark');
   await js('window.history.back()');
   await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));
   assert.equal(await js('document.activeElement.dataset.guideId'),'flow');
  }
 }
 await button('Discreet Home');
 await wait(()=>js('document.querySelector("[data-setting=discreet]").getAttribute("aria-pressed")==="true"'));
 for(const route of ['Today','Insights']){
  await click('#tabs [data-tab="'+route+'"]');
  assert.equal(await js('!!document.querySelector(".loom-daily-for-you,.loom-featured-for-you")'),false);
 }
 await click('#tabs [data-tab="Tools"]');await click('[data-tool="settings"]');
 await button('Discreet Home');
 await wait(()=>js('document.querySelector("[data-setting=discreet]").getAttribute("aria-pressed")==="false"'));
 await button('Right-to-left layout preview');
 await wait(()=>js('document.documentElement.dir==="rtl"'));
 assert.ok((await rect('#tabs')).left>=(await rect('#main')).right);
 await button('Right-to-left layout preview');
 await wait(()=>js('document.documentElement.dir==="ltr"'));
 await metrics(900,640);
 assert.ok((await rect('#tabs')).width<200);
 assert.ok(await noHorizontal());
 await metrics(390,720,true);
 await click('#tabs [data-tab="Today"]');
 const mobileNav=await rect('#tabs');
 assert.equal(await js('getComputedStyle(document.querySelector("#tabs")).position'),'fixed');
 assert.ok(mobileNav.width>320&&mobileNav.top>630&&await noHorizontal());
 assert.equal(await js('document.querySelector(".loom-daily-for-you-copy").textContent'),todayMessage);
 await click('.bloom-week .day[aria-pressed="false"]');
 assert.equal(await js('document.querySelector(".loom-daily-for-you-copy").textContent'),todayMessage);
 await click('#tabs [data-tab="Insights"]');
 assert.equal(await js('document.querySelector(".loom-daily-for-you-copy").textContent'),todayMessage);
 assert.deepEqual(await js('Array.from(document.querySelectorAll("[data-featured-guide]"),e=>e.dataset.featuredGuide)'),featuredIds);
 assert.ok(await noHorizontal());
 await metrics(390,844,true);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'},{name:'prefers-reduced-motion',value:'reduce'}]});
 await wait(()=>js('document.documentElement.dataset.theme==="light"'));
 await click('#tabs [data-tab="Guides"]');
 assert.ok(await js('document.querySelector("#guide-shelf-cycle-basics-track").scrollWidth>document.querySelector("#guide-shelf-cycle-basics-track").clientWidth'));
 assert.ok(await noHorizontal());
 await snap('Loom Guides shelves - phone light');
 await click('[data-guide-topic="Cycle basics"]');
 await click('[data-guide-id="flow"]');
 assert.ok(await noHorizontal());
 assert.ok(await js('!!document.querySelector(".loom-guide-diagram")'));
 await snap('Loom full guide - phone light');
 await button('Bookmark guide');
 await wait(()=>js('document.querySelector(".loom-guide-reader-bookmark").getAttribute("aria-pressed")==="true"'));
 await js('scrollTo(0,document.querySelector(".loom-guide-core-paragraph").getBoundingClientRect().top+scrollY+40)');
 await wait(()=>js('JSON.parse(localStorage.getItem("loom-reading-progress-v1")).entries.some(e=>e.id==="flow"&&e.offset>0)'));
 await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await wait(()=>js('document.querySelector("#main").dataset.page==="Guides"'));
 await click('#tabs [data-tab="Insights"]');
 await click('#insights-ask-loom');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Ask"'));
 await button('Continue reading: Reading your flow');
 await wait(()=>js('document.querySelector("#main").dataset.page==="GuideReader"&&window.scrollY>200'));
 assert.equal(await js('document.querySelector(".loom-guide-reader-bookmark").getAttribute("aria-pressed")'),'true');
 await button('Mark as finished');
 assert.ok(await js('JSON.parse(localStorage.getItem("loom-reading-progress-v1")).entries.some(e=>e.id==="flow"&&e.finished)'));
 await button('Back from guide');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Ask"'));
 await button('Back to Insights');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Insights"'));
 await click('#tabs [data-tab="Tools"]');await click('[data-tool="settings"]');
 assert.equal(await js('document.querySelector(".settings-grid section h2").textContent'),'Personalization');
 assert.ok((await rect('#redo-setup-questionnaire')).y<260);
 await button('View or edit Loom memory');
 await js('document.querySelector("[name=memory-name]").value="Seed name";document.querySelector("[name=memory-note]").value="Existing private note"');
 await click('[name=memory-topic][value=cycle]');await button('Save Loom memory');
 await wait(()=>js('!document.querySelector("#sheet").open'));
 await metrics(390,600,true);
 await button('Complete questionnaire');await button('Get started');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Setup"'));
 assert.ok((await rect('#main')).width>=385&&await noHorizontal());
 assert.equal(await js('document.querySelector("#loom-setup-first-name").value'),'Seed name');
 assert.ok((await rect('.loom-profile-actions .primary')).bottom<=600);
 await snap('Loom mobile setup 390');
 await click('[name=loom-profile-goals][value=desire]');await button('Continue');
 await button('Back');assert.ok(await js('document.querySelector("[name=loom-profile-goals][value=desire]").checked'));
 await click('[aria-label="Cancel setup changes"]');
 assert.equal(await js('document.querySelector("#main").dataset.page'),'Settings');
 assert.equal(await js('document.activeElement.id'),'redo-setup-questionnaire');
 await button('Complete questionnaire');await button('Get started');
 assert.equal(await js('document.querySelector("[name=loom-profile-goals][value=desire]").checked'),false);
 assert.equal(await js('window.loomBack()'),true);
 assert.equal(await js('document.querySelector("#main").dataset.page'),'Settings');
 await button('Complete questionnaire');await button('Get started');
 await button('Skip for now');await button('Skip for now');await button('Skip for now');
 await click('[name=loom-profile-checkinStyle][value=reflective]');await button('Continue');
 assert.equal(await js('!!document.querySelector("[name=loom-profile-memoryTopics][value=cycle]")'),false);
 await click('[name=loom-profile-memoryTopics][value=pills]');await button('Finish setup');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Settings"'));
 assert.ok(await js('document.querySelector("#main").innerText.includes("Make space to reflect")'));
 assert.equal(await js('document.querySelector("#redo-setup-questionnaire").textContent'),'Redo questionnaire');
 await button('View or edit Loom memory');
 assert.deepEqual(await js('[document.querySelector("[name=memory-name]").value,document.querySelector("[name=memory-note]").value,...Array.from(document.querySelectorAll("[name=memory-topic]:checked"),x=>x.value)]'),['Seed name','Existing private note','cycle','pills']);
 await click('#sheet [aria-label="Close"]');
 await button('Redo questionnaire');await button('Get started');
 await button('Continue');await button('Continue');await button('Continue');
 assert.equal(await js('document.querySelector("[name=loom-profile-checkinStyle][value=reflective]").checked'),true);
 await click('[aria-label="Cancel setup changes"]');
 console.log('Loom layout passed: full-page setup, short dark desktop and mobile, reduced motion, RTL, edit cancellation, and selective memory merge.');
}finally{
 ws?.close();
 chrome.kill();server.kill();
}
