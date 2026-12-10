import test from 'node:test';
import assert from 'node:assert/strict';
import {createAndroidCloudBackupClient} from '../app/loom-android-cloud-backup.js';
const fakeProject = 'loom-firebase-test';
function fixture(requestHandler) {
  const seen = [];
  const target = new EventTarget();
  target.postMessage = raw => {
    const q = JSON.parse(raw); seen.push(q);
    queueMicrotask(() => {
      const reply = {id:q.id, ...requestHandler(q)};
      target.dispatchEvent(new MessageEvent('message', {data: 'not json'}));
      target.dispatchEvent(new MessageEvent('message', {data:JSON.stringify({...reply,id:'unrelated-id'})}));
      target.dispatchEvent(new MessageEvent('message', {data:JSON.stringify(reply)}));
    });
  };
  return {client:createAndroidCloudBackupClient(target), seen};
}
test('native transport is explicit and cannot silently pretend to connect', async () => {
  assert.equal(createAndroidCloudBackupClient({}),null);
  const {client,seen}=fixture(q=>({ok:true,value:q.op==='signIn'?
    {project:fakeProject,uid:'abcd',email:'private@example.invalid'}:{project:fakeProject}}));
  assert.deepEqual(seen,[]);
  await client.load(); assert.equal(client.currentUser,null);
  await client.signIn(); assert.equal(client.currentUser.uid,'abcd');
  await client.signOut(); assert.equal(client.currentUser,null);
  assert.deepEqual(seen.map(({op})=>op),['status','signIn','signOut']);
  assert.ok(seen.every(q=>Object.keys(q).length===2));
});
test('only ciphertext and owner scope cross the bridge, with compare-and-swap and sign-out', async () => {
  const envelope={version:1,salt:'synthetic',iv:'synthetic',ciphertext:'unrelated cipher'};
  const {client,seen}=fixture(q=>q.op==='delete'?{ok:false,code:'backup/conflict'}:
    ({ok:true,value:q.op==='read'?envelope:{project:fakeProject,uid:'abcd'}}));
  await client.load();
  assert.deepEqual(await client.read('reader'),envelope);
  await client.write('reader','abcd',null,envelope);
  await assert.rejects(client.write('reader','abcd',envelope.salt,null),{code:'backup/conflict'});
  const [status,read,write,del]=seen;
  assert.deepEqual(read,{id:'backup-2',op:'read',role:'reader',uid:'abcd'});
  assert.deepEqual(write,{id:'backup-3',op:'write',role:'reader',uid:'abcd',expectedSalt:null,envelope});
  assert.deepEqual(del,{id:'backup-4',op:'delete',role:'reader',uid:'abcd',expectedSalt:'synthetic',envelope:null});
});
test('mismatched projects fail closed', async () => {
  const {client}=fixture(q=>({ok:true,value:{project:q.op==='signIn'?'other-project':fakeProject,uid:'abcd'}}));
  await client.load(); await assert.rejects(client.signIn(),{code:'native/config'});
  assert.equal(client.project,fakeProject);
});
