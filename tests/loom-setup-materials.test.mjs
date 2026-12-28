import test from 'node:test';
import assert from 'node:assert/strict';
import {findSetupMaterials} from '../app/loom-setup-materials.js';
import {appendSetupMemoryNote} from '../app/loom-setup-memory-note.js';

const lookup=q=>findSetupMaterials(q,{catalog:[]});
test('typed materials find bundled guides and display official provenance even without a catalog',()=>{
 const pain=lookup('How can I track my cramps while travelling?');
 assert.ok(pain.some(g=>g.id==='cramps'&&g.url==='https://www.nhs.uk/symptoms/period-pain/'));
 assert.ok(pain.every(g=>g.sourceLabel&&g.reviewLabel));
 assert.equal(pain.some(g=>JSON.stringify(g).includes('travelling')),false);
 assert.ok(lookup('Endometriosis').some(g=>g.url==='https://www.nhs.uk/conditions/endometriosis/'));
 assert.ok(lookup('PCOS').some(g=>g.sourceLabel==='NHS'&&g.title.includes('PMOS')));
 assert.ok(lookup('effects of contraception on periods').some(g=>g.url==='https://www.nhs.uk/contraception/choosing-contraception/effects-on-periods/'));
});
test('unmatched, blank and oversized queries do not invent materials',()=>{
 assert.deepEqual(lookup(''),[]);
 assert.deepEqual(lookup('My doctor sent me a picture of a rocket engine'),[]);
 assert.deepEqual(lookup('PCOS '.repeat(40)),[]);
 assert.deepEqual(lookup('NCAH').map(g=>[g.id,g.type]),[['ncah-book','guide']]);
 const output=lookup('My email is firstname@example.test and I am curious about irregular periods');
 assert.ok(output.length);
 assert.doesNotMatch(JSON.stringify(output),/firstname|example\.test/);
});
test('private note additions preserve the previous note and reject overflow',()=>{
 assert.equal(appendSetupMemoryNote('existing note',null),'existing note');
 assert.equal(appendSetupMemoryNote('existing note','  new note  '),'existing note\n\nnew note');
 assert.equal(appendSetupMemoryNote('', 'new note'),'new note');
 assert.throws(()=>appendSetupMemoryNote('x'.repeat(599),'anything'),/Not enough space/);
});
