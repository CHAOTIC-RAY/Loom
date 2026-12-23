import {makePartnerDate,partnerDatesLimit} from './loom-partner-dates-model.js';
const encoder=new TextEncoder();
const enc=bytes=>{
 let binary='';
 for(const byte of new Uint8Array(bytes))binary+=String.fromCharCode(byte);
 return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
};
const dec=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const context=slot=>encoder.encode('loom-partner-dates-v1:'+slot);
const idPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const partnerDatesCipherCap=60000;
async function material(pair,label){
 const root=await crypto.subtle.importKey('raw',dec(pair.key),'HKDF',false,['deriveBits']);
 return crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:context(pair.slot),info:encoder.encode(label)},root,256);
}
export const datesAccess=async pair=>enc(await material(pair,'relay authorization'));
const dataKey=async (pair,mode)=>crypto.subtle.importKey('raw',await material(pair,'calendar encryption'),'AES-GCM',false,[mode]);
function validated(entries){
 if(!Array.isArray(entries)||entries.length>partnerDatesLimit)throw Error('Could not read shared dates.');
 const seen=new Set();
 return entries.map(item=>{
  if(!idPattern.test(item?.id)||seen.has(item.id))throw Error('Could not read shared dates.');
  seen.add(item.id);
  return {...makePartnerDate(item),id:item.id};
 });
}
export async function encryptPartnerDates(pair,entries){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const bytes=encoder.encode(JSON.stringify(validated(entries)));
 const ciphertext=enc(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(pair.slot)},await dataKey(pair,'encrypt'),bytes));
 if(ciphertext.length>partnerDatesCipherCap)throw Error('The shared tracker is full.');
 return {iv:enc(iv),ciphertext};
}
export async function decryptPartnerDates(pair,blob){
 if(!/^[A-Za-z0-9_-]{16}$/.test(blob?.iv)||typeof blob?.ciphertext!=='string'||
    blob.ciphertext.length>partnerDatesCipherCap||!/^[A-Za-z0-9_-]{24,}$/.test(blob.ciphertext))throw Error('Could not read shared dates.');
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(blob.iv),additionalData:context(pair.slot)},await dataKey(pair,'decrypt'),dec(blob.ciphertext));
 return validated(JSON.parse(new TextDecoder().decode(bytes)));
}
export function createPartnerDatesClient({getPair,exchange}){
 async function activePair(){
  const pair=getPair();
  if(!pair)throw Error('Connect with your partner in Settings to share dates.');
  return {...pair,access:await datesAccess(pair)};
 }
 function check(pair){
  const current=getPair();
  if(current?.slot!==pair.slot||current?.key!==pair.key||current?.owner!==pair.owner)throw Error('Your partner connection changed. Reopen Partner dates.');
 }
 async function readPair(pair){
  check(pair);
  let r;
  try{r=await exchange('dates-read',pair)}catch(error){
   if(!pair.owner||error?.code!=='not-ready')throw error;
   check(pair);
   await exchange('dates-init',pair,{ciphertext:pair.access});
   check(pair);r=await exchange('dates-read',pair);
  }
  if(!Number.isSafeInteger(r.revision)||r.revision<0)throw Error('Could not read shared dates.');
  const entries=r.calendar?await decryptPartnerDates(pair,r.calendar):[];
  check(pair);
  return {revision:r.revision,entries};
 }
 return {
  read:async()=> (await readPair(await activePair())).entries,
  async change(edit){
   const pair=await activePair();
   const {revision,entries}=await readPair(pair);
   const updated=edit(entries);
   const blob=await encryptPartnerDates(pair,updated);
   check(pair);
   await exchange('dates-write',pair,{iv:blob.iv,ciphertext:revision+'.'+blob.ciphertext});
   return updated;
  }
 };
}

const markersKey=async (pair,mode)=>crypto.subtle.importKey('raw',await material(pair,'shared cycle and sex markers'),'AES-GCM',false,[mode]);
const energyContext=slot=>encoder.encode('loom-partner-energy-v1:'+slot);
const energyKey=async (pair,mode)=>crypto.subtle.importKey('raw',await material(pair,'partner energy encryption'),'AES-GCM',false,[mode]);
export const partnerEnergyLevels=['Low','Medium','High'];
export async function encryptPartnerEnergy(pair,day,energy){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!partnerEnergyLevels.includes(energy))throw Error('Choose a valid energy level.');
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const bytes=encoder.encode(JSON.stringify({day,energy}));
 return {iv:enc(iv),ciphertext:enc(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:energyContext(pair.slot)},await energyKey(pair,'encrypt'),bytes))};
}
export async function decryptPartnerEnergy(pair,blob,day){
 if(!blob)return null;
 if(!/^[A-Za-z0-9_-]{16}$/.test(blob.iv)||!/^[A-Za-z0-9_-]{24,640}$/.test(blob.ciphertext))throw Error('Could not open shared energy.');
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(blob.iv),additionalData:energyContext(pair.slot)},await energyKey(pair,'decrypt'),dec(blob.ciphertext));
 const result=JSON.parse(new TextDecoder().decode(bytes));
 return result?.day===day&&partnerEnergyLevels.includes(result.energy)?result.energy:null;
}
export async function encryptSharedMarkers(pair,rows){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const bytes=encoder.encode(JSON.stringify(rows));
 const ciphertext=enc(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(pair.slot)},await markersKey(pair,'encrypt'),bytes));
 if(ciphertext.length>10000)throw Error('The shared calendar is too large.');
 return {iv:enc(iv),ciphertext};
}
export async function decryptSharedMarkers(pair,blob){
 if(!/^[A-Za-z0-9_-]{16}$/.test(blob?.iv)||typeof blob?.ciphertext!=='string'||
    blob.ciphertext.length>10000||!/^[A-Za-z0-9_-]{24,}$/.test(blob.ciphertext))throw Error('Could not open shared calendar.');
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(blob.iv),additionalData:context(pair.slot)},await markersKey(pair,'decrypt'),dec(blob.ciphertext));
 return JSON.parse(new TextDecoder().decode(bytes));
}

const bookKey=async(pair,mode)=>crypto.subtle.importKey('raw',await material(pair,'daily notebook v1'),'AES-GCM',false,[mode]);
const bookContext=(pair,id,revision)=>encoder.encode('loom-daily-book-v1:'+pair.slot+':'+id+':'+revision);
export async function sealPage(pair,id,revision,page){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=enc(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bookContext(pair,id,revision)},
  await bookKey(pair,'encrypt'),encoder.encode(JSON.stringify(page))));
 if(ciphertext.length>60000)throw Error('This page is full. Remove a photo or shorten the text.');
 return {iv:enc(iv),ciphertext};
}
export async function openPage(pair,id,{revision,iv,ciphertext}){
 if(!Number.isSafeInteger(revision)||revision<1||!/^[-_a-zA-Z0-9]{16}$/.test(iv)||!/^[-_a-zA-Z0-9]{24,60000}$/.test(ciphertext))throw Error('Invalid page.');
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(iv),additionalData:bookContext(pair,id,revision)},
  await bookKey(pair,'decrypt'),dec(ciphertext));
 return JSON.parse(new TextDecoder().decode(bytes));
}
