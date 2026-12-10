import test from 'node:test';
import assert from 'node:assert/strict';
import {createNightCueTracker} from '../app/loom-night-cues.js';
test('visuals use audio loop positions, not wall time or unrelated layer starts',()=>{
 const read=createNightCueTracker({thunder:{seconds:42,cues:[4.5,17.75,31]},keys:{seconds:24,cues:[0,2.9]}});
 const f=(positions,now,playing=true)=>read({positions,levels:{thunder:70,keys:55,pad:20},playing},now);
 assert.deepEqual(f({thunder:4400,keys:2850},1000),[]);
 assert.deepEqual(f({thunder:4540,keys:2940},1140),[
  {kind:'beat',at:1100,strength:.55},{kind:'thunder',at:1100,strength:.7}]);
 assert.deepEqual(f({thunder:4540,keys:2940},1220),[]);
 assert.deepEqual(f({thunder:18000},20000),[]);
 assert.deepEqual(f({thunder:17900},20020),[]);
 assert.deepEqual(f({thunder:31050},20500,false),[]);
 assert.deepEqual(f({keys:23960},21000),[]);
 assert.deepEqual(f({keys:62},21102),[{kind:'beat',at:21040,strength:.55}]);
});
