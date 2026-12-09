import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from './worker.mjs';
import { handleOpenRouterLoom } from './openrouter-loom.mjs';

const owner='o'.repeat(43), key='mock-openrouter-api-token-not-real';
const origin='https://loom.test', route=origin+'/api/openrouter-loom';
const model='meta/muse-ember-1.1:free', provider='google-vertex/global';
const native={Origin:'https://loom.local','X-Loom-Native':'1'};
const eligible={data:[{model_id:model,tag:provider,status:0,safety_retention:true,pricing:{prompt:'0',completion:'0'}}]};
const catalogue=JSON.parse(await readFile(new URL('../knowledge/catalog.json',import.meta.url),'utf8'));
const phrase='What small thing might make it easier to pause for a moment?';
function harness(){
  let upstream=eligible, replacement=phrase, responseStatus=200, authCalls=[], reservation=204, replyProvider='Google', replyModel=model, cost=0;
  const env={LOOM_CASUAL_REFLECTION_CODE:owner,OPENROUTER_API_KEY:key,LOOM_OPENROUTER_ENABLED:'true',
    LOOM_CASUAL_REFLECTION_BUDGET:{idFromName:name=>name,get:name=>({fetch:async r=>{authCalls.push({name,url:r.url});assert.equal(r.body,null);return new Response(null,{status:reservation})}})}};
  const providerCalls=[];
  let registryChecks=0;
  const fetchImpl=async (url,init)=>{
    if(url.endsWith('/endpoints/zdr')){
      registryChecks++;
      assert.equal(init.headers.Authorization,undefined);
      return Response.json(upstream);
    }
    assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    providerCalls.push(JSON.parse(init.body));
    assert.equal(init.headers.Authorization,'Bearer '+key);
    assert.deepEqual(Object.keys(init.headers).sort(),['Authorization','Content-Type']);
    assert.equal(init.redirect,'manual');
    return Response.json({provider:replyProvider,model:replyModel,usage:{cost},choices:[
      {finish_reason:'stop',message:{role:'assistant',content:replacement}}]}, {status:responseStatus});
  };
  let load=()=>catalogue;
  return { env,handle:request=>handleOpenRouterLoom(request,env,{fetchImpl,loadKnowledge:()=>load()}),
    providerCalls,authCalls,checks:()=>registryChecks,upstream:v=>{upstream=v},output:v=>{replacement=v},
    responseStatus:v=>{responseStatus=v},reservation:v=>{reservation=v},replyProvider:v=>{replyProvider=v},replyModel:v=>{replyModel=v},cost:v=>{cost=v},load:v=>{load=v} };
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
