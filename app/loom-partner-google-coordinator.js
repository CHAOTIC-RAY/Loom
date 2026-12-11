import {createGooglePartnerDatesSync,createGooglePartnerCalendar,createGooglePartnerCalendarTransport,newGoogleDatesNamespace} from './loom-partner-google-calendar.js';
import {googleDatesScope} from './loom-partner-google-auth.js';
const namespace='loom-partner-date-google-v1';
const valid=/^[A-Za-z0-9_-]{20,96}$/;
const calendarIdOK=/^[a-z0-9_+@.\-]{8,254}$/i;
const key=(scope,account)=>[namespace,scope,account].join(':');
export function createGoogleDateCoordinator({getScope,grant,readPlans,today,storage=globalThis.localStorage,makeTransport}={}){
 function record(account){
  const scope=getScope();
  if(typeof scope!=='string'||!valid.test(scope)||typeof account!=='string'||!valid.test(account))return null;
  try{
   const parsed=JSON.parse(storage.getItem(key(scope,account)));
   if(parsed?.pairScope!==scope||typeof parsed.namespace!=='string'||!Array.isArray(parsed.approvedIds))return null;
   return parsed;
  }catch{return null}
 }
 function save(config,account){
  if(config.pairScope!==getScope())throw Error('The partner connection changed.');
  storage.setItem(key(config.pairScope,account),JSON.stringify(config));
 }
 return {
  approved:account=>record(account)?.approvedIds||[],
  async sync({account,token,entries,approved,active}){
   const scope=getScope();
   if(!scope||!valid.test(scope)||!valid.test(account)||!Array.isArray(entries)||!Array.isArray(approved))throw Error('Connect with your partner first.');
   const still=()=>Boolean(active()&&getScope()===scope);
   const access=async()=>{if(!still())return null;const v=grant.token(account);return v&&v===token?{token:v,scope:googleDatesScope}:null};
   const request=makeTransport?makeTransport({account,active:still}):createGooglePartnerCalendarTransport({getAccessToken:access});
   let config=record(account);
   if(!config){
    const ns=newGoogleDatesNamespace();
    if(!approved.length)throw Error('Choose a date before setting up Google Calendar.');
    config={enabled:true,pairScope:scope,namespace:ns,since:today(),approvedIds:[],calendarId:''};
    const created=await createGooglePartnerCalendar({request,namespace:ns,canCreate:still});
    const id=created?.calendarId||created?.id||created;
    if(typeof id!=='string'||!calendarIdOK.test(id)||id==='primary'||!still())throw Error('Could not set up the Loom calendar.');
    config.calendarId=id;
    save(config,account);
   }
   const old=new Set(config.approvedIds);
   const selected=new Set(approved);
   const currentIds=new Set(entries.map(entry=>entry?.id));
   for(const id of selected){if(!currentIds.has(id)&&!old.has(id))throw Error('One selected date was removed. Refresh the list.');}
   // A date that was removed can still be reconciled. Consent is saved only after a successful pass.
   const next={...config,approvedIds:[...selected]};
   const result=await createGooglePartnerDatesSync({
    request,getSettings:()=>still()?next:null,readPlans:async()=>{if(!still())throw Error('The partner connection changed.');return readPlans()},today
   }).run();
   if(!still())throw Error('The partner connection changed.');
   save(next,account);
   return {...result,changed:Boolean(result.created||result.updated||result.removed)};
  }
 };
}