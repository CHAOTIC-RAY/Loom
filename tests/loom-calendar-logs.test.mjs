import assert from 'node:assert/strict';
import {test} from 'node:test';
import {blank,week} from '../app/model.js';
import {calendarLogs,calendarLogMarks} from '../app/calendar-log-icons.js';
import {calendarWeekLabel,weekSwipeDirection} from '../app/today-week-calendar.js';

const today='2026-12-10';
test('marks actual logs by type, not estimates, and conceals all marks on discreet home',()=>{
 const d=blank();
 d.periods.push({id:'p',kind:'period',start:'2026-12-09',end:today});
 d.entries[today]={mood:'Tender',energy:'Low',symptoms:[],notes:'A private note',flow:'Light',desire:'About usual'};
 d.pills[today]='taken';
 const all=calendarLogs(d,today);
 assert.deepEqual(all.map(({key})=>key),['cycle','mood','taken','energy','symptoms','notes','check']);
 assert.deepEqual(all.slice(0,3).map(({label})=>label),['Period logged','Mood logged','Pill taken']);
 assert.ok(all.every(({label})=>!label.includes('private note')&&!label.includes('About usual')));
 assert.deepEqual(calendarLogs(d,'2026-12-11'),[]);
 assert.deepEqual(calendarLogs(d,today,{privateHome:true}),[]);
 d.entries['2026-12-11']={flow:'Heavy',mood:'  '};d.pills['2026-12-11']='skipped';
 assert.deepEqual(calendarLogs(d,'2026-12-11'),[{key:'cycle',label:'Flow logged'},{key:'skipped',label:'Pill skipped'}]);
});
test('crowded dates keep two glyphs, show an overflow count and stay aria-hidden beside informative day labels',()=>{
 const element=(tag,text,cls)=>({tag,text,cls,children:[],dataset:{},setAttribute(k,v){this[k]=v},append(...kids){this.children.push(...kids)}});
 globalThis.document={createElementNS:(_,tag)=>element(tag)};
 try{
  const logs=['cycle','mood','taken','energy','notes'].map(key=>({key}));
  const row=calendarLogMarks(element,logs);
  assert.equal(row['aria-hidden'],'true');
  assert.deepEqual(row.children.slice(0,2).map(el=>el.dataset.logType),['cycle','mood']);
  assert.equal(row.children[2].text,'+3');
  assert.deepEqual(calendarLogMarks(element,logs.slice(0,3)).children.map(el=>el.dataset.logType),['cycle','mood','taken']);
 }finally{delete globalThis.document}
});
test('week labels include both months or years when needed; swipes require deliberate horizontal travel',()=>{
 assert.match(calendarWeekLabel(week(today),today),/7.*13 Dec/u);
 assert.match(calendarWeekLabel(week('2027-01-01'),today),/28 Dec 2026.*3 Jan 2027/u);
 assert.equal(weekSwipeDirection(-45,7),1);
 assert.equal(weekSwipeDirection(60,32),-1);
 assert.equal(weekSwipeDirection(-45,0,true),-1);
 assert.equal(weekSwipeDirection(25,0),0);
 assert.equal(weekSwipeDirection(50,-45),0);
 assert.equal(weekSwipeDirection(0,70),0);
});
