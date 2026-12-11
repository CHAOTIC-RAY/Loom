import test from 'node:test';
import assert from 'node:assert/strict';
import {newShare,getCode,parseCode,encryptUpdate} from '../app/partner-crypto.js';
import {datesAccess,encryptPartnerDates,decryptPartnerDates,createPartnerDatesClient} from '../app/loom-partner-dates-client.js';
import {groupPartnerDates,makePartnerDate,parsePartnerDateRequest,updatePartnerDates} from '../app/loom-partner-dates-model.js';
import {calendarDateMarkers,calendarLogs} from '../app/calendar-log-icons.js';
import {blank} from '../app/model.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
const date={title:'Picnic',day:'2026-12-20',kind:'date',note:'Meet by the sea',yearly:false};
test('calendar shows upcoming and past dates, with leap day anniversary policy',()=>{
 const rows=[date,{...date,title:'Old',day:'2026-12-01'},{...date,title:'Leap day',day:'2024-02-29',kind:'anniversary',yearly:true}];
 const {upcoming,past}=groupPartnerDates(rows,'2026-12-19');
 assert.deepEqual(upcoming.map(row=>[row.title,row.occurrence,row.days]),[['Picnic','2026-12-20',1],['Leap day','2027-02-28',71]]);
 assert.equal(past[0].title,'Old');
 assert.throws(()=>makePartnerDate({...date,day:'2026-02-30'}));
 assert.deepEqual(parsePartnerDateRequest('Log date night: Picnic yesterday','2026-12-19'),{title:'Picnic',day:'2026-12-18',kind:'date',planning:false});
 assert.equal(parsePartnerDateRequest('Plan a date night tomorrow','2026-12-19').planning,true);
 assert.equal(parsePartnerDateRequest('Show how to plan a day','2026-12-19'),null);
});
test('both partners can edit encrypted dates, an unlinked device cannot, and stale revisions fail',async()=>{
 const pair=newShare(), partner=parseCode(getCode(pair)), state=new Map();
 const instance=new PartnerShare({blockConcurrencyWhile:f=>f(),storage:{get:k=>state.get(k),put:(k,v)=>state.set(k,v),setAlarm:()=>{},deleteAll:()=>state.clear()}});
 const url='https://loom.test/api/partner-share';
 const env={LOOM_PARTNER_RATE:{limit:()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:x=>x,get:()=>instance}};
 async function call(body){return handlePartnerShare(new Request(url,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://loom.test'},body:JSON.stringify(body)}),env)}
 async function exchange(action,p,fields){
  const owner=['dates-read','dates-write'].includes(action)?p.access:p.owner;
  const response=await call({action,slot:p.slot,owner,...fields});
  if(!response.ok)throw Error(String(response.status));
  return await response.json();
 }
 const owner=createPartnerDatesClient({getPair:()=>pair,exchange}), reader=createPartnerDatesClient({getPair:()=>partner,exchange});
 const snapshot=await encryptUpdate(pair,{v:2,day:date.day,cycleDay:null,stage:null,energy:null});
 const publish={action:'publish',slot:pair.slot,owner:pair.owner,protocol:2,...snapshot};
 assert.equal((await call(publish)).status,200);
 await assert.rejects(reader.read,/412/);
 const saved=await owner.change(rows=>updatePartnerDates(rows,date,undefined,()=>crypto.randomUUID()));
 assert.deepEqual(await reader.read(),saved);
 const latest=await reader.change(rows=>updatePartnerDates(rows,{...date,title:'Dinner'},saved[0].id));
 assert.deepEqual(await owner.read(),latest);
 assert.equal((await call(publish)).status,200);
 assert.deepEqual(await reader.read(),latest);
 assert.equal(JSON.stringify([...state.values()]).includes('Dinner'),false);
 assert.equal(JSON.stringify([...state.values()]).includes('Meet by the sea'),false);
 const stale=await encryptPartnerDates(pair,saved);
 const access=await datesAccess(pair);
 assert.equal((await call({action:'dates-write',slot:pair.slot,owner:access,...stale,ciphertext:'1.'+stale.ciphertext})).status,409);
 assert.equal((await call({action:'dates-read',slot:pair.slot,owner:newShare().owner})).status,404);
 await assert.rejects(decryptPartnerDates({...partner,key:newShare().key},stale));
 assert.equal((await call({action:'revoke',slot:pair.slot,owner:pair.owner})).status,200);
 await assert.rejects(reader.read,/404/);
 assert.equal(state.get('share').calendar,undefined);
});
test('a linked date marker coexists with a local-only sex marker, and both hide in private mode',()=>{
 const d=blank();d.calendarMarks={[date.day]:{sex:true}};d.partnerDateDays=new Set([date.day]);
 assert.deepEqual(calendarDateMarkers(d,date.day),['sex','partnerDate']);
 assert.deepEqual(calendarLogs(d,date.day).map(row=>row.label),['Sex logged','Partner date']);
 assert.deepEqual(calendarDateMarkers(d,date.day,{privateHome:true}),[]);
});
