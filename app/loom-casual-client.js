import {logDateTopic,cleanLogDateQuestion} from './loom-log-followup.js';
import {draftTopics} from './loom-ai-guide.js';
const key='loom-casual-preview-consent-v1';
const codePattern=/^[A-Za-z0-9_-]{43}$/u;
const topics=new Set(['pressure','focus','next','worry','low','frustrated','positive','support','alone','feelings','general']);
let ownerCode='';

const nativeBridge=()=>globalThis.LoomAndroid?.requestAiPreview;
export const casualSupported=()=>!globalThis.LoomAndroid||typeof nativeBridge()==='function';
let provider='';
let reqSequence=0;
const waitingForNative=new Map();
function nativeRequest(code,mode,topic='',publicTopic=false,configuredKind=''){
 return new Promise((resolve,reject)=>{
  const id='ai-'+(++reqSequence);
  const finish=()=>{clearTimeout(timeout);waitingForNative.delete(id);};
  const timeout=setTimeout(()=>{finish();reject(new Error('AI request timed out'));},19000);
  waitingForNative.set(id,(status,raw)=>{
   finish();
   try{resolve(new Response(raw,{status,headers:{'Content-Type':'application/json'}}));}
   catch(e){reject(e)}
  });
  try{
   const started=configuredKind?globalThis.LoomAndroid.requestConfiguredAi(id,code,configuredKind,mode,topic):publicTopic?(mode==='guide-draft'?globalThis.LoomAndroid.requestAiGuideDraft(id,topic):globalThis.LoomAndroid.requestAiFollowup(id,topic)):globalThis.LoomAndroid.requestAiPreview(id,code,mode,topic);
   if(started)return;
  }catch{}
  finish();reject(new Error('AI request unavailable'));
 });
}
if(typeof window!=='undefined')window.loomAiPreviewResult=(id,status,body)=>{
 const fn=waitingForNative.get(String(id));if(!fn)return;
 waitingForNative.delete(String(id));fn(Number(status),String(body));
};
function openrouterRequest(method,code,body){
 if(globalThis.LoomAndroid)return nativeRequest(code,body?.mode||'capability',body?.topic||'');
 return fetch('/api/openrouter-loom',{method,cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(16000),
  headers:{Authorization:'Bearer '+code,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
}
export const openRouterUnlocked=()=>casualUnlocked()&&provider==='openrouter';

export const casualConsent=()=>{try{return localStorage.getItem(key)==='1'}catch{return false}};
export function setCasualConsent(value){
 if(!value)lockCasual();
 try{if(value)localStorage.setItem(key,'1');else{localStorage.removeItem(key);localStorage.removeItem('loom-generic-greetings-v1');}return true}catch{return false}
}
export const lockCasual=()=>{ownerCode='';provider='';};
export const casualUnlocked=()=>aiConnectionType()!=='gemini'&&Boolean(ownerCode)&&casualConsent();
export function casualTopic(intent){
 if(intent&&typeof intent==='object'&&topics.has(intent.cue))return intent.cue;
 return ['feelings','next','support'][intent]||'general';
}
const request=(method,code,body)=>fetch('/api/casual-reflection',{
 method,cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10500),
 headers:{Authorization:'Bearer '+code,...(body?{'Content-Type':'application/json'}:{})},
 ...(body?{body:JSON.stringify(body)}:{})
});
export async function unlockCasual(value){
 const code=String(value).trim();
 if(aiConnectionType()==='gemini'||!casualConsent()||!codePattern.test(code))return false;
 try{
  const candidate=await openrouterRequest('GET',code);
  if(candidate.ok&&(await candidate.json()).available===true&&casualConsent()&&aiConnectionType()!=='gemini'){
   ownerCode=code;provider='openrouter';return true;
  }
 }catch{}
 if(globalThis.LoomAndroid||aiConnectionType()==='gemini')return false;
 const r=await request('GET',code);
 if(!r.ok||!(await r.json()).available||!casualConsent()||aiConnectionType()==='gemini')return false;
 ownerCode=code;provider='nvidia';
 return true;
}
export async function casualReflection(topic){
 if(!casualUnlocked()||!topics.has(topic))return null;
 const r=openRouterUnlocked()?await openrouterRequest('POST',ownerCode,{mode:'reflection',topic,consent:true}):await request('POST',ownerCode,{topic,consent:true});
 if(r.status===429){
  const problem=await r.json().catch(()=>null);
  if(problem?.error==='quota_exhausted')return {limited:true};
  if(problem?.error==='provider_rate_limited')return {busy:true};
  return null;
 }
 if(r.status===404){lockCasual();return null}
 if(!r.ok||!casualUnlocked())return null;
 const body=await r.json();
 return body.kind==='reply'&&typeof body.reply==='string'&&body.reply.length<=300?{reply:body.reply}:null;
}

const followupKey='loom-ai-followups-consent-v1', cooldownKey='loom-ai-followups-cooldown-v1';
const approvedUidKey='loom-approved-google-ai-uid-v1';
let aiConnection=null, sharedRevision=0, stopWatching;
const savedValue=key=>{try{return localStorage.getItem(key)}catch{return null}};
const validUid=uid=>typeof uid==='string'&&uid.trim()===uid&&uid.length>0&&uid.length<=128;
export const aiConnectionType=()=>aiConnection?.kind??'';
function notifyAiChange(){if(typeof globalThis.dispatchEvent==='function')globalThis.dispatchEvent(new Event('loom:ai-connection'))}
export function clearAiConnection(){sharedRevision++;stopWatching?.();stopWatching=undefined;aiConnection=null;}
function dropShared(auth=aiConnection?.auth){
 clearAiConnection();
 try{localStorage.removeItem(approvedUidKey);}catch{}
 return auth?Promise.resolve().then(()=>auth.forget()):Promise.resolve();
}
async function resetShared(auth){
 try{localStorage.setItem(followupKey,'0');}catch{}
 const clearing=dropShared(auth);
 clearFollowupCooldown();
 notifyAiChange();
 await clearing;
}
export async function signOutSharedAi(){
 if(aiConnection?.kind!=='shared')return false;
 const {auth}=aiConnection;
 try{await resetShared(auth);if(globalThis.LoomAndroid)await auth.signOut();return true;}
 catch{return false;}
}
function enableShared(auth,uid){
 clearAiConnection();
 aiConnection={kind:'shared',auth,uid,token:()=>auth.token(uid)};
 const connection=aiConnection;
 stopWatching=auth.watch?.(current=>{
  if(aiConnection===connection&&current!==uid)void resetShared().catch(()=>{});
 });
}
export async function restoreApprovedAi(prepare){
 const uid=savedValue(approvedUidKey);
 if(!validUid(uid)||savedValue(followupKey)!=='1'||!topicFollowupsSupported()||aiConnection)return false;
 const revision=sharedRevision;
 try{
  const auth=await prepare();
  if(revision!==sharedRevision||aiConnection||savedValue(approvedUidKey)!==uid||savedValue(followupKey)!=='1')return false;
  if(auth.uid()!==uid){await resetShared();return false;}
  enableShared(auth,uid);
  notifyAiChange();
  return true;
 }catch{return false;} // A loading error is not evidence the account signed out.
}
globalThis.addEventListener?.('storage',event=>{
 if(aiConnection?.kind==='shared'&&[null,followupKey,approvedUidKey].includes(event.key)&&
   (savedValue(approvedUidKey)!==aiConnection.uid||savedValue(followupKey)!=='1')){
  clearAiConnection();
  clearFollowupCooldown();
  notifyAiChange();
 }
});
const personalKeyOk=(kind,key)=>kind==='gemini'?/^(?:[A-Za-z0-9_-]{30,128}|AQ\.[A-Za-z0-9_-]{30,125})$/u.test(key):
 kind==='openrouter'&&/^sk-or-v1-[A-Za-z0-9_-]{40,150}$/u.test(key);
export function configurePersonalAi(kind,input,{enableFollowups=false}={}){
 const key=String(input??'').trim();
 if(!topicFollowupsSupported()||!personalKeyOk(kind,key))return false;
 if(enableFollowups&&!setFollowupsEnabled(true))return false;
 void dropShared().catch(()=>{});
 if(kind==='gemini')lockCasual();
 aiConnection={kind,key};clearFollowupCooldown();return true;
}
async function configuredAiRequest(mode,topic,signal,connection=aiConnection){
 if(!connection||signal?.aborted)return null;
 const kind=connection.kind,shared=kind==='shared';
 if(!shared&&mode!=='reflection'&&!(kind==='gemini'&&mode==='greetings'&&topic==='greetings'))return null;
 const credential=shared?await connection.token():connection.key;
 if(!credential||signal?.aborted||(mode!=='access'&&connection!==aiConnection))return null;
 if(globalThis.LoomAndroid)return nativeRequest(credential,mode,topic,false,kind);
 const path=mode==='access'?'/api/loom-ai-access':shared?'/api/loom-followups':'/api/loom-personal-followup';
 const payload=mode==='access'?{}:shared?{mode,topic,consent:true}:{provider:kind,topic,consent:true};
 const timeout=AbortSignal.timeout(16000);
 return fetch(path,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
  signal:signal?AbortSignal.any([signal,timeout]):timeout,
  headers:{Authorization:'Bearer '+credential,'Content-Type':'application/json'},body:JSON.stringify(payload)});
}
export async function configureApprovedAi(auth,active=()=>true){
 if(typeof auth?.token!=='function'||!topicFollowupsSupported())return false;
 const uid=auth.uid(), revision=++sharedRevision;
 if(!validUid(uid))return false;
 const canEnable=()=>revision===sharedRevision&&active()&&auth.uid()===uid;
 try{
  const connection={kind:'shared',token:()=>auth.token(uid)};
  const res=await configuredAiRequest('access','',null,connection);
  if(!res?.ok||(await res.json()).available!==true||!canEnable())return false;
  await auth.remember(uid);
  if(!canEnable()){await auth.forget();return false;}
  try{
   localStorage.setItem(followupKey,'1');
   localStorage.setItem(approvedUidKey,uid);
  }catch{await resetShared(auth);return false;}
  enableShared(auth,uid);
  clearFollowupCooldown();
  return true;
 }catch{return false;}
}
const followupStatusText=Object.freeze({
 quota_exhausted:'The free shared daily limit has been reached. Loom will try again after it resets.',
 provider_rate_limited:'The AI service is busy. Loom will try again on a later message.',
 client_rate_limited:'Too many requests in a short time. Loom will try again on a later message.',
 unavailable:'The free AI service couldn’t add a question. This doesn’t affect local replies.',
});
let cooldown=null;
function clearFollowupCooldown(){
 cooldown=null;try{sessionStorage.removeItem(cooldownKey);}catch{}
}
function getFollowupCooldown(){
 let stored;
 try{stored=JSON.parse(sessionStorage.getItem(cooldownKey)||'null');}catch{}
 const next=stored&&Object.hasOwn(followupStatusText,stored.code)&&Number.isFinite(stored.until)&&stored.until>(cooldown?.until??0)?stored:cooldown;
 return next?.until>Date.now()?next:null;
}
export const followupsCoolingDown=()=>Boolean(getFollowupCooldown());
export const webFollowupStatus=()=>followupStatusText[getFollowupCooldown()?.code]||'';
function delayFollowup(code,header){
 const now=Date.now(), max=code==='quota_exhausted'?86400:900;
 const delay=typeof header==='string'&&/^\d{1,8}$/u.test(header)?Number(header):Math.ceil((Date.parse(header)-now)/1000);
 const seconds=Number.isFinite(delay)?Math.max(10,Math.min(max,delay)):code==='quota_exhausted'?Math.ceil((86400000-now%86400000)/1000):60;
 cooldown={code,until:now+seconds*1000};
 try{sessionStorage.setItem(cooldownKey,JSON.stringify(cooldown));}catch{}
}
export const webFollowupsSupported=()=>!globalThis.LoomAndroid;
export const topicFollowupsSupported=()=>webFollowupsSupported()||typeof globalThis.LoomAndroid?.requestConfiguredAi==='function';
export const topicFollowupsEnabled=()=>{
 try{
  if(!topicFollowupsSupported())return false;
  const preference=localStorage.getItem(followupKey);
  return preference==='1'&&Boolean(aiConnection);
 }catch{return false}
};
export const followupsEnabled=()=>webFollowupsSupported()&&topicFollowupsEnabled();
export function setFollowupsEnabled(value){
 let saved=true;
 try{localStorage.setItem(followupKey,value?'1':'0');}catch{saved=false;}
 if(!value){void dropShared().catch(()=>{});clearFollowupCooldown();setCasualConsent(false);setGuideDraftsEnabled(false);}
 return saved;
}
export const followupDisclosure='Loom sends the AI provider only a broad topic, such as everyday stress, to suggest a question. The provider may retain the fictional prompt. Your words, journal, cycle and health information stay on this device. You can turn this off in Settings.';
export async function webFollowup(topic,signal){
 return webFollowupsSupported()?topicFollowup(topic,signal):null;
}
let nativeFollowupInFlight=null;
export async function topicFollowup(topic,signal){
 const connection=aiConnection;
 if(!topicFollowupsEnabled()||followupsCoolingDown()||(!topics.has(topic)&&topic!==logDateTopic)||topic==='general'||signal?.aborted)return null;
 try{
  let r;
  if(globalThis.LoomAndroid){
   // Leaving a turn cancels its waiter, not Android's socket. Let the
   // latest active turn wait for that slot; abandoned turns never send.
   while(nativeFollowupInFlight){
    try{await nativeFollowupInFlight;}catch{}
    if(connection!==aiConnection||signal?.aborted||!topicFollowupsEnabled()||followupsCoolingDown())return null;
   }
   const pending=configuredAiRequest('reflection',topic,signal);
   nativeFollowupInFlight=pending;
   try{r=await pending;}finally{if(nativeFollowupInFlight===pending)nativeFollowupInFlight=null;}
  }else{
   r=await configuredAiRequest('reflection',topic,signal);
  }
  if(!r||connection!==aiConnection||signal?.aborted||!topicFollowupsEnabled())return null;
  const body=await r.json().catch(()=>null);
  if(r.status===429){delayFollowup(Object.hasOwn(followupStatusText,body?.error)?body.error:'unavailable',r.headers.get('Retry-After'));return null;}
  if(!r.ok){delayFollowup('unavailable');return null;}
  if(body?.kind==='reply'&&typeof body.reply==='string'&&body.reply.length<=300&&(topic!==logDateTopic||cleanLogDateQuestion(body.reply)))return {reply:body.reply};
  delayFollowup('unavailable');
 }catch{if(!signal?.aborted&&topicFollowupsEnabled())delayFollowup('unavailable');}
 return null;
}

const GREETINGS_CACHE='loom-generic-greetings-v1';
let greetingPending=null;
const slots=['night','morning','afternoon','evening'];
const toDeck=(day,lines)=>({kind:'greetings',day,greetings:Object.fromEntries(slots.map((slot,index)=>[slot,lines[index]]))});
const safeDeck=lines=>Array.isArray(lines)&&lines.length===4&&new Set(lines.map(x=>String(x).toLowerCase())).size===4&&lines.every(x=>typeof x==='string'&&x.length>=5&&x.length<=80&&/^[\p{L}\p{M} .,!?'-]+$/u.test(x));
export async function casualGreetingDeck(day){
 const gemini=aiConnectionType()==='gemini';
 const activeConnection=aiConnection;
 const active=()=>gemini?aiConnection===activeConnection&&topicFollowupsEnabled():casualUnlocked();
 if((gemini?!active():globalThis.LoomAndroid||!casualConsent())||typeof day!=='string'||!/^[0-9-]{10}$/u.test(day))return null;
 try{
  const cached=JSON.parse(localStorage.getItem(GREETINGS_CACHE)||'null');
  if(cached?.day===day&&Boolean(cached.gemini)===gemini&&safeDeck(cached.greetings))return toDeck(day,cached.greetings);
 }catch{}
 if(!active())return null;
 if(greetingPending?.day===day&&greetingPending.connection===activeConnection)return greetingPending.promise;
 const pending={day,connection:activeConnection,promise:null};
 pending.promise=(async()=>{
  try{
   const r=gemini?await configuredAiRequest('greetings','greetings',null,activeConnection):await fetch('/api/casual-greetings',{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(16000),headers:{Authorization:'Bearer '+ownerCode,'Content-Type':'application/json'},body:JSON.stringify({consent:true})});
   if(!r?.ok||!active())return null;
   const z=await r.json();
   const greetings=slots.map(slot=>z.greetings?.[slot]);
   if(!safeDeck(greetings))return null;
   try{localStorage.setItem(GREETINGS_CACHE,JSON.stringify({day,gemini,greetings}));}catch{}
   return toDeck(day,greetings);
  } catch {return null;}
 })();
 greetingPending=pending;
 const deck=await pending.promise;if(greetingPending===pending)greetingPending=null;return deck;
}

const guideAliases=new Map(Object.entries({
 'cycle':'cycles','cycles':'cycles','cycle basics':'cycles','cycle length':'cycles','ovulation':'cycles',
 'mood':'mood','pms':'mood','pmdd':'mood','period mood':'mood','premenstrual syndrome':'mood',
 'pill':'pill','combined pill':'pill','contraception':'pill','birth control':'pill','mini pill':'pill',
 'pcos':'pcos','pmos':'pcos','polycystic ovary syndrome':'pcos','polyendocrine metabolic ovarian syndrome':'pcos',
 'libido':'libido','sex drive':'libido','sexual desire':'libido',
 'symptoms':'symptoms','period pain':'symptoms','cramps':'symptoms','period symptoms':'symptoms','heavy periods':'symptoms',
}));
const knownGuides=new Set(['cycle-basics','mood-and-cycle','combined-pill-basics','pcos-pmos-basics','changes-in-sex-drive','recording-period-symptoms']);
export function openRouterGuideTopic(query){
 if(typeof query!=='string'||query.length>75)return null;
 const t=query.toLowerCase().trim().replace(/\s+/gu,' ');
 return guideAliases.get(t)||null;
}
export async function openRouterGuide(topic){
 if(!openRouterUnlocked()||![...guideAliases.values()].includes(topic))return null;
 const r=await openrouterRequest('POST',ownerCode,{mode:'guide',topic,consent:true});
 if(!r.ok||!openRouterUnlocked())return null;
 const body=await r.json();
 return body.kind==='guide'&&knownGuides.has(body.guide?.id)?body.guide.id:null;
}


const GUIDE_DRAFT_CONSENT='loom-ai-guide-drafts-v1';
export const guideDraftDisclosure='When a general guide search has no match, Loom can send an approved topic and public educational material to its AI service. Your typed question, records and journal are never sent. You can turn this off in Settings.';
export const guideDraftsSupported=()=>topicFollowupsSupported();
export const guideDraftsEnabled=()=>{
 try{return guideDraftsSupported()&&localStorage.getItem(GUIDE_DRAFT_CONSENT)==='1'}catch{return false}
};
export function setGuideDraftsEnabled(on){
 try{if(on)localStorage.setItem(GUIDE_DRAFT_CONSENT,'1');else localStorage.removeItem(GUIDE_DRAFT_CONSENT);return true}catch{return false}
}
function usableGuideDraft(value,topic){
 const plain=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[<>\p{C}]/u.test(v);
 if(!['guide-draft','source-guide'].includes(value?.kind)||value.topic!==topic||!plain(value.title,140)||!Array.isArray(value.sections)||
    value.sections.length<2||value.sections.length>3||!Array.isArray(value.references)||!value.references.length||
    value.references.length>3)return false;
 if(!value.references.every(({index,title,url}={},i)=>{
  if(index!==i+1||!plain(title,180)||!plain(url,300))return false;
  try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='www.nhs.uk'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.pathname!=='/'}
  catch{return false}
 }))return false;
 return value.sections.every(({heading,text,reference}={})=>plain(heading,140)&&plain(text,500)&&Number.isInteger(reference)&&reference>0&&reference<=value.references.length);
}
export async function requestGuideDraft(topic,signal){
 if(!guideDraftsEnabled()||aiConnectionType()!=='shared'||!draftTopics.includes(topic)||signal?.aborted)return null;
 try{
  let r;
  if(globalThis.LoomAndroid){
   if(nativeFollowupInFlight)return null;
   const pending=configuredAiRequest('guide-draft',topic,signal);nativeFollowupInFlight=pending;
   try{r=await pending;}finally{if(nativeFollowupInFlight===pending)nativeFollowupInFlight=null;}
  }else{
   r=await configuredAiRequest('guide-draft',topic,signal);
  }
  if(!r?.ok||signal?.aborted||aiConnectionType()!=='shared'||!guideDraftsEnabled())return null;
  const raw=await r.text();if(raw.length>4096)return null;
  const value=JSON.parse(raw);
  return usableGuideDraft(value,topic)?value:null;
 }catch{return null}
}
