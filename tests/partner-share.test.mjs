import test from 'node:test';
import assert from 'node:assert/strict';
import { newShare,getCode,parseCode,encryptUpdate,decryptUpdate } from '../app/partner-crypto.js';
import { PartnerShare,handlePartnerShare } from '../server/partner-share.mjs';
const origin='https://loom.test';
const request=(body,site=origin)=>new Request(origin+'/api/partner-share',{
 method:'POST',headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify(body)
});
function fixture(){
 const objects=new Map();
 const env={LOOM_PARTNER_RATE:{limit:async()=>({success:true})},LOOM_PARTNER_SHARE:{
  idFromName:x=>x,get:key=>{
   if(!objects.has(key)){
    const records=new Map(),storage={get:k=>records.get(k),put:(k,v)=>records.set(k,v),setAlarm:()=>{},deleteAll:()=>records.clear()};
    objects.set(key,{obj:new PartnerShare({storage,blockConcurrencyWhile:fn=>fn()}),records});
   }
   return objects.get(key).obj;
  }
 }};
 return {env,objects,call:(body,site)=>handlePartnerShare(request(body,site),env)};
}
test('partner ciphertext includes only explicitly selected fields, bound to the code',async()=>{
 const p=newShare(),code=getCode(p),viewer=parseCode(code);
 assert.equal(viewer.slot,p.slot);assert.equal(viewer.key,p.key);assert.equal(viewer.owner,undefined);
 assert.equal(parseCode('short'),null);
 const selected={mood:'Tender',help:'listen',day:'2026-12-10'};
 const a=await encryptUpdate(p,{...selected,journal:'not shared',memory:'not shared',cyclePhase:'not shared'});
 const b=await encryptUpdate(p,selected);assert.notEqual(a.iv,b.iv);
 assert.deepEqual(await decryptUpdate(viewer,a),selected);
 await assert.rejects(()=>decryptUpdate({...viewer,slot:newShare().slot},a));
 await assert.rejects(()=>decryptUpdate({...viewer,key:newShare().key},a));
 await assert.rejects(()=>encryptUpdate(p,{...selected,mood:'custom private note'}));
});
test('owner and reader are separated; revoking clears ciphertext and denies reads',async()=>{
 const {call,objects}=fixture(),p=newShare(),other=newShare();
 const selected={mood:'Steady',help:'quiet',day:'2026-12-10'};
 const blob=await encryptUpdate(p,selected);
 const publish={action:'publish',slot:p.slot,owner:p.owner,...blob};
 assert.equal((await call(publish)).status,200);
 const stored=objects.get(p.slot).records.get('share');
 assert.equal(stored.ownerHash.length,64);
 assert.equal(JSON.stringify(stored).includes(p.owner),false);
 assert.equal(JSON.stringify(stored).includes('Steady'),false);
 const read={action:'read',slot:p.slot};
 const res=await call(read);assert.equal(res.headers.get('cache-control'),'no-store');
 assert.deepEqual(await decryptUpdate(parseCode(getCode(p)),(await res.json()).snapshot),selected);
 assert.equal((await call({...publish,owner:other.owner})).status,404);
 assert.equal((await call({action:'revoke',slot:p.slot,owner:other.owner})).status,404);
 assert.equal((await call({action:'revoke',slot:p.slot,owner:p.owner})).status,200);
 assert.equal(objects.get(p.slot).records.get('share').snapshot,undefined);
 assert.equal((await call(read)).status,404);
 assert.equal((await call(publish)).status,404);
});
test('expired snapshots are hidden and oversized or cross-site requests rejected',async()=>{
 const {call,objects,env}=fixture(),p=newShare();
 const blob=await encryptUpdate(p,{mood:'Happy',help:'',day:'2026-12-10'});
 const publish={action:'publish',slot:p.slot,owner:p.owner,...blob};
 const read={action:'read',slot:p.slot};
 assert.equal((await call(read,'https://other.test')).status,403);
 assert.equal((await call({...publish,ciphertext:'A'.repeat(4000)})).status,400);
 assert.equal((await handlePartnerShare(request(read),{})).status,503);
 await call(publish);
 const slot=objects.get(p.slot),record=slot.records.get('share');
 record.snapshot.until=0;assert.deepEqual(await (await call(read)).json(),{snapshot:null});
 await slot.obj.alarm();assert.equal(record.snapshot,undefined);
 record.expires=0;assert.equal((await call(read)).status,404);
 await slot.obj.alarm();assert.equal(slot.records.size,0);
 env.LOOM_PARTNER_RATE.limit=async()=>({success:false});
 assert.equal((await call(read)).status,429);
});
