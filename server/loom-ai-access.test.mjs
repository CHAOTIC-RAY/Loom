import test from 'node:test';
import assert from 'node:assert/strict';
import {handleConfiguredAi} from './loom-ai-access.mjs';
const host='https://loom.chaoticstudio.workers.dev';
const now=Math.floor(Date.now()/1000);
const claims={sub:'test-uid',aud:'loom-backup-9d46b',iss:'https://securetoken.google.com/loom-backup-9d46b',exp:now+300,iat:now,
 email:'approved@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'}};
const token='e30.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.not-a-real-signature';
const request=(path,bearer='',payload={},origin=host)=>new Request(host+path,{method:'POST',
 headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.4','Sec-Fetch-Site':'same-origin',...(bearer?{Authorization:'Bearer '+bearer}:{})},
 body:JSON.stringify(payload)});
const env={LOOM_SHARED_AI_EMAILS:'approved@example.test',LOOM_PARTNER_RATE:{limit:async()=>({success:true})}};
const approved=()=>Response.json({users:[{localId:'test-uid',email:'approved@example.test',emailVerified:true,providerUserInfo:[{providerId:'google.com',email:'approved@example.test'}]}]});
const reflect={mode:'reflection',topic:'support',consent:true};
test('shared routes reject missing and unverified credentials before AI or budget; an approved token is never forwarded',async()=>{
 let seen=0;
 const shared=async req=>{seen++;assert.equal(req.headers.get('Authorization'),null);assert.deepEqual(await req.json(),reflect);return Response.json({kind:'reply',reply:'sample'});};
 assert.equal((await handleConfiguredAi(request('/api/loom-followups','',reflect),env,{shared})).status,401);
 assert.equal((await handleConfiguredAi(request('/api/loom-followups',token,reflect),env,{shared,fetcher:async()=>new Response(null,{status:401})})).status,403);
 assert.equal(seen,0);
 assert.equal((await handleConfiguredAi(request('/api/loom-followups',token,reflect),env,{shared,fetcher:async(url,opts)=>{
  assert.match(String(url),/^https:\/\/identitytoolkit\.googleapis\.com\//);assert.equal(JSON.parse(opts.body).idToken,token);return approved();
 }})).status,200);
 assert.equal(seen,1);
});
test('personal Gemini uses the fixed provider and only fictional text; rejects untrusted output and extra payload',async()=>{
 const key='A'.repeat(39);
 let seen=0;
 const path='/api/loom-personal-followup',payload={provider:'gemini',topic:'support',consent:true};
 const fetcher=async(url,opts)=>{
  seen++;assert.match(String(url),/^https:\/\/generativelanguage\.googleapis\.com\//);
  assert.equal(opts.headers['x-goog-api-key'],key);assert.equal(opts.headers.Authorization,undefined);
  assert.equal(opts.redirect,'error');assert.match(opts.body,/fictional/i);assert.doesNotMatch(opts.body,/approved@example|test-uid/);
  return Response.json({candidates:[{content:{parts:[{text:'What might help start an ordinary conversation with a friend?'}]}}]});
 };
 assert.equal((await handleConfiguredAi(request(path,key,{...payload,notes:'private data'}),env,{fetcher})).status,400);
 assert.equal(seen,0);
 const good=await handleConfiguredAi(request(path,key,payload),env,{fetcher});
 assert.equal(good.status,200);assert.equal((await good.json()).kind,'reply');assert.equal(seen,1);
 assert.equal((await handleConfiguredAi(request(path,key,payload),env,{fetcher:async()=>Response.json({candidates:[{content:{parts:[{text:'You should take medication now.'}]}}]})})).status,502);
});

test('worker enables strict redirect rejection for credentials on its original compatibility date',async()=>{
 const {readFile}=await import('node:fs/promises');
 const c=JSON.parse(await readFile(new URL('../wrangler.json',import.meta.url),'utf8'));
 assert.ok(!c.compatibility_flags?.includes('no_fetch_redirect_error'));
 assert.ok(c.compatibility_date>='2026-12-22'||c.compatibility_flags?.includes('fetch_redirect_error'));
});

test('new Google auth keys can request an anonymous generic greeting deck; no other provider is called',async()=>{
 const key='AQ.'+'Q'.repeat(55),path='/api/loom-personal-followup';
 const greeting={provider:'gemini',topic:'greetings',consent:true};
 const greetings={night:'A little hello to end the day.',morning:'Good morning, glad you stopped by.',afternoon:'Happy to see you this afternoon.',evening:'Welcome back for a quiet evening.'};
 let calls=0;
 const fetcher=async(url,opts)=>{
  calls++;
  assert.equal(new URL(url).hostname,'generativelanguage.googleapis.com');
  assert.equal(opts.headers['x-goog-api-key'],key);
  const body=JSON.parse(opts.body);
  assert.match(body.contents[0].parts[0].text,/fictional UI greeting/);
  assert.doesNotMatch(opts.body,/2030-01-01|profile-marker/);
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(greetings)}]}}]});
 };
 assert.equal((await handleConfiguredAi(request(path,key,{...greeting,day:'2030-01-01',name:'profile-marker'}),env,{fetcher})).status,400);
 assert.equal((await handleConfiguredAi(request(path,key,{...greeting,topic:'guide-draft'}),env,{fetcher})).status,400);
 const result=await handleConfiguredAi(request(path,key,greeting),env,{fetcher});
 assert.equal(result.status,200);assert.deepEqual(await result.json(),{kind:'greetings',greetings});
 assert.equal(calls,1);
});

test('Gemini receives only generic date-log copy instructions, never pill or identity details',async()=>{
 const path='/api/loom-personal-followup',key='A'.repeat(39);
 const body={provider:'gemini',topic:'log-date',consent:true};
 let seen=0;
 const run=reply=>async(url,opts)=>{
  seen++;
  const msg=JSON.parse(opts.body).contents[0].parts[0].text;
  assert.match(msg,/choosing the date of an entry/);
  assert.doesNotMatch(msg,/pill|period|Thursday|Z917|@/i);
  return Response.json({candidates:[{content:{parts:[{text:reply}]}}]});
 };
 assert.equal((await handleConfiguredAi(request(path,key,{...body,note:'private marker Z917'}),env,{fetcher:run('not called')})).status,400);
 assert.equal(seen,0);
 const good='Would you like to pick a day for the entry?';
 const response=await handleConfiguredAi(request(path,key,body),env,{fetcher:run(good)});
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{kind:'reply',reply:good});
 const fail=await handleConfiguredAi(request(path,key,body),env,{fetcher:run('Would you like to change your pill schedule?')});
 assert.equal(fail.status,502);
});
