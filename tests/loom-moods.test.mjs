import test from 'node:test';
import assert from 'node:assert/strict';
import {moods,moodGroups,quickMoods,normalizeMood,moodLabel,energyWords,emberMoodExpression} from '../app/loom-moods.js';
import {resolveMascotAppearance} from '../app/mascot.js';
import {blank} from '../app/model.js';
import {parseBackup} from '../app/backup.js';
globalThis.matchMedia??=()=>({matches:false,addEventListener(){}});
const {parseCheckinReply,suggestCheckinLog}=await import('../app/checkin.js');

test('emotion library covers major families without putting physical energy in Mood',()=>{
 assert.ok(moods.length>=90);
 assert.equal(new Set(moods).size,moods.length);
 assert.equal(moodGroups.length,8);
 assert.ok(quickMoods.every(x=>moods.includes(x)));
 for(const m of moods)assert.equal(energyWords.test(m),false,m);
 for(const m of ['Low energy','Sleepy','Exhausted','High energy','Fatigue'])assert.equal(normalizeMood(m),null);
});

test('exact emotions are recognized locally, but energy still goes to its own log',()=>{
 for(const [input,key,value] of [['I feel nostalgic','mood','Nostalgic'],
  ['I’m feeling overwhelmed','mood','Overwhelmed'],['I feel exhausted','energy','Low'],['I feel medium energy','energy','Medium']]){
  assert.deepEqual(parseCheckinReply(input,'mood'),{key,values:[value]});
  assert.deepEqual(suggestCheckinLog(input),{key,values:[value]});
 }
 assert.equal(suggestCheckinLog('I feel sunshine and static'),null);
 assert.equal(parseCheckinReply('Do I feel lonely?','mood'),null);
});

test('custom and catalog moods preserve legacy backup format, with independent Energy',()=>{
 const emotion=normalizeMood('  homesick   but hopeful  ');
 assert.equal(emotion,'homesick but hopeful');
 assert.equal(normalizeMood('anxious'),'Anxious');
 assert.equal(normalizeMood('of two minds'),'Ambivalent');
 assert.equal(moodLabel('Tender'),'Soft-hearted');
 assert.equal(normalizeMood('Even-keeled'),'Steady');
 assert.equal(normalizeMood('x'.repeat(49)),null);
 const data=blank(),day='2026-01-01';
 data.entries[day]={mood:emotion,energy:'High'};
 data.entries['2026-01-02']={mood:'Low energy'};
 assert.deepEqual(parseBackup(JSON.stringify(data)).entries,data.entries);
 assert.equal(resolveMascotAppearance(data,day).mood,emotion);
 assert.equal(resolveMascotAppearance(data,day,{mood:'Proud',energy:'Low'},{preferCheckin:true}).form,'Peony');
 assert.equal(emberMoodExpression('Lonely'),'Worried');
 assert.equal(emberMoodExpression('Sleepy'),'Sleepy');
});
