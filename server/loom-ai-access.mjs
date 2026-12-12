import {logDateTopic,cleanLogDateQuestion} from '../app/loom-log-followup.js';
import { cleanGreetings, GREETING_FIXED_REQUEST, GREETING_RULES } from './casual-reflection.mjs';
import { loomFirebaseConfig } from '../app/loom-firebase-config.js';
import { personalPromptFor, cleanQuestion } from './openrouter-loom.mjs';

const APK='https://loom.local';
const LIVE='https://loom.chaoticstudio.workers.dev';
const personalProviders=Object.freeze({
 gemini:{url:'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',key:/^(?:[A-Za-z0-9_-]{30,128}|AQ\.[A-Za-z0-9_-]{30,125})$/u},
 openrouter:{url:'https://openrouter.ai/api/v1/chat/completions',key:/^sk-or-v1-[A-Za-z0-9_-]{40,150}$/u},
});
function originOk(request){
 const url=new URL(request.url),origin=request.headers.get('Origin');
 return url.origin===LIVE&&!url.search&&!url.hash&&(origin===APK||origin===LIVE);
}
function cors(request){
 return request.headers.get('Origin')===APK?{'Access-Control-Allow-Origin':APK,Vary:'Origin'}:{};
}
function json(request,data={},status=200){
 return Response.json(data,{status,headers:{...cors(request),'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
}
async function smallJson(stream,max){
 if(!stream)return null;
 const reader=stream.getReader();let text='',n=0;
 try{
  const dec=new TextDecoder('utf-8',{fatal:true});
  while(true){
   const part=await reader.read();if(part.done)break;
   n+=part.value.byteLength;if(n>max){await reader.cancel();return null;}
   text+=dec.decode(part.value,{stream:true});
  }
  return JSON.parse(text+dec.decode());
 }catch{return null}finally{reader.releaseLock()}
}
async function rate(request,env,scope){
 const ip=request.headers.get('CF-Connecting-IP');
 if(!ip||!/^[0-9a-f:.]{3,45}$/iu.test(ip))return false;
 try{return (await env.LOOM_PARTNER_RATE.limit({key:'loom-ai-'+scope+':'+ip}))?.success===true}
 catch{return false}
}
const normalizedEmail=value=>typeof value==='string'?value.trim().toLowerCase():'';
export async function isApprovedGoogleToken(token,env,fetcher=fetch,now=Date.now()){
 const emails=(env?.LOOM_SHARED_AI_EMAILS||'').split(/[\n,]+/u).map(normalizedEmail).filter(Boolean);
 if(!emails.length||typeof token!=='string'||token.length>8192||!/^[-\w]+\.[-\w]+\.[-\w]+$/u.test(token))return false;
 try{
  const payload=token.split('.')[1].replaceAll('-','+').replaceAll('_','/');
  const claims=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload.padEnd(Math.ceil(payload.length/4)*4,'=')),c=>c.charCodeAt(0))));
  const seconds=Math.floor(now/1000),email=normalizedEmail(claims.email);
  // These claims only reject unsuitable tokens early. Google validates this exact token below.
  if(claims.aud!==loomFirebaseConfig.projectId||claims.iss!=='https://securetoken.google.com/'+loomFirebaseConfig.projectId||
     !Number.isFinite(claims.exp)||claims.exp<=seconds||claims.iat>seconds+60||
     !claims.sub||claims.sub.length>128||claims.email_verified!==true||claims.firebase?.sign_in_provider!=='google.com'||!emails.includes(email))return false;
  const url='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(loomFirebaseConfig.apiKey);
  const lookup=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),redirect:'error',signal:AbortSignal.timeout(6000)});
  if(!lookup.ok)return false;
  const result=await smallJson(lookup.body,24576);
  const account=result?.users?.length===1?result.users[0]:null;
  return Boolean(account&&!account.disabled&&account.localId===claims.sub&&account.emailVerified===true&&normalizedEmail(account.email)===email&&
   account.providerUserInfo?.some(p=>p.providerId==='google.com'&&normalizedEmail(p.email)===email));
 }catch{return false}
}
function bearer(request){return /^Bearer (\S+)$/u.exec(request.headers.get('Authorization')||'')?.[1]||'';}
export async function handleConfiguredAi(request,env,{shared,fetcher=fetch}={}){
 if(!originOk(request))return json(request,{error:'unavailable'},404);
 const path=new URL(request.url).pathname;
 if(request.method==='OPTIONS'&&request.headers.get('Origin')===APK)return new Response(null,{status:204,headers:{
  ...cors(request),'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'authorization, content-type','Cache-Control':'no-store'
 }});
 if(request.method!=='POST')return json(request,{error:'unavailable'},404);
 const key=bearer(request);
 if(path!=='/api/loom-personal-followup'){
  if(!key)return json(request,{error:'account_required'},401);
  if(!await rate(request,env,'account'))return json(request,{error:'client_rate_limited'},429);
  if(!await isApprovedGoogleToken(key,env,fetcher))return json(request,{error:'account_not_approved'},403);
  if(path==='/api/loom-ai-access')return json(request,{available:true});
  if(typeof shared!=='function')return json(request,{error:'unavailable'},503);
  const headers=new Headers(request.headers);
  headers.delete('Authorization');headers.delete('Cookie');
  if(request.headers.get('Origin')===APK){headers.set('X-Loom-Native','1');headers.delete('Sec-Fetch-Site');}
  const response=await shared(new Request(request,{headers}));
  const out=new Headers(response.headers);
  for(const [name,value] of Object.entries(cors(request)))out.set(name,value);
  return new Response(response.body,{status:response.status,headers:out});
 }
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/iu.test(request.headers.get('Content-Type')||'')||request.headers.has('Content-Encoding'))
  return json(request,{error:'invalid_request'},415);
 const data=await smallJson(request.body,160);
 const provider=typeof data?.provider==='string'&&Object.hasOwn(personalProviders,data.provider)?personalProviders[data.provider]:null;
 const greetings=data?.provider==='gemini'&&data?.topic==='greetings';
 const prompt=greetings?GREETING_RULES+' '+GREETING_FIXED_REQUEST:typeof data?.topic==='string'?personalPromptFor(data.topic):null;
 if(!provider||!provider.key.test(key)||!prompt||data.consent!==true||Object.keys(data).some(k=>!['provider','topic','consent'].includes(k)))return json(request,{error:'invalid_request'},400);
 if(!await rate(request,env,'personal'))return json(request,{error:'client_rate_limited'},429);
 try{
  const gemini=data.provider==='gemini';
  const response=await fetcher(provider.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
   headers:{'Content-Type':'application/json',...(gemini?{'x-goog-api-key':key}:{Authorization:'Bearer '+key})},
   body:JSON.stringify(gemini?{contents:[{parts:[{text:prompt}]}],generationConfig:greetings?{maxOutputTokens:450,responseMimeType:'application/json'}:{maxOutputTokens:200}}:
    {model:'openrouter/free',messages:[{role:'user',content:prompt}],max_tokens:120})});
  if(!response.ok)return json(request,{error:response.status===429?'provider_rate_limited':'provider_unavailable'},response.status===429?429:502);
  const result=await smallJson(response.body,32768);
  const text=gemini?result?.candidates?.[0]?.content?.parts?.find(p=>p.thought!==true&&typeof p.text==='string')?.text:result?.choices?.[0]?.message?.content;
  if(greetings){
   const deck=cleanGreetings(text);
   return deck?json(request,{kind:'greetings',greetings:deck}):json(request,{error:'provider_unavailable'},502);
  }
  const reply=(data.topic===logDateTopic?cleanLogDateQuestion:cleanQuestion)(text);
  return reply?json(request,{kind:'reply',reply}):json(request,{error:'provider_unavailable'},502);
 }catch{return json(request,{error:'provider_unavailable'},502)}
}
