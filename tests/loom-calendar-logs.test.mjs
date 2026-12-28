import assert from 'node:assert/strict';
import {test} from 'node:test';
import {blank,week,updateCalendarMarks,shift} from '../app/model.js';
import {calendarLogs,calendarDateMarkers,calendarDateBadge} from '../app/calendar-log-icons.js';
import {calendarWeekLabel,weekSwipeDirection} from '../app/today-week-calendar.js';

import {estimatedOvulation} from '../app/ovulation-estimate.js';

const today='2026-12-10';
test('recorded day shapes are distinct from flow, desire and any future estimates',()=>{
 const d=blank();
 d.periods.push({id:'p',kind:'period',start:'2026-12-09',end:today,ongoing:true});
 d.periods.push({id:'b',kind:'bleeding',start:'2026-12-08',end:'2026-12-08'});
 d.entries[today]={mood:'Tender',energy:'Low',symptoms:[],notes:'A private note',flow:'Light',desire:'About usual'};
 d.entries['2026-12-01']={desire:'Higher than usual',flow:'Light',notes:'Sex logged'};
 d.pills[today]='taken';
 assert.deepEqual(calendarDateMarkers(d,'2026-12-08'),['bleeding']);
 assert.deepEqual(calendarDateMarkers(d,'2026-12-09'),['period']);
 assert.deepEqual(calendarDateMarkers(d,today),['period']);
 assert.deepEqual(calendarDateMarkers(d,'2026-12-11'),[]);
 assert.deepEqual(calendarDateMarkers(d,'2026-12-01'),[]);
 assert.deepEqual(calendarLogs(d,today).map(({key})=>key),['cycle','mood','taken','energy','symptoms','notes','check']);
 assert.ok(calendarLogs(d,today).every(({label})=>!label.includes('private note')&&!label.includes('About usual')));
 d.calendarMarks=updateCalendarMarks(undefined,today,{sex:true,ovulationEstimate:true},today);
 assert.deepEqual(calendarDateMarkers(d,today),['period','ovulationEstimate','sex']);
 assert.deepEqual(calendarLogs(d,today).slice(0,3).map(x=>x.label),['Menstruation logged','Estimated ovulation','Sex logged']);
 assert.deepEqual(calendarDateMarkers(d,today,{privateHome:true}),[]);
 assert.deepEqual(calendarLogs(d,today,{privateHome:true}),[]);
});
test('private mark editing is explicit, bounded to past or current dates and reversible',()=>{
 const d=updateCalendarMarks(undefined,today,{sex:true,ovulationEstimate:false},today);
 assert.deepEqual(d,{[today]:{sex:true}});
 const both=updateCalendarMarks(d,today,{sex:true,ovulationEstimate:true},today);
 assert.deepEqual(both,{[today]:{sex:true,ovulationEstimate:true}});
 assert.deepEqual(updateCalendarMarks(both,today,{sex:false,ovulationEstimate:false},today),{});
 assert.throws(()=>updateCalendarMarks(d,'2026-12-11',{sex:true,ovulationEstimate:false},today),/Choose today/);
 assert.throws(()=>updateCalendarMarks(d,today,{sex:'maybe'},today),/Invalid calendar/);
});
test('round rectangle, red disk and heart can coexist without replacing the numeral or screen-reader label',()=>{
 const element=(tag,text,cls)=>({tag,text,cls,children:[],setAttribute(k,v){this[k]=v},append(...kids){this.children.push(...kids)}});
 globalThis.document={createElementNS:(_,tag)=>element(tag)};
 try{
  const badge=calendarDateBadge(element,'10',['period','ovulationEstimate','sex']);
  assert.equal(badge['aria-hidden'],'true');
  assert.deepEqual(badge.children.map(x=>x.cls||x.class),[
   'calendar-date-art calendar-period-shape','calendar-date-art calendar-ovulationEstimate-shape','calendar-date-art calendar-sex-shape','calendar-date-number'
  ]);
  assert.equal(badge.children[3].text,'10');
 }finally{delete globalThis.document}
});
test('week labels include both months or years when needed; swipes require deliberate horizontal travel',()=>{
 assert.match(calendarWeekLabel(week(today),today),/7.*13 Dec/u);
 assert.match(calendarWeekLabel(week('2027-01-01'),today),/28 Dec 2026.*3 Jan 2027/u);
 assert.equal(weekSwipeDirection(-45,7),1);
 assert.equal(weekSwipeDirection(60,50),0);
 assert.equal(weekSwipeDirection(-45,0,true),-1);
 assert.equal(weekSwipeDirection(25,0),0);
 assert.equal(weekSwipeDirection(0,70),0);
});

const history=(starts)=>{
 const d=blank();
 d.periods=starts.map(start=>({kind:'period',start,end:shift(start,4)}));
 return d;
};
test('recent completed cycles set the estimate without a fixed cycle day',()=>{
 const d=history(['2026-08-31','2026-09-30','2026-10-30','2026-12-01']);
 // Lengths: 30, 30, 32, so Jan prediction is derived from their median.
 const guess=estimatedOvulation(d,today);
 assert.deepEqual(guess,{date:'2026-12-17',expectedPeriod:'2026-12-31',cycleLength:30});
 d.periods.push({kind:'bleeding',start:'2026-12-04',end:'2026-12-04'});
 assert.deepEqual(estimatedOvulation(d,today),guess);
 assert.deepEqual(calendarDateMarkers(d,guess.date,{prediction:guess}),['ovulationEstimate']);
 assert.equal(calendarLogs(d,guess.date,{prediction:guess})[0].label,'Estimated ovulation from cycle history');
 assert.deepEqual(calendarDateMarkers(d,guess.date,{prediction:guess,privateHome:true}),[]);
 assert.deepEqual(calendarDateMarkers(d,'2027-01-16',{prediction:guess}),[]);
 assert.equal(estimatedOvulation(d,'2026-12-31'),null);
 d.calendarMarks={'2026-12-07':{ovulationEstimate:true}};
 assert.equal(estimatedOvulation(d,today),null);
 assert.deepEqual(calendarDateMarkers(d,'2026-12-07'),['ovulationEstimate']);
});
test('automatic estimate is withheld for insufficient, erratic or hormonally affected records',()=>{
 const regular=['2026-09-07','2026-10-05','2026-11-02','2026-11-30'];
 const d=history(regular);
 assert.ok(estimatedOvulation(d,today));
 assert.equal(estimatedOvulation(history(regular.slice(1)),today),null);
 assert.equal(estimatedOvulation(history(['2026-09-07','2026-09-28','2026-11-02','2026-11-30']),today),null);
 d.settings.profile={context:['hormonal-bc']};
 assert.equal(estimatedOvulation(d,today),null);
 d.settings.profile={context:['pcos']};
 assert.equal(estimatedOvulation(d,today),null);
 d.settings.profile=null;
 d.packs=[{start:'2026-10-01',count:21,breakDays:7,cycleHormonal:true}];
 assert.equal(estimatedOvulation(d,today),null);
 d.packs=[];
 d.periods.push({kind:'bleeding',start:'2026-12-14',end:'2026-12-15'});
 assert.equal(estimatedOvulation(d,'2026-12-15'),null);
});

test('Insights comparisons use adjacent equal periods and only count recorded fields',async()=>{
 const previous=globalThis.matchMedia;
 try{
  globalThis.matchMedia=()=>({matches:false});
  const {summarizeRange,compareRecordedDays}=await import('../app/dashboard.js');
  const {blank}=await import('../app/model.js');
  const data=blank(),now='2024-03-03';
  data.entries={
   '2024-02-26':{symptoms:['Headache']},
   '2024-02-27':{energy:'Low'},
   '2024-02-28':{mood:'Steady',symptoms:[]},
   '2024-02-29':{symptoms:['Headache','Headache']},
   '2024-03-01':{mood:'Happy',symptoms:['Cramps','Headache']},
   '2024-03-02':{notes:'Not an observation',symptoms:['Cramps']},
   '2024-03-03':{mood:'Steady',energy:'High'},
   '2024-03-04':{symptoms:['Headache']}
  };
  const {days}=summarizeRange(data,now,'month',now);
  assert.deepEqual(compareRecordedDays(data,days,'symptoms','Headache'),{
   selected:{start:'2024-03-01',end:'2024-03-03',recorded:2,matches:['2024-03-01']},
   previous:{start:'2024-02-27',end:'2024-02-29',recorded:1,matches:['2024-02-29']}
  });
  assert.deepEqual(compareRecordedDays(data,days,'mood','Steady').previous.matches,['2024-02-28']);
  assert.deepEqual(compareRecordedDays(data,days,'energy','High').previous.matches,[]);
  assert.equal(compareRecordedDays(data,days,'notes','anything'),null);
  const first=['2024-01-01'];
  assert.deepEqual(compareRecordedDays(data,first,'energy','Low').previous,{start:'2023-12-31',end:'2023-12-31',recorded:0,matches:[]});
  data.settings.discreet=true;
  assert.equal(compareRecordedDays(data,days,'mood','Steady'),null);
 }finally{if(previous===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=previous}
});

test('Insights uses calendar months, daily check-ins, and separate mood and energy counts',async()=>{
 const previous=globalThis.matchMedia;
 try{
  globalThis.matchMedia=()=>({matches:false});
  const {summarizeRange}=await import('../app/dashboard.js');
  const {blank}=await import('../app/model.js');
  const now='2024-03-04',data=blank();
  data.periods=[{start:'2024-02-27',end:'2024-03-02',kind:'period'},{start:'2024-03-03',end:'2024-03-03',kind:'bleeding'}];
  data.entries['2024-02-29']={mood:'Hopeful',energy:'High',symptoms:['Cramps','Cramps'],desire:'About usual'};
  data.entries['2024-03-01']={mood:'My own words',symptoms:['Cramps']};
  data.pills['2024-02-29']='skipped';
  const feb=summarizeRange(data,'2024-02-12','month',now);
  assert.equal(feb.days.length,29);
  assert.equal(feb.skipped,1);
  assert.equal(feb.bleeding,3);
  assert.deepEqual(feb.desire,[]);
  const week=summarizeRange(data,now,'week',now);
  assert.equal(week.days[0],'2024-02-27');
  assert.equal(week.bleeding,5);
  assert.equal(week.checkins,2);
  assert.deepEqual(week.mood,[['Hopeful',1],['My own words',1]]);
  assert.deepEqual(week.energy,[['High',1]]);
  assert.deepEqual(week.symptoms,[['Cramps',2]]);
  assert.equal(summarizeRange(data,'2024-03-07','month',now).days.length,4);
  assert.equal(summarizeRange(data,'2024-01-01','fortnight',now).days[0],'2023-12-19');
 }finally{if(previous===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=previous}
});
