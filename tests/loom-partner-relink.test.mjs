import test from 'node:test';
import assert from 'node:assert/strict';
import {newShare,parseCode,getCode,encryptUpdate} from '../app/partner-crypto.js';
import {createPartnerPublisher,publisherKey,expiredKey} from '../app/partner-auto-sharing.js';
import {carryPartnerCheckIn,clearHistory,createReconnection,verifyReconnection,prepareHistory,rememberShared,readHistory} from '../app/loom-partner-relink.js';
import {restorePartnerConnection} from '../app/partner-connection-backup.js';
import {createPartnerDatesClient,createWishlistClient,planHistory} from '../app/loom-partner-dates-client.js';
import {saveDisconnectedHistory,savedHistorySlot,disconnectedHistory,eraseSavedPlans,hasSavedPlans} from '../app/loom-partner-relink.js';

const reader=pair=>parseCode(getCode(pair));
function local(){
 const rows=new Map([['journal','keep']]);
 return {rows,getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
}
const snapshot={v:2,day:'2026-12-20',stage:null,cycleDay:null,energy:null};
const dates=[{title:'Our anniversary',day:'2026-12-21'}],wishes=[{title:'Picnic',done:true}];

test('unlinked history works without relay credentials, stays role-bound and cannot follow a new partner',async()=>{
 for(const side of ['owner','partner']){
  const storage=local(),other=side==='owner'?'partner':'owner';
  const pair=side==='owner'?newShare():reader(newShare());
  let active=pair,expired=null;
  const open=()=>planHistory(side,()=>active,()=>expired,storage);
  await rememberShared(pair,'dates',dates,()=>true,storage);
  await rememberShared(pair,'wishes',wishes,()=>true,storage);
  assert.deepEqual(await open()('dates'),[]);
  assert.deepEqual(await open()('dates',true),dates);
  active=null;expired=pair;
  assert.deepEqual(await open()('wishes'),wishes);
  await saveDisconnectedHistory(pair,()=>true,storage);
  expired=null;
  const stored=JSON.stringify([...storage.rows]);
  for(const value of [pair.key,pair.owner,pair.reader,'Picnic','Our anniversary'].filter(Boolean))assert.ok(!stored.includes(value));
  assert.equal(savedHistorySlot(side,storage),pair.slot);
  assert.equal(savedHistorySlot(other,storage),null);
  assert.deepEqual(await disconnectedHistory(other,storage),[]);
  const saved=open();
  assert.deepEqual(await saved('dates'),dates);
  assert.deepEqual(await saved('wishes'),wishes);
  const reading=saved('dates');
  active=side==='owner'?newShare():reader(newShare());
  assert.deepEqual(await reading,[]);
  assert.deepEqual(await open()('wishes',true),[]);
  assert.equal(hasSavedPlans(side,storage),true);
  eraseSavedPlans(side,pair.slot,storage);
  assert.equal(hasSavedPlans(side,storage),false);
  assert.equal(savedHistorySlot(side,storage),pair.slot);
  assert.deepEqual(await disconnectedHistory(side,storage),[]);
  clearHistory(side,storage);
  assert.equal(savedHistorySlot(side,storage),null);
  assert.deepEqual(await disconnectedHistory(side,storage),[]);
 }
});

test('keeping a copy does not weaken revocation or store access to the previous link',async()=>{
 const storage=local(),actions=[],data={settings:{}};
 const publisher=createPartnerPublisher({storage,exchange:async action=>{actions.push(action);return {}}});
 await publisher.enable(data);
 const pair=JSON.parse(storage.getItem(publisherKey));
 await rememberShared(pair,'dates',dates,()=>true,storage);
 await assert.rejects(saveDisconnectedHistory(pair,()=>false,storage),/changed/);
 assert.equal(savedHistorySlot('owner',storage),null);
 await saveDisconnectedHistory(pair,()=>true,storage);
 await publisher.disable(data,{keepLocal:true});
 assert.deepEqual(actions,['publish','revoke']);
 assert.equal(publisher.status().hasOwner,false);
 assert.equal(publisher.expired(),null);
 assert.deepEqual(await disconnectedHistory('owner',storage),[{dates,wishes:[]}]);
 assert.deepEqual(await readHistory(pair,storage,true),[]);
});
test('renewal needs the previous reader key and a live verified snapshot, and never discloses owner credentials',async()=>{
 const before=newShare(),after=newShare();
 const code=await createReconnection(before,after);
 assert.equal(parseCode(code),null);
 assert.ok(!code.includes(after.owner)&&!code.includes(after.key));
 let reads=0;
 const exchange=async(action,pair)=>{
  reads++;assert.equal(action,'read');assert.deepEqual(pair,reader(after));
  return {snapshot:await encryptUpdate(after,snapshot)};
 };
 await assert.rejects(verifyReconnection(reader(newShare()),code,exchange),/match/);
 await assert.rejects(verifyReconnection(reader(before),getCode(after),exchange),/match/);
 await assert.rejects(verifyReconnection(reader(before),code.slice(0,25)+(code[25]==='A'?'B':'A')+code.slice(26),exchange),/match/);
 assert.equal(reads,0);
 await assert.rejects(verifyReconnection(reader(before),code,async()=>({})),/refresh/);
 await assert.rejects(verifyReconnection(reader(before),code,async()=>({snapshot:await encryptUpdate(before,snapshot)})));
 assert.deepEqual(await verifyReconnection(reader(before),code,exchange),reader(after));
 assert.equal(reads,1);
});

test('publisher stops on expiry, requires explicit renewal and keeps only local encrypted history',async()=>{
 const storage=local(),sent=[],data={settings:{}};
 let now=1000,expired=false;
 const options={storage,now:()=>now,exchange:async(action,pair,fields)=>{
  if(expired)throw Object.assign(Error(),{code:'expired'});
  sent.push({action,pair,fields});return {expires:now+100};
 }};
 const publisher=createPartnerPublisher(options);
 await publisher.enable(data);
 await publisher.changeEnergy(data,true);
 const before=JSON.parse(storage.getItem(publisherKey));
 await rememberShared(before,'dates',dates,()=>true,storage);
 await rememberShared(before,'wishes',wishes,()=>true,storage);
 assert.ok(!JSON.stringify([...storage.rows]).includes('Picnic'));
 now+=101;expired=true;
 await publisher.queue(data);
 assert.equal(publisher.status().hasOwner,false);
 assert.equal(publisher.status().canReconnect,true);
 assert.equal(storage.getItem(expiredKey),getCode(before));
 const reopened=createPartnerPublisher(options);
 await reopened.enable(data);
 assert.equal(reopened.status().hasOwner,false);
 await assert.rejects(restorePartnerConnection(storage,{version:1,role:'publisher',code:getCode(before),owner:before.owner},'publisher',async()=>{}),/Disconnect/);
 expired=false;
 await reopened.reconnect(data);
 const after=JSON.parse(storage.getItem(publisherKey));
 assert.notEqual(after.slot,before.slot);
 assert.equal(storage.getItem(expiredKey),null);
 assert.equal(reopened.status().energy,false);
 assert.equal(sent.at(-1).fields.resumeOnly,undefined);
 assert.equal(sent.at(-1).fields.invitation,undefined);
 assert.deepEqual(await verifyReconnection(reader(before),reopened.status().invitation,async()=>({snapshot:sent.at(-1).fields})),reader(after));
 assert.deepEqual(await readHistory(after,storage),[{dates,wishes}]);
 assert.deepEqual(await readHistory(newShare(),storage),[]);
 await reopened.disable(data);
 assert.deepEqual(await readHistory(after,storage,true),[]);
 assert.equal(storage.getItem('journal'),'keep');
});

test('reader history survives further renewals and empty fresh sync, and clears on disconnect',async()=>{
 const storage=local(),before=reader(newShare()),after=reader(newShare()),third=reader(newShare());
 await rememberShared(before,'wishes',wishes,()=>true,storage);
 await rememberShared(before,'dates',dates,()=>false,storage);
 (await prepareHistory(before,after,storage))();
 await rememberShared(after,'wishes',[],()=>true,storage);
 await rememberShared(after,'dates',dates,()=>true,storage);
 (await prepareHistory(after,third,storage))();
 assert.deepEqual(await readHistory(third,storage),[{dates,wishes:[]},{dates:[],wishes}]);
 clearHistory('partner',storage);
 assert.equal(storage.rows.size,1);
});

test('forgetting an expired link while renewal is pending prevents replacement',async()=>{
 const storage=local();
 storage.setItem(expiredKey,getCode(newShare()));
 const publisher=createPartnerPublisher({storage,exchange:async()=>assert.fail()});
 const pending=publisher.reconnect({settings:{}});
 publisher.disable({});
 await assert.rejects(pending,/changed/);
 assert.equal(storage.getItem(expiredKey),null);
 assert.equal(publisher.status().hasOwner,false);
});

test('live clients retain only successfully synced shared fields and replace deleted items',async t=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),storage=local();
 Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage});
 const pair=newShare(),getPair=()=>pair;
 const exchange=async(action,p,fields)=>{
  if(action==='dates-read')return {revision:0};
  if(action==='dates-write')return {revision:1};
  if(action==='wishlist-write'){
   const [id,,ciphertext]=fields.ciphertext.split('.');
   return {items:[{id,author:'owner',version:1,content:{version:1,iv:fields.iv,ciphertext}}]};
  }
  if(action==='wishlist-remove')return {items:[]};
  assert.fail(action);
 };
 const tracker=createPartnerDatesClient({getPair,exchange});
 const list=createWishlistClient({role:'owner',getPair,exchange});
 await tracker.change(()=>[{...dates[0],kind:'date',id:crypto.randomUUID(),privateField:'private'}]);
 const [wish]=await list.add({title:'Picnic',privateField:'private'});
 const [saved]=await readHistory(pair,storage,true);
 assert.equal(saved.dates[0].title,dates[0].title);
 assert.equal(saved.dates[0].privateField,undefined);
 assert.deepEqual(saved.wishes,[wish]);
 await list.remove(wish);
 assert.deepEqual((await readHistory(pair,storage,true))[0].wishes,[]);
});

test('renewal carries private check-ins but does not queue a mood or energy share',()=>{
 const before=reader(newShare()),after=reader(newShare()),storage=local();
 const mood='loom-partner-private-mood:',energy='loom-partner-energy-v1:';
 storage.setItem(mood+before.slot,JSON.stringify({day:snapshot.day,mood:'Soft-hearted'}));
 storage.setItem(energy+before.slot,JSON.stringify({day:snapshot.day,energy:'Low'}));
 carryPartnerCheckIn(before,after,storage);
 assert.deepEqual(JSON.parse(storage.getItem(energy+after.slot)),{day:snapshot.day,energy:'Low',private:true});
 assert.equal(JSON.parse(storage.getItem(mood+after.slot)).mood,'Soft-hearted');
 assert.equal(storage.getItem(mood+before.slot),null);
 assert.equal(storage.rows.size,3);
});
