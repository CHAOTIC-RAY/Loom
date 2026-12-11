
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const app='http://127.0.0.1:4397/',debug='http://127.0.0.1:39497';
const profile=await mkdtemp(path.join(os.tmpdir(),'loom-walkthrough-privacy-'));
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'4397'},stdio:'ignore',windowsHide:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-background-networking','--no-first-run','--disable-sync','--remote-debugging-port=39497','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
let cdp;
async function until(test,description){for(let i=0;i<150;i++){try{const value=await test();if(value)return value}catch{}await new Promise(r=>setTimeout(r,40));}throw Error(description);}
try{
 await until(async()=>(await fetch(app+'manifest.webmanifest')).ok,'Local server did not start');
 const tab=await until(async()=>(await (await fetch(debug+'/json/list')).json()).find(t=>t.type==='page'),'Chrome did not start');
 cdp=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{cdp.onopen=resolve;cdp.onerror=reject;});
 let sequence=0;const pending=new Map(),errors=[],recorded=[];
 cdp.onmessage=e=>{const msg=JSON.parse(e.data);
  if(msg.id){const pair=pending.get(msg.id);pending.delete(msg.id);if(msg.error)pair.reject(Error(msg.error.message));else pair.resolve(msg.result);}
  else if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);
  else if(msg.method==='Page.screencastFrame'){recorded.push(msg.params);void send('Page.screencastFrameAck',{sessionId:msg.params.sessionId});}
 };
 const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++sequence,{resolve,reject});cdp.send(JSON.stringify({id:sequence,method,params}));});
 const run=async expression=>{const x=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value;};
 const visible=sel=>until(()=>run('!!document.querySelector('+JSON.stringify(sel)+')'),'missing '+sel);
 const page=p=>until(()=>run('document.querySelector("#main")?.dataset.page==='+JSON.stringify(p)),p+' not open');
 const click=sel=>run('(()=>{const e=document.querySelector('+JSON.stringify(sel)+');if(!e)throw Error("Missing control");e.click();return true})()');
 const button=text=>run('(()=>{const e=[...document.querySelectorAll("#main button,#sheet[open] button")].find(b=>b.textContent.trim()==='+JSON.stringify(text)+');if(!e)throw Error("Missing button");e.click();return true})()');
 const name='input[autocomplete="given-name"]';
 const input=value=>run('(()=>{const e=document.querySelector('+JSON.stringify(name)+');e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("input",{bubbles:true}));return true})()');
 const confirmName=()=>run('(()=>{const n=document.querySelector('+JSON.stringify(name)+');const b=n.form?.querySelector("[type=submit]")||document.querySelector(".loom-welcome-actions .primary");if(!b)throw Error("Missing name action");b.click();return true})()');
 const snapshot=()=>run('(async()=>{const s=await import("/storage.js");const d=await s.read();return {name:d.settings.memory.name,profile:d.settings.profile,entries:d.entries}})()');
 const settings=async()=>{await click('#tabs [data-tab=Tools]');await page('Tools');await click('[data-tool=settings]');await page('Settings');};
 const shot=async name=>{await mkdir('deliverables',{recursive:true});await new Promise(r=>setTimeout(r,260));const r=await send('Page.captureScreenshot',{format:'png'});await writeFile('deliverables/'+name+'.png',Buffer.from(r.data,'base64'));};
 const dockRow=()=>run('(()=>{const dock=document.querySelector(".loom-setup-dock");const bounds=dock.getBoundingClientRect();const buttons=[...dock.querySelectorAll(".loom-setup-nav button")];return {labels:buttons.map(b=>b.textContent.trim()),tops:buttons.map(b=>Math.round(b.getBoundingClientRect().top)),heights:buttons.map(b=>b.getBoundingClientRect().height),bottom:bounds.bottom,viewport:innerHeight,width:document.documentElement.scrollWidth};})()');
 const assertRow=async(labels)=>{const row=await dockRow();assert.deepEqual(row.labels,labels);assert.equal(new Set(row.tops).size,1);assert.ok(row.heights.every(x=>x>=44));assert.ok(row.viewport-row.bottom>=0&&row.viewport-row.bottom<35,JSON.stringify(row));assert.ok(row.width<=320);};
 await send('Page.enable');await send('Runtime.enable');
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
  const ops=[];let granted=false,current=null,envelope;
  window.testActions=ops;
  window.LoomAndroid={
   permission:()=>granted?'allowed':'request',
   requestReminderPermission:()=>{ops.push({op:'notificationPrompt'});granted=true;dispatchEvent(new CustomEvent('loom:reminder-permission',{detail:'result'}));},
   requestConfiguredAi:(id,_credential,kind,mode,topic)=>{
    ops.push({op:mode==='access'?'sharedAccessCheck':'unexpectedAi',kind,topic});
    queueMicrotask(()=>window.loomAiPreviewResult(id,200,JSON.stringify({available:mode==='access'})));
    return true;
   },
   schedule:()=>{ops.push({op:'unexpectedSchedule'});return 'ok';}
  };
  const bridge=new EventTarget();
  bridge.postMessage=raw=>{
   const req=JSON.parse(raw);ops.push(req);
   const account={project:'loom-test-project',...(current||{})};
   let value;
   if(req.op==='status')value=account;
   if(req.op==='signIn'){current={uid:'synthetic-uid',email:'sample@example.test'};value={...account,...current};}
   if(req.op==='read')value=envelope;
   if(req.op==='aiToken')value={token:'synthetic.firebase.token'};
   if(req.op==='write'){envelope={...req.envelope,updatedAt:Date.now()};value=true;}
   queueMicrotask(()=>bridge.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({id:req.id,ok:true,value})})));
  };
  window.LoomBackupNative=bridge;
 })();`});
 await send('Emulation.setDeviceMetricsOverride',{width:360,height:710,deviceScaleFactor:2,mobile:true});
 await send('Page.navigate',{url:app});await page('Welcome');
 assert.equal(await run('import(new URL(document.querySelector("script[src*=main]").src.replace("main.js","loom-casual-client.js")).href).then(x=>x.topicFollowupsEnabled())'),false);
 for(let i=0;i<3;i++)await button('Next');
 assert.ok(await run('!document.querySelector(".loom-welcome-optional")'));
 await button('Next');await visible('.loom-welcome-optional[data-optional=backup]');
 assert.deepEqual(await run('window.testActions'),[]);
 assert.ok(await run('document.querySelector(".loom-optional-action").getBoundingClientRect().bottom<=document.querySelector(".loom-welcome-dock").getBoundingClientRect().top'));
 await shot('loom-walkthrough-optional-setup');
 await button('Set up Google backup');
 await until(()=>run('[...document.querySelectorAll("#sheet button")].some(b=>b.textContent==="Continue with Google")'),'Google sign-in is offered after a user tap');
 assert.deepEqual(await run('window.testActions.map(x=>x.op)'),['status']);
 await button('Continue with Google');
 await until(()=>run('[...document.querySelectorAll("#sheet button")].some(b=>b.textContent==="Make an encrypted backup")'),'Backup creation is offered after sign-in');
 assert.deepEqual(await run('window.testActions.map(x=>x.op)'),['status','signIn','read']);
 await button('Make an encrypted backup');
 await run('(()=>{const f=document.querySelector("#sheet form");for(const i of f.querySelectorAll("input"))i.value="sample coral folded pebble";f.requestSubmit();return true})()');
 await until(()=>run('window.testActions.some(x=>x.op==="write")'),'Only an explicit save uploads ciphertext');
 const upload=await run('window.testActions.find(x=>x.op==="write")');
 assert.ok(upload.envelope.ciphertext);
 assert.doesNotMatch(JSON.stringify(upload),/sample coral|sample@example/);
 await until(()=>run('document.querySelector("#sheet").textContent.includes("Encrypted backup saved.")'),'Backup completes');
 assert.ok(await run('![...document.querySelectorAll("#sheet button")].some(b=>/Delete cloud backup|Replace cloud backup/.test(b.textContent))'));
 await click('#sheet .close');assert.ok(await run('!document.querySelector("#sheet").open'));
 assert.ok(await run('document.querySelector("#main").dataset.page==="Welcome"'));
 await button('Next');await visible('.loom-welcome-optional[data-optional=ai]');
 assert.equal(await run('import(new URL(document.querySelector("script[src*=main]").src.replace("main.js","loom-casual-client.js")).href).then(x=>x.topicFollowupsEnabled())'),false);
 const colors=await run('(()=>{const s=getComputedStyle(document.querySelector("[data-optional-skip]"));return [s.color,s.backgroundColor]})()');
 const lum=color=>color.match(/[\d.]+/g).slice(0,3).map(Number).map(n=>n/255).reduce((v,n,i)=>v+[.2126,.7152,.0722][i]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4),0);
 const [low,high]=colors.map(lum).sort((a,b)=>a-b);
 assert.ok((high+.05)/(low+.05)>=4.5,JSON.stringify(colors));
 await shot('loom-walkthrough-guided-ai');
 await button('Set up AI follow-ups');
 assert.ok(await run('document.querySelector("#sheet").textContent.includes("Loom works without AI")'));
 await shot('loom-walkthrough-ai-connection');
 await button('Use an approved Google account');
 await until(()=>run('[...document.querySelectorAll("#sheet button")].some(b=>b.textContent==="Continue with Google")'),'Explicit Google option opens');
 await button('Continue with Google');
 try{await until(()=>run('!document.querySelector("#sheet").open'),'Approved connection completes');}
 catch(error){console.error(await run('({status:document.querySelector("#sheet [role=status]")?.textContent,ops:window.testActions.map(x=>x.op)})'));throw error;}
 assert.equal(await run('window.testActions.filter(x=>x.op==="sharedAccessCheck").length'),1);
 assert.equal(await run('import(new URL(document.querySelector("script[src*=main]").src.replace("main.js","loom-casual-client.js")).href).then(x=>x.topicFollowupsEnabled())'),true);
 assert.ok(await run('!window.testActions.some(x=>x.op==="unexpectedAi")'));
 await button('Next');await visible('.loom-welcome-optional[data-optional=notifications]');
 await button('Set up notifications');
 assert.ok(await run('!window.testActions.some(x=>x.op==="notificationPrompt")'));
 await button('Allow notifications');
 await until(()=>run('document.querySelector("#sheet").textContent.includes("No reminder has been scheduled")'),'Permission status updates');
 assert.ok(await run('!window.testActions.some(x=>x.op==="unexpectedSchedule")'));
 await click('#sheet .close');

 await button('Next');await visible('.loom-welcome-orbit');
 assert.deepEqual(errors,[]);
 console.log('Walkthrough preferences: explicit AI opt-in, notification permission without scheduling, Google sign-in without upload, then explicit encrypted save and return to the same step.');
}finally{cdp?.close();chrome.kill();server.kill();}
