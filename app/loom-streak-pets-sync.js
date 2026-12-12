import {dateKey} from './model.js';
import {pairDays} from './loom-streak-pets-model.js';
import {datesAccess} from './loom-partner-dates-client.js';

const encoder=new TextEncoder(), decoder=new TextDecoder();
const enc=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const dec=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const context=(slot,role)=>encoder.encode('loom-streak-pets-v1:'+slot+':'+role);
async function key(pair,usage){
 const root=await crypto.subtle.importKey('raw',dec(pair.key),'HKDF',false,['deriveKey']);
 return await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:encoder.encode(pair.slot),info:encoder.encode('loom-streak-pets-check-ins-v1')},root,{name:'AES-GCM',length:256},false,[usage]);
}
export async function encryptPetDays(pair,role,days,today=dateKey()){
 const iv=crypto.getRandomValues(new Uint8Array(12)),value=encoder.encode(JSON.stringify(pairDays(days,today)));
 return {iv:enc(iv),ciphertext:enc(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(pair.slot,role)},await key(pair,'encrypt'),value))};
}
export async function decryptPetDays(pair,role,blob,today=dateKey()){
 if(!blob)return [];
 if(typeof blob.iv!=='string'||!/^[A-Za-z0-9_-]{16}$/.test(blob.iv)||typeof blob.ciphertext!=='string'||!/^[A-Za-z0-9_-]{24,6100}$/.test(blob.ciphertext))throw Error('Invalid shared check-ins.');
 const result=decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(blob.iv),additionalData:context(pair.slot,role)},await key(pair,'decrypt'),dec(blob.ciphertext)));
 const parsed=JSON.parse(result);if(!Array.isArray(parsed)||parsed.length>400)throw Error('Invalid shared check-ins.');
 return pairDays(parsed,today);
}
const prefKey=(role,slot)=>'loom-streak-pets-share:v1:'+role+':'+slot;
export function petShareDate(role,slot,storage=globalThis.localStorage){
 try{const d=storage.getItem(prefKey(role,slot));return /^\d{4}-\d{2}-\d{2}$/.test(d)?d:null}catch{return null}
}
export function enablePetShare(role,slot,value,storage=globalThis.localStorage){
 try{if(value)storage.setItem(prefKey(role,slot),typeof value==='string'?value:dateKey());else storage.removeItem(prefKey(role,slot));return true}catch{return false}
}
const queues=new Map();
function serialized(scope,job){
 const queued=(queues.get(scope)||Promise.resolve()).catch(()=>{}).then(job);
 queues.set(scope,queued);
 void queued.finally(()=>{if(queues.get(scope)===queued)queues.delete(scope)}).catch(()=>{});
 return queued;
}
export function createPetSync({role,getPair,exchange,consent=petShareDate,setConsent=enablePetShare,now=dateKey}){
 if(!['owner','partner'].includes(role))return null;
 const initial=getPair();if(!initial)return null;
 const {slot}=initial,scope=role+':'+slot,other=role==='owner'?'partner':'owner';
 const stillLinked=()=>{const p=getPair();return p?.slot===slot&&p.key===initial.key&&p.owner===initial.owner};
 const isEnabled=()=>Boolean(consent(role,slot));
 async function pair(){if(!stillLinked())throw Error('Your partner link changed.');return {...initial,access:await datesAccess(initial)}}
 async function sync(days){
  return serialized(scope,async()=>{
   const enabled=consent(role,slot);
   if(!enabled)return {own:[],partner:[]};
   const p=await pair(),today=now();
   let response;
   try{response=await exchange('pets-read',p)}catch(error){
    if(role!=='owner'||error?.code!=='not-ready')throw error;
    if(!stillLinked()||!isEnabled())return {own:[],partner:[]};
    await exchange('dates-init',p,{ciphertext:p.access});
    response=await exchange('pets-read',p);
   }
   if(!stillLinked()||!isEnabled())return {own:[],partner:[]};
   const old=await decryptPetDays(p,role,response.mine,today);
   const own=pairDays([...old,...pairDays(days,today).filter(day=>day>=enabled)],today);
   if(own.join()!==old.join()||!response.mine){
    const blob=await encryptPetDays(p,role,own,today);
    if(!stillLinked()||!isEnabled())return {own:[],partner:[]};
    response=await exchange('pets-write',p,blob);
   }
   if(!stillLinked()||!isEnabled())return {own:[],partner:[]};
   return {own,partner:await decryptPetDays(p,other,response.theirs,today)};
  });
 }
 return {scope,role,enabled:isEnabled,
  setEnabled:()=>stillLinked()&&setConsent(role,slot,true),
  sync,
  async clear(){
   const enabled=consent(role,slot);
   if(!setConsent(role,slot,false))throw Error('Could not update this device.');
   try{await serialized(scope,async()=>exchange('pets-clear',await pair()))}catch(error){
    if(error?.code==='expired')return;
    if(stillLinked()&&enabled)setConsent(role,slot,enabled);
    throw error;
   }
  }};
}
