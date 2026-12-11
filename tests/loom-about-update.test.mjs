import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWebBuild,checkWebBuild,webUpdateAlerts,setWebUpdateAlerts} from '../app/loom-about-update.js';
const current={version:'0.1.64',stamp:'loom-0123456789abcdef'};
const newer={version:'0.1.65',stamp:'loom-fedcba9876543210'};
test('web checker fetches only bounded same-origin version data without credentials',async()=>{
 const call=async(value)=>checkWebBuild({current,fetcher:async(url,opts)=>{
  assert.equal(url,'./loom-build-info.json');assert.equal(opts.cache,'no-store');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  return Response.json(value)
 }});
 assert.deepEqual(await call(current),{state:'current',version:current.version});
 assert.deepEqual(await call(newer),{state:'available',version:newer.version});
 await assert.rejects(call({version:'latest',stamp:newer.stamp}));
 assert.throws(()=>parseWebBuild({version:'0.1.65',stamp:'xyz'}));
});
test('web update notices default off and stay device-local',()=>{
 let held=null;
 const storage={getItem:()=>held,setItem:(k,v)=>{held=v},removeItem:()=>{held=null}};
 assert.equal(webUpdateAlerts(storage),false);assert.equal(setWebUpdateAlerts(true,storage),true);
 assert.equal(webUpdateAlerts(storage),true);assert.equal(setWebUpdateAlerts(false,storage),true);
 assert.equal(webUpdateAlerts(storage),false);
});