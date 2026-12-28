import {dateKey,validDate} from './model.js';
import {encryptUpdate,getCode,newShare,parseCode} from './partner-crypto.js';
import {clearHistory,createReconnection,prepareHistory} from './loom-partner-relink.js';

export const publisherKey='loom-partner-publisher-v1';
export const expiredKey='loom-reconnect-previous-v1';
const consentKey='loom-partner-auto-consent-v2',revokeKey='loom-partner-auto-revoke-v2';
const ttl=14*864e5, retryAfter=30_000;
const energyOptions=['Low','Medium','High'];
const token=(value,n)=>typeof value==='string'&&value.length===n&&/^[A-Za-z0-9_-]+$/u.test(value);
export function partnerSnapshot(data,includeEnergy,day=dateKey()){
 if(!data||data.settings?.demo||!validDate(day))return null;
 let cycleDay=null,stage=null,energy=null;
 if(!data.settings?.discreet){
  if(data.settings?.mode!=='pill'){
   const last=(data.periods||[]).filter(p=>p?.kind==='period'&&validDate(p.start)&&validDate(p.end)&&p.start<=day)
    .sort((a,b)=>b.start.localeCompare(a.start))[0];
   if(last){
    const n=(Date.parse(day)-Date.parse(last.start))/864e5+1;
    if(n>=1&&n<=365){cycleDay=n;stage=last.end>=day?'period-recorded':'cycle-day'}
   }
  }
  const value=includeEnergy?data.entries?.[day]?.energy:null;
  if(energyOptions.includes(value))energy=value;
 }
 return {v:2,day,cycleDay,stage,energy};
}
/** Local permission and runtime deduplication only. Credentials are backed up separately. */
export function createPartnerPublisher({storage,exchange,canWork=()=>true,withLock=fn=>fn(),now=Date.now,today=dateKey}){
 let data=null, running=null, rerun=false,lastSent=null,retryAt=0, message='';
 const listeners=new Set();
 const raw=k=>{try{return storage.getItem(k)}catch{return null}};
 const json=k=>{try{return JSON.parse(raw(k))}catch{return null}};
 const put=(k,v)=>storage.setItem(k,JSON.stringify(v));
 function owner(){
  const p=json(publisherKey);
  return p&&token(p.owner,43)&&parseCode(getCode(p))?p:null;
 }
 function consent(p=owner()){
  const c=json(consentKey);
  return p&&token(p.consentId,36)&&c?.slot===p.slot&&c.id===p.consentId&&typeof c.energy==='boolean'?c:null;
 }
 function revoking(p=owner()){return p&&json(revokeKey)===p.slot}
 function expired(){
  const old=parseCode(raw(expiredKey));
  return !owner()&&old?{...old,owner:true}:null;
 }
 function status(){
  const p=owner(),c=consent(p);
  return {active:Boolean(c),energy:c?.energy===true,revoking:Boolean(revoking(p)),canReconnect:Boolean(expired()),
   invitation:p?.published?p.invitation:null,
   code:p&&(p.published||p.resumeOnly||!p.consentId)?getCode(p):null,hasOwner:Boolean(p),message};
 }
 function notify(){for(const listener of listeners)listener(status())}
 function clear(p){
  if(owner()?.slot!==p.slot)return;
  storage.removeItem(consentKey);storage.removeItem(revokeKey);storage.removeItem(publisherKey);
  lastSent=null;
 }
 function defer(error,fallback){
  retryAt=now()+retryAfter;message=error?.code==='expired'?'This code is no longer active.':fallback;notify();
 }
 async function run(){
  if(!canWork()||now()<retryAt||!data)return;
  const p=owner();if(!p)return;
  if(revoking(p)){
   try{await exchange('revoke',p);clear(p);message='Sharing is off. The partner code no longer works.';retryAt=0;notify()}
   catch(error){if(error?.code==='expired'){clear(p);message='Sharing is off. The partner code is no longer active.';notify()}
    else defer(error,'Sharing is off here. The code will be turned off when Loom reconnects.')}
   return;
  }
  const c=consent(p);if(!c||data.settings?.demo)return;
  if(!p.published&&!p.resumeOnly&&now()-p.startedAt>ttl){
   clear(p);message='The unused code expired. Turn on sharing to create a new code.';notify();return;
  }
  const snapshot=partnerSnapshot(data,c.energy,today());if(!snapshot)return;
  const fingerprint=JSON.stringify([p.slot,p.consentId,snapshot]);
  if(fingerprint===lastSent&&now()<(p.expires??p.startedAt+ttl))return;
  try{
   const encrypted=await encryptUpdate(p,snapshot);
   const latest=owner(), permission=consent(latest);
   if(!canWork()||revoking(latest)||latest?.slot!==p.slot||permission?.id!==c.id||permission.energy!==c.energy||
      JSON.stringify(snapshot)!==JSON.stringify(partnerSnapshot(data,c.energy,today())))return;
   const reply=await exchange('publish',p,{...encrypted,protocol:2,...(p.resumeOnly||p.published?{resumeOnly:true}:{})});
   const after=owner();
   if(after?.slot===p.slot&&after.consentId===p.consentId){
    const expires=Number.isSafeInteger(reply?.expires)?reply.expires:after.expires??after.startedAt+ttl;
    if(!after.published||after.expires!==expires)put(publisherKey,{...after,published:true,expires});
    lastSent=fingerprint;retryAt=0;message=revoking(after)?'Turning off this code…':'Partner view is up to date.';notify();
   }
  }catch(error){
   if(error?.code==='expired'){
    if(owner()?.consentId!==p.consentId||revoking())return;
    if(p.published||p.resumeOnly)storage.setItem(expiredKey,getCode(p));
    clear(p);retryAt=0;message='Your link expired or was turned off. Sharing has stopped.';notify()
   }
   else defer(error,'Couldn’t update partner view. Loom will try again while open and online.');
  }
 }
 function queue(value=data,force=false){
  data=value;if(force)retryAt=0;
  if(running){rerun=true;return running}
  running=Promise.resolve().then(()=>withLock(run)).catch(()=>{message='Could not update the saved sharing setting.';notify()})
   .finally(()=>{running=null;if(rerun){rerun=false;queue()}});
  return running;
 }
 function enable(value){
  if(value?.settings?.demo||!value||revoking()||expired())return;
  return activate(value,owner());
 }
 function activate(value,saved,replacement,commit){
  const p={...(saved||replacement||newShare()),consentId:crypto.randomUUID(),startedAt:now()};
  // Existing credentials can only resume, never recreate a code that expired or was revoked.
  if(saved&&!saved.consentId)p.resumeOnly=true;
  put(publisherKey,p);
  try{
   put(consentKey,{slot:p.slot,id:p.consentId,energy:false});
   commit?.();
  }catch(error){
   if(replacement)clear(p);
   throw error;
  }
  storage.removeItem(expiredKey);
  lastSent=null;message='Updating partner view…';notify();return queue(value,true);
 }
 async function reconnect(value,onReconnect){
  const previous=expired();
  if(!previous||!value||value.settings?.demo)throw Error('Check your partner connection and try again.');
  const next=newShare();
  next.invitation=await createReconnection(previous,next);
  const commit=await prepareHistory(previous,next,storage);
  if(expired()?.slot!==previous.slot||value.settings?.demo)throw Error('The previous connection has changed.');
  const publish=activate(value,null,next,commit);
  await onReconnect?.(previous,next);
  return publish;
 }
 function changeEnergy(value,enabled){
  const c=consent();if(!c||revoking()||typeof enabled!=='boolean'||value?.settings?.demo)return;
  put(consentKey,{...c,energy:enabled});lastSent=null;
  message=enabled?'Updating partner view…':'Energy sharing stopped here. Loom will refresh your partner’s view when online.';
  notify();return queue(value,true);
 }
 function disable(value,{keepLocal=false}={}){
  const p=owner();
  storage.removeItem(consentKey);lastSent=null;
  storage.removeItem(expiredKey);
  if(!keepLocal)clearHistory('owner',storage);
  if(!p){message='Sharing is off.';notify();return}
  put(revokeKey,p.slot);message='Sharing is off here. Turning off the code…';notify();
  return queue(value,true);
 }
 return {queue,enable,reconnect,expired,changeEnergy,disable,status,subscribe(listener){listeners.add(listener);listener(status());return ()=>listeners.delete(listener)}};
}
