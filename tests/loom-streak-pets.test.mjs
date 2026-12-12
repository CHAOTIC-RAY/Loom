import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {dateKey,shift} from '../app/model.js';
import {pets,petsById,petName,petArt,sharedProgress,collectionState,advanceCollection,rewardChoices,adopt} from '../app/loom-streak-pets-model.js';
import {createPetSync,decryptPetDays,encryptPetDays} from '../app/loom-streak-pets-sync.js';
import {newShare,encryptUpdate} from '../app/partner-crypto.js';
import {PartnerShare,handlePartnerShare} from '../server/partner-share.mjs';
const today=dateKey(),span=n=>Array.from({length:n},(_,i)=>shift(today,i-n+1));
test('the full collection and each selectable appearance have real art',async()=>{
 assert.equal(pets.length,20);
 assert.equal(new Set(pets.map(p=>p.id)).size,20);
 for(const p of pets){
  for(const look of [null,...p.looks])for(let stage=0;stage<3;stage++){
   const art=await readFile(new URL('../app/'+petArt({id:p.id,look,stage}).slice(2),import.meta.url));
   assert.equal(art.subarray(8,12).toString(),'WEBP');
  }
 }
 for(const id of ['cat','duck','cockatiel'])for(let i=0;i<5;i++){
  const art=await readFile(new URL('../app/assets/streak-pets/'+id+'-pose-'+i+'.webp',import.meta.url));
  assert.ok(art.length>400);
 }
 assert.ok((await readFile(new URL('../app/assets/streak-pets/dog-trick.webp',import.meta.url))).includes(Buffer.from('ANIM')));
});
test('only overlapping check-ins count, and a missed day preserves best and unlocked pets',()=>{
 const dates=span(3);
 assert.equal(sharedProgress(dates,[]).count,0);
 const both=sharedProgress([...dates,dates[1],'2099-01-01'],dates);
 assert.equal(both.count,3);
 const empty=collectionState({});
 const eligible=advanceCollection(empty,both);
 assert.deepEqual(rewardChoices(eligible),['cat','duck','dog','cockatiel']);
 assert.equal(adopt(empty,'cat','Bee'),empty);
 assert.equal(adopt(eligible,'cat','  ',today),eligible);
 const withPet=adopt(eligible,'dog','  Sweet   Pea  ',dates[2]);
 assert.equal(withPet.owned[0].name,'Sweet Pea');
 const later=advanceCollection(withPet,sharedProgress([],[],shift(today,3)));
 assert.equal(later.best,3);
 assert.equal(later.owned[0].id,'dog');
 assert.equal(sharedProgress(dates,dates,shift(today,2)).count,0);
 assert.equal(petName(' '.repeat(5)+'🌙'.repeat(35)).length,48);
 assert.equal(petName(' A\u202eB\n C '),'AB C');
});
test('the next three choices exclude adopted pets and continued check-ins grow the pet',()=>{
 const days=span(25);
 let state=advanceCollection({},sharedProgress(days.slice(0,3),days.slice(0,3),days[2]));
 state=adopt(state,'cat','Purl',days[2]);
 state=advanceCollection(state,sharedProgress(days,days));
 assert.equal(state.owned[0].stage,2);
 const box=rewardChoices(state);
 assert.equal(box.length,3);
 assert.equal(new Set(box).size,3);
 assert.ok(box.every(id=>Object.hasOwn(petsById,id)&&id!=='cat'));
 assert.equal(advanceCollection(state,sharedProgress([],[])).owned[0].stage,2);
});
const site='https://streak-pets.loom.test';
function fixture(){
 const records=new Map();
 const storage={get:k=>records.get(k),put:(k,v)=>records.set(k,v),setAlarm:()=>{},deleteAll:()=>records.clear()};
 const service=new PartnerShare({storage,blockConcurrencyWhile:f=>f()});
 const env={LOOM_PARTNER_SHARE:{idFromName:s=>s,get:()=>service},LOOM_PARTNER_RATE:{limit:async()=>({success:true})}};
 const post=(payload,origin=site,extra={})=>handlePartnerShare(new Request(site+'/api/partner-share',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...extra},body:JSON.stringify(payload)}),env);
 const exchange=async(action,p,fields)=>{
  const response=await post({action,slot:p.slot,owner:p.owner||p.access,...fields});
  if(!response.ok)throw Object.assign(Error('Relay error'),{code:{412:'not-ready',404:'expired'}[response.status],status:response.status});
  return response.json();
 };
 return {post,exchange,records};
}
test('the relay supports two opted-in roles, authenticates the pair, and deletes only the sender’s dates',async()=>{
 const {post,exchange,records}=fixture();
 const owner=newShare(),{slot,key}=owner,partner={slot,key};
 const {iv,ciphertext}=await encryptUpdate(owner,{v:2,day:today,cycleDay:null,stage:null,energy:null});
 assert.equal((await post({action:'publish',slot,owner:owner.owner,protocol:2,iv,ciphertext})).status,200);
 const consent=new Map(),make=(role,p)=>createPetSync({role,getPair:()=>p,exchange,consent:r=>consent.get(r),setConsent:(r,_s,v)=>{if(v)consent.set(r,typeof v==='string'?v:shift(today,-2));else consent.delete(r);return true}});
 const a=make('owner',owner),b=make('partner',partner);
 const days=span(5);
 assert.deepEqual(await b.sync(days),{own:[],partner:[]});
 assert.ok(a.setEnabled());
 assert.deepEqual(await a.sync(days),{own:days.slice(2),partner:[]});
 assert.equal((await post({action:'pets-read',slot,owner:'A'.repeat(43)})).status,404);
 assert.equal((await post({action:'pets-read',slot,owner:owner.owner},'https://other.test')).status,403);
 assert.equal((await post({action:'pets-read',slot,owner:owner.owner},'https://loom.local',{'X-Loom-Native':'1'})).status,200);
 assert.equal((await post({action:'pets-write',slot,owner:owner.owner,iv,ciphertext:';'})).status,400);
 assert.equal((await post({action:'pets-write',slot,owner:owner.owner,iv,ciphertext,petName:'Purl'})).status,400);
 assert.ok(b.setEnabled());
 assert.deepEqual(await b.sync(days),{own:days.slice(2),partner:days.slice(2)});
 assert.equal(sharedProgress((await a.sync(days)).own,(await a.sync(days)).partner).count,3);
 assert.ok(!JSON.stringify(records.get('share').pets).includes(today));
 await b.clear();
 assert.deepEqual(await a.sync(days),{own:days.slice(2),partner:[]});
 assert.equal(records.get('share').pets.partner,undefined);
 assert.equal((await post({action:'revoke',slot,owner:owner.owner})).status,200);
 await assert.rejects(a.sync(days),{status:404});
});
test('cannot read a check-in using the wrong role or a different partner link',async()=>{
 const a=newShare(),b=newShare(),blob=await encryptPetDays(a,'owner',span(2));
 assert.deepEqual(await decryptPetDays(a,'owner',blob),span(2));
 await assert.rejects(decryptPetDays(a,'partner',blob));
 await assert.rejects(decryptPetDays(b,'owner',blob));
 assert.ok(!JSON.stringify(blob).includes(today));
});
