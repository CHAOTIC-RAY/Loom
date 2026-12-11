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
 const makeAuth=token=>({uid:()=>token,token:async()=>token,remember:async()=>{},forget:async()=>{}});
 assert.equal(await client.configureApprovedAi(makeAuth('blocked')),false);
 assert.equal(client.aiConnectionType(),'');
 assert.equal(client.topicFollowupsEnabled(),false);
 assert.ok(await client.configureApprovedAi(makeAuth('valid')));
 assert.equal(client.topicFollowupsEnabled(),true);
 client.setFollowupsEnabled(false);delete globalThis.LoomAndroid;
});

test('restores only the approved Firebase UID after reload without a second verification', async()=>{
 const original=globalThis.fetch, calls=[];
 let current='approved-uid', forgets=0,lastToken=0,watcher,signouts=0;
 const auth={uid:()=>current,remember:async uid=>assert.equal(uid,current),forget:async()=>{forgets++;},
  signOut:async()=>{signouts++;current=null;},watch:cb=>{watcher=cb;return ()=>{watcher=undefined;}},
  token:async uid=>uid===current?'firebase.synthetic.'+(++lastToken):null};
 globalThis.fetch=async (url,options)=>{
  calls.push([url,options.headers.Authorization]);
  return new Response(JSON.stringify(url==='/api/loom-ai-access'?{available:true}:{kind:'reply',reply}));
 };
 try{
  assert.equal(await client.configureApprovedAi(auth),true);
  assert.equal((await client.topicFollowup('support')).reply,reply);
  client.clearAiConnection(); // Equivalent to a new frontend instance; browser storage survives.
  assert.equal(await client.restoreApprovedAi(async()=>auth),true);
  assert.equal((await client.topicFollowup('support')).reply,reply);
  assert.deepEqual(calls,[['/api/loom-ai-access','Bearer firebase.synthetic.1'],
    ['/api/loom-followups','Bearer firebase.synthetic.2'],['/api/loom-followups','Bearer firebase.synthetic.3']]);
  assert.equal(await client.signOutSharedAi(),true);
  assert.equal(forgets,1); // On web, forget is Firebase sign-out.
  assert.equal(signouts,0);
  assert.equal(await client.restoreApprovedAi(async()=>assert.fail('signed-out session cannot load Firebase')),false);
  assert.equal(client.topicFollowupsEnabled(),false);
  for(const swapped of ['different-uid',null]){
   current='approved-uid';
   assert.ok(await client.configureApprovedAi(auth));
   client.clearAiConnection();
   current=swapped;
   assert.equal(await client.restoreApprovedAi(async()=>auth),false);
   assert.equal(client.topicFollowupsEnabled(),false);
   assert.equal(await client.topicFollowup('support'),null);
  }
  current='approved-uid';
  assert.ok(await client.configureApprovedAi(auth));
  watcher(null);
  assert.equal(client.topicFollowupsEnabled(),false);
  current='approved-uid';
  assert.ok(await client.configureApprovedAi(auth));
  client.clearAiConnection();
  let release;
  const restoring=client.restoreApprovedAi(()=>new Promise(r=>{release=r;}));
  client.setFollowupsEnabled(false);
  release(auth);
  assert.equal(await restoring,false);
  assert.equal(await client.restoreApprovedAi(async()=>assert.fail('opt-out cannot load Firebase')),false);
 }finally{globalThis.fetch=original;}
});

test('Gemini mode never switches to an alternative provider and works on native without sign-in',async()=>{
 const key='AQ.'+'Q'.repeat(55),calls=[];
 const greetings={night:'A little hello to end the day.',morning:'Good morning, glad you stopped by.',afternoon:'Happy to see you this afternoon.',evening:'Welcome back for a quiet evening.'};
 globalThis.LoomAndroid={requestConfiguredAi(id,credential,kind,mode,topic){
  calls.push([credential,kind,mode,topic]);
  queueMicrotask(()=>globalThis.loomAiPreviewResult(id,mode==='greetings'?200:502,JSON.stringify(mode==='greetings'?{kind:'greetings',greetings}:{error:'provider_unavailable'})));
  return true;
 }};
 try{
  client.setCasualConsent(true);client.setGuideDraftsEnabled(true);
  assert.ok(client.configurePersonalAi('gemini',key));
  client.setFollowupsEnabled(true);
  assert.equal(await client.unlockCasual('A'.repeat(43)),false);
  assert.equal(await client.openRouterGuide('cycles'),null);
  assert.equal(await client.requestGuideDraft('cycles'),null);
  assert.deepEqual((await client.casualGreetingDeck('2026-12-11')).greetings,greetings);
  assert.equal(await client.topicFollowup('support'),null);
  client.setFollowupsEnabled(false);
  assert.equal(await client.casualGreetingDeck('2026-12-11'),null);
  assert.equal(await client.topicFollowup('support'),null);
  assert.deepEqual(calls,[[key,'gemini','greetings','greetings'],[key,'gemini','reflection','support']]);
 }finally{client.setFollowupsEnabled(false);delete globalThis.LoomAndroid;}
});
