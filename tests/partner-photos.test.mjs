import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {newShare,parseCode,getCode,encryptUpdate,decryptUpdate} from '../app/partner-crypto.js';
import {createPartnerDatesClient,createWishlistClient,datesAccess,encryptPartnerEnergy,decryptPartnerEnergy} from '../app/loom-partner-dates-client.js';
import {createSharedMarkerPublisher,readSharedMarkers} from '../app/loom-shared-calendar.js';
import {sealSharedMood,openSharedMood} from '../app/loom-shared-mood.js';
import {bookClient,pageId} from '../app/loom-book-model.js';
import {blank,dateKey} from '../app/model.js';
import {sealQuizAnswer,openQuizAnswer,dailyCouplesQuestion} from '../app/loom-daily-couples-quiz.js';
import {dailyQuietGame} from '../app/loom-daily-games-model.js';
import {pigmentPalette} from '../app/loom-petal-pigments-model.js';
import {sealPigmentScore,openPigmentScore} from '../app/loom-petal-pigments-pair.js';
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

test('one pairing keeps each feature independent across concurrent writes, opt-out, republish and revoke',async()=>{
 const {publisher,env}=fixture();
 const {p,paired,a,c,db,post}=await publisher();
 const access=await datesAccess(paired),partner={...paired,access};
 const today=dateKey(),day=new Date().toISOString().slice(0,10);
 async function relay(action,pair,fields={}){
  const token=['dates-read','dates-write','dates-markers-read'].includes(action)?pair.access:pair.owner||pair.access;
  const r=await handlePartnerShare(request({action,slot:pair.slot,...(action==='read'?{}:{owner:token}),...fields},{},origin+'/api/partner-share'),env);
  assert.equal(r.headers.get('Cache-Control'),'no-store');
  if(!r.ok)throw Object.assign(Error('Relay '+r.status),{code:r.status===412?'not-ready':r.status});
  return r.json();
 }
 const local=new Map(),markers=createSharedMarkerPublisher({getPair:()=>p,exchange:relay,storage:{
  getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)
 }});
 const data=blank();
 data.periods=[{kind:'period',start:today,end:today}];
 data.calendarMarks={[today]:{sex:true}};
 data.entries[today]={notes:'Not for sharing',mood:'A private custom feeling'};
 await markers.set(true,data);
 const dates=pair=>createPartnerDatesClient({getPair:()=>pair,exchange:relay});
 const wishes=(pair,role)=>createWishlistClient({getPair:()=>pair,role,exchange:relay});
 const mine=wishes(p,'owner'),theirs=wishes(paired,'partner');
 const ownerBook=bookClient(()=>p,relay),partnerBook=bookClient(()=>paired,relay);
 const page={prompt:0,book:'Our days',text:'Breakfast at sunrise',photos:[],extra:[
  {prompt:0,book:'Dreams',template:'trip',text:'See the northern lights',photos:[]}
 ]};
 const event={id:crypto.randomUUID(),kind:'date',day,title:'Garden after dark',note:'Meet at the gate'};
 const id=crypto.randomUUID();
 await a.enable();await c.enable();
 await Promise.all([
  ownerBook.write(day,0,page),partnerBook.write(day,0,{prompt:0,text:'A page from Ember',photos:[]}),
  dates(p).change(()=>[event]),mine.add({title:'A winter picnic'}),theirs.add({title:'New sketchbook'}),
  relay('mood-write',p,await sealSharedMood(p,'owner',today,'Hopeful')),
  relay('mood-write',partner,await sealSharedMood(paired,'partner',today,'Tender')),
  relay('energy-write',partner,await encryptPartnerEnergy(paired,today,'High')),
  c.send({id,blob:photo}),a.sendMoment({id:crypto.randomUUID(),kind:'open-when',data:{theme:'after-shift',note:'A quiet invitation'}})
 ]);
 const question=dailyCouplesQuestion(day),challenge=dailyQuietGame(day);
 const score=challenge.id==='pigment'?pigmentPalette(day).map(x=>x.drops):{game:challenge.id,score:41};
 async function submit(pair,role,round){
  const packet=round==='quiz'?await sealQuizAnswer(pair,day,role,{choice:Object.keys(question.options)[0],reason:'On my mind'}):
   await sealPigmentScore(pair,day,role,score);
  return relay(round+'-submit',pair,{iv:packet.iv,ciphertext:day+'.'+packet.ciphertext});
 }
 await submit(p,'owner','quiz');await submit(partner,'partner','pigment');
 for(const [pair,round] of [[partner,'quiz'],[p,'pigment']]){
  assert.deepEqual(await relay(round+'-read',pair),{day,submitted:false,ready:false});
 }
 const answers=await submit(partner,'partner','quiz'),scores=await submit(p,'owner','pigment');
 assert.equal((await openQuizAnswer(paired,day,'owner',answers.owner)).reason,'On my mind');
 assert.equal((await openPigmentScore(p,day,'partner',scores.partner)).total,challenge.id==='pigment'?300:41);
 const summary={v:2,day:today,stage:'period-recorded',cycleDay:1,energy:null};
 await relay('publish',p,{protocol:2,resumeOnly:true,...await encryptUpdate(p,{...summary,...data.entries[today]})});
 assert.deepEqual(await decryptUpdate(paired,(await relay('read',paired)).snapshot),summary);
 assert.deepEqual(await readSharedMarkers(paired,relay),[[today,['period','sex']]]);
 assert.equal(await openSharedMood(p,'partner',today,(await relay('mood-read',p)).theirs),'Tender');
 assert.equal(await openSharedMood(paired,'owner',today,(await relay('mood-read',partner)).theirs),'Hopeful');
 assert.equal(await decryptPartnerEnergy(p,(await relay('energy-read',p)).energy,today),'High');
 assert.equal((await dates(paired).read())[0].note,event.note);
 assert.equal((await mine.read()).length,2);
 assert.deepEqual((await partnerBook.read(pageId(day,'owner'))).page,page);
 assert.equal((await ownerBook.read(pageId(day,'partner'))).page.text,'A page from Ember');
 assert.equal((await a.receive())[0].id,id);
 assert.equal((await c.receiveMoments())[0].data.note,'A quiet invitation');
 const stored=JSON.stringify([...db.values()]);
 for(const text of ['Not for sharing','A private custom feeling','A quiet invitation','A page from Ember',page.text,event.title,'On my mind','New sketchbook',p.key])
  assert.ok(!stored.includes(text));
 await markers.set(false,data);await relay('mood-clear',partner);await relay('energy-clear',partner);
 assert.equal(await readSharedMarkers(paired,relay),null);
 assert.equal((await relay('mood-read',p)).theirs,null);
 assert.equal((await relay('energy-read',p)).energy,null);
 assert.equal((await dates(paired).read())[0].id,event.id);
 assert.ok(db.has('photo:'+id));
 assert.equal((await post('revoke')).status,200);
 assert.equal(db.has('photo:'+id),false);
 assert.equal(db.has('connected-moments-v1'),false);
 assert.equal(db.has('wishlist'),false);
 assert.equal([...db.keys()].some(key=>key.startsWith('book:')),false);
 for(const read of [theirs.read,dates(paired).read,partnerBook.index,...['read','mood-read','energy-read','quiz-read','pigment-read','dates-markers-read'].map(action=>()=>relay(action,partner))])
  await assert.rejects(read,/Relay 404/);
});
