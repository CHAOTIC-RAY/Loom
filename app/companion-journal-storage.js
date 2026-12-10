const DB_NAME='loom-companion-journal-v1', STORE='journals';
const MAX_ENTRIES=2000;
export const companionNoteLimit=4000;
const validId=id=>typeof id==='string'&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/u.test(id);
const validDate=ms=>Number.isSafeInteger(ms)&&ms>0&&ms<=8.64e15;
function open(){
 return new Promise((ok,no)=>{
  const req=indexedDB.open(DB_NAME,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();ok(db)};
  req.onerror=()=>no(Error('Loom could not open this local notebook.'));
 });
}
async function withJournal(scope,edit){
 if(scope!=='paired'&&scope!=='preview')throw Error('Unknown notebook.');
 const db=await open();
 try{return await new Promise((ok,no)=>{
  const tx=db.transaction(STORE,edit?'readwrite':'readonly'), store=tx.objectStore(STORE), req=store.get(scope);
  let entries,issue;
  tx.oncomplete=()=>ok(entries);
  tx.onabort=()=>no(issue||Error('Loom could not save or read this notebook.'));
  req.onsuccess=()=>{
   try{
    const state=req.result;
    if(state!==undefined&&(state?.version!==1||!Array.isArray(state.entries)||state.entries.length>MAX_ENTRIES||
       state.entries.some(x=>!validId(x?.id)||!validDate(x.createdAt)||!validDate(x.updatedAt)||typeof x.body!=='string'||x.body.length>companionNoteLimit))){
     throw Error('Loom could not read this notebook. Your saved notes were kept.');
    }
    entries=state?.entries??[];
    if(edit){entries=edit(entries); store.put({version:1,entries},scope)}
   }catch(e){issue=e;tx.abort()}
  };
 })}finally{db.close()}
}
export const readCompanionJournal=scope=>withJournal(scope);
export function saveCompanionNote(scope,body,id){
 const note=typeof body==='string'?body.trim():'';
 if(!note||note.length>companionNoteLimit)throw Error('Write between 1 and '+companionNoteLimit+' characters.');
 if(id!==undefined&&!validId(id))throw Error('This entry could not be opened.');
 return withJournal(scope,entries=>{
  if(id!==undefined&&!entries.some(x=>x.id===id))throw Error('This entry is no longer in your notebook.');
  const now=Date.now();
  if(id!==undefined)return entries.map(x=>x.id===id?{...x,body:note,updatedAt:now}:x);
  if(entries.length>=MAX_ENTRIES)throw Error('Your notebook is full. Delete an old entry before adding another.');
  return [...entries,{id:crypto.randomUUID(),createdAt:now,updatedAt:now,body:note}];
 });
}
export function deleteCompanionNote(scope,id){
 if(!validId(id))throw Error('This entry could not be opened.');
 return withJournal(scope,entries=>entries.filter(x=>x.id!==id));
}
