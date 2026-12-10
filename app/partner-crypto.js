const token=(s,n)=>typeof s==='string'&&s.length===n&&/^[A-Za-z0-9_-]+$/u.test(s);
export const moods=['Steady','Happy','Low energy','Irritable','Tender','Overwhelmed'];
export const support={
 listen:'Listen without trying to fix it',quiet:'Give me some quiet time',practical:'Help with something practical',check:'Check in with me later',company:'Spend a little time with me'
};
const enc=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const dec=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const context=slot=>new TextEncoder().encode('loom-partner-v1:'+slot);
export const getCode=p=>'loom1.'+p.slot+'.'+p.key;
export function parseCode(raw){
 const [tag,slot,key,extra]=String(raw??'').trim().split('.');
 return tag==='loom1'&&extra===undefined&&token(slot,22)&&token(key,43)&&enc(dec(slot))===slot&&enc(dec(key))===key?{slot,key}:null;
}
export function newShare(){
 const gen=n=>enc(crypto.getRandomValues(new Uint8Array(n)));
 return {slot:gen(16),key:gen(32),owner:gen(32)};
}
function validate(snapshot){
 const {mood,help,day}=snapshot??{};
 if((mood!==''&&!moods.includes(mood))||(help!==''&&!Object.hasOwn(support,help))||
    (!mood&&!help)||typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/u.test(day))throw Error('Invalid update');
 return {mood,help,day};
}
const keyFor=(key,mode)=>crypto.subtle.importKey('raw',dec(key),'AES-GCM',false,[mode]);
export async function encryptUpdate(p,snapshot){
 const iv=crypto.getRandomValues(new Uint8Array(12)),plaintext=new TextEncoder().encode(JSON.stringify(validate(snapshot)));
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(p.slot)},await keyFor(p.key,'encrypt'),plaintext);
 return {iv:enc(iv),ciphertext:enc(ciphertext)};
}
export async function decryptUpdate(p,blob){
 if(!token(blob?.iv,16)||typeof blob?.ciphertext!=='string'||blob.ciphertext.length>640||!/^[A-Za-z0-9_-]+$/u.test(blob.ciphertext))throw Error('Invalid update');
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(blob.iv),additionalData:context(p.slot)},await keyFor(p.key,'decrypt'),dec(blob.ciphertext));
 return validate(JSON.parse(new TextDecoder().decode(bytes)));
}
