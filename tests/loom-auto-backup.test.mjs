import test from 'node:test';
import assert from 'node:assert/strict';
import {createAutomaticBackup} from '../app/loom-auto-backup.js';

const account={project:'loom-test',uid:'test-owner'};
function fixture(){
  let config,revision=0,journal={test:'original'},remote,signIn=account.uid,offline=false,serial=Promise.resolve(),writes=0,next=0;
  const read=async include=>({config,revision,journal:include?journal:null});
  const replace=async (expected,value,match)=> {
    if(config?.id!==expected?.id||config?.salt!==expected?.salt||match!==undefined&&match!==revision)return false;
    config=value;
    return true;
  };
  const client={project:account.project,get currentUser(){ return signIn?{uid:signIn}:null; },
    async read(){return remote;},
    async write(role,uid,salt,value){
      assert.equal(role,undefined);
      assert.equal(uid,account.uid);
      if(offline)throw Object.assign(Error(),{code:'unavailable'});
      if(salt!==(remote?.salt??null))throw Object.assign(Error(),{code:'backup/conflict'});
      remote=value;writes++;
    }};
  const locks={request(name,fn){const task=serial.then(fn);serial=task.catch(()=>{});return task;}};
  const make=()=>createAutomaticBackup({read,replace,load:async()=>client,
    encrypt:async data=>({salt:'salt-'+ ++next,fixture:data}),decrypt:async envelope=>envelope.fixture,
    locks,id:()=>String(++next),now:()=>1});
  return {make,opts:{account,key:{},active:()=>true}, get writes(){return writes;}, get remote(){return remote;},
    edit(value){journal={test:value};revision++;},on(v){offline=!v;},signIn(v){signIn=v;},
    replaceRemote(value){remote={salt:'external-'+ ++next,fixture:{test:value}};},
    erase(){config=undefined;journal={};revision++;}};
}

test('manual by default; opt-in saves a first copy, debounces unchanged data, and resumes after reboot',async()=>{
  const f=fixture(), auto=f.make();
  await auto.sync();
  assert.equal(f.writes,0);
  await auto.enable(f.opts);
  assert.equal(f.writes,1);
  await auto.sync();
  assert.equal(f.writes,1);
  f.edit('new note');
  const restarted=f.make();
  await restarted.sync();
  assert.deepEqual(f.remote.fixture,{test:'new note'});
  await restarted.disable();
  f.edit('private after disable');
  await restarted.sync();
  assert.equal(f.writes,2);
});

test('keeps queued changes on device while offline or signed in with a different account',async()=>{
  const f=fixture(),auto=f.make();
  await auto.enable(f.opts);
  f.edit('pending');
  f.on(false);
  await auto.sync();
  assert.match(auto.status,/didn’t finish/);
  f.on(true);f.signIn('other');
  await auto.sync();
  assert.match(auto.status,/Google account/);
  assert.equal(f.writes,1);
  f.signIn(account.uid);
  await auto.sync();
  assert.equal(f.writes,2);
});

test('refuses to overwrite another device; setup accepts only an existing matching copy',async()=>{
  const f=fixture(),auto=f.make();
  f.replaceRemote('not the local copy');
  await assert.rejects(auto.enable(f.opts),{code:'backup/different'});
  assert.equal(f.writes,0);
  f.replaceRemote('original');
  await auto.enable(f.opts);
  assert.equal(f.writes,0);
  f.edit('local');f.replaceRemote('other device');
  await auto.sync();
  assert.equal((await auto.read(false)).config.blocked,true);
  await auto.sync();
  assert.deepEqual(f.remote.fixture,{test:'other device'});
  await auto.disable();
  f.erase();f.edit('started over');
  await auto.sync();
  assert.equal(f.writes,0);
});

test('two tabs sharing one device save a revision once',async()=>{
  const f=fixture(),first=f.make(),second=f.make();
  await first.enable(f.opts);
  f.edit('one change');
  await Promise.all([first.sync(),second.sync()]);
  assert.equal(f.writes,2);
});

test('adopts only the confirmed first upload at its unchanged local revision',async()=>{
  const f=fixture(),auto=f.make();
  f.replaceRemote('original');
  const first=f.remote;
  assert.equal(await auto.adopt({...f.opts,envelope:first,revision:0}),true);
  assert.equal(f.writes,0);
  f.edit('after setup');
  await auto.sync();
  assert.equal(f.writes,1);
  assert.deepEqual(f.remote.fixture,{test:'after setup'});
  await auto.disable();
  f.edit('racing local edit');
  assert.equal(await auto.adopt({...f.opts,envelope:f.remote,revision:1}),false);
  assert.equal((await auto.read(false)).config,undefined);
});
