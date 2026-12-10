import test from 'node:test';
import assert from 'node:assert/strict';
import { appId, assetPlan, binaryIdentity, compare, files, parts, repository, signer, sourceVersion } from '../scripts/android-release.mjs';

const tag='v0.1.22', commit='1'.repeat(40);
const config={version:'0.1.22'};
const manifest='<manifest package="com.chaosstudio.loom" android:versionCode="23" android:versionName="0.1.22">';
const source=sourceVersion(tag,manifest,config);
const pack="package: name='com.chaosstudio.loom' versionCode='23' versionName='0.1.22'";
const cert='Signer #1 certificate SHA-256 digest: '+signer;
const hashes=Object.fromEntries(files.map((n,i)=>[n,String(i).repeat(64)]));
const asset=name=>({name,state:'uploaded',digest:'sha256:'+hashes[name]});
const draft={tag_name:tag,draft:true,prerelease:false,body:'<!-- loom-source:'+commit+' -->'};

test('only exact stable version tags can map to matching source',()=>{
  assert.equal(repository,'CHAOTIC-RAY/Loom');
  assert.deepEqual(parts(tag),[0,1,22]);
  assert.equal(compare('v0.1.22','v0.1.8'),1);
  assert.equal(compare('v0.9.9','v1.0.0'),-1);
  for(const invalid of ['0.1.22','v00.1.22','v0.1.22-rc.1','v0.1.22\nx','v0.1.22\n','v9007199254740999.1.0','v$(id).1.1'])assert.throws(()=>parts(invalid));
  assert.deepEqual(source,{appId,tag,version:'0.1.22',versionCode:23});
  assert.throws(()=>sourceVersion(tag,manifest,{version:'0.1.21'}),/Package version/);
  assert.throws(()=>sourceVersion(tag,manifest.replace('23','0'),config),/versionCode/);
  assert.throws(()=>sourceVersion(tag,manifest.replace(appId,appId+'.preview'),config),/App package/);
});
test('binary must match original signer, app, version and stable manifest',()=>{
  assert.doesNotThrow(()=>binaryIdentity(source,pack,cert));
  assert.throws(()=>binaryIdentity(source,pack,cert+'\n'+cert.replace('#1','#2')),/one verified APK signer/);
  assert.throws(()=>binaryIdentity(source,pack,cert.replace(signer,'2'.repeat(64))),/certificate/);
  assert.throws(()=>binaryIdentity(source,pack.replace('23','22'),cert),/versionCode/);
  assert.throws(()=>binaryIdentity(source,pack.replace('0.1.22','0.1.23'),cert),/versionName/);
  assert.throws(()=>binaryIdentity(source,pack.replace(appId,appId+'.preview'),cert),/APK package/);
  assert.throws(()=>binaryIdentity(source,pack+'\napplication-debuggable',cert),/Debuggable APK/);
});
test('a fresh release stages all files; a managed partial draft stages only missing files',()=>{
  assert.deepEqual(assetPlan(null,tag,commit,hashes),{create:true,upload:files,promote:true});
  assert.deepEqual(assetPlan({...draft,assets:[asset('Loom-source.json')]},tag,commit,hashes),
    {create:false,upload:['Loom.apk.sha256','Loom.apk'],promote:true});
  assert.deepEqual(assetPlan({...draft,assets:files.map(asset)},tag,commit,hashes),
    {create:false,upload:[],promote:true});
});
test('do not overwrite conflicting assets or take over an unrelated release',()=>{
  const apk=asset('Loom.apk');
  assert.throws(()=>assetPlan({...draft,assets:[{...apk,digest:'sha256:bad'}]},tag,commit,hashes),/never overwrite/);
  assert.throws(()=>assetPlan({...draft,assets:[{...apk,state:'starter'}]},tag,commit,hashes),/never overwrite/);
  assert.throws(()=>assetPlan({...draft,assets:[{...apk,digest:null}]},tag,commit,hashes),/never overwrite/);
  assert.throws(()=>assetPlan({...draft,assets:[apk,apk]},tag,commit,hashes),/Duplicate asset/);
  assert.throws(()=>assetPlan({...draft,body:'manual'},tag,commit,hashes),/manual draft/);
  assert.throws(()=>assetPlan({...draft,prerelease:true},tag,commit,hashes),/prerelease/);
  assert.throws(()=>assetPlan({...draft,tag_name:'v0.1.21'},tag,commit,hashes),/Release tag/);
  assert.throws(()=>assetPlan({...draft,draft:false},tag,commit,hashes),/does not have this APK/);
  assert.deepEqual(assetPlan({...draft,draft:false,assets:[apk]},tag,commit,hashes),
    {create:false,upload:[],promote:false});
});
