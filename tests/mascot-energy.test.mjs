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
