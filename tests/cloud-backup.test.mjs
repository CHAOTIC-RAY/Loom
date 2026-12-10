import test from 'node:test';
import assert from 'node:assert/strict';
import { blank } from '../app/model.js';
import { encryptCloudBackup, decryptCloudBackup } from '../app/loom-cloud-backup.js';

const account = { project:'loom-example', uid:'test-user-a' };
const pass = 'synthetic spare violet letter arch';
function fixture() {
  const journal = blank();
  journal.entries['2026-06-10'] = { mood:'Tender', notes:'Sintético: do not see this 🌸' };
  return journal;
}
test('backup is encrypted, randomized and restores valid local data', async () => {
  const journal = fixture();
  const first = await encryptCloudBackup(journal, pass, account);
  const second = await encryptCloudBackup(journal, pass, account);
  assert.deepEqual(Object.keys(first).sort(), ['ciphertext','iv','salt','version']);
  assert.equal(JSON.stringify(first).includes('Sintético'), false);
  assert.equal(JSON.stringify(first).includes(pass), false);
  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.ciphertext, second.ciphertext);
  assert.deepEqual((await decryptCloudBackup(first, pass, account)).entries, journal.entries);
});
test('wrong passphrase, changed ciphertext or wrong account do not restore', async () => {
  const envelope = await encryptCloudBackup(fixture(), pass, account);
  await assert.rejects(decryptCloudBackup(envelope, 'different synthetic passphrase', account), /could not be verified/);
  await assert.rejects(decryptCloudBackup(envelope, pass, { ...account, uid:'test-user-other' }), /could not be verified/);
  await assert.rejects(decryptCloudBackup(envelope, pass, { ...account, project:'other-project' }), /could not be verified/);
  const replacement = envelope.ciphertext[0] === 'A' ? 'B' : 'A';
  await assert.rejects(decryptCloudBackup({ ...envelope, ciphertext:replacement + envelope.ciphertext.slice(1) }, pass, account), /could not be verified/);
});
test('refuses sample journals, invalid backup versions and oversized snapshots', async () => {
  const sample = fixture(); sample.settings.demo = true;
  await assert.rejects(encryptCloudBackup(sample, pass, account), /sample journals/);
  await assert.rejects(encryptCloudBackup({...fixture(), version:999}, pass, account), /unsupported format/);
  await assert.rejects(encryptCloudBackup(fixture(), 'short', account), /16 and 256/);
  const envelope = await encryptCloudBackup(fixture(), pass, account);
  await assert.rejects(decryptCloudBackup({...envelope, version:999}, pass, account), /unsupported format/);
  await assert.rejects(decryptCloudBackup({...envelope, salt:'A'.repeat(32)}, pass, account), /unsupported format/);
  await assert.rejects(decryptCloudBackup({...envelope, plainText:'not allowed'}, pass, account), /unsupported format/);
  const big = fixture();
  for (let i=0; i<160; i += 1) {
    const date = new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10);
    big.entries[date] = { notes:'天'.repeat(1700) };
  }
  await assert.rejects(encryptCloudBackup(big, pass, account), /too large/);
});
