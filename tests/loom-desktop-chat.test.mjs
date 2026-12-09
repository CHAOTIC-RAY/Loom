import assert from 'node:assert/strict';
import test from 'node:test';
import {clearLoomConversationHistory,readLoomConversationHistory,recordLoomConversation} from '../app/loom-desktop-chat.js';

function fakeStorage(){
 const state=new Map();
 return {getItem:key=>state.get(key)??null,setItem:(key,value)=>state.set(key,value),removeItem:key=>state.delete(key),state};
}

test('desktop conversation history is capped, de-duplicates visits, and writes metadata only',()=>{
 const local=fakeStorage();
 const now=Date.parse('2026-12-09T10:00:00Z');
 for(let i=0;i<24;i++){
  assert.equal(recordLoomConversation({id:'mock-entry-'+i,kind:i%2?'guide':'reflection',
   query:'Never store this',prompt:'Secret example',reply:'No stored answer'},{local,now:now+i}),true);
 }
 const history=readLoomConversationHistory(local);
 assert.equal(history.length,20);
 assert.deepEqual(history[0],{id:'mock-entry-23',kind:'guide',opened:now+23});
 assert.equal(history.at(-1).id,'mock-entry-4');
 assert.equal(recordLoomConversation({id:'mock-entry-23',kind:'guide'},{local,now:now+25}),true);
 assert.deepEqual(readLoomConversationHistory(local),history);
 const original=[...local.state.values()].join('');
 assert.doesNotMatch(original,/Secret example|Never store this|query|reply|prompt/);
});

test('clearing conversation index preserves unrelated journal, guides and settings; invalid storage is not copied',()=>{
 const local=fakeStorage();
 local.setItem('private-journal','Keep this data');
 assert.equal(recordLoomConversation({id:'mock-example',kind:'unknown'},{local,now:10}),false);
 assert.equal(recordLoomConversation({id:'mock-example',kind:'reflection'},{local,now:0}),false);
 assert.equal(recordLoomConversation({id:'mock-example',kind:'reflection'},{local,now:10}),true);
 const key=[...local.state.keys()].find(x=>x!=='private-journal');
 local.setItem(key,'{"version":1,"items":[{"id":"mock-example","kind":"reflection","opened":10,"text":"Ignore raw input"}]}');
 assert.deepEqual(readLoomConversationHistory(local),[{id:'mock-example',kind:'reflection',opened:10}]);
 assert.equal(clearLoomConversationHistory(local),true);
 assert.deepEqual(readLoomConversationHistory(local),[]);
 assert.equal(local.getItem('private-journal'),'Keep this data');
});
