import test from 'node:test';
import assert from 'node:assert/strict';
import {decryptUpdate,newShare} from '../app/partner-crypto.js';
import {partnerSnapshot,createPartnerPublisher,publisherKey} from '../app/partner-auto-sharing.js';

const day='2026-12-10';
const records=()=>({
 settings:{mode:'cycle'},periods:[{start:day,end:day,kind:'period',id:'private-period-id'}],
 entries:{[day]:{mood:'Tender',energy:'Low',notes:'PRIVATE NOTE',symptoms:['Cramps'],desire:'Lower than usual'}},
 pills:{[day]:'taken'},memory:{name:'Private name'}
});
function fixture(){
 const items=new Map(), sent=[];
 const storage={setItem:(k,v)=>items.set(k,v),getItem:k=>items.get(k)??null,removeItem:k=>items.delete(k)};
 let date=day, time=Date.parse(day), canWork=true;
 const exchange=async(action,p,fields)=>{sent.push({action,p,fields});};
 const options={storage,exchange,now:()=>time,today:()=>date,canWork:()=>canWork};
 const publisher=createPartnerPublisher(options);
 return {storage,sent,publisher,options,date:s=>{date=s},goTime:n=>{time+=n},online:value=>{canWork=value}};
}
const unwrap=entry=>decryptUpdate(entry.p,entry.fields);
test('snapshot projects only bounded documented data; skips historic, pill and demo context',()=>{
 const data=records();
 assert.deepEqual(partnerSnapshot(data,false,day),{v:2,day,cycleDay:1,stage:'period-recorded',energy:null});
 assert.deepEqual(partnerSnapshot(data,true,day),{v:2,day,cycleDay:1,stage:'period-recorded',energy:'Low'});
 data.settings.mode='pill';
 assert.deepEqual(partnerSnapshot(data,false,day),{v:2,day,cycleDay:null,stage:null,energy:null});
 data.settings.mode='cycle';data.periods.push({start:'2026-12-11',end:'2026-12-11',kind:'bleeding'});
 assert.deepEqual(partnerSnapshot(data,true,'2026-12-11'),{v:2,day:'2026-12-11',cycleDay:2,stage:'cycle-day',energy:null});
 data.settings.discreet=true;
 assert.deepEqual(partnerSnapshot(data,true,day),{v:2,day,cycleDay:null,stage:null,energy:null});
 data.settings.demo=true;assert.equal(partnerSnapshot(data,true,day),null);
});
test('legacy and restored codes cannot opt themselves in; separate energy opt-in and live edit refresh keep other records out',async()=>{
 const f=fixture(), data=records(), p=newShare();
 f.storage.setItem(publisherKey,JSON.stringify(p));
 await f.publisher.queue(data);assert.equal(f.sent.length,0);
 await f.publisher.enable(data);assert.equal(f.sent[0].fields.resumeOnly,true);
 assert.equal((await unwrap(f.sent[0])).energy,null);
 await f.publisher.queue(data);assert.equal(f.sent.length,1);
 await f.publisher.changeEnergy(data,true);
 assert.equal((await unwrap(f.sent[1])).energy,'Low');
 data.entries[day].mood='Happy';data.entries[day].notes='DIFFERENT PRIVATE MOOD';
 await f.publisher.queue(data);assert.equal(f.sent.length,2);
 data.entries[day].energy='High';
 await f.publisher.queue(data);assert.deepEqual(await unwrap(f.sent[2]),{v:2,day,cycleDay:1,stage:'period-recorded',energy:'High'});
 await f.publisher.changeEnergy(data,false);assert.equal((await unwrap(f.sent[3])).energy,null);
 f.storage.setItem(publisherKey,JSON.stringify({...p,resumeOnly:true})); // Backup restore never includes the consent nonce.
 await f.publisher.queue(data);assert.equal(f.sent.length,4);
 const restarted=createPartnerPublisher(f.options);
 await restarted.queue(data);assert.equal(f.sent.length,4);assert.equal(restarted.status().active,false);
 await restarted.enable(data);assert.equal((await unwrap(f.sent[4])).energy,null);
});
test('new code is only shown after successful publish, and opt-out is local immediately with remote revocation queued',async()=>{
 const f=fixture(), data=records();
 f.online(false);await f.publisher.enable(data);assert.equal(f.sent.length,0);assert.equal(f.publisher.status().code,null);
 f.online(true);await f.publisher.queue(data);assert.equal(f.sent.length,1);assert.match(f.publisher.status().code,/^loom1\./u);
 f.online(false);await f.publisher.disable(data);assert.equal(f.publisher.status().active,false);assert.equal(f.publisher.status().revoking,true);
 const restarted=createPartnerPublisher(f.options);
 f.online(true);await restarted.queue(data);assert.deepEqual(f.sent.map(x=>x.action),['publish','revoke']);
 assert.equal(restarted.status().hasOwner,false);
 await restarted.queue(data);assert.equal(f.sent.length,2);
});
test('shared state refreshes on launch and day rollover, and refused old credentials never recreate a code',async()=>{
 const f=fixture(),data=records();
 await f.publisher.enable(data);assert.equal(f.sent[0].fields.resumeOnly,undefined);
 const restarted=createPartnerPublisher(f.options);
 await restarted.queue(data);assert.equal(f.sent[1].fields.resumeOnly,true);
 f.date('2026-12-11');await restarted.queue(data);
 assert.deepEqual(await unwrap(f.sent[2]),{v:2,day:'2026-12-11',cycleDay:2,stage:'cycle-day',energy:null});
 const failed=createPartnerPublisher({...f.options,exchange:async()=>{const e=Error();e.code='expired';throw e}});
 await failed.queue(data);assert.equal(failed.status().active,false);assert.equal(failed.status().hasOwner,false);
});
