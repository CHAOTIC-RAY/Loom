import test from 'node:test';
import assert from 'node:assert/strict';
import {createNightPresets,randomNightMix,normalizeNightMix} from '../app/loom-night-presets.js';
import {nightSoundTracks as tracks} from '../app/loom-night-sounds.js';

test('presets keep exact layers and fader values across reopening, independently of the timer',()=>{
 let raw=null;
 const storage={getItem:()=>raw,setItem:(key,value)=>{assert.equal(key,'loom-night-presets-v1');raw=value;}};
 const state={selected:new Set(['waves','keys']),levels:new Map([['waves',67],['keys',38],['canopy',19]]),minutes:15};
 const first=createNightPresets(tracks,storage);
 assert.equal(first.save('  Evening  ',state),'');
 assert.equal(first.save('evening',state),'That name is already used. Try another.');
 const reopened=createNightPresets(tracks,storage);
 const [preset]=reopened.list();
 assert.equal(preset.name,'Evening');
 assert.deepEqual(preset.selected,['waves','keys']);
 assert.equal(preset.levels.waves,67);
 assert.equal(preset.levels.canopy,19);
 assert.ok(!Object.hasOwn(preset,'minutes'));
 preset.levels.waves=10;preset.selected.pop();
 assert.equal(reopened.list()[0].levels.waves,67);
 assert.equal(reopened.list()[0].selected.length,2);
 assert.ok(reopened.remove('Evening'));
 assert.deepEqual(createNightPresets(tracks,storage).list(),[]);
});
test('malformed or blocked storage cannot create a false saved confirmation',()=>{
 const storage={getItem:()=>'{wrong',setItem:()=>{throw Error('Blocked');}};
 const presets=createNightPresets(tracks,storage);
 assert.equal(presets.save('Test',{selected:new Set(['window']),levels:new Map()}),'Couldn’t save on this device.');
 assert.deepEqual(presets.list(),[]);
 assert.deepEqual(normalizeNightMix({selected:['unknown'],levels:{}},tracks),null);
});
test('shuffle chooses a new audible ambience and music pair without unrequested thunder',()=>{
 for(let i=0;i<30;i++){
  const old=new Set(['window','pad']);
  let seed=i+1;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  const mix=randomNightMix(tracks,old,rng);
  assert.ok(mix.selected.length===2||mix.selected.length===3);
  assert.equal(new Set(mix.selected).size,mix.selected.length);
  assert.ok(!mix.selected.includes('thunder'));
  assert.ok(mix.selected.every(id=>!old.has(id)&&mix.levels[id]>0&&mix.levels[id]<=100));
 }
});

test('shuffle prioritizes ready options and does not wait on an optional cold noise layer',()=>{
 const ready=new Set(['window','waves','pad','keys']);
 const result=randomNightMix(tracks,new Set(['window','pad']),()=>0,id=>ready.has(id));
 assert.deepEqual(result.selected,['waves','keys']);
});
