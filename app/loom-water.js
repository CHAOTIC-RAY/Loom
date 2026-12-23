import {dateKey,pretty,shift,validDate} from './model.js';
import {floralIcon} from './floral-icons.js';

const key=role=>'loom-water-v1:'+role;
export const waterTotal=drinks=>drinks.reduce((sum,n)=>sum+n,0);
export function changeWater(drinks,amount){
 if(amount===null)return drinks.slice(0,-1);
 if(!Number.isInteger(amount)||amount<1||amount>5000)throw Error('Enter 1 to 5000 ml.');
 return [...drinks,amount];
}
function read(role){
 const data=JSON.parse(localStorage.getItem(key(role))||'{}');
 return {days:data.days??{},interval:data.interval??2};
}
export function totalFor(day,role='owner'){
 try{return waterTotal(read(role).days[day]??[])}catch{return 0}
}
export function clearWater(role){
 localStorage.removeItem(key(role));
 window.LoomAndroid?.setWaterReminder?.(0);
}
export function startWaterReminders(role,paused,notify){
 const native=window.LoomAndroid;
 let lastInterval;
 const sync=event=>{
  const interval=paused()?0:read(role).interval;
  if(native?.setWaterReminder&&(lastInterval!==interval||event?.type==='loom:reminder-permission')){
   lastInterval=native.setWaterReminder(interval)==='ok'?interval:undefined;
  }
 };
 if(native?.setWaterReminder){
  if(role==='partner')sync();window.addEventListener('loom:reminder-permission',sync);
  window.addEventListener('loom:water-settings',sync);return;
 }
 let last='';
 setInterval(()=>{
  if(document.hidden||paused())return;
  const now=new Date(),hours=now.getHours(),slot=dateKey(now)+'-'+hours,interval=read(role).interval;
  if(interval&&hours>=8&&hours<=20&&(hours-8)%interval===0&&now.getMinutes()===0&&last!==slot){
   last=slot;notify('Time for a water break.');
  }
 },30000);
}

export function waterCard({node,button,add,openSheet},role='owner',insights=false){
 const card=node('section',null,'panel water-card');
 const total=node('strong'),title=node('span','Water intake','water-title');
 const update=()=>{
  const day=dateKey();
  total.textContent=insights?Array.from({length:7},(_,i)=>totalFor(shift(day,-i),role)).reduce((a,b)=>a+b,0)+' ml · last 7 days':totalFor(day,role)+' ml today';
 };
 update();
 const launch=button('',()=>openWater({node,button,add,openSheet},role),'quiet water-open');
 add(launch,floralIcon('flow'),add(node('span',null,'water-copy'),title,total),floralIcon('next'));
 add(card,launch);
 const quick=button('+ 250 ml',async()=>{
  try{await record(role,dateKey(),250);update()}catch{openWater({node,button,add,openSheet},role)}
 });
 if(!insights)card.append(quick);
 card.addEventListener('water-changed',update);
 return card;
}
async function record(role,day,amount){
 if(!validDate(day)||day>dateKey()||day<'1900-01-01')throw Error('Choose today or an earlier day.');
 const write=()=>{
  const data=read(role);
  data.days[day]=changeWater(data.days[day]||[],amount);
  if(!data.days[day].length)delete data.days[day];
  localStorage.setItem(key(role),JSON.stringify(data));
  document.querySelectorAll('.calendar-detail[data-water-date]').forEach(detail=>{
   const d=detail.dataset.waterDate;
   if(d!==day||role!=='owner')return;
   const row=detail.querySelector('.water-detail');
   if(row){row.hidden=!data.days[d];row.textContent=data.days[d]?'Water · '+waterTotal(data.days[d])+' ml':''}
   const empty=detail.querySelector('.empty-day');if(empty)empty.hidden=Boolean(data.days[d]);
  });
  document.querySelectorAll('.water-card').forEach(card=>card.dispatchEvent(new Event('water-changed')));
 };
 return navigator.locks?navigator.locks.request(key(role),write):write();
}
export function openWater({node,button,add,openSheet},role='owner',selected=dateKey()){
 const native=window.LoomAndroid,background=typeof native?.setWaterReminder==='function';
 const form=node('form',null,'stack water-log'),total=node('h3'),history=node('div',null,'water-week');
 const day=Object.assign(node('input'),{type:'date',value:selected,max:dateKey(),min:'1900-01-01',required:true});
 const amount=Object.assign(node('input'),{type:'number',inputMode:'numeric',min:1,max:5000,value:250,required:true});
 const status=node('p',null,'muted');status.setAttribute('role','status');
 const undo=button('Undo last drink',()=>save(null));
 const draw=()=>{
  const drinks=read(role).days[day.value]||[];
  total.textContent=waterTotal(drinks)+' ml · '+drinks.length+(drinks.length===1?' drink':' drinks');
  undo.disabled=!drinks.length;history.replaceChildren();
  for(let i=6;i>=0;i--){
   const date=shift(dateKey(),-i);
   const b=button('',()=>{day.value=date;draw()});
   b.setAttribute('aria-pressed',String(day.value===date));
   b.setAttribute('aria-label',pretty(date)+' · '+totalFor(date,role)+' millilitres');
   history.append(add(b,node('small',pretty(date,{weekday:'short'})),node('strong',totalFor(date,role))));
  }
 };
 async function save(n){
  try{await record(role,day.value,n);draw();status.textContent=n===null?'Last drink removed.':n+' ml added.'}
  catch(e){status.textContent=e.message}
 }
 day.onchange=draw;
 const submit=node('button','Add water','primary');submit.type='submit';
 form.onsubmit=e=>{e.preventDefault();save(amount.valueAsNumber)};
 const interval=node('select');
 for(const n of [0,1,2,3,4])interval.append(new Option(n===0?'Off':n===1?'Every hour':'Every '+n+' hours',n));
 interval.value=String(read(role).interval);
 const note=node('p',null,'muted');
 const permission=button('Allow notifications',()=>{
  if(native.dailyInsightReminderPermission()==='request')native.requestReminderPermission();
  else native.dailyInsightReminderSettings();
 });
 const refresh=()=>{
  const n=Number(interval.value);
  permission.hidden=!n||!background||native.dailyInsightReminderPermission()==='allowed';
  note.textContent=!n?'Water reminders are off.':!background?'Reminders appear while Loom is open, from 8 am to 8 pm.':
   !permission.hidden?'Allow notifications for daytime reminders.':native.setWaterReminder(n)==='ok'?'Reminders run from 8 am to 8 pm, even when Loom is closed.':'Could not schedule reminders.';
 };
 interval.onchange=()=>{
  try{localStorage.setItem(key(role),JSON.stringify({...read(role),interval:Number(interval.value)}));
   window.dispatchEvent(new Event('loom:water-settings'));refresh();
  }catch{status.textContent='Could not save reminder settings.'}
 };
 add(form,add(node('label',null,'field'),node('span','Date'),day),total,history,
  add(node('label',null,'field'),node('span','Amount (ml)'),amount),add(node('div',null,'toolbar'),submit,undo),status,
  add(node('label',null,'field'),node('span','Drink water reminders'),interval),note,permission);
 draw();refresh();openSheet('DAILY LOG','Water intake',form);
 const cleanup=()=>{window.removeEventListener('loom:reminder-permission',refresh);observer.disconnect()};
 const observer=new MutationObserver(()=>{if(!form.isConnected||!form.closest('dialog[open]'))cleanup()});
 observer.observe(form.closest('dialog'),{attributes:true,childList:true});
 window.addEventListener('loom:reminder-permission',refresh);
}
