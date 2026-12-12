import {clipCipherMaxChars,clipResponseLimit} from '../app/loom-partner-memory-clip.js';
export const partnerClipsRoute='/api/partner-clips';
const clipFields={'clips-send':['iv','ciphertext'],'clips-list':[],'clips-read':['ciphertext'],'clips-ack':['ciphertext']};
const slot=/^[A-Za-z0-9_-]{22}$/u, secret=/^[A-Za-z0-9_-]{43}$/u;
const id=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const base64url=/^[A-Za-z0-9_-]+$/u, iv=/^[A-Za-z0-9_-]{16}$/u;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
 'Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'};
const error=(code,status)=>Response.json({error:code},{status,headers});
async function readBody(request,cap){
 if(!request.body||!/^application\/json(?:\s*;|$)/iu.test(request.headers.get('Content-Type')||''))return {status:400};
 if(Number(request.headers.get('Content-Length'))>cap)return {status:413};
 const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,raw='';
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   bytes+=value.length;
   if(bytes>cap){await reader.cancel();return {status:413}}
   raw+=decoder.decode(value,{stream:true});
  }
  return {value:JSON.parse(raw+decoder.decode())};
 }catch{return {status:400}}
 finally{reader.releaseLock()}
}
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
const internal=(action,data)=>new Request('https://partner.internal/'+action,{
 method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),
});
export async function handlePartnerClips(request,env){
 const url=new URL(request.url);
 if(url.pathname!==partnerClipsRoute||url.search)return error('not_found',404);
 if(request.method!=='POST')return error('method_not_allowed',405);
 const origin=request.headers.get('Origin'),site=request.headers.get('Sec-Fetch-Site');
 const web=origin===url.origin&&['same-origin',null].includes(site);
 const android=origin==='https://loom.local'&&site===null&&request.headers.get('X-Loom-Native')==='1';
 if(!web&&!android)return error('forbidden',403);
 if(!env.LOOM_PARTNER_SHARE||!env.LOOM_PARTNER_RATE)return error('unavailable',503);
 const s=request.headers.get('X-Loom-Clip-Slot')||'',
  auth=request.headers.get('X-Loom-Clip-Token')||'',
  action=request.headers.get('X-Loom-Clip-Action')||'';
 if(!slot.test(s)||!secret.test(auth)||!Object.hasOwn(clipFields,action))return error('invalid_request',400);
 const cap=action==='clips-send'?clipResponseLimit:512;
 if(Number(request.headers.get('Content-Length'))>cap)return error('clip_too_large',413);
 try{
  const remote=request.headers.get('CF-Connecting-IP')||'local';
  if(!(await env.LOOM_PARTNER_RATE.limit({key:action+':'+remote})).success)return error('rate_limited',429);
  const authHash=await hash(auth),stub=env.LOOM_PARTNER_SHARE.get(env.LOOM_PARTNER_SHARE.idFromName(s));
  // Authorize before reading a larger request. Commit rechecks both consent and pairing;
  // the object never holds its serialization gate across a client upload.
  if(action==='clips-send'){
   const allowed=await stub.fetch(internal('clips-check',{authHash}));
   if(!allowed.ok)return allowed;
  }
  const {status,value:b}=await readBody(request,cap);
  if(status)return error(status===413?'clip_too_large':'invalid_request',status);
  const fields=clipFields[action];
  if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).length!==fields.length||Object.keys(b).some(k=>!fields.includes(k)))
   return error('invalid_request',400);
  const scoped={authHash};
  if(action==='clips-read'||action==='clips-ack'){
   if(typeof b.ciphertext!=='string'||!id.test(b.ciphertext))return error('invalid_request',400);
   scoped.id=b.ciphertext;
  }
  if(action==='clips-send'){
   if(typeof b.iv!=='string'||!iv.test(b.iv)||typeof b.ciphertext!=='string')return error('invalid_request',400);
   if(b.ciphertext.length>37+clipCipherMaxChars)return error('clip_too_large',413);
   const key=b.ciphertext.slice(0,36),data=b.ciphertext.slice(37);
   if(!id.test(key)||b.ciphertext[36]!=='.'||data.length<70||data.length%4===1||!base64url.test(data))
    return error('invalid_request',400);
   Object.assign(scoped,{id:key,iv:b.iv,ciphertext:data});
  }
  return await stub.fetch(internal(action,scoped));
 }catch{return error('unavailable',503)}
}
