import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
const web=process.env.LOOM_QA_PLATFORM==='web';
const project=web?'loom-backup-9d46b':'loom-fixture';
const chrome=process.env.CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const saveDir='deliverables';await mkdir(saveDir,{recursive:true});
const prof=await mkdtemp(path.join(os.tmpdir(),'loom-ui-')), port=39263, base=process.env.LOOM_TEST_URL||'http://127.0.0.1:4173/';
const launch=()=>spawn(chrome,['--headless=new',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[]),'--disable-background-networking','--no-first-run','--disable-default-apps','--disable-sync','--mute-audio','--remote-debugging-port='+port,'--user-data-dir='+prof,'about:blank'],{stdio:'ignore'});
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
 await connect();
 if(web){
   const modules={
    'firebase-app.js':`export const initializeApp=()=>({});`,
    'firebase-auth.js':`
     export const inMemoryPersistence={},browserLocalPersistence={durable:true},browserPopupRedirectResolver={};
     const user={uid:'fixture-user',email:'trusted@example.invalid'};
     export class GoogleAuthProvider {setCustomParameters(){}}
     export function initializeAuth(app,{persistence}){
       const keep=persistence?.durable&&sessionStorage.getItem('fixture-remembered');
       if(keep)sessionStorage.setItem('fixture-resumed','1');
       return {currentUser:keep?user:null};
     }
     export async function signInWithPopup(auth){auth.currentUser=user;}
     export async function signOut(auth){auth.currentUser=null;sessionStorage.removeItem('fixture-remembered');}
     export async function setPersistence(auth,p){
       if(p?.durable)sessionStorage.setItem('fixture-remembered','1');else sessionStorage.removeItem('fixture-remembered');
     }`,
    'firebase-firestore.js':`
     export const memoryLocalCache=()=>({}),initializeFirestore=()=>({}),doc=(db,...p)=>p,serverTimestamp=()=>Date.now();
     const remote=()=>JSON.parse(sessionStorage.getItem('fixture-remote')||'null');
     const snap=()=>{const current=remote();return {exists:()=>Boolean(current),data:()=>current}};
     const guard=()=>{if(sessionStorage.getItem('fixture-offline'))throw Object.assign(Error(),{code:'unavailable'});};
     const validate=p=>{if(p.join('/')!=='loomCloudBackups/fixture-user')throw Error('unexpected backup target')};
     export async function getDocFromServer(p){guard();validate(p);return snap();}
     export async function runTransaction(db,fn){
       guard(); await fn({get:async p=>{validate(p);return snap();},set:(p,data)=>{
        validate(p);if(Object.keys(data).sort().join(',')!=='ciphertext,iv,salt,updatedAt,version')throw Error('unexpected remote fields');
        sessionStorage.setItem('fixture-remote',JSON.stringify(data));sessionStorage.setItem('fixture-writes',Number(sessionStorage.getItem('fixture-writes')||0)+1);
       }});
     }`
   };
   ws.addEventListener('message',async e=>{
    const x=JSON.parse(e.data);if(x.method!=='Fetch.requestPaused')return;
    const requestId=x.params.requestId;const name=new URL(x.params.request.url).pathname.split('/').at(-1);
    if(!modules[name])return send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
    await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/javascript'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(modules[name]).toString('base64')});
   });
   await send('Fetch.enable',{patterns:[{urlPattern:'https://www.gstatic.com/firebasejs/*'}]});
 }
 if(!web)await send('Page.addScriptToEvaluateOnNewDocument',{source:`(function mock(){
 window.LoomAndroid={};
 const bridge=new EventTarget();
 let initialized=false,current=false;
 bridge.postMessage=message=>{
   const {id,op,uid,role,expectedSalt,envelope}=JSON.parse(message);
   let value,code;
   const old=JSON.parse(sessionStorage.getItem('fixture-remote')||'null');
   const count=Number(sessionStorage.getItem('fixture-writes')||0);
   if(op==='status') {
     if(!initialized) {
       initialized=true;
       const resume=JSON.parse(message).resumeUid==='fixture-user'&&sessionStorage.getItem('fixture-remembered');
       if(resume)sessionStorage.setItem('fixture-resumed','1');
       else sessionStorage.removeItem('fixture-remembered');
       current=Boolean(resume);
     }
     if(current)sessionStorage.setItem('fixture-native-signed-in','1');
     value={project:'loom-fixture',...(current?{uid:'fixture-user',email:'trusted@example.invalid'}:{})};
   } else if(op==='signIn'){
     current=true;
     value={project:'loom-fixture',uid:'fixture-user',email:'trusted@example.invalid'};
   } else if(op==='signOut'){
     current=false;
     sessionStorage.removeItem('fixture-remembered');value={project:'loom-fixture'};
   } else if(op==='rememberAutomaticSession'&&current&&uid==='fixture-user') {
     sessionStorage.setItem('fixture-remembered','1');value={};
   } else if(op==='forgetAutomaticSession') {
     sessionStorage.removeItem('fixture-remembered');value={};
   }
   else if(!current||uid!=='fixture-user'||role) code='fixture/bad-scope';
   else if(op==='read') { if(sessionStorage.getItem('fixture-offline')) code='unavailable'; else value=old; }
   else if(op==='write'){
     if(sessionStorage.getItem('fixture-offline')) code='unavailable';
     else if ((old?.salt??null)!==expectedSalt) code='backup/conflict';
     else if(Object.keys(envelope).sort().join(',')!=='ciphertext,iv,salt,version') code='fixture/not-encrypted';
     else {
       sessionStorage.setItem('fixture-remote',JSON.stringify({...envelope,updatedAt:Date.now()}));
       sessionStorage.setItem('fixture-writes',count+1);
     }
   } else code='fixture/unexpected-op';
   queueMicrotask(()=>bridge.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({id,ok:!code,value,code})})));
 };
 window.LoomBackupNative=bridge;
})()`});
 await css(390,844);await go(base);
 const backups=()=>click('Tools','#tabs').then(()=>click('Settings','#main'));
 const count=()=>ev('Number(sessionStorage.getItem("fixture-writes")||0)');
 const edit=(mood,notes='')=>ev("import('./storage.js').then(m=>m.transact(x=>{x.entries["+str(date)+"]="+str({mood,notes})+"}))");
 const sync=()=>ev("import('./loom-cloud-backup.js').then(m=>m.automaticCloudBackup.sync()).then(()=>true)");
 const pass='saffron satin spruce kettle fixture';
 const restore=()=>ev("import('./loom-cloud-backup.js').then(m=>m.decryptCloudBackup(JSON.parse(sessionStorage.getItem('fixture-remote')),"+str(pass)+",{project:"+str(project)+",uid:'fixture-user'}))");
 await ev("import('./storage.js').then(async m=>{await m.dismissWelcomeTour();await m.transact(x=>{x.settings.profile={goals:[],context:[],pillTracking:null,completed:true}})})");
 await go(base);await wait(()=>ev('document.querySelector("#main").dataset.page==="Today"'));
 await edit('Steady');await sync();assert.equal(await count(),0);
 await backups();await click('Set up Google backup');
 await waitText('Continue with Google');await click('Continue with Google');
 await waitText('No encrypted backup is saved yet.');
 await click('Make an encrypted backup');await waitText('Automatically back up on this trusted device');
 assert.equal(await ev(`document.querySelector('[aria-label="Encrypted cloud backup"] input[name="automatic-backup"]').checked`),true);
 assert.deepEqual(await ev("Array.from(document.querySelectorAll('[name=backup-category]:checked'),x=>x.value)"),['mood','cycle']);
 await ev("document.querySelectorAll('input[type=password]').forEach(el=>el.value="+str(pass)+")");
 await click('Encrypt and save backup');await waitText('Automatic backups are on.');
 assert.equal(await count(),1);assert.equal((await restore()).journal.entries[date].mood,'Steady');
 await go(base);await wait(()=>ev('document.querySelector("#main").dataset.page==="Today"'));
 await edit('Tender');await ev('window.dispatchEvent(new Event("online"));true');
 await wait(()=>count().then(n=>n===2));assert.equal((await restore()).journal.entries[date].mood,'Tender');
 await go(base);await wait(()=>ev('document.querySelector("#main").dataset.page==="Today"'));
 await wait(()=>ev('sessionStorage.getItem("fixture-resumed")==="1"'));
 assert.deepEqual(await ev("import('./storage.js').then(m=>m.readAutomaticBackup(false)).then(({config})=>[config.key.algorithm.name,config.key.extractable])"),['PBKDF2',false]);
 await edit('Tender','excluded text only');
 await sync();assert.equal(await count(),2,'Unselected-only edits should not write another cloud snapshot');
 await ev('sessionStorage.setItem("fixture-offline","1")');
 await edit('Happy','synthetic private text');
 await sync();assert.equal(await count(),2);
 await ev('sessionStorage.removeItem("fixture-offline");window.dispatchEvent(new Event("online"));true');
 await wait(()=>count().then(n=>n===3));assert.equal((await restore()).journal.entries[date].notes,undefined);
 assert.equal(await ev('sessionStorage.getItem("fixture-remote").includes("synthetic private text")'),false);
 assert.deepEqual((await restore()).categories,['mood','cycle']);
 // When the app cannot start automatic sync offline, opening Settings still resumes
 // the trusted session and checking a failed cloud read must not advertise new setup.
 const {identifier:offlineStartup}=await send('Page.addScriptToEvaluateOnNewDocument',{source:`
 Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
 sessionStorage.setItem('fixture-offline','1');
 `});
 await go(base);await wait(()=>ev('document.querySelector("#main").dataset.page==="Today"'));
 await backups();await waitText('Signed in as trusted@example.invalid');
 assert.equal(await has('Set up Google backup'),false);
 await waitText('Check cloud backup');
 assert.equal(await count(),3);
 // Force credential expiry, then sign in while the cloud document is unavailable.
 // The local trusted account must be remembered before the failing remote read.
 await ev('sessionStorage.removeItem("fixture-remembered");sessionStorage.removeItem("fixture-resumed");true');
 await go(base);await wait(()=>ev('document.querySelector("#main").dataset.page==="Today"'));
 await backups();await waitText('You don’t need to set up a new backup.');
 assert.equal(await has('Set up Google backup'),false);
 await click('Continue with Google');
 await waitText('Cloud backup is offline or temporarily unavailable.');
 assert.equal(await ev('sessionStorage.getItem("fixture-remembered")'), '1');
 await go(base);await wait(()=>ev('document.querySelector("#main").dataset.page==="Today"'));
 await backups();await waitText('Signed in as trusted@example.invalid');
 assert.equal(await count(),3,'Checking or reconnecting offline must not write a new cloud snapshot');
 await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:offlineStartup});
 await ev('sessionStorage.setItem("fixture-offline","1")');
 await waitText('Turn off automatic backups');await click('Turn off automatic backups');
 await waitText('Automatic backups are off. The cloud copy was kept.');
 await edit('Tender','should never upload');await sync();assert.equal(await count(),3);
 assert.equal((await restore()).journal.entries[date].notes,undefined);
 await ev('sessionStorage.removeItem("fixture-offline")');
 await click('Check cloud backup');
 await waitText('Open backup to restore');
 await click('Open backup to restore');
 await ev("document.querySelector('input[type=password]').value="+str(pass));
 await click('Decrypt locally and review');
 await waitText('Included in this backup: Mood, Cycle');
 assert.equal(await has('Replace this device’s journal'),false);
 await click('Restore selected data');
 await wait(()=>ev('document.querySelector("#main").dataset.page==="Today"'));
 const restored=await ev("import('./storage.js').then(async s=>({journal:await s.read(),hasRestored:await s.hasCompletedCloudRestore()}))");
 assert.equal(restored.hasRestored,true);
 assert.deepEqual(restored.journal.entries[date],{mood:'Happy',notes:'should never upload'});
 assert.equal(await count(),3);
 console.log(web?'Web:':'Native:','PASS: trusted-device setup, offline reopen and sign-in recovery, no unintended writes, encryption, selective restore, and opt-out');
}finally{ws?.close();bin.kill()}
