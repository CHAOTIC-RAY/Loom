import test from 'node:test';
import assert from 'node:assert/strict';
import { newShare,getCode,parseCode,encryptUpdate,decryptUpdate } from '../app/partner-crypto.js';
import {dailyCouplesQuestion,sealQuizAnswer,openQuizAnswer} from '../app/loom-daily-couples-quiz.js';
import {datesAccess,encryptPartnerEnergy,decryptPartnerEnergy} from '../app/loom-partner-dates-client.js';
import { PartnerShare,handlePartnerShare } from '../server/partner-share.mjs';
import { sealSharedMood,openSharedMood,moodCardModel } from '../app/loom-shared-mood.js';
const origin='https://loom.test';
const update={v:2,day:'2026-12-10',cycleDay:2,stage:'period-recorded',energy:'Low'};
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
 const selected=update;
 const a=await encryptUpdate(p,{...selected,journal:'not shared',memory:'not shared',mood:'not shared'});
 const b=await encryptUpdate(p,selected);assert.notEqual(a.iv,b.iv);
 assert.deepEqual(await decryptUpdate(viewer,a),selected);
 await assert.rejects(()=>decryptUpdate({...viewer,slot:newShare().slot},a));
 await assert.rejects(()=>decryptUpdate({...viewer,key:newShare().key},a));
 await assert.rejects(()=>encryptUpdate(p,{...selected,energy:'custom private note'}));
});
test('owner and reader are separated; revoking clears ciphertext and denies reads',async()=>{
 const {call,objects}=fixture(),p=newShare(),other=newShare();
 const selected=update;
 const blob=await encryptUpdate(p,selected);
 const publish={action:'publish',slot:p.slot,owner:p.owner,protocol:2,...blob};
 assert.equal((await call(publish)).status,200);
 const stored=objects.get(p.slot).records.get('share');
 assert.equal(stored.ownerHash.length,64);
 assert.equal(JSON.stringify(stored).includes(p.owner),false);
 assert.equal(JSON.stringify(stored).includes('period-recorded'),false);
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
 const blob=await encryptUpdate(p,update);
 const publish={action:'publish',slot:p.slot,owner:p.owner,protocol:2,...blob};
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

test('a restored publisher can update but cannot recreate an expired or revoked slot', async () => {
 const {call,objects}=fixture(), p=newShare();
 const blob=await encryptUpdate(p,update);
 const publish={action:'publish',slot:p.slot,owner:p.owner,protocol:2,...blob};
 assert.equal((await call({...publish,resumeOnly:true})).status,404);
 assert.equal((await call(publish)).status,200);
 assert.equal((await call({...publish,resumeOnly:true})).status,200);
 assert.equal((await call({action:'revoke',slot:p.slot,owner:p.owner})).status,200);
 assert.equal((await call({...publish,resumeOnly:true})).status,404);
 const {obj,records}=objects.get(p.slot);
 records.get('share').expires=0;
 await obj.alarm();
 assert.equal(records.size,0);
 assert.equal((await call({...publish,resumeOnly:true})).status,404);
});

test('native partner sharing accepts only the native origin/header combination and keeps Web restrictions and server rate limits',async()=>{
 const {env}=fixture(),p=newShare();
 const payload={action:'publish',slot:p.slot,owner:p.owner,protocol:2,...await encryptUpdate(p,update)};
 const call=(body,{origin='https://loom.local',marker='1',fetchSite=null,method='POST'}={})=>handlePartnerShare(new Request('https://loom.test/api/partner-share',{
  method,headers:{Origin:origin,'Content-Type':'application/json',...(marker===null?{}:{'X-Loom-Native':marker}),...(fetchSite===null?{}:{'Sec-Fetch-Site':fetchSite})},
  ...(method==='POST'?{body:JSON.stringify(body)}:{})
 }),env);
 const response=await call(payload);
 assert.equal(response.status,200);
 assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);
 const read={action:'read',slot:p.slot};
 assert.equal((await call(read,{origin:'https://loom.test',marker:null,fetchSite:'same-origin'})).status,200);
 for(const opts of [{marker:null},{marker:'2'},{fetchSite:'cross-site'},{fetchSite:'same-origin'},{origin:'https://elsewhere.test'}])assert.equal((await call(read,opts)).status,403);
 assert.equal((await call(read,{method:'OPTIONS'})).status,405);
 env.LOOM_PARTNER_RATE.limit=async()=>({success:false});
 assert.equal((await call(read)).status,429);
});

test('old publish payloads are rejected, old stored updates are withheld, and revoke beats an unconfirmed first publish',async()=>{
 const {call,objects}=fixture(),p=newShare();
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const enc=x=>Buffer.from(x).toString('base64url');
 const raw=Uint8Array.from(atob(p.key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']);
 const encText=new TextEncoder(),plain=encText.encode(JSON.stringify({mood:'Tender',help:'listen',day:'2026-12-10'}));
 const legacy={iv:enc(iv),ciphertext:enc(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encText.encode('loom-partner-v1:'+p.slot)},key,plain))};
 assert.equal(await decryptUpdate(p,legacy),null);
 const body={action:'publish',slot:p.slot,owner:p.owner,...legacy};
 assert.equal((await call(body)).status,400);
 const ready={...body,...await encryptUpdate(p,update),protocol:2};
 assert.equal((await call({...ready,mood:'Tender'})).status,400);
 assert.equal((await call(ready)).status,200);
 const records=objects.get(p.slot).records;
 records.get('share').snapshot={...legacy,until:Date.now()+100000};
 assert.deepEqual(await (await call({action:'read',slot:p.slot})).json(),{snapshot:null});
 const newKey=newShare();
 assert.equal((await call({action:'revoke',slot:newKey.slot,owner:newKey.owner})).status,200);
 assert.equal((await call({...ready,slot:newKey.slot,owner:newKey.owner})).status,404);
});

test('partner can share and remove an encrypted energy level; both linked roles can read the encrypted value',async()=>{
 const {call,objects}=fixture(),p=newShare(),viewer=parseCode(getCode(p)),access=await datesAccess(viewer);
 const {slot,owner}=p,day='2026-12-10';
 const read={action:'energy-read',slot,owner},write={action:'energy-write',slot,owner:access,...await encryptPartnerEnergy(viewer,day,'High')};
 const clear={action:'energy-clear',slot,owner:access};
 assert.equal((await call({action:'publish',slot,owner,protocol:2,...await encryptUpdate(p,update)})).status,200);
 assert.equal((await call(write)).status,412);
 assert.equal((await call({action:'dates-init',slot,owner,ciphertext:access})).status,200);
 assert.equal((await call({...write,owner})).status,404);
 assert.equal((await call({...write,journal:'should not be accepted'})).status,400);
 assert.equal((await call({...write,ciphertext:'x'.repeat(641)})).status,400);
 assert.equal((await call(write)).status,200);
 const record=objects.get(slot).records.get('share');
 assert.ok(!JSON.stringify(record.partnerEnergy).includes('High'));
 assert.equal((await call({...read,owner:newShare().owner})).status,404);
 const readBack=await call({...read,owner:access});
 assert.equal(readBack.status,200);
 assert.equal(await decryptPartnerEnergy(viewer,(await readBack.json()).energy,day),'High');
 const packet=(await (await call(read)).json()).energy;
 assert.equal(await decryptPartnerEnergy(p,packet,day),'High');
 assert.equal(await decryptPartnerEnergy(p,packet,'2026-12-11'),null);
 await assert.rejects(decryptPartnerEnergy(newShare(),packet,day));
 record.partnerEnergy.until=0;
 assert.equal((await (await call(read)).json()).energy,null);
 assert.equal((await call(write)).status,200);
 assert.equal((await call(clear)).status,200);
 assert.equal((await (await call({...read,owner:access})).json()).energy,null);
 assert.equal((await (await call(read)).json()).energy,null);
 assert.equal((await call(write)).status,200);
 assert.equal((await call({action:'revoke',slot,owner})).status,200);
 assert.equal((await call(read)).status,404);
 assert.equal((await call(write)).status,404);
});

test('daily quiz never reveals ciphertext until both roles submit the same day',async()=>{
 const {call,objects}=fixture(),p=newShare(),viewer=parseCode(getCode(p)),access=await datesAccess(viewer);
 const {slot,owner}=p,day=new Date().toISOString().slice(0,10);
 const [first,second]=Object.keys(dailyCouplesQuestion(day).options);
 const ownerAnswer={choice:first,reason:'I want a little time together.'},partnerAnswer={choice:second,reason:'It feels more relaxing.'};
 const envelopeA=await sealQuizAnswer(p,day,'owner',ownerAnswer),envelopeB=await sealQuizAnswer(viewer,day,'partner',partnerAnswer);
 const bodyA={action:'quiz-submit',slot,owner,iv:envelopeA.iv,ciphertext:day+'.'+envelopeA.ciphertext};
 const bodyB={action:'quiz-submit',slot,owner:access,iv:envelopeB.iv,ciphertext:day+'.'+envelopeB.ciphertext};
 const readA={action:'quiz-read',slot,owner},readB={...readA,owner:access};
 assert.equal((await call({action:'publish',slot,owner,protocol:2,...await encryptUpdate(p,update)})).status,200);
 assert.equal((await call({action:'dates-init',slot,owner,ciphertext:access})).status,200);
 assert.deepEqual(await (await call(readA)).json(),{day,submitted:false,ready:false});
 assert.equal((await call({...bodyA,ciphertext:'2000-01-01.'+envelopeA.ciphertext})).status,409);
 assert.deepEqual(await (await call(bodyA)).json(),{day,submitted:true,ready:false});
 assert.deepEqual(await (await call(readB)).json(),{day,submitted:false,ready:false});
 assert.equal((await call({...readB,owner:newShare().owner})).status,404);
 const row=objects.get(slot).records.get('share').quiz;
 assert.ok(!JSON.stringify(row).includes(ownerAnswer.reason));
 const revealed=await (await call(bodyB)).json();
 assert.equal(revealed.ready,true);
 assert.deepEqual(await openQuizAnswer(viewer,day,'owner',revealed.owner),{id:dailyCouplesQuestion(day).id,...ownerAnswer});
 assert.deepEqual(await openQuizAnswer(p,day,'partner',revealed.partner),{id:dailyCouplesQuestion(day).id,...partnerAnswer});
 await assert.rejects(openQuizAnswer(p,day,'owner',revealed.partner));
 const instead=await sealQuizAnswer(p,day,'owner',partnerAnswer);
 await call({...bodyA,iv:instead.iv,ciphertext:day+'.'+instead.ciphertext});
 assert.deepEqual((await (await call(readA)).json()).owner,envelopeA);
 const record=objects.get(slot).records.get('share');
 record.quiz.day='2000-01-01';
 assert.deepEqual(await (await call(readA)).json(),{day,submitted:false,ready:false});
 await call({action:'revoke',slot,owner});
 assert.equal((await call(readB)).status,404);
});

test('shared mood is explicit, role-bound, encrypted, independently removable and expiring',async()=>{
 const {call,objects}=fixture(),p=newShare(),viewer=parseCode(getCode(p)),access=await datesAccess(viewer);
 const day='2026-12-10',slot=p.slot,owner=p.owner;
 const publish=()=>call({action:'publish',slot,owner,protocol:2,...fixtureBlob});
 const fixtureBlob=await encryptUpdate(p,update);
 assert.equal((await publish()).status,200);
 const read=who=>({action:'mood-read',slot,owner:who});
 assert.equal((await call(read(owner))).status,412);
 assert.equal((await call({action:'dates-init',slot,owner,ciphertext:access})).status,200);
 assert.deepEqual(await (await call(read(owner))).json(),{mine:null,theirs:null});
 const pia=await sealSharedMood(p,'owner',day,'Hopeful'),ember=await sealSharedMood(viewer,'partner',day,'Tender');
 const write=(who,packet)=>call({action:'mood-write',slot,owner:who,...packet});
 assert.equal((await write(newShare().owner,pia)).status,404);
 assert.equal((await call({action:'mood-write',slot,owner,...pia,privateNote:'do not transmit'})).status,400);
 assert.equal((await write(owner,pia)).status,200);
 assert.equal((await write(access,ember)).status,200);
 const ownerRead=await (await call(read(owner))).json(),partnerRead=await (await call(read(access))).json();
 assert.equal(await openSharedMood(p,'owner',day,ownerRead.mine),'Hopeful');
 assert.equal(await openSharedMood(viewer,'owner',day,partnerRead.theirs),'Hopeful');
 assert.equal(await openSharedMood(p,'partner',day,ownerRead.theirs),'Tender');
 assert.equal(await openSharedMood(viewer,'partner',day,partnerRead.mine),'Tender');
 await assert.rejects(openSharedMood(p,'owner',day,ownerRead.theirs));
 await assert.rejects(openSharedMood(newShare(),'owner',day,ownerRead.mine));
 assert.equal(await openSharedMood(p,'owner','2026-12-11',ownerRead.mine),null);
 await assert.rejects(sealSharedMood(p,'owner',day,'private custom sentence'));
 const stored=objects.get(slot).records.get('share');
 assert.ok(!JSON.stringify(stored.moods).includes('Hopeful'));assert.ok(!JSON.stringify(stored.moods).includes('Tender'));
 // Ordinary publication doesn't introduce or overwrite these optional moods.
 assert.equal((await publish()).status,200);
 assert.deepEqual(await (await call(read(owner))).json(),ownerRead);
 assert.equal((await call({action:'mood-clear',slot,owner:access})).status,200);
 assert.deepEqual(await (await call(read(owner))).json(),{mine:ownerRead.mine,theirs:null});
 const active=objects.get(slot).records.get('share');active.moods.owner.until=0;
 assert.deepEqual(await (await call(read(access))).json(),{mine:null,theirs:null});
 await objects.get(slot).obj.alarm();assert.equal(active.moods.owner,undefined);
 assert.equal((await write(owner,pia)).status,200);
 assert.equal((await call({action:'revoke',slot,owner})).status,200);
 assert.equal((await call(read(access))).status,404);
 assert.equal(objects.get(slot).records.get('share').moods,undefined);
});
test('Home paired mood model shows only explicitly shared current role data and respects discreet/offline',()=>{
 const base={role:'owner',day:'2026-12-10',own:'My private thought',linked:true,sharedOwn:null,sharedOther:'Tender'};
 assert.equal(moodCardModel(base).own,'My private thought');
 assert.equal(moodCardModel(base).sharedOther,'Tender');assert.equal(moodCardModel(base).sharedOwn,null);
 for(const status of ['loading','offline','paused','expired']){const model=moodCardModel({...base,status});assert.equal(model.sharedOther,null);assert.equal(model.canShare,false)}
 const discreet=moodCardModel({...base,discreet:true});assert.equal(discreet.own,null);assert.equal(discreet.sharedOther,null);assert.equal(discreet.canShare,false);
 assert.equal(moodCardModel({...base,linked:false}).sharedOther,null);
 assert.equal(moodCardModel({...base,sharedOther:'an unlisted private sentence'}).sharedOther,null);
});
