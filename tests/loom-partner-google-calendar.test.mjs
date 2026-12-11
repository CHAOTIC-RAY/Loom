import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGooglePartnerDateEvents,newGoogleDatesNamespace,googleDatesCalendarMarker,googleDatesScope,
 createGooglePartnerDatesSync,createGooglePartnerCalendarTransport,createGooglePartnerCalendar} from '../app/loom-partner-google-calendar.js';
import {partnerDateCalendar} from '../app/loom-partner-dates-model.js';
const selected='10000000-0000-4000-8000-000000000111', completed='10000000-0000-4000-8000-000000000222',
 ignored='10000000-0000-4000-8000-000000000333', leap='10000000-0000-4000-8000-000000000444';
const recurring={id:selected,day:'2024-01-31',title:'Dinner',note:'Private note',mood:'Private mood',photo:'blob:private',kind:'date',repeat:'monthly'};
const old={id:completed,day:'2026-12-05',title:'Old plan',kind:'date'};
const privateLog={id:ignored,day:'2026-12-20',kind:'date',title:'Not approved'};
const annually={id:leap,day:'2024-02-29',title:'Anniversary',kind:'anniversary',repeat:'yearly'};
const namespace='10000000-0000-4000-8000-000000000fff', calendarId='test-calendar@group.calendar.google.com';
const prep={namespace,since:'2026-12-10',today:'2026-12-11',approvedIds:[selected,completed,leap]};
test('only approved plans with a future occurrence; title and date, not notes or private records',async()=>{
 const result=await buildGooglePartnerDateEvents({...prep,entries:[recurring,old,privateLog,annually]});
 assert.equal(result.length,2);
 const [e,a]=result;
 assert.match(e.id,/^loom[0-9a-f]{40}$/u);
 assert.deepEqual(e.start,{date:'2026-12-31'});assert.deepEqual(e.end,{date:'2027-01-01'});
 assert.deepEqual(e.recurrence,['RRULE:FREQ=MONTHLY;BYMONTHDAY=31,-1;BYSETPOS=1']);
 assert.deepEqual(a.start,{date:'2027-02-28'});
 assert.deepEqual(a.recurrence,['RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1']);
 assert.equal(e.summary,'Dinner');
 assert.equal(e.location,undefined);assert.equal(e.attendees,undefined);assert.equal(e.description,undefined);
 assert.equal(JSON.stringify(result).includes('Private'),false);
 assert.equal(result.some(x=>x.summary==='Old plan'||x.summary==='Not approved'),false);
 assert.deepEqual(googleDatesScope,'https://www.googleapis.com/auth/calendar.app.created');
 assert.notEqual(newGoogleDatesNamespace(),newGoogleDatesNamespace());
});
test('start stays stable from the approved sync date; year-end, month clamping and leap cases follow Loom',async()=>{
 const base={...prep,since:'2025-01-20',today:'2025-02-01',entries:[recurring,annually]};
 const [e,a]=await buildGooglePartnerDateEvents(base);
 const [later]=await buildGooglePartnerDateEvents({...base,today:'2030-01-01'});
 assert.deepEqual(later,e);
 function ruleDates(google,year){
  const parts=Object.fromEntries(google.recurrence[0].slice(6).split(';').map(key=>key.split('=')));
  const months=parts.BYMONTH?[Number(parts.BYMONTH)]:Array.from({length:12},(_,i)=>i+1);
  return months.flatMap(month=>{
   const last=new Date(Date.UTC(year,month,0)).getUTCDate();
   const options=(parts.BYMONTHDAY||google.start.date.slice(-2)).split(',').map(Number).map(d=>d===-1?last:d)
    .filter(d=>d<=last).sort((a,b)=>a-b);
   return (!options.length?[]:parts.BYSETPOS?[options[0]]:options).map(d=>new Date(Date.UTC(year,month-1,d)).toISOString().slice(0,10));
  });
 }
 for(const [item,google] of [[recurring,e],[annually,a]]){
  const canonical=partnerDateCalendar([item]);const years=[2025,2026,2027,2028,2029,2030,2099,2100,2101,2399,2400];
  for(const year of years)assert.deepEqual(ruleDates(google,year),[...canonical.between(year+'-01-01',year+'-12-31')]);
 }
});
function harness(entries=[recurring]){
 let settings={enabled:true,calendarId,namespace,since:prep.since,pairScope:'locally-selected-pair',approvedIds:[selected]};
 const events=new Map(), calls=[];
 let bridge, current=entries, epoch=0, unstable=false;
 const path='calendars/'+encodeURIComponent(calendarId);
 function set(values){settings={...settings,...values};}
 const request=async r=>{
  calls.push(r);
  if(bridge){const result=await bridge(r);if(result)return result;}
  if(r.path===path)return {status:200,data:{id:calendarId,description:googleDatesCalendarMarker(namespace)}};
  if(r.path===path+'/events'&&r.method==='GET'){
   assert.equal(r.query.privateExtendedProperty,'loomDatesSyncV1='+namespace);
   assert.equal(r.query.singleEvents,'false');
   return {status:200,data:{items:[...events.values()]}};
  }
  if(r.path===path+'/events'&&r.method==='POST'){
   assert.equal(r.query.sendUpdates,'none');
   if(events.has(r.body.id))return {status:409,data:{}};
   const item={...r.body,etag:'"t'+ ++epoch+'"'};events.set(item.id,item);
   return {status:200,data:item};
  }
  const id=r.path.split('/').at(-1), previous=events.get(id);
  if(!previous)return {status:404,data:{}};
  if(r.method==='GET')return {status:200,data:previous};
  if(r.etag!==previous.etag)return {status:412,data:{}};
  if(r.method==='DELETE'){events.delete(id);return {status:204,data:null};}
  assert.equal(r.method,'PATCH');assert.equal(r.query.sendUpdates,'none');
  const updated={...previous,...r.body,etag:'"t'+ ++epoch+'"'};events.set(id,updated);
  return {status:200,data:updated};
 };
 const sync=createGooglePartnerDatesSync({request,getSettings:()=>settings,readPlans:async()=>{if(unstable)throw Error('offline');return current;},today:()=>prep.today});
 return {request,sync,events,calls,set,replace:x=>current=x,drop:()=>{unstable=true;},trap:x=>bridge=x};
}
test('first push, restart idempotence, edit and remove; leave unowned and user-modified guest events alone',async()=>{
 const h=harness();
 assert.deepEqual(await h.sync.run(),{created:1,updated:0,removed:0,skipped:0});
 assert.deepEqual(await h.sync.run(),{created:0,updated:0,removed:0,skipped:0});
 const [old]=h.events.values(), id=old.id;
 h.events.set('unowned',{id:'unowned',summary:'Manual'});
 h.replace([{...recurring,title:'Sushi'}]);
 assert.equal((await h.sync.run()).updated,1);
 assert.equal(h.events.get(id).summary,'Sushi');
 const patched=h.calls.find(x=>x.method==='PATCH');
 assert.equal(patched.etag,old.etag);
 assert.equal(patched.body.id,undefined);
 h.events.set(id,{...h.events.get(id),attendees:[{email:'guest@example.test'}]});
 h.replace([]);
 assert.equal((await h.sync.run()).skipped,1);
 assert.equal(h.events.get(id).summary,'Sushi');
 h.events.set(id,{...h.events.get(id),attendees:[]});
 assert.equal((await h.sync.run()).removed,1);
 assert.ok(h.events.has('unowned'));
});
test('negative consent, wrong calendar, network-failed input or changed pair fail before any writing',async()=>{
 const h=harness();
 h.set({enabled:false});await assert.rejects(()=>h.sync.run());assert.equal(h.calls.length,0);
 h.set({enabled:true,calendarId:'primary'});await assert.rejects(()=>h.sync.run());assert.equal(h.calls.length,0);
 h.set({calendarId});h.trap(r=>r.path.endsWith(encodeURIComponent(calendarId))?{status:200,data:{id:calendarId,description:'Not ours'}}:null);
 await assert.rejects(()=>h.sync.run());assert.equal(h.calls.filter(r=>r.method!=='GET').length,0);
 h.trap(r=>{if(r.method==='GET'&&r.path.endsWith('/events'))h.set({pairScope:'changed'});return null;});
 await assert.rejects(()=>h.sync.run());
 assert.equal(h.calls.filter(r=>r.method!=='GET').length,0);
 h.drop();const before=h.calls.length;await assert.rejects(()=>h.sync.run());assert.equal(h.calls.length,before);
});
test('mutation collision and concurrent stale version fail without blind overwrite',async()=>{
 const h=harness();
 await h.sync.run();
 const [old]=h.events.values();
 h.trap(r=>r.method==='PATCH'?{status:412,data:{}}:null);
 h.replace([{...recurring,title:'New plan'}]);
 await assert.rejects(()=>h.sync.run(),e=>e.status===412);
 assert.equal(h.events.get(old.id).summary,'Dinner');
 h.events.set(old.id,{...old,extendedProperties:{private:{loomDatesSyncV1:'not-ours'}}});
 h.trap(r=>r.method==='GET'&&r.path.endsWith('/events')?{status:200,data:{items:[]}}:null);
 await assert.rejects(()=>h.sync.run(),e=>e.status===409);
 assert.equal(h.events.get(old.id).summary,'Dinner');
});
test('web transport uses fixed Google TLS origin, minimal token claims, no cookies/referrer or cross-origin redirect',async()=>{
 const calls=[];
 const access={token:'mock-token-only-not-a-secret',scope:googleDatesScope};
 const api=createGooglePartnerCalendarTransport({getAccessToken:async()=>access,fetcher:async(url,o)=>{
  calls.push({url:String(url),...o});
  return Response.json({items:[]});
 }});
 await api({method:'GET',path:'calendars/'+encodeURIComponent(calendarId)+'/events',
  query:{privateExtendedProperty:'loomDatesSyncV1='+namespace}});
 assert.match(calls[0].url,/^https:\/\/www\.googleapis\.com\/calendar\/v3\//u);
 assert.equal(calls[0].credentials,'omit');assert.equal(calls[0].redirect,'error');
 assert.equal(calls[0].headers.Authorization,'Bearer '+access.token);
 await assert.rejects(()=>api({method:'GET',path:'https://invalid.test/'}));
 await assert.rejects(()=>api({method:'GET',path:'calendars/primary/events'}));
 await assert.rejects(()=>api({method:'POST',path:'calendars/'+encodeURIComponent(calendarId)+'/events',
  query:{sendUpdates:'all'},body:{attendees:[{email:'x@example.test'}]}}));
 access.scope='https://www.googleapis.com/auth/calendar';await assert.rejects(()=>api({method:'POST',path:'calendars',body:{}}));
 assert.equal(calls.length,1);
});

test('past first-time records are skipped but prior one-offs stay mirrored',async()=>{
 const values=await buildGooglePartnerDateEvents({...prep,today:'2026-12-11',since:'2026-12-01',
  entries:[old],approvedIds:[completed]});
 assert.deepEqual(values,[]);
 const [previous]=await buildGooglePartnerDateEvents({...prep,today:'2026-12-04',since:'2026-12-01',
  entries:[old],approvedIds:[completed]});
 assert.ok(previous.id);
 const [kept]=await buildGooglePartnerDateEvents({...prep,today:'2026-12-11',since:'2026-12-01',
  entries:[old],approvedIds:[completed],existingIds:[previous.id]});
 assert.deepEqual(kept,previous);
});
test('malformed source, endless pagination, or spoofed next page do not trigger removals',async()=>{
 const h=harness();
 await h.sync.run();
 let baseline=h.calls.filter(x=>x.method!=='GET').length;
 h.replace([null]);await assert.rejects(()=>h.sync.run());
 assert.equal(h.events.size,1);assert.equal(h.calls.filter(x=>x.method!=='GET').length,baseline);
 h.replace([]);
 h.trap(r=>r.method==='GET'&&r.path.endsWith('/events')?{status:200,data:{items:[],nextPageToken:'always-same'}}:null);
 await assert.rejects(()=>h.sync.run());
 assert.equal(h.events.size,1);assert.equal(h.calls.filter(x=>x.method!=='GET').length,baseline);
});
test('setup runs only with explicit consent, and an ambiguous calendar creation is never retried',async()=>{
 let allowed=false,writes=0;
 const request=async r=>{
  writes++;
  assert.equal(r.path,'calendars');assert.equal(r.method,'POST');
  assert.deepEqual(r.body,{summary:'Loom partner dates',description:googleDatesCalendarMarker(namespace)});
  return {status:503,data:null};
 };
 await assert.rejects(()=>createGooglePartnerCalendar({request,namespace,canCreate:()=>allowed}));
 assert.equal(writes,0);allowed=true;
 await assert.rejects(()=>createGooglePartnerCalendar({request,namespace,canCreate:()=>allowed}),e=>e.status===503);
 assert.equal(writes,1);
 const answer=await createGooglePartnerCalendar({request:async()=>({status:200,data:{id:calendarId,description:googleDatesCalendarMarker(namespace)}}),namespace,canCreate:()=>true});
 assert.equal(answer,calendarId);
});
