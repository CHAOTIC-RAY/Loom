import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,normalizeProfile,shift} from '../app/model.js';
import {parseBackup} from '../app/backup.js';
import {cycleMedicationInfo,pillCatalog} from '../app/loom-pill-catalog.js';
import {cycleDateKind,cycleMedicationForDates,updateCycleProfile,ovulationForecast,estimatedOvulation} from '../app/ovulation-estimate.js';

const today='2026-12-11';
const record=(start,kind='period')=>({id:kind+start,kind,start,end:shift(start,3)});
const history=()=>({...blank(),periods:['2026-09-04','2026-10-02','2026-10-30','2026-11-27'].map(d=>record(d))});
test('each verified formulation has a documented and distinct cycle impact',()=>{
 const expected={combined:4,'ovulation-inhibiting-pop':2,'variable-pop':2,'other-progesterone':2};
 const counts={};
 for(const p of pillCatalog){
  counts[p.cycleEffect]=(counts[p.cycleEffect]??0)+1;
  const d=history(); d.settings.profile=normalizeProfile({pillProduct:p.id});
  const result=ovulationForecast(d,today);
  assert.equal(result.estimate,null,p.name);
  assert.equal(result.info.kind,p.cycleEffect,p.name);
  assert.ok(result.info.source?.startsWith('https://'),p.name);
  assert.equal(cycleDateKind(d,today,today,today),'bleeding',p.name);
 }
 assert.deepEqual(counts,expected);
 assert.match(cycleMedicationInfo({pillProduct:'camila-us'}).message,/can still occur/);
 assert.match(cycleMedicationInfo({pillProduct:'prometrium-100-us'}).message,/not a contraceptive/);
});
test('unrelated and unverified medication does not stop estimates without explicit hormonal context',()=>{
 const d=history();
 d.settings.mode='pill';
 d.settings.profile=normalizeProfile({pillTracking:true,context:['clinician-care'],pillProduct:'unverified'});
 d.packs=[{id:'a',name:'Unspecified tablet',start:'2026-12-01',count:28,breakDays:0}];
 d.pills[today]='taken';
 assert.ok(estimatedOvulation(d,today));
 assert.equal(cycleDateKind(d,today,today,today),'period');
 for(const ordinary of [['hormonal-bc'],['hormone-meds']]){
  d.settings.profile=normalizeProfile({pillTracking:true,context:ordinary,pillProduct:'unverified'});
  assert.equal(ovulationForecast(d,today).info.kind,'reported-hormones');
  assert.equal(cycleDateKind(d,today,today,today),'bleeding');
  assert.equal(parseBackup(JSON.stringify(d)).settings.profile.context[0],ordinary[0]);
 }
});
test('undated current use does not classify historical entries; clearing it requires new history',()=>{
 const d=history();
 const historical='2026-10-02';
 updateCycleProfile(d,normalizeProfile({pillProduct:'yaz-us'}),today);
 assert.equal(cycleMedicationForDates(d,historical,historical,today),null);
 assert.equal(cycleDateKind(d,historical,historical,today),null);
 assert.equal(d.periods[1].kind,'period');
 updateCycleProfile(d,normalizeProfile({}),today);
 assert.equal(d.settings.cycleRestartAfter,today);
 assert.equal(parseBackup(JSON.stringify(d)).settings.cycleRestartAfter,today);
 assert.equal(ovulationForecast(d,today).reason,'profile-restart');
 assert.equal(cycleDateKind(d,historical,historical,today),'period');
 d.periods.push(...['2026-12-20','2027-01-17','2027-02-14','2027-03-14'].map(day=>record(day)));
 assert.equal(estimatedOvulation(d,'2027-03-25').cycleLength,28);
});
test('the estimate adapts as period records change; symptoms and other bleeding are observations only',()=>{
 const d=history(),before=estimatedOvulation(d,today);
 d.entries[today]={symptoms:['Headache','Spotting','Nausea'],energy:'Low',flow:'Light',mood:'Tender',notes:'Synthetic note'};
 d.pills[today]='skipped';
 d.periods.push(record('2026-12-04','bleeding'));
 assert.deepEqual(estimatedOvulation(d,today),before);
 d.periods.splice(1,3,...['2026-10-03','2026-11-01','2026-11-30'].map(d=>record(d)));
 const after=estimatedOvulation(d,today);
 assert.deepEqual(after,{date:'2026-12-15',expectedPeriod:'2026-12-29',cycleLength:29});
 assert.notDeepEqual(after,before);
});
test('confirmed hormonal pack excludes overlapping and pre-pack starts; no arbitrary recovery interval',()=>{
 const d=history();
 d.packs=[{id:'h',name:'My verified hormonal pack',start:'2026-10-01',count:21,breakDays:7,cycleHormonal:true}];
 assert.equal(ovulationForecast(d,today).info.kind,'hormone-pack');
 assert.equal(cycleDateKind(d,'2026-10-28'),'bleeding','includes recorded hormone-free break');
 assert.equal(cycleDateKind(d,'2026-10-29'),'period');
 assert.equal(cycleDateKind(d,'2026-09-30','2026-10-02'),'bleeding');
 assert.equal(parseBackup(JSON.stringify(d)).packs[0].cycleHormonal,true);
 d.periods.push(...['2026-12-25','2027-01-22','2027-02-19'].map(day=>record(day)));
 assert.equal(estimatedOvulation(d,'2027-03-01').cycleLength,28);
 d.packs.push({id:'f',name:'Future hormonal pack',start:'2027-03-14',count:21,breakDays:7,cycleHormonal:true});
 assert.equal(ovulationForecast(d,'2027-03-01').info.kind,'hormone-pack');
});
