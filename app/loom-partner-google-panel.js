import {groupPartnerDates,formatPartnerDate,partnerDateRepeatLabels} from './loom-partner-dates-model.js';
export function createPartnerGoogleCalendarPanel({document:doc=document,grant,coordinator,today,loadFresh}={}){
 const el=(tag,value,cls)=>{const e=doc.createElement(tag);if(value)e.textContent=value;if(cls)e.className=cls;return e};
 const button=(value,fn)=>{const e=el('button',value,'quiet');e.type='button';e.onclick=fn;return e};
 const add=(e,...children)=>{e.append(...children);return e};
 const card=el('details',null,'partner-date-google');
 const hint=el('p','Copy selected plans as all-day events to a separate Loom calendar. Titles, dates and repeats only. Unchecking a synced plan removes Loom’s copy the next time you sync. No invites are sent.','muted');
 const status=el('p',null,'partner-date-status');status.setAttribute('role','status');
 const list=el('fieldset',null,'partner-date-google-picks');list.hidden=true;
 let entries=null,baseline=new Set(),wanted=new Set(),busy=false,account=null,stopped=false,scheduled=null,inFlight=null;
 const auth=button('Connect Google Calendar',authorize);
 const sync=button('Sync selected dates',()=>doSync(false));sync.hidden=true;
 const disconnect=button('Disconnect Google Calendar',()=>{
  if(busy)return;
  grant.forget();account=null;wanted.clear();baseline.clear();render();
  say('Disconnected for this session. Dates already copied to Google Calendar stay there.');
 });disconnect.hidden=true;
 add(card,el('summary','Google Calendar'),hint,auth,disconnect,list,sync,status);
 function say(message){if(!stopped)status.textContent=message}
 function setBusy(value){busy=value;auth.disabled=value;sync.disabled=value;disconnect.disabled=value;list.disabled=value;}
 function render(){
  if(stopped)return;
  list.replaceChildren(el('legend','Date plans to sync'));
  auth.textContent=account?'Switch Google account':'Connect Google Calendar';
  auth.hidden=Boolean(account&&grant.canSwitch===false);
  disconnect.hidden=!account;sync.hidden=!account;list.hidden=!account;
  if(!account)return;
  const {upcoming}=groupPartnerDates(entries||[],today());
  if(!upcoming.length)list.append(el('p','No upcoming plans to select.','muted'));
  for(const item of upcoming){
   const check=el('input');check.type='checkbox';check.checked=wanted.has(item.id);
   check.onchange=()=>{if(check.checked)wanted.add(item.id);else wanted.delete(item.id)};
   const repeat=partnerDateRepeatLabels[item.repeat||'none'];
   list.append(add(el('label',null,'partner-date-google-pick'),check,add(el('span'),el('strong',item.title),el('small',formatPartnerDate(item.occurrence)+(repeat&&repeat!=='Does not repeat'?' · '+repeat:'')))));
  }
 }
 async function prepare(){
  auth.disabled=true;
  try{await grant.prepare();if(!stopped)auth.disabled=false}
  catch{say('Google sign-in couldn’t load. Close this section and try again.')}
 }
 card.addEventListener('toggle',()=>{if(card.open&&!account&&!busy)void prepare()});
 async function authorize(){
  if(busy||stopped)return;
  setBusy(true);say('');
  try{
   const result=await grant.authorize();
   if(stopped)return;
   account=String(result.account);
   baseline=new Set(coordinator.approved(account));wanted=new Set(baseline);render();
   say('Select the plans to copy to Google Calendar.');
  }catch{
   // Switching accounts is explicit. Do not silently reuse an earlier grant after a cancelled popup.
   if(!stopped){grant.forget();account=null;wanted.clear();baseline.clear();render();say('Google Calendar wasn’t connected. No dates were sent.')}
  }finally{if(!stopped)setBusy(false)}
 }
 async function doSync(quiet){
  const dirty=baseline.size!==wanted.size||[...baseline].some(id=>!wanted.has(id));
  if(busy||stopped||!account||!entries||quiet&&dirty)return;
  const current=account;
  const token=grant.token(current);
  if(!token){if(!quiet)say('Google access expired. Reconnect to sync again.');return;}
  if(!quiet&&!wanted.size&&!baseline.size){say('Choose at least one date first.');return;}
  setBusy(true);say(quiet?'Updating your synced dates.':'Syncing the selected dates.');
  try{
   const approved=quiet?[...baseline]:[...wanted];
   const snapshot=await loadFresh();
   if(!Array.isArray(snapshot)||stopped||current!==account)return;
   const run=coordinator.sync({account:current,token,entries:snapshot,approved,active:()=>!stopped&&account===current&&grant.token(current)===token});
   inFlight=run;
   const report=await run;
   if(stopped||current!==account)return;
   baseline=new Set(approved);wanted=new Set(baseline);entries=snapshot;render();
   say(report.changed?'Google Calendar is up to date.':'No changes needed.');
  }catch(error){
   if(!stopped)say(error?.status===401?'Google access expired. Reconnect to sync again.':'Couldn’t finish syncing. Check access in Google and try again.');
  }finally{inFlight=null;if(!stopped)setBusy(false)}
 }
 function update(next,trySync=false){
  if(stopped||!Array.isArray(next))return;
  entries=next;render();
  if(trySync&&account&&baseline.size&&!busy&&!inFlight){
   clearTimeout(scheduled);scheduled=setTimeout(()=>doSync(true),350);
  }
 }
 const refresh=()=>{if(!doc.hidden&&!stopped&&account&&baseline.size)void doSync(true)};
 const timer=doc.defaultView?.setInterval(refresh,90_000);
 doc.addEventListener('visibilitychange',refresh);
 return {root:card,update,stop(){stopped=true;clearTimeout(scheduled);doc.defaultView?.clearInterval(timer);doc.removeEventListener('visibilitychange',refresh);if(grant.dispose)grant.dispose();else grant.forget()}};
}