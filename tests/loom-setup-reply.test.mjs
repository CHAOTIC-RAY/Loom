import assert from 'node:assert/strict';
import test from 'node:test';
import {appendSetupMemoryNote,remainingSetupNoteSpace} from '../app/loom-setup-memory-note.js';

test('a plain private setup note fits in the saved memory without replacing it',()=>{
 const previous='A private reminder';
 const limit=remainingSetupNoteSpace(previous);
 assert.equal(appendSetupMemoryNote(previous,'a'.repeat(limit)).length,600);
 assert.throws(()=>appendSetupMemoryNote(previous,'a'.repeat(limit+1)),/Not enough space/);
 assert.equal(remainingSetupNoteSpace('a'.repeat(600)),0);
 assert.equal(appendSetupMemoryNote(previous,'  '),previous);
 assert.equal(appendSetupMemoryNote(previous,'  I want fewer alerts.  '),previous+'\n\nI want fewer alerts.');
});
