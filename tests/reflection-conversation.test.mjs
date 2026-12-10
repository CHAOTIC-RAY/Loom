import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia??=()=>({matches:false});
const {localReflectionTurn,reflectionIntent,automaticQuestionTopic}=await import('../app/loom-chat.js');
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

test('clarifies feeling unwell and handles the exact low-mood typo from the report',()=>{
 const t=localReflectionTurn('im not feeling well');
 assert.equal(t.cue,'unwell');assert.match(t.reply,/physical, emotional/);
 assert.match(localReflectionTurn('both',{previousCue:t.cue}).reply,/sounds hard/);
 assert.equal(localReflectionTurn('im geeling low',{previousCue:t.cue}).cue,'low');
 assert.match(localReflectionTurn('just listen',{previousCue:'low'}).reply,/without trying to fix it/);
});

test('recognises relationship difficulty without treating any mention of a spouse as conflict',()=>{
 const turn=localReflectionTurn('I am having trouble with my partner',{previousCue:'low'});
 assert.equal(turn.cue,'relationship');assert.match(turn.reply,/difficult between you/);
 assert.equal(localReflectionTurn('Having toruble in my marriage',{previousCue:'low'}).cue,'relationship');
 assert.equal(localReflectionTurn('My spouse and I had an argument',{previousCue:'low'}).cue,'relationship');
 assert.equal(localReflectionTurn('My wife made me breakfast',{previousCue:null}).cue,null);
 assert.equal(localReflectionTurn('My partner threatened to hurt me',{previousCue:'relationship'}).action,'urgent');
});

test('automatic questions select only a curated topic from a matching local turn',()=>{
 const topic=value=>{const picked=reflectionIntent(value);return automaticQuestionTopic(picked,localReflectionTurn(value,{picked}),value);};
 assert.equal(topic('I feel low today'),'low');
 assert.equal(topic('I had a fight with my partner'),'support');
 assert.equal(topic('i need some help'),'support');
 assert.equal(topic('I need help with my period'),null);
 for(const value of ['hi','not sure','I feel sick','I want to die','What medication should I take?','Open my journal','another question'])
  assert.equal(topic(value),null);
 assert.equal(automaticQuestionTopic({cue:'low'},{cue:'positive'}),null);
 assert.equal(automaticQuestionTopic({cue:'includes private text'},{cue:'includes private text'}),null);
});
