import assert from 'node:assert/strict';
import test from 'node:test';
import {guideDraftTopic} from '../app/loom-ai-guide.js';
import {searchLoomGuides} from '../app/loom-guide-search.js';
import {composeGuideDraft,guideDraftEvidence} from '../server/guide-draft.mjs';
import {bundledSourceGuide} from '../app/loom-guide-evidence.js';

test('reported query has no local guide, maps to its own approved public topic; generic birth control stays local',()=>{
 assert.equal(searchLoomGuides('Side effects of birth control').length,0);
 assert.equal(searchLoomGuides('Birth control side effects').length,0);
 assert.equal(guideDraftTopic('Birth control side effects'),'contraception-effects');
 assert.equal(guideDraftTopic('Side effects of birth control'),'contraception-effects');
 assert.equal(guideDraftTopic('What side effects does the birth control pill have?'),'contraception-effects');
 assert.ok(searchLoomGuides('Birth control').some(guide=>guide.title==='The combined pill'));
 assert.equal(guideDraftTopic('Birth control'),'');
});
test('unknown, ambiguous, identifiable, personal, urgent, dosing and instructions are not drafted locally',()=>{
 for(const q of ['Date night restaurants','I have side effects of birth control','Any side effects of birth control for me',
  'Side effects of birth control today','Side effects of birth control 2000-01-01','Severe side effects of birth control','How to take birth control to minimize side effects?',
  'Side effects of birth control and chest pain','Side effects of birth control, contact user@example.org','Birth control side effects +123 555 1234',
  'Can someone take a combined pill?','How to treat PMS','Birth control', 'PCOS and libido','#contraception-effects','id:cycles'])
  assert.equal(guideDraftTopic(q),'',q);
});
test('review date removes unchecked static evidence; configured cards control exactly what the answer displays',()=>{
 const now=Date.parse('2026-12-10');
 const vetted=guideDraftEvidence('contraception-effects',null,now);
 assert.equal(guideDraftEvidence('contraception-effects',null,Date.parse('2027-02-03')),null);
 assert.equal(guideDraftEvidence('fiction',null,now),null);
 assert.equal(composeGuideDraft('contraception-effects',vetted,'["intro"]'),null);
 const answer=composeGuideDraft('contraception-effects',vetted,'["intro","basics"]');
 assert.equal(answer.sections.length,2);assert.equal(answer.references.length,2);
 assert.equal(answer.sections[0].text,vetted.cards[0].text);
 assert.equal(answer.references[1].url,vetted.cards[1].source.url);
});


test('bundled checked evidence renders locally with references and never masquerades as AI',()=>{
 const now=Date.parse('2026-12-10');
 const reading=bundledSourceGuide('contraception-effects',now);
 assert.equal(reading.kind,'source-guide');assert.equal(reading.sections.length,2);
 assert.deepEqual(reading.sections.map(s=>s.reference),[1,2]);
 assert.equal(bundledSourceGuide('pcos',now),null);
 assert.equal(bundledSourceGuide('contraception-effects',Date.parse('2027-01-31')),null);
});
