import {makePartnerDate,partnerDatesLimit,updatePartnerDates} from './loom-partner-dates-model.js';

const key='loom-private-dates-v1';
const validId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
export function clearPrivateDates(storage){
 try{storage.removeItem(key);return true}catch{return false}
}
export function createOwnerDateActions({getLink,shared,storage,allowed=()=>true,makeId=()=>crypto.randomUUID(),
 withLock=fn=>globalThis.navigator?.locks?.request?globalThis.navigator.locks.request(key,fn):fn()}){
 function local(){
  if(!allowed())return [];
  const raw=storage?.getItem(key);
  if(!raw)return [];
  let rows;
  try{rows=JSON.parse(raw)}catch{throw Error('Your private dates could not be read on this device.')}
  if(!Array.isArray(rows)||rows.length>partnerDatesLimit)throw Error('Your private dates could not be read on this device.');
  const ids=new Set();
  return rows.map(row=>{
   if(!validId.test(row?.id)||ids.has(row.id))throw Error('Your private dates could not be read on this device.');
   ids.add(row.id);
   return {...makePartnerDate(row),id:row.id};
  });
 }
 const show=rows=>rows.map(row=>({...row,privateDate:true}));
 const pairScope=()=>allowed()?getLink():null;
 const readShared=()=>pairScope()?shared.read():Promise.resolve([]);
 async function read(){
  const privateRows=show(local());
  if(!pairScope())return privateRows;
  return [...privateRows,...await readShared()];
 }
 function changeLocal(fn){
  return withLock(()=>{
   if(!allowed())throw Error('Private dates are unavailable in this view.');
   if(!storage)throw Error('This device could not save the date.');
   const updated=fn(local());
   try{storage.setItem(key,JSON.stringify(updated))}catch{throw Error('This device could not save the date.')}
   return show(updated);
  });
 }
 function requireLink(scope){
  if(!scope||scope!==pairScope())throw Error('The partner link changed. Reopen Dates to continue.');
 }
 async function addLocalToView(rows){
  // A saved private edit remains saved if a linked relay is temporarily unavailable.
  try{return [...rows,...await readShared()]}catch{return rows}
 }
 return {
  pairScope,read,readShared,readPrivate:()=>show(local()),
  async save(value,id,{privateOnly=!pairScope(),scope=pairScope()}={}){
   if(privateOnly||id&&local().some(row=>row.id===id))
    return addLocalToView(await changeLocal(rows=>updatePartnerDates(rows,value,id,makeId)));
   requireLink(scope);
   return [...show(local()),...await shared.save(value,id)];
  },
  async remove(id){
   if(local().some(row=>row.id===id))return addLocalToView(await changeLocal(rows=>rows.filter(row=>row.id!==id)));
   requireLink(pairScope());
   return [...show(local()),...await shared.remove(id)];
  }
 };
}
