import test from 'node:test';
import assert from 'node:assert/strict';
import {createDailyInsightReminder} from '../app/loom-daily-insight-reminder.js';
function scenario(state='allowed',current=''){
 const events=new Map(),calls=[];
 globalThis.document={createElement(tag){return {tag,children:[],isConnected:true,append(...values){this.children.push(...values)},setAttribute(){}}}};
 globalThis.addEventListener=(name,cb)=>events.set(name,cb);
 globalThis.removeEventListener=name=>events.delete(name);
 const native={dailyInsightReminderTime:()=>current,dailyInsightReminderPermission:()=>state,
  setDailyInsightReminder:t=>{calls.push(t);current=t;return 'ok'},
  requestReminderPermission:()=>calls.push('request'),dailyInsightReminderSettings:()=>calls.push('settings')};
 const form=createDailyInsightReminder(native),[label,controls,status]=form.children;
 return {form,time:label.children[0],[Symbol.iterator]:function*(){yield* controls.children},status,calls,
  setPermission:s=>{state=s},permissionEvent:detail=>events.get('loom:reminder-permission')?.({detail}),
  submit:()=>form.onsubmit({preventDefault(){}})};
}
test('not offered without the Android reminder bridge',()=>assert.equal(createDailyInsightReminder({}),null));
test('default off, changes only on submit, validates time and supports opt-out',()=>{
 const s=scenario(),[on,off]=s;
 assert.equal(on.textContent,'Turn on');assert.equal(off.hidden,true);assert.deepEqual(s.calls,[]);
 s.time.value='25:09';s.submit();assert.deepEqual(s.calls,[]);
 s.time.value='20:14';s.submit();assert.deepEqual(s.calls,['20:14']);assert.equal(off.hidden,false);
 s.time.value='20:40';s.submit();off.onclick();assert.deepEqual(s.calls,['20:14','20:40','']);assert.equal(off.hidden,true);
});
test('saves only after explicit permission grant, not on resume or when denied',()=>{
 const s=scenario('request');s.submit();s.permissionEvent('resume');assert.deepEqual(s.calls,['request']);
 s.setPermission('settings');s.permissionEvent('result');assert.deepEqual(s.calls,['request']);
 s.setPermission('request');s.time.value='08:22';s.submit();s.setPermission('allowed');s.permissionEvent('result');
 assert.deepEqual(s.calls,['request','request','08:22']);
});
test('immutable native state when channel blocked, offers OS settings',()=>{
 const s=scenario('channel','19:00'),[,off,settings]=s;
 s.time.value='20:00';s.submit();assert.deepEqual(s.calls,[]);assert.equal(off.hidden,false);
 assert.equal(settings.hidden,false);settings.onclick();assert.deepEqual(s.calls,['settings']);
});
test('leaving settings while permission is open does not save from discarded UI',()=>{
 const s=scenario('request');s.submit();s.form.isConnected=false;s.setPermission('allowed');s.permissionEvent('result');
 assert.deepEqual(s.calls,['request']);
});
