import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,dateKey} from '../app/model.js';
import {createSharedMarkerPublisher,projectSharedMarkers,readSharedMarkers,sharedMarkersKey,validateSharedMarkers} from '../app/loom-shared-calendar.js';
import {datesAccess,encryptSharedMarkers,decryptSharedMarkers,decryptPartnerDates} from '../app/loom-partner-dates-client.js';
import {newShare,getCode,parseCode,encryptUpdate} from '../app/partner-crypto.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';

const dated='2026-12-11';
test('Shared calendar includes only allowable dates and masks Discreet and Sample modes',()=>{
 const data=blank();data.periods=[{start:dated,end:dated,kind:'period'}];
 data.calendarMarks={[dated]:{sex:true,ovulationEstimate:true,privateNote:'Do not leak'},'2026-03-01':{sex:true}};
 data.entries[dated]={mood:'Tender',notes:'Do not leak'};
 assert.deepEqual(projectSharedMarkers(data,dated),[[dated,['period','ovulationEstimate','sex']]]);
 assert.throws(()=>validateSharedMarkers([[dated,['mood']]]));
 data.settings.discreet=true;assert.deepEqual(projectSharedMarkers(data,dated),[]);
 data.settings.discreet=false;data.settings.demo=true;assert.deepEqual(projectSharedMarkers(data,dated),[]);
});

test('privacy changes during calendar initialization prevent obsolete markers from being published',async()=>{
 const pair=newShare(),local=new Map(),data=blank(),sent=[];
 data.calendarMarks={[dateKey()]:{sex:true}};
 const storage={getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)};
 const publisher=createSharedMarkerPublisher({getPair:()=>pair,storage,exchange:async(action,p,packet)=>{
  if(action==='dates-init')data.settings.discreet=true;
  if(action==='dates-markers-set')sent.push(packet);
  return {ok:true};
 }});
 await publisher.set(true,data);
 assert.equal(sent.length,0);
 await publisher.queue(data);
 assert.equal(sent.length,1);
 assert.deepEqual(await readSharedMarkers(pair,async()=>({markers:sent[0]})),[]);
});

test('An existing pairing does not share sex logs until opted in; only owner may publish or clear',async()=>{
 const pair=newShare(),partner=parseCode(getCode(pair)), data=blank(),day=dateKey();
 data.calendarMarks={[day]:{sex:true}};data.entries[day]={notes:'Private words'};
 const stored=new Map(),local=new Map();
 const worker=new PartnerShare({blockConcurrencyWhile:f=>f(),storage:{get:k=>stored.get(k),put:(k,v)=>stored.set(k,v),setAlarm:()=>{},deleteAll:()=>stored.clear()}});
 const url='https://loom.test/api/partner-share';
 const env={LOOM_PARTNER_RATE:{limit:()=>({success:true})},LOOM_PARTNER_SHARE:{idFromName:x=>x,get:()=>worker}};
 async function call(body){return handlePartnerShare(new Request(url,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://loom.test'},body:JSON.stringify(body)}),env)}
 async function exchange(action,p,fields){
  const owner=action==='dates-markers-read'?p.access:p.owner;
  const response=await call({action,slot:p.slot,owner,...fields});
  if(!response.ok)throw Error(String(response.status));return response.json();
 }
 const encrypted=await encryptUpdate(pair,{v:2,day,cycleDay:null,stage:null,energy:null});
 assert.equal((await call({action:'publish',slot:pair.slot,owner:pair.owner,protocol:2,...encrypted})).status,200);
 const pub=createSharedMarkerPublisher({getPair:()=>pair,exchange,storage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)}});
 await pub.queue(data);
 assert.equal(local.has(sharedMarkersKey),false);
 assert.equal(stored.get('share').markers,undefined);
 assert.equal(await readSharedMarkers(partner,exchange),null);
 await pub.set(true,data);
 assert.deepEqual(await readSharedMarkers(partner,exchange),[[day,['sex']]]);
 const blob=stored.get('share').markers;
 assert.equal(JSON.stringify(stored.get('share')).includes('Private words'),false);
 assert.equal(JSON.stringify(stored.get('share')).includes('"sex"'),false);
 await assert.rejects(decryptPartnerDates(partner,blob));
 const access=await datesAccess(partner);
 const forged=await encryptSharedMarkers(partner,[[day,['period']]]);
 assert.equal((await call({action:'dates-markers-set',slot:pair.slot,owner:access,...forged})).status,404);
 assert.equal((await call({action:'dates-markers-read',slot:pair.slot,owner:newShare().owner})).status,404);
 assert.equal((await call({action:'dates-markers-clear',slot:pair.slot,owner:access})).status,404);
 await assert.rejects(decryptSharedMarkers(newShare(),blob));
 data.calendarMarks={};await pub.queue(data);
 assert.deepEqual(await readSharedMarkers(partner,exchange),[]);
 await pub.set(false,data);
 assert.equal(await readSharedMarkers(partner,exchange),null);
 assert.equal(local.has(sharedMarkersKey),false);
 assert.notEqual(stored.get('share').snapshot,undefined,'Disabling calendar alone preserves cycle sharing');
});
