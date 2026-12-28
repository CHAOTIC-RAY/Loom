import {validateMemoryClip} from './loom-partner-memory-clip.js';
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const scopePattern=/^(owner|partner):[0-9a-z_-]{16,64}$/i;
export const maxMemoryBytes=196608;
export const memoryScope=(role,pair)=>pair&&scopePattern.test(role+':'+pair.slot)?role+':'+pair.slot:null;
// A disconnected album has no relay client, widget, camera or credentials.
// Keep the original scope fixed for the lifetime of the open gallery.
export function localMemoryGallery({role,getPair,getHistorySlot,store=createPartnerMemoryStore()}){
 const scope=()=>getPair()?null:memoryScope(role,{slot:getHistorySlot?.()});
 const initial=scope();
 if(!initial)return null;
 const current=()=>{
  if(scope()!==initial)throw Error('Your memory history changed. Open Memories again.');
  return initial;
 };
 const list=async()=>{
  const rows=await store.list(current());
  current();
  return rows.filter(row=>row.scope===initial);
 };
 return {
  scope:()=>scope()===initial?initial:null,
  list,
  async remove(id){await store.remove(current(),id);return list();}
 };
}
export function memoryDay(timestamp){
 const d=new Date(timestamp);
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function groupMemories(rows){
 const groups=new Map();
 for(const row of [...rows].filter(row=>row.blob).sort((a,b)=>b.createdAt-a.createdAt)){
  const day=memoryDay(row.createdAt);
  if(!groups.has(day))groups.set(day,{day,sent:[],received:[]});
  groups.get(day)[row.direction].push(row);
 }
 return [...groups.values()];
}
export async function validateMemoryJPEG(blob,max=maxMemoryBytes){
 if(!(blob instanceof Blob)||blob.type!=='image/jpeg'||blob.size<16||blob.size>max)throw Error('This photo could not be saved. Try taking it again.');
 const [head,tail]=await Promise.all([blob.slice(0,3).arrayBuffer(),blob.slice(-2).arrayBuffer()]);
 if(new Uint8Array(head).join(',')!=='255,216,255'||new Uint8Array(tail).join(',')!=='255,217')throw Error('This photo could not be read.');
 return blob;
}
function rowKey(scope,id){
 if(!scopePattern.test(scope)||!idPattern.test(id))throw Error('This photo no longer belongs to the active connection.');
 return [scope,id];
}
function openStore(factory){
 return new Promise((resolve,reject)=>{
  if(!factory){reject(Error('Device storage is unavailable.'));return;}
  const request=factory.open('loom-private-partner-memories-v1',1);
  request.onupgradeneeded=()=>{
   const rows=request.result.createObjectStore('photos',{keyPath:['scope','id']});
   rows.createIndex('scope','scope');
  };
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('Close other Loom tabs and retry.'));
  request.onsuccess=()=>resolve(request.result);
 });
}
export function createPartnerMemoryStore(factory=globalThis.indexedDB){
 async function transaction(mode,action){
  const db=await openStore(factory);
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction('photos',mode);let result;
   tx.onabort=()=>reject(tx.error||Error('Device storage was not updated.'));
   tx.onerror=()=>reject(tx.error||Error('Device storage was not updated.'));
   tx.oncomplete=()=>resolve(result);
   action(tx.objectStore('photos'),value=>{result=value});
  });}finally{db.close()}
 }
 return {
  relink(from,to){
   if(!scopePattern.test(from)||!scopePattern.test(to)||from===to||from.split(':')[0]!==to.split(':')[0])throw Error('Invalid memory connection.');
   return transaction('readwrite',rows=>{
    const req=rows.index('scope').getAll(from);
    req.onsuccess=()=>{
     for(const row of req.result){
      rows.add({...row,scope:to});
      rows.delete([from,row.id]);
     }
    };
   });
  },
  list(scope){
   if(!scopePattern.test(scope))return Promise.resolve([]);
   return transaction('readonly',(rows,done)=>{
    const req=rows.index('scope').getAll(scope);
    req.onsuccess=()=>done(req.result.filter(x=>!x.deleted).sort((a,b)=>b.createdAt-a.createdAt));
   });
  },
  async save(scope,{id,blob,direction,createdAt,kind,clip,durationMs}){
   const key=rowKey(scope,id);
   if(!['sent','received'].includes(direction)||!Number.isSafeInteger(createdAt)||createdAt<0||createdAt>Date.now()+86_400_000)throw Error('Photo details could not be read.');
   const media=kind==='clip'?await validateMemoryClip({clip,blob,durationMs}):{blob:await validateMemoryJPEG(blob)};
   return transaction('readwrite',(rows,done)=>{
    const req=rows.get(key);
    req.onsuccess=()=>{
     if(req.result){done(false);return}
     rows.add({scope,id,direction,createdAt,...media});done(true);
    };
   });
  },
  remove(scope,id){
   const key=rowKey(scope,id);
   return transaction('readwrite',(rows,done)=>{
    const req=rows.get(key);
    req.onsuccess=()=>{
     if(!req.result){done(false);return}
     // Keep a small tombstone so an unacknowledged photo cannot return after deletion.
     rows.put({scope,id,deleted:true});done(true);
    };
   });
  },
  clear(){return transaction('readwrite',(rows,done)=>{rows.clear();done(true)})},
 };
}
