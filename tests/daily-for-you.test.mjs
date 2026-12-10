import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyCardCopy,aiReflectionQuestion,isAiReflectionDay} from '../app/daily-for-you.js';
const g={id:'journal',title:'Journal',short:'Start locally.'};
test('daily tips rotate without rerolls and reflect the selected context',()=>{
 const day='2026-12-10',a=dailyCardCopy(g,'Happy',day);
 assert.deepEqual(a,dailyCardCopy(g,'Happy',day));
 assert.notDeepEqual(dailyCardCopy(g,'','2026-12-10'),dailyCardCopy(g,'','2026-12-11'));
 assert.ok(dailyCardCopy({id:'cramps'},'',day).join(' ').includes('cramps')||dailyCardCopy({id:'cramps'},'',day).join(' ').includes('discomfort'));
 const days=['2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-14'];
 assert.equal(days.filter(isAiReflectionDay).length,1);
});
test('only a short generic question can replace the local tip',()=>{
 assert.equal(aiReflectionQuestion('Take your time. What would you like to remember about today?'),'What would you like to remember about today?');
 assert.equal(aiReflectionQuestion('How should you change your medication dose?'),null);
 assert.equal(aiReflectionQuestion('This is a statement.'),null);
});
