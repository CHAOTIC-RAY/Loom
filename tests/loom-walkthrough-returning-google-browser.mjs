import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {blank} from '../app/model.js';
import {defaultBackupScope,selectCloudBackup} from '../app/loom-backup-scope.js';
import {getCode,newShare} from '../app/partner-crypto.js';
import {encryptCloudBackup} from '../app/loom-cloud-backup.js';

const account={project:'loom-test-project',uid:'synthetic-returning-user'};
const pass='synthetic meadow violet harbor';

const url='http://127.0.0.1:4393/';
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-returning-google-'));
const chrome=spawn(process.env.CHROME||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/chromium'),['--headless=new',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[]),
 '--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--remote-debugging-port=39531','--user-data-dir='+prof,'about:blank'],{stdio:'ignore'});
const server=spawn(process.execPath,['scripts/serve.mjs','source'],{env:{...process.env,PORT:'4393'},stdio:'ignore'});
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,name){for(let i=0;i<160;i++){try{const result=await fn();if(result)return result;}catch{}await pause(40);}throw Error(name);}
let cdp,script;
try{
 const target=await until(async()=>{const r=await fetch('http://127.0.0.1:39531/json/list');return (await r.json()).find(x=>x.type==='page');},'Browser did not start');
 cdp=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{cdp.onopen=resolve;cdp.onerror=reject;});
 let seq=0;
 const pending=new Map();
 cdp.onmessage=e=>{const message=JSON.parse(e.data),request=pending.get(message.id);if(!request)return;pending.delete(message.id);
  if(message.error)request.reject(Error(message.error.message));else request.resolve(message.result);};
 const send=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++seq,{resolve,reject});cdp.send(JSON.stringify({id:seq,method,params}));});
 const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const title=text=>until(()=>evaluate('document.querySelector("#loom-welcome-title")?.textContent==='+JSON.stringify(text)),text+' did not appear');
 const hasText=(sel,text)=>evaluate('document.querySelector('+JSON.stringify(sel)+')?.textContent.includes('+JSON.stringify(text)+')');
 const checkText=(sel,text)=>until(()=>hasText(sel,text),text+' did not appear');
 const action=(sel,text)=>evaluate('(()=>{const el=[...document.querySelectorAll('+JSON.stringify(sel+' button')+')].find(x=>x.textContent.trim()==='+JSON.stringify(text)+');if(!el||el.disabled)throw Error("Button missing or disabled");el.click();})()');
 const getOps=()=>evaluate('window.backupOps');
 // Exercise the web module branch without hitting real Google accounts or Firebase.
 const firebaseModules={
  'firebase-app.js':'export const initializeApp=()=>({});',
  'firebase-auth.js':`
   export const inMemoryPersistence={}, browserPopupRedirectResolver={};
   export const initializeAuth=()=>{window.backupOps.push('status');return {currentUser:null};};
   export class GoogleAuthProvider{setCustomParameters(){}}
   export const signInWithPopup=async (auth)=>{window.backupOps.push('signIn');auth.currentUser={uid:'synthetic-returning-user',email:'test@example.test'};};
   export const signOut=async auth=>{window.backupOps.push('signOut');auth.currentUser=null;};
  `,
  'firebase-firestore.js':`
   export const memoryLocalCache=()=>({});
   export const initializeFirestore=()=>({});
   export const doc=()=>({});
   export const getDocFromServer=async()=>{window.backupOps.push('read');return {exists:()=>false};};
  `
 };
 cdp.addEventListener('message',async event=>{
  const message=JSON.parse(event.data);
  if(message.method!=='Fetch.requestPaused')return;
  const {requestId,request}=message.params;
  const name=new URL(request.url).pathname.split('/').at(-1);
  if(!firebaseModules[name]){await send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});return;}
  await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[
   {name:'Content-Type',value:'application/javascript'},{name:'Access-Control-Allow-Origin',value:'*'}
  ],body:Buffer.from(firebaseModules[name]).toString('base64')});
 });
 const enter=async ({signed=false,backup=null,readerBackup=null,unavailable=false,web=false,unsupported=false}={})=>{
  await send('Page.navigate',{url:'about:blank'});
  if(script)await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:script});
  await send('Storage.clearDataForOrigin',{origin:new URL(url).origin,storageTypes:'all'});
  const source='('+String(({signed,backup,readerBackup,unavailable,web,unsupported,account})=>{
   let uid=signed?account.uid:null;
   window.backupOps=[];
   window.fixtureJournalBackup=backup;
   if(web)return;
   window.LoomAndroid={};
   if(unsupported)return;
   const bridge=new EventTarget();
   bridge.postMessage=raw=>{
    const {op,id,role}=JSON.parse(raw);
    window.backupOps.push(op);
    let value;
    if(op==='status'||op==='signIn'||op==='signOut'){
     if(op==='signIn')uid=account.uid;
     if(op==='signOut')uid=null;
     value={project:account.project,uid,email:uid?'test@example.test':null};
    }else if(op==='read'){
     if(unavailable){queueMicrotask(()=>bridge.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({id,ok:false,code:'unavailable'})})));return;}
     value=role==='reader'?readerBackup:role?null:window.fixtureJournalBackup;
    }
    else throw Error('Unexpected operation: '+op);
    queueMicrotask(()=>bridge.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({id,ok:true,value})})));
   };
   window.LoomBackupNative=bridge;
  })+')('+JSON.stringify({signed,backup,readerBackup,unavailable,web,unsupported,account})+')';
  ({identifier:script}=await send('Page.addScriptToEvaluateOnNewDocument',{source}));
  await send('Page.navigate',{url});
  await title('Welcome to Loom');assert.equal(await hasText('#main','Continue with Google'),false);
  await action('#main','Next');await title('Use Loom together');
  assert.equal(await evaluate('document.querySelectorAll("[data-partner-path]").length'),2);
  assert.deepEqual(await getOps(),[],'No backup reads or sign-in on tour entry');
  assert.equal(await evaluate('document.documentElement.scrollWidth'),320);
  if(unsupported){assert.equal(await hasText('#main','Continue with Google'),false);return;}
  await action('#main','Continue with Google');
  await checkText('#sheet-title','Find your Loom backup');
 };
 await send('Page.enable');
 await send('Fetch.enable',{patterns:[{urlPattern:'https://www.gstatic.com/firebasejs/*'}]});
 await send('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:1,mobile:true});
 await until(async()=> (await fetch(url+'manifest.webmanifest')).ok,'Local preview server did not start');

 await enter();
 await checkText('#sheet','Continue with Google');
 await until(async()=> (await getOps()).includes('status'),'Backup did not prepare');
 assert.equal((await getOps()).includes('signIn'),false);
 await action('#sheet','Continue with Google');
 await checkText('#sheet','No encrypted journal backup');
 assert.deepEqual(await getOps(),['status','signIn','read']);
 await action('#sheet','Use a different Google account');
 await checkText('#sheet','No encrypted journal backup');
 assert.deepEqual(await getOps(),['status','signIn','read','signIn','read']);
 for(const copy of ['Make an encrypted backup','Replace cloud backup','Delete cloud backup'])assert.equal(await hasText('#sheet',copy),false);
 assert.equal(await hasText('#sheet','Signed in with Google.'),false);
 await action('#sheet','Continue setup without Google');
 await title('Use Loom together');
 assert.equal(await evaluate('document.querySelector("#sheet").open'),false);
 await action('#main','Continue for myself');
 await title('Get to know your cycle');

 const journal=blank();
 journal.settings.memory={name:'Sample Return',notes:'',topics:[]};
 journal.entries['2026-12-12']={mood:'Tender'};
 const backup=await encryptCloudBackup(journal,pass,account);
 // The PC may have opened the restore sheet before the encrypted Android write.
 await enter({signed:true});
 await checkText('#sheet','No encrypted journal backup');
 await evaluate('window.fixtureJournalBackup='+JSON.stringify(backup));
 assert.equal(await hasText('#sheet','Check again'),false);
 await action('#sheet','Back to setup');
 await action('#main','Continue with Google');
 await checkText('#sheet','Your backup passphrase');
 assert.deepEqual(await getOps(),['status','read','read']);
 assert.equal(await evaluate('import("/storage.js").then(async s=>Object.keys((await s.read()).entries).length)'),0);

 // A separate reader-only cloud backup must be discoverable, but does not restore a journal.
 const readerBackup=await encryptCloudBackup({version:1,role:'reader',code:getCode(newShare())},pass,{...account,role:'reader'});
 await enter({signed:true,readerBackup});
 await checkText('#sheet','No encrypted journal backup');
 await action('#sheet','Look for a partner connection backup');
 await action('#sheet','Ember · I received a code');
 await checkText('#sheet','Open backup to restore');
 await action('#sheet','Open backup to restore');
 await evaluate('(()=>{const input=document.querySelector("#sheet input[type=password]");input.value='+JSON.stringify(pass)+';input.form.requestSubmit()})()');
 await checkText('#sheet','This backup contains only a partner connection.');
 assert.equal(await evaluate('localStorage.getItem("loom-partner-reader-v1")'),null);
 assert.equal(await evaluate('import("/storage.js").then(async s=>Object.keys((await s.read()).entries).length)'),0);
 await enter({signed:true,backup});
 await checkText('#sheet','Your backup passphrase');
 assert.deepEqual(await getOps(),['status','read']);
 await evaluate('(()=>{const input=document.querySelector("#sheet input[type=password]");input.value='+JSON.stringify(pass)+';input.form.requestSubmit()})()');
 await checkText('#sheet','Replace this device’s journal');
 await title('Use Loom together');
 assert.equal(await evaluate('import("/storage.js").then(async s=>({pending:await s.hasPendingWelcomeTour(),entries:Object.keys((await s.read()).entries).length}))').then(x=>x.pending&&x.entries===0),true,'Review cannot alter the journal');
 assert.equal(await hasText('#sheet','Save current journal first'),false);
 await action('#sheet','Replace this device’s journal');
 await until(()=>evaluate('document.querySelector("#main")?.dataset.page==="Today"'),'Restore did not open Today');
 assert.equal(await evaluate('import("/storage.js").then(async s=>(await s.read()).entries["2026-12-12"].mood)'),'Tender');
 assert.deepEqual(await getOps(),['status','read','read']);

 const scopedBackup=await encryptCloudBackup(selectCloudBackup(journal,defaultBackupScope),pass,account);
 await enter({backup:scopedBackup});
 await checkText('#sheet','Continue with Google');
 await action('#sheet','Continue with Google');
 await checkText('#sheet','Your backup passphrase');
 await evaluate('(()=>{const input=document.querySelector("#sheet input[type=password]");input.value='+JSON.stringify(pass)+';input.form.requestSubmit()})()');
 await checkText('#sheet','Included in this backup: Mood, Cycle');
 await action('#sheet','Restore selected data');
 await until(()=>evaluate('document.querySelector("#main")?.dataset.page==="Today"'),'Selective restore did not skip onboarding');
 assert.equal(await evaluate('import("/storage.js").then(async s=>(await s.read()).settings.profile)'),null);
 await evaluate('window.fixtureBeforeReload=true');
 await send('Page.reload');
 await until(()=>evaluate('!window.fixtureBeforeReload&&document.querySelector("#main")?.dataset.page==="Today"'),'Selective restore reopened onboarding after reload');
 assert.equal(await evaluate('import("/storage.js").then(async s=>(await s.read()).entries["2026-12-12"].mood)'),'Tender');

 await enter({unavailable:true});
 await checkText('#sheet','Continue with Google');
 await action('#sheet','Continue with Google');
 await checkText('#sheet','Cloud backup is offline or temporarily unavailable');
 await action('#sheet','Back to setup');
 await title('Use Loom together');
 assert.deepEqual(await getOps(),['status','signIn','read']);

 await enter({unsupported:true});
 await action('#main','Continue for myself');
 await title('Get to know your cycle');
 assert.deepEqual(await getOps(),[]);

 await enter({web:true});
 await until(async()=> (await getOps()).includes('status'),'Web Firebase did not prepare');
 assert.equal((await getOps()).includes('signIn'),false);
 await action('#sheet','Continue with Google');
 await checkText('#sheet','No encrypted journal backup');
 assert.deepEqual(await getOps(),['status','signIn','read']);
 await action('#sheet','Back to setup');
 await title('Use Loom together');
 if(process.env.LOOM_RETURNING_PREVIEW){
  const shot=await send('Page.captureScreenshot',{format:'png'});
  await writeFile(process.env.LOOM_RETURNING_PREVIEW,Buffer.from(shot.data,'base64'));
 }
 console.log('Chrome passed: Returning Google CTA, web, unsigned and signed-in native bridge fixtures, no backup, unavailable backup, confirmed restore, and no writes before approval.');
}finally{cdp?.close();chrome.kill();server.kill();}
