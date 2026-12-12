import {momentCipherLimit, momentKinds} from '../app/loom-connected-moment-model.js';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u;
const opaque=/^[A-Za-z0-9_-]+$/u;
export const momentActions=Object.freeze({
 'photos-moment-send':['iv','ciphertext'],
 'photos-moment-list':[],
 'photos-moment-read':['ciphertext'],
 'photos-moment-ack':['ciphertext'],
});
const ttl=3*86_400_000, nudgeCooldown=30*60_000, maxPending=15, maxEvents=120;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const error=(code,status)=>reply({error:code},status);
export function parseMomentPacket(action,body){
 if(action==='photos-moment-list')return {};
 if(action==='photos-moment-ack'||action==='photos-moment-read')
  return typeof body.ciphertext==='string'&&uuid.test(body.ciphertext)?{id:body.ciphertext}:null;
 if(action!=='photos-moment-send'||typeof body.iv!=='string'||body.iv.length!==16||!opaque.test(body.iv)||
  typeof body.ciphertext!=='string'||body.ciphertext.length>momentCipherLimit+64)return null;
 const [id,kind,ciphertext,...extra]=body.ciphertext.split('.');
 if(extra.length||!uuid.test(id)||!momentKinds.includes(kind)||typeof ciphertext!=='string'||
  ciphertext.length<24||ciphertext.length>momentCipherLimit||ciphertext.length%4===1||!opaque.test(ciphertext))return null;
 return {id,kind,iv:body.iv,ciphertext};
}
const key='connected-moments-v1';
const blank=()=>({rows:[],nudgedAt:{owner:0,partner:0},sent:{owner:0,partner:0}});
export async function expirePartnerMoments(store,now,{remove=false}={}){
 const state=await store.get(key);
 if (!state)return;
 if(remove){await store.delete(key);return}
 const rows=state.rows.filter(row=>row.until>now);
 if(rows.length!==state.rows.length)await store.put(key,{...state,rows});
}
export async function nextPartnerMomentExpiry(store,now){
 const state=await store.get(key);
 return Math.min(Infinity,...(state?.rows??[]).map(row=>Math.max(row.until,now+1)));
}
/** This is reached only after active pair, role and mutual sharing checks. */
export async function partnerMomentAction(store,share,now,role,action,data){
 const state=await store.get(key)||blank(), rows=state.rows.filter(row=>row.until>now);
 const matching=rows.find(row=>row.id===data.id), inbound=matching&&matching.sender!==role;
 if(action==='/photos-moment-list'){
  if(rows.length!==state.rows.length)await store.put(key,{...state,rows});
  return reply({items:rows.filter(row=>row.sender!==role&&row.envelope).map(({id,kind,createdAt})=>({id,kind,createdAt}))});
 }
 if(action==='/photos-moment-read')
  return inbound&&matching.envelope?reply({envelope:matching.envelope}):error('moment_missing',404);
 if(action==='/photos-moment-ack'){
  if(!inbound)return error('moment_missing',404);
  // ACK means stored by the receiving device, not seen or opened by the person.
  // Keep a small idempotency tombstone and never reveal ACK status to the sender.
  if(matching.envelope){
   const next=rows.map(row=>row.id===data.id?{...row,envelope:null}:row);
   await store.put(key,{...state,rows:next});
  }
  return reply({ok:true});
 }
 if(action!=='/photos-moment-send')return error('not_found',404);
 if(matching)return matching.sender===role&&matching.kind===data.kind
  ?reply({ok:true,createdAt:matching.createdAt}):error('moment_conflict',409);
 if(rows.filter(row=>row.sender===role&&row.envelope).length>=maxPending||state.sent[role]>=maxEvents)
  return error('moments_limit',429);
 if(data.kind==='nudge'&&state.nudgedAt[role]>0&&now-state.nudgedAt[role]<nudgeCooldown)
  return error('nudge_wait',429);
 const row={id:data.id,kind:data.kind,createdAt:now,until:Math.min(now+ttl,share.expires),sender:role,
  envelope:{iv:data.iv,ciphertext:data.ciphertext}};
 const currentAlarm=await store.getAlarm();
 await store.put(key,{rows:[...rows,row],sent:{...state.sent,[role]:state.sent[role]+1},
  nudgedAt:{...state.nudgedAt,...(data.kind==='nudge'?{[role]:now}:{})}});
 if(!currentAlarm||currentAlarm>row.until)await store.setAlarm(row.until);
 return reply({ok:true,createdAt:now});
}
