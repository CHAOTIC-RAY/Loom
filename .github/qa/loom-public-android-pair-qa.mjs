import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {writeFileSync,rmSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const imp=n=>import(pathToFileURL(path.resolve('app',n+'.js')).href);
const {newShare,getCode,encryptUpdate,decryptUpdate}=await imp('partner-crypto');
const {datesAccess,encryptSharedMarkers,decryptPartnerEnergy}=await imp('loom-partner-dates-client');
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
 await tap(/^Next$/i,'Next');
 await tap(/continue as a partner/i,'Continue as a partner');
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
 await tap(/paste your partner.s code|^partner code$/i,'Partner code field');
 try { shell('input','text',getCode(pair)); } catch { throw Error('Could not enter the synthetic join code.'); }
 if(/mInputShown=true|mIsInputViewShown=true/.test(shell('dumpsys','input_method')))shell('input','keyevent','4');
 await tap(/verify partner code/i,'Verify partner code');
 await awaitVisible(/get to know your cycle/i,'Next tour step after native partner verification',42);
 console.log('PASS: Actual release accepted synthetic partner code via native Android verification.');
 for(let i=0;i<15;i++){
  const nodes=view();
  const home=find(nodes,/your partner logged a period/i);
  if(home)break;
  const name=find(nodes,/first name/i);
  if(name){
    click(name);shell('input','text','SyntheticQA');if(/mInputShown=true|mIsInputViewShown=true/.test(shell('dumpsys','input_method')))shell('input','keyevent','4');
    await tap(/open partner mode/i,'Open Partner mode',12);break;
  }
  const btn=find(nodes,/^Skip for now$|^Next$|^Continue to setup$/i);
  if(!btn)throw Error('Tour stalled after native code verification');
  click(btn);await sleep(900);
 }
 await awaitVisible(/your partner logged a period/i,'Shared synthetic period',45);
 console.log('PASS: Android partner Today displayed a synthetic period from the production relay.');
 await tap(/log my energy/i,'Log my energy',18);
 await tap(/^High$/i,'High energy',18);
 await tap(/save and share/i,'Save and share',18);
 try{
  await awaitVisible(/partner sharing is unavailable right now/i,'Expected 0.1.74 energy error',12);
  console.log('REPRODUCED: The actual public Android APK rejected sharing a new energy value.');
 }catch{}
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
 rmSync(path.dirname(image),{recursive:true,force:true});
}
