// A date-only record, private to this installation. No scores, rewards, or health inferences.
import {dateKey, pretty, shift, validDate} from './model.js';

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
 add(root,node('p','One petal a day when you check in. You don’t have to log anything.','loom-petals-detail'),
  labels,week,detail,action,status);
 void read().then(refresh).catch(()=>{
  status.textContent='Couldn’t load your petals. Close and try again.';
 });
 return root;
}
