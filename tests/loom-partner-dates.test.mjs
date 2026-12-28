import test from 'node:test';
import assert from 'node:assert/strict';
import {datePlanningRequest,planningDay,planningTime,resolvePlanDetail,plannedDate} from '../app/loom-date-planning.js';
import {createOwnerDateActions,clearPrivateDates} from '../app/loom-private-dates.js';
import {newShare,getCode,parseCode,encryptUpdate} from '../app/partner-crypto.js';
import {datesAccess,encryptPartnerDates,decryptPartnerDates,createPartnerDatesClient} from '../app/loom-partner-dates-client.js';
import {groupPartnerDates,makePartnerDate,partnerDateCalendar,parsePartnerDateRequest,updatePartnerDates} from '../app/loom-partner-dates-model.js';
import {calendarDateMarkers,calendarLogs} from '../app/calendar-log-icons.js';
import {blank} from '../app/model.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
const date={title:'Picnic',day:'2026-12-20',kind:'date',note:'Meet by the sea',yearly:false};
test('a calendar write in flight cannot return the old partner’s entries into a new view',async()=>{
 let pair=newShare();
 const calendar=createPartnerDatesClient({getPair:()=>pair,exchange:async action=>{
  if(action==='dates-read')return {revision:0,calendar:null};
  assert.equal(action,'dates-write');
  pair=newShare();
  return {ok:true};
 }});
 await assert.rejects(calendar.change(rows=>updatePartnerDates(rows,date,undefined,()=>crypto.randomUUID())),/connection changed/);
});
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
  if(!response.ok)throw Object.assign(Error(String(response.status)),{code:response.status===412?'not-ready':undefined});
  return await response.json();
 }
 const owner=createPartnerDatesClient({getPair:()=>pair,exchange}), reader=createPartnerDatesClient({getPair:()=>partner,exchange});
 const snapshot=await encryptUpdate(pair,{v:2,day:date.day,cycleDay:null,stage:null,energy:null});
 const publish={action:'publish',slot:pair.slot,owner:pair.owner,protocol:2,...snapshot};
 assert.equal((await call(publish)).status,200);
 await assert.rejects(reader.read,/412/);
 const saved=await owner.change(rows=>updatePartnerDates(rows,date,undefined,()=>crypto.randomUUID()));
 assert.deepEqual(await reader.read(),saved);
 const latest=await reader.change(rows=>updatePartnerDates(rows,{...date,title:'Dinner',repeat:'monthly'},saved[0].id));
 assert.deepEqual(await owner.read(),latest);
 assert.equal(latest[0].repeat,'monthly');
 assert.equal(latest[0].yearly,false);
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


test('weekly, monthly and annual schedules skip directly to the next real date',()=>{
 const entries=[
  {...date,title:'Friday dinner',day:'2025-03-07',repeat:'weekly'},
  {...date,title:'Month-end breakfast',day:'2025-01-31',repeat:'monthly'},
  {...date,title:'Leap day',day:'2024-02-29',yearly:true},
  {...date,title:'Future start',day:'2025-05-19',repeat:'weekly'},
 ];
 const result=groupPartnerDates(entries,'2025-03-14').upcoming;
 assert.deepEqual(result.map(x=>[x.title,x.occurrence]),[
  ['Friday dinner','2025-03-14'],['Month-end breakfast','2025-03-31'],
  ['Future start','2025-05-19'],['Leap day','2026-02-28']]);
 assert.equal(groupPartnerDates([entries[1]],'2025-02-27').upcoming[0].occurrence,'2025-02-28');
 assert.equal(groupPartnerDates([entries[1]],'2025-02-28').upcoming[0].days,0);
 assert.equal(groupPartnerDates([entries[1]],'2025-03-01').upcoming[0].occurrence,'2025-03-31');
 assert.equal(groupPartnerDates([entries[2]],'2028-02-28').upcoming[0].occurrence,'2028-02-29');
 assert.equal(groupPartnerDates([{...date,day:'9999-12-30',repeat:'weekly'}],'9999-12-31').past[0].occurrence,'9999-12-30');
 assert.equal(makePartnerDate({...date,yearly:true}).repeat,'yearly');
 assert.equal(makePartnerDate({...date,yearly:true,repeat:'none'}).yearly,false);
 assert.equal(makePartnerDate({...date,repeat:'yearly'}).yearly,true);
 assert.throws(()=>makePartnerDate({...date,repeat:'daily'}),/repeat/i);
});
test('calendar resolves private date-only rules far away and expands only a bounded window',()=>{
 const entries=[
  {...date,day:'2024-02-29',repeat:'yearly'},
  {...date,day:'2025-01-31',repeat:'monthly'},
  {...date,day:'2025-03-07',repeat:'weekly'},
  {...date,day:'2025-03-07',repeat:'weekly',title:'Same rule'}
 ];
 const calendar=partnerDateCalendar(entries);
 assert.equal(calendar.size,3);
 assert.equal(calendar.signature,partnerDateCalendar(entries.toReversed().map(d=>({...d,title:'Changed',note:'Private'}))).signature);
 assert.equal(calendar.signature.includes('Meet by the sea'),false);
 assert.equal(calendar.has('2025-01-30'),false);
 assert.equal(calendar.has('2025-02-28'),true);
 assert.equal(calendar.has('2025-03-29'),false);
 assert.equal(calendar.has('2030-04-30'),true);
 assert.equal(calendar.has('2025-03-14'),true);
 assert.equal(calendar.has('2025-03-15'),false);
 assert.equal(calendar.has('2025-02-30'),false);
 assert.deepEqual([...calendar.between('2025-03-10','2025-04-01')],['2025-03-14','2025-03-21','2025-03-28','2025-03-31']);
 assert.throws(()=>calendar.between('2025-01-01','2027-01-01'),/range/i);
});

test('unlinked dates read, edit and repeat locally, and linking cannot upload them',async()=>{
 const kv=new Map(),storage={getItem:k=>kv.get(k),setItem:(k,v)=>kv.set(k,v),removeItem:k=>kv.delete(k)};
 let link=null,visible=true,sharedTouches=0,sharedRows=[];
 const actions=createOwnerDateActions({storage,getLink:()=>link,allowed:()=>visible,withLock:fn=>fn(),shared:{
  read:async()=>{sharedTouches++;return sharedRows},
  save:async(value,id)=>{sharedTouches++;sharedRows=updatePartnerDates(sharedRows,value,id,()=>crypto.randomUUID());return sharedRows},
  remove:async id=>sharedRows=sharedRows.filter(x=>x.id!==id),
 }});
 assert.deepEqual(await actions.read(),[]);
 let [local]=await actions.save({...date,repeat:'weekly'});
 assert.equal(local.privateDate,true);
 assert.equal(partnerDateCalendar([local]).has('2026-12-27'),true);
 assert.equal(sharedTouches,0);
 link='sample-link';
 const again=await actions.read();
 assert.deepEqual(again,[local]);
 assert.deepEqual(await actions.readShared(),[]);
 let combined=await actions.save({...date,title:'Shared plan'});
 assert.deepEqual(combined.map(x=>x.title),['Picnic','Shared plan']);
 assert.deepEqual((await actions.readShared()).map(x=>x.title),['Shared plan']);
 combined=await actions.save({...date,title:'Still private',note:'private fixture only'},local.id,{scope:link,privateOnly:true});
 assert.equal(combined[0].title,'Still private');
 assert.ok(!JSON.stringify(await actions.readShared()).includes('private fixture only'));
 link=null;
 await assert.rejects(actions.save(date,undefined,{scope:'sample-link',privateOnly:false}),/link changed/i);
 assert.deepEqual((await actions.read()).map(x=>x.title),['Still private']);
 visible=false;
 assert.deepEqual(await actions.read(),[]);
 await assert.rejects(actions.save(date),/unavailable/i);
 visible=true;
 assert.deepEqual(await actions.remove(local.id),[]);
 assert.ok(clearPrivateDates(storage));
});

test('date planning understands a typed request and validates date, time, and place',()=>{
 const today='2026-12-12';
 assert.equal(datePlanningRequest('What is my next period date?',today),null);
 assert.equal(datePlanningRequest('Help me plan a date tonight',today).day,today);
 assert.equal(datePlanningRequest('Plan a date: Picnic tomorrow',today).title,'Picnic');
 assert.equal(planningDay('next Saturday',today),'2026-12-19');
 assert.equal(planningDay('tomorrow',today),'2026-12-13');
 assert.equal(planningTime('7:30 PM'),'19:30');
 assert.equal(planningTime('12 am'),'00:00');
 assert.equal(planningTime('7'),'');
 assert.equal(planningTime('24:00'),'');
 assert.throws(()=>resolvePlanDetail('day','2026-12-11',today),/future/);
 const item=plannedDate({title:'Dinner',day:today,time:'19:30',place:'Harbor steps'});
 assert.equal(item.time,'19:30');assert.equal(item.place,'Harbor steps');
 assert.deepEqual(makePartnerDate(item),item);
 const decorated=makePartnerDate({...item,inviteArt:'lagoon-swim',inviteTheme:'cherry'});
 assert.equal(decorated.inviteArt,'lagoon-swim');assert.equal(decorated.inviteTheme,'cherry');
 assert.equal(makePartnerDate({...item,inviteArt:'https://example.org/my-photo',inviteTheme:'constructor'}).inviteArt,undefined);
});
