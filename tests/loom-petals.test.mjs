import {test} from 'node:test';
import assert from 'node:assert/strict';
import {earnPetal,petalsAllowed,petalsSummary} from '../app/loom-petals.js';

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
