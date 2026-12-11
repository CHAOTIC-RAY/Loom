import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {completeWelcomeName} from './setup-browser-fixture.mjs';
const output=process.env.LOOM_SETTINGS_SHOTS;
const port=39576, debug=39577, base='http://127.0.0.1:'+port+'/';
const profile=await mkdtemp(join(tmpdir(),'loom-settings-browser-'));
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:String(port)},stdio:'ignore',windowsHide:true});
const chrome=spawn(process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',[
 '--headless=new','--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync',
 '--remote-debugging-port='+debug,'--user-data-dir='+profile,'about:blank'
],{stdio:'ignore',windowsHide:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn,label){let problem;for(let i=0;i<150;i++){try{const r=await fn();if(r)return r}catch(e){problem=e}await pause(55)}throw Error(label,{cause:problem})}
let ws,seq=0;const replies=new Map();
const cdp=(method,params={})=>new Promise((ok,no)=>{replies.set(++seq,{ok,no});ws.send(JSON.stringify({id:seq,method,params}))});
async function js(expression){
 const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,userGesture:true,returnByValue:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value;
}
const page=name=>wait(()=>js('document.querySelector("#main")?.dataset.page==='+JSON.stringify(name)),'Expected '+name);
const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
const button=text=>js('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==='+JSON.stringify(text)+').click()');
const focus=selector=>js('document.querySelector('+JSON.stringify(selector)+').focus()');
const settings=async()=>{await click('#tabs [data-tab=Tools]');await page('Tools');await click('[data-tool=settings]');await page('Settings')};
const media=(width,height)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<900});
const kind=()=>js('import("/loom-casual-client.js").then(m=>({kind:m.aiConnectionType(),enabled:m.topicFollowupsEnabled()}))');
const password='#sheet input[type=password]';
const key='AQ.'+'X'.repeat(45);
const input=value=>js('Object.assign(document.querySelector('+JSON.stringify(password)+'),{value:'+JSON.stringify(value)+'}).value');
const enter=async()=>{
 await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',unmodifiedText:'\r',windowsVirtualKeyCode:13});
 await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
};
try{
 await wait(async()=> (await fetch(base)).ok,'Loom server unavailable');
 const tab=await wait(async()=> (await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json()).find(t=>t.type==='page'),'Chrome unavailable');
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no});
 ws.onmessage=e=>{const r=JSON.parse(e.data),p=replies.get(r.id);if(!p)return;replies.delete(r.id);r.error?p.no(Error(r.error.message)):p.ok(r.result)};
 await cdp('Page.enable');await media(393,852);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});
 await cdp('Page.navigate',{url:base});try{await page('Welcome')}catch(e){console.log(await js('({url:location.href,state:document.querySelector("#main")?.dataset.page,text:document.body.innerText.slice(0,240)})'));console.log(await js('import("/main.js").then(()=>"loaded").catch(e=>String(e.stack))'));throw e}
 const skipTour=await js('[...document.querySelectorAll("#main button")].find(b=>b.textContent.trim()==="Skip tour"||b.getAttribute("aria-label")==="Close walkthrough")?.click(),Boolean(document.querySelector("#loom-welcome-first-name"))');
 if(!skipTour)await wait(()=>js('!!document.querySelector("#loom-welcome-first-name")'),'Expected the name page');
 await completeWelcomeName(js);await page('Setup');await button('Skip setup');await page('Today');await settings();
 await js('document.fonts.ready.then(()=>true)');
 assert.deepEqual(await js('[...document.querySelectorAll(".settings-group-heading h2")].map(x=>x.textContent)'),['Preferences','Privacy & data','AI & device']);
 for(const [w,h] of [[320,650],[393,852],[1280,900]]){
  await media(w,h);await wait(()=>js('innerWidth==='+w),'viewport resize');
  const layout=await js('(()=>{const m=document.querySelector("#main"),g=m.querySelector(".settings-grid"), links=[...m.querySelectorAll(".settings-jumps a")], controls=[...m.querySelectorAll(".settings-actions>button,.settings-actions select,.settings-details>summary")].filter(e=>e.getClientRects().length);return {overflow:document.documentElement.scrollWidth>innerWidth,cols:getComputedStyle(g).gridTemplateColumns.split(" ").length,row:Math.min(...controls.map(e=>e.offsetHeight)),jump:Math.min(...links.map(e=>e.offsetHeight))}})()');
  assert.equal(layout.overflow,false,'horizontal overflow at '+w);assert.equal(layout.cols,w<700?1:w>=1180?3:2);
  assert.ok(layout.row>=44&&layout.jump>=44,JSON.stringify(layout));
  if(output){
   await pause(220);const png=await cdp('Page.captureScreenshot',{format:'png'});
   await writeFile(join(output,'Settings '+w+' Black Cherry.png'),Buffer.from(png.data,'base64'));
  }
 }
 await media(393,852);
 await focus('.settings-jumps a[href="#settings-privacy"]');await enter();
 assert.equal(await js('document.activeElement.id'),'settings-privacy');
 assert.equal(await js('location.hash'),'','jump changed internal routing');
 const advanced=await js('(()=>{const e=[...document.querySelectorAll(".settings-details")].find(n=>n.querySelector("summary").textContent==="More data options");e.id="test-data-fold";return {open:e.open,visible:!![...e.querySelectorAll("button")].find(b=>b.textContent==="Delete all local data").getClientRects().length}})()');
 assert.deepEqual(advanced,{open:false,visible:false});
 await focus('#test-data-fold > summary');await enter();assert.equal(await js('document.querySelector("#test-data-fold").open'),true);
 await enter();assert.equal(await js('document.querySelector("#test-data-fold").open'),false);
 assert.deepEqual(await kind(),{kind:'',enabled:false});
 assert.equal(await js('document.querySelector("#loom-gemini-key-setting").textContent'),'Add Gemini API key');
 await focus('#loom-gemini-key-setting');await enter();
 assert.equal(await js('document.querySelector("#sheet-title").textContent'),'Gemini API key');
 assert.equal(await js('document.querySelector("#sheet input[type=password]").value'),'');
 await input('not-a-key');await button('Use Gemini for this session');
 assert.match(await js('document.querySelector("#sheet [role=status]").textContent'),/could not use that Gemini key/);
 assert.deepEqual(await kind(),{kind:'',enabled:false});
 await input(key);await button('Use Gemini for this session');
 await wait(()=>js('!document.querySelector("#sheet").open'),'Gemini did not close');
 assert.deepEqual(await kind(),{kind:'gemini',enabled:true});
 assert.equal(await js('document.activeElement.id'),'loom-gemini-key-setting');
 assert.equal(await js('document.querySelector("#loom-gemini-key-setting").textContent'),'Replace Gemini API key');
 assert.equal(await js('Object.values(localStorage).some(v=>v.includes('+JSON.stringify(key)+'))'),false);
 await click('#loom-gemini-key-setting');assert.equal(await js('document.querySelector("#sheet input[type=password]").value'),'');
 await click('#sheet button[aria-label=Close]');assert.deepEqual(await kind(),{kind:'gemini',enabled:true});
 await click('#loom-gemini-key-setting');await input('AQ.'+'Y'.repeat(45));await button('Use Gemini for this session');
 assert.deepEqual(await kind(),{kind:'gemini',enabled:true});
 await cdp('Page.reload',{ignoreCache:true});await page('Today');await settings();
 assert.deepEqual(await kind(),{kind:'',enabled:false},'session key unexpectedly persisted');
 assert.equal(await js('document.querySelector("#loom-gemini-key-setting").textContent'),'Add Gemini API key');
 console.log('Loom Settings: 320/393/1280, 44px controls, keyboard jumps/disclosure, Gemini cancel/reject/replace, and no key persistence passed.');
}finally{ws?.close();chrome.kill();server.kill()}
