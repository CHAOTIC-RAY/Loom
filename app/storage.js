import {blank} from './model.js';
import {parseBackup} from './backup.js';
const opening=indexedDB.open('loom-journal',1);
opening.onupgradeneeded=()=>{const db=opening.result;if(!db.objectStoreNames.contains('state'))db.createObjectStore('state')};
const db=new Promise((resolve,reject)=>{opening.onsuccess=()=>resolve(opening.result);opening.onerror=()=>reject(opening.error);opening.onblocked=()=>reject(Error('Close other Loom tabs and reopen this one.'))});
async function state(write,operation){
 const x=await db;
 return new Promise((ok,no)=>{
  const t=x.transaction('state',write?'readwrite':'readonly'), s=t.objectStore('state'), live=s.get('local'), sample=s.get('sample');let result,err;
  sample.onsuccess=()=>{try{result=operation(s,live.result,sample.result)}catch(e){err=e;t.abort()}};
  t.onabort=()=>no(err||t.error||Error('Unable to access the journal.'));t.oncomplete=()=>ok(result);
 });
}
function journal(raw){if(raw===undefined)return blank();return parseBackup(JSON.stringify({...raw,settings:{...raw?.settings,demo:false}}))}
function select(s,raw,sample){
 // Move legacy demo data off the real journal key in the same transaction.
 if(raw?.settings?.demo===true&&!sample){const next=journal(raw);next.settings.demo=true;s.put(next,'sample');s.delete('local');return next}
 if(sample!==undefined){const checked=journal(sample);checked.settings.demo=true;return checked}
 return journal(raw);
}
export const read=()=>state(true,select);
export const transact=change=>state(true,(s,raw,sample)=>{const next=select(s,raw,sample), demo=next.settings.demo;change(next);next.settings.demo=demo;s.put(next,demo?'sample':'local');return next});
export const startSample=fill=>state(true,(s,raw,sample)=>{const live=select(s,raw,sample);if(live.settings.demo)return live;const next=blank();next.settings={...live.settings,reminder:null,demo:true};fill(next);s.put(next,'sample');return next});
export const exitSample=()=>state(true,(s,raw,sample)=>{select(s,raw,sample);s.delete('sample');return raw?.settings?.demo?blank():journal(raw)});
export const restore=next=>state(true,s=>{const checked=parseBackup(JSON.stringify(next));s.put(checked,'local');s.delete('sample');return checked});
export const recoverRaw=()=>state(false,(s,raw,sample)=>({journal:raw??null,sample:sample??null}));
export const erase=()=>state(true,s=>{s.delete('local');s.delete('sample');return blank()});
