import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {writeFileSync,rmSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const imp=n=>import(pathToFileURL(path.resolve('app',n+'.js')).href);
const {newShare,getCode,encryptUpdate,decryptUpdate}=await imp('partner-crypto');
const {datesAccess,encryptSharedMarkers,encryptPartnerEnergy,decryptPartnerEnergy}=await imp('loom-partner-dates-client');
const {dailyCouplesQuestion,sealQuizAnswer}=await imp('loom-daily-couples-quiz');
const serial='emulator-'+(process.env.EMULATOR_PORT??'5554');
const adb=(...args)=>execFileSync('adb',['-s',serial,...args],{timeout:15000,stdio:['ignore','pipe','ignore']});
const shell=(...args)=>adb('shell',...args).toString().trim();
const sleep=x=>new Promise(r=>setTimeout(r,x));
const image=path.join(mkdtempSync(path.join(tmpdir(),'loom-pair-qa-')),'window.png');
function view(){
 const result=[];
 try {
  shell('uiautomator','dump','/sdcard/loom-qa.xml');
  const xml=shell('cat','/sdcard/loom-qa.xml');
  for(const n of xml.matchAll(/<node\s+([^>]+)>/g)){
    const prop=k=>new RegExp(k+'="([^"]*)"').exec(n[1])?.[1]??'';
    const b=prop('bounds').match(/\d+/g)?.map(Number);
    for(const t of [prop('text'),prop('content-desc')])if(t&&b)result.push([t,(b[0]+b[2])>>1,(b[1]+b[3])>>1]);
  }
 } catch{}
 if(result.some(([t])=>/Quick tour|Welcome|partner|Insight|Skip for now|First name/i.test(t)))return result;
 try {
  writeFileSync(image,adb('exec-out','screencap','-p'));
  const raw=execFileSync('tesseract',[image,'stdout','tsv'],{timeout:8000,stdio:['ignore','pipe','ignore']}).toString();
  const groups=new Map();
  for(const line of raw.split('\n').slice(1)){
   const row=line.split('\t');
   if(row.length<12||row[0]!=='5'||!row[11].trim())continue;
   const key=row.slice(1,5).join(':'),words=groups.get(key)??[];
   words.push([row[11],Number(row[6]),Number(row[7]),Number(row[8]),Number(row[9])]);groups.set(key,words);
  }
  for(const words of groups.values()){
   for(let i=0;i<words.length;i++)for(let j=i+1;j<=words.length&&j<=i+9;j++){
    const group=words.slice(i,j), first=group[0],last=group.at(-1);
    result.push([group.map(x=>x[0]).join(' '),(first[1]+last[1]+last[3])>>1,first[2]+(first[4]>>1)]);
   }
  }
 }catch{}
 return result;
}
function find(v,re){return v.find(x=>re.test(x[0]));}
function click(x){shell('input','tap',String(x[1]),String(x[2]));}
async function awaitVisible(re,label,seconds=32){
 const until=Date.now()+seconds*1000;
 while(Date.now()<until){const h=find(view(),re);if(h)return h;await sleep(800);}
 throw Error(label+' was not visible');
}
async function tap(re,label,seconds){click(await awaitVisible(re,label,seconds));await sleep(750);}
let ws=null,seq=0;
const pending=new Map();
async function connectWebView(){
 if(ws)ws.close();
 const pid=shell('pidof','com.chaosstudio.loom').split(/\s+/)[0];
 assert.match(pid,/^\d+$/);
 adb('forward','tcp:9227','localabstract:webview_devtools_remote_'+pid);
 const end=Date.now()+15000;
 while(Date.now()<end){
  let views;try{views=await (await fetch('http://127.0.0.1:9227/json/list',{signal:AbortSignal.timeout(3000)})).json()}catch{}
  const page=views?.find(p=>p.url?.startsWith('https://loom.local/')&&p.webSocketDebuggerUrl);
  if(page){
   const url=new URL(page.webSocketDebuggerUrl);
   url.hostname='127.0.0.1';url.port='9227';
   ws=new WebSocket(url);
   await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('WebView DevTools could not open')),5000);ws.addEventListener('open',()=>{clearTimeout(t);ok()},{once:true});ws.addEventListener('error',()=>{clearTimeout(t);no(Error('WebView DevTools connection failed'))},{once:true});});
   ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(!m.id||!pending.has(m.id))return;const {resolve,reject,t}=pending.get(m.id);clearTimeout(t);pending.delete(m.id);if(m.error)reject(Error('WebView diagnostic command failed'));else resolve(m.result)});
   return;
  }
  await sleep(500);
 }
 throw Error('No Loom-local page published to the isolated WebView debugger');
}
function command(method,params={}){
 return new Promise((resolve,reject)=>{
  const id=++seq,t=setTimeout(()=>{pending.delete(id);reject(Error('Android WebView diagnostic timed out'));},5000);
  pending.set(id,{resolve,reject,t});ws.send(JSON.stringify({id,method,params}));
 });
}
async function render(js){
 const m=await command('Runtime.evaluate',{awaitPromise:true,expression:'(async()=>{if(location.origin!=="https://loom.local")throw Error();'+js+'})()',returnByValue:true});
 if(m.exceptionDetails)throw Error('A Loom WebView UI action threw');
 return m.result.value;
}
async function awaitDom(re,label,seconds=35){
 const end=Date.now()+seconds*1000;
 while(Date.now()<end){
  try{if(await render('return '+re+'.test(document.body.innerText)'))return;}catch{}
  await sleep(450);
 }
 throw Error(label+' was not visible in Android WebView');
}
async function selectButton(re,label,seconds=20){
 const end=Date.now()+seconds*1000;
 while(Date.now()<end){
  const found=await render('const b=[...document.querySelectorAll("button")].find(n=>!n.disabled&&n.getClientRects().length&&'+re+'.test(n.innerText.trim())); if(!b)return false;b.click();return true;');
  if(found){await sleep(350);return;}
  await sleep(450);
 }
 throw Error(label+' was not actionable in Android WebView');
}
async function fillDom(selector,value){
 const ok=await render('const n=document.querySelector('+JSON.stringify(selector)+');if(!n||!n.getClientRects().length)return false;n.focus();n.value='+JSON.stringify(value)+';n.dispatchEvent(new Event("input",{bubbles:true}));return true;');
 if(!ok)throw Error('Expected input not found in Android WebView');
}
const pair=newShare(),access=await datesAccess(pair);
const day=shell('date','+%F');
const endpoint='https://loom.chaoticstudio.workers.dev/api/partner-share';
async function relay(action,owner='',extra={}){
 const rsp=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://loom.chaoticstudio.workers.dev'},body:JSON.stringify({action,slot:pair.slot,...(owner?{owner}:{}),...extra}),signal:AbortSignal.timeout(12000)});
 const status=rsp.status;
 return {status,json:rsp.ok?await rsp.json():null};
}
let published=false;
try{
 await awaitVisible(/Welcome to Loom|Quick tour/i,'Loom first-launch tour',50);
 console.log('PASS: Freshly installed released Android APK rendered the Loom tour.');
 await connectWebView();
 assert.equal(await render('return typeof window.LoomAndroid?.requestPartnerShare==="function"'),true,'real native partner bridge');
 await selectButton(/^Next$/i,'Next');
 await selectButton(/continue as a partner/i,'Continue as a partner');
 const snapshot={v:2,day,cycleDay:2,stage:'period-recorded',energy:'Low'};
 const enc=await encryptUpdate(pair,snapshot);
 assert.equal((await relay('publish',pair.owner,{protocol:2,...enc})).status,200,'prepare synthetic pair');
 published=true;
 const read=await relay('read');
 assert.equal(read.status,200);
 assert.deepEqual(await decryptUpdate(pair,read.json.snapshot),snapshot);
 assert.equal((await relay('dates-init',pair.owner,{ciphertext:access})).status,200);
 const marks=await encryptSharedMarkers(pair,[[day,['period','sex']]]);
 assert.equal((await relay('dates-markers-set',pair.owner,marks)).status,200);
 await fillDom('input.partner-code',getCode(pair));
 await selectButton(/verify partner code/i,'Verify partner code');
 await awaitDom(/get to know your cycle/i,'Next tour step after native partner verification',42);
 console.log('PASS: Actual release verified a synthetic partner code via the native Android bridge.');
 for(let i=0;i<15;i++){
  const status=await render('if(/your partner logged a period/i.test(document.body.innerText))return "home";if(document.querySelector("#loom-welcome-first-name"))return "name";return "tour";');
  if(status==='home')break;
  if(status==='name'){
   await fillDom('#loom-welcome-first-name','SyntheticQA');
   await selectButton(/open partner mode/i,'Open Partner mode',12);
   break;
  }
  await selectButton(/^Skip for now$|^Next$|^Continue to setup$/i,'Tour advance',12);
 }
 await sleep(1000);
 let visible=false;
 for(let i=0;i<3&&!visible;i++){
  try{
   await connectWebView();
   await awaitDom(/your partner logged a period/i,'Shared synthetic period',9);
   visible=true;
  }catch{}
 }
 const native=async(action,owner='',iv='',ciphertext='')=>render(
  'const {exchangeNativePartner}=await import("./loom-partner-native.js");return await exchangeNativePartner(...'+JSON.stringify([action,pair.slot,owner,iv,ciphertext,false])+');'
 );
 if(visible){
  console.log('PASS: Released Android partner Today rendered the fixture period from the production relay.');
  await selectButton(/log my energy/i,'Log my energy',18);
  assert.equal(await render('const n=document.querySelector("input[name=partner-energy][value=High]");if(!n)return false;n.click();return n.checked;'),true,'select High energy');
  await selectButton(/save and share/i,'Save and share',18);
  await awaitDom(/partner sharing is unavailable right now/i,'0.1.74 energy share error',18);
  console.log('REPRODUCED: Released Android APK UI rejected the synthetic energy write.');
 } else {
  const diag=await render('return {hasLink:Boolean(localStorage.getItem("loom-partner-reader-v1")),partnerLayout:document.documentElement.hasAttribute("data-loom-partner"),titledToday:/Today/i.test(document.body.innerText),hasSetup:/Quick tour|Set up Loom/i.test(document.body.innerText),showsError:/Sharing is unavailable|expired or was turned off|Could not load/i.test(document.body.innerText)}');
  console.log('Partner UI state (booleans only): '+JSON.stringify(diag));
 }
 const androidRead=await native('read');
 assert.equal(androidRead.status,200,'native read via real APK bridge');
 assert.deepEqual(await decryptUpdate(pair,androidRead.data.snapshot),snapshot,'native response contains expected fixture');
 console.log('PASS: Released Android native bridge returned the encrypted production snapshot and it decrypted correctly.');
 const energy=await encryptPartnerEnergy(pair,day,'High');
 const androidEnergy=await native('energy-write',access,energy.iv,energy.ciphertext);
 assert.equal(androidEnergy.status,400,'released Android native energy-write fails');
 console.log('REPRODUCED: Released Android native bridge received HTTP 400 for a valid encrypted energy write.');
 const choice=Object.keys(dailyCouplesQuestion(day).options)[0];
 const answer=await sealQuizAnswer(pair,day,'partner',{choice,reason:'Synthetic QA'});
 const androidQuiz=await native('quiz-submit',access,answer.iv,day+'.'+answer.ciphertext);
 assert.equal(androidQuiz.status,400,'released Android native quiz-submit fails');
 console.log('REPRODUCED: Released Android native bridge received HTTP 400 for a valid encrypted quiz write.');
 const returned=await relay('energy-read',pair.owner);
 assert.equal(returned.status,200);
 assert.equal(await decryptPartnerEnergy(pair,returned.json.energy,day),null,'0.1.74 should not have uploaded synthetic energy');
 console.log('PASS: Production owner read confirmed no energy was added by 0.1.74.');
} finally {
 if(published){
   const ended=await relay('revoke',pair.owner);
   assert.equal(ended.status,200,'remove synthetic pairing');
   assert.equal((await relay('read')).status,404,'revocation verified');
   console.log('PASS: Synthetic pair revoked; backend read returned 404.');
 }
 if(ws)ws.close();
 try{adb('forward','--remove','tcp:9227')}catch{}
 rmSync(path.dirname(image),{recursive:true,force:true});
}
