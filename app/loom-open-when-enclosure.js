import {openWhenThemes,validateMoment} from './loom-connected-moment-model.js';
import {flattenedMemoryJPEG} from './loom-memory-jpeg.js';
const te=new TextEncoder(),td=new TextDecoder('utf-8',{fatal:true});
export const enclosureMaxBytes=48*1024;
export const enclosureMaxSide=640;
const metaMax=2800, hintMax=128;
export const enclosureCipherMax=Math.ceil((2+metaMax+enclosureMaxBytes+16)*4/3);
export const enclosureReadCap=enclosureCipherMax+512;
export const enclosureActions=Object.freeze({
 send:'photos-moment-enclosure-send',list:'photos-moment-enclosure-list',
 read:'photos-moment-enclosure-read',ack:'photos-moment-enclosure-ack'
});
const slotRe=/^[A-Za-z0-9_-]{21}[AQgw]$/u,keyRe=/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/u;
const idRe=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const ivRe=/^[A-Za-z0-9_-]{16}$/u,b64=/^[A-Za-z0-9_-]+$/u;
const typeOk=kind=>kind==='photo'||kind==='doodle';
const match=(x,re)=>typeof x==='string'&&re.test(x);
function encode(bytes){
 let s='';
 for(let a=0;a<bytes.length;a+=4096)s+=String.fromCharCode(...bytes.subarray(a,a+4096));
 return btoa(s).replace(/\+/gu,'-').replace(/\//gu,'_').replace(/=+$/u,'');
}
function decode(s){
 const raw=Uint8Array.from(atob(s.replace(/-/gu,'+').replace(/_/gu,'/')),c=>c.charCodeAt(0));
 if(encode(raw)!==s)throw Error('Invalid sealed note encoding.');
 return raw;
}
const validCipher=(x,cap)=>match(x,b64)&&x.length>=24&&x.length<=cap&&x.length%4!==1;
export function validateEnclosureEnvelope(envelope){
 // Cheap check available to the relay; it never opens the two authenticated components.
 if(!envelope||Object.keys(envelope).length!==2||!match(envelope.iv,ivRe)||typeof envelope.ciphertext!=='string'||
    envelope.ciphertext.length>enclosureCipherMax+hintMax+18)throw Error('Unsupported sealed note.');
 const [hint,contentIv,content,...rest]=envelope.ciphertext.split('.');
 if(rest.length||!validCipher(hint,hintMax)||!match(contentIv,ivRe)||!validCipher(content,enclosureCipherMax))throw Error('Unsupported sealed note.');
 return {hint,contentIv,content};
}
function scope(pair,sender,id){
 if(!match(pair?.slot,slotRe)||!match(pair?.key,keyRe)||!match(id,idRe)||!['owner','partner'].includes(sender))
  throw Error('This sealed note does not belong to this connection.');
 return 'loom-open-when-enclosure-v1|'+pair.slot+'|'+sender+'|'+id+'|';
}
async function keyFor(pair,sender){
 const raw=decode(pair.key);
 try{
  const base=await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveKey']);
  return await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:te.encode('loom-open-when-enclosure-v1:'+pair.slot),
   info:te.encode('envelope encryption '+sender)},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }finally{raw.fill(0)}
}
const detailHash=async(iv,cipher)=>encode(new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode(iv+'.'+cipher))));
const params=(iv,aad)=>({name:'AES-GCM',iv,additionalData:te.encode(aad)});
const options=stripCanvasProfile=>({maxBytes:enclosureMaxBytes,maxDimension:enclosureMaxSide,stripCanvasProfile});
export async function sealOpenWhenEnclosure(pair,sender,id,{theme,note,attachment}={}){
 const base=scope(pair,sender,id),text=validateMoment('open-when',{theme,note});
 if(!typeOk(attachment?.kind)||!(attachment?.blob instanceof Blob)||attachment.blob.type!=='image/jpeg'||
    attachment.blob.size>enclosureMaxBytes)throw Error('Add a prepared photo or doodle under 48 KiB.');
 const original=new Uint8Array(await attachment.blob.arrayBuffer());
 const jpeg=flattenedMemoryJPEG(original,options(true));
 if(!jpeg){original.fill(0);throw Error('Use Loom’s prepared photo or doodle.');}
 const header=te.encode(JSON.stringify({note:text.note,kind:attachment.kind}));
 if(header.length>metaMax)throw Error('This sealed note is too large.');
 const body=new Uint8Array(2+header.length+jpeg.length);
 body[0]=header.length>>>8;body[1]=header.length&255;body.set(header,2);body.set(jpeg,2+header.length);
 try{
  const key=await keyFor(pair,sender),iv=crypto.getRandomValues(new Uint8Array(12)),detailIv=crypto.getRandomValues(new Uint8Array(12));
  const detail=encode(new Uint8Array(await crypto.subtle.encrypt(params(detailIv,base+'content|'+text.theme),key,body))),detailNonce=encode(detailIv);
  const hint=await crypto.subtle.encrypt(params(iv,base+'theme'),key,te.encode(text.theme+'.'+await detailHash(detailNonce,detail)));
  return {iv:encode(iv),ciphertext:encode(new Uint8Array(hint))+'.'+detailNonce+'.'+detail};
 }finally{body.fill(0);header.fill(0);jpeg.fill(0);original.fill(0)}
}
export async function readOpenWhenEnclosureTheme(pair,sender,id,envelope){
 const {hint,contentIv,content}=validateEnclosureEnvelope(envelope),base=scope(pair,sender,id);
 try{
  const value=new Uint8Array(await crypto.subtle.decrypt(params(decode(envelope.iv),base+'theme'),await keyFor(pair,sender),decode(hint)));
  try{const [theme,digest,...extra]=td.decode(value).split('.');if(extra.length||!Object.hasOwn(openWhenThemes,theme)||!match(digest,keyRe)||digest!==await detailHash(contentIv,content))throw Error();return theme;}finally{value.fill(0)}
 }catch{throw Error('Could not verify this sealed note.');}
}
export async function openOpenWhenEnclosure(pair,sender,id,envelope){
 const {contentIv,content}=validateEnclosureEnvelope(envelope),base=scope(pair,sender,id);
 const theme=await readOpenWhenEnclosureTheme(pair,sender,id,envelope);
 try{
  const clear=new Uint8Array(await crypto.subtle.decrypt(params(decode(contentIv),base+'content|'+theme),await keyFor(pair,sender),decode(content)));
  try{
   const n=(clear[0]<<8)|clear[1];
   if(n<2||n>metaMax||2+n>=clear.length)throw Error();
   const meta=JSON.parse(td.decode(clear.subarray(2,2+n)));
   if(!meta||Object.keys(meta).length!==2||!typeOk(meta.kind))throw Error();
   const note=validateMoment('open-when',{theme,note:meta.note}).note;
   const jpg=flattenedMemoryJPEG(clear.subarray(n+2),options(false));
   if(!jpg)throw Error();
   return {theme,note,attachment:{kind:meta.kind,blob:new Blob([jpg],{type:'image/jpeg'})}};
  }finally{clear.fill(0)}
 }catch{throw Error('Could not open this sealed note.');}
}
