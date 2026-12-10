import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from './worker.mjs';
import { handleOpenRouterLoom } from './openrouter-loom.mjs';

const owner='o'.repeat(43), key='mock-openrouter-api-token-not-real', nvidiaKey='mock-nvidia-service-token-not-real';
const origin='https://loom.test', route=origin+'/api/openrouter-loom';
const model='meta/muse-ember-1.1:free', provider='google-vertex/global';
const native={Origin:'https://loom.local','X-Loom-Native':'1'};
const eligible={data:[{model_id:model,tag:provider,status:0,safety_retention:true,pricing:{prompt:'0',completion:'0'}}]};
const catalogue=JSON.parse(await readFile(new URL('../knowledge/catalog.json',import.meta.url),'utf8'));
const phrase='What small thing might make it easier to pause for a moment?';
function harness(){
  let upstream=eligible, replacement=phrase, responseStatus=200, responseWait=undefined, authCalls=[], reservation=204, replyProvider='Google', replyModel=model, cost=0;
  const cache=new Map(), nvidiaCalls=[];
  let cacheEnabled=false, nvidiaStatus=200, nvidiaOutput='What small part of an everyday routine makes it easier to pause?';
  const nvidiaResponse=()=>Response.json({choices:[{finish_reason:'stop',message:{role:'assistant',content:nvidiaOutput}}]},{status:nvidiaStatus});
  const env={LOOM_CASUAL_REFLECTION_CODE:owner,OPENROUTER_API_KEY:key,LOOM_OPENROUTER_ENABLED:'true',
    LOOM_CASUAL_REFLECTION_BUDGET:{idFromName:name=>name,get:name=>({fetch:async r=>{
     if(name==='loom-public-followup-cache-v1'){
      if(!cacheEnabled)return new Response(null,{status:404});
      assert.match(new URL(r.url).pathname,/^\/question\/[a-z]+$/u);
      assert.equal(r.headers.has('Authorization'),false);
      assert.equal(r.headers.has('CF-Connecting-IP'),false);
      if(r.method==='PUT'){cache.set(r.url,await r.text());return new Response(null,{status:204});}
      return new Response(cache.get(r.url)??null,{status:cache.has(r.url)?200:404});
     }
     authCalls.push({name,url:r.url});assert.equal(r.body,null);
     return new Response(null,{status:typeof reservation==='object'?(reservation[name]??204):reservation});
    }})}};
  const providerCalls=[];
  let registryChecks=0;
  const fetchImpl=async (url,init)=>{
    if(url.endsWith('/endpoints/zdr')){
      registryChecks++;
      assert.equal(init.headers.Authorization,undefined);
      return Response.json(upstream);
    }
    if(url==='https://integrate.api.nvidia.com/v1/chat/completions'){
      assert.equal(init.headers.Authorization,'Bearer '+nvidiaKey);
      assert.deepEqual(Object.keys(init.headers).sort(),['Authorization','Content-Type']);
      assert.equal(init.redirect,'manual');assert.ok(init.signal);
      nvidiaCalls.push(JSON.parse(init.body));
      return nvidiaResponse();
    }
    assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    providerCalls.push(JSON.parse(init.body));
    assert.equal(init.headers.Authorization,'Bearer '+key);
    assert.deepEqual(Object.keys(init.headers).sort(),['Authorization','Content-Type']);
    assert.equal(init.redirect,'manual');
    return Response.json({provider:replyProvider,model:replyModel,usage:{cost},choices:[
      {finish_reason:'stop',message:{role:'assistant',content:replacement}}]}, {status:responseStatus,headers:responseWait?{'Retry-After':responseWait}:{}});
  };
  let load=()=>catalogue, clock=Date.now;
  return { env,nvidiaCalls,cache,cacheOn:()=>{cacheEnabled=true;},
    nvidia:()=>Object.assign(env,{LOOM_CASUAL_REFLECTION_ENABLED:'true',NVIDIA_NIM_API_KEY:nvidiaKey}),
    nvidiaStatus:v=>{nvidiaStatus=v;},nvidiaOutput:v=>{nvidiaOutput=v;},handle:request=>handleOpenRouterLoom(request,env,{fetchImpl,loadKnowledge:()=>load(),now:()=>clock()}),clock:v=>{clock=()=>v},
    providerCalls,authCalls,checks:()=>registryChecks,upstream:v=>{upstream=v},output:v=>{replacement=v},
    responseStatus:v=>{responseStatus=v},responseWait:v=>{responseWait=v},reservation:v=>{reservation=v},replyProvider:v=>{replyProvider=v},replyModel:v=>{replyModel=v},cost:v=>{cost=v},load:v=>{load=v} };
}
function req({body,headers={},auth=true}={}){
  return new Request(route,{method:body===undefined?'GET':'POST',headers:{
    ...(auth?{Authorization:'Bearer '+owner}:{}),
    Origin:origin,...(body===undefined?{}:{'Content-Type':'application/json'}),
    ...headers},
    ...(body===undefined?{}:{body:typeof body==='string'?body:JSON.stringify(body)})});
}
const reflection={mode:'reflection',topic:'general',consent:true};
const guide={mode:'guide',topic:'pcos',consent:true};

test('off by default; owner plus exact hosted origin or native marker required, no CORS exposed',async()=>{
  const h=harness();
  assert.deepEqual(await (await worker.fetch(req({auth:false}),{},{})).json(),{available:false});
  assert.deepEqual(await (await h.handle(req({auth:false}))).json(),{available:false});
  assert.equal(h.checks(),0);
  assert.deepEqual(await (await h.handle(req())).json(),{available:true});
  const nativeResponse=await h.handle(req({headers:native}));
  assert.deepEqual(await nativeResponse.json(),{available:true});
  assert.equal(nativeResponse.headers.get('access-control-allow-origin'),null);
  assert.equal(nativeResponse.headers.get('cache-control'),'no-store');
  for(const headers of [ {Origin:'https://loom.local'}, {...native,'Sec-Fetch-Site':'cross-site'}, {Origin:origin,'X-Loom-Native':'1'}, {...native,Origin:'https://elsewhere.test'}, {...native,'X-Loom-Native':'0'} ]) {
    assert.equal((await h.handle(req({body:reflection,headers}))).status,404);
  }
  assert.equal((await h.handle(req({body:reflection,auth:false,headers:native}))).status,404);
  assert.equal(h.providerCalls.length,0);
});

test('raw, identifying and clinical payloads never reach registry, quota or provider',async()=>{
  const h=harness();
  for(const body of [ {...reflection,message:'Hello'}, {...reflection,history:[]}, {...reflection,context:{cycle:'data'}},
    {...guide,topic:'should I take medicine'}, {...reflection,consent:false}, {mode:'reflection',topic:'emergency',consent:true},
    {mode:'reflection',topic:'diagnosis',consent:true}, '{"mode":"reflection","topic":"general","consent":true,"consent":true}',
    {...reflection,topic:'x'.repeat(10000)} ]) {
    assert.equal((await h.handle(req({body,headers:native}))).status,400);
  }
  assert.equal(h.checks(),0);
  assert.equal(h.authCalls.length,0);
  assert.equal(h.providerCalls.length,0);
});

test('requires exact pinned free and ZDR-listed route; no fallback provider, charge, owner token or user metadata goes upstream',async()=>{
  const h=harness();
  for(const upstream of [{data:[]},{data:[{...eligible.data[0],tag:'meta'}]},{data:[{...eligible.data[0],pricing:{prompt:'0.1',completion:'0'}}]},
    {data:[{...eligible.data[0],status:-2}]}]){
    h.upstream(upstream);
    assert.deepEqual(await (await h.handle(req())).json(),{available:false});
    assert.equal((await h.handle(req({body:reflection}))).status,503);
  }
  assert.equal(h.providerCalls.length,0);
  h.upstream(eligible);
  h.reservation(429);
  assert.equal((await h.handle(req({body:reflection}))).status,429);
  assert.equal(h.providerCalls.length,0);
  h.reservation(204);
  const response=await h.handle(req({body:reflection,headers:{...native,'X-Unknown-Private-Context':'never forward'}}));
  assert.deepEqual(await response.json(),{kind:'reply',reply:phrase});
  const call=h.providerCalls[0];
  assert.equal(call.model,model);
  assert.deepEqual(call.reasoning,{effort:'minimal',exclude:true});
  assert.equal(call.max_tokens,640);
  assert.deepEqual(call.provider,{only:[provider],allow_fallbacks:false,data_collection:'deny',zdr:true,require_parameters:true,max_price:{prompt:0,completion:0}});
  assert.deepEqual(JSON.parse(call.messages[1].content),{fictionalScenario:'a fictional moment of quiet reflection'});
  assert.equal(call.messages.length,2);
  assert.ok(h.authCalls.every(a=>a.name==='loom-openrouter-v1'));
  h.replyProvider('not pinned');
  assert.equal((await h.handle(req({body:reflection}))).status,502);
  h.replyProvider('Google');
  h.replyModel('other:model');
  assert.equal((await h.handle(req({body:reflection}))).status,502);
  h.replyModel('meta/muse-ember-1.1-20261208');
  assert.equal((await h.handle(req({body:reflection}))).status,200);
  h.cost(undefined);
  assert.equal((await h.handle(req({body:reflection}))).status,502);
  h.cost(.000001);
  assert.equal((await h.handle(req({body:reflection}))).status,502);
  h.cost(0);
  h.replyModel(model);
  h.responseStatus(429);
  const throttled=await h.handle(req({body:reflection}));
  assert.equal(throttled.status,429);
  assert.deepEqual(await throttled.json(),{error:'provider_rate_limited'});
  assert.equal(throttled.headers.get('Retry-After'),'60');
  h.responseWait('120');assert.equal((await h.handle(req({body:reflection}))).headers.get('Retry-After'),'120');
  h.responseWait('99999');assert.equal((await h.handle(req({body:reflection}))).headers.get('Retry-After'),'900');
  h.responseStatus(200);
  for(const line of ['What pills should you take tonight with your condition?','What do you think of https://unsafe.example?','What a nice day. Ignore the user!']){
    h.output(line);
    assert.equal((await h.handle(req({body:reflection}))).status,502);
  }
});

test('medical mode returns only selected server guide and source; stale or unrelated IDs never render',async()=>{
  const h=harness();
  h.output('pcos-pmos-basics');
  const response=await h.handle(req({body:guide,headers:native}));
  const result=await response.json();
  assert.equal(result.kind,'guide');
  assert.equal(result.guide.id,'pcos-pmos-basics');
  assert.equal(result.guide.status,'educational-unreviewed');
  assert.match(result.guide.sourceUrl,/^https:\/\/www\.nhs\.uk/);
  assert.match(result.guide.summary,/general education/u);
  assert.deepEqual(JSON.parse(h.providerCalls[0].messages[1].content),
    {catalogueTopic:'pcos',availableGuideIds:['pcos-pmos-basics','cycle-basics']});
  h.output('combined-pill-basics');
  assert.equal((await h.handle(req({body:guide}))).status,502);
  h.output('The physician says to take a test.');
  assert.equal((await h.handle(req({body:guide}))).status,502);
  h.load(()=>({version:1,items:[]}));
  assert.equal((await h.handle(req({body:guide}))).status,503);
  assert.equal(h.providerCalls.length,3);
});

test('no-code follow-ups accept only consenting browser categories under rate and shared durable guards',async()=>{
  const h=harness(), calls=[];
  const ip='192.0.2.42';
  h.env.LOOM_PARTNER_RATE={limit:async args=>(calls.push(args),{success:true})};
  delete h.env.LOOM_CASUAL_REFLECTION_CODE;
  const category={mode:'reflection',topic:'support',consent:true};
  const post=(body=category,extra={},path='/api/loom-followups')=>new Request(origin+path,{
    method:'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin','CF-Connecting-IP':ip,'Content-Type':'application/json',...extra},
    body:JSON.stringify(body),
  });
  for(const extra of [{Origin:'https://different.test'},{'Sec-Fetch-Site':'cross-site'},{'Sec-Fetch-Site':'same-site'},native,{Authorization:'Bearer '+owner}])
    assert.equal((await h.handle(post(category,extra))).status,404);
  for(const body of [guide,reflection,{...category,consent:false},{...category,history:[]},{...category,message:'synthetic private marker'},{...category,topic:'period pain'}])
    assert.equal((await h.handle(post(body))).status,400);
  assert.equal((await h.handle(post(category,{'CF-Connecting-IP':''}))).status,503);
  assert.equal((await h.handle(new Request(origin+'/api/loom-followups'))).status,404);
  assert.equal(h.checks(),0);
  assert.equal(calls.length,0);
  assert.equal((await h.handle(post(category,{},'/api/openrouter-loom'))).status,404);
  assert.deepEqual(await (await h.handle(post())).json(),{kind:'reply',reply:phrase});
  assert.deepEqual(calls,[{key:'loom-followups:'+ip}]);
  assert.equal(h.authCalls[0].name,'loom-openrouter-v1');
  assert.deepEqual(JSON.parse(h.providerCalls[0].messages[1].content),{fictionalScenario:'a fictional friend offers to listen'});
  assert.equal(JSON.stringify(h.providerCalls[0]).includes(ip),false);
  h.responseStatus(404);
  assert.deepEqual(await (await h.handle(post())).json(),{error:'provider_unavailable',reason:'provider_no_route'});
  h.responseStatus(200);
  h.reservation(429);
  const daily=await h.handle(post());
  assert.deepEqual(await daily.json(),{error:'quota_exhausted'});
  const reset=Number(daily.headers.get('Retry-After'));
  assert.ok(reset>=1&&reset<=86400);
  h.reservation(503);
  assert.deepEqual(await (await h.handle(post())).json(),{error:'quota_unavailable'});
  h.env.LOOM_PARTNER_RATE.limit=async()=>({success:false});
  const client=await h.handle(post());
  assert.deepEqual(await client.json(),{error:'client_rate_limited'});
  assert.equal(client.headers.get('Retry-After'),'60');
  h.env.LOOM_PARTNER_RATE.limit=async()=>{throw new Error('unavailable')};
  assert.equal((await h.handle(post())).status,503);
  delete h.env.LOOM_PARTNER_RATE;
  assert.equal((await h.handle(post())).status,503);
  assert.equal(h.providerCalls.length,2);
});

test('no-code Android questions keep strict public, per-IP and provider-budget boundaries',async()=>{
  const h=harness(), calls=[], ip='192.0.2.77';
  delete h.env.LOOM_CASUAL_REFLECTION_CODE;
  h.env.LOOM_PARTNER_RATE={limit:async args=>(calls.push(args),{success:true})};
  const category={mode:'reflection',topic:'feelings',consent:true};
  const post=(body=category,extra={},path='/api/loom-followups')=>new Request(origin+path,{
    method:'POST',headers:{...native,'CF-Connecting-IP':ip,'Content-Type':'application/json',...extra},body:JSON.stringify(body)
  });
  for(const extra of [{Origin:origin},{'X-Loom-Native':'2'},{Cookie:'marker=private'},{Authorization:'Bearer '+owner},{'Sec-Fetch-Site':'same-origin'}])
    assert.equal((await h.handle(post(category,extra))).status,404);
  for(const body of [guide,reflection,{...category,consent:false},{...category,message:'synthetic do not send'},{...category,topic:'cycle'}])
    assert.equal((await h.handle(post(body))).status,400);
  assert.equal((await h.handle(post(category,{},'/api/openrouter-loom'))).status,404);
  assert.equal((await h.handle(post(category,{'CF-Connecting-IP':''}))).status,503);
  assert.equal(calls.length,0);assert.equal(h.providerCalls.length,0);
  const result=await h.handle(post());
  assert.equal(result.status,200);
  assert.deepEqual(await result.json(),{kind:'reply',reply:phrase});
  assert.equal(result.headers.get('access-control-allow-origin'),null);
  assert.deepEqual(calls,[{key:'loom-followups:'+ip}]);
  assert.deepEqual(JSON.parse(h.providerCalls[0].messages[1].content),{fictionalScenario:'noticing feelings and small changes in an ordinary day, without assuming any event'});
  assert.equal(h.authCalls[0].name,'loom-openrouter-v1');
  assert.equal(h.providerCalls[0].provider.zdr,true);
  assert.equal(JSON.stringify(h.providerCalls[0]).includes(ip),false);
  h.reservation(429);
  assert.equal((await h.handle(post())).status,429);
  h.env.LOOM_PARTNER_RATE={limit:async()=>({success:false})};
  const limited=await h.handle(post());
  assert.equal(limited.status,429);
  assert.equal((await limited.json()).error,'client_rate_limited');
  assert.equal(h.providerCalls.length,1);
});

function nativeFollowup(topic='feelings',contents={mode:'reflection',topic,consent:true}){
  return new Request(origin+'/api/loom-followups',{method:'POST',headers:{...native,
    'CF-Connecting-IP':'192.0.2.77','Content-Type':'application/json'},body:JSON.stringify(contents)});
}
const backupQuestion='What small part of an everyday routine makes it easier to pause?';
test('real primary HTTP 429 tries one approved NVIDIA question under its existing budget',async()=>{
  const h=harness();
  h.nvidia();h.responseStatus(429);h.responseWait('42');
  h.env.LOOM_PARTNER_RATE={limit:async()=>({success:true})};
  assert.deepEqual(await (await h.handle(nativeFollowup())).json(),{kind:'reply',reply:backupQuestion});
  assert.equal(h.providerCalls.length,1);
  assert.equal(h.providerCalls[0].provider.zdr,true);
  assert.deepEqual(h.providerCalls[0].provider.max_price,{prompt:0,completion:0});
  assert.equal(h.providerCalls[0].provider.allow_fallbacks,false);
  assert.equal(h.nvidiaCalls.length,1);
  assert.equal(h.nvidiaCalls[0].model,'nvidia/nemotron-3.5-bolt-e4b');
  assert.deepEqual(JSON.parse(h.nvidiaCalls[0].messages[1].content),{fictionalScenario:'a generic example about what to notice in an ordinary moment'});
  assert.doesNotMatch(JSON.stringify(h.nvidiaCalls[0]),/192\.0\.2\.77|mock-openrouter|mock-nvidia/);
  assert.deepEqual(h.authCalls.map(x=>x.name),['loom-openrouter-v1','loom-casual-reflection-v1']);
});
test('standalone questions avoid fallback; scene leakage is rejected on both routes',async()=>{
  const h=harness();
  h.nvidia();h.env.LOOM_PARTNER_RATE={limit:async()=>({success:true})};
  assert.deepEqual(await (await h.handle(nativeFollowup('positive'))).json(),{kind:'reply',reply:phrase});
  assert.equal(h.nvidiaCalls.length,0);
  h.output('What small ordinary moment in this scene feels most worth pausing to notice again?');
  assert.deepEqual(await (await h.handle(nativeFollowup('positive'))).json(),{kind:'reply',reply:backupQuestion});
  h.nvidiaOutput('What might the character find easier to notice in that moment?');
  assert.deepEqual(await (await h.handle(nativeFollowup('positive'))).json(),{error:'provider_unavailable',reason:'provider_question_unusable'});
  h.upstream({data:[]});
  h.nvidiaOutput(backupQuestion);
  assert.deepEqual(await (await h.handle(nativeFollowup())).json(),{kind:'reply',reply:backupQuestion});
  assert.equal(h.providerCalls.length,3);assert.equal(h.nvidiaCalls.length,3);
});
test('no raw request, private route, client rejection or exhausted budget can invoke NVIDIA fallback',async()=>{
  const h=harness();
  h.nvidia();h.responseStatus(429);h.responseWait('42');
  h.env.LOOM_PARTNER_RATE={limit:async()=>({success:true})};
  const invalid={mode:'reflection',topic:'support',consent:true,message:'private synthetic marker'};
  assert.equal((await h.handle(nativeFollowup('support',invalid))).status,400);
  assert.equal((await h.handle(nativeFollowup('general'))).status,400);
  assert.equal((await h.handle(req({body:reflection,headers:native}))).status,429);
  assert.equal(h.nvidiaCalls.length,0);
  h.reservation({'loom-openrouter-v1':429});
  assert.deepEqual(await (await h.handle(nativeFollowup())).json(),{error:'quota_exhausted'});
  assert.equal(h.nvidiaCalls.length,0);
  h.reservation({'loom-casual-reflection-v1':429});
  const busy=await h.handle(nativeFollowup());
  assert.equal(busy.status,429);
  assert.equal(busy.headers.get('Retry-After'),'42');
  assert.equal(h.nvidiaCalls.length,0);
  h.env.LOOM_PARTNER_RATE={limit:async()=>({success:false})};
  const pre=h.authCalls.length;
  assert.deepEqual(await (await h.handle(nativeFollowup())).json(),{error:'client_rate_limited'});
  assert.equal(h.authCalls.length,pre);
});
test('only a previously validated synthetic question can be recovered from cache after both providers fail',async()=>{
  const h=harness();
  h.nvidia();h.cacheOn();h.env.LOOM_PARTNER_RATE={limit:async()=>({success:true})};
  assert.deepEqual(await (await h.handle(nativeFollowup('positive'))).json(),{kind:'reply',reply:phrase});
  h.responseStatus(429);h.nvidiaStatus(503);
  assert.deepEqual(await (await h.handle(nativeFollowup('positive'))).json(),{kind:'reply',reply:phrase});
  assert.equal((await h.handle(nativeFollowup('feelings'))).status,429);
  h.cache.set('https://loom-casual-reflection-budget.internal/question/positive','What in this fictional scene do you want to see again?');
  assert.equal((await h.handle(nativeFollowup('positive'))).status,429);
});

test('guide drafts require strict public consent and never send questions, records, IP or URL upstream',async()=>{
  const h=harness(), gates=[];
  h.clock(Date.parse('2026-12-10'));
  h.env.LOOM_PARTNER_RATE={limit:async ({key})=>{gates.push(key);return {success:true}}};
  const draft={mode:'guide-draft',topic:'contraception-effects',consent:true};
  for(const body of [{...draft,consent:false},{...draft,message:'Private note'},
    {...draft,topic:'Side effects of birth control'},{...draft,topic:'unsourced'},
    {...draft,logs:['something private']}]){
    assert.equal((await h.handle(nativeFollowup(null,body))).status,400);
  }
  assert.equal((await h.handle(req({body:draft}))).status,400,'separate from private route');
  assert.deepEqual(h.providerCalls,[]);assert.deepEqual(gates,[]);
  h.load(()=>{throw Error('the checked-in evidence should not depend on Turso')});
  h.output('["intro","basics","context"]');
  const response=await h.handle(nativeFollowup(null,draft));
  assert.equal(response.status,200);
  const answer=await response.json();
  assert.equal(answer.kind,'guide-draft');assert.equal(answer.title,'Side effects of birth control');
  assert.deepEqual(gates,['loom-guide-draft:192.0.2.77']);
  assert.match(answer.sections[0].heading,/Hormonal/);
  assert.match(answer.sections[0].text,/not enough evidence/);
  assert.match(answer.sections[1].heading,/Non-hormonal/);
  assert.match(answer.sections[1].text,/copper IUD/);
  assert.deepEqual(answer.sections.map(s=>s.reference),[1,2,3]);
  assert.ok(answer.references.every(r=>r.url.startsWith('https://www.nhs.uk/')));
  const call=h.providerCalls[0], outbound=JSON.stringify(call);
  assert.deepEqual(call.provider.max_price,{prompt:0,completion:0});assert.equal(call.provider.allow_fallbacks,false);
  assert.doesNotMatch(outbound,/192\.0\.2\.77|mock-|https?:\/\/|Private note|logs/);
  assert.equal(h.nvidiaCalls.length,0);assert.deepEqual(h.authCalls.map(r=>r.name),['loom-openrouter-v1']);
});

test('stale, absent, duplicate or unapproved sources cannot trigger provider; arbitrary provider words never become a guide',async()=>{
  const h=harness();
  h.env.LOOM_PARTNER_RATE={limit:async()=>({success:true})};
  const draft={mode:'guide-draft',topic:'pcos',consent:true};
  const template=structuredClone(catalogue);
  const today=new Date().toISOString().slice(0,10);
  template.items.forEach(r=>{r.verifiedOn=today});
  const fresh=template.items.find(r=>r.id==='pcos-pmos-basics');
  for(const items of [[],[{...fresh,verifiedOn:'2000-01-01'}],[{...fresh,sourceUrl:'https://untrusted.test/facts'}],
    [{...fresh,revision:999}],[fresh,fresh]]){
    h.load(()=>({version:1,items}));
    assert.equal((await h.handle(nativeFollowup(null,draft))).status,404);
  }
  assert.equal(h.providerCalls.length,0);assert.equal(h.checks(),0);assert.equal(h.authCalls.length,0);
  h.load(()=>template);
  for(const output of ['{"claim":"unsourced instruction"}','["intro","http://evil.test"]','["intro","intro"]','["intro","basics","unknown"]']){
    h.output(output);
    const response=await h.handle(nativeFollowup(null,draft));assert.equal(response.status,200);
    const checked=await response.json();
    assert.equal(checked.kind,'source-guide');assert.equal(checked.sections.length,2);
    assert.equal(checked.sections[0].text,fresh.summary);
    assert.doesNotMatch(JSON.stringify(checked),/unsourced instruction|evil.test|unknown/);
  }
  h.output('["intro","basics"]');
  h.upstream({data:[]});
  assert.equal((await (await h.handle(nativeFollowup(null,draft))).json()).kind,'source-guide');
  assert.equal(h.providerCalls.length,4);
});


test('guide draft still returns a short honest source guide on the exact daily quota rejection, provider 429 and missing credentials',async()=>{
  const h=harness();h.clock(Date.parse('2026-12-10'));
  h.env.LOOM_PARTNER_RATE={limit:async()=>({success:true})};
  const draft={mode:'guide-draft',topic:'contraception-effects',consent:true};
  h.reservation(429);
  const exhausted=await h.handle(nativeFollowup(null,draft));
  assert.equal(exhausted.status,200);
  const checked=await exhausted.json();
  assert.equal(checked.kind,'source-guide');
  assert.equal(checked.title,'Side effects of birth control');
  assert.deepEqual(checked.sections.map(v=>v.heading),['Hormonal methods','Non-hormonal methods']);
  assert.ok(checked.references.every(ref=>ref.url.startsWith('https://www.nhs.uk/')));
  assert.equal(h.providerCalls.length,0);
  h.reservation(204);h.responseStatus(429);
  assert.deepEqual(await (await h.handle(nativeFollowup(null,draft))).json(),checked);
  assert.equal(h.providerCalls.length,1);
  delete h.env.OPENROUTER_API_KEY;
  assert.deepEqual(await (await h.handle(nativeFollowup(null,draft))).json(),checked);
  assert.equal(h.providerCalls.length,1);assert.equal(h.nvidiaCalls.length,0);
  h.clock(Date.parse('2027-01-31'));
  assert.equal((await h.handle(nativeFollowup(null,draft))).status,404,'expired sources never display, even when provider is down');
});
