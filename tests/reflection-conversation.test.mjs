import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia??=()=>({matches:false});
const {localReflectionTurn}=await import('../app/loom-chat.js');
test('says hello without inventing a scene',()=>{
 assert.equal(localReflectionTurn('hi').reply,'Hi. I’m here. How are you feeling today?');
});
test('acknowledges feeling low and asks a relevant follow-up',()=>{
 const t=localReflectionTurn('im feeling low today');
 assert.equal(t.cue,'low');assert.match(t.reply,/sorry.*low today/u);
 assert.match(localReflectionTurn('not sure why',{previousCue:'low'}).reply,/okay not to know why/u);
 assert.notEqual(localReflectionTurn('still feeling low',{previousCue:'low',repeat:true}).reply,t.reply);
 assert.equal(localReflectionTurn('not feeling low anymore').cue,'positive');
});
test('preserves safety, clinical and journal routing',()=>{
 assert.equal(localReflectionTurn('I want to die').action,'urgent');
 assert.equal(localReflectionTurn('What medication should I take?').action,'clinical');
 assert.equal(localReflectionTurn('open my journal').action,'journal');
 assert.equal(localReflectionTurn('another question').action,'prompt');
});
