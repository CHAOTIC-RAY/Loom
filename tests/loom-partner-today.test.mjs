import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPartnerToday,projectPartnerNextDate,projectPartnerRecentMemory} from '../app/loom-partner-today.js';
const day='2026-12-13',snapshot={v:2,day,cycleDay:2,stage:'period-recorded',energy:'Low'};
const nextDate={id:'next',title:'Dinner',day:'2026-12-14',time:'19:00'};
const memory={id:'memory',kind:'photo',createdAt:100,blob:new Blob(['fixture'])};
test('Partner Today clearly separates a recorded period and attributed energy',()=>{
 const model=buildPartnerToday({day,snapshot,ownEnergy:'High',status:'ready',nextDate,memory});
 assert.equal(model.myEnergy,'High');assert.equal(model.theirEnergy,'Low');
 assert.match(model.copy,/logged by your partner/);
 assert.equal(model.eyebrow,null);
 assert.equal(model.upcoming,nextDate);assert.equal(model.memory,memory);
});
test('without a fresh update or sufficient marker Ember does not infer a phase or mood',()=>{
 const stale=buildPartnerToday({day,snapshot:{...snapshot,day:'2026-12-12'},status:'ready'});
 assert.equal(stale.theirEnergy,null);assert.equal(stale.eyebrow,null);
 const bare=buildPartnerToday({day,snapshot:{...snapshot,stage:'cycle-day'},status:'ready'});
 assert.equal(bare.eyebrow,'Cycle day 2');assert.doesNotMatch(bare.copy,/ovulat|tired|mood/i);
});
test('discreet, offline, loading, and revoked modes suppress shared context',()=>{
 for(const opts of [{discreet:true,status:'ready'},{status:'revoked'},{status:'offline'},{status:'loading'}]){
  const model=buildPartnerToday({day,snapshot,ownEnergy:'High',nextDate,memory,...opts});
  assert.equal(model.myEnergy,'High');assert.equal(model.theirEnergy,null);
  assert.equal(model.upcoming,null);assert.equal(model.memory,null);
  assert.equal(model.canShare,false);assert.doesNotMatch(model.copy,/period/);
 }
});
test('cards select one next occurrence and only the latest received Memory after mutual opt-in',()=>{
 const plan=projectPartnerNextDate([{id:'old',day:'2026-12-10',title:'Past'},{id:'tomorrow',day:'2026-12-14',title:'A walk',time:'17:00',note:'Not for Today'}],day);
 assert.deepEqual(plan,{id:'tomorrow',day:'2026-12-14',title:'A walk',time:'17:00'});
 const rows=[{...memory,id:'sender',direction:'sent'},{...memory,direction:'received'}];
 assert.equal(projectPartnerRecentMemory({ready:false,rows}),null);
 assert.equal(projectPartnerRecentMemory({ready:true,rows}).id,'memory');
});

test('Home week uses only consented shared markers and date-only plans, never paused or discreet details',()=>{
 const rows=[[day,['period','sex']],['2026-12-12',['ovulationEstimate']]];
 const dates=new Set([day]);
 const ready=buildPartnerToday({day,status:'ready',rows,dates});
 assert.equal(ready.calendar.days.length,7);
 assert.deepEqual(ready.calendar.days.find(x=>x.date===day).kinds,['period','sex','partnerDate']);
 assert.equal(ready.calendar.confirmed,true);
 const plansOnly=buildPartnerToday({day,status:'ready',rows:null,dates});
 assert.deepEqual(plansOnly.calendar.days.find(x=>x.date===day).kinds,['partnerDate']);
 assert.equal(plansOnly.calendar.confirmed,false);
 for(const options of [{status:'offline'},{status:'paused'},{status:'loading'},{status:'revoked'},{status:'preview'},{status:'ready',discreet:true}]){
  assert.equal(buildPartnerToday({day,rows,dates,...options}).calendar,null);
 }
});
