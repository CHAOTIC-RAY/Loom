import {expirePartnerMoments} from './partner-moments.mjs';
import {cleanupPartnerPhotos,nextPartnerStorageAlarm,photosForActivePartner} from './partner-photos.mjs';
const route='/api/partner-share';
const slotPattern=/^[A-Za-z0-9_-]{22}$/u, secretPattern=/^[A-Za-z0-9_-]{43}$/u;
const day=86_400_000, shareLifetime=14*day, updateLifetime=2*day;
const reply=(body,status=200)=>Response.json(body,{status,headers:{
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
 'Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'
}});
const err=(code,status)=>reply({error:code},status);
async function smallJson(request){
 if(!request.body||!/^application\/json(?:\s*;|$)/iu.test(request.headers.get('Content-Type')||''))throw Error();
 const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let count=0,raw='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;
  count+=value.length;if(count>61024){await reader.cancel();throw Error()}
  raw+=decoder.decode(value,{stream:true});
 }return JSON.parse(raw+decoder.decode())}finally{reader.releaseLock()}
}
const matches=(v,pattern)=>typeof v==='string'&&pattern.test(v);
const bookActions=['book-index','book-read','book-write'];
const wishActions=['wishlist-read','wishlist-write','wishlist-toggle','wishlist-remove'];
function wishFields(b){
 if(b.action==='wishlist-read')return {};
 if(typeof b.ciphertext!=='string')return null;
 const [id,stamp,ciphertext,...extra]=b.ciphertext.split('.');
 if(extra.length||!matches(id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u)||
    !matches(stamp,/^(0|[1-9][0-9]{0,8})$/u))return null;
 const version=Number(stamp);
 if(b.action==='wishlist-remove')return version&&ciphertext===undefined?{id,version}:null;
 if(!matches(b.iv,/^[A-Za-z0-9_-]{16}$/u)||!matches(ciphertext,/^[A-Za-z0-9_-]{24,14000}$/u)||
    ciphertext.length%4===1||b.action==='wishlist-toggle'&&(!version||ciphertext.length>32))return null;
 return {id,version,iv:b.iv,ciphertext};
}
const petActions=['pets-read','pets-write','pets-clear'];
const moodActions=['mood-read','mood-write','mood-clear'];
const validPetBlob=x=>matches(x?.iv,/^[A-Za-z0-9_-]{16}$/u)&&matches(x?.ciphertext,/^[A-Za-z0-9_-]{24,6100}$/u);
const validBlob=x=>matches(x?.iv,/^[A-Za-z0-9_-]{16}$/u)&&matches(x?.ciphertext,/^[A-Za-z0-9_-]{24,640}$/u);
async function digest(secret){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret)))].map(x=>x.toString(16).padStart(2,'0')).join('')}
const same=(a,b)=>typeof a==='string'&&a.length===b.length&&[...a].reduce((v,x,i)=>v|(x.charCodeAt(0)^b.charCodeAt(i)),0)===0;
export async function handlePartnerShare(request,env){
 const url=new URL(request.url);
 if(url.pathname!==route||url.search)return err('not_found',404);
 if(request.method!=='POST')return err('method_not_allowed',405);
 const origin=request.headers.get('Origin'),site=request.headers.get('Sec-Fetch-Site');
 const website=origin===url.origin&&['same-origin',null].includes(site);
 // Android uses a fixed native HTTPS relay. A cross-site browser request is
 // still denied, and this endpoint never returns CORS opt-in headers.
 const native=origin==='https://loom.local'&&site===null&&request.headers.get('X-Loom-Native')==='1';
 if(!website&&!native)return err('forbidden',403);
 if(!env.LOOM_PARTNER_SHARE||!env.LOOM_PARTNER_RATE)return err('unavailable',503);
 let b;
 try{b=await smallJson(request)}catch{return err('invalid_request',400)}
 if(!b||!matches(b.slot,slotPattern)||!['publish','read','revoke','dates-init','dates-read','dates-write','shopping-read','shopping-write','dates-markers-set','dates-markers-read','dates-markers-clear','energy-read','energy-write','energy-clear','quiz-read','quiz-submit','pigment-read','pigment-submit',...petActions,...moodActions,...bookActions,...wishActions].includes(b.action))return err('invalid_request',400);
 if(b.action!=='read'&&!matches(b.owner,secretPattern))return err('invalid_request',400);
 const allowed=b.action==='publish'?['action','slot','owner','iv','ciphertext','protocol','resumeOnly']:
  b.action==='wishlist-read'?['action','slot','owner']:
  b.action==='wishlist-remove'?['action','slot','owner','ciphertext']:
  wishActions.includes(b.action)?['action','slot','owner','iv','ciphertext']:
    ['book-index','revoke','shopping-read','dates-read','dates-markers-read','dates-markers-clear','energy-read','energy-clear','mood-read','mood-clear','quiz-read','pigment-read','pets-read','pets-clear'].includes(b.action)?['action','slot','owner']:
  ['dates-init','book-read'].includes(b.action)?['action','slot','owner','ciphertext']:
  ['book-write','shopping-write','dates-write','dates-markers-set','energy-write','mood-write','quiz-submit','pigment-submit','pets-write'].includes(b.action)?['action','slot','owner','iv','ciphertext']:['action','slot'];
 if(Object.keys(b).some(key=>!allowed.includes(key)))return err('invalid_request',400);
 const wish=wishActions.includes(b.action)?wishFields(b):undefined;
 if(wish===null)return err('invalid_request',400);
 if(b.action==='dates-init'&&!matches(b.ciphertext,secretPattern))return err('invalid_request',400);
 if(b.action==='dates-markers-set'&&(!matches(b.iv,/^[A-Za-z0-9_-]{16}$/u)||!matches(b.ciphertext,/^[A-Za-z0-9_-]{24,10000}$/u)))return err('invalid_request',400);
 if(b.action==='pets-write'&&!validPetBlob(b))return err('invalid_request',400);
 if(['energy-write','mood-write'].includes(b.action)&&!validBlob(b))return err('invalid_request',400);
 let book;
 if(b.action==='book-read'||b.action==='book-write'){
  const write=b.action==='book-write';
  const parts=typeof b.ciphertext==='string'&&(write
   ?/^(\d{4}-\d\d-\d\d)\.(\d{1,9})\.([A-Za-z0-9_-]{24,60000})$/u
   :/^(\d{4}-\d\d-\d\d)\.(owner|partner)$/u).exec(b.ciphertext);
  if(!parts||write&&!matches(b.iv,/^[A-Za-z0-9_-]{16}$/u))return err('invalid_request',400);
  book=write?{date:parts[1],revision:Number(parts[2]),ciphertext:parts[3],iv:b.iv}:{date:parts[1],author:parts[2]};
 }
 let roundDay,roundCipher;
 if(b.action==='quiz-submit'||b.action==='pigment-submit'){
  if(typeof b.ciphertext!=='string'||!matches(b.iv,/^[A-Za-z0-9_-]{16}$/u))return err('invalid_request',400);
  const part=/^(\d{4}-\d{2}-\d{2})\.([A-Za-z0-9_-]{24,1024})$/u.exec(b.ciphertext);
  if(!part||b.action==='pigment-submit'&&part[2].length>256)return err('invalid_request',400);
  [,roundDay,roundCipher]=part;
 }
 let revision,ciphertext;
 if(b.action==='dates-write'||b.action==='shopping-write'){
  if(!matches(b.iv,/^[A-Za-z0-9_-]{16}$/u)||typeof b.ciphertext!=='string')return err('invalid_request',400);
  const parts=/^(0|[1-9][0-9]{0,11})\.([A-Za-z0-9_-]{24,60000})$/u.exec(b.ciphertext);
  if(!parts)return err('invalid_request',400);
  revision=Number(parts[1]);ciphertext=parts[2];
 }
 if(b.action==='publish'&&(b.protocol!==2||!validBlob(b)||('resumeOnly' in b&&typeof b.resumeOnly!=='boolean')))return err('invalid_request',400);
 try{
  const remote=request.headers.get('CF-Connecting-IP')||'local';
  const limit=await env.LOOM_PARTNER_RATE.limit({key:b.action+':'+remote});
  if(!limit.success)return err('rate_limited',429);
  const data=b.action==='read'?{}:{ownerHash:await digest(b.owner)};
  if(book)Object.assign(data,book);
  if(wish)Object.assign(data,wish);
  if(b.action==='dates-init')data.datesHash=await digest(b.ciphertext);
  if(b.action==='dates-write'||b.action==='shopping-write')Object.assign(data,{revision,ciphertext,iv:b.iv});
  if(b.action==='dates-markers-set'||b.action==='energy-write'||b.action==='mood-write'||b.action==='pets-write')Object.assign(data,{ciphertext:b.ciphertext,iv:b.iv});
  if(b.action==='quiz-submit'||b.action==='pigment-submit')Object.assign(data,{day:roundDay,ciphertext:roundCipher,iv:b.iv});
  if(b.action==='publish'){data.iv=b.iv;data.ciphertext=b.ciphertext;data.protocol=2;data.resumeOnly=b.resumeOnly===true}
  const stub=env.LOOM_PARTNER_SHARE.get(env.LOOM_PARTNER_SHARE.idFromName(b.slot));
  return await stub.fetch(new Request('https://partner.internal/'+b.action,{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  }));
 }catch{return err('unavailable',503)}
}
export class PartnerShare {
 constructor(state){this.state=state}
 async fetch(request){
  const action=new URL(request.url).pathname;
  let b;try{b=await request.json()}catch{return err('invalid_request',400)}
  return this.state.blockConcurrencyWhile(async()=>{
   const store=this.state.storage,now=Date.now(),r=await store.get('share');
   if(action.startsWith('/photos-')||action.startsWith('/clips-'))return photosForActivePartner(store,r,now,action,b);
   if(action==='/read'){
    if(!r||r.expires<=now||r.revoked)return err('not_found',404);
    if(!r.snapshot||r.snapshot.protocol!==2||r.snapshot.until<=now)return reply({snapshot:null});
    return reply({snapshot:{iv:r.snapshot.iv,ciphertext:r.snapshot.ciphertext}});
   }
   if(wishActions.includes(action.slice(1))){
    if(!r||r.expires<=now||r.revoked)return err('not_found',404);
    const role=same(r.ownerHash,b.ownerHash)?'owner':same(r.datesHash,b.ownerHash)?'partner':null;
    if(!role)return err('not_found',404);
    if(!r.datesHash)return err('dates_not_ready',412);
    const items=[...(await store.get('wishlist')||[])];
    if(action==='/wishlist-read')return reply({items});
    const index=items.findIndex(x=>x.id===b.id),prior=items[index];
    const toggle=action==='/wishlist-toggle';
    if(prior&&!toggle&&prior.author!==role)return err('not_author',403);
    if((prior?.version??0)!==b.version||b.version>=999999999)return err('conflict',409);
    if(action==='/wishlist-remove')items.splice(index,1);
    else{
     const version=b.version+1;
     const packet={version,iv:b.iv,ciphertext:b.ciphertext};
     const next={...prior,id:b.id,author:prior?.author||role,version,[toggle?'state':'content']:packet};
     if(prior)items[index]=next;else items.push(next);
    }
    // Reserve space for completion updates so an otherwise full list can
    // still be checked off, including through the size-limited native relay.
    if(items.length>100||JSON.stringify(items).length+items.filter(i=>!i.state).length*120>60000)return err('wishlist_full',409);
    await store.put('wishlist',items);
    return reply({items});
   }
   if(bookActions.includes(action.slice(1))){
    if(!r||r.expires<=now||r.revoked)return err('not_found',404);
    const role=same(r.ownerHash,b.ownerHash)?'owner':same(r.datesHash,b.ownerHash)?'partner':null;
    if(!role)return err('not_found',404);
    if(!r.datesHash)return err('dates_not_ready',412);
    const index=r.book||{};
    if(action==='/book-index')return reply({index});
    const id=b.date+'.'+(action==='/book-write'?role:b.author);
    if(action==='/book-read'){
     const page=index[id]&&await store.get('book:'+id);
     return page?reply(page):err('missing_page',404);
    }
    // Allow the local date on either side of UTC midnight. Never accept arbitrary archive writes.
    const utc=Date.parse(b.date+'T00:00:00Z');
    if(!Number.isFinite(utc)||new Date(utc).toISOString().slice(0,10)!==b.date||
       utc>now+14*3600000||utc+36*3600000<=now)return err('day_changed',409);
    if((index[id]||0)!==b.revision)return err('conflict',409);
    const revision=b.revision+1;
    await store.put('book:'+id,{iv:b.iv,ciphertext:b.ciphertext,revision});
    await store.put('share',{...r,book:{...index,[id]:revision}});
    return reply({revision});
   }
   if(petActions.includes(action.slice(1))){
    if(!r||r.expires<=now||r.revoked)return err('not_found',404);
    const owner=same(r.ownerHash,b.ownerHash);
    const role=owner?'owner':same(r.datesHash,b.ownerHash)?'partner':null;
    if(!role)return err('not_found',404);
    if(owner&&!r.datesHash&&action!=='/pets-clear')return err('dates_not_ready',412);
    const next={...r.pets};
    if(action==='/pets-clear'){
     delete next[role];
     await store.put('share',{...r,pets:next});
     return reply({ok:true});
    }
    if(action==='/pets-write'){
     if(!validPetBlob(b))return err('invalid_request',400);
     next[role]={iv:b.iv,ciphertext:b.ciphertext};
     await store.put('share',{...r,pets:next});
    }
    const other=role==='owner'?'partner':'owner';
    return reply({mine:next[role]??null,theirs:next[role]?next[other]??null:null});
   }
   if(['/quiz-read','/quiz-submit','/pigment-read','/pigment-submit'].includes(action)){
    const field=action.startsWith('/pigment-')?'pigment':'quiz';
    if(!r||r.expires<=now||r.revoked)return err('not_found',404);
    const role=same(r.ownerHash,b.ownerHash)?'owner':same(r.datesHash,b.ownerHash)?'partner':null;
    if(!role)return err('not_found',404);
    const date=new Date(now).toISOString().slice(0,10);
    let round=r[field]?.day===date?r[field]:{day:date,until:Math.min(now-now%day+day,r.expires)};
    if(action.endsWith('-submit')){
     if(b.day!==date)return err('day_changed',409);
     if(!matches(b.iv,/^[A-Za-z0-9_-]{16}$/u)||!matches(b.ciphertext,field==='pigment'?/^[A-Za-z0-9_-]{24,256}$/u:/^[A-Za-z0-9_-]{24,1024}$/u))return err('invalid_request',400);
     if(!round[role]){
      round={...round,[role]:{iv:b.iv,ciphertext:b.ciphertext}};
      const next={...r,[field]:round};
      await store.setAlarm(await nextPartnerStorageAlarm(store,next,await store.get('photos'),now));
      await store.put('share',next);
     }
    }
    const ready=Boolean(round.owner&&round.partner);
    return reply({day:date,submitted:Boolean(round[role]),ready,...(ready?{owner:round.owner,partner:round.partner}:{})});
   }
   // Explicit mood share has separate author slots; it is never supplied by
   // the automatic cycle/energy publisher. Never return an expired packet.
   if(moodActions.includes(action.slice(1))){
    if(!r||r.expires<=now||r.revoked)return err('not_found',404);
    const role=same(r.ownerHash,b.ownerHash)?'owner':same(r.datesHash,b.ownerHash)?'partner':null;
    if(!role)return err('not_found',404);
    if(!r.datesHash)return err('dates_not_ready',412);
    const next={...r.moods};
    if(action==='/mood-write'){
     if(!validBlob(b))return err('invalid_request',400);
     next[role]={iv:b.iv,ciphertext:b.ciphertext,until:Math.min(now+day,r.expires)};
    }else if(action==='/mood-clear')delete next[role];
    if(action!=='/mood-read'){
     const updated={...r,moods:next};
     await store.setAlarm(await nextPartnerStorageAlarm(store,updated,await store.get('photos'),now));
     await store.put('share',updated);
    }
    const packet=key=>next[key]?.until>now?{iv:next[key].iv,ciphertext:next[key].ciphertext}:null;
    return reply({mine:packet(role),theirs:packet(role==='owner'?'partner':'owner')});
   }
   if(action.startsWith('/energy-')){
    if(!r||r.expires<=now||r.revoked)return err('not_found',404);
    if(action==='/energy-read'){
     if(!same(r.ownerHash,b.ownerHash)&&!same(r.datesHash,b.ownerHash))return err('not_found',404);
     const current=r.partnerEnergy;
     return reply({energy:current?.until>now?{iv:current.iv,ciphertext:current.ciphertext}:null});
    }
    if(!r.datesHash)return err('dates_not_ready',412);
    if(!same(r.datesHash,b.ownerHash))return err('not_found',404);
    const next={...r};
    if(action==='/energy-write'&&validBlob(b)){
     next.partnerEnergy={iv:b.iv,ciphertext:b.ciphertext,until:Math.min(now+day,r.expires)};
    }else if(action==='/energy-clear')delete next.partnerEnergy;
    else return err('invalid_request',400);
    await store.setAlarm(await nextPartnerStorageAlarm(store,next,await store.get('photos'),now));
    await store.put('share',next);
    return reply({ok:true});
   }
   if(action==='/shopping-read'||action==='/shopping-write'){
    if(!r||r.expires<=now||r.revoked)return err('not_found',404);
    if(!r.datesHash)return err('dates_not_ready',412);
    if(!same(r.datesHash,b.ownerHash))return err('not_found',404);
    const saved=await store.get('shopping'),revision=saved?.revision??0;
    if(action==='/shopping-read')return reply({revision,list:saved?{iv:saved.iv,ciphertext:saved.ciphertext}:null});
    if(b.revision!==revision)return err('conflict',409);
    await store.put('shopping',{revision:revision+1,iv:b.iv,ciphertext:b.ciphertext});
    return reply({ok:true});
   }
   if(action.startsWith('/dates-')){
    if(!r||r.expires<=now||r.revoked)return err('not_found',404);
    if(action==='/dates-init'){
     if(!same(r.ownerHash,b.ownerHash))return err('not_found',404);
     if(r.datesHash&&!same(r.datesHash,b.datesHash))return err('not_found',404);
     if(!r.datesHash)await store.put('share',{...r,datesHash:b.datesHash});
     return reply({ok:true});
    }
    if(action==='/dates-markers-set'||action==='/dates-markers-clear'){
     if(!same(r.ownerHash,b.ownerHash))return err('not_found',404);
     if(action==='/dates-markers-set')await store.put('share',{...r,markers:{iv:b.iv,ciphertext:b.ciphertext}});
     else if(r.markers){const next={...r};delete next.markers;await store.put('share',next)}
     return reply({ok:true});
    }
    if(action==='/dates-markers-read'){
     if(!r.datesHash)return reply({markers:null});
     if(!same(r.datesHash,b.ownerHash))return err('not_found',404);
     return reply({markers:r.markers??null});
    }
    if(!r.datesHash)return err('dates_not_ready',412);
    if(!same(r.datesHash,b.ownerHash))return err('not_found',404);
    const revision=r.calendar?.revision??0;
    if(action==='/dates-read')return reply({revision,calendar:r.calendar?{iv:r.calendar.iv,ciphertext:r.calendar.ciphertext}:null});
    if(action!=='/dates-write')return err('not_found',404);
    if(b.revision!==revision)return err('conflict',409);
    await store.put('share',{...r,calendar:{revision:revision+1,iv:b.iv,ciphertext:b.ciphertext}});
    return reply({ok:true});
   }
   if(!matches(b?.ownerHash,/^[0-9a-f]{64}$/u))return err('invalid_request',400);
   if(r&&(r.revoked||r.expires<=now||!same(r.ownerHash,b.ownerHash)))return err('not_found',404);
   if(action==='/revoke'){
    const expires=r?.expires??now+shareLifetime;
    await store.setAlarm(expires);await store.put('share',{revoked:true,expires});
    if(await store.get('shopping'))await store.delete('shopping');
    if(await store.get('wishlist'))await store.delete('wishlist');
    for(const id of Object.keys(r?.book||{}))await store.delete('book:'+id);
    await expirePartnerMoments(store,now,{remove:true});
    await cleanupPartnerPhotos(store,await store.get('photos'),now,{all:true,remove:true});
    return reply({ok:true});
   }
   if(action!=='/publish'||b.protocol!==2||!validBlob(b))return err('invalid_request',400);
   if(!r&&b.resumeOnly===true)return err('not_found',404);
   const expires=r?.expires??now+shareLifetime;
   const record={...r,ownerHash:b.ownerHash,expires,snapshot:{protocol:2,iv:b.iv,ciphertext:b.ciphertext,until:Math.min(now+updateLifetime,expires)}};
   await store.setAlarm(await nextPartnerStorageAlarm(store,record,await store.get('photos'),now));await store.put('share',record);
   return reply({ok:true,expires});
  });
 }
 async alarm(){
  return this.state.blockConcurrencyWhile(async()=>{
  const store=this.state.storage,now=Date.now(),r=await store.get('share');
  if(!r||r.expires<=now){await store.deleteAll();return}
  if(r.snapshot?.until<=now||r.partnerEnergy?.until<=now||r.quiz?.until<=now||r.pigment?.until<=now||Object.values(r.moods||{}).some(m=>m.until<=now)){
   if(r.snapshot?.until<=now)delete r.snapshot;
   if(r.partnerEnergy?.until<=now)delete r.partnerEnergy;
   if(r.quiz?.until<=now)delete r.quiz;
   if(r.pigment?.until<=now)delete r.pigment;
   for(const role of ['owner','partner'])if(r.moods?.[role]?.until<=now)delete r.moods[role];
   await store.put('share',r);
  }
  await expirePartnerMoments(store,now);
  const photos=await cleanupPartnerPhotos(store,await store.get('photos'),now);
  await store.setAlarm(await nextPartnerStorageAlarm(store,r,photos,now));
  });
 }
}
