import {pigmentResult} from './loom-petal-pigments-model.js';
const domain='loom-petal-pigments-v1', enc=new TextEncoder();
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/u,'');
const bytes=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const roleOk=role=>role==='owner'||role==='partner';
const aad=(pair,day,role)=>enc.encode([domain,pair.slot,day,role].join(':'));
async function getKey(pair,usage){
 const key=await crypto.subtle.importKey('raw',bytes(pair.key),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode(pair.slot),info:enc.encode(domain)},key,{name:'AES-GCM',length:256},false,[usage]);
}
export async function sealPigmentScore(pair,day,role,blends){
 if(!roleOk(role)||!pigmentResult(day,blends))throw Error('Finish all three colors first.');
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const box=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(pair,day,role)},await getKey(pair,'encrypt'),enc.encode(JSON.stringify(blends)));
 return {iv:b64(iv),ciphertext:b64(box)};
}
export async function openPigmentScore(pair,day,role,packet){
 if(!roleOk(role)||!/^[A-Za-z0-9_-]{16}$/u.test(packet?.iv)||!/^[A-Za-z0-9_-]{24,256}$/u.test(packet?.ciphertext))throw Error('Could not open the shared score.');
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(packet.iv),additionalData:aad(pair,day,role)},await getKey(pair,'decrypt'),bytes(packet.ciphertext));
 const blends=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
 const score=pigmentResult(day,blends);if(!score)throw Error('Invalid score.');
 return score;
}
