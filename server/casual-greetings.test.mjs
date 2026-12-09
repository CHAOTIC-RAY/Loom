import test from 'node:test';
import assert from 'node:assert/strict';
import { handleCasualReflection } from './casual-reflection.mjs';
import worker from './worker.mjs';

const origin = 'https://loom.test';
const code = 'a'.repeat(43);
const url = origin + '/api/casual-greetings';
const good = {
  morning:'Good morning, glad you stopped by.',
  afternoon:'A warm welcome this afternoon.',
  evening:'Nice to see you this evening.',
  night:'A little hello before the day ends.',
};
const request = ({ body, auth=true, requestOrigin=origin, site='same-origin' }={}) => new Request(url,{
  method: body===undefined?'GET':'POST',
  headers: {...(auth?{Authorization:'Bearer '+code}:{}),Origin:requestOrigin,'Sec-Fetch-Site':site,...(body===undefined?{}:{'Content-Type':'application/json'})},
  ...(body===undefined?{}:{body}),
});
test('NVIDIA greetings use opt-in, same-origin owner admission and only fixed non-personal provider messages',async()=>{
  const calls=[], budgets=[];
  const env = {LOOM_CASUAL_REFLECTION_CODE:code,LOOM_CASUAL_REFLECTION_ENABLED:'true',NVIDIA_NIM_API_KEY:'mock-provider-only',
    LOOM_CASUAL_REFLECTION_BUDGET:{idFromName:name=>name,get:id=>({fetch:async req=>{budgets.push(id);assert.equal(req.body,null);return new Response(null,{status:204});}})}};
  let output = good;
  const fetchImpl=async (target,init)=>{
    calls.push({target,init:JSON.parse(init.body),headers:init.headers,redirect:init.redirect});
    return Response.json({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(output)}}]});
  };
  const handle=req=>handleCasualReflection(req,env,{fetchImpl});
  assert.deepEqual(await (await worker.fetch(request({auth:false}),{},{})).json(),{available:false});
  assert.deepEqual(await (await handle(request())).json(),{available:true});
  assert.equal((await handle(request({auth:false,body:'{"consent":true}'}))).status,404);
  assert.equal((await handle(request({requestOrigin:'https://foreign.test',body:'{"consent":true}'}))).status,404);
  assert.equal((await handle(request({site:'same-site',body:'{"consent":true}'}))).status,404);
  for(const body of ['{"consent":false}','{"consent":true,"mood":"quiet"}','{"consent":true,"name":"Private Name"}','{"consent":true,"period":"morning"}','{"consent":true,"consent":true}']){
    assert.equal((await handle(request({body}))).status,400);
  }
  assert.equal(calls.length,0);assert.equal(budgets.length,0);
  const response=await handle(request({body:'{"consent":true}'}));
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.deepEqual(await response.json(),{kind:'greetings',greetings:good});
  assert.equal(calls.length,1);assert.equal(budgets.length,1);
  assert.equal(calls[0].target,'https://integrate.api.nvidia.com/v1/chat/completions');
  assert.equal(calls[0].redirect,'manual');
  assert.equal(calls[0].init.messages[1].content,'Write one short fictional UI greeting for each of these design slots: night, morning, afternoon, evening.');
  assert.deepEqual(Object.keys(calls[0].headers).sort(),['Authorization','Content-Type']);
  for(const bad of [{...good,night:'Your cycle is being tracked.'},{...good,night:'Good night, glad you stopped by.'},{...good,night:'Hello there, Private Person.'},{...good,night:'Nice to see you <script>.'},{...good,night:'Just wanted to say good morning.'},{...good,extra:'Unrequested'},['Generic greetings']]){
    output=bad;
    assert.equal((await handle(request({body:'{"consent":true}'}))).status,502);
  }
});
