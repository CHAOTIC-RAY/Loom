// Android-only, local to the current device. No profile or backup data is read.
const validTime=value=>/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);

export function createDailyInsightReminder(native=globalThis.LoomAndroid){
 if(typeof native?.dailyInsightReminderTime!=='function'||typeof native?.setDailyInsightReminder!=='function')return null;
 const el=(tag,text)=>{const element=document.createElement(tag);if(text)element.textContent=text;return element};
 const form=el('form'),label=el('label','Reminder time'),time=el('input'),state=el('p');
 const save=el('button'),off=el('button','Turn off'),settings=el('button','Open Android settings'),controls=el('div');
 form.className='stack loom-daily-insight-reminder';
 controls.className='actions';state.className='muted';
 state.setAttribute('role','status');
 time.type='time';time.required=true;
 time.value=native.dailyInsightReminderTime()||'19:00';
 label.append(time);
 save.type='submit';save.className='primary';
 off.type=settings.type='button';
 let pending=null;
 const refresh=override=>{
  const existing=native.dailyInsightReminderTime(),permission=native.dailyInsightReminderPermission();
  save.textContent=existing?'Save time':'Turn on';
  off.hidden=!existing;
  settings.hidden=permission==='allowed'||permission==='request';
  state.textContent=override|| (permission==='channel'?'The daily reminder channel is off in Android settings.':
   permission==='settings'?'Notifications are off for Loom in Android settings.':
    existing?'Daily reminders are on for this device.':'Daily reminders are off.');
 };
 const apply=value=>{
  const result=native.setDailyInsightReminder(value);
  refresh(result==='ok'?'Daily reminder saved.':result==='channel'||result==='settings'?'':"Couldn't save the reminder. Try again.");
 };
 form.onsubmit=event=>{
  event.preventDefault();
  if(!validTime(time.value))return;
  const permission=native.dailyInsightReminderPermission();
  if(permission==='request'){
   pending=time.value;
   native.requestReminderPermission();
  }else if(permission==='allowed')apply(time.value);
  else refresh();
 };
 off.onclick=()=>{
  pending=null;
  refresh(native.setDailyInsightReminder('')==='ok'?'Daily reminders are off.':"Couldn't turn off the reminder. Try again.");
 };
 settings.onclick=()=>native.dailyInsightReminderSettings();
 function permissionChanged(event){
  if(!form.isConnected){globalThis.removeEventListener('loom:reminder-permission',permissionChanged);return}
  if(event.detail==='result'&&pending){
   const value=pending;pending=null;
   if(native.dailyInsightReminderPermission()==='allowed'){apply(value);return}
  }
  refresh();
 }
 globalThis.addEventListener('loom:reminder-permission',permissionChanged);
 controls.append(save,off,settings);form.append(label,controls,state);refresh();
 return form;
}
