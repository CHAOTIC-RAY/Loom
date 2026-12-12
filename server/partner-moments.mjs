import {momentCipherLimit, momentKinds} from '../app/loom-connected-moment-model.js';
import {enclosureActions,enclosureCipherMax,validateEnclosureEnvelope} from '../app/loom-open-when-enclosure.js';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u;
const opaque=/^[A-Za-z0-9_-]+$/u;
const sealedKeys=Object.values(enclosureActions),sealedAction=action=>sealedKeys.includes(action);
export const momentActions=Object.freeze({
 'photos-moment-send':['iv','ciphertext'],
 'photos-moment-list':[],
 'photos-moment-read':['ciphertext'],
 'photos-moment-ack':['ciphertext'],
 [enclosureActions.send]:['iv','ciphertext'],
 [enclosureActions.list]:[],
 [enclosureActions.read]:['ciphertext'],
 [enclosureActions.ack]:['ciphertext'],
});
const ttl=3*86_400_000, nudgeCooldown=30*60_000, maxPending=15, maxEvents=120,maxSealedPending=4;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const error=(code,status)=>reply({error:code},status);
export function parseMomentPacket(action,body){
 if(action==='photos-moment-list'||action===enclosureActions.list)return {};
 if(action==='photos-moment-ack'||action==='photos-moment-read'||action===enclosureActions.ack||action===enclosureActions.read)
  return typeof body.ciphertext==='string'&&uuid.test(body.ciphertext)?{id:body.ciphertext}:null;
 if(action===enclosureActions.send){
  if(typeof body.ciphertext!=='string'||body.ciphertext.length>enclosureCipherMax+183||body.ciphertext[36]!=='.')return null;
  const id=body.ciphertext.slice(0,36),ciphertext=body.ciphertext.slice(37);
  if(!uuid.test(id))return null;
  try{validateEnclosureEnvelope({iv:body.iv,ciphertext});return {id,kind:'open-when',iv:body.iv,ciphertext};}catch{return null;}
 }
 if(action!=='photos-moment-send'||typeof body.iv!=='string'||body.iv.length!==16||!opaque.test(body.iv)||
  typeof body.ciphertext!=='string'||body.ciphertext.length>momentCipherLimit+64)return null;
 const [id,kind,ciphertext,...extra]=body.ciphertext.split('.');
 if(extra.length||!uuid.test(id)||!momentKinds.includes(kind)||typeof ciphertext!=='string'||
  ciphertext.length<24||ciphertext.length>momentCipherLimit||ciphertext.length%4===1||!opaque.test(ciphertext))return null;
 return {id,kind,iv:body.iv,ciphertext};
}
const key='connected-moments-v1',mediaKey=id=>'open-when-sealed:'+id;
const blank=()=>({rows:[],nudgedAt:{owner:0,partner:0},sent:{owner:0,partner:0}});
const pending=row=>row.enclosure?row.pending===true:Boolean(row.envelope);
const atomic=(store,fn)=>typeof store.transaction==='function'?store.transaction(fn):fn(store);
async function removeExpired(store,state,now,remove){
 const expired=state.rows.filter(row=>remove||row.until<=now);
 if(!expired.length&&!remove)return state;
 const next={...state,rows:remove?[]:state.rows.filter(row=>row.until>now)};
 await atomic(store,async tx=>{
  for(const row of expired)if(row.enclosure&&row.pending)await tx.delete(mediaKey(row.id));
  if(remove)await tx.delete(key);else await tx.put(key,next);
 });
 return next;
}
export async function expirePartnerMoments(store,now,{remove=false}={}){
 const state=await store.get(key);
 if(state)await removeExpired(store,state,now,remove);
}
export async function nextPartnerMomentExpiry(store,now){
 const state=await store.get(key);
 return Math.min(Infinity,...(state?.rows??[]).map(row=>Math.max(row.until,now+1)));
}
/** This is reached only after active pair, role and mutual sharing checks. */
export async function partnerMomentAction(store,share,now,role,action,data){
 const state=await removeExpired(store,await store.get(key)||blank(),now,false),rows=state.rows;
 const sealed=sealedAction(action.slice(1));
 const matching=rows.find(row=>row.id===data.id),inbound=matching&&matching.sender!==role&&Boolean(matching.enclosure)===sealed;
 if(action==='/photos-moment-list'||action==='/'+enclosureActions.list)
  return reply({items:rows.filter(row=>row.sender!==role&&pending(row)&&Boolean(row.enclosure)===sealed).map(({id,kind,createdAt})=>({id,kind,createdAt}))});
 if(action==='/photos-moment-read'||action==='/'+enclosureActions.read){
  const envelope=inbound&&(sealed?(matching.pending&&await store.get(mediaKey(matching.id))):matching.envelope);
  return envelope?reply({envelope}):error('moment_missing',404);
 }
 if(action==='/photos-moment-ack'||action==='/'+enclosureActions.ack){
  if(!inbound)return error('moment_missing',404);
  // ACK means persisted on the recipient’s device, not viewed.
  if(pending(matching)){
   const next=rows.map(row=>row.id===data.id?{...row,...(sealed?{pending:false}:{envelope:null})}:row);
   await atomic(store,async tx=>{if(sealed)await tx.delete(mediaKey(matching.id));await tx.put(key,{...state,rows:next});});
  }
  return reply({ok:true});
 }
 if(action!=='/photos-moment-send'&&action!=='/'+enclosureActions.send)return error('not_found',404);
 if(matching)return matching.sender===role&&matching.kind===data.kind&&Boolean(matching.enclosure)===sealed
  ?reply({ok:true,createdAt:matching.createdAt}):error('moment_conflict',409);
 const queued=rows.filter(row=>row.sender===role&&pending(row));
 if(queued.length>=maxPending||sealed&&queued.filter(x=>x.enclosure).length>=maxSealedPending||state.sent[role]>=maxEvents)
  return error('moments_limit',429);
 if(data.kind==='nudge'&&state.nudgedAt[role]>0&&now-state.nudgedAt[role]<nudgeCooldown)
  return error('nudge_wait',429);
 const envelope={iv:data.iv,ciphertext:data.ciphertext};
 const row={id:data.id,kind:data.kind,createdAt:now,until:Math.min(now+ttl,share.expires),sender:role,
  ...(sealed?{enclosure:true,pending:true}:{envelope})};
 const currentAlarm=await store.getAlarm();
 if(!currentAlarm||currentAlarm>row.until)await store.setAlarm(row.until);
 await atomic(store,async tx=>{
  if(sealed)await tx.put(mediaKey(row.id),envelope);
  await tx.put(key,{rows:[...rows,row],sent:{...state.sent,[role]:state.sent[role]+1},
   nudgedAt:{...state.nudgedAt,...(data.kind==='nudge'?{[role]:now}:{})}});
 });
 return reply({ok:true,createdAt:now});
}
