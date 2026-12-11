import {blank,periodRecord,shift} from '../app/model.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveMascotAppearance} from '../app/mascot.js';

const today='2026-12-10', other='2026-12-09';
const state=(entry,discreet=false)=>({settings:{discreet},entries:{[today]:entry}});

test('a low energy log changes the mascot without rewriting the saved mood',()=>{
 const data=state({mood:'Tender',energy:'Low'});
 const look=resolveMascotAppearance(data,today);
 assert.equal(look.mood,'Low energy');
 assert.equal(look.form,'Cosmos');
 assert.match(look.src,/cosmos\.webp$/);
 assert.deepEqual(data.entries[today],{mood:'Tender',energy:'Low'});
 assert.equal(resolveMascotAppearance(state({energy:'Low'}),today).form,'Cosmos');
 assert.equal(resolveMascotAppearance(data,other).form,'Peony');
});

test('energy previews do not mutate records and other energy levels preserve the mood',()=>{
 const data=state({mood:'Tender',energy:'Medium'});
 assert.equal(resolveMascotAppearance(data,today,{energy:'Low'}).form,'Cosmos');
 assert.equal(resolveMascotAppearance(data,today).form,'Poppy');
 assert.equal(resolveMascotAppearance(state({mood:'Steady',energy:'High'}),today).form,'Tulip');
 assert.equal(resolveMascotAppearance(state({mood:'Low energy',energy:'Medium'}),today).form,'Cosmos');
 assert.equal(resolveMascotAppearance(state({energy:'Low'}),today,{energy:''}).form,'Peony');
});

test('discreet mode suppresses appearance changes from saved records and unsaved picks',()=>{
 for(const [entry,preview] of [
  [{mood:'Tender',energy:'Low'},undefined],
  [{}, {mood:'Tender',energy:'Low'}],
  [{}, {mood:'Low energy'}],
 ]){
  const look=resolveMascotAppearance(state(entry,true),today,preview);
  assert.equal(look.mood,'');
  assert.equal(look.form,'Peony');
  assert.match(look.src,/peony\.webp$/);
 }
});

test('logged periods and supported estimates select all four cycle blooms',()=>{
 const data=blank();
 for(const start of ['2025-09-01','2025-09-29','2025-10-27','2025-11-24']){
  periodRecord(data,{id:start,start,end:shift(start,3),kind:'period'},'2025-12-22');
 }
 data.entries['2025-11-25']={mood:'Steady',energy:'Low'};
 for(const [day,phase,form] of [
  ['2025-11-25','period','Poppy'],['2025-12-02','follicular','Tulip'],
  ['2025-12-08','ovulation','Peony'],['2025-12-10','luteal','Cosmos'],
  ['2025-12-22','','Peony']
 ]){
  const look=resolveMascotAppearance(data,day);
  assert.equal(look.phase,phase,day);
  assert.equal(look.form,form,day);
  assert.match(look.src,new RegExp(form.toLowerCase()+'\\.webp$'));
 }
 assert.equal(resolveMascotAppearance(data,'2025-11-25').mood,'Low energy');
 assert.equal(resolveMascotAppearance(data,'2025-11-25',{energy:'Low'}).form,'Cosmos');
 assert.equal(resolveMascotAppearance(data,'2025-11-25',undefined,{preferCheckin:true}).form,'Cosmos');
 assert.equal(resolveMascotAppearance({...data,settings:{mode:'pill'}},'2025-11-25').phase,'');
 assert.equal(resolveMascotAppearance({...data,settings:{discreet:true}},'2025-11-25').form,'Peony');
 assert.equal(resolveMascotAppearance({...data,settings:{profile:{context:['pcos']}}},'2025-12-08').phase,'');
 assert.equal(resolveMascotAppearance({...data,settings:{profile:{context:['hormonal-bc']}}},'2025-12-08').phase,'');
 assert.equal(resolveMascotAppearance({...data,periods:data.periods.slice(0,1)},'2025-12-08').phase,'');
 const bleeding=blank();
 periodRecord(bleeding,{id:'spot',start:'2025-12-08',end:'2025-12-08',kind:'bleeding'},'2025-12-08');
 assert.equal(resolveMascotAppearance(bleeding,'2025-12-08').phase,'');
});
