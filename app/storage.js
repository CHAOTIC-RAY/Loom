import {blank,dateKey,updateCalendarMarks} from './model.js';
import {earnPetal,isAffirmativeJournalLog,petalsAllowed,petalsKey} from './loom-petals.js';
import {parseBackup} from './backup.js';
import {applyCloudJournal,scopeOfBackup} from './loom-backup-scope.js';
import {nutritionKey,emptyNutrition,nutritionVisible,makeEntry,makeFood,foodKey} from './loom-nutrition-model.js';
const opening=indexedDB.open('loom-journal',1);
const autoBackupKey='auto-cloud-backup-v1', journalRevisionKey='journal-revision-v1';
const calendarMarksKey='private-calendar-marks-v1';
const welcomeTourKey='welcome-tour-pending-v1',cloudRestoreKey='cloud-restore-complete-v1';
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
 const next=updateCalendarMarks(marks,date,{sex:false,ovulationEstimate:false,...marks?.[date],...value},dateKey());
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
export const hasCompletedCloudRestore=()=>state(false,s=>s.get(cloudRestoreKey)).then(req=>req.result===true);
export const transact=(change,{journalLog}={})=>state(true,(s,raw,sample,petals,marks)=>{
 const next=select(s,raw,sample),demo=next.settings.demo;
 change(next);next.settings.demo=demo;s.put(next,demo?'sample':'local');
 if(!demo)bumpJournalRevision(s);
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
function bumpJournalRevision(store){
 const revision=store.get(journalRevisionKey);
 revision.onsuccess=()=>store.put((revision.result||0)+1,journalRevisionKey);
}
export const readAutomaticBackup=(includeJournal=false)=>state(false,(s,raw,sample)=>{
 const config=s.get(autoBackupKey),revision=s.get(journalRevisionKey);
 return {resolve:()=>({config:config.result,revision:revision.result||0,
  journal:includeJournal&&sample===undefined&&!raw?.settings?.demo&&!raw?.settings?.discreet?journal(raw):null})};
}).then(result=>result.resolve());
export const replaceAutomaticBackup=(expected,next,expectedRevision)=>state(true,(s,raw,sample)=>{
 const req=s.get(autoBackupKey),revision=s.get(journalRevisionKey),result={changed:false};
 revision.onsuccess=()=>{
  const current=req.result;
  if(current?.id!==expected?.id||current?.salt!==expected?.salt)return;
  if(expectedRevision!==undefined&&(revision.result||0)!==expectedRevision)return;
  if(next&&(sample!==undefined||raw?.settings?.demo||raw?.settings?.discreet))return;
  if(next)s.put(next,autoBackupKey);else s.delete(autoBackupKey);
  result.changed=true;
 };
 return result;
}).then(result=>result.changed);
export const restore=(next,ensureActive=()=>{})=>state(true,(s,_raw,_sample,_petals,marks)=>{const checked=parseBackup(JSON.stringify(next));ensureActive();s.put(checked,'local');s.delete('sample');s.delete(autoBackupKey);bumpJournalRevision(s);return calendarView(checked,marks)});
export const restoreCloud=(next,ensureActive=()=>{})=>state(true,(s,raw,_sample,_petals,marks)=>{
 const checked=applyCloudJournal(scopeOfBackup(next)&&!raw?.settings?.demo?journal(raw):blank(),next);
 ensureActive();s.put(checked,'local');s.delete('sample');s.delete(autoBackupKey);
 s.put(true,cloudRestoreKey);s.delete(welcomeTourKey);
 bumpJournalRevision(s);return calendarView(checked,marks);
});
export const recoverRaw=()=>state(false,(s,raw,sample)=>({journal:raw??null,sample:sample??null}));
export const erase=()=>state(true,s=>{s.delete(IDBKeyRange.bound('book:owner:','book:owner:~'));s.delete('local');s.delete('sample');s.delete(cloudRestoreKey);s.delete(petalsKey);s.delete(calendarMarksKey);s.delete(nutritionKey);s.delete(autoBackupKey);bumpJournalRevision(s);return blank()});

const partnerNutritionKey='partner-nutrition-v1',partnerPetalsKey='partner-petals-v1';
async function partnerPetalTransaction(write){
 const database=await db;
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('state',write?'readwrite':'readonly'),store=tx.objectStore('state'),request=store.get(partnerPetalsKey);
  let days;
  request.onsuccess=()=>{days=request.result??[];if(write){const result=earnPetal(days,dateKey());days=result.days;if(result.earned)store.put(days,partnerPetalsKey);}};
  tx.oncomplete=()=>resolve(days);
  tx.onabort=()=>reject(tx.error||Error('Unable to read your Petals.'));
 });
}
export const readPartnerPetals=()=>partnerPetalTransaction(false);
export const checkInPartnerPetal=()=>partnerPetalTransaction(true);
async function nutritionTransaction(change,{partner=false,earn=false}={}){
 const database=await db;
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('state',change?'readwrite':'readonly'),store=tx.objectStore('state');
  const key=partner?partnerNutritionKey:nutritionKey;
  const live=partner?null:store.get('local'),sample=partner?null:store.get('sample'),petals=partner&&earn?store.get(partnerPetalsKey):null,nutrition=store.get(key);
  let result,error;
  nutrition.onsuccess=()=>{
   try{
    const visible=partner||(sample.result===undefined&&nutritionVisible(live.result?.settings??{}));
    if(!visible){if(change)throw Error('The food log is unavailable in this view.');result=emptyNutrition();return;}
    result=nutrition.result??emptyNutrition();
    if(change){
     change(result);store.put(result,key);
     if(petals){const next=earnPetal(petals.result,dateKey());if(next.earned)store.put(next.days,partnerPetalsKey);}
    }
   }catch(e){error=e;tx.abort();}
  };
  tx.oncomplete=()=>resolve(result);
  tx.onabort=()=>reject(error||tx.error||Error('Unable to access your food log.'));
 });
}

function requireNutrition(data){if(!data.enabled)throw Error('Enable the food log first.')}
function saveFood(data,value,id){
 requireNutrition(data);
 const next=makeEntry(value),index=id?data.entries.findIndex(x=>x.id===id):-1;
 if(id&&index<0)throw Error('That entry is no longer available.');
 if(index>=0)data.entries[index]={...next,id};
 else{
  if(data.entries.length>=12000)throw Error('The food log is full. Remove an older entry first.');
  data.entries.push({...next,id:crypto.randomUUID()});
 }
}
function removeFood(data,id){
 requireNutrition(data);
 data.entries=data.entries.filter(x=>x.id!==id);
}
function favoriteFood(data,value){
 requireNutrition(data);
 const food=makeFood(value),id=foodKey(food);
 if(data.favorites.some(x=>foodKey(x)===id))data.favorites=data.favorites.filter(x=>foodKey(x)!==id);
 else{
  if(data.favorites.length>=60)throw Error('Remove a favourite before saving another.');
  data.favorites.push(food);
 }
}
function nutritionAccess(partner){
 return {
  read:()=>nutritionTransaction(null,{partner}),
  enable:enabled=>nutritionTransaction(data=>{data.enabled=Boolean(enabled)},{partner}),
  save:(value,id)=>nutritionTransaction(data=>saveFood(data,value,id),{partner,earn:!id}),
  remove:id=>nutritionTransaction(data=>removeFood(data,id),{partner}),
  favorite:value=>nutritionTransaction(data=>favoriteFood(data,value),{partner})
 };
}
export const {read:readNutrition,enable:setNutritionEnabled,save:saveNutritionEntry,remove:removeNutritionEntry,favorite:toggleNutritionFavorite}=nutritionAccess(false);
export const partnerNutrition=Object.freeze(nutritionAccess(true));

// Each dated notebook contribution is a separate local record. The ordinary
// journal, backups and automatic partner snapshots never include these pages.
export async function bookStorage(role,id,value){
 const database=await db;
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('state',value===undefined?'readonly':'readwrite');
  const store=tx.objectStore('state'),prefix='book:'+role+':',key=prefix+id;
  const request=!id?store.getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff')):
   value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);
  tx.oncomplete=()=>resolve(id?request.result:request.result.filter(k=>!k.endsWith(':predecessors')).map(k=>k.slice(prefix.length)));
  tx.onabort=()=>reject(tx.error||Error('The notebook could not be saved.'));
 });
}
