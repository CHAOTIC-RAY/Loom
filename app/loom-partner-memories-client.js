import {clipCipherMaxChars,clipResponseLimit,packMemoryClip,unpackMemoryClip} from './loom-partner-memory-clip.js';
import {enclosureActions,enclosureReadCap,sealOpenWhenEnclosure,readOpenWhenEnclosureTheme,openOpenWhenEnclosure} from './loom-open-when-enclosure.js';
import {flattenedMemoryJPEG} from './loom-memory-jpeg.js';
import {momentKinds,sealPartnerMoment,openPartnerMoment,validateMoment} from './loom-connected-moment-model.js';
const encoder=new TextEncoder(), maximumDimension=1200;
export const partnerMemoryPhotoMaxBytes=192*1024;
const cipherMaxChars=Math.ceil((partnerMemoryPhotoMaxBytes+16)*4/3), responseLimit=cipherMaxChars+512;
const idRe=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const slotRe=/^[A-Za-z0-9_-]{22}$/u, secretRe=/^[A-Za-z0-9_-]{43}$/u, ivRe=/^[A-Za-z0-9_-]{16}$/u;
const enc=bytes=>{
 const data=new Uint8Array(bytes);
 if(typeof data.toBase64==='function')return data.toBase64({alphabet:'base64url',omitPadding:true});
 let raw='';
 for(let i=0;i<data.length;i+=8192)raw+=String.fromCharCode(...data.subarray(i,i+8192));
 return btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/u,'');
};
const dec=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const other=role=>role==='owner'?'partner':'owner';
const mode=p=>p.owner?'owner':'partner';
const pairIsValid=p=>typeof p?.slot==='string'&&slotRe.test(p.slot)&&typeof p?.key==='string'&&secretRe.test(p.key)
 &&enc(dec(p.slot))===p.slot&&enc(dec(p.key))===p.key
 &&(p.owner===undefined||typeof p.owner==='string'&&secretRe.test(p.owner)&&enc(dec(p.owner))===p.owner);
function identity(p,role,id,kind='photo'){
 if(!pairIsValid(p)||!['owner','partner'].includes(role)||typeof id!=='string'||!idRe.test(id))
  throw Error('Invalid partner photo.');
 return encoder.encode('loom-partner-memory-'+kind+'-v1:'+p.slot+':'+role+':'+id);
}
async function material(p,label){
 const raw=await crypto.subtle.importKey('raw',dec(p.key),'HKDF',false,['deriveBits']);
 return crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:encoder.encode('loom-partner-memories-v1:'+p.slot),
  info:encoder.encode(label)},raw,256);
}
const cryptoKey=async(p,role,usage,kind='photo')=>crypto.subtle.importKey('raw',await material(p,kind+' encryption '+role),'AES-GCM',false,[usage]);
const access=async p=>enc(await material(p,'photo recipient relay authorization'));
const flattenedJpeg=(bytes,opts)=>flattenedMemoryJPEG(bytes,{...opts,maxBytes:partnerMemoryPhotoMaxBytes,maxDimension:maximumDimension});
export async function encryptMemoryPhoto(p,role,id,blob){
 const aad=identity(p,role,id);
 if(!(blob instanceof Blob)||blob.type!=='image/jpeg'||blob.size>partnerMemoryPhotoMaxBytes)
  throw Error('Choose a prepared JPEG under 192 KB.');
 const plaintext=flattenedJpeg(new Uint8Array(await blob.arrayBuffer()),{stripCanvasProfile:true});
 if(!plaintext)throw Error('Export the photo from Loom’s editor first.');
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},await cryptoKey(p,role,'encrypt'),plaintext);
 return {iv:enc(iv),ciphertext:enc(encrypted)};
}
export async function decryptMemoryPhoto(p,role,id,envelope){
 const aad=identity(p,role,id);
 if(!ivRe.test(envelope?.iv)||typeof envelope?.ciphertext!=='string'||envelope.ciphertext.length>cipherMaxChars||
   envelope.ciphertext.length<27||!/^[A-Za-z0-9_-]+$/u.test(envelope.ciphertext))
  throw Error('Could not open this partner photo.');
 try{
  const bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(envelope.iv),additionalData:aad},await cryptoKey(p,role,'decrypt'),dec(envelope.ciphertext)));
  if(!flattenedJpeg(bytes))throw Error();
  return new Blob([bytes],{type:'image/jpeg'});
 }catch{throw Error('Could not open this partner photo.');}
}
async function cleanPoster(blob,{stripCanvasProfile=false}={}){
 const result=flattenedJpeg(new Uint8Array(await blob.arrayBuffer()),{stripCanvasProfile});
 if(!result)throw Error('The clip preview could not be read.');
 return result;
}
export async function encryptMemoryClip(p,role,id,item){
 const aad=identity(p,role,id,'clip');
 const bytes=await packMemoryClip(item,blob=>cleanPoster(blob,{stripCanvasProfile:true}));
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},await cryptoKey(p,role,'encrypt','clip'),bytes);
 return {iv:enc(iv),ciphertext:enc(encrypted)};
}
export async function decryptMemoryClip(p,role,id,envelope){
 const aad=identity(p,role,id,'clip');
 if(!ivRe.test(envelope?.iv)||typeof envelope?.ciphertext!=='string'||envelope.ciphertext.length<70||
   envelope.ciphertext.length>clipCipherMaxChars||!/^[A-Za-z0-9_-]+$/u.test(envelope.ciphertext))
  throw Error('Could not open this clip.');
 try{
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(envelope.iv),additionalData:aad},await cryptoKey(p,role,'decrypt','clip'),dec(envelope.ciphertext));
  return await unpackMemoryClip(bytes,cleanPoster);
 }catch{throw Error('Could not open this clip.');}
}
const errors={
 nudge_wait:'Give it a little time before sending another nudge.',
 moments_limit:'The shared moments inbox is full right now.',
 moment_missing:'This moment is no longer waiting to be delivered.',
 not_found:'This partner connection is no longer available.',
 photos_not_configured:'Ask your partner to turn on photo sharing first.',
 photos_not_enabled:'Both partners need to turn on photo sharing.',
 photo_missing:'This photo is no longer waiting to be delivered.',
 photo_too_large:'Try a smaller photo.',
 clip_too_large:'Try recording a shorter clip.',
 photos_inbox_full:'Their inbox is full. Try again after they open Loom.',
 photos_send_limit:'The photo limit for this connection was reached.',
 photo_conflict:'This photo could not be sent. Open it again from the editor.',
 rate_limited:'Loom is checking for photos too quickly. Try again in a minute.',
};
async function responseJson(response,cap){
 if(!response.body||Number(response.headers.get('Content-Length'))>cap||
   !/^application\/json(?:\s*;|$)/iu.test(response.headers.get('Content-Type')||''))throw Error();
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let count=0,text='';
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   count+=value.length;if(count>cap){await reader.cancel();throw Error();}
   text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
 }finally{reader.releaseLock();}
}
async function defaultExchange(action,pair,owner,fields={}){
 let status,data;
 try{
  if(globalThis.window?.LoomAndroid){
   const {exchangeNativePartner}=await import('./loom-partner-native.js');
   ({status,data}=await exchangeNativePartner(action,pair.slot,owner,fields.iv,fields.ciphertext,false));
  }else{
   const isClip=action.startsWith('clips-');
   const scope=isClip?{'X-Loom-Clip-Slot':pair.slot,'X-Loom-Clip-Token':owner,'X-Loom-Clip-Action':action}:{};
   const r=await fetch(isClip?'/api/partner-clips':'/api/partner-photos',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
    signal:AbortSignal.timeout(12_000),headers:{'Content-Type':'application/json',...scope},
    body:JSON.stringify(isClip?fields:{action,slot:pair.slot,owner,...fields})});
   status=r.status;data=await responseJson(r,action==='clips-read'?clipResponseLimit:action==='photos-read'?responseLimit:action===enclosureActions.read?enclosureReadCap:action==='photos-moment-read'?4608:2048);
  }
 }catch{throw Error('Could not connect to photo sharing. Check your connection and try again.');}
 if(status<200||status>=300||!data||typeof data!=='object'||Array.isArray(data)){
  const code=data?.error;
  throw Object.assign(Error(Object.hasOwn(errors,code)?errors[code]:'Photo sharing is unavailable right now.'),{code,status});
 }
 return data;
}
function asStatus(r){
 if([r?.enabled,r?.partnerEnabled,r?.ready].some(x=>typeof x!=='boolean')||r.ready!==(r.enabled&&r.partnerEnabled))
  throw Error('Could not check photo sharing.');
 return {enabled:r.enabled,partnerEnabled:r.partnerEnabled,ready:r.ready};
}
const inactive=()=>({enabled:false,partnerEnabled:false,ready:false});
export function createPartnerMemoriesClient({getPair,exchange=defaultExchange}){
 if(typeof getPair!=='function'||typeof exchange!=='function')throw TypeError('A partner connection source is required.');
 function assertCurrent(p){
  const current=getPair();
  if(current?.slot!==p.slot||current?.key!==p.key||current?.owner!==p.owner)
   throw Error('Your partner connection changed. Open Memories again.');
 }
 async function active(){
  const p=getPair();
  if(!pairIsValid(p))throw Error('Connect with your partner in Loom before sharing photos.');
  const pair={slot:p.slot,key:p.key,...(p.owner?{owner:p.owner}:{})};
  const role=mode(pair), relayToken=await (pair.owner||access(pair));
  assertCurrent(pair);
  return {pair,role,relayToken};
 }
 async function run({pair,relayToken},action,fields){
  assertCurrent(pair);
  const result=await exchange(action,pair,relayToken,fields);
  assertCurrent(pair);
  return result;
 }
 return Object.freeze({
  async status(){
   const p=await active();
   try{return asStatus(await run(p,'photos-status'))}
   catch(e){if(e.code==='photos_not_configured')return inactive();throw e;}
  },
  async enable(){
   const p=await active();
   return asStatus(p.role==='owner'?await run(p,'photos-init',{ciphertext:await access(p.pair)}):await run(p,'photos-enable'));
  },
  async disable(){
   const p=await active();
   try{return asStatus(await run(p,'photos-disable'))}
   catch(e){if(e.code==='photos_not_configured')return inactive();throw e;}
  },
  async send({id,blob}={}){
   const p=await active(), envelope=await encryptMemoryPhoto(p.pair,p.role,id,blob);
   const r=await run(p,'photos-send',{iv:envelope.iv,ciphertext:id+'.'+envelope.ciphertext});
   if(!r?.ok||!Number.isSafeInteger(r.createdAt)||r.createdAt<=0)throw Error('Loom could not confirm that the photo was sent.');
   return {id,createdAt:r.createdAt};
  },
  async sendClip({id,...item}={}){
   const p=await active(), envelope=await encryptMemoryClip(p.pair,p.role,id,item);
   const r=await run(p,'clips-send',{iv:envelope.iv,ciphertext:id+'.'+envelope.ciphertext});
   if(!r?.ok||!Number.isSafeInteger(r.createdAt)||r.createdAt<=0)throw Error('Loom could not confirm that the clip was sent.');
   return {id,createdAt:r.createdAt};
  },
  async receive({limit=4,kind='photo'}={}){
   if(!Number.isInteger(limit)||limit<1||limit>12)throw RangeError('Receive between 1 and 12 photos at a time.');
   const p=await active(), clip=kind==='clip', prefix=clip?'clips':'photos';
   let response;
   try{response=await run(p,prefix+'-list')}catch(e){if(e.code==='photos_not_configured')return [];throw e;}
   const items=response?.items;
   if(!Array.isArray(items)||items.length>12||!items.every(x=>typeof x?.id==='string'&&idRe.test(x.id)&&Number.isSafeInteger(x.createdAt)&&x.createdAt>0)||
      new Set(items.map(x=>x.id)).size!==items.length)throw Error('Could not check for new photos.');
   const received=[];
   for(const {id,createdAt} of items){
    let r;
    try{r=await run(p,prefix+'-read',{ciphertext:id})}catch(e){if(e.code==='photo_missing')continue;throw e;}
    let item;
    try{item=clip?await decryptMemoryClip(p.pair,other(p.role),id,r.envelope):{blob:await decryptMemoryPhoto(p.pair,other(p.role),id,r.envelope)}}catch{continue;}
    assertCurrent(p.pair);
    received.push({id,...item,direction:'received',createdAt,receivedAt:Date.now()});
    if(received.length===limit)break;
   }
   return received;
  },

  async sendMoment({id,kind,data}={}){
   const p=await active(),packet=await sealPartnerMoment(p.pair,p.role,id,kind,data);
   const result=await run(p,'photos-moment-send',{iv:packet.iv,ciphertext:id+'.'+kind+'.'+packet.ciphertext});
   if(result?.ok!==true||!Number.isSafeInteger(result.createdAt)||result.createdAt<=0)throw Error('Loom could not confirm that the moment was sent.');
   return {id,kind,data:validateMoment(kind,data),direction:'sent',createdAt:result.createdAt};
  },
  async receiveMoments(){
   const p=await active();let list;
   try{list=await run(p,'photos-moment-list')}catch(error){if(['photos_not_configured','invalid_request','photos_not_enabled'].includes(error?.code)||error?.status===412)return [];throw error;}
   if(!Array.isArray(list?.items)||list.items.length>15||list.items.some(x=>typeof x?.id!=='string'||!idRe.test(x.id)||
    !momentKinds.includes(x.kind)||!Number.isSafeInteger(x.createdAt)||x.createdAt<=0))throw Error('Could not check for shared moments.');
   const rows=[];
   for(const {id,kind,createdAt} of list.items.slice(0,4)){
    let record;try{record=await run(p,'photos-moment-read',{ciphertext:id})}catch(error){if(error?.status===404)continue;throw error;}
    let data;try{data=await openPartnerMoment(p.pair,p.role,id,kind,record.envelope)}catch{continue;}
    assertCurrent(p.pair);rows.push({id,kind,data,createdAt,direction:'received'});
   }
   return rows;
  },

  async prepareEnclosure(id,data){
   const p=await active();
   const envelope=await sealOpenWhenEnclosure(p.pair,p.role,id,data);
   assertCurrent(p.pair);
   return Object.freeze({id,kind:'open-when',theme:data.theme,envelope:Object.freeze(envelope)});
  },
  async sendEnclosure(draft){
   const p=await active();
   const theme=await readOpenWhenEnclosureTheme(p.pair,p.role,draft?.id,draft?.envelope);
   if(theme!==draft.theme)throw Error('This sealed draft no longer belongs to the connection.');
   const result=await run(p,enclosureActions.send,{iv:draft.envelope.iv,ciphertext:draft.id+'.'+draft.envelope.ciphertext});
   if(result?.ok!==true||!Number.isSafeInteger(result.createdAt)||result.createdAt<=0)
    throw Error('Loom could not confirm this sealed note was sent.');
   return {...draft,direction:'sent',createdAt:result.createdAt};
  },
  async openEnclosure(row){
   const p=await active();
   if(!['sent','received'].includes(row?.direction))throw Error('This sealed note is unavailable.');
   const sender=row.direction==='received'?other(p.role):p.role;
   const result=await openOpenWhenEnclosure(p.pair,sender,row.id,row.envelope);
   assertCurrent(p.pair);
   if(result.theme!==row.theme)throw Error('This sealed note could not be verified.');
   return result;
  },
  async receiveEnclosures(){
   const p=await active();let list;
   try{list=await run(p,enclosureActions.list);}
   catch(error){if(['photos_not_configured','invalid_request','photos_not_enabled'].includes(error?.code)||error?.status===412||error?.status===404)return [];throw error;}
   if(!Array.isArray(list?.items)||list.items.length>15||list.items.some(x=>typeof x?.id!=='string'||!idRe.test(x.id)||
      x.kind!=='open-when'||!Number.isSafeInteger(x.createdAt)||x.createdAt<=0)||
      new Set(list.items.map(x=>x.id)).size!==list.items.length)throw Error('Could not check for sealed notes.');
   const rows=[];
   for(const {id,createdAt} of list.items.slice(0,4)){
    let record;try{record=await run(p,enclosureActions.read,{ciphertext:id});}catch(error){if(error?.status===404)continue;throw error;}
    let theme;try{theme=await readOpenWhenEnclosureTheme(p.pair,other(p.role),id,record.envelope);}catch{continue;}
    assertCurrent(p.pair);
    // Only the hint is opened here. IndexedDB receives ciphertext, not the attachment or note body.
    rows.push({id,kind:'open-when',theme,envelope:record.envelope,createdAt,direction:'received'});
   }
   return rows;
  },
  async ackEnclosure(id){
   if(typeof id!=='string'||!idRe.test(id))throw Error('Invalid sealed note.');
   if((await run(await active(),enclosureActions.ack,{ciphertext:id}))?.ok!==true)throw Error('Could not confirm the saved sealed note.');
  },
  async ackMoment(id){
   if(typeof id!=='string'||!idRe.test(id))throw Error('Invalid partner moment.');
   if((await run(await active(),'photos-moment-ack',{ciphertext:id}))?.ok!==true)throw Error('Could not confirm the saved moment.');
  },
  /** Call only after the received Blob is durably saved locally. */
  async ack(id,kind='photo'){
   if(typeof id!=='string'||!idRe.test(id))throw Error('Invalid partner photo.');
   const p=await active();
   if(!(await run(p,kind==='clip'?'clips-ack':'photos-ack',{ciphertext:id}))?.ok)throw Error('Could not confirm the saved photo.');
  },
 });
}
