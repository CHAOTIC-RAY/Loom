import {completeWelcomeName} from './setup-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=39475, debug=39476;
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
async function snap(name){
 if(process.env.LOOM_DESKTOP_TEST_SHOTS){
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
 await metrics(393,791,true);
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'no-preference'}]});
 await cdp('Page.navigate',{url:base});
 await wait(()=>js('["Welcome","Setup"].includes(document.querySelector("#main").dataset.page)'));
 if(await js('document.querySelector("#main").dataset.page==="Welcome"')){await button('Skip tour');await completeWelcomeName(js);}
 await wait(()=>js('document.querySelector("#main").dataset.page==="Setup"'));
 assert.equal(await js('!!document.querySelector(".loom-profile-reply,.loom-profile-sender")'),false);
 await button('Skip setup');
 await wait(()=>js('document.querySelector("#main").dataset.page==="Today"'));
 const send=cdp,run=js,visible=sel=>wait(()=>js('!!document.querySelector('+JSON.stringify(sel)+')'));
 const page=p=>wait(()=>js('document.querySelector("#main").dataset.page==='+JSON.stringify(p)));
 const shot=snap,until=wait;
 const checkCenterMascot=()=>wait(()=>js('document.querySelector(".loom-center-hit img")?.naturalWidth>0'));
 await checkCenterMascot();
 await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});
 // The small monochrome mark is independent of the active Today character.
 await send('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:2,mobile:true});
 await click('#tabs [data-tab=Insights]');await page('Insights');
 const mark=()=>run('(()=>{const g=document.querySelector("#tabs [data-tab=Today] .loom-today-glyph rect"),s=getComputedStyle(g);return [s.fill,s.maskImage]})()');
 const checkAssets=()=>run('Promise.all(["/assets/loom-nav-mascot.png","/assets/loom-petal-plush.svg"].map(async u=>{const i=new Image();i.src=u;await i.decode();return i.naturalWidth>0})).then(a=>a.every(Boolean))');
 assert.ok(await checkAssets());
 assert.match((await mark())[1],/loom-nav-mascot\.png/);
 const card='#main .loom-petals-shortcut';
 await visible(card+' .loom-petals-shortcut-art');
 assert.match(await run('getComputedStyle(document.querySelector(".loom-petals-shortcut-art")).backgroundImage'),/loom-petal-plush\.svg/);
 await run('document.querySelector(".loom-petals-shortcut").scrollIntoView({block:"center"})');await shot('Loom - Petals card and Today icon');
 await click(card);await visible('.loom-petals-week');await run('window.loomBack()');await page('Insights');
 const daytime=(await mark())[0];
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});
 await until(async()=> (await mark())[0]!==daytime,'Today icon should adapt in dark mode');
 await run('document.querySelector(".loom-petals-shortcut").scrollIntoView({block:"center"})');await shot('Loom - Petals and Today icon in dark');
 await click('#tabs [data-tab=Today]');await page('Today');await checkCenterMascot();await visible(card);
 await send('Emulation.setDeviceMetricsOverride',{width:1200,height:940,deviceScaleFactor:1,mobile:false});
 await visible('#tabs[data-layout=rail] .loom-today-glyph');await visible(card);
 console.log('Today mascot icon, Petals card, and original active mascot passed in mobile and desktop Chrome.');
}finally{ws?.close();chrome.kill();server.kill()}
