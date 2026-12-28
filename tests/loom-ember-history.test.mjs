import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recentCheckIns,rememberCheckIn,clearCheckIns,transferCheckIns} from '../app/loom-ember-history.js';
function store(){
 const m=new Map();
 return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
test('own check-ins stay scoped to the device and link and merge on the same day',()=>{
 const s=store(),day='2026-12-28';
 rememberCheckIn('one',day,'mood','Happy',s);rememberCheckIn('one',day,'energy','High',s);
 rememberCheckIn('one',day,'notes','Ignored',s);
 assert.deepEqual(recentCheckIns('one',s),[{day,mood:'Happy',energy:'High'}]);
 assert.deepEqual(recentCheckIns('other',s),[]);
 rememberCheckIn('one',day,'energy',null,s);
 transferCheckIns('one','renewed',s);
 assert.deepEqual(recentCheckIns('one',s),[]);
 assert.deepEqual(recentCheckIns('renewed',s),[{day,mood:'Happy'}]);
 clearCheckIns('renewed',s);assert.deepEqual(recentCheckIns('renewed',s),[]);
});
test('retain at most 30 check-in days, latest first, and do not overwrite another history',()=>{
 const s=store();
 for(let n=1;n<=31;n++)rememberCheckIn('a','2026-12-'+String(n).padStart(2,'0'),'energy','Low',s);
 rememberCheckIn('b','2026-10-07','mood','Calm',s);
 transferCheckIns('a','b',s);
 const rows=recentCheckIns('a',s);
 assert.equal(rows.length,30);assert.equal(rows[0].day,'2026-12-31');assert.equal(rows.at(-1).day,'2026-12-02');
 assert.equal(recentCheckIns('b',s)[0].mood,'Calm');
});
