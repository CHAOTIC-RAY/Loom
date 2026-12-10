import test from 'node:test';import assert from 'node:assert/strict';import * as m from '../app/model.js';
const td='2026-12-09';test('local dates, leap day, week and DST-safe calendar maths',()=>{assert.equal(m.delta('2026-03-09','2026-03-07'),2);assert.equal(m.delta(td,'2026-12-06'),3);assert.equal(m.shift('2028-02-28',1),'2028-02-29');assert.equal(m.validDate('2026-02-29'),false);assert.equal(m.week(td)[0],'2026-12-07');assert.match(m.dateKey(),/^\d{4}-\d\d-\d\d$/)});
test('empty, changes, non-overlap and recorded bleeding separate from cycle starts',()=>{const d=m.blank();assert.equal(m.cycle(d,td),null);m.periodRecord(d,{id:'a',kind:'period',start:'2026-12-06',end:'2026-12-08'},td);assert.equal(m.cycle(d,td).day,4);m.periodRecord(d,{id:'a',kind:'period',start:'2026-12-07',end:'2026-12-08'},td);assert.equal(m.cycle(d,td).day,3);assert.throws(()=>m.periodRecord(d,{id:'b',start:'2026-12-08',end:td},td),/overlap/);m.periodRecord(d,{id:'b',kind:'bleeding',start:td,end:td},td);assert.equal(m.cycle(d,td).day,3);assert.equal(m.cycleStats(d).length,2);assert.equal(m.cycleStats(d).last,null)});
test('schedule is confirmed history with one log per day, undo and no pill breaks',()=>{const d=m.blank();m.packRecord(d,{id:'a',name:'Example',start:'2026-12-07',count:3,breakDays:5},td);assert.equal(m.packDay(d,td).day,3);m.dose(d,td,'taken',td);m.dose(d,td,'taken',td);assert.equal(Object.keys(d.pills).length,1);m.dose(d,td,null,td);assert.equal(d.pills[td],undefined);m.dose(d,'2026-12-08','skipped',td);assert.equal(d.pills['2026-12-08'],'skipped');assert.throws(()=>m.dose(d,'2026-12-10','taken','2026-12-10'),/No pill/);assert.throws(()=>m.packRecord(d,{id:'b',name:'Other',start:td,count:10,breakDays:0},td),/overlap/)});
test('insight reasons are deterministic and pill mode suppresses cycle content',()=>{const d=m.blank();assert.equal(m.insight(d,td).id,'journal');d.entries[td]={symptoms:['Cramps']};assert.equal(m.insight(d,td).id,'cramps');d.settings.mode='pill';assert.equal(m.insight(d,td).id,'pill-record');assert.throws(()=>m.migrate({version:99}),/not supported/)});

import {parseBackup,backupSummary} from '../app/backup.js';
test('backup round trip keeps all record types and preferences',()=>{const d=m.blank();d.periods.push({id:'p',start:td,end:td,kind:'period'});d.entries[td]={notes:'Synthetic note',symptoms:['Cramps']};d.packs.push({id:'pack',start:td,name:'Test',count:21,breakDays:7});d.pills[td]='skipped';d.settings.discreet=true;assert.deepEqual(parseBackup(JSON.stringify(d)),d);assert.match(backupSummary(d),/1 pill entry/)});
test('malformed and sample backups fail without writes',()=>{const d=m.blank();assert.throws(()=>parseBackup('{bad'),/valid JSON/);assert.throws(()=>parseBackup('{"version":2}'),/unsupported/);d.settings.demo=true;assert.throws(()=>parseBackup(JSON.stringify(d)),/sample journals/);d.settings.demo=false;d.entries[td]={notes:{}};assert.throws(()=>parseBackup(JSON.stringify(d)),/check-ins/)});

test('Loom memory restores old backups, rejects unsupported options, and round trips explicit local choices',async()=>{
 const m=await import('../app/model.js');
 const {parseBackup}=await import('../app/backup.js');
 const data=m.blank();delete data.settings.memory;
 assert.deepEqual(parseBackup(JSON.stringify(data)).settings.memory,m.emptyMemory());
 data.settings.memory={name:'Sample',notes:'Private synthetic note',topics:['mood','cycle']};
 assert.deepEqual(parseBackup(JSON.stringify(data)).settings.memory,data.settings.memory);
 assert.deepEqual(m.memoryGuidePrefs(data).focus,['mood','cycle']);
 assert.equal(m.memoryGuidePrefs(data).notes,undefined);
 data.settings.memory.topics.push('unsupported');
 assert.throws(()=>parseBackup(JSON.stringify(data)),/Loom memory/);
});

test('Ask Loom adapts to time, logged mood and cycle, and respects privacy',async()=>{
 const {loomPresence}=await import('../app/loom-presence.js');
 const m=await import('../app/model.js'), data=m.blank();
 const morning=new Date(2026,11,9,8), evening=new Date(2026,11,9,22), day=m.dateKey(morning);
 assert.match(loomPresence(data,morning).greet,/Good morning/);
 assert.equal(loomPresence(data,evening).style,'quiet');
 data.settings.memory.name='Sample';
 data.entries[day]={mood:'Happy'};
 assert.match(loomPresence(data,morning).greet,/Sample/);
 assert.equal(loomPresence(data,morning).style,'bright');
 data.entries[day].mood='Tender';
 assert.equal(loomPresence(data,evening).style,'gentle');
 data.periods=[{id:'p',start:day,end:day,kind:'period'}];
 assert.equal(loomPresence(data,morning).cycleLabel,'Recorded period');
 assert.equal(loomPresence(data,morning).guide,'comfort');
 data.settings.mode='pill';
 assert.equal(loomPresence(data,morning).cycleLabel,null);
 data.settings.discreet=true;
 assert.equal(loomPresence(data,morning).greet,'Good morning.');
 assert.equal(loomPresence(data,morning).style,'curious');
 assert.equal(loomPresence(data,morning).cycleLabel,null);
});

test('questionnaire distinguishes skipped, finished without answers and legacy profiles',()=>{
 const data=m.blank();
 assert.equal(m.normalizeProfile(data.settings.profile).completed,false);
 const skipped=m.emptyProfile();
 assert.equal(m.normalizeProfile(skipped).completed,false);
 const {completed,...legacy}=skipped;
 assert.equal(m.normalizeProfile(legacy).completed,false);
 assert.equal(m.normalizeProfile({...legacy,goals:['cycle']}).completed,true);
 assert.equal(m.normalizeProfile({...legacy,pillTracking:false}).completed,true);
 data.settings.profile={...skipped,completed:true};
 assert.equal(m.normalizeProfile(parseBackup(JSON.stringify(data)).settings.profile).completed,true);
 data.settings.profile=legacy;
 assert.deepEqual(parseBackup(JSON.stringify(data)).settings.profile,legacy);
 data.settings.profile={...skipped,completed:'yes'};
 assert.throws(()=>parseBackup(JSON.stringify(data)),/personalization preferences/);
});

test('periods may cross a month boundary and have multiple distinct starts in one month',()=>{
 const d=m.blank(), today='2026-02-28';
 for(const p of [
  {id:'a',start:'2026-01-30',end:'2026-02-03'},
  {id:'b',start:'2026-02-08',end:'2026-02-11'},
  {id:'c',start:'2026-02-23',end:'2026-02-26'}
 ])m.periodRecord(d,{...p,kind:'period'},today);
 assert.deepEqual(d.periods.map(p=>p.id),['c','b','a']);
 assert.equal(m.periodOn(d,'2026-02-01').id,'a');
 assert.equal(m.cycle(d,'2026-02-23').day,1);
 assert.equal(m.cycle(d,'2026-02-22').start,'2026-02-08');
 assert.deepEqual(parseBackup(JSON.stringify(d)).periods,d.periods);
 assert.throws(()=>m.periodRecord(d,{id:'d',start:'2026-02-03',end:'2026-02-07',kind:'period'},today),/overlap/);
 assert.equal(d.periods.length,3);
});
