import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../app/model.js';
import {answerLocalQuestion,applyLocalLog,isPersonalAsk,previewLocalLog} from '../app/loom-local-answers.js';
const now='2026-12-09';
const time={now};
function setup(){
 const d=blank();
 d.periods.push({id:'p1',kind:'period',start:'2026-12-01',end:'2026-12-04'},{id:'p2',kind:'bleeding',start:'2026-12-07',end:'2026-12-07'});
 d.packs.push({id:'pack',name:'Personal pack name',start:'2026-12-07',count:4,breakDays:3});
 d.pills={'2026-12-08':'skipped','2026-12-07':'taken'};
 d.entries={'2026-12-08':{mood:'Steady',energy:'Low',desire:'About usual',symptoms:['Cramps'],notes:'Private Text. Do not send.'}};
 d.settings.profile={goals:['mood','desire'],pillTracking:true,context:['pcos']};
 d.settings.memory={name:'Private Name',notes:'Private memory note.',topics:['hormones']};
 return d;
}
test('period dates come from saved period, not generic bleeding',()=>{
 const r=answerLocalQuestion('When was my last period?',setup(),time);
 assert.equal(r.items[0].date,'2026-12-01');
 assert.match(r.items[0].text,/2026-12-04/);
 assert.equal(r.items[0].source,'Saved period log');
 assert.match(answerLocalQuestion('When is my next period?',setup(),time).message,/prediction/);
});
test('pill skipped is explicit; missing is not skipped',()=>{
 const d=setup();
 assert.equal(answerLocalQuestion('Did I take my pill yesterday?',d,time).items[0].text,'Marked skipped.');
 assert.equal(answerLocalQuestion('Did I take my pill today?',d,time).items[0].text,'No pill status logged.');
 assert.match(answerLocalQuestion('How many pills did I take this week?',d,time).items[0].text,/^1 matching/);
 assert.match(answerLocalQuestion('Should I take my pill tomorrow?',d,time).message,/medicine/);
});
test('checks ambiguity, invalid or unspecified dates without guessing',()=>{
 const d=setup();
 for(const q of ['Show my records','What was my mood last Monday?','What was my mood 2026-02-30?','Did I take my pill tomorrow?','Show my journal on Dec 2']){
  const a=answerLocalQuestion(q,d,time);assert.equal(a.items.length,0,q);assert.ok(a.suggestions.length,q);
 }
 assert.equal(answerLocalQuestion('How was my mood yesterday?',d,time).items[0].text,'Steady');
 assert.equal(answerLocalQuestion('Did I log cramps yesterday?',d,time).items[0].text,'Cramps was logged.');
});
test('private requests reveal only selected information and Discreet needs explicit reveal',()=>{
 const d=setup();
 const a=answerLocalQuestion('What are my saved preferences?',d,time);
 assert.ok(a.items.some(i=>i.text.includes('Mood and energy')));
 assert.doesNotMatch(JSON.stringify(a),/Private Name|Private memory note|PCOS/);
 const log=answerLocalQuestion('What did I log yesterday?',d,time);
 assert.ok(log.items.some(i=>i.text==='Steady'));
 assert.doesNotMatch(JSON.stringify(log),/Private Text/);
 const note=answerLocalQuestion('What did I write in my journal yesterday?',d,time);
 assert.equal(note.items[0].text,'Private Text. Do not send.');
 d.settings.discreet=true;
 assert.equal(answerLocalQuestion('What did I write in my journal yesterday?',d,time).locked,true);
 assert.equal(previewLocalLog('Log mood today: Happy',d,time).kind,'locked');
 assert.equal(answerLocalQuestion('What did I write in my journal yesterday?',d,{now,revealed:true}).items.length,1);
 assert.equal(isPersonalAsk('Did I take my pill yesterday?'),true);
 assert.equal(isPersonalAsk('What is a period?'),false);
});
test('clear logs produce a non-writing preview then preserve unrelated fields on save',()=>{
 const d=setup();
 const before=structuredClone(d);
 const mood=previewLocalLog('Record that my mood was happy yesterday',d,time);
 assert.equal(mood.kind,'preview');
 assert.equal(mood.replace,true);
 assert.deepEqual(d,before);
 applyLocalLog(d,mood,time);
 assert.deepEqual(d.entries['2026-12-08'],{...before.entries['2026-12-08'],mood:'Happy'});
 const journal=previewLocalLog('Log journal today: Keep THIS exactly.',d,time);
 applyLocalLog(d,journal,time);
 assert.equal(d.entries[now].notes,'Keep THIS exactly.');
 d.entries[now].notes='changed elsewhere';
 assert.throws(()=>applyLocalLog(d,journal,time),/changed/);
});
test('pill values/schedule and period overlaps must be explicit, guided otherwise',()=>{
 const d=setup();
 assert.equal(previewLocalLog('Log pill today',d,time).kind,'guided');
 assert.equal(previewLocalLog('Log symptoms today: Cramps',d,time).topic,'symptoms');
 assert.equal(previewLocalLog('Log pill 2026-12-01: taken',d,time).kind,'guided');
 assert.equal(previewLocalLog('Log mood maybe today: Happy',d,time).kind,'guided');
 assert.equal(previewLocalLog('Log my period yesterday morning',d,time).kind,'guided');
 const pill=previewLocalLog('Log that I took my pill today',d,time);
 applyLocalLog(d,pill,time);
 assert.equal(d.pills[now],'taken');
 const period=previewLocalLog('Log period 2026-12-05 through 2026-12-06',d,time);
 assert.equal(period.kind,'preview');
 applyLocalLog(d,period,{now,id:()=> 'p3'});
 assert.equal(d.periods.find(p=>p.id==='p3').end,'2026-12-06');
 assert.equal(previewLocalLog('Log period 2026-12-05',d,time).kind,'guided');
 d.settings.mode='pill';
 assert.equal(previewLocalLog('Log period yesterday',d,time).kind,'preview','Pill view alone cannot identify a hormone');
 d.settings.profile={context:['hormone-meds']};
 assert.equal(previewLocalLog('Log period yesterday',d,time).kind,'guided');
});
