// A date-only record, private to this installation. No scores, rewards, or health inferences.
import {dateKey, pretty, shift, validDate} from './model.js';
import {floralIcon} from './floral-icons.js';

export const petalsKey='petals-v1';
export const petalsAllowed=settings=>Boolean(settings&&!settings.demo&&!settings.discreet);
function dated(raw){
 if(!Array.isArray(raw))return [];
 return Array.from(new Set(raw.slice(0,36600).filter(validDate))).sort();
}

export function earnPetal(raw,day,today=dateKey()){
 const days=dated(raw);
 if(day!==today||!validDate(day)||days.includes(day))return {days,earned:false};
 return {days:[...days,day].sort().slice(-36600),earned:true};
}

const entryFields=['mood','energy','flow','desire','notes'];
function changedSymptoms(previous,next){
 if(!Array.isArray(next))return false;
 if(!Array.isArray(previous))return true; // "None today" is an affirmative log.
 const prior=new Set(previous),current=new Set(next);
 return prior.size!==current.size||Array.from(current).some(symptom=>!prior.has(symptom));
}

// Compare the saved model, not the originating screen or the date edited.
// Settings, drafts, removed fields and unchanged saves cannot start a streak.
export function isAffirmativeJournalLog(before,after){
 const priorEntries=before?.entries||{},priorPills=before?.pills||{};
 for(const day in after.pills){
  const status=after.pills[day];
  if((status==='taken'||status==='skipped')&&priorPills[day]!==status)return true;
 }
 for(const day in after.entries){
  const next=after.entries[day],prior=priorEntries[day];
  if(!next)continue;
  if(entryFields.some(key=>typeof next[key]==='string'&&next[key].trim()&&next[key].trim()!==prior?.[key]?.trim())||
   changedSymptoms(prior?.symptoms,next.symptoms))return true;
 }
 const priorPeriods=new Map((before?.periods||[]).map(period=>[period.id,period]));
 return after.periods.some(period=>{
  const prior=priorPeriods.get(period.id);
  return !prior||prior.start!==period.start||prior.end!==period.end||prior.kind!==period.kind||Boolean(prior.ongoing)!==Boolean(period.ongoing);
 });
}

export function petalsSummary(raw,today=dateKey()){
 const days=dated(raw).filter(day=>day<=today),active=new Set(days);
 const done=active.has(today),end=done?today:shift(today,-1);
 let count=0,best=0,run=0,previous=null;
 while(active.has(shift(end,-count)))count++;
 for(const day of days){
  run=previous&&shift(previous,1)===day?run+1:1;
  best=Math.max(best,run);previous=day;
 }
 const week=Array.from({length:7},(_,i)=>{
  const day=shift(today,i-6);
  return {day,done:active.has(day),today:day===today};
 });
 return {count,best,done,week};
}

export function mountPetalsShortcut({settings,node,add,button,read,open}){
 if(!petalsAllowed(settings))return null;
 const shortcut=button('',open,'quiet loom-petals-shortcut');
 shortcut.dataset.petalsShortcut='true';
 shortcut.setAttribute('aria-haspopup','dialog');
 const badge=node('span','','loom-petals-shortcut-count');
 badge.hidden=true;
 let updated=false;
 const update=days=>{
  const {count}=petalsSummary(days);
  badge.textContent=count+' '+(count===1?'day':'days');
  badge.hidden=false;
 };
 shortcut.addEventListener('loom:petals-change',event=>{updated=true;update(event.detail)});
 void read().then(days=>{if(!updated&&shortcut.isConnected)update(days)}).catch(()=>{});
 const art=node('span',null,'loom-petals-shortcut-art');
 art.setAttribute('aria-hidden','true');
 return add(shortcut,art,node('span','Petals Streak','loom-petals-shortcut-name'),badge,floralIcon('next'));
}

export function mountPetals({node,add,primary,read,stamp}){
 const root=node('div',null,'loom-petals');
 const week=node('ol',null,'loom-petals-week');week.setAttribute('aria-label','Last seven days');
 const current=node('strong','','loom-petals-count'),best=node('strong','','loom-petals-count');
 const detail=node('p','A missed day resets your streak, not your personal best.','loom-petals-detail muted');
 const status=node('p','','loom-petals-status muted');status.setAttribute('role','status');
 const action=primary('I’m here today',async()=>{
  if(action.disabled)return;
  action.disabled=true;
  try{const days=await stamp();refresh(days);status.textContent='You’ve checked in for today.'}
  catch{status.textContent='Couldn’t save this check-in. Try again.';action.disabled=false}
 });
 const labels=add(node('dl',null,'loom-petals-numbers'),
  add(node('div'),node('dt','Current streak'),add(node('dd'),current)),
  add(node('div'),node('dt','Personal best'),add(node('dd'),best)));
 function refresh(days){
  const state=petalsSummary(days);
  current.textContent=state.count+' '+(state.count===1?'day':'days');
  best.textContent=state.best+' '+(state.best===1?'day':'days');
  week.replaceChildren(...state.week.map(({day,done,today})=>{
   const mark=node('span',null,'loom-petals-mark');mark.setAttribute('aria-hidden','true');
   const el=add(node('li'),node('span',pretty(day,{weekday:'short'}),'loom-petals-day'),mark);
   el.dataset.stamped=String(done);
   el.setAttribute('aria-label',pretty(day,{weekday:'long',month:'short',day:'numeric'})+': '+(done?'Checked in':'Not checked in'));
   if(today)el.setAttribute('aria-current','date');
   return el;
  }));
  action.disabled=state.done;
  action.textContent=state.done?'Checked in today':'I’m here today';
 }
 action.disabled=true;
 add(root,node('p','Any new log checks you in. You can also check in without logging.','loom-petals-detail'),
  labels,week,detail,action,status);
 void read().then(refresh).catch(()=>{
  status.textContent='Couldn’t load your petals. Close and try again.';
 });
 return root;
}
