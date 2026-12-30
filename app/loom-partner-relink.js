import {getCode,parseCode,decryptUpdate} from './partner-crypto.js';

const utf8=new TextEncoder();
const encode=bytes=>{
 let value='';
 for(const byte of new Uint8Array(bytes))value+=String.fromCharCode(byte);
 return btoa(value).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
};
const decode=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
async function cipher(pair,label,usage){
 const root=await crypto.subtle.importKey('raw',decode(pair.key),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:utf8.encode('loom-reconnect-v1:'+pair.slot),
  info:utf8.encode(label)},root,{name:'AES-GCM',length:256},false,[usage]);
}
async function seal(pair,label,value){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},await cipher(pair,label,'encrypt'),utf8.encode(value));
 return encode(iv)+'.'+encode(bytes);
}
async function open(pair,label,packet){
 const [iv,data,extra]=packet.split('.');
 if(extra!==undefined||iv.length!==16||encode(decode(data))!==data)throw Error();
 const result=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(iv)},await cipher(pair,label,'decrypt'),decode(data));
 return new TextDecoder().decode(result);
}

// Only a reader code goes in the invitation. The relay never sees this packet.
export async function createReconnection(previous,next){
 if(!parseCode(getCode(previous))||!parseCode(getCode(next))||previous.slot===next.slot)throw Error('Invalid connection.');
 return 'loom2.'+await seal(previous,'invitation',getCode(next));
}
export async function verifyReconnection(previous,raw,exchange){
 const invitation=raw.trim();
 let next;
 try{
  if(!/^loom2\.[\w-]{16}\.[\w-]{118}$/u.test(invitation))throw Error();
  next=parseCode(await open(previous,'invitation',invitation.slice(6)));
  if(!next||previous.slot===next.slot)throw Error();
 }catch{throw Error('This reconnect code does not match the previous link on this device.')}
 const response=await exchange('read',next);
 if(!response.snapshot||!await decryptUpdate(next,response.snapshot))throw Error('Ask your partner to open Loom and refresh their link.');
 return next;
}

// One local record per role. The archive is never included in outgoing relay writes.
const prefix='loom-reconnect-history-v1:';
const localPrefix='loom-offline-plans-v1:';
const role=pair=>pair.owner?'owner':'partner';
const key=pair=>prefix+role(pair);
function cached(pair,storage){
 const record=JSON.parse(storage.getItem(key(pair))||'null');
 return record?.slot===pair.slot?record:{slot:pair.slot};
}
export function clearHistory(side,storage=globalThis.localStorage){
 storage.removeItem(prefix+side);
 storage.removeItem(localPrefix+side);
}
// A disconnected copy gets independent local key material. Never retain the
// old relay credentials, or pass this record to a client or connection backup.
function localRecord(side,storage){
 try{
  const record=JSON.parse(storage.getItem(localPrefix+side));
  if(/^[\w-]{22}$/u.test(record?.slot)&&(record.journalOnly===true||/^[\w-]{43}$/u.test(record.secret)))return record;
 }catch{}
}
export function savedHistorySlot(side,storage=globalThis.localStorage){
 return localRecord(side,storage)?.slot||null;
}
export function hasSavedPlans(side,storage=globalThis.localStorage){
 return Boolean(localRecord(side,storage)?.packet);
}
export function eraseSavedPlans(side,slot,storage=globalThis.localStorage){
 if(!/^[\w-]{22}$/u.test(slot))throw Error('Invalid journal.');
 storage.setItem(localPrefix+side,JSON.stringify({slot,journalOnly:true}));
 storage.removeItem(prefix+side);
}
export async function saveDisconnectedHistory(pair,current,storage=globalThis.localStorage){
 const side=role(pair),slot=pair.slot,secret=encode(crypto.getRandomValues(new Uint8Array(32)));
 const rows=await readHistory(pair,storage,true);
 const packet=await seal({slot,key:secret},side+':local',JSON.stringify(rows));
 if(!current())throw Error('Your partner connection changed. Reopen Settings.');
 storage.setItem(localPrefix+side,JSON.stringify({slot,secret,packet}));
 storage.removeItem(prefix+side);
}
export async function disconnectedHistory(side,storage=globalThis.localStorage){
 const record=localRecord(side,storage);
 if(!record||record.journalOnly)return [];
 const rows=JSON.parse(await open({slot:record.slot,key:record.secret},side+':local',record.packet));
 return localRecord(side,storage)?.secret===record.secret?rows:[];
}
export async function rememberShared(pair,kind,rows,connected,storage){
 try{
  storage??=globalThis.localStorage;
  if(!storage||!connected())return;
  const packet=await seal(pair,role(pair)+':'+kind,JSON.stringify(rows));
  if(!connected())return;
  const record=cached(pair,storage);
  record[kind]=packet;
  storage.setItem(key(pair),JSON.stringify(record));
 }catch{/* Local storage can be unavailable or full. Never fail a successful relay write. */}
}
export async function readHistory(pair,storage=globalThis.localStorage,includeCurrent=false){
 const record=cached(pair,storage);
 const unpack=async kind=>record[kind]?JSON.parse(await open(pair,role(pair)+':'+kind,record[kind])):[];
 const archive=await unpack('archive');
 if(includeCurrent){
  const dates=await unpack('dates'),wishes=await unpack('wishes');
  const shopping=await unpack('shopping');
  if(dates.length||wishes.length||shopping.length)archive.unshift({dates,wishes,...(shopping.length?{shopping}:{})});
 }
 return archive;
}
export async function prepareHistory(previous,next,storage=globalThis.localStorage){
 if(role(previous)!==role(next))throw Error('Connection role changed.');
 const history=await readHistory(previous,storage,true);
 const archive=history.length?await seal(next,role(next)+':archive',JSON.stringify(history)):null;
 return ()=>{
  if(archive)storage.setItem(key(next),JSON.stringify({slot:next.slot,archive}));
  else storage.removeItem(key(next));
 };
}

// Carry the partner's own check-in locally. Pending writes and old shared
// values must never be replayed into a renewed connection.
export function carryPartnerCheckIn(previous,next,storage=globalThis.localStorage){
 if(previous.owner||next.owner||!parseCode(getCode(previous))||!parseCode(getCode(next))||previous.slot===next.slot)throw Error('Invalid partner change.');
 for(const prefix of ['loom-partner-private-mood:','loom-partner-energy-v1:']){
  const oldKey=prefix+previous.slot,newKey=prefix+next.slot;
  const raw=storage.getItem(oldKey);
  if(!raw||storage.getItem(newKey))continue;
  const entry=JSON.parse(raw);
  storage.setItem(newKey,prefix==='loom-partner-energy-v1:'?JSON.stringify({...entry,private:true}):raw);
  storage.removeItem(oldKey);
 }
}
