import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePackAnswer as parse} from '../app/loom-pack-chat.js';
const today='2026-12-09';
test('pack labels and dates are reported, not inferred',()=>{
 assert.deepEqual(parse('name','21 Day Example'),{kind:'answer',value:'21 Day Example'});
 assert.deepEqual(parse('start','today',{today}),{kind:'answer',value:'2026-12-09'});
 assert.deepEqual(parse('start','yesterday',{today}),{kind:'answer',value:'2026-12-08'});
 for(const date of ['2026-02-29','12/09/26','1900-00-01',''])assert.equal(parse('start',date,{today}).kind,'error');
});
test('required uncertainty pauses; no-break and optional skip are explicit',()=>{
 for(const key of ['name','start','count','breakDays'])assert.equal(parse(key,'I don’t know').kind,'check');
 assert.equal(parse('breakDays','no break').value,0);
 assert.equal(parse('count','28 tablet days').value,28);
 for(const count of ['28-30','every 28th','maybe 28','0','121','21.5'])assert.equal(parse('count',count).kind,'error');
 for(const bl of ['31','-1','maybe no break',''])assert.equal(parse('breakDays',bl).kind,'error');
 assert.equal(parse('leaflet','skip').value,'');
 assert.equal(parse('leaflet','http://example.test/leaflet').kind,'error');
 assert.equal(parse('leaflet','https://user:pass@example.test/leaflet').kind,'error');
 assert.equal(parse('leaflet','https://example.test/leaflet').value,'https://example.test/leaflet');
});
