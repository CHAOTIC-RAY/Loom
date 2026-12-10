import {test} from 'node:test';
import assert from 'node:assert/strict';
import {earnPetal,isAffirmativeJournalLog,petalsAllowed,petalsSummary} from '../app/loom-petals.js';

test('date-only stamps count once, require today, and reject bad dates',()=>{
 const today='2026-12-10';
 assert.deepEqual(earnPetal([],today,today),{days:[today],earned:true});
 assert.deepEqual(earnPetal([today,today,'invalid'],today,today),{days:[today],earned:false});
 assert.deepEqual(earnPetal([today],'2026-12-09',today),{days:[today],earned:false});
 assert.deepEqual(earnPetal([today],'2026-12-11',today),{days:[today],earned:false});
});
test('calendar counts cross leap day, yesterday still keeps the streak, and misses preserve only the personal best',()=>{
 const days=['2024-02-28','2024-02-29','2024-03-01','2024-03-01','corrupt','2026-04-01'];
 const live=petalsSummary(days,'2024-03-01');
 assert.equal(live.done,true);
 assert.equal(live.count,3);
 assert.equal(live.best,3);
 assert.equal(Object.hasOwn(live,'total'),false);
 assert.equal(live.week.length,7);
 assert.equal(live.week.filter(x=>x.done).length,3);
 assert.equal(petalsSummary(days,'2024-03-02').count,3);
 assert.equal(petalsSummary(days,'2024-03-03').count,0);
 assert.equal(petalsSummary(days,'2024-03-03').best,3);
 const next=petalsSummary(earnPetal(days,'2024-03-03','2024-03-03').days,'2024-03-03');
 assert.equal(next.count,1);
 assert.equal(next.best,3);
});
test('sample and discreet are excluded',()=>{
 assert.equal(petalsAllowed({}),true);
 assert.equal(petalsAllowed(undefined),false);
 assert.equal(petalsAllowed({demo:true}),false);
 assert.equal(petalsAllowed({discreet:true}),false);
});

const make=({entries={},pills={},periods=[],...other}={})=>({entries,pills,periods,...other});
const originalDay='2026-12-04';
test('real new or changed entries count, including affirmative no symptoms and historical logs',()=>{
 for(const [field,value] of Object.entries({mood:'Happy',energy:'Low',flow:'Light',desire:'About usual',notes:'Made tea',symptoms:[]})){
  const next=make({entries:{[originalDay]:{[field]:value}}});
  assert.equal(isAffirmativeJournalLog(make(),next),true,field);
  assert.equal(isAffirmativeJournalLog(next,structuredClone(next)),false,field+' replayed');
  assert.equal(isAffirmativeJournalLog(next,make()),false,field+' removed');
 }
 const symptomList=symptoms=>make({entries:{[originalDay]:{symptoms}}});
 assert.equal(isAffirmativeJournalLog(symptomList(['Cramps','Fatigue']),symptomList(['Fatigue','Cramps'])),false);
 assert.equal(isAffirmativeJournalLog(symptomList(['Cramps']),symptomList([])),true);
 const note=notes=>make({entries:{[originalDay]:{notes}}});
 assert.equal(isAffirmativeJournalLog(note('Made tea'),note('  Made tea  ')),false);
 assert.equal(isAffirmativeJournalLog(note('Made tea'),note('  ')),false);
 assert.equal(isAffirmativeJournalLog(note('Made tea'),note('Changed the note')),true);
});
test('confirmed pill statuses and period dates count, but unchanged values and administrative saves do not',()=>{
 const dose=status=>make({pills:{[originalDay]:status}});
 assert.equal(isAffirmativeJournalLog(make(),dose('taken')),true);
 assert.equal(isAffirmativeJournalLog(dose('taken'),dose('skipped')),true);
 assert.equal(isAffirmativeJournalLog(dose('taken'),dose('taken')),false);
 assert.equal(isAffirmativeJournalLog(dose('taken'),make()),false);
 const period={id:'p',start:originalDay,end:'2026-12-08',kind:'period'};
 const cycle=changes=>make({periods:[{...period,...changes}]});
 assert.equal(isAffirmativeJournalLog(make(),cycle()),true);
 assert.equal(isAffirmativeJournalLog(cycle(),cycle({ongoing:false})),false);
 assert.equal(isAffirmativeJournalLog(cycle(),cycle({end:'2026-12-09'})),true);
 assert.equal(isAffirmativeJournalLog(cycle(),cycle({kind:'bleeding'})),true);
 assert.equal(isAffirmativeJournalLog(cycle(),make()),false);
 assert.equal(isAffirmativeJournalLog(make(),make({packs:[{start:originalDay}],settings:{theme:'dark'},bookmarks:['flow']})),false);
});
