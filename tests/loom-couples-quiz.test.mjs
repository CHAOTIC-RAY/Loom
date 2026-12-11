import test from 'node:test';
import assert from 'node:assert/strict';
import {
 couplesQuestions,cleanQuizAnswers,quizStorageKey,readQuizDraft,writeQuizDraft,selectedQuizAnswers,previewQuizShare
} from '../app/loom-couples-quiz-model.js';

function store(){
 const memory=new Map();
 return {memory,getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)};
}
const scope='install-1', owner={role:'owner',scope}, partner={role:'partner',scope};
const answers={'wind-down':'quiet','date-idea':'cozy'};

test('curated questions use stable unique IDs and fixed choices',()=>{
 assert.equal(new Set(couplesQuestions.map(q=>q.id)).size,couplesQuestions.length);
 assert.ok(couplesQuestions.every(q=>Object.isFrozen(q)&&Object.isFrozen(q.options)));
});
test('separates roles, profiles and versions and validates scope',()=>{
 const local=store();
 assert.equal(writeQuizDraft(local,owner,answers),true);
 assert.equal(writeQuizDraft(local,partner,{'show-up':'ask'}),true);
 assert.deepEqual(readQuizDraft(local,owner),answers);
 assert.deepEqual(readQuizDraft(local,partner),{'show-up':'ask'});
 assert.deepEqual(readQuizDraft(local,{...partner,scope:'different'}),{});
 assert.equal(quizStorageKey({role:'sample',scope}),null);
 assert.equal(quizStorageKey({role:'owner',scope:'email@example.com'}),null);
 assert.notEqual(quizStorageKey(owner),quizStorageKey(partner));
});
test('invalid, malformed, inherited or changed answer IDs do not survive storage',()=>{
 const local=store();
 local.setItem(quizStorageKey(owner),'broken');
 assert.deepEqual(readQuizDraft(local,owner),{});
 local.setItem(quizStorageKey(owner), JSON.stringify({v:2,answers}));
 assert.deepEqual(readQuizDraft(local,owner),{});
 const suspicious=Object.assign(Object.create({'date-idea':'cozy'}), {
  'show-up':'constructor','wind-down':'quiet',mood:'sad',health:'record',journal:'entry',extra:'anything',toString:'tamper'
 });
 assert.deepEqual(cleanQuizAnswers(suspicious),{'wind-down':'quiet'});
 writeQuizDraft(local,owner,suspicious);
 assert.equal(local.getItem(quizStorageKey(owner)),JSON.stringify({v:1,answers:{'wind-down':'quiet'}}));
});
test('does not produce a share payload unless a valid answered item was selected',()=>{
 const draft={...answers,'show-up':'__proto__',journal:'private'};
 assert.deepEqual(selectedQuizAnswers(draft),{});
 assert.equal(previewQuizShare(draft,[]),'');
 assert.equal(previewQuizShare(draft,['show-up','make-plans','journal']),'');
 assert.deepEqual(selectedQuizAnswers(draft,['date-idea','date-idea']),{'date-idea':'cozy'});
 assert.deepEqual(selectedQuizAnswers(draft,'date-idea'),{});
 assert.equal(previewQuizShare(draft,['date-idea']),'Our little quiz · Loom\n\nWhat would you pick for our next date?\nA cozy night in');
});
test('clearing removes only this role/profile and disabled storage degrades cleanly',()=>{
 const local=store();
 writeQuizDraft(local,owner,answers);
 writeQuizDraft(local,partner,answers);
 assert.ok(writeQuizDraft(local,owner,{}));
 assert.equal(local.getItem(quizStorageKey(owner)),null);
 assert.deepEqual(readQuizDraft(local,partner),answers);
 assert.equal(writeQuizDraft(null,owner,answers),false);
 const dead={getItem(){throw Error()},setItem(){throw Error()}};
 assert.deepEqual(readQuizDraft(dead,owner),{});
 assert.equal(writeQuizDraft(dead,owner,answers),false);
});
