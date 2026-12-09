import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.matchMedia ??= () => ({matches:false});
const {reflectionIntent}=await import('../app/loom-chat.js');

test('full natural sentences select helpful themes without returning any original text',()=>{
 for(const [message,expected] of [
  ["I've been really stressed, and I can't focus on work.",{focus:1,cue:'focus'}],
  ['Everything is piling up and I have too much on my plate',{focus:1,cue:'pressure'}],
  ['I’m stuck and don’t know what I should do next',{focus:1,cue:'next'}],
  ['I’ve been quite nervous about today',{focus:0,cue:'worry'}],
  ['I’m having a rough day after an argument',{focus:0,cue:'low'}],
  ['I’m annoyed at how the conversation went',{focus:0,cue:'frustrated'}],
  ['Actually I feel proud of what I did',{focus:0,cue:'positive'}],
  ['I could use someone to talk to this evening',{focus:2,cue:'support'}],
  ['I feel so alone lately',{focus:2,cue:'alone'}],
  ['I don’t know how I feel right now',{focus:0,cue:'feelings'}],
 ]) assert.deepEqual(reflectionIntent(message),expected,message);
});
test('immediate safety wins over everyday themes, tone, and apparent journal requests',()=>{
 for(const message of [
  'I feel overwhelmed and I want to die.',
  'Can you open my journal? I can’t keep myself safe tonight.',
  'I think I might hurt myself and I need someone to talk to.',
  'I don’t want to wake up but maybe one small step would help.',
  'I am stressed and my partner is threatening to hurt me.',
  'I am worried because I have chest pain.',
 ]) assert.equal(reflectionIntent(message),'urgent',message);
});
test('clear actions have boundaries; unrelated or vague words are not treated as personal disclosures',()=>{
 for(const [message,expected] of [
  ['Could you open my journal please?','journal'],
  ['I’d like to write my thoughts down','journal'],
  ['I once wrote this in my journal',null],
  ['Could you make the prompt a little softer?','gentle'],
  ['Can you make this more actionable?','practical'],
  ['Could you try another prompt?','another'],
  ['Yes, that would help','another'],
  ['Thanks','enough'],
  ['I am worried. Do I have ADHD?','clinical'],
  ['Can you make a pizza?',null],
  ['My text: Quinn loves pin 617213',null],
 ]) assert.equal(reflectionIntent(message),expected,message);
});
