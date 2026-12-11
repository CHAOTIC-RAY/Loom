import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia??=()=>({matches:false});
const {localCheckinTurn,reflectionIntent,automaticQuestionTopic}=await import('../app/loom-chat.js');
test('ambiguous continuations address the current context rather than all getting one script',()=>{
 const recent=[];
 let previousCue=null;
 const reply=text=>{
  const turn=localCheckinTurn(text,{previousCue,recent});
  previousCue=turn.cue;
  recent.push(turn.reply);
  return turn;
 };
 assert.equal(reply('I am not feeling well today').cue,'unwell');
 assert.match(reply('Bkth kind of').reply,/a bit of both/);
 assert.match(reply('I want some help').reply,/someone to listen/);
 assert.match(reply('Why?').reply,/wouldn’t have to guess/);
 assert.equal(new Set(recent).size,recent.length);
});
test('unclassified input does not trap the user in the same scripted question',()=>{
 const recent=[];
 for(const input of ['Example A','Example B','Example C','Example D']){
  const turn=localCheckinTurn(input,{recent});
  assert.doesNotMatch(turn.reply,/What would you like me to understand about it/);
  recent.push(turn.reply);
 }
 assert.equal(new Set(recent).size,recent.length);
 assert.match(recent.at(-1),/on-device/);
});
test('safety, clinical and journal routing still win and are ineligible for a provider',()=>{
 for(const [input,action] of [['I think I might hurt myself','urgent'],
  ['Which medication should I take?','clinical'],['Open my journal','journal']]){
  const picked=reflectionIntent(input), turn=localCheckinTurn(input,{picked,previousCue:'support'});
  assert.equal(turn.action,action);assert.equal(automaticQuestionTopic(picked,turn,input),null);
 }
 for(const input of ['Not feeling well','I need help with my cramps','Unclassified sentence.','Bkth kind of']){
  const picked=reflectionIntent(input),turn=localCheckinTurn(input,{picked,previousCue:'unwell'});
  assert.equal(automaticQuestionTopic(picked,turn,input),null);
 }
 const input='I want use help';
 const picked=reflectionIntent(input),turn=localCheckinTurn(input,{picked,previousCue:'unwell'});
 assert.equal(automaticQuestionTopic(picked,turn,input),'support');
});

test('direct questions about Loom do not trigger an unrelated wellness prompt',()=>{
 for(const input of ['How are u','How r you?','Hey, how are you doing?','How’s it going, Loom?']){
  const picked=reflectionIntent(input);
  const turn=localCheckinTurn(input,{picked,previousCue:'worry'});
  assert.match(turn.reply,/Thanks for asking/);
  assert.equal(turn.cue,'worry');
  assert.equal(automaticQuestionTopic(picked,turn,input),null);
  assert.notEqual(localCheckinTurn(input,{picked,recent:[turn.reply]}).reply,turn.reply);
 }
});

test('both messages in the follow-up screenshot answer what was asked',()=>{
 const compound='Im feeling good how are u';
 const picked=reflectionIntent(compound), direct=localCheckinTurn(compound,{picked});
 assert.match(direct.reply,/glad you're feeling good/i);
 assert.match(direct.reply,/asking about me/i);
 assert.equal(automaticQuestionTopic(picked,direct,compound),null);
 const second='Tell me how u feel';
 const again=reflectionIntent(second),answer=localCheckinTurn(second,{picked:again,previousCue:direct.cue});
 assert.match(answer.reply,/don't have feelings/);
 assert.equal(answer.cue,'positive');
 assert.equal(automaticQuestionTopic(again,answer,second),null);
});

test('a normal reply to the initial check-in uses AI without special phrasing',()=>{
 for(const input of ['Not so good','Not too great today.','Honestly, could be better','Been better','Not doing so good']){
  const turn=localCheckinTurn(input);
  assert.equal(turn.cue,'low',input);
  assert.match(turn.reply,/sorry/);
  assert.equal(automaticQuestionTopic(reflectionIntent(input),turn,input),'low',input);
 }
 for(const input of ['Meh','A bit of a mixed day.']){
  const turn=localCheckinTurn(input);
  assert.equal(automaticQuestionTopic(reflectionIntent(input),turn,input),'feelings',input);
 }
 for(const input of ['Hi','Hi Loom','My cramps are bad','I want to die']){
  const turn=localCheckinTurn(input);
  assert.equal(automaticQuestionTopic(reflectionIntent(input),turn,input),null,input);
 }
});

test('exact Android repro: I like you gets one friendly social answer and no wellness lookup',()=>{
 const text='I like you';
 const picked=reflectionIntent(text), turn=localCheckinTurn(text,{picked,previousCue:'pressure'});
 assert.match(turn.reply,/kind of you/i);
 assert.doesNotMatch(turn.reply,/wellness|could you say it|pause|\?/i);
 assert.equal(automaticQuestionTopic(picked,turn,text),null);
 const unclear='Something else, perhaps.';
 const uncertain=localCheckinTurn(unclear,{previousCue:'pressure'});
 assert.equal(automaticQuestionTopic(reflectionIntent(unclear),uncertain,unclear),null);
});

const {suggestCheckinLog}=await import('../app/checkin.js');

test('firsthand statements produce local, reviewable candidates without guessing unsupported moods',()=>{
 for(const [line,expected] of [
  ["Today, I'm feeling really happy.",{key:'mood',values:['Happy']}],
  ["Im feeling loow.",{key:'mood'}],
  ["I'm feeling low energy",{key:'energy',values:['Low']}],
  ["I'm exhausted right now",{key:'energy',values:['Low']}],
  ["My energy feels high today.",{key:'energy',values:['High']}],
  ["I have cramps and a headache today",{key:'symptoms',values:['Cramps','Headache']}],
  ["I'm experiencing nausea",{key:'symptoms',values:['Nausea']}],
  ["My flow is light today",{key:'flow',values:['Light']}],
  ["I took my pill today",{key:'pill',values:['taken']}],
  ["I've skipped my pill",{key:'pill',values:['skipped']}],
  ["My period started today",{key:'dates'}]
 ])assert.deepEqual(suggestCheckinLog(line),expected,line);
});

test('discussion, questions, third-person, negated mood, and mismatched dates are not logs',()=>{
 for(const input of [
  'Are cramps normal?', 'I feel happy?', 'Why am I tired?', 'My partner has cramps',
  'If I took my pill', 'I would be happy', 'I am not happy', 'I took my pill yesterday',
  'I said "I feel happy"', 'I feel happy. Actually I feel low.', 'I feel happy when she is here',
  'Tell me how you feel', 'I care about you', 'Could you help me?', 'Log mood',
  'im feeling good how are u'
 ])assert.equal(suggestCheckinLog(input),null,input);
 assert.equal(suggestCheckinLog('I have cramps today',{isToday:false}),null);
 assert.equal(suggestCheckinLog('My period started',{isToday:false}),null);
});