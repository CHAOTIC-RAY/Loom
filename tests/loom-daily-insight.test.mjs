import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownerDailyInsight, partnerDailyInsight, renderDailyInsight } from '../app/loom-daily-insight.js';

const DAY = '2026-12-12';
const dates = ['2026-09-07','2026-10-05','2026-11-02','2026-11-30'];
const data = ({settings = {}, periods = [], ...rest} = {}) => ({
  settings: {mode: 'cycle', ...settings}, periods, entries: {}, packs: [], calendarMarks: {}, ...rest
});
const history = dates.map(start => ({start, end: start, kind: 'period'}));
const update = (fields) => ({v: 2, day: DAY, stage: 'cycle-day', cycleDay: 13, ...fields});

test('owner: menstrual logging is reported, never guessed from other bleeding', () => {
  const record = {start: DAY, end: DAY};
  assert.equal(ownerDailyInsight(data({periods: [{...record, kind:'period'}]}), DAY).heading, 'Menstruation');
  assert.equal(ownerDailyInsight(data({periods: [{...record, kind:'bleeding'}]}), DAY).heading, 'A moment to check in');
});

test('owner: reuse the gated estimate for all three estimate labels and disclose limits', () => {
  for (const [day, label] of [
    ['2026-12-12','Estimated follicular phase'], ['2026-12-14','Estimated ovulation'], ['2026-12-15','Estimated luteal phase']
  ]) {
    const result = ownerDailyInsight(data({periods: history}), day);
    assert.equal(result.heading, label);
    assert.match(result.status, /not a confirmation or a guide for birth control/);
  }
});

test('owner: no unsupported estimate on sparse history, hormonal tracking, PCOS, paused forecasts or discreet mode', () => {
  for (const record of [
    data({periods: history.slice(-2)}),
    data({periods: history, settings: {mode:'pill'}}),
    data({periods: history, settings: {profile:{context:['pcos']}}}),
    data({periods: history, settings: {profile:{context:['hormonal-bc']}}}),
    data({periods: history, calendarMarks:{[DAY]:{ovulationEstimate:true}}})
  ]) {
    assert.equal(ownerDailyInsight(record, DAY).heading, 'A moment to check in');
  }
  assert.equal(ownerDailyInsight(data({periods: history, settings: {discreet:true}}), DAY), null);
  assert.equal(ownerDailyInsight(data({periods: history}), '2026-12-28').status, null);
});

test('partner: report today’s explicitly shared markers only, and distinguish logged from estimated', () => {
  const logged = partnerDailyInsight(update({stage:'period-recorded'}), [[DAY,['ovulationEstimate']]], DAY);
  assert.equal(logged.heading, 'Menstruation');
  assert.equal(logged.status, 'Shared for today');
  const estimated = partnerDailyInsight(update(), [[DAY,['ovulationEstimate','sex']]], DAY);
  assert.equal(estimated.heading, 'Estimated ovulation');
  assert.match(estimated.status, /Calendar estimate/);
  assert.equal(estimated.actionLabel, 'One way to help today');
});

test('partner: fail closed on missing or stale snapshots, mismatched dates, conflicting markers and unrecognised values', () => {
  const neutral = partnerDailyInsight(null, null, DAY);
  for (const [snapshot, rows] of [
    [null,[[DAY,['ovulationEstimate']]]],
    [update(),null],
    [update(),[['2026-12-11',['ovulationEstimate']]]],
    [update(),[[DAY,['ovulationEstimate','period']]]],
    [update({day:'2026-12-11',stage:'period-recorded'}), [[DAY,['ovulationEstimate']]]],
    [update({cycleDay:null,stage:null}), [[DAY,['ovulationEstimate']]]],
    [update({cycleDay:366,stage:'period-recorded'}), null],
    [update({stage:'follicular'}), null],
    [update({v:1,stage:'period-recorded'}), null]
  ]) assert.deepEqual(partnerDailyInsight(snapshot, rows, DAY), neutral);
});

test('partner: private fields, energy and sex marker cannot affect any copy', () => {
  const privateObjects = Object.assign(update(), {mood:'sad', notes:'SECRET', journal:'SECRET',
    symptoms:['cramps'], energy:'Low', entries:{[DAY]:{mood:'worried'}}});
  assert.deepEqual(partnerDailyInsight(privateObjects, [[DAY,['sex']]], DAY), partnerDailyInsight(update(), null, DAY));
});

test('prompts rotate by local calendar day and stay stable across rerenders, including invalid input fallback', () => {
  assert.deepEqual(partnerDailyInsight(null, null, DAY), partnerDailyInsight(null, null, DAY));
  assert.notEqual(partnerDailyInsight(null, null, DAY).action, partnerDailyInsight(null, null, '2026-12-13').action);
  assert.deepEqual(partnerDailyInsight(update(), null, 'not-a-date'), partnerDailyInsight(null, null, 'not-a-date'));
});

test('renderer returns a semantic, compact region using only text nodes and omits discreet output', () => {
  function node(tag, text, className) {
    return {tag,text,className,children:[], attrs: {}, setAttribute(k,v){this.attrs[k] = v;}};
  }
  function add(el, ...children) { el.children.push(...children.filter(Boolean)); return el; }
  const card = renderDailyInsight(partnerDailyInsight(null, null, DAY), node, add);
  assert.equal(card.tag, 'section');
  assert.equal(card.attrs['aria-label'], 'Daily insight');
  assert.equal(card.children[1].tag, 'h2');
  assert.equal(card.children.at(-1).children[0].text, 'One way to help today');
  assert.equal(renderDailyInsight(null, node, add), null);
});

