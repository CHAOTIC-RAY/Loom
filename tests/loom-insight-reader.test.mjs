import test from 'node:test';
import assert from 'node:assert/strict';
import {clearGuideReading,finishGuideReading,getReadingHistory,rememberGuideReading} from '../app/loom-guide-progress.js';

const makeStorage=()=>{const store=new Map();return {store,getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}};
const moment=Date.parse('2026-12-09T12:00:00Z');

test('reading history resumes a bundled guide and stores only private progress metadata',()=>{
 const storage=makeStorage();
 assert.deepEqual(getReadingHistory(storage),[]);
 rememberGuideReading('cramps',{section:1,offset:432,query:'private typed text'},{storage,now:moment});
 rememberGuideReading('cramps',undefined,{storage,now:moment+1});
 assert.deepEqual(getReadingHistory(storage),[{id:'cramps',section:1,offset:432,updatedAt:moment+1,finished:false}]);
 assert.ok(!JSON.stringify([...storage.store]).includes('private typed text'));
});
test('does not store external reference, supplemental or malformed IDs; progress is clamped',()=>{
 const storage=makeStorage();
 for(const id of ['cycle-basics','ncah-book','https://example.net','missing',null]) {
  assert.equal(rememberGuideReading(id,{section:10,offset:1001},{storage,now:moment}),null);
 }
 assert.equal(storage.store.size,0);
 const row=rememberGuideReading('cycle-days',{section:50,offset:-10},{storage,now:moment});
 assert.equal(row.section,1);assert.equal(row.offset,0);
});
test('recent order, explicit finished state, clearing, and unrelated data preservation',()=>{
 const storage=makeStorage();
 storage.setItem('journal-bookmarks','private bookmark record');
 rememberGuideReading('cycle-days',{section:0,offset:100},{storage,now:moment});
 rememberGuideReading('cramps',{section:1,offset:200},{storage,now:moment+1});
 assert.deepEqual(getReadingHistory(storage).map(row=>row.id),['cramps','cycle-days']);
 finishGuideReading('cycle-days',{storage,now:moment+2});
 rememberGuideReading('cycle-days',{section:1,offset:500},{storage,now:moment+3});
 assert.equal(getReadingHistory(storage)[0].finished,true);
 assert.equal(clearGuideReading(storage),true);
 assert.deepEqual(getReadingHistory(storage),[]);
 assert.equal(storage.getItem('journal-bookmarks'),'private bookmark record');
});
