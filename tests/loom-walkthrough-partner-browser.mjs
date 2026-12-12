import {newShare,getCode,encryptUpdate} from '../app/partner-crypto.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';

import assert from 'node:assert/strict';
import {completeWelcomeName} from './setup-browser-fixture.mjs';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const url='http://127.0.0.1:4329/';
const port=39493;
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-walkthrough-partner-qa-'));
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'4329'},stdio:'ignore',windowsHide:true});
const chrome=spawn(process.env.CHROME||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/chromium'),['--headless=new',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[]),'--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore',windowsHide:true});
async function until(fn,label){for(let i=0;i<100;i++){try{const v=await fn();if(v)return v}catch{}await pause(45)}throw Error(label)}
let cdp;
try{
 const t=await until(async()=>{const l=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return l.find(x=>x.type==='page')},'No browser target');
 cdp=new WebSocket(t.webSocketDebuggerUrl);await new Promise((r,x)=>{cdp.onopen=r;cdp.onerror=x});
 let id=0;const pending=new Map(), errors=[];
 cdp.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){const h=pending.get(d.id);pending.delete(d.id);if(d.error)h.reject(Error(d.error.message));else h.resolve(d.result)}else if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.text)};
 const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});cdp.send(JSON.stringify({id,method,params}))});
 const evalJs=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};


 const shares=new Map(),actions=[],requests=[];
 const origin=new URL(url).origin;
 const env={LOOM_PARTNER_RATE:{limit:()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:x=>x,get:x=>{
  if(!shares.has(x)){const rs=new Map();const worker=new PartnerShare({blockConcurrencyWhile:f=>f(),storage:{get:k=>rs.get(k),put:(k,v)=>rs.set(k,v),setAlarm:()=>{},deleteAll:()=>rs.clear()}});
   shares.set(x,{rs,worker});}return shares.get(x).worker;
 }}};
 cdp.addEventListener('message',async e=>{
  const d=JSON.parse(e.data);if(d.method!=='Fetch.requestPaused')return;
  const {requestId,request}=d.params;
  try{
   actions.push(JSON.parse(request.postData).action);requests.push({url:request.url,body:JSON.parse(request.postData)});
   const answer=await handlePartnerShare(new Request(request.url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:request.postData}),env);
   await send('Fetch.fulfillRequest',{requestId,responseCode:answer.status,responseHeaders:[...answer.headers].map(([name,value])=>({name,value})),body:Buffer.from(await answer.text()).toString('base64')});
  }catch{await send('Fetch.failRequest',{requestId,errorReason:'Failed'})}
 });
 let accept=false,optInCopy='';
 cdp.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.method==='Page.javascriptDialogOpening'){optInCopy=d.params.message;void send('Page.handleJavaScriptDialog',{accept})}});
 await send('Page.enable');await send('Runtime.enable');
 await send('Fetch.enable',{patterns:[{urlPattern:'*/api/partner-share'}]});
 await until(async()=> (await fetch(url+'manifest.webmanifest')).ok,'Local server not ready');
 const phone=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
 const pageReady=name=>until(()=>evalJs('document.querySelector("#main")?.dataset.page==='+JSON.stringify(name)),name+' did not open');
 const titleIs=name=>until(()=>evalJs('document.querySelector("#loom-welcome-title")?.textContent==='+JSON.stringify(name)),name+' did not open');
 const click=sel=>evalJs('document.querySelector('+JSON.stringify(sel)+').click()');
 const label=text=>evalJs('Array.from(document.querySelectorAll("#main button")).find(x=>x.textContent.trim()==='+JSON.stringify(text)+').click()');
 await phone(390,844);
 await send('Page.navigate',{url:url+'?ask=1'});await pageReady('Welcome');await titleIs('Welcome to Loom');
 assert.equal(await evalJs('!!document.querySelector(".loom-setup-close")'),false);
 assert.equal(await evalJs('window.loomBack()'),true);await titleIs('Welcome to Loom');
 assert.equal(await evalJs('document.querySelectorAll("[data-partner-path]").length'),0);
 await label('Next');await titleIs('Use Loom together');
 assert.deepEqual(await evalJs('[...document.querySelectorAll("[data-partner-path] .eyebrow")].map(n=>n.textContent)'),['Pia','Ember']);
 await phone(320,568);await pause(120);
 assert.equal(await evalJs('document.documentElement.scrollWidth'),320);
 assert.equal(await evalJs('[...document.querySelectorAll("[data-partner-path]")].every(n=>n.getBoundingClientRect().height>=44)'),true);
 await phone(390,844);
 await click('[data-partner-path=share]');await titleIs('Share your partner code');assert.deepEqual(actions,[]);
 await label('Create my partner code');await pause(230);
 assert.match(optInCopy,/last 90 days/);assert.match(optInCopy,/sex logs/);assert.match(optInCopy,/Mood and journals stay private/);
 assert.deepEqual(actions,[],'Declining consent must not create a partner link');
 accept=true;
 await label('Create my partner code');
 await until(()=>evalJs('document.querySelector(".loom-welcome-link-share input.partner-code")?.value?.startsWith("loom1.")'),'Code did not appear');
 await until(()=>actions.includes('dates-markers-set'),'Shared calendar setup did not complete');
 assert.ok(await evalJs('Array.from(document.querySelectorAll(".loom-welcome-link-share button")).some(n=>n.textContent==="Copy code")'));
 await label('Show QR code');
 await until(()=>evalJs("!!document.querySelector('.loom-partner-qr-preview canvas')"),'Owner QR did not render');
 const qr=await evalJs("document.querySelector('.loom-partner-qr-preview canvas').toDataURL('image/png')");
 assert.ok(qr.startsWith('data:image/png;base64,'));
 await label('Hide QR code');
 assert.equal(await evalJs("!!document.querySelector('.loom-partner-qr-preview canvas')"),false);
 await label('Continue for myself');await titleIs('Get to know your cycle');
 await label('Back');await titleIs('Use Loom together');
 await click('[data-partner-path=join]');await titleIs('Continue as a partner');
 assert.equal(await evalJs('document.querySelector("#loom-welcome-first-name")'),null);
 await evalJs('(()=>{const input=document.querySelector(".loom-partner-code-form input");input.value="not-a-code";input.form.requestSubmit()})()');
 assert.match(await evalJs('document.querySelector(".loom-partner-code-form .partner-status").textContent'),/full Loom sharing code/);
 assert.equal(actions.filter(k=>k==='read').length,0,'Malformed code must not go to the relay');
 // Seed a different, already-published household so the person joins as reader, not their own link.
 const other=newShare(),blob=await encryptUpdate(other,{v:2,day:'2026-12-11',cycleDay:null,stage:null,energy:null});
 const setup=await handlePartnerShare(new Request(url+'api/partner-share',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
  body:JSON.stringify({action:'publish',slot:other.slot,owner:other.owner,protocol:2,...blob})}),env);
 assert.equal(setup.status,200);
 // Generate a QR image for the local synthetic link with the bundled engine.
 const scanned=async code=>evalJs('('+String(async raw=>{
  const {createPartnerQrShare}=await import('/loom-partner-qr.js');
  const container=createPartnerQrShare(raw);
  document.body.append(container);container.querySelector('button').click();
  for(let i=0;i<45&&!container.querySelector('canvas');i++)await new Promise(r=>setTimeout(r,30));
  const canvas=container.querySelector('canvas');
  if(!canvas){container.remove();throw Error('Synthetic QR image could not be rendered');}
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  container.remove();
  const upload=document.querySelector('.loom-partner-qr-tools input[type=file]');
  const files=new DataTransfer();
  files.items.add(new File([blob],'synthetic-qr.png',{type:'image/png'}));
  upload.files=files.files;
  upload.dispatchEvent(new Event('change',{bubbles:true}));
 })+')('+JSON.stringify(code)+')');
 await phone(320,568);
 await label('Scan QR code');
 assert.equal(await evalJs('document.documentElement.scrollWidth'),320);
 assert.equal(await evalJs("document.querySelector('.loom-partner-qr-tools video').hidden"),true);
 await scanned(getCode(other));
 await until(()=>evalJs('document.querySelector(".loom-partner-qr-scan .loom-partner-qr-status").textContent.startsWith("QR read.")'),'QR image did not fill the form');
 assert.equal(await evalJs('document.querySelector(".loom-partner-code-form .partner-code").value'),getCode(other));
 assert.equal(actions.filter(k=>k==='read').length,0,'Scanning must not contact the relay before confirm');
 assert.equal(await evalJs('localStorage.getItem("loom-partner-reader-v1")'),null);
 await label('Verify partner code');

 await titleIs('Get to know your cycle');await completeWelcomeName(evalJs);
 await pageReady('PartnerToday');
 assert.equal(await evalJs('!!document.querySelector(".loom-profile-setup")'),false);
 assert.deepEqual(errors,[]);
 assert.ok(requests.every(r=>!r.url.includes('loom1.')&&!r.body.key&&!r.body.code));
 assert.ok(requests.some(r=>r.body.action==='read'&&r.body.slot===other.slot));
 console.log('Chrome passed: welcome first, Pia/Ember choice, no-share path, opt-in code creation, invalid paste, local QR generation and reading, no relay until confirmed, and partner entry after the required tour.');
}finally{cdp?.close();chrome.kill();server.kill();}
