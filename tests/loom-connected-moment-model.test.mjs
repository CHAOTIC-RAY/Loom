import test from 'node:test';
import assert from 'node:assert/strict';
import {openPartnerMoment,sealPartnerMoment,validateMoment,pairedMemoryMoments} from '../app/loom-connected-moment-model.js';
const pair={slot:'A'.repeat(22),key:'A'.repeat(43)}, otherPair={...pair,slot:'B'+'A'.repeat(21)};
const original='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',reply='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const id='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
test('encrypt both ways, rejects wrong sender, kind, id and pair',async()=>{
 const note={theme:'after-shift',note:'I saved you a slice of cake.'};
 for(const [sender,receiver] of [['owner','partner'],['partner','owner']]){
  const packet=await sealPartnerMoment(pair,sender,id,'open-when',note);
  assert.equal(JSON.stringify(packet).includes(note.note),false);
  assert.deepEqual(await openPartnerMoment(pair,receiver,id,'open-when',packet),note);
  await assert.rejects(openPartnerMoment(pair,sender,id,'open-when',packet));
  await assert.rejects(openPartnerMoment(pair,receiver,id,'nudge',packet));
  await assert.rejects(openPartnerMoment(pair,receiver,reply,'open-when',packet));
  await assert.rejects(openPartnerMoment(otherPair,receiver,id,'open-when',packet));
 }
});
test('nudge has no tracking fields and optional note format is bounded',()=>{
 for(const x of [{readReceipt:true},[],null])assert.throws(()=>validateMoment('nudge',x));
 assert.deepEqual(validateMoment('nudge',{}),{});
 assert.throws(()=>validateMoment('open-when',{theme:'other',note:'a'}));
 assert.throws(()=>validateMoment('open-when',{theme:'miss-me',note:'a'.repeat(421)}));
 assert.throws(()=>validateMoment('photo-reply',{originalId:reply,replyId:reply}));
});
test('pair only explicit reply edges with both local photos and the correct directions',()=>{
 const rows=[{id:original,direction:'received',createdAt:100,blob:{type:'image/jpeg'}},{id:reply,direction:'sent',createdAt:200,blob:{type:'image/jpeg'}}];
 const event={id,kind:'photo-reply',data:{originalId:original,replyId:reply},direction:'sent',createdAt:201};
 assert.deepEqual(pairedMemoryMoments(rows,[]),[]);
 assert.deepEqual(pairedMemoryMoments(rows.slice(1),[event]),[]);
 assert.deepEqual(pairedMemoryMoments(rows,[{...event,direction:'received'}]),[]);
 assert.equal(pairedMemoryMoments(rows,[event,event]).length,1);
 assert.equal(pairedMemoryMoments(rows,[event])[0].original.id,original);
 assert.equal(pairedMemoryMoments(rows,[event])[0].reply.id,reply);
});
