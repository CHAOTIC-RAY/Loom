import {dateKey,validDate,shift,periodOn} from './model.js';
import {estimatedOvulation} from './ovulation-estimate.js';
import {datesAccess,encryptSharedMarkers,decryptSharedMarkers} from './loom-partner-dates-client.js';

export const sharedMarkersKey='loom-partner-shared-calendar-v1';
export const sharedMarkerLabels={period:'Menstruation',ovulationEstimate:'Estimated ovulation',sex:'Sex logged'};
export function projectSharedMarkers(data,day=dateKey()){
 if(!data||data.settings?.demo||data.settings?.discreet)return [];
 const result=[],first=shift(day,-89);
 const prediction=estimatedOvulation(data,day);
 for(let i=0;i<150;i++){
  const when=shift(first,i), record=data.calendarMarks?.[when], kinds=[];
  if(when<=day&&periodOn(data,when)?.kind==='period')kinds.push('period');
  if(record?.ovulationEstimate===true||prediction?.date===when)kinds.push('ovulationEstimate');
  if(when<=day&&record?.sex===true)kinds.push('sex');
  if(kinds.length)result.push([when,kinds]);
 }
 return result;
}
export function validateSharedMarkers(rows){
 if(!Array.isArray(rows)||rows.length>150)throw Error('Could not open shared calendar.');
 const seen=new Set();
 for(const row of rows){
  if(!Array.isArray(row)||row.length!==2||!validDate(row[0])||seen.has(row[0])||!Array.isArray(row[1])||
    !row[1].length||row[1].length>3||new Set(row[1]).size!==row[1].length||
    row[1].some(key=>!Object.hasOwn(sharedMarkerLabels,key)))throw Error('Could not open shared calendar.');
  seen.add(row[0]);
 }
 return rows;
}
export function createSharedMarkerPublisher({getPair,exchange,storage,withLock=fn=>fn(),canWork=()=>true}){
 let last='',data,running=null,again=false,lastError='',retryAt=0;
 const state=()=>{
  try{return JSON.parse(storage.getItem(sharedMarkersKey)||'null')}catch{return null}
 };
 const get=()=>{
  const pair=getPair(),value=state();
  return {pair,value:pair&&value?.slot===pair.slot?value:null};
 };
 function status(){
  const {value}=get();
  return {enabled:value?.mode==='on',clearing:value?.mode==='clear',error:lastError};
 }
 function queue(value=data,{force=false}={}){
  data=value;
  if(force)retryAt=0;
  if(running){again=true;return running}
  running=Promise.resolve().then(()=>withLock(async()=>{
   const {pair,value}=get();
   if(!pair||!value||!canWork()||Date.now()<retryAt)return;
   if(value.mode==='clear'){
    try{await exchange('dates-markers-clear',pair)}catch(error){if(error.code!=='expired')throw error}
    if(get().value?.nonce===value.nonce)storage.removeItem(sharedMarkersKey);
    last='';lastError='';return;
   }
   if(value.mode!=='on'||!data||data.settings?.demo)return;
   const rows=projectSharedMarkers(data),signature=JSON.stringify([value.nonce,rows]);
   if(last===signature)return;
   const stillCurrent=()=>get().value?.nonce===value.nonce&&canWork()&&data&&!data.settings?.demo&&
    JSON.stringify([value.nonce,projectSharedMarkers(data)])===signature;
   const blob=await encryptSharedMarkers(pair,rows),access=await datesAccess(pair);
   if(!stillCurrent())return;
   await exchange('dates-init',pair,{ciphertext:access});
   // The user may have switched on Discreet Home or edited a log while
   // the relay was initializing. Only publish the still-current projection.
   if(!stillCurrent())return;
   await exchange('dates-markers-set',pair,blob);
   last=signature;lastError='';
  })).catch(()=>{
   lastError='Could not update the shared calendar. Loom will retry when connected.';retryAt=Date.now()+30_000;
  }).finally(()=>{running=null;if(again){again=false;queue()}});
  return running;
 }
 function set(enabled,value,{defer=false}={}){
  const pair=getPair();
  if(!pair||!canWork())throw Error('Connect with your partner first.');
  storage.setItem(sharedMarkersKey,JSON.stringify({slot:pair.slot,mode:enabled?'on':'clear',nonce:crypto.randomUUID()}));
  return defer?Promise.resolve():queue(value,{force:true});
 }
 return {queue,set,status};
}
export async function readSharedMarkers(pair,exchange){
 const response=await exchange('dates-markers-read',{...pair,access:await datesAccess(pair)});
 return response.markers?validateSharedMarkers(await decryptSharedMarkers(pair,response.markers)):null;
}
