import {groupPartnerDates,makePartnerDate,partnerDatesLimit,partnerDateRepeat} from './loom-partner-dates-model.js';

// This grant is independent of Google/Firebase sign-in and Drive backups.
export const googleDatesScope='https://www.googleapis.com/auth/calendar.app.created';
const apiRoot='https://www.googleapis.com/calendar/v3/';
const calendarName='Loom partner dates', property='loomDatesSyncV1';
const calendarIdRe=/^[A-Za-z0-9._+-]{1,240}@group\.calendar\.google\.com$/iu;
const namespaceRe=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const uuidRe=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const gidRe=/^loom[0-9a-f]{40}$/u;
const etagRe=/^"[!-~]{1,162}"$/u;
const dateRe=/^(?:19\d{2}|[2-9]\d{3})-\d{2}-\d{2}$/u;
const titleRe=/^[^\u0000-\u001f\u007f]{1,80}$/u;
const flags='nextPageToken,items(id,summary,start(date),end(date),recurrence,etag,extendedProperties,recurringEventId,status,attendees,attachments,conferenceData)';
const writes={sendUpdates:'none'};
const dayMs=86_400_000, utf8=new TextEncoder();
const exactKeys=(x,keys)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k));
const stringMatch=(x,re)=>typeof x==='string'&&re.test(x);
function iso(date){
 if(!stringMatch(date,dateRe))return null;
 const a=new Date(date+'T00:00:00Z');
 return Number.isFinite(+a)&&a.toISOString().slice(0,10)===date?a:null;
}
function nextDay(day){
 return new Date(+iso(day)+dayMs).toISOString().slice(0,10);
}
function error(message,status){return Object.assign(Error(message),status?{status}:{});}
function requireNamespace(namespace){if(!stringMatch(namespace,namespaceRe))throw error('This sync connection is not set up.');}
export const newGoogleDatesNamespace=()=>crypto.randomUUID();
export function googleDatesCalendarMarker(namespace){
 requireNamespace(namespace);
 return calendarName+' (sync v1): '+namespace;
}
async function trackedId(namespace,id){
 const bytes=await crypto.subtle.digest('SHA-256',utf8.encode('loom-google-date-v1:'+namespace+':'+id));
 return 'loom'+Array.from(new Uint8Array(bytes).slice(0,20),v=>v.toString(16).padStart(2,'0')).join('');
}
function rule(entry){
 const repeat=partnerDateRepeat(entry), [,monthText,dayText]=entry.day.split('-');
 const m=Number(monthText),n=Number(dayText);
 switch(repeat){
  case 'weekly': return 'RRULE:FREQ=WEEKLY';
  case 'monthly': return 'RRULE:FREQ=MONTHLY;BYMONTHDAY='+n+(n>28?',-1;BYSETPOS=1':'');
  case 'yearly': return 'RRULE:FREQ=YEARLY;BYMONTH='+m+';BYMONTHDAY='+(m===2&&n===29?-1:n);
  default:return null;
 }
}
function approved(ids){
 if(!Array.isArray(ids)||ids.length>partnerDatesLimit||!ids.every(id=>stringMatch(id,uuidRe))||new Set(ids).size!==ids.length)
  throw error('Choose the plans to sync first.');
 return new Set(ids);
}
/** Read only date-only records for IDs explicitly selected by the user. */
export async function buildGooglePartnerDateEvents({entries,approvedIds,namespace,since,today,existingIds=[]}){
 requireNamespace(namespace);
 const selected=approved(approvedIds), seen=new Set(), recorded=new Set(existingIds);
 if(!iso(since)||!iso(today)||since>today||!Array.isArray(entries)||entries.length>partnerDatesLimit)
  throw error('Could not confirm the shared date plans.');
 const events=[];
 for(const value of entries){
  if(!selected.has(value?.id))continue;
  if(seen.has(value.id))throw error('Could not confirm the shared date plans.');
  seen.add(value.id);
  const entry=makePartnerDate(value);
  if(!titleRe.test(entry.title))throw error('A selected plan has an unsupported title.');
  const id=await trackedId(namespace,value.id);
  // Do not create old one-offs. Keep a previously mirrored one when it passes,
  // unless the plan is deleted, excluded, or explicitly reset.
  if(partnerDateRepeat(entry)==='none'&&entry.day<today&&!recorded.has(id))continue;
  const [first]=groupPartnerDates([entry],since).upcoming;
  const start=first?.occurrence??(partnerDateRepeat(entry)==='none'&&recorded.has(id)?entry.day:null);
  if(!start||start==='9999-12-31')continue;
  const recurrence=rule(entry);
  events.push({
   id,summary:entry.title,start:{date:start},end:{date:nextDay(start)},visibility:'private',
   ...(recurrence?{recurrence:[recurrence]}:{}),
   extendedProperties:{private:{[property]:namespace}},
  });
 }
 return events;
}

function assertCalendarId(id){
 if(!stringMatch(id,calendarIdRe))throw error('Choose a Loom-created Google calendar.');
 return 'calendars/'+encodeURIComponent(id);
}
function tokenIsMinimal(token){
 return stringMatch(token?.token,/^[A-Za-z0-9.~_+\/=-]{12,4096}$/u)&&typeof token.scope==='string'&&token.scope.trim()===googleDatesScope;
}
function validEventDate(x){return exactKeys(x,['date'])&&!!iso(x.date);}
function validRecurrence(r){
 if(!Array.isArray(r)||r.length>1)return false;
 if(!r.length)return true;
 const text=r[0];
 return stringMatch(text,/^RRULE:FREQ=WEEKLY$/u)
  ||stringMatch(text,/^RRULE:FREQ=MONTHLY;BYMONTHDAY=(?:[1-9]|1[0-9]|2[0-8])$/u)
  ||stringMatch(text,/^RRULE:FREQ=MONTHLY;BYMONTHDAY=(?:29|30|31),-1;BYSETPOS=1$/u)
  ||stringMatch(text,/^RRULE:FREQ=YEARLY;BYMONTH=(?:[1-9]|1[0-2]);BYMONTHDAY=(?:[1-9]|[12][0-9]|3[01])$/u)
  ||text==='RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1';
}
function safeWriteEvent(body,idIncluded){
 if(!exactKeys(body,['id','summary','start','end','recurrence','visibility','extendedProperties'])
  ||(idIncluded?!stringMatch(body.id,gidRe):'id' in body)||!stringMatch(body.summary,titleRe)
  ||!validEventDate(body.start)||!validEventDate(body.end)||body.end.date!==nextDay(body.start.date)
  ||body.visibility!=='private'||!exactKeys(body.extendedProperties,['private'])
  ||!exactKeys(body.extendedProperties.private,[property])||!stringMatch(body.extendedProperties.private[property],namespaceRe)
  ||('recurrence' in body&&!validRecurrence(body.recurrence)))return false;
 return true;
}
function validatedRequest({method,path,query={},body,etag}){
 if(typeof path!=='string'||!exactKeys(query,['privateExtendedProperty','showDeleted','singleEvents','maxResults','fields','pageToken','sendUpdates']))
  throw error('Invalid calendar request.');
 if(path==='calendars'&&method==='POST'&&exactKeys(body,['summary','description'])&&body.summary===calendarName
  &&typeof body.description==='string'&&body.description===googleDatesCalendarMarker(body.description.split(': ').at(-1))
  &&Object.keys(query).length===0&&etag===undefined)return;
 const [root,encodedCalendar,collection,eventId,extra]=path.split('/');
 let rawId;
 try{rawId=decodeURIComponent(encodedCalendar);}catch{throw error('Invalid calendar request.');}
 if(root!=='calendars'||assertCalendarId(rawId)!=='calendars/'+encodedCalendar||extra!==undefined)
  throw error('Invalid calendar request.');
 const empty=Object.keys(query).length===0;
 if(collection===undefined&&method==='GET'&&empty&&body===undefined&&etag===undefined)return;
 if(collection!=='events'||(eventId!==undefined&&!stringMatch(eventId,gidRe)))throw error('Invalid calendar request.');
 if(eventId!==undefined&&method==='GET'&&empty&&body===undefined&&etag===undefined)return;
 if(eventId===undefined&&method==='GET'&&body===undefined&&etag===undefined&&query.sendUpdates===undefined
    &&stringMatch(query.privateExtendedProperty,new RegExp('^'+property+'=[0-9a-f-]{36}$','u'))
    &&stringMatch(query.privateExtendedProperty.slice(property.length+1),namespaceRe)
    &&(query.fields===undefined||query.fields===flags)
    &&(query.showDeleted===undefined||query.showDeleted==='false')&&(query.singleEvents===undefined||query.singleEvents==='false')
    &&(query.maxResults===undefined||query.maxResults==='100')
    &&(query.pageToken===undefined||stringMatch(query.pageToken,/^[A-Za-z0-9_+=.\/-]{1,1024}$/u)))return;
 if(Object.keys(query).length===1&&query.sendUpdates==='none'){
  if(eventId===undefined&&method==='POST'&&etag===undefined&&safeWriteEvent(body,true))return;
  if(eventId!==undefined&&stringMatch(etag,etagRe)){
   if(method==='PATCH'&&safeWriteEvent(body,false))return;
   if(method==='DELETE'&&body===undefined)return;
  }
 }
 throw error('Invalid calendar request.');
}
async function boundedJson(response,cap){
 if(!response.body||Number(response.headers.get('Content-Length'))>cap||
   !/^application\/json(?:\s*;|$)/iu.test(response.headers.get('Content-Type')||''))throw error('Invalid Google Calendar response.');
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let read=0,text='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   read+=value.length;if(read>cap){await reader.cancel();throw error('The Google Calendar response was too large.');}
   text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
 }finally{reader.releaseLock();}
}
/** GIS token supplied from memory only, after a separate opt-in. */
export function createGooglePartnerCalendarTransport({getAccessToken,fetcher=fetch}){
 return async options=>{
  validatedRequest(options);
  const raw=await getAccessToken();
  if(!tokenIsMinimal(raw))throw error('Connect Google Calendar again using the Loom-created calendars permission.',401);
  const {method,path,query={},body,etag}=options,url=new URL(path,apiRoot);
  for(const [k,v] of Object.entries(query))url.searchParams.set(k,v);
  const headers={Authorization:'Bearer '+raw.token,Accept:'application/json',
   ...(body!==undefined?{'Content-Type':'application/json'}:{}),...(etag?{'If-Match':etag}:{})};
  const response=await fetcher(url,{method,headers,redirect:'error',credentials:'omit',cache:'no-store',
   referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000),
   ...(body!==undefined?{body:JSON.stringify(body)}:{})});
  // Remote response text often contains identities. Ignore all error bodies.
  const data=response.ok&&response.status!==204
   ?await boundedJson(response,path.endsWith('/events')&&method==='GET'?262144:32768):null;
  return {status:response.status,data};
 };
}
/** Separate explicit creation action; do not automatically retry a failed POST. */
export async function createGooglePartnerCalendar({request,namespace,canCreate}){
 requireNamespace(namespace);
 if(typeof canCreate!=='function'||canCreate()!==true)throw error('Turn on Google Calendar sync first.');
 const description=googleDatesCalendarMarker(namespace);
 const out=await request({method:'POST',path:'calendars',body:{summary:calendarName,description}});
 if(out?.status!==200&&out?.status!==201)throw error('Google Calendar was not confirmed. Check Google Calendar before trying again.',out?.status);
 const {id,description:marker}=out.data??{};
 assertCalendarId(id);
 if(marker!==description)throw error('Could not confirm the Loom-created calendar.');
 if(canCreate()!==true)throw error('The sync setting was changed before the calendar was saved.');
 return id;
}
const managed=(e,namespace)=>stringMatch(e?.id,gidRe)&&e?.extendedProperties?.private?.[property]===namespace;
const harmless=e=>!e.recurringEventId&&e.status!=='cancelled'&&
 (!('attendees' in e)||Array.isArray(e.attendees)&&!e.attendees.length)
 &&(!('attachments' in e)||Array.isArray(e.attachments)&&!e.attachments.length)&&!e.conferenceData;
const sameEvent=(a,b)=>a.summary===b.summary&&a.start?.date===b.start?.date&&a.end?.date===b.end?.date
 &&JSON.stringify(a.recurrence??[])===JSON.stringify(b.recurrence??[]);
const validStatus=x=>Number.isInteger(x)&&x>=100&&x<=599;
function requireReply(o,allowed){
 if(!validStatus(o?.status)||!allowed.includes(o.status))
  throw error(o?.status===412?'A calendar event changed. Sync again to check it.':
   o?.status===401?'Reconnect Google Calendar to continue.':
   o?.status===429?'Google Calendar asked Loom to slow down. Try again soon.':
   'Could not finish Google Calendar sync.',o?.status);
 return o.data;
}
export function createGooglePartnerDatesSync({request,getSettings,readPlans,today}){
 let pending;
 function state(){
  const s=getSettings();
  if(s?.enabled!==true||typeof s.pairScope!=='string'||!s.pairScope||s.pairScope.length>128)
   throw error('Turn on Google Calendar sync for this partner connection first.');
  const path=assertCalendarId(s.calendarId);requireNamespace(s.namespace);
  const approvedIds=[...approved(s.approvedIds)].sort();
  const key=JSON.stringify([s.calendarId,s.namespace,s.since,s.pairScope,approvedIds]);
  return {key,path,calendarId:s.calendarId,namespace:s.namespace,since:s.since,approvedIds};
 }
 async function reconcile(){
  const picked=state(), asOf=today();
  const ensure=()=>{if(state().key!==picked.key)throw error('The sync setting or partner connection changed.');};
  const call=async options=>{ensure();const response=await request(options);ensure();return response;};
  if(!iso(picked.since)||!iso(asOf)||picked.since>asOf)throw error('Google Calendar sync needs a valid start date.');
  // A failed/expired partner relay is not an empty plan list.
  const entries=await readPlans();ensure();
  if(!Array.isArray(entries)||entries.length>partnerDatesLimit||
    !entries.every(x=>stringMatch(x?.id,uuidRe)&&!!iso(x.day))||new Set(entries.map(x=>x.id)).size!==entries.length)
   throw error('Could not confirm the shared date plans.');
  const {calendarId,path,namespace}=picked, eventsPath=path+'/events';
  const calendar=requireReply(await call({method:'GET',path}),[200]);
  if(calendar?.id!==calendarId||calendar.description!==googleDatesCalendarMarker(namespace))
   throw error('This is not the Loom-created Google calendar.');
  const found=new Map(), allTokens=new Set();
  for(let page=0,token;page<4;page++){
   const query={privateExtendedProperty:property+'='+namespace,showDeleted:'false',singleEvents:'false',maxResults:'100',fields:flags,
    ...(token?{pageToken:token}:{})};
   const out=requireReply(await call({method:'GET',path:eventsPath,query}),[200]);
   if(!Array.isArray(out?.items)||out.items.length>100)throw error('Could not safely read the Loom calendar.');
   for(const item of out.items){
    if(!managed(item,namespace)||item.recurringEventId||item.status==='cancelled')continue;
    if(found.has(item.id))throw error('Could not safely read the Loom calendar.');
    found.set(item.id,item);
   }
   token=out.nextPageToken;
   if(!token)break;
   if(!stringMatch(token,/^[A-Za-z0-9_+=.\/-]{1,1024}$/u)||allTokens.has(token)||page===3)
    throw error('The Loom calendar could not be fully read.');
   allTokens.add(token);
  }
  const target=await buildGooglePartnerDateEvents({...picked,today:asOf,entries,existingIds:found.keys()});
  const want=new Map(target.map(x=>[x.id,x]));
  const outcome={created:0,updated:0,removed:0,skipped:0};
  for(const event of target){
   let old=found.get(event.id);
   const uri=eventsPath+'/'+event.id;
   if(!old){
    const sent=await call({method:'POST',path:eventsPath,query:writes,body:event});
    if(sent.status!==409){requireReply(sent,[200,201]);outcome.created++;continue;}
    const existing=await call({method:'GET',path:uri});
    if([404,410].includes(existing.status)||existing.data?.status==='cancelled'){
     // Respect a Google-side deletion; its ID may be reserved as a tombstone.
     outcome.skipped++;continue;
    }
    old=requireReply(existing,[200]);
    if(old?.id!==event.id||!managed(old,namespace))throw error('A calendar event ID already exists.',409);
   }
   if(!harmless(old)||!stringMatch(old.etag,etagRe)){outcome.skipped++;continue;}
   if(sameEvent(event,old))continue;
   const {id,...body}=event;
   requireReply(await call({method:'PATCH',path:uri,query:writes,
    body:{...body,recurrence:body.recurrence??[]},etag:old.etag}),[200,204]);
   outcome.updated++;
  }
  // Only delete managed events, and only after a complete, validated source
  // read and Google list. Never touch other events or the calendar itself.
  for(const old of found.values()){
   if(want.has(old.id))continue;
   if(!harmless(old)||!stringMatch(old.etag,etagRe)){outcome.skipped++;continue;}
   requireReply(await call({method:'DELETE',path:eventsPath+'/'+old.id,query:writes,etag:old.etag}),[200,204,404,410]);
   outcome.removed++;
  }
  return outcome;
 }
 return Object.freeze({run(){
  if(!pending)pending=reconcile().finally(()=>{pending=null;});
  return pending;
 }});
}
