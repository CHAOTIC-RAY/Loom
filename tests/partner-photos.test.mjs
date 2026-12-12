import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {newShare,parseCode,getCode,encryptUpdate} from '../app/partner-crypto.js';
import {encryptMemoryPhoto,decryptMemoryPhoto,createPartnerMemoriesClient,partnerMemoryPhotoMaxBytes} from '../app/loom-partner-memories-client.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
import {handlePartnerPhotos,photoRequestMaxBytes,photoTtlMs} from '../server/partner-photos.mjs';
import {handlePartnerClips} from '../server/partner-clips.mjs';
const origin='https://loom.test', endpoint=origin+'/api/partner-photos';
const request=(body,headers={},url=endpoint)=>new Request(url,{method:'POST',headers:{
 Origin:origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)});
const photo=new Blob([await readFile(new URL('./fixtures/partner-memory-canvas.jpg',import.meta.url))],{type:'image/jpeg'});
const bytes=async blob=>Buffer.from(await blob.arrayBuffer());
const fixture=()=>{
 const records=new Map(), limit=[], deadlines=new Map();
 const env={LOOM_PARTNER_RATE:{limit:async x=>{limit.push(x);return {success:true}}},LOOM_PARTNER_SHARE:{
  idFromName:x=>x,get:key=>{
   if(!records.has(key)){
    const db=new Map(),storage={
     get:k=>db.get(k)==null?undefined:structuredClone(db.get(k)),
     put:(k,v)=>db.set(k,structuredClone(v)),
     delete:k=>db.delete(k),
     setAlarm:when=>deadlines.set(key,when),getAlarm:()=>deadlines.get(key)??null,
     deleteAll:()=>db.clear(),
    };
    let queue=Promise.resolve();
    records.set(key,{db,object:new PartnerShare({storage,blockConcurrencyWhile:f=>{
     const result=queue.then(f);queue=result.catch(()=>{});return result;
    }})});
   }
   return records.get(key).object;
  }
 }};
 async function publisher(){
  const p=newShare(), paired=parseCode(getCode(p));
  const b=await encryptUpdate(p,{v:2,day:'2026-12-12',cycleDay:null,stage:null,energy:null});
  const post=(action,fields={})=>handlePartnerShare(request({action,slot:p.slot,owner:p.owner,...fields},{},origin+'/api/partner-share'),env);
  assert.equal((await post('publish',{...b,protocol:2})).status,200);
  const exchange=async (action,pair,owner,fields={})=>{
   const r=await handlePartnerPhotos(request({action,slot:pair.slot,owner,...fields}),env);
   const data=await r.json();
   assert.equal(r.headers.get('Cache-Control'),'no-store');
   if(!r.ok)throw Object.assign(Error(data.error),{code:data.error,status:r.status});
   return data;
  };
  const a=createPartnerMemoriesClient({getPair:()=>p,exchange});
  const c=createPartnerMemoriesClient({getPair:()=>paired,exchange});
  return {p,paired,a,c,post,db:records.get(p.slot).db,alarm:()=>records.get(p.slot).object.alarm(),exchange};
 }
 return {env,records,publisher,limit,deadlines};
};
test('mutual opt-in, private transfer in both directions, and only post-save ack purges relay',async()=>{
 const {publisher}=fixture(), {a,c,db}=await publisher();
 assert.deepEqual(await a.status(),{enabled:false,partnerEnabled:false,ready:false});
 assert.deepEqual(await c.status(),{enabled:false,partnerEnabled:false,ready:false});
 const id=crypto.randomUUID();
 await assert.rejects(()=>a.send({id,blob:photo}));
 await assert.rejects(()=>c.enable());
 assert.deepEqual(await a.enable(),{enabled:true,partnerEnabled:false,ready:false});
 await assert.rejects(()=>a.send({id,blob:photo}));
 await c.enable();
 assert.deepEqual(await a.status(),{enabled:true,partnerEnabled:true,ready:true});
 await a.send({id,blob:photo});
 const inbound=await c.receive();
 assert.deepEqual(inbound.map(x=>[x.id,x.direction]),[[id,'received']]);
 assert.deepEqual(await bytes(inbound[0].blob),await bytes(photo));
 assert.equal((await c.receive())[0].id,id);  // no automatic ack
 assert.deepEqual(await a.receive(),[]);
 await assert.rejects(()=>a.ack(id));
 assert.ok(db.has('photo:'+id));
 await c.ack(id);await c.ack(id);
 assert.ok(!db.has('photo:'+id));
 assert.deepEqual(await c.receive(),[]);
 const opposite=crypto.randomUUID();await c.send({id:opposite,blob:photo});
 assert.equal((await a.receive())[0].id,opposite);
 assert.deepEqual(await c.receive(),[]);
});
test('ciphertext is bound to UUID, pair and sender; malformed or oversize JPEGs rejected',async()=>{
 const pair=newShare(), id=crypto.randomUUID(), buf=await bytes(photo);
 const entry=await encryptMemoryPhoto(pair,'owner',id,photo);
 assert.notEqual(entry.ciphertext,buf.toString('base64url'));
 for(const [p,side,i] of [[pair,'partner',id],[pair,'owner',crypto.randomUUID()],[newShare(),'owner',id]])
  await assert.rejects(()=>decryptMemoryPhoto(p,side,i,entry));
 assert.deepEqual(await bytes(await decryptMemoryPhoto(pair,'owner',id,entry)),buf);
 await assert.rejects(()=>encryptMemoryPhoto(pair,'owner',id,new Blob([buf],{type:'image/png'})));
 await assert.rejects(()=>encryptMemoryPhoto(pair,'owner',id,new Blob([Buffer.alloc(partnerMemoryPhotoMaxBytes+1)],{type:'image/jpeg'})));
 await assert.rejects(()=>encryptMemoryPhoto(pair,'owner',id,new Blob([Buffer.from([255,216,255,217])],{type:'image/jpeg'})));
 // EXIF APP1 is not accepted even if a caller bypasses the editor.
 const exif=Buffer.concat([buf.subarray(0,2),Buffer.from([255,225,0,8,69,120,105,102,0,0]),buf.subarray(2)]);
 await assert.rejects(()=>encryptMemoryPhoto(pair,'owner',id,new Blob([exif],{type:'image/jpeg'})));
});
test('bad callers, routes, fields and request sizes are rejected before DO work',async()=>{
 const {env,publisher,limit}=fixture(),{p,a}=await publisher();await a.enable();
 const payload={slot:p.slot,owner:p.owner,action:'photos-status'}, call=(x,h={},u=endpoint)=>handlePartnerPhotos(request(x,h,u),env);
 assert.equal((await call(payload,{Origin:'https://untrusted.test'})).status,403);
 assert.equal((await call(payload,{'Sec-Fetch-Site':'cross-site'})).status,403);
 assert.equal((await call(payload,{},endpoint+'?ref=a')).status,404);
 const before=limit.length;
 assert.equal((await call({...payload,sourceUrl:'https://x.test/a'})).status,400);
 assert.equal((await call('x'.repeat(photoRequestMaxBytes+1))).status,413);
 assert.equal((await call({...payload,action:'read'})).status,400);
 assert.equal((await call({...payload,action:['photos-status']})).status,400);
 assert.equal(limit.length,before);
 assert.equal((await call({...payload,owner:newShare().owner})).status,404);
 assert.equal((await call(payload,{Origin:'https://loom.local','X-Loom-Native':'1','Sec-Fetch-Site':'cross-site'})).status,403);
 const native=new Request(endpoint,{method:'POST',headers:{Origin:'https://loom.local','X-Loom-Native':'1','Content-Type':'application/json'},body:JSON.stringify(payload)});
 assert.equal((await handlePartnerPhotos(native,env)).status,200);
});
test('active unlink and opt-out purge undelivered photos without changing the date relay',async()=>{
 const {publisher}=fixture(),{a,c,p,db,post}=await publisher();
 await a.enable();await c.enable();
 let id=crypto.randomUUID();await a.send({id,blob:photo});
 assert.deepEqual(await c.disable(),{enabled:false,partnerEnabled:true,ready:false});
 assert.equal(db.has('photo:'+id),false);
 assert.deepEqual(await c.receive(),[]);
 await c.enable();
 id=crypto.randomUUID();await c.send({id,blob:photo});assert.ok(db.has('photo:'+id));
 assert.equal((await post('revoke')).status,200);
 assert.equal(db.has('photo:'+id),false);
 await assert.rejects(()=>a.status(),e=>e.code==='not_found');
 await assert.rejects(()=>c.status(),e=>e.code==='not_found');
});
test('retry and id collision cannot redeliver acknowledged or overwrite pending photos',async()=>{
 const {publisher}=fixture(),{a,c}=await publisher();
 await a.enable();await c.enable();
 const id=crypto.randomUUID();
 await a.send({id,blob:photo});
 await a.send({id,blob:photo}); // idempotent.
 await assert.rejects(()=>c.send({id,blob:photo}),e=>e.code==='photo_conflict');
 await c.ack(id);
 await a.send({id,blob:photo});
 assert.deepEqual(await c.receive(),[]);
});
test('retained relay copies expire within 72h or share expiry, whichever comes first',async()=>{
 const {publisher,deadlines}=fixture(),{a,c,p,db,alarm}=await publisher();
 await a.enable();await c.enable();
 const original=Date.now, t=original(), id=crypto.randomUUID();
 try{
  Date.now=()=>t;
  await a.send({id,blob:photo});
  assert.equal(db.get('photos').pending[0].until,t+photoTtlMs);
  Date.now=()=>t+photoTtlMs+1;
  assert.deepEqual(await c.receive(),[]);
  assert.ok(!db.has('photo:'+id));
  const nearEnd=crypto.randomUUID();
  const expiration=Date.now()+6000;
  const share=db.get('share');share.expires=expiration;db.set('share',share);
  await a.send({id:nearEnd,blob:photo});
  assert.equal(db.get('photos').pending[0].until,expiration);
  assert.equal(deadlines.get(p.slot),Date.now()+1); // expired cycle snapshot gets cleaned first
  Date.now=()=>expiration-5998;
  await alarm();
  assert.equal(db.get('share').snapshot,undefined);
  assert.equal(deadlines.get(p.slot),expiration);
  Date.now=()=>expiration+1;
  await alarm();
  assert.equal(db.size,0);
 }finally{Date.now=original}
});

test('clip uploads require preauthorization and mutual consent without changing photo reads',async()=>{
 const {env,publisher}=fixture(),{a,c,p,db,post}=await publisher();
 const clipEndpoint=origin+'/api/partner-clips';
 const call=(action,body={},token=p.owner,headers={})=>request(body,{
  'X-Loom-Clip-Slot':p.slot,'X-Loom-Clip-Token':token,'X-Loom-Clip-Action':action,...headers
 },clipEndpoint);
 const uid=crypto.randomUUID();
 const envelope={iv:'a'.repeat(16),ciphertext:uid+'.'+'a'.repeat(280000)};
 const outsider=call('clips-send',envelope,newShare().owner);
 const disabled=call('clips-send',envelope);
 assert.ok([404,412].includes((await handlePartnerClips(outsider,env)).status));
 assert.equal(outsider.bodyUsed,false);
 assert.equal((await handlePartnerClips(disabled,env)).status,412);
 assert.equal(disabled.bodyUsed,false);
 await a.enable();await c.enable();
 const outsiderWithConsent=call('clips-send',envelope,newShare().owner);
 assert.equal((await handlePartnerClips(outsiderWithConsent,env)).status,404);
 assert.equal(outsiderWithConsent.bodyUsed,false);
 const oversize=call('clips-send',{...envelope,ciphertext:uid+'.'+'a'.repeat(500000)});
 assert.equal((await handlePartnerClips(oversize,env)).status,413);
 const crossSite=call('clips-send',envelope,p.owner,{'Sec-Fetch-Site':'cross-site'});
 assert.equal((await handlePartnerClips(crossSite,env)).status,403);
 assert.equal(crossSite.bodyUsed,false);
 const sent=await handlePartnerClips(call('clips-send',envelope),env);
 assert.equal(sent.status,200);const first=await sent.json();
 assert.equal(db.get('photo:'+uid).ciphertext.length,280000);
 assert.deepEqual(await (await handlePartnerClips(call('clips-send',envelope),env)).json(),first);
 assert.deepEqual(await c.receive(),[]);
 await assert.rejects(()=>c.ack(uid));assert.ok(db.has('photo:'+uid));
 assert.equal((await handlePartnerClips(call('clips-read',{ciphertext:uid}),env)).status,404);
 let token;const recording=createPartnerMemoriesClient({
  getPair:()=>parseCode(getCode(p)),exchange:(action,_pair,auth)=>{token=auth;return Promise.resolve({enabled:true,partnerEnabled:true,ready:true})}
 });
 await recording.status();
 assert.deepEqual((await (await handlePartnerClips(call('clips-list',{},token),env)).json()).items.map(x=>x.id),[uid]);
 const received=await handlePartnerClips(call('clips-read',{ciphertext:uid},token),env);
 assert.equal(received.status,200);assert.equal(received.headers.get('Cache-Control'),'no-store');
 assert.equal((await received.json()).envelope.ciphertext.length,280000);
 assert.equal((await handlePartnerClips(call('clips-ack',{ciphertext:uid},token),env)).status,200);
 assert.ok(!db.has('photo:'+uid));
 const newId=crypto.randomUUID();
 assert.equal((await handlePartnerClips(call('clips-send',{...envelope,ciphertext:newId+envelope.ciphertext.slice(36)}),env)).status,200);
 await post('revoke');
 assert.ok(!db.has('photo:'+newId));
 assert.equal((await handlePartnerClips(call('clips-list',{},token),env)).status,404);
});

test('connected moments are direction-bound, never require an open receipt, and purge on opt-out',async()=>{
 const {publisher}=fixture(),{a,c,db,post}=await publisher();
 const id=crypto.randomUUID(),kind='open-when',data={theme:'after-shift',note:'Fictional test note'};
 await a.enable();await assert.rejects(a.sendMoment({id,kind,data}));
 await c.enable();assert.deepEqual(await c.receiveMoments(),[]);
 await a.sendMoment({id,kind,data});
 assert.equal(JSON.stringify(db.get('connected-moments-v1')).includes(data.note),false);
 assert.deepEqual(await a.receiveMoments(),[]);
 const incoming=await c.receiveMoments();assert.equal(incoming.length,1);assert.deepEqual(incoming[0].data,data);
 assert.equal((await c.receiveMoments())[0].id,id);
 await assert.rejects(a.ackMoment(id));
 await c.ackMoment(id);await c.ackMoment(id);
 assert.deepEqual(await c.receiveMoments(),[]);
 assert.equal(db.get('connected-moments-v1').rows[0].envelope,null);
 await c.sendMoment({id:crypto.randomUUID(),kind:'nudge',data:{}});
 await assert.rejects(c.sendMoment({id:crypto.randomUUID(),kind:'nudge',data:{}}),e=>e.code==='nudge_wait');
 assert.equal((await a.receiveMoments())[0].kind,'nudge');
 await c.disable();assert.equal(db.has('connected-moments-v1'),false);
 await c.enable();await c.sendMoment({id:crypto.randomUUID(),kind:'nudge',data:{}});
 assert.equal((await post('revoke')).status,200);assert.equal(db.has('connected-moments-v1'),false);
});
