import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia??=()=>({matches:false});
const {localCheckinTurn,localReflectionTurn,reflectionIntent,automaticQuestionTopic}=await import('../app/loom-chat.js');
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
test('unclear messages get one local question grounded in a recognized phrase',()=>{
 for(const [input,pattern] of [
  ['After the night shfit it all went sideways, not sure where this fits.',/work shift/i],
  ['The pill brk bit... and then what?',/pill break/i],
  ['The sleep part and that stuff with my partner, what now?',/sleep or your partner/i],
 ]){
  const picked=reflectionIntent(input);
  assert.equal(picked,null,input);
  for(const f of [localCheckinTurn,localReflectionTurn]){
   const first=f(input,{picked});
   assert.match(first.reply,pattern);
   assert.equal(first.reply.match(/\?/gu)?.length,1);
   assert.equal(automaticQuestionTopic(picked,first,input),null);
   assert.notEqual(f(input,{picked,recent:[first.reply]}).reply,first.reply);
  }
 }
});
test('fallback does not quote private strings, claim a condition, or override safety routing',()=>{
 const input='Pill pack, orchid@example.test, reference 3924, thats the bit.';
 const turn=localCheckinTurn(input);
 assert.match(turn.reply,/pill pack/i);
 assert.doesNotMatch(turn.reply,/orchid|3924|you took|you missed|saving/i);
 assert.equal(localCheckinTurn('My work shift finished and I want to die').action,'urgent');
 assert.equal(localCheckinTurn('Pill break: which medication should I take?').action,'clinical');
 assert.equal(localCheckinTurn('Unexpected unrelated message').clarification,undefined);
});

test('Pia routes casual record questions and carries only the topic into the next date',async()=>{
 const {checkinUnderstanding:understand}=await import('../app/loom-checkin-understanding.js');
 const {blank}=await import('../app/model.js');
 const data=blank(),now='2026-12-12';
 data.entries={...data.entries,'2026-12-12':{mood:'Happy'},'2026-12-11':{mood:'Tender',notes:'Private unrelated note'},'2026-12-10':{energy:'Low'}};
 data.pills={'2026-12-10':'taken'};
 data.periods=[{id:'p1',kind:'period',start:'2026-12-01',end:'2026-12-04'}];
 const first=understand('Can u pull up my mod today?',{data,now});
 assert.equal(first.kind,'records');
 assert.equal(first.context,'mood');
 assert.equal(understand('energy 2 days ago?',{data,now}).answer.items[0].text,'Low');
 assert.equal(first.answer.items[0].text,'Happy');
 const next=understand('what abt yesterday?',{data,now,lastTopic:first.context});
 assert.equal(next.answer.items[0].text,'Tender');
 assert.doesNotMatch(JSON.stringify(next),/Private unrelated note/);
 assert.equal(understand('Did I take my pil 2 days ago?',{data,now}).answer.items[0].text,'Marked taken.');
 assert.equal(understand('when did my period start?',{data,now}).answer.items[0].date,'2026-12-01');
 assert.equal(understand('what abt yesterday?',{data,now}),null);
});
test('confidence checks keep guidance, other people and writes separate from record reads',async()=>{
 const {checkinUnderstanding:understand}=await import('../app/loom-checkin-understanding.js');
 const {blank}=await import('../app/model.js');
 const data=blank(),now='2026-12-12';
 const options={data,now};
 for(const input of ['Log my mood as Happy','I took my pill today','I wonder if I should take my pill','Am I ovulating?','Can you delete my records?','I feel sad today']){
  assert.equal(understand(input,options),null,input);
 }
 assert.equal(understand('What did my partner log yesterday?',options).kind,'notice');
 const guide=understand('Can u find a guide on period pain?',options);
 assert.equal(guide.kind,'guides');
 assert.ok(guide.guides.every(row=>row.type==='guide'));
 assert.equal(understand('What is ovulation?',options).kind,'guides');
 data.settings.discreet=true;
 const privateReply=understand('What was my mood yesterday?',options);
 assert.equal(privateReply.answer.locked,true);
 assert.equal(privateReply.context,'');
});

test('a rising-tone pill question must not enter a dose review',async()=>{
 const {parseCheckinReply}=await import('../app/checkin.js');
 for(const q of ['I took my pill?','I took my pill？','Happy?','Log energy?'])assert.equal(parseCheckinReply(q,'home'),null,q);
 assert.equal(parseCheckinReply('I took my pill','home').key,'pill');
 assert.equal(parseCheckinReply('note: What happened?','home').key,'notes');
});
