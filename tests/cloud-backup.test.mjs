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

test('encrypted partner backups are isolated by role and omit journal content', async () => {
  const {newShare,getCode} = await import('../app/partner-crypto.js');
  const record = newShare();
  const code = getCode(record);
  const connection = {version:1,role:'publisher',code,owner:record.owner};
  const ctx = {...account,role:'publisher'};
  const envelope = await encryptCloudBackup({...connection, journal:fixture()}, pass, ctx);
  const decrypted = await decryptCloudBackup(envelope, pass, ctx);
  assert.deepEqual(decrypted, connection);
  assert.ok(!JSON.stringify(envelope).includes(code));
  assert.ok(!JSON.stringify(envelope).includes(record.owner));
  await assert.rejects(decryptCloudBackup(envelope, pass, account), /could not be verified/);
  await assert.rejects(decryptCloudBackup(envelope, pass, {...account, role:'reader'}), /could not be verified/);
  await assert.rejects(encryptCloudBackup({...connection,owner:'bad'}, pass, ctx), /incomplete/);
});

test('a verified connection can restore without touching journals or replacing a different link', async () => {
  const {newShare,getCode} = await import('../app/partner-crypto.js');
  const {readPartnerConnection,restorePartnerConnection} = await import('../app/partner-connection-backup.js');
  const memory = new Map([['journal','keep']]);
  const storage = {getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)};
  const conn = newShare();
  const value = {version:1,role:'reader',code:getCode(conn)};
  let count=0;
  const verify=async p=>{count++;assert.equal(p.slot,conn.slot);};
  await assert.rejects(restorePartnerConnection(storage,value,'reader',async()=>{throw Error('revoked')}),/revoked/);
  assert.equal(readPartnerConnection(storage,'reader'),null);
  await restorePartnerConnection(storage,value,'reader',verify);
  assert.deepEqual(readPartnerConnection(storage,'reader'),value);
  assert.equal(count,1);
  await assert.rejects(restorePartnerConnection(storage,{...value,code:getCode(newShare())},'reader',verify), /Disconnect/);
  assert.equal(count,1);
  assert.equal(memory.get('journal'),'keep');
  assert.equal(memory.size,2);
  const owner = {version:1,role:'publisher',code:getCode(conn),owner:conn.owner};
  await assert.rejects(restorePartnerConnection(storage,owner,'publisher',verify,()=>{throw Error('account changed')}), /account changed/);
  assert.equal(readPartnerConnection(storage,'publisher'),null);
  await restorePartnerConnection(storage,owner,'publisher',verify);
  assert.deepEqual(readPartnerConnection(storage,'publisher'),owner);
  assert.equal(JSON.parse(memory.get('loom-partner-publisher-v1')).resumeOnly,true);
});

test('new scoped backups keep only selected mood and cycle and restore them without overwriting other categories', async () => {
  const {defaultBackupScope,selectCloudBackup,applyCloudJournal}=await import('../app/loom-backup-scope.js');
  const source=fixture(), day='2026-06-10';
  source.entries[day]={mood:'Tender',flow:'Heavy',notes:'unselected',energy:'Low',symptoms:['Fatigue'],desire:'About usual'};
  source.periods=[{id:'cycle1',start:day,end:day,kind:'period'}];
  source.pills[day]='taken';
  source.settings.cycleRestartAfter='2026-05-05';
  source.settings.memory={name:'Not selected',notes:'Not selected',topics:[]};
  const projected=selectCloudBackup(source,defaultBackupScope);
  const encrypted=await encryptCloudBackup(projected,pass,account);
  assert.deepEqual(Object.keys(encrypted).sort(),['ciphertext','iv','salt','version']);
  const decrypted=await decryptCloudBackup(encrypted,pass,account);
  assert.deepEqual(decrypted.categories,['mood','cycle']);
  assert.deepEqual(decrypted.journal.entries[day],{mood:'Tender',flow:'Heavy'});
  assert.deepEqual(decrypted.journal.pills,{});
  assert.equal(decrypted.journal.settings.memory.name,'');
  const device=blank();
  device.entries[day]={mood:'Steady',notes:'my PC-only note',energy:'High'};
  device.entries['2026-06-12']={mood:'Happy',notes:'another PC-only note'};
  device.settings.theme='dark';
  device.settings.memory={name:'My device',notes:'',topics:[]};
  device.pills[day]='skipped';
  const restored=applyCloudJournal(device,decrypted);
  assert.deepEqual(restored.entries[day],{mood:'Tender',flow:'Heavy',notes:'my PC-only note',energy:'High'});
  assert.deepEqual(restored.entries['2026-06-12'],{notes:'another PC-only note'});
  assert.deepEqual(restored.periods,source.periods);
  assert.equal(restored.pills[day],'skipped');
  assert.equal(restored.settings.theme,'dark');
  assert.equal(restored.settings.memory.name,'My device');
  assert.equal(restored.settings.cycleRestartAfter,'2026-05-05');
  assert.throws(()=>selectCloudBackup(source,[]),/backup categories/);
  assert.throws(()=>selectCloudBackup(source,['mood','mood']),/backup categories/);
});

test('settings-only restore preserves the local cycle restart while a legacy restore keeps replacement behavior', async()=>{
 const {selectCloudBackup,applyCloudJournal}=await import('../app/loom-backup-scope.js');
 const source=fixture(),target=blank();
 source.settings.theme='dark';
 source.settings.cycleRestartAfter='2026-06-10';
 target.settings.cycleRestartAfter='2026-06-12';
 const restored=applyCloudJournal(target,selectCloudBackup(source,['settings']));
 assert.equal(restored.settings.theme,'dark');
 assert.equal(restored.settings.cycleRestartAfter,'2026-06-12');
 assert.deepEqual(restored.entries,{});
 assert.deepEqual(applyCloudJournal(target,source),source);
});
