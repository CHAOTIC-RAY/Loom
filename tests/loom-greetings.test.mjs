import test from 'node:test';
import assert from 'node:assert/strict';
import {loomPresence} from '../app/loom-presence.js';
import {dailyGreetingOptions,greetingContext,renderGeneratedGreetings} from '../app/loom-greetings.js';

const now = new Date(2026, 11, 9, 9);
const day = '2026-12-09';
const privateData = () => ({
  settings:{mode:'cycle',memory:{name:'Synthetic W.',notes:'Private sample text',topics:['cycle']}},
  periods:[{start:'2026-12-07',end:day,kind:'period'}],
  entries:{[day]:{mood:'Tender',notes:'Private journal value'},'2026-12-08':{mood:'Happy'}},
});
const valid = ['A little room to pause','Start wherever you are','A fresh look at this moment','You can take your time'];

test('four daily options are deterministic, distinct, time-aware and name-personalized',()=>{
  const data=privateData();
  const opening=loomPresence(data,now,{date:'2026-12-08'});
  assert.equal(opening.period,'morning');
  assert.equal(opening.greetings.length,4);
  assert.equal(new Set(opening.greetings).size,4);
  assert.ok(opening.greetings.every(line=>line.includes('Synthetic W.')));
  assert.equal(opening.style,'gentle');
  assert.equal(opening.cycleLabel,'Recorded period');
  assert.deepEqual(loomPresence(data,now).greetings,opening.greetings);
  for(let i=0;i<4;i++) assert.equal(loomPresence(data,now,{greetingIndex:i}).greet,opening.greetings[i]);
  assert.notDeepEqual(loomPresence(data,new Date(2026,11,9,15)).greetings,opening.greetings);
  assert.equal(loomPresence(data,new Date(2026,11,9,23)).period,'night');
  assert.notDeepEqual(loomPresence(data,new Date(2026,11,10,9)).greetings,opening.greetings);
});

test('demo/discreet hide name, mood and cycle; no inference from stale, invalid, bleeding-only or pill records',()=>{
  for(const key of ['discreet','demo']){
    const data=privateData();data.settings[key]=true;
    const ctx=greetingContext(data,now);
    assert.equal(ctx.name,'');assert.equal(ctx.phase,null);assert.equal(ctx.mood,null);
    assert.deepEqual(loomPresence(data,now).greetings,dailyGreetingOptions(greetingContext({},now)));
  }
  for(const periods of [
    [{kind:'period',start:'2026-08-01',end:'2026-08-03'}],
    [{kind:'period',start:'2026-12-07',end:'2026-12-13'}],
    [{kind:'period',start:'2026-02-31',end:day}],
    [{kind:'bleeding',start:'2026-12-07',end:day}],
  ]) assert.equal(greetingContext({...privateData(),periods},now).phase,null);
  const data=privateData();data.settings.mode='pill';
  assert.equal(greetingContext(data,now).cycleLabel,null);
  const logged=privateData();logged.periods[0].end='2026-12-08';
  assert.equal(greetingContext(logged,now).phase,'cycle-logged');
});

test('only valid injected greeting text for the current time bucket is selected',()=>{
  const data=privateData();
  const generated={period:'morning',greetings:valid};
  const visual=loomPresence(data,now,{generated});
  assert.equal(visual.greetingSource,'generated');
  assert.equal(visual.greet,'A little room to pause, Synthetic W.');
  assert.equal(renderGeneratedGreetings(generated,greetingContext(data,new Date(2026,11,9,15))),null);
  assert.equal(renderGeneratedGreetings({...generated,day:'2026-12-08'},greetingContext(data,now)),null);
  const hidden=privateData();hidden.settings.demo=true;
  assert.equal(loomPresence(hidden,now,{generated}).greetingSource,'on-device');
});

test('injected deck rejects medical or identifying wording, duplicates and unsafe forms',()=>{
  const data=privateData();
  for(const greetings of [
    ['Caution with your period',...valid.slice(1)],
    ['Good morning, Alice!',...valid.slice(1)],
    [valid[0],valid[0]+'!',...valid.slice(1,3)],
    ['<script hello> ',...valid.slice(1)],
    ['An unsafe redirect link',...valid.slice(1),valid[0]],
  ]) assert.equal(loomPresence(data,now,{generated:{period:'morning',greetings}}).greetingSource,'on-device');
});

test('a generic four-time NVIDIA deck selects the current greeting and keeps three locally personalised options',()=>{
  const data=privateData();
  const generated={kind:'greetings',greetings:{night:valid[0],morning:valid[1],afternoon:valid[2],evening:valid[3]}};
  const fallback=loomPresence(data,now);
  const visual=loomPresence(data,now,{generated});
  assert.equal(visual.greetingSource,'generated');
  assert.equal(visual.greet,'Start wherever you are, Synthetic W.');
  assert.deepEqual(visual.greetings.slice(1),fallback.greetings.slice(1));
  const later=loomPresence(data,new Date(2026,11,9,20),{generated});
  assert.equal(later.greet,'You can take your time, Synthetic W.');
  const discreet=privateData();
  discreet.settings.discreet=true;
  assert.equal(loomPresence(discreet,now,{generated}).greetingSource,'on-device');
});
