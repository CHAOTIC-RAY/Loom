import {dateKey} from './model.js';
import {reminderBits as b} from './loom-log-reminders-model.js';

const validTime=value=>/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
const key=role=>'loom-log-reminders-v1:'+role;
const disabled=()=>({time:'19:00',mood:false,cycle:false,games:false});
export function logReminderSettings(role, storage=globalThis.localStorage){
 try{
  const value=JSON.parse(storage.getItem(key(role))||'null');
  return {time:validTime(value?.time)?value.time:'19:00',mood:value?.mood===true,cycle:value?.cycle===true,games:value?.games===true};
 }catch{return disabled()}
}
export function clearLogReminderSettings(role){
 try{localStorage.removeItem(key(role));}catch{}
}
export function syncLogReminders(role,{paused=false,moodLogged=false,gamePlayed=false,cycle={}}={},native=globalThis.LoomAndroid){
 if(typeof native?.syncLogReminders!=='function')return 'unavailable';
 const set=paused?disabled():logReminderSettings(role);
 const repeating=(set.mood?b.mood:0)|(set.games?b.games:0);
 const skip=(moodLogged?b.mood:0)|(gamePlayed?b.games:0);
 const dates=set.cycle?Object.entries(cycle).map(([date,mask])=>date+':'+mask).join(','):'';
 return native.syncLogReminders(role,set.time,dateKey(),repeating,skip,dates);
}

export function createLogReminderSettings(role, sync, native=globalThis.LoomAndroid, gamesOnly=false){
 if(typeof native?.syncLogReminders!=='function')return null;
 const el=(tag,caption)=>Object.assign(document.createElement(tag),caption?{textContent:caption}:{});
 const form=el('form'),status=el('p'),time=el('input'),save=el('button','Save reminders'),settings=el('button','Open Android notification settings');
 form.className='stack loom-daily-insight-reminder';status.className='muted';status.setAttribute('role','status');
 const values=logReminderSettings(role);
 const option=(id,caption)=>{const input=el('input'),row=el('label');input.type='checkbox';input.checked=values[id];row.append(input,document.createTextNode(' '+caption));form.append(row);return input};
 const mood=option('mood','Log my mood'),cycle=option('cycle',role==='partner'?'Shared cycle updates':'Period and cycle estimates'),games=option('games',gamesOnly?'Notify me about the daily challenge':'Daily Games');
 if(gamesOnly){
  mood.parentElement.remove();cycle.parentElement.remove();
  save.textContent='Save notification';
  form.append(el('small','Uses the same time as your check-in reminders. Completed challenges are skipped.'));
 }
 const timeLabel=el('label','Reminder time');time.type='time';time.value=values.time;time.required=true;timeLabel.append(time);
 save.type='submit';save.className='primary';settings.type='button';settings.hidden=true;
 const current=()=>gamesOnly?{...logReminderSettings(role),time:time.value,games:games.checked}:({time:time.value,mood:mood.checked,cycle:cycle.checked,games:games.checked});
 let pending=null;
 function permission(){
  const state=native.dailyInsightReminderPermission();
  settings.hidden=state!=='settings'&&state!=='channel';
  return state;
 }
 function persist(value){
  try{localStorage.setItem(key(role),JSON.stringify(value));}catch{status.textContent='Couldn’t save reminders on this device.';return}
  const result=sync();
  status.textContent=result==='ok'&&gamesOnly?(value.games?'Daily challenge notification saved.':'Daily challenge notifications are off.'):result==='ok'?(value.mood||value.cycle||value.games?'Reminder preferences saved.':'These reminders are off.'):
   result==='channel'||result==='settings'?'Allow notifications in Android settings.':'Android couldn’t schedule reminders. Try again.';
 }
 function changed(event){
  if(!form.isConnected){window.removeEventListener('loom:reminder-permission',changed);return}
  const state=permission();
  if(event.detail==='result'&&pending){
   const value=pending;pending=null;
   if(state==='allowed')persist(value);
   else status.textContent='Notifications weren’t enabled.';
  }
 }
 form.onsubmit=event=>{
  event.preventDefault();pending=null;const value=current();if(!validTime(value.time))return;
  if(!value.mood&&!value.cycle&&!value.games){persist(value);return}
  const state=permission();
  if(state==='allowed')persist(value);
  else if(state==='request'){pending=value;native.requestReminderPermission();}
  else status.textContent='Allow notifications in Android settings.';
 };
 settings.onclick=()=>native.dailyInsightReminderSettings();
 form.dispose=()=>window.removeEventListener('loom:reminder-permission',changed);
 window.addEventListener('loom:reminder-permission',changed);
 form.append(timeLabel,save,settings,status);permission();return form;
}

export function reminderContents(mask,{mood,period,games}={}){
 const result=[];
 if(mask&b.mood)result.push(['Log your mood','How are you feeling today?','Log mood',mood]);
 if(mask&b.expected)result.push(['Period check-in','Your period was estimated around today. Has it started? Only log it if it has.','Log period',period]);
 if(mask&b.before)result.push(['Period estimate','Your next period is estimated in about two days. Timing can vary.']);
 if(mask&b.follicular)result.push(['Estimated follicular phase','The days before ovulation are part of the follicular phase. Loom estimates timing from your period dates.']);
 if(mask&b.ovulation)result.push(['Estimated ovulation','This is the day Loom’s calendar estimate places ovulation. The date can vary.']);
 if(mask&b.luteal)result.push(['Estimated luteal phase','This phase follows ovulation and comes before the next period. Loom estimates the timing.']);
 if(mask&b.sharedPeriod)result.push(['Shared period update','Your partner shared a period update for today.']);
 if(mask&b.sharedOvulation)result.push(['Shared ovulation estimate','Your partner shared an estimated date, not a confirmation.']);
 if(mask&b.games)result.push(['Today’s Daily Game','A fresh challenge is ready.','Play today’s game',games]);
 return result;
}

export function openLogReminderSummary(mask,{open,node,add,button,dismiss,...actions}){
 const rows=reminderContents(mask,actions);
 if(!rows.length)return;
 open('REMINDERS','From Loom',...rows.map(([name,text,label,activate])=>add(node('section',null,'stack'),
  node('h3',name),node('p',text,'muted'),activate&&button(label,activate),
  label==='Log period'&&dismiss&&button('Not yet',dismiss))),
  mask&(b.before|b.expected|b.follicular|b.ovulation|b.luteal|b.sharedOvulation)
   ?node('p','Calendar estimates are not a guide for contraception.','muted'):null);
}
