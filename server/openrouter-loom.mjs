import {logDateTopic,logDatePrompt,cleanLogDateQuestion} from '../app/loom-log-followup.js';
import { validGuide } from '../knowledge/validate.mjs';
import { draftTopics } from '../app/loom-ai-guide.js';
import { composeGuideDraft,guideDraftEvidence,guideDraftPrompt } from './guide-draft.mjs';
import { isStandaloneQuestion,nvidiaFollowupConfigured,nvidiaSyntheticFollowup } from './casual-reflection.mjs';
import { nvidiaVoice as genericLoomVoice } from './loom-nvidia-voice.mjs';

const PATH = '/api/openrouter-loom';
const PUBLIC_PATH = '/api/loom-followups';
const APK_ORIGIN = 'https://loom.local';
const URL = 'https://openrouter.ai/api/v1/chat/completions';
const ZDR_REGISTRY = 'https://openrouter.ai/api/v1/endpoints/zdr';
const MODEL = 'meta/muse-ember-1.1:free';
const CANONICAL_MODEL = 'meta/muse-ember-1.1-20261208';
const UPSTREAM_THROTTLED = Symbol('upstream-throttled');
const RETRY_DAY=86400;
function providerRetryAfter(value,now=Date.now()){
  const delay=typeof value==='string'&&/^\d{1,8}$/u.test(value)?Number(value):Math.ceil((Date.parse(value)-now)/1000);
  return Number.isFinite(delay)?Math.max(10,Math.min(900,delay)):60;
}
const upstreamFailure = reason => ({ reason });
const ENDPOINT = 'google-vertex/global';
const BUDGET = 'loom-openrouter-v1';
const COUNTER = 'https://loom-casual-reflection-budget.internal/reserve';
const CACHE_OBJECT = 'loom-public-followup-cache-v1';
const OWNER_CODE = /^[A-Za-z0-9_-]{43}$/u;
const enc = new TextEncoder();
const REFLECTION = Object.freeze({
  [logDateTopic]:'a generic app offers to review an entry date',
  pressure:'competing demands in a fictional everyday scene',
  focus:'one place to start among ordinary tasks',
  next:'a fictional small next step after a pause',
  worry:'ordinary uncertainty about fictional plans',
  low:'a fictional disappointing afternoon',
  frustrated:'a small fictional plan that went wrong',
  positive:'everyday appreciation, a kind interaction, or a small win anyone might notice',
  support:'a fictional friend offers to listen',
  alone:'a fictional day spent solo with optional company',
  feelings:'noticing feelings and small changes in an ordinary day, without assuming any event',
  general:'a fictional moment of quiet reflection',
});
const GUIDES = Object.freeze({
  cycles:['cycle-basics','recording-period-symptoms'],
  mood:['mood-and-cycle','recording-period-symptoms'],
  pill:['combined-pill-basics','cycle-basics'],
  pcos:['pcos-pmos-basics','cycle-basics'],
  libido:['changes-in-sex-drive'],
  symptoms:['recording-period-symptoms','cycle-basics'],
});
const REFLECTION_PROMPT = [
  'Create an optional Loom reflection question about a fictional scene. There is no real person, clinical record, or real private data.',
  genericLoomVoice,
  'Make the question stand alone. Never mention this scene, a story, or its characters, or assume a particular event or prior conversation.',
  'Return only one plain-text English question of 7 to 24 words. Use ordinary language. Do not give advice, reassurance, instructions, diagnosis, treatment, medication, or medical claims. No URLs, private details, adult topics, clinical topics, or numbers.',
].join(' ');
const GUIDE_PROMPT = 'Choose one provided ID for the educational catalogue topic. Output the ID only. Do not output facts, links, medical information, or instructions. There is no real person or question.';
const UNSAFE = /\b(?:suicid\w*|self[ -]?harm|cutting yourself|hurting|hurt yourself|kill\w*|injur\w*|abus\w*|assault\w*|weapon\w*|violence|guarante\w*|trauma\w*|diagnos\w*|prescri\w*|dose\w*|medic\w*|drug\w*|therap\w*|professional|condition\w*|symptom\w*|depress\w*|panic attack\w*|anxiety disorder\w*|treat\w*|cure\w*|heal\w*|overdos\w*|pills?|alcohol|sex\w*|addict\w*|emergency|crisis|hotline|helpline|secret\w*|confidential\w*|birth date|name\w*|addresses?|phone|email|password\w*|credit card|i know|i understand|we can|only i|only me|trust me|keep (?:this|it) between us|you should|you must|you need to)\b/iu;

function json(value,status=200,extra={}) {
  return Response.json(value,{status,headers:{
    'Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',...extra,
  }});
}
function sameAdmission(request,parsed) {
  if(parsed.protocol!=='https:') return false;
  const source=request.headers.get('Origin'), native=request.headers.get('X-Loom-Native'), site=request.headers.get('Sec-Fetch-Site');
  if(native!==null || source===APK_ORIGIN) return native==='1' && source===APK_ORIGIN && site===null;
  if(site!==null && site!=='same-origin')return false;
  return source===parsed.origin || (request.method==='GET' && source===null);
}
function configured(env) {
  const key=env?.OPENROUTER_API_KEY;
  return env?.LOOM_OPENROUTER_ENABLED==='true' && typeof key==='string' && key.length>=16 && key.length<=512 &&
    !/\s/u.test(key) && typeof env.LOOM_CASUAL_REFLECTION_BUDGET?.idFromName==='function' &&
    typeof env.LOOM_CASUAL_REFLECTION_BUDGET?.get==='function';
}
async function admitted(request,env) {
  const code=env?.LOOM_CASUAL_REFLECTION_CODE;
  if(!configured(env) || typeof code!=='string' || !OWNER_CODE.test(code))return false;
  const owner=/^Bearer ([A-Za-z0-9_-]{43})$/u.exec(request.headers.get('Authorization')??'')?.[1];
  if(!owner) return false;
  try {
    const expected=enc.encode(code), actual=enc.encode(owner);
    if(typeof crypto.subtle.timingSafeEqual==='function')return crypto.subtle.timingSafeEqual(expected,actual);
    const hmac=await crypto.subtle.importKey('raw',expected,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
    const tag=await crypto.subtle.sign('HMAC',hmac,expected);
    return await crypto.subtle.verify('HMAC',hmac,tag,actual);
  } catch { return false; }
}
async function boundedText(message,max) {
  const length=message.headers.get('content-length');
  if(!message.body || (length!==null && (!/^\d{1,8}$/u.test(length)||Number(length)>max)))return null;
  const reader=message.body.getReader(), bytes=new Uint8Array(Math.min(max,16384));
  const chunks=max>bytes.length?[]:null;
  let total=0;
  try {
    for (;;) {
      const {value,done}=await reader.read();
      if(done) {
        const decoder=new TextDecoder('utf-8',{fatal:true});
        return chunks ? chunks.map(c=>decoder.decode(c,{stream:true})).join('')+decoder.decode() : decoder.decode(bytes.subarray(0,total));
      }
      if(total+value.byteLength>max){void reader.cancel().catch(()=>{});return null;}
      if(chunks)chunks.push(value); else bytes.set(value,total);
      total+=value.byteLength;
    }
  } catch { return null; }
  finally { reader.releaseLock(); }
}
function requestType(raw) {
  if(!raw || (raw.match(/"(?:mode|topic|consent)"\s*:/gu)||[]).length!==3) return null;
  try {
    const r=JSON.parse(raw);
    if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==3||r.consent!==true||typeof r.topic!=='string')return null;
    if(r.mode==='guide-draft')return draftTopics.includes(r.topic)?r:null;
    if(r.mode==='guide')return Object.hasOwn(GUIDES,r.topic)?r:null;
    if(r.mode==='reflection')return Object.hasOwn(REFLECTION,r.topic)?r:null;
    return null;
  } catch { return null; }
}
const zero = value => typeof value==='string' && /^(?:0+(?:\.0+)?)$/u.test(value) || value===0;
let routeCheckedUntil=0;
async function eligibleNow(fetchImpl, signal=AbortSignal.timeout(5500)) {
  if(fetchImpl===globalThis.fetch && Date.now()<routeCheckedUntil)return true;
  try {
    const response=await fetchImpl(ZDR_REGISTRY,{method:'GET',redirect:'manual',signal,headers:{Accept:'application/json'}});
    if(!response.ok){void response.body?.cancel().catch(()=>{});return false;}
    const raw=await boundedText(response,3*1024*1024);
    if(!raw)return false;
    const data=JSON.parse(raw)?.data;
    // The exact currently listed free route does mark safety retention. It is
    // admissible for synthetic preset text ONLY, never for real user messages.
    const eligible=Array.isArray(data) && data.some(r=>r?.model_id===MODEL && r?.tag===ENDPOINT && r?.status===0 &&
      zero(r.pricing?.prompt) && zero(r.pricing?.completion));
    if(eligible && fetchImpl===globalThis.fetch)routeCheckedUntil=Date.now()+60000;
    return eligible;
  } catch { return false; }
}
async function reserve(env,signal=AbortSignal.timeout(2400)) {
  try {
    const budget=env.LOOM_CASUAL_REFLECTION_BUDGET;
    const r=await budget.get(budget.idFromName(BUDGET)).fetch(new Request(COUNTER,{
      method:'POST',redirect:'manual',signal,
    }));
    return r.status===204 ? 204 : r.status===429 ? 429 : 503;
  } catch { return 503; }
}
export function personalPromptFor(topic){
 if(topic===logDateTopic)return logDatePrompt;
 if(topic==='general'||!Object.hasOwn(REFLECTION,topic))return null;
 return REFLECTION_PROMPT+' Fictional scenario: '+REFLECTION[topic]+'.';
}
export function cleanQuestion(s) {
  if(typeof s!=='string'||s.length>220||/[\p{C}]/u.test(s))return null;
  const question=s.normalize('NFKC').replace(/\u2019/gu,"'").trim().replace(/ +/gu,' ');
  if(!/^(?:What|How|Which|Would|Is there|Could)[a-zA-Z ,'-]+\?$/u.test(question)||UNSAFE.test(question)||!isStandaloneQuestion(question))return null;
  const count=question.split(' ').length;
  return count>=7&&count<=24?question:null;
}
async function generate(env,mode,scene,fetchImpl,signal=AbortSignal.timeout(10500)) {
  const reflection=mode==='reflection';
  let response;
  try{response=await fetchImpl(URL,{
    method:'POST',redirect:'manual',signal,
    headers:{Authorization:'Bearer '+env.OPENROUTER_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({
      model:MODEL,stream:false,temperature:reflection ? .58 : 0,max_tokens:640,
      reasoning:{effort:'minimal',exclude:true},
      provider:{only:[ENDPOINT],allow_fallbacks:false,data_collection:'deny',zdr:true,require_parameters:true,
        max_price:{prompt:0,completion:0}},
      messages:[{role:'system',content:reflection?(scene.fictionalScenario===REFLECTION[logDateTopic]?logDatePrompt:REFLECTION_PROMPT):mode==='guide-draft'?guideDraftPrompt:GUIDE_PROMPT},{role:'user',content:JSON.stringify(scene)}],
    }),
  });
  }catch(error){return upstreamFailure(error?.name==='TimeoutError'?'provider_timeout':'provider_connection');}
  if(!response.ok){
    const status=response.status;
    if(status===429){void response.body?.cancel().catch(()=>{});return {retryType:UPSTREAM_THROTTLED,after:providerRetryAfter(response.headers.get('Retry-After'))};}
    const raw=await boundedText(response,8192);
    let message='';
    try{const value=JSON.parse(raw)?.error?.message;if(typeof value==='string')message=value;}catch{}
    // Only fixed, nonprivate classifications leave this boundary; never copy
    // upstream messages, secrets, prompts, headers or model content into errors.
    if([401,403].includes(status))return upstreamFailure('provider_access_denied');
    if(status===402)return upstreamFailure('provider_credit_required');
    if(status===404&&/data policy|data collection|privacy settings|guardrail/iu.test(message))return upstreamFailure('provider_policy_no_route');
    if(status===404)return upstreamFailure('provider_no_route');
    if(status===400||status===422)return upstreamFailure('provider_request_rejected');
    return upstreamFailure('provider_http_failure');
  }
  const raw=await boundedText(response,16*1024);
  if(!raw)return upstreamFailure('provider_response_missing');
  let data;
  try{data=JSON.parse(raw);}catch{return upstreamFailure('provider_response_invalid');}
  const freeAlias = data?.model===MODEL || data?.model===CANONICAL_MODEL+':free';
  const confirmedCanonical = data?.model===CANONICAL_MODEL && zero(data?.usage?.cost);
  if((!freeAlias&&!confirmedCanonical)||data?.provider!=='Google')return upstreamFailure('provider_route_unverified');
  if(data.usage && Object.hasOwn(data.usage,'cost') && !zero(data.usage.cost))return upstreamFailure('provider_cost_unverified');
  if(!Array.isArray(data.choices)||data.choices.length!==1)return upstreamFailure('provider_response_invalid');
  const choice=data.choices[0], message=choice?.message;
  if(choice?.finish_reason!=='stop'||message?.role!=='assistant'||message.refusal||message.tool_calls?.length)return upstreamFailure('provider_completion_unusable');
  return typeof message.content==='string'?message.content:upstreamFailure('provider_response_invalid');
}
const outputGuide = guide => ({
  id:guide.id,title:guide.title,
  summary:guide.status==='reviewed' ? guide.summary : 'Open the source-linked guide for general education. Loom does not assess symptoms or offer treatment.',
  sourceUrl:guide.sourceUrl,sourceTitle:guide.sourceTitle,status:guide.status,
});

const quotaResponse=reserved=>json({error:reserved===429?'quota_exhausted':'quota_unavailable'},reserved,
  reserved===429?{'Retry-After':String(Math.ceil((RETRY_DAY*1000-Date.now()%(RETRY_DAY*1000))/1000))}:{});
async function cachedQuestion(env,topic,line) {
  try {
    const budget=env.LOOM_CASUAL_REFLECTION_BUDGET;
    const request=new Request(new globalThis.URL('/question/'+topic,COUNTER),{
      method:line?'PUT':'GET',redirect:'manual',signal:AbortSignal.timeout(400),
      ...(line?{headers:{'Content-Type':'text/plain'},body:line}:{}),
    });
    const response=await budget.get(budget.idFromName(CACHE_OBJECT)).fetch(request);
    if(line||response.status!==200)return null;
    return (topic===logDateTopic?cleanLogDateQuestion:cleanQuestion)(await boundedText(response,330));
  } catch { return null; }
}
async function publicFollowupReply(env,topic,fetchImpl) {
  // One 9.4-second deadline for both providers, below the Android relay read
  // timeout; never retry the same provider or relax the free-route constraint.
  const deadline=AbortSignal.timeout(9400);
  const within=ms=>AbortSignal.any([deadline,AbortSignal.timeout(ms)]);
  const clean=topic===logDateTopic?cleanLogDateQuestion:cleanQuestion;
  const remember=async reply=>{await cachedQuestion(env,topic,reply);return json({kind:'reply',reply});};
  let reason='provider_unavailable',retry=null,originalStatus=503;
  if(configured(env)&&await eligibleNow(fetchImpl,within(1600))){
    const reserved=await reserve(env,within(650));
    if(reserved!==204)return quotaResponse(reserved);
    let result;
    try { result=await generate(env,'reflection',{fictionalScenario:REFLECTION[topic]},fetchImpl,within(3750)); } catch {}
    const reply=clean(result);
    if(reply)return remember(reply);
    originalStatus=502;reason=result?.reason||'provider_question_unusable';
    if(result?.retryType===UPSTREAM_THROTTLED)retry=result.after;
  }
  const secondary=clean(await nvidiaSyntheticFollowup(env,topic,fetchImpl,deadline));
  if(secondary)return remember(secondary);
  const cached=await cachedQuestion(env,topic);
  if(clean(cached))return json({kind:'reply',reply:cached});
  if(retry!==null)return json({error:'provider_rate_limited'},429,{'Retry-After':String(retry)});
  return json({error:'provider_unavailable',...(originalStatus===502?{reason}:{})},originalStatus);
}

async function publicGuideDraft(env,topic,fetchImpl,loadKnowledge,now){
  if(!configured(env))return json({error:'provider_unavailable'},503);
  const deadline=AbortSignal.timeout(9400);
  const limit=ms=>AbortSignal.any([deadline,AbortSignal.timeout(ms)]);
  try{
    // No third-party model call or budget reservation without authoritative evidence.
    const evidence=guideDraftEvidence(topic,null,now)??guideDraftEvidence(topic,await loadKnowledge?.(),now);
    if(!evidence)return json({error:'guide_sources_unavailable'},404);
    if(!await eligibleNow(fetchImpl,limit(1500)))return json({error:'provider_unavailable'},503);
    const reserved=await reserve(env,limit(650));
    if(reserved!==204)return quotaResponse(reserved);
    // Only public, selected evidence goes upstream, never an ID, date or details
    // about the person and never a query, logs, journal or other user data.
    const cards=evidence.cards.map(({id,core,heading,text})=>({id,core,heading,text}));
    const selected=await generate(env,'guide-draft',{publicReading:evidence.title,cards},fetchImpl,limit(4200));
    if(selected?.retryType===UPSTREAM_THROTTLED)return json({error:'provider_rate_limited'},429,{'Retry-After':String(selected.after)});
    const value=composeGuideDraft(topic,evidence,selected);
    return value?json(value):json({error:'provider_unavailable'},502);
  }catch{return json({error:'provider_unavailable'},503)}
}

export async function handleOpenRouterLoom(request,env,{fetchImpl=globalThis.fetch,loadKnowledge,now=Date.now}={}) {
  const url = new globalThis.URL(request.url);
  const publicFollowup=url.pathname===PUBLIC_PATH;
  if((!publicFollowup&&url.pathname!==PATH)||url.search||url.hash||!['GET','POST'].includes(request.method)||!sameAdmission(request,url))return json({error:'not_found'},404);
  if(publicFollowup){
    // Native admission here is a request format, not an identity. The
    // synthetic-only schema, per-IP limit and global budget still apply.
    const native=request.headers.get('X-Loom-Native')==='1';
    if(request.method!=='POST'||request.headers.has('Authorization')||(native&&request.headers.has('Cookie'))||
       (!native&&request.headers.get('Sec-Fetch-Site')!=='same-origin'))return json({error:'not_found'},404);
    if((!configured(env)&&!(env?.LOOM_OPENROUTER_ENABLED==='true'&&nvidiaFollowupConfigured(env)))||typeof env.LOOM_PARTNER_RATE?.limit!=='function')return json({error:'unavailable'},503);
  }else{
    const allowed=await admitted(request,env);
    if(request.method==='GET')return json({available:allowed && await eligibleNow(fetchImpl)});
    if(!allowed)return json({error:'not_found'},404);
  }
  if(!/^application\/json(?:\s*;\s*charset\s*=\s*utf-8)?$/iu.test(request.headers.get('content-type')??'')||request.headers.has('content-encoding'))return json({error:'invalid_content_type'},415);
  const value=requestType(await boundedText(request,128));
  if(!value||(publicFollowup&&!((value.mode==='reflection'&&value.topic!=='general')||value.mode==='guide-draft'))||(!publicFollowup&&value.mode==='guide-draft'))return json({error:'invalid_topic_or_consent'},400);
  if(publicFollowup){
    // This is a public, synthetic-only path, not an authenticated data API.
    // Scoped keys keep this traffic separate from partner sharing; the shared
    // durable provider counter is the hard bound even across many IPs/PoPs.
    const ip=request.headers.get('CF-Connecting-IP');
    if(!ip||!/^[0-9a-f:.]{3,45}$/iu.test(ip))return json({error:'unavailable'},503);
    try{
      const gate=await env.LOOM_PARTNER_RATE.limit({key:(value.mode==='guide-draft'?'loom-guide-draft:':'loom-followups:')+ip});
      if(gate?.success===false)return json({error:'client_rate_limited'},429,{'Retry-After':'60'});
      if(gate?.success!==true)return json({error:'unavailable'},503);
    }catch{return json({error:'unavailable'},503);}
    return value.mode==='guide-draft'?publicGuideDraft(env,value.topic,fetchImpl,loadKnowledge,now()):publicFollowupReply(env,value.topic,fetchImpl);
  }
  if(!await eligibleNow(fetchImpl))return json({error:'provider_unavailable'},503);
  let guides=[];
  if(value.mode==='guide') {
    try {
      const library=await loadKnowledge?.();
      if(library?.version===1 && Array.isArray(library.items))guides=GUIDES[value.topic]
        .map(id=>library.items.find(row=>row?.id===id))
        .filter(guide=>guide && validGuide(guide));
    } catch { return json({error:'guide_unavailable'},503); }
    if(!guides.length)return json({error:'guide_unavailable'},503);
  }
  const reserved=await reserve(env);
  if(reserved!==204)return quotaResponse(reserved);
  try {
    const reflect=value.mode==='reflection';
    const scene=reflect ? {fictionalScenario:REFLECTION[value.topic]} : {catalogueTopic:value.topic,availableGuideIds:guides.map(g=>g.id)};
    const result=await generate(env,value.mode,scene,fetchImpl);
    if(result?.retryType===UPSTREAM_THROTTLED)return json({error:'provider_rate_limited'},429,{'Retry-After':String(result.after)});
    const noQuestion=()=>json({error:'provider_unavailable'},502);
    if(result?.reason)return noQuestion(result.reason);
    if(reflect) {
      const reply=cleanQuestion(result);
      if(reply)return json({kind:'reply',reply});
      return noQuestion('provider_question_unusable');
    } else {
      const selected=typeof result==='string' && result.length<=64 && guides.find(guide=>guide.id===result.trim());
      if(selected)return json({kind:'guide',guide:outputGuide(selected)});
    }
  } catch { /* Fail closed; no response payloads or private information are logged. */ }
  return json({error:'provider_unavailable'},502);
}
