import test from 'node:test';
import assert from 'node:assert/strict';
const mockStorage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};};
globalThis.window=globalThis;
globalThis.localStorage=mockStorage();globalThis.sessionStorage=mockStorage();
const client=await import('../app/loom-casual-client.js');
const reply='What might help start an ordinary conversation with a friend?';
test('native configured AI is optional, submits only a generic topic, and ends on opt-out',async()=>{
 const calls=[], key='A'.repeat(39);
 globalThis.LoomAndroid={requestConfiguredAi(...args){calls.push(args);return true;}};
 assert.equal(client.topicFollowupsEnabled(),false);
 assert.ok(client.setFollowupsEnabled(true));
 assert.equal(await client.topicFollowup('support'),null);
 assert.ok(client.configurePersonalAi('gemini',key));
 assert.equal(client.topicFollowupsEnabled(),true);
 assert.equal(await client.topicFollowup('my private words'),null);
 const result=client.topicFollowup('support');
 assert.deepEqual(calls[0].slice(1),[key,'gemini','reflection','support']);
 globalThis.loomAiPreviewResult(calls[0][0],200,JSON.stringify({kind:'reply',reply}));
 assert.deepEqual(await result,{reply});
 client.setFollowupsEnabled(false);
 assert.equal(client.aiConnectionType(),'');
 assert.equal(await client.topicFollowup('support'),null);
 assert.doesNotMatch(JSON.stringify(Object.values(localStorage)),new RegExp(key));
 delete globalThis.LoomAndroid;
});
test('an older Android bridge remains local',async()=>{
 globalThis.LoomAndroid={requestAiPreview(){throw Error('Protected method should never be called');}};
 assert.equal(client.topicFollowupsSupported(),false);
 assert.equal(await client.topicFollowup('support'),null);
 delete globalThis.LoomAndroid;
});
test('approved shared access is distinct from opting in, and denied accounts never activate',async()=>{
 globalThis.LoomAndroid={requestConfiguredAi(id,key,kind,mode,topic){
  assert.equal(kind,'shared');assert.equal(mode,'access');assert.equal(topic,'');
  queueMicrotask(()=>globalThis.loomAiPreviewResult(id,key==='valid'?200:403,JSON.stringify({available:key==='valid'})));return true;
 }};
 assert.equal(await client.configureApprovedAi({token:async()=>'blocked'}),false);
 assert.equal(client.aiConnectionType(),'');
 assert.ok(await client.configureApprovedAi({token:async()=>'valid'}));
 assert.equal(client.topicFollowupsEnabled(),false);
 client.setFollowupsEnabled(true);assert.equal(client.topicFollowupsEnabled(),true);
 client.setFollowupsEnabled(false);delete globalThis.LoomAndroid;
});
