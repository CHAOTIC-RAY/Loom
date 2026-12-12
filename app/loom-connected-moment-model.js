const te=new TextEncoder(),td=new TextDecoder('utf-8',{fatal:true});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const slotPattern=/^[A-Za-z0-9_-]{22}$/u,keyPattern=/^[A-Za-z0-9_-]{43}$/u,b64=/^[A-Za-z0-9_-]+$/u;
export const openWhenThemes=Object.freeze({
 'after-shift':'Open after your shift',
 'miss-me':'Open when you miss me',
 'hard-day':'Open on a hard day',
 'small-win':'Open when you have a small win',
 'quiet-moment':'Open when you have a quiet moment',
});
export const momentCipherLimit=4096;
export const momentKinds=Object.freeze(['photo-reply','open-when','nudge']);
const validID=value=>typeof value==='string'&&UUID.test(value);
const other=role=>role==='owner'?'partner':'owner';
const validRole=role=>['owner','partner'].includes(role);
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/gu,'').replace(/\+/gu,'-').replace(/\//gu,'_');
function decode(value){
 if(typeof value!=='string'||!b64.test(value)||value.length%4===1)throw Error('Invalid moment encoding.');
 const bytes=Uint8Array.from(atob(value.replace(/-/gu,'+').replace(/_/gu,'/')),c=>c.charCodeAt(0));
 if(encode(bytes)!==value)throw Error('Invalid moment encoding.');
 return bytes;
}
function plainObject(x){return !!x&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x))}
function shape(data,keys){return plainObject(data)&&Object.keys(data).length===keys.length&&keys.every(k=>Object.hasOwn(data,k))}
export function validateMoment(kind,data){
 if(kind==='photo-reply'&&shape(data,['originalId','replyId'])&&validID(data.originalId)&&validID(data.replyId)&&data.originalId!==data.replyId)
  return {originalId:data.originalId,replyId:data.replyId};
 if(kind==='open-when'&&shape(data,['theme','note'])&&typeof data.theme==='string'&&Object.hasOwn(openWhenThemes,data.theme)&&typeof data.note==='string'){
  const note=data.note.trim();
  if(note&&[...note].length<=420&&te.encode(note).length<=1680&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(note))return {theme:data.theme,note};
 }
 if(kind==='nudge'&&shape(data,[]))return {};
 throw Error('Check this moment before sending.');
}
function scope(pair,role,id,kind){
 if(!pair||typeof pair.slot!=='string'||!slotPattern.test(pair.slot)||typeof pair.key!=='string'||!keyPattern.test(pair.key)||
  decode(pair.slot).length!==16||decode(pair.key).length!==32||!validRole(role)||!validID(id)||!momentKinds.includes(kind))
  throw Error('Invalid partner moment.');
 return te.encode('loom-connected-moment-v1|'+pair.slot+'|'+role+'|'+id+'|'+kind);
}
async function encryptionKey(pair,role,usage){
 const key=await crypto.subtle.importKey('raw',decode(pair.key),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:te.encode('loom-connected-moments-v1:'+pair.slot),
  info:te.encode('event encryption '+role)},key,{name:'AES-GCM',length:256},false,[usage]);
}
export async function sealPartnerMoment(pair,role,id,kind,data){
 const additionalData=scope(pair,role,id,kind),value=validateMoment(kind,data),iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},await encryptionKey(pair,role,'encrypt'),te.encode(JSON.stringify(value)));
 const result={iv:encode(iv),ciphertext:encode(ciphertext)};
 if(result.ciphertext.length>momentCipherLimit)throw Error('This moment is too large.');
 return result;
}
export async function openPartnerMoment(pair,receiver,id,kind,envelope){
 if(!validRole(receiver)||!shape(envelope,['iv','ciphertext'])||typeof envelope.iv!=='string'||envelope.iv.length!==16||
  typeof envelope.ciphertext!=='string'||envelope.ciphertext.length<24||envelope.ciphertext.length>momentCipherLimit)throw Error('Could not open this moment.');
 const role=other(receiver);
 try{
  const additionalData=scope(pair,role,id,kind);
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(envelope.iv),additionalData},await encryptionKey(pair,role,'decrypt'),decode(envelope.ciphertext));
  return validateMoment(kind,JSON.parse(td.decode(data)));
 }catch{throw Error('Could not open this moment.');}
}
/** Use actual reply edges, never infer a pair from dates; incomplete pairs remain single photos. */
export function pairedMemoryMoments(mediaRows,events){
 const media=new Map(mediaRows.filter(row=>validID(row?.id)&&row.kind!=='clip'&&row.blob?.type==='image/jpeg'&&['sent','received'].includes(row.direction)).map(row=>[row.id,row]));
 return events.filter(event=>event?.kind==='photo-reply'&&['sent','received'].includes(event.direction))
  .sort((a,b)=>b.createdAt-a.createdAt||a.id.localeCompare(b.id))
  .map(event=>{
   const original=media.get(event.data?.originalId),reply=media.get(event.data?.replyId);
   if(!original||!reply||original.id===reply.id||reply.direction!==event.direction||original.direction===reply.direction||original.createdAt>reply.createdAt)return null;
   return {id:event.id, original, reply, createdAt:reply.createdAt};
  }).filter(Boolean).filter((row,i,all)=>all.findIndex(x=>x.reply.id===row.reply.id)===i);
}
