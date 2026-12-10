import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clearGameHistory,getGameHistory,playHistoryKey,recordGamePlayed} from '../app/loom-play-history.js';

const today='2026-12-10',settings={demo:false,discreet:false};
function fixture(){
 const state=new Map();
 return {
  getItem:key=>state.get(key)||null,
  setItem:(key,val)=>state.set(key,val),
  removeItem:key=>state.delete(key)
 }
}

test('actual moves can save once per game and local date; only titles and dates appear',()=>{
 const options={today,storage:fixture()};
 assert.deepEqual(getGameHistory(settings,options),[]);
 assert.equal(recordGamePlayed('unknown',settings,options),false);
 for(const id of ['color','color','loops','color'])assert.equal(recordGamePlayed(id,settings,options),true);
 assert.deepEqual(getGameHistory(settings,options),[
  {title:'Flower Coloring',day:today},{title:'Petal Loops',day:today}
 ]);
 assert.equal(recordGamePlayed('color',settings,{...options,today:'2026-12-11'}),true);
 assert.deepEqual(getGameHistory(settings,{...options,today:'2026-12-11'}).map(x=>x.day),['2026-12-11',today,today]);
});
test('sample and discreet do not write or display; old/malformed/future rows are rejected and erase clears',()=>{
 const options={today,storage:fixture()};
 for(const flags of [{...settings,demo:true},{...settings,discreet:true}]){
  assert.equal(recordGamePlayed('color',flags,options),false);
  assert.deepEqual(getGameHistory(flags,options),[]);
 }
 assert.equal(options.storage.getItem(playHistoryKey),null);
 options.storage.setItem(playHistoryKey,JSON.stringify([
  {game:'path',day:'2026-11-10'},{game:'loops',day:'2026-13-11'},{game:'shade',day:'2026-12-12'},
  {game:'shade',day:'2026-12-09',score:10,notes:'not retained'},null,{game:'shade',day:'2026-12-09'}
 ]));
 assert.deepEqual(getGameHistory(settings,options),[{title:'Shade Garden',day:'2026-12-09'}]);
 assert.deepEqual(getGameHistory({...settings,discreet:true},options),[]);
 assert.equal(clearGameHistory(options.storage),true);
 assert.deepEqual(getGameHistory(settings,options),[]);
});
