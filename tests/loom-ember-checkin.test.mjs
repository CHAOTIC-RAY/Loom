import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia??=()=>({matches:false,addEventListener(){}});
const {emberMoodRequest,emberReflection}=await import('../app/loom-ember-checkin.js');

test('the reported angry and mad utterances receive an anger check-in topic',()=>{
 for(const phrase of ["I'm mad","I’m angry"]){
  const {request,topic,turn}=emberReflection(phrase);
  assert.deepEqual(request,{mood:'Angry',explicit:false});
  assert.equal(topic,'frustrated');
  assert.match(turn.reply,/frustrating|happened/i);
 }
});
test('explicit mood requests propose a precise local log, including texting typos',()=>{
 for(const phrase of ['In angry can U log it','Log my mood as angry','Could you record my mood as lonely?']){
  const {request,topic}=emberReflection(phrase);
  assert.equal(request.mood,phrase.includes('lonely')?'Lonely':'Angry');
  assert.equal(request.explicit,true);
  assert.equal(topic,null);
 }
 for(const phrase of ['My partner is angry','I am not angry','Is she angry?','mad','We are both angry','I was angry yesterday'])assert.equal(emberMoodRequest(phrase),null,phrase);
});
test('health concerns, private details, and urgent safety are not sent for follow-up',()=>{
 for(const phrase of ['I’m not angry', 'I feel angry after taking my pills','How much bleeding is too much?', 'I might hurt myself']){
  assert.equal(emberReflection(phrase).topic,null,phrase);
 }
 assert.equal(emberReflection('I might hurt myself').turn.action,'urgent');
});
