import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blank, dateKey} from '../app/model.js';
import {ownerCycleReminders,sharedCycleReminders,reminderBits as b} from '../app/loom-log-reminders-model.js';
import {createLogReminderSettings,logReminderSettings,syncLogReminders,reminderContents} from '../app/loom-log-reminders.js';
const source=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const cycle=()=>({...blank(),periods:['2026-08-01','2026-08-29','2026-09-26','2026-10-24'].map(start=>{
 const end={ '2026-08-01':'2026-08-05','2026-08-29':'2026-09-02','2026-09-26':'2026-09-30','2026-10-24':'2026-10-28'}[start];
 return {kind:'period',start,end};
})});

test('a supported cycle schedules phase updates and both period check-ins',()=>{
 const planned={'2026-10-29':b.follicular,'2026-11-07':b.ovulation,'2026-11-08':b.luteal,'2026-11-19':b.before,'2026-11-21':b.expected};
 assert.deepEqual(ownerCycleReminders(cycle(),'2026-10-27'),planned);
 assert.deepEqual(ownerCycleReminders(cycle(),'2026-11-21'),{'2026-11-21':b.expected});
 assert.deepEqual(ownerCycleReminders(cycle(),'2026-11-22'),{});
});

test('period already logged, unreliable or disabled forecasting, and sample/discreet data are suppressed',()=>{
 const current=cycle();current.periods.push({kind:'period',start:'2026-11-21',end:'2026-11-21'});
 assert.equal(ownerCycleReminders(current,'2026-11-21')['2026-11-21'],undefined);
 const spotting=cycle();spotting.periods.push({kind:'bleeding',start:'2026-11-21',end:'2026-11-21'});
 assert.deepEqual(ownerCycleReminders(spotting,'2026-11-21'),{});
 const manual=cycle();manual.calendarMarks={'2026-11-21':{ovulationEstimate:true}};
 assert.deepEqual(ownerCycleReminders(manual,'2026-11-21'),{});
 for(const settings of [{mode:'pill'},{demo:true},{discreet:true},{profile:{context:['pcos']}}]){
  const input=cycle();Object.assign(input.settings,settings);assert.deepEqual(ownerCycleReminders(input,'2026-11-21'),{});
 }
 const short=cycle();short.periods.shift();assert.deepEqual(ownerCycleReminders(short,'2026-11-19'),{});
 const hormonal=cycle();hormonal.packs.push({cycleHormonal:true,start:'2026-11-21',count:21,breakDays:7});
 assert.deepEqual(ownerCycleReminders(hormonal,'2026-11-21'),{});
 assert.equal(ownerCycleReminders(hormonal,'2026-11-19')['2026-11-21'],undefined);
});

test('partner only sees an already shared current-date phase, not one inferred from cycle day',()=>{
 const day='2026-11-08',other='2026-11-09';
 const snapshot={v:2,day,cycleDay:15,stage:'cycle-day',energy:'Low',mood:'Sad',notes:'secret'};
 assert.deepEqual(sharedCycleReminders(snapshot,[[day,['sex']],[other,['ovulationEstimate']]],day),{});
 assert.deepEqual(sharedCycleReminders(snapshot,[[day,['ovulationEstimate','sex']]],day),{[day]:b.sharedOvulation});
 assert.deepEqual(sharedCycleReminders(snapshot,[[day,['ovulationEstimate','period']]],day),{});
 assert.deepEqual(sharedCycleReminders(snapshot,[[day,['ovulationEstimate']]],other),{});
 assert.deepEqual(sharedCycleReminders({...snapshot,stage:'period-recorded',cycleDay:1},null,day),{[day]:b.sharedPeriod});
 assert.deepEqual(sharedCycleReminders({...snapshot,stage:'period-recorded',cycleDay:2},null,day),{});
});

test('bridge defaults off and sends local dates and category flags, not private records',()=>{
 const storage=new Map();
 globalThis.localStorage={getItem:key=>storage.get(key)};
 const native={syncLogReminders:(...args)=>args};
 assert.deepEqual(logReminderSettings('owner'),{time:'19:00',mood:false,games:false,cycle:false});
 storage.set('loom-log-reminders-v1:owner',JSON.stringify({time:'20:45',mood:true,games:true,cycle:true}));
 const skip=syncLogReminders('owner',{moodLogged:true,gamePlayed:true,cycle:{[dateKey()]:b.luteal}},native);
 assert.deepEqual(skip,['owner','20:45',dateKey(),3,3,dateKey()+':64']);
 assert.equal(syncLogReminders('owner',{paused:true},native)[3],0);
 assert.equal(syncLogReminders('partner',{},native)[3],0);
 assert.equal(syncLogReminders('owner',{},{}),'unavailable');
 delete globalThis.localStorage;
});

test('notification text and launch are generic; explanatory text is shown only in-app',()=>{
 const native=source('android/src/LoomLogReminder.java'),host=source('android/src/Main.java');
 const notify=native.slice(native.indexOf('private static void show'),native.indexOf('@Override'));
 assert.match(notify,/Visibility\(Notification\.VISIBILITY_PRIVATE\)/);
 assert.match(notify,/ContentText\("Open Loom when you have a moment\."\)/);
 assert.doesNotMatch(notify,/Log your mood|ovulation|luteal|period/);
 assert.match(host,/rememberDailyInsightIntent\(getIntent\(\)\)/);
 assert.match(host,/window\.loomOpenLogReminder/);
 assert.match(source('android/AndroidManifest.xml'),/android:name="\.LoomLogReminder" android:exported="false"/);
 assert.deepEqual(reminderContents(b.expected|b.games).map(x=>x[0]),['Period check-in','Today’s Daily Game']);
});

test('challenge notifications are opt-in and preserve each role’s other reminder choices',t=>{
 const values=new Map(),listeners=new Map(),requests=[];
 const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const element=tag=>({tag,setAttribute(){},children:[],append(...items){for(const item of items){item.parentElement=this;this.children.push(item)}},remove(){this.parentElement.children=this.parentElement.children.filter(x=>x!==this)}});
 const globals={document:{createElement:element,createTextNode:text=>({text})},window:{addEventListener:(key,listener)=>listeners.set(key,listener),removeEventListener:key=>listeners.delete(key)},localStorage:storage};
 for(const [key,value] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]});
 }
 const native={syncLogReminders(...params){requests.push(params);return 'ok'},dailyInsightReminderPermission:()=>'allowed'};
 for(const role of ['owner','partner']){
  storage.setItem('loom-log-reminders-v1:'+role,JSON.stringify({time:'17:30',mood:true,cycle:true,games:false}));
  const form=createLogReminderSettings(role,()=>syncLogReminders(role,{},native),native,true);
  const toggle=form.children[0].children[0];
  assert.equal(toggle.checked,false);toggle.checked=true;
  form.onsubmit({preventDefault(){}});
  assert.deepEqual(logReminderSettings(role,storage),{time:'17:30',mood:true,cycle:true,games:true});
  assert.equal(requests.at(-1)[3],b.games|b.mood);
  toggle.checked=false;form.onsubmit({preventDefault(){}});
  assert.equal(requests.at(-1)[3],b.mood);form.dispose();assert.equal(listeners.size,0);
 }
});
