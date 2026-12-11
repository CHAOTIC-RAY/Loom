import {blank,dateKey,updateCalendarMarks} from './model.js';
import {earnPetal,isAffirmativeJournalLog,petalsAllowed,petalsKey} from './loom-petals.js';
import {parseBackup} from './backup.js';
const opening=indexedDB.open('loom-journal',1);
const calendarMarksKey='private-calendar-marks-v1';
const welcomeTourKey='welcome-tour-pending-v1';
// Add the marker only on a genuinely new database, not on an upgrade.
opening.onupgradeneeded=()=>{const db=opening.result;if(!db.objectStoreNames.contains('state'))db.createObjectStore('state').put(true,welcomeTourKey)};
const db=new Promise((resolve,reject)=>{opening.onsuccess=()=>resolve(opening.result);opening.onerror=()=>reject(opening.error);opening.onblocked=()=>reject(Error('Close other Loom tabs and reopen this one.'))});
async function state(write,operation,includePetals=false){
 const x=await db;
 return new Promise((ok,no)=>{
  const t=x.transaction('state',write?'readwrite':'readonly'), s=t.objectStore('state'), live=s.get('local'), petals=includePetals?s.get(petalsKey):null, calendarMarks=s.get(calendarMarksKey), sample=s.get('sample');let result,err;
  sample.onsuccess=()=>{try{result=operation(s,live.result,sample.result,petals?.result,calendarMarks.result)}catch(e){err=e;t.abort()}};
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
function calendarView(data,marks){
 // Omitted by JSON serialization, exports and storage cloning. Stored under a separate device-only key.
 return Object.defineProperty(data,'calendarMarks',{value:data.settings.demo?{}:marks??{},enumerable:false});
}
export const read=()=>state(true,(s,raw,sample,_petals,marks)=>calendarView(select(s,raw,sample),marks));
export const saveCalendarMarks=(date,value)=>state(true,(s,raw,sample,_petals,marks)=>{
 const data=select(s,raw,sample);
 if(data.settings.demo)throw Error('Date markers are unavailable in the sample journal.');
 const next=updateCalendarMarks(marks,date,value,dateKey());
 s.put(next,calendarMarksKey);return calendarView(data,next);
});
async function welcomeTourMarker(dismiss){
 const database=await db;
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('state',dismiss?'readwrite':'readonly'),store=tx.objectStore('state');
  const req=dismiss?store.delete(welcomeTourKey):store.get(welcomeTourKey);
  tx.oncomplete=()=>resolve(req.result===true);
  tx.onabort=()=>reject(tx.error||Error('Unable to access the welcome tour marker.'));
 });
}
export const hasPendingWelcomeTour=()=>welcomeTourMarker(false);
export const dismissWelcomeTour=()=>welcomeTourMarker(true);
export const transact=(change,{journalLog}={})=>state(true,(s,raw,sample,petals,marks)=>{
 const next=select(s,raw,sample),demo=next.settings.demo;
 change(next);next.settings.demo=demo;s.put(next,demo?'sample':'local');
 if(journalLog&&petalsAllowed(next.settings)&&!privatePetals(raw,sample)){
  const today=dateKey();
  if(!(Array.isArray(petals)&&petals.includes(today))&&isAffirmativeJournalLog(raw,next))stampPetal(s,petals,today);
 }
 return calendarView(next,marks);
},Boolean(journalLog));
function stampPetal(store,raw,day){
 const {days,earned}=earnPetal(raw,day);
 if(earned)store.put(days,petalsKey);
 return days;
}
const privatePetals=(raw,sample)=>sample!==undefined||raw?.settings?.demo||raw?.settings?.discreet;
export const readPetals=()=>state(false,(_s,raw,sample,petals)=>privatePetals(raw,sample)?[]:petals||[],true);
export const checkInPetal=()=>state(true,(s,raw,sample,petals)=>{
 if(privatePetals(raw,sample))throw Error('Petals are private in this view.');
 return stampPetal(s,petals,dateKey());
},true);
export const startSample=fill=>state(true,(s,raw,sample)=>{const live=select(s,raw,sample);if(live.settings.demo)return live;const next=blank();next.settings={...live.settings,reminder:null,demo:true};fill(next);s.put(next,'sample');return next});
export const exitSample=()=>state(true,(s,raw,sample,_petals,marks)=>{select(s,raw,sample);s.delete('sample');return calendarView(raw?.settings?.demo?blank():journal(raw),marks)});
export const restore=(next,ensureActive=()=>{})=>state(true,(s,_raw,_sample,_petals,marks)=>{const checked=parseBackup(JSON.stringify(next));ensureActive();s.put(checked,'local');s.delete('sample');return calendarView(checked,marks)});
export const recoverRaw=()=>state(false,(s,raw,sample)=>({journal:raw??null,sample:sample??null}));
export const erase=()=>state(true,s=>{s.delete('local');s.delete('sample');s.delete(petalsKey);s.delete(calendarMarksKey);s.delete('auto-cloud-backup-v1');s.delete('journal-revision-v1');return blank()});
