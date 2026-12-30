import {makePartnerDate,partnerDatesLimit} from './loom-partner-dates-model.js';
import {normalizeWish,wishId,wishlistLimits} from './loom-wishlist-model.js';
import {rememberShared,readHistory,disconnectedHistory,savedHistorySlot} from './loom-partner-relink.js';

// Return local copies separately from editable live data. Never feed them to
// a relay write, invitation, or Google Calendar synchronization.
export function planHistory(role,getPair,getExpired=()=>null,storage=globalThis.localStorage){
 const active=getPair(),previous=active||getExpired();
 const slot=previous?.slot||savedHistorySlot(role,storage);
 return async(kind,includeCurrent=false)=>{
  if(!slot||previous&&Boolean(previous.owner)!==(role==='owner'))return [];
  const rows=previous?await readHistory(previous,storage,!active||includeCurrent):await disconnectedHistory(role,storage);
  const current=getPair(),source=current||getExpired();
  if(current?.slot!==active?.slot||source?.key!==previous?.key||
    (source?.slot||savedHistorySlot(role,storage))!==slot)return [];
  return rows.flatMap(entry=>entry[kind]||[]);
 };
}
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
export async function material(pair,label){
 const root=await crypto.subtle.importKey('raw',dec(pair.key),'HKDF',false,['deriveBits']);
 return crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:context(pair.slot),info:encoder.encode(label)},root,256);
}
export const datesAccess=async pair=>enc(await material(pair,'relay authorization'));

// Keep wish content independent from completion so either person can check
// off a wish without gaining permission to change the other person's text.
const wishContext=(slot,id,author,kind,version)=>encoder.encode(['loom-wish-v1',slot,id,author,kind,version].join(':'));
const wishVersion=n=>Number.isSafeInteger(n)&&n>0&&n<=999999999;
export function createWishlistClient({role,getPair,exchange}){
 const initial=getPair();
 function connected(){
  const p=getPair();
  return Boolean(initial?.slot&&p?.slot===initial.slot&&p.key===initial.key&&p.owner===initial.owner&&
   (role==='owner'?p.owner:role==='partner'&&!p.owner));
 }
 function check(){
  if(!initial)throw Error('Connect with your partner in Settings to share a wishlist.');
  if(!connected())throw Error('Your partner connection changed. Reopen Wishlist.');
 }
 async function request(action,item,value){
  check();
  const id=item?.id,version=item?.version,author=item?.author;
  if(item&&(!wishId.test(id)||!['owner','partner'].includes(author)||!(wishVersion(version)||version===0&&action==='wishlist-write')))
   throw Error('Refresh the wishlist and try again.');
  if(item&&action!=='wishlist-toggle'&&author!==role)throw Error('Only the person who added this wish can change it.');
  const pair={...initial,access:await datesAccess(initial)};
  const key=await crypto.subtle.importKey('raw',await material(pair,'shared wishlist v1'),'AES-GCM',false,['encrypt','decrypt']);
  const fields={};
  if(item){
   fields.ciphertext=id+'.'+version;
   if(value!==undefined){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const kind=action==='wishlist-toggle'?'state':'content';
    const additionalData=wishContext(pair.slot,id,author,kind,version+1);
    fields.iv=enc(iv);
    fields.ciphertext+='.'+enc(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,encoder.encode(JSON.stringify(value))));
   }
  }
  check();
  let response;
  try{response=await exchange(action,pair,fields)}
  catch(error){
   if(role!=='owner'||error?.code!=='not-ready')throw error;
   check();await exchange('dates-init',pair,{ciphertext:pair.access});
   check();response=await exchange(action,pair,fields);
  }
  check();
  let rows;
  try{
   const list=response.items;
   if(!Array.isArray(list)||list.length>wishlistLimits.items||new Set(list.map(row=>row.id)).size!==list.length)throw Error();
   rows=await Promise.all(list.map(async({id,author,version,content,state})=>{
    if(!wishId.test(id)||!['owner','partner'].includes(author)||!wishVersion(version)||Math.max(content.version,state?.version??0)!==version)throw Error();
    async function open(packet,kind){
     if(!wishVersion(packet.version)||!/^[A-Za-z0-9_-]{16}$/u.test(packet.iv)||!/^[A-Za-z0-9_-]{24,14000}$/u.test(packet.ciphertext))throw Error();
     const additionalData=wishContext(pair.slot,id,author,kind,packet.version);
     const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(packet.iv),additionalData},key,dec(packet.ciphertext));
     return JSON.parse(new TextDecoder().decode(bytes));
    }
    const wish=await open(content,'content'),done=state?await open(state,'state'):false;
    if(typeof done!=='boolean'||!Number.isSafeInteger(wish.createdAt)||wish.createdAt<1||wish.createdAt>8640000000000000)throw Error();
    return {id,author,version,...normalizeWish(wish),createdAt:wish.createdAt,done};
   }));
  }catch{throw Error('Could not open the shared wishlist. Refresh it and check your connection.')}
  check();
  rows.sort((a,b)=>b.createdAt-a.createdAt||a.id.localeCompare(b.id));
  await rememberShared(pair,'wishes',rows,connected);
  check();
  return rows;
 }
 function current(item){
  if(!wishVersion(item?.version)||typeof item.done!=='boolean'||!Number.isSafeInteger(item.createdAt)||item.createdAt<=0||item.createdAt>8640000000000000)
   throw Error('Refresh the wishlist and try again.');
  return item;
 }
 return {
  connected,read:()=>request('wishlist-read'),
  add:async value=>request('wishlist-write',{id:crypto.randomUUID(),author:role,version:0},{...normalizeWish(value),createdAt:Date.now()}),
  edit:async(item,value)=>request('wishlist-write',current(item),{...normalizeWish(value),createdAt:item.createdAt}),
  toggle:async item=>request('wishlist-toggle',current(item),!item.done),
  remove:async item=>request('wishlist-remove',current(item)),
 };
}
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
 const remember=(pair,entries)=>rememberShared(pair,'dates',entries,()=>{check(pair);return true});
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
  await remember(pair,entries);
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
   check(pair);
   await remember(pair,validated(updated));
   check(pair);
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
