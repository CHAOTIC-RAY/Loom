// Separate, device-only drafts. These are never included in cloud or JSON backups.
const name='loom-guided-journal-drafts', store='drafts', validDay=/^\d{4}-\d{2}-\d{2}$/u;
let opening=null;
function open(){
 if(opening)return opening;
 opening=new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(Error('Local draft storage unavailable'));return;}
  const req=indexedDB.open(name,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(store);
  req.onerror=()=>reject(req.error);
  req.onblocked=()=>reject(Error('Local draft storage is busy'));
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
 }).catch(error=>{opening=null;throw error;});
 return opening;
}
async function transact(mode,action){
 const db=await open();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(store,mode),req=action(tx.objectStore(store));
  tx.oncomplete=()=>resolve(req.result);
  tx.onabort=tx.onerror=()=>reject(tx.error||req.error||Error('Local draft storage failed'));
 });
}
const pending=new Map();
function serial(day,task){
 const work=(pending.get(day)||Promise.resolve()).catch(()=>{}).then(task);
 pending.set(day,work);
 const done=()=>{if(pending.get(day)===work)pending.delete(day);};
 work.then(done,done);
 return work;
}
export function guidedJournalDraft(day){
 if(typeof day!=='string'||!validDay.test(day))return null;
 return {read:()=>serial(day,()=>transact('readonly',s=>s.get(day))),
  write:draft=>serial(day,()=>transact('readwrite',s=>s.put(draft,day))),
  remove:()=>serial(day,()=>transact('readwrite',s=>s.delete(day)))};
}
export const clearGuidedJournalDrafts=async()=>{
 await Promise.allSettled([...pending.values()]);
 return transact('readwrite',s=>s.clear());
};
