import {momentActions,parseMomentPacket,partnerMomentAction,expirePartnerMoments,nextPartnerMomentExpiry} from './partner-moments.mjs';
const slotRe=/^[A-Za-z0-9_-]{22}$/u, secretRe=/^[A-Za-z0-9_-]{43}$/u;
export const photoPlainMaxBytes=192*1024, photoCipherMaxChars=Math.ceil((photoPlainMaxBytes+16)*4/3);
export const photoRequestMaxBytes=photoCipherMaxChars+512, photoTtlMs=3*86_400_000;
export const partnerPhotosRoute='/api/partner-photos';
const idRe=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const ivRe=/^[A-Za-z0-9_-]{16}$/u, cipherRe=/^[A-Za-z0-9_-]+$/u;
const match=(v,re)=>typeof v==='string'&&re.test(v);
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
 'Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'};
const reply=(x,status=200)=>Response.json(x,{headers,status});
const err=(error,status)=>reply({error},status);
const fields={
 'photos-init':['ciphertext'],'photos-enable':[],'photos-disable':[],'photos-status':[],
 ...momentActions, 'photos-send':['iv','ciphertext'],'photos-list':[],'photos-read':['ciphertext'],'photos-ack':['ciphertext'],
};
const hash=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&
 Array.from(a).reduce((v,x,i)=>v|(x.charCodeAt(0)^b.charCodeAt(i)),0)===0;
async function readJson(request){
 if(!request.body||!/^application\/json(?:\s*;|$)/iu.test(request.headers.get('Content-Type')||''))return {status:400};
 const len=Number(request.headers.get('Content-Length'));
 if(Number.isFinite(len)&&len>photoRequestMaxBytes)return {status:413};
 const r=request.body.getReader(), decode=new TextDecoder('utf-8',{fatal:true});
 let count=0, raw='';
 try{
  for(;;){
   const {done,value}=await r.read();if(done)break;
   count+=value.length;
   if(count>photoRequestMaxBytes){await r.cancel();return {status:413};}
   raw+=decode.decode(value,{stream:true});
  }
  return {body:JSON.parse(raw+decode.decode())};
 }catch{return {status:400};}
 finally{r.releaseLock();}
}
export async function handlePartnerPhotos(request,env){
 const url=new URL(request.url);
 if(url.pathname!==partnerPhotosRoute||url.search)return err('not_found',404);
 if(request.method!=='POST')return err('method_not_allowed',405);
 const origin=request.headers.get('Origin'), site=request.headers.get('Sec-Fetch-Site');
 const website=origin===url.origin&&['same-origin',null].includes(site);
 const native=origin==='https://loom.local'&&site===null&&request.headers.get('X-Loom-Native')==='1';
 if(!website&&!native)return err('forbidden',403);
 if(!env.LOOM_PARTNER_SHARE||!env.LOOM_PARTNER_RATE)return err('unavailable',503);
 const {status,body:b}=await readJson(request);
 if(status)return err(status===413?'photo_too_large':'invalid_request',status);
 if(!b||typeof b!=='object'||Array.isArray(b)||typeof b.action!=='string'||!Object.hasOwn(fields,b.action)||!match(b.slot,slotRe)||!match(b.owner,secretRe))
  return err('invalid_request',400);
 const allowed=['action','slot','owner',...fields[b.action]];
 if(Object.keys(b).length!==allowed.length||Object.keys(b).some(k=>!allowed.includes(k)))return err('invalid_request',400);
 const scoped=Object.hasOwn(momentActions,b.action)?parseMomentPacket(b.action,b):{}; if(!scoped)return err('invalid_request',400);
 if(b.action==='photos-init'){
  if(!match(b.ciphertext,secretRe))return err('invalid_request',400);
  scoped.accessHash=await hash(b.ciphertext);
 }
 if(b.action==='photos-read'||b.action==='photos-ack'){
  if(!match(b.ciphertext,idRe))return err('invalid_request',400);
  scoped.id=b.ciphertext;
 }
 if(b.action==='photos-send'){
  if(typeof b.ciphertext!=='string'||!match(b.iv,ivRe)||b.ciphertext.length>37+photoCipherMaxChars)return err('invalid_request',400);
  const id=b.ciphertext.slice(0,36),ciphertext=b.ciphertext.slice(37);
  if(b.ciphertext[36]!=='.'||!match(id,idRe)||ciphertext.length<27||ciphertext.length%4===1||!match(ciphertext,cipherRe))
   return err('invalid_request',400);
  Object.assign(scoped,{id,iv:b.iv,ciphertext});
 }
 try{
  // Distinct from existing cycle/calendar rate buckets. No credentials or data in the limiter key.
  const remote=request.headers.get('CF-Connecting-IP')||'local';
  if(!(await env.LOOM_PARTNER_RATE.limit({key:b.action+':'+remote})).success)return err('rate_limited',429);
  const data={...scoped,authHash:await hash(b.owner)};
  const object=env.LOOM_PARTNER_SHARE.get(env.LOOM_PARTNER_SHARE.idFromName(b.slot));
  return await object.fetch(new Request('https://partner.internal/'+b.action,{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  }));
 }catch{return err('unavailable',503);}
}

const rowKey=id=>'photo:'+id;
const blank=()=>({accessHash:null,owner:false,partner:false,pending:[],seen:[]});
const other=role=>role==='owner'?'partner':'owner';
const status=(photos,role)=>({enabled:photos[role],partnerEnabled:photos[other(role)],ready:photos.owner&&photos.partner});
const pendingLimit=12, sendLimit=128;
export function nextPartnerAlarm(share, photos, now){
 const pending=photos?.pending??[];
 return Math.min(share.expires,share.snapshot?.until?Math.max(now+1,share.snapshot.until):Infinity,
  share.partnerEnergy?.until?Math.max(now+1,share.partnerEnergy.until):Infinity,
  ...Object.values(share.moods||{}).map(m=>Math.max(now+1,m.until)),
  share.quiz?.until?Math.max(now+1,share.quiz.until):Infinity,
  share.pigment?.until?Math.max(now+1,share.pigment.until):Infinity,
  ...pending.filter(item=>item.until>now).map(item=>item.until));
}
export async function nextPartnerStorageAlarm(store,share,photos,now){return Math.min(nextPartnerAlarm(share,photos,now),await nextPartnerMomentExpiry(store,now))}
export async function cleanupPartnerPhotos(store,photos,now,{all=false,remove=false}={}){
 if(!photos)return photos;
 const expired=photos.pending.filter(item=>all||item.until<=now);
 if(!expired.length&&!remove)return photos;
 const next={...photos,pending:photos.pending.filter(item=>!all&&item.until>now)};
 const writes=expired.map(item=>store.delete(rowKey(item.id)));
 writes.push(remove?store.delete('photos'):store.put('photos',next));
 await Promise.all(writes);
 return remove?null:next;
}

/** Called inside the existing PartnerShare object's serialized gate. */
export async function photosForActivePartner(store,share,now,action,b){
 if(!share||share.revoked||share.expires<=now)return err('not_found',404);
 let p=await store.get('photos')||blank();
 const owner=same(share.ownerHash,b.authHash);
 const role=owner?'owner':same(p.accessHash,b.authHash)?'partner':null;
 if(!role)return err(p.accessHash?'not_found':'photos_not_configured',p.accessHash?404:412);
 if(action==='/photos-init'){
  if(!owner||p.accessHash&&!same(p.accessHash,b.accessHash))return err('not_found',404);
  p={...p,owner:true,accessHash:b.accessHash};
  await store.put('photos',p);
  return reply(status(p,role));
 }
 const clip=action.startsWith('/clips-');
 const sameKind=item=>Boolean(item.clip)===clip;
 if(action==='/clips-check')return p.owner&&p.partner?reply({ok:true}):err('photos_not_enabled',412);
 if(action==='/photos-status')return reply(status(p,role));
 if(action==='/photos-enable'){
  if(!p.accessHash)return err('photos_not_configured',412);
  p={...p,[role]:true};
  await store.put('photos',p);
  return reply(status(p,role));
 }
 if(action==='/photos-disable'){
  p={...p,[role]:false};
  await cleanupPartnerPhotos(store,p,now,{all:true});
  await expirePartnerMoments(store,now,{remove:true});
  await store.put('photos',{...p,pending:[]});
  await store.setAlarm(await nextPartnerStorageAlarm(store,share,null,now));
  return reply(status(p,role));
 }
 if(action.startsWith('/photos-moment-')){
  return p.owner&&p.partner?partnerMomentAction(store,share,now,role,action,b):err('photos_not_enabled',412);
 }
 if(p.owner&&p.partner){
  p=await cleanupPartnerPhotos(store,p,now);
  const seen=p.seen.find(item=>item.id===b.id);
  const match=p.pending.find(item=>item.id===b.id&&sameKind(item));
  if(action==='/photos-send'||action==='/clips-send'){
   if(seen)return seen.sender===role&&sameKind(seen)?reply({ok:true,createdAt:seen.createdAt}):err('photo_conflict',409);
   if(p.pending.filter(item=>item.sender===role&&sameKind(item)).length>=(clip?3:pendingLimit))return err('photos_inbox_full',409);
   if(p.seen.filter(item=>item.sender===role&&sameKind(item)).length>=(clip?48:sendLimit))return err('photos_send_limit',429);
   const data={id:b.id,sender:role,createdAt:now,...(clip?{clip:true}:{})};
   const row={...data,until:Math.min(now+photoTtlMs,share.expires)};
   p={...p,pending:[...p.pending,row],seen:[...p.seen,data]};
   await Promise.all([
    store.put(rowKey(b.id),{iv:b.iv,ciphertext:b.ciphertext}),
    store.put('photos',p),
    store.setAlarm(await nextPartnerStorageAlarm(store,share,p,now)),
   ]);
   return reply({ok:true,createdAt:now});
  }
  if(action==='/photos-list'||action==='/clips-list')return reply({items:p.pending.filter(item=>item.sender!==role&&sameKind(item)).map(({id,createdAt})=>({id,createdAt}))});
  if(action==='/photos-read'||action==='/clips-read'){
   if(!match||match.sender===role)return err('photo_missing',404);
   const envelope=await store.get(rowKey(b.id));
   return envelope?reply({envelope}):err('photo_missing',404);
  }
  if(action==='/photos-ack'||action==='/clips-ack'){
   if(!seen||seen.sender===role||!sameKind(seen))return err('photo_missing',404);
   if(match){
    p={...p,pending:p.pending.filter(item=>item.id!==b.id)};
    await Promise.all([store.delete(rowKey(b.id)),store.put('photos',p),store.setAlarm(await nextPartnerStorageAlarm(store,share,p,now))]);
   }
   return reply({ok:true});
  }
 }
 if(action==='/photos-list'||action==='/clips-list')return reply({items:[]});
 return err('photos_not_enabled',412);
}
